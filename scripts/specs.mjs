// Entry for `npm run specs:stamp` and `npm run specs:check` (Git Issue #137; specs/143-spec-numbers-fast-flow), run
// from the repository root:
//   stamp [--dry-run] [--all] [--date YYYY-MM-DD] (today in UTC by default): the agent, in a branch's last commit after
//     merging `develop`; only the branch's own fragments (its name starts with the issue) unless --all.
//   check [--base <git ref>] [--require-stamped]: CI's `verify` job, against the pull request's base branch;
//     --require-stamped (a pull request into `main`, a push to `main`) refuses any fragment left and always checks the
//     counts.
// The work is in src/build/specDocs.ts and this repository's settings in src/build/specDocsConfig.ts; Node runs them
// directly (type stripping, Node 22.18+). This file reads git's index and writes the disk. Exits 1 on any problem, one line each.
import { spawnSync } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

// Node 22 and 24 print an ExperimentalWarning when they strip the types of the two modules below. Drop that one
// warning (it has no code to name), and only it: every other warning still prints. The modules are imported after the
// filter is in place.
const emitWarning = process.emitWarning
process.emitWarning = (warning, ...rest) => {
  const text = typeof warning === 'string' ? warning : warning.message
  if (text.startsWith('Type Stripping is an experimental feature')) return
  emitWarning.call(process, warning, ...rest)
}
const { SpecDocsError, check, stamp } = await import('../src/build/specDocs.ts')
const { GIT_MISSING, NOT_A_REPOSITORY, specDocsConfig } = await import('../src/build/specDocsConfig.ts')

const USAGE =
  'usage: npm run specs:stamp -- [--dry-run] [--all] [--date YYYY-MM-DD] | npm run specs:check -- [--base <git ref>] [--require-stamped]'

/** The options, or undefined when the arguments are not understood. */
function parse(args) {
  const [command, ...rest] = args
  if (command !== 'stamp' && command !== 'check') return undefined
  const options = { command, dryRun: false, all: false, requireStamped: false, date: undefined, base: undefined }
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i]
    const value = rest[i + 1]
    if (command === 'stamp' && arg === '--dry-run') options.dryRun = true
    else if (command === 'stamp' && arg === '--all') options.all = true
    else if (command === 'check' && arg === '--require-stamped') options.requireStamped = true
    else if (command === 'stamp' && arg === '--date' && value !== undefined) {
      options.date = value
      i += 1
    } else if (command === 'check' && arg === '--base' && value !== undefined) {
      options.base = value
      i += 1
    } else return undefined
  }
  return options
}

/** Today in UTC, so the stamp date does not depend on the machine's time zone. */
const today = () => new Date().toISOString().slice(0, 10)

function git(root, args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  if (result.error?.code === 'ENOENT') throw new SpecDocsError([GIT_MISSING])
  if (result.error) throw result.error
  return { status: result.status, stdout: result.stdout }
}

/**
 * The repository as git's index holds it (what the branch's next commit holds): files listed with `git ls-files` and
 * read with `git cat-file --batch`, so an edit not added, or an untracked fragment, changes neither a check nor a
 * stamp.
 */
function indexRepository(root) {
  const texts = new Map()
  const load = (files) => {
    const wanted = files.filter((file) => !texts.has(file))
    if (wanted.length === 0) return
    const result = spawnSync('git', ['cat-file', '--batch'], {
      cwd: root,
      input: wanted.map((file) => `:${file}\n`).join(''),
      maxBuffer: 1 << 30,
    })
    if (result.error?.code === 'ENOENT') throw new SpecDocsError([GIT_MISSING])
    if (result.error) throw result.error
    if (result.status !== 0) throw new SpecDocsError([NOT_A_REPOSITORY])
    const out = result.stdout
    let at = 0
    for (const file of wanted) {
      const eol = out.indexOf(10, at)
      const header = out.subarray(at, eol).toString('utf8')
      at = eol + 1
      if (header.endsWith(' missing')) {
        texts.set(file, undefined)
        continue
      }
      const size = Number(header.split(' ').at(-1))
      texts.set(file, out.subarray(at, at + size).toString('utf8'))
      at += size + 1
    }
  }
  const listed = (dir) => {
    const result = git(root, ['ls-files', '-z', '--', dir])
    if (result.status !== 0) throw new SpecDocsError([NOT_A_REPOSITORY])
    const files = result.stdout.split('\0').filter((file) => file !== '').sort()
    load(files)
    return files
  }
  return {
    read: (file) => {
      load([file])
      return texts.get(file)
    },
    list: listed,
    tracked: listed,
  }
}

/**
 * The documents and fragments whose working copy differs from the index: a stamp would overwrite those edits, or
 * remove a fragment whose latest text was never added.
 */
function unaddedDocuments(root) {
  const files = specDocsConfig.documents.map((name) => `${specDocsConfig.specsDir}/${name}.md`)
  const result = git(root, ['diff', '--name-only', '-z', '--', ...files, specDocsConfig.fragmentsDir])
  if (result.status !== 0) throw new SpecDocsError([NOT_A_REPOSITORY])
  return result.stdout.split('\0').filter((file) => file !== '')
}

/** The base branch's files, read with `git show <ref>:<file>`. */
function gitReader(root, ref) {
  if (git(root, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]).status !== 0) {
    throw new SpecDocsError([`unknown base "${ref}" (fetch it first)`])
  }
  return {
    read: (file) => {
      const shown = git(root, ['show', `${ref}:${file}`])
      return shown.status === 0 ? shown.stdout : undefined
    },
    list: () => [],
    tracked: () => [],
  }
}

/** The issue of the branch checked out, from its name `<issue>-<short-name>`. */
function branchIssue(root) {
  const head = git(root, ['rev-parse', '--abbrev-ref', 'HEAD'])
  const name = head.status === 0 ? head.stdout.trim() : ''
  const match = /^(\d+)-/.exec(name)
  if (!match) {
    throw new SpecDocsError([
      head.status === 0
        ? `cannot tell this branch's issue from its name "${name}" (<issue>-<short-name>); pass --all to stamp every fragment`
        : `cannot tell this branch's issue; pass --all to stamp every fragment. ${NOT_A_REPOSITORY}`,
    ])
  }
  return Number(match[1])
}

function run(args, root) {
  const options = parse(args)
  if (!options) {
    console.error(USAGE)
    return 1
  }
  const repo = indexRepository(root)
  try {
    if (options.command === 'check') {
      const problems = check(repo, specDocsConfig, {
        ...(options.base === undefined ? {} : { base: gitReader(root, options.base) }),
        requireStamped: options.requireStamped,
      })
      if (problems.length > 0) throw new SpecDocsError(problems)
      console.log('spec documents: ok')
      return 0
    }
    const own = options.all ? {} : { issue: branchIssue(root) }
    const unadded = unaddedDocuments(root)
    if (unadded.length > 0) {
      throw new SpecDocsError(unadded.map((file) => `${file}: has changes git does not have yet; git add (or commit) them, then stamp`))
    }
    const result = stamp(repo, specDocsConfig, options.date ?? today(), own)
    const verb = options.dryRun ? 'would ' : ''
    for (const [file, text] of result.writes) {
      if (!options.dryRun) writeFileSync(path.join(root, file), text)
      console.log(`${verb}${options.dryRun ? 'write' : 'wrote'} ${file}`)
    }
    for (const file of result.removes) {
      if (!options.dryRun) rmSync(path.join(root, file))
      console.log(`${verb}${options.dryRun ? 'remove' : 'removed'} ${file}`)
    }
    if (result.writes.size === 0 && result.removes.length === 0) console.log('spec documents: nothing to stamp')
    return 0
  } catch (error) {
    if (!(error instanceof SpecDocsError)) throw error
    for (const problem of error.problems) console.error(problem)
    return 1
  }
}

process.exitCode = run(process.argv.slice(2), process.cwd())
