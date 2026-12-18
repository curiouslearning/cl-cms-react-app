import { spawnSync, type SpawnSyncReturns } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { countedValues, type RepoReader } from './specDocs'
import { GIT_MISSING, specDocsConfig } from './specDocsConfig'

/**
 * The entry `scripts/specs.mjs` (`npm run specs:stamp`, `npm run specs:check`; Git Issue #137,
 * specs/143-spec-numbers-fast-flow), run as the npm scripts run it, in a small git repository in a temporary folder:
 * the arguments, git (the files it tracks, the base branch, the branch's issue), the disk, and the messages when git is
 * missing or sees no repository.
 */

const repoRoot = process.cwd()
const ENTRY = path.join(repoRoot, 'scripts/specs.mjs')
const USAGE =
  'usage: npm run specs:stamp -- [--dry-run] [--all] [--date YYYY-MM-DD] | npm run specs:check -- [--base <git ref>] [--require-stamped]'

/** Git with no user or system settings, so the tests run the same on every machine. */
const GIT_ENV = {
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.invalid',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.invalid',
}

const DOCS = ['PRD', 'DEVSPEC', 'UISPEC', 'TESTSPEC'] as const
type Doc = (typeof DOCS)[number]
const VERSIONS: Record<Doc, string> = { PRD: 'v0.16', DEVSPEC: 'v0.23', UISPEC: 'v0.18', TESTSPEC: 'v0.24' }

let root: string
/** The environment of git and of the entry; a test may take git off its PATH. */
let env: NodeJS.ProcessEnv

const file = (name: string) => path.join(root, name)
const read = (name: string) => readFileSync(file(name), 'utf8')
function write(name: string, text: string): void {
  mkdirSync(path.dirname(file(name)), { recursive: true })
  writeFileSync(file(name), text)
}
/** Writes a file and adds it to git's index, as a branch's commit would hold it. */
function add(name: string, text: string): void {
  write(name, text)
  git(['add', name])
}
const doc = (name: Doc) => `docs/specs/${name}.md`
const fragment = (name: string) => `docs/specs/changes/${name}`

/** A reader over the temporary folder, every file counted (to write the documents' first counts). */
function folder(): RepoReader {
  const walk = (dir: string): string[] =>
    readdirSync(file(dir)).flatMap((name) => (statSync(file(`${dir}/${name}`)).isDirectory() ? walk(`${dir}/${name}`) : [`${dir}/${name}`]))
  const list = (dir: string) => (existsSync(file(dir)) ? walk(dir) : [])
  return { read: (name) => (existsSync(file(name)) ? read(name) : undefined), list, tracked: list }
}

/** A document as this repository's are laid out; the TESTSPEC with section 3's rows and section 7. */
function documentText(name: Doc, rows: Map<string, string>): string {
  const testspec =
    name === 'TESTSPEC'
      ? [
          '## 3. Test inventory by layer',
          '',
          '| Layer | Where | Spec files | Blocks (grep) |',
          '|---|---|---|---|',
          ...[...rows].map(([label, value]) => `| ${label} | ${value} |`),
          '',
          '## 7. Current pass count',
          '',
          '**An earlier run, 2026-12-17.** All pass.',
          '',
        ]
      : []
  return [
    `# ${name} — Curious Learning CMS (web)`,
    '',
    `**Status:** ${VERSIONS[name]} (first draft) · **Last updated:** 2026-12-07`,
    `**Trace targets:** ${DOCS.filter((other) => other !== name).map((other) => `${other} ${VERSIONS[other]}`).join(' · ')}`,
    '',
    '## 1. Summary',
    '',
    'Section 1 says what the app is.',
    '',
    '## 2. Details',
    '',
    'Section 2 says nothing yet.',
    '',
    ...testspec,
    `## ${name === 'TESTSPEC' ? '36' : '9'}. Change log`,
    '',
    '- 2026-12-07 — A Person — First draft.',
    '',
  ].join('\n')
}

/** Two spec files (3 blocks) and the four documents, counted. */
function buildRepository(): void {
  write('src/features/a/components/A.spec.tsx', "it('one', () => {})\nit('two', () => {})\n")
  write('src/shared/ui/button.spec.tsx', "it.each([1])('three %s', () => {})\n")
  const rows = countedValues(folder(), specDocsConfig)
  for (const name of DOCS) write(doc(name), documentText(name, rows))
}

function git(args: readonly string[]): SpawnSyncReturns<string> {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', env })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') throw new Error(GIT_MISSING)
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr}`)
  return result
}

/** The repository committed on `branch`. */
function commit(branch: string): void {
  git(['init', '-q', '-b', branch])
  git(['add', '-A'])
  git(['commit', '-q', '-m', 'base'])
}

/** Runs the entry from the temporary repository's root, as `npm run specs:…` would. */
function specs(args: string, extra: NodeJS.ProcessEnv = {}): { status: number | null; output: string } {
  const result = spawnSync(process.execPath, [ENTRY, ...(args === '' ? [] : args.split(' '))], {
    cwd: root,
    encoding: 'utf8',
    timeout: 60_000,
    env: { ...env, ...extra },
  })
  if (result.error) throw result.error
  return { status: result.status, output: `${result.stdout}${result.stderr}` }
}

const version = (name: Doc) => /^\*\*Status:\*\* (v\d+\.\d+) /m.exec(read(doc(name)))?.[1]

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'spec-docs-'))
  // Git stops looking for a repository above the temporary folder.
  env = { ...process.env, ...GIT_ENV, GIT_CEILING_DIRECTORIES: path.dirname(root) }
  buildRepository()
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('npm run specs:stamp and specs:check (scripts/specs.mjs, Git Issue #137)', () => {
  it('runs the entry from the npm scripts', () => {
    const scripts = (JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts
    expect(scripts['specs:stamp']).toBe('node scripts/specs.mjs stamp')
    expect(scripts['specs:check']).toBe('node scripts/specs.mjs check')
  })

  it("prints no type-stripping warning, and keeps Node's other warnings (review L5)", () => {
    commit('develop')
    const run = specs('check')
    expect(run).toEqual({ status: 0, output: 'spec documents: ok\n' })
    const entry = readFileSync(ENTRY, 'utf8')
    expect(entry).toContain("startsWith('Type Stripping is an experimental feature')")
    expect(entry).not.toMatch(/disable-warning|removeAllListeners\('warning'\)/)
  })

  it.each(['', 'frobnicate', 'stamp --date', 'check --base', 'check --dry-run', 'stamp --require-stamped', 'check --all'])(
    'refuses the arguments %j with its usage',
    (args) => {
      expect(specs(args)).toEqual({ status: 1, output: expect.stringContaining(USAGE) as unknown })
    },
  )

  it('prints what a dry run would change and writes nothing', () => {
    commit('143-work')
    add(fragment('143-devspec.md'), '- A Person — A change.\n')
    const run = specs('stamp --dry-run --date 2026-12-18')
    expect(run.status).toBe(0)
    expect(run.output).toContain('would write docs/specs/DEVSPEC.md')
    expect(run.output).toContain('would remove docs/specs/changes/143-devspec.md')
    expect(version('DEVSPEC')).toBe('v0.23')
    expect(existsSync(file(fragment('143-devspec.md')))).toBe(true)
  })

  it('stamps, then the check passes', () => {
    commit('143-work')
    add(fragment('143-devspec.md'), '- A Person — A change.\n')
    expect(specs('stamp --date 2026-12-18')).toEqual({ status: 0, output: expect.stringContaining('wrote docs/specs/DEVSPEC.md') as unknown })
    expect(read(doc('DEVSPEC'))).toContain('**Status:** v0.24 (Git Issue #143) · **Last updated:** 2026-12-18\n')
    expect(read(doc('DEVSPEC'))).toContain('- 2026-12-18 — A Person — A change.')
    expect(existsSync(file(fragment('143-devspec.md')))).toBe(false)
    git(['add', '-A'])
    expect(specs('check')).toEqual({ status: 0, output: expect.stringContaining('spec documents: ok') as unknown })
    expect(specs('stamp --date 2026-12-19').output).toContain('spec documents: nothing to stamp')
  })

  it('fails the check on a wrong count', () => {
    write(doc('TESTSPEC'), read(doc('TESTSPEC')).replace('| **Total** | | **2** | **3** |', '| **Total** | | **2** | **70** |'))
    commit('develop')
    expect(specs('check')).toEqual({
      status: 1,
      output: expect.stringContaining('docs/specs/TESTSPEC.md: count "**Total**": written "| **2** | **70**", counted "| **2** | **3**"') as unknown,
    })
  })

  it('refuses a malformed fragment and writes nothing', () => {
    commit('143-work')
    add(fragment('143-devspec.md'), 'A change.\n')
    expect(specs('stamp --date 2026-12-18')).toEqual({
      status: 1,
      output: expect.stringContaining('docs/specs/changes/143-devspec.md:1: expected') as unknown,
    })
    expect(version('DEVSPEC')).toBe('v0.23')
  })

  describe('reads what git has, not the working tree (review L1)', () => {
    it('counts the spec files as the index holds them, so an edit not added changes no count', () => {
      commit('develop')
      write('src/shared/ui/button.spec.tsx', "it.each([1])('three %s', () => {})\nit('four', () => {})\n")
      expect(specs('check')).toEqual({ status: 0, output: expect.stringContaining('spec documents: ok') as unknown })
      git(['add', 'src/shared/ui/button.spec.tsx'])
      expect(specs('check').output).toContain('docs/specs/TESTSPEC.md: count "**Total**": written "| **2** | **3**", counted "| **2** | **4**"')
    })

    it('ignores an untracked fragment, in the check and the stamp', () => {
      commit('143-work')
      write(fragment('143-devspec.md'), 'not a fragment line\n')
      expect(specs('check')).toEqual({ status: 0, output: expect.stringContaining('spec documents: ok') as unknown })
      expect(specs('check --require-stamped').status).toBe(0)
      expect(specs('stamp --dry-run --date 2026-12-18').output).toContain('spec documents: nothing to stamp')
    })

    it('refuses to stamp a document whose working copy differs from the index, and writes nothing', () => {
      commit('143-work')
      add(fragment('143-devspec.md'), '- A Person — A change.\n')
      write(doc('DEVSPEC'), read(doc('DEVSPEC')).replace('Section 1 says what the app is.', 'Section 1 changed, not added.'))
      expect(specs('stamp --date 2026-12-18')).toEqual({
        status: 1,
        output: expect.stringContaining('docs/specs/DEVSPEC.md: has changes git does not have yet; git add (or commit) them, then stamp') as unknown,
      })
      expect(version('DEVSPEC')).toBe('v0.23')
      expect(existsSync(file(fragment('143-devspec.md')))).toBe(true)
    })
  })

  it('refuses to stamp when a fragment has edits not added, and writes and removes nothing (second review N1)', () => {
    commit('143-work')
    add(fragment('143-devspec.md'), '- A Person — A change.\n')
    write(fragment('143-devspec.md'), '- A Person — A change, reworded and not added.\n')
    expect(specs('stamp --date 2026-12-18')).toEqual({
      status: 1,
      output: expect.stringContaining('docs/specs/changes/143-devspec.md: has changes git does not have yet; git add (or commit) them, then stamp') as unknown,
    })
    expect(version('DEVSPEC')).toBe('v0.23')
    expect(read(fragment('143-devspec.md'))).toContain('reworded and not added')
  })

  describe('against the base branch', () => {
    beforeEach(() => {
      commit('develop')
      git(['checkout', '-q', '-b', '143-work'])
    })

    it('fails on a Status version edited by hand next to fragments', () => {
      add(doc('PRD'), read(doc('PRD')).replace('v0.16 (', 'v0.17 ('))
      add(fragment('143-devspec.md'), '- A Person — A change.\n')
      expect(specs('check --base develop')).toEqual({
        status: 1,
        output: expect.stringContaining('docs/specs/PRD.md: the **Status:** version was changed by hand (v0.16 → v0.17) next to fragments') as unknown,
      })
    })

    it('fails on a change log edited by hand next to fragments', () => {
      add(doc('DEVSPEC'), `${read(doc('DEVSPEC')).trimEnd()}\n- 2026-12-18 — A Person — A change.\n`)
      add(fragment('143-devspec.md'), '- A Person — A change.\n')
      expect(specs('check --base develop')).toEqual({
        status: 1,
        output: expect.stringContaining('docs/specs/DEVSPEC.md: the change log was edited by hand next to fragments') as unknown,
      })
    })

    it('passes a branch under the old rule (hand edits, no fragments)', () => {
      add(doc('DEVSPEC'), `${read(doc('DEVSPEC')).replace('v0.23 (', 'v0.24 (').trimEnd()}\n- 2026-12-18 — A Person — A change.\n`)
      expect(specs('check --base develop')).toEqual({ status: 0, output: expect.stringContaining('spec documents: ok') as unknown })
    })

    it('refuses an unknown base', () => {
      expect(specs('check --base no-such-branch')).toEqual({
        status: 1,
        output: expect.stringContaining('unknown base "no-such-branch" (fetch it first)') as unknown,
      })
    })
  })

  describe('--require-stamped (a pull request into main, a push to main)', () => {
    it('refuses a fragment that was not stamped', () => {
      commit('develop')
      add(fragment('143-devspec.md'), '- A Person — A change.\n')
      expect(specs('check --require-stamped')).toEqual({
        status: 1,
        output: expect.stringContaining(
          'docs/specs/changes/143-devspec.md: not stamped; a pull request into main carries no fragment (run npm run specs:stamp on the branch before it merges into develop; a fragment already on develop needs a fix-up branch from develop that runs npm run specs:stamp -- --all)',
        ) as unknown,
      })
    })

    it('checks the counts even with a TESTSPEC fragment pending', () => {
      write('src/test/new.spec.ts', "it('four', () => {})\n")
      write(fragment('143-testspec.md'), '- A Person — A change.\n')
      commit('develop')
      expect(specs('check').status).toBe(0)
      expect(specs('check --require-stamped')).toEqual({
        status: 1,
        output: expect.stringContaining('count "**Total**": written "| **2** | **3**", counted "| **3** | **4**"') as unknown,
      })
    })

    it('passes with only the README in the fragments folder', () => {
      write(fragment('README.md'), '# Change-log fragments\n')
      commit('develop')
      expect(specs('check --require-stamped')).toEqual({ status: 0, output: expect.stringContaining('spec documents: ok') as unknown })
    })
  })

  describe("the branch's issue", () => {
    it('refuses a fragment of another issue than the branch\'s, and stamps it with --all', () => {
      commit('150-other')
      add(fragment('143-devspec.md'), '- A Person — A change.\n')
      expect(specs('stamp --date 2026-12-18')).toEqual({
        status: 1,
        output: expect.stringContaining(
          "docs/specs/changes/143-devspec.md: belongs to issue #143, not to this branch's #150 (left by another branch?); remove it, or pass --all to stamp it",
        ) as unknown,
      })
      expect(version('DEVSPEC')).toBe('v0.23')
      expect(specs('stamp --all --date 2026-12-18')).toEqual({ status: 0, output: expect.stringContaining('wrote docs/specs/DEVSPEC.md') as unknown })
      expect(version('DEVSPEC')).toBe('v0.24')
    })

    it('refuses to stamp on a branch whose name gives no issue, unless --all', () => {
      commit('develop')
      add(fragment('143-devspec.md'), '- A Person — A change.\n')
      expect(specs('stamp --date 2026-12-18')).toEqual({
        status: 1,
        output: expect.stringContaining(
          'cannot tell this branch\'s issue from its name "develop" (<issue>-<short-name>); pass --all to stamp every fragment',
        ) as unknown,
      })
    })
  })

  describe('git', () => {
    it('stops saying what to do when git is not on the PATH', () => {
      commit('develop')
      const empty = file('.no-git')
      mkdirSync(empty)
      env = { ...env, PATH: empty }
      const run = specs('check --base develop')
      expect(run.status).toBe(1)
      expect(run.output).toContain('the gate container needs git: ')
      expect(run.output).toContain('env.README.md')
      expect(() => git(['--version'])).toThrow('the gate container needs git: ')
    })

    it('refuses the check outside a git repository, naming both causes and env.README.md', () => {
      const run = specs('check')
      expect(run.status).toBe(1)
      for (const text of [
        'not in a git repository as git sees it, and the counts are taken from the files git tracks',
        "a git worktree's .git points outside the mount",
        '"dubious ownership"',
        'safe.directory',
        'env.README.md',
      ]) {
        expect(run.output).toContain(text)
      }
    })

    it('refuses the stamp outside a git repository, unless --all', () => {
      write(fragment('143-devspec.md'), '- A Person — A change.\n')
      const run = specs('stamp --date 2026-12-18')
      expect(run.status).toBe(1)
      expect(run.output).toContain("cannot tell this branch's issue; pass --all to stamp every fragment. not in a git repository as git sees it")
    })

    it('counts only the files git tracks, so a stray untracked spec file changes nothing', () => {
      commit('develop')
      write('src/test/stray.spec.ts', "it('stray', () => {})\n")
      expect(specs('check')).toEqual({ status: 0, output: expect.stringContaining('spec documents: ok') as unknown })
    })

    it.each(['Etc/GMT-14', 'Etc/GMT+12'])('dates the stamp today in UTC in the time zone %s', (zone) => {
      commit('143-work')
      add(fragment('143-devspec.md'), '- A Person — A change.\n')
      expect(specs('stamp', { TZ: zone }).status).toBe(0)
      expect(read(doc('DEVSPEC'))).toContain(`**Last updated:** ${new Date().toISOString().slice(0, 10)}\n`)
    })
  })
})

describe('two branches merged one after the other (Git Issue #137, User Story 4)', () => {
  const merges: SpawnSyncReturns<string>[] = []

  /** A branch from `develop` that changes one section of the DEVSPEC and the TESTSPEC, adds a spec file and fragments. */
  function branch(name: string, line: string): void {
    const issue = name.split('-')[0] ?? ''
    git(['checkout', '-q', '-b', name, 'develop'])
    for (const document of ['DEVSPEC', 'TESTSPEC'] as const) {
      write(doc(document), read(doc(document)).replace(line, `${line} Issue ${issue} changed it.`))
      write(fragment(`${issue}-${document.toLowerCase()}.md`), `- A Person — Issue ${issue} changes the line "${line}".\n`)
    }
    write(`src/features/b${issue}/components/B.spec.tsx`, "it('b', () => {})\n")
    write(fragment(`${issue}-testspec-7.md`), `**The full gates of issue ${issue}.** All pass.\n`)
    git(['add', '-A'])
    git(['commit', '-q', '-m', `issue ${issue}`])
  }

  /** As the rules say: merge `develop` into the branch, stamp in its last commit, then a merge commit into `develop`. */
  function mergeInTurn(name: string, date: string): void {
    git(['checkout', '-q', name])
    merges.push(spawnSync('git', ['merge', '-q', '--no-edit', 'develop'], { cwd: root, encoding: 'utf8', env }))
    expect(specs(`stamp --date ${date}`).status).toBe(0)
    git(['add', '-A'])
    git(['commit', '-q', '-m', `docs: stamp the spec documents (${name})`])
    git(['checkout', '-q', 'develop'])
    merges.push(spawnSync('git', ['merge', '-q', '--no-ff', '--no-edit', name], { cwd: root, encoding: 'utf8', env }))
  }

  it('merges with no conflict, each document two versions up with both lines, both section 7 entries and both files counted', () => {
    commit('develop')
    branch('150-one', 'Section 1 says what the app is.')
    branch('151-two', 'Section 2 says nothing yet.')
    mergeInTurn('150-one', '2026-12-18')
    mergeInTurn('151-two', '2026-12-19')

    // Git may print "Auto-merging <file>" (a clean three-way merge of a file both sides changed); never "CONFLICT".
    expect(merges.map((merge) => [merge.status, /CONFLICT/.test(`${merge.stdout}${merge.stderr}`)])).toEqual(merges.map(() => [0, false]))
    expect(git(['status', '--porcelain']).stdout).toBe('')
    const devspec = read(doc('DEVSPEC'))
    const testspec = read(doc('TESTSPEC'))
    expect(devspec).toContain('**Status:** v0.25 (Git Issue #151) · **Last updated:** 2026-12-19\n')
    expect(testspec).toContain('**Status:** v0.26 (Git Issue #151) · **Last updated:** 2026-12-19\n')
    expect(devspec).toContain(
      '- 2026-12-18 — A Person — Issue 150 changes the line "Section 1 says what the app is.".\n- 2026-12-19 — A Person — Issue 151 changes the line "Section 2 says nothing yet.".',
    )
    for (const text of [devspec, testspec]) {
      expect(text).toContain('Section 1 says what the app is. Issue 150 changed it.')
      expect(text).toContain('Section 2 says nothing yet. Issue 151 changed it.')
    }
    expect(testspec).toContain(
      '## 7. Current pass count\n\n**The full gates of issue 151, 2026-12-19.** All pass.\n\n**The full gates of issue 150, 2026-12-18.** All pass.\n\n**An earlier run, 2026-12-17.** All pass.',
    )
    expect(testspec).toContain('| **Total** | | **4** | **5** |')
    expect(devspec).toContain('**Trace targets:** PRD v0.16 · UISPEC v0.18 · TESTSPEC v0.26')
    expect(read(doc('PRD'))).toContain('**Trace targets:** DEVSPEC v0.23 · UISPEC v0.18 · TESTSPEC v0.24')
    expect(readdirSync(file('docs/specs/changes'))).toEqual([])
    expect(specs('check --require-stamped')).toEqual({ status: 0, output: expect.stringContaining('spec documents: ok') as unknown })
  })
})
