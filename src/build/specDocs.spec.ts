import {
  SpecDocsError,
  changeLog,
  check,
  countedValues,
  nextVersion,
  readFragments,
  stamp,
  statusVersion,
  type RepoReader,
  type SpecDocsConfig,
} from './specDocs'

/**
 * The spec documents' numbers, set at merge by script (Git Issue #137, specs/143-spec-numbers-fast-flow). A branch
 * writes each changed document's change-log lines as a fragment and picks no version; the stamp gives each document
 * with fragments its next version, joins the lines into its change log, puts section 7 entries at its top, rewrites
 * its trace targets and the TESTSPEC's counts, and removes the fragments. The check refuses malformed fragments,
 * counts that differ from the code and hand edits next to fragments. These cases run on an in-memory repository.
 */

/** An in-memory repository: every file is tracked unless listed in `untracked`. */
function memoryRepo(files: Map<string, string>, untracked: ReadonlySet<string> = new Set()): RepoReader {
  const list = (dir: string): string[] => [...files.keys()].filter((file) => file.startsWith(`${dir}/`)).sort()
  return {
    read: (file) => files.get(file),
    list,
    tracked: (dir) => list(dir).filter((file) => !untracked.has(file)),
  }
}

const SPEC = /\.spec\.tsx?$/
const IT = /^\s*it\(/

const config: SpecDocsConfig = {
  specsDir: 'docs/specs',
  documents: ['PRD', 'DEVSPEC', 'UISPEC', 'TESTSPEC'],
  fragmentsDir: 'docs/specs/changes',
  countsDocument: 'TESTSPEC',
  sectionFragments: [{ document: 'TESTSPEC', section: '7' }],
  countRows: [
    { label: 'Spec files', value: (repo) => `${String(repo.tracked('src').filter((file) => SPEC.test(file)).length)} | spec files` },
    {
      label: 'Blocks',
      value: (repo) =>
        String(
          repo
            .tracked('src')
            .filter((file) => SPEC.test(file))
            .reduce((sum, file) => sum + (repo.read(file) ?? '').split('\n').filter((line) => IT.test(line)).length, 0),
        ),
    },
  ],
}

type Doc = 'PRD' | 'DEVSPEC' | 'UISPEC' | 'TESTSPEC'
const VERSIONS: Record<Doc, string> = { PRD: 'v0.16', DEVSPEC: 'v0.23', UISPEC: 'v0.18', TESTSPEC: 'v0.24' }
const TRACE: Record<Doc, string> = {
  PRD: 'DEVSPEC v0.23 · UISPEC v0.18 · TESTSPEC v0.24',
  DEVSPEC: 'PRD v0.16 (R-01…R-51) · UISPEC v0.18 · TESTSPEC v0.24',
  UISPEC: 'PRD v0.16 (R-01 to R-51) · DEVSPEC v0.23 · TESTSPEC v0.24',
  TESTSPEC: 'PRD v0.16 · DEVSPEC v0.23 · UISPEC v0.18',
}

/** A document laid out as this repository's are: title, Status, Trace targets, sections, a numbered change log. */
function documentText(name: Doc, counts: { files: number; blocks: number }): string {
  const testspec =
    name === 'TESTSPEC'
      ? [
          '## 3. Test inventory by layer',
          '',
          '| Item | Where | Value |',
          '|---|---|---|',
          `| Spec files | ${String(counts.files)} | spec files |`,
          `| Blocks | ${String(counts.blocks)} |`,
          '',
          '## 7. Current pass count',
          '',
          '**An earlier run, 2026-12-17.** All pass.',
          '',
        ]
      : []
  const after = name === 'TESTSPEC' ? ['', '## 37. A section after the change log', '', 'R-46 is checked here.', ''] : []
  return [
    `# ${name} — Curious Learning CMS (web)`,
    '',
    `**Status:** ${VERSIONS[name]} (syllable and sentence references) · **Last updated:** 2026-12-17`,
    `**Trace targets:** ${TRACE[name]}`,
    '',
    '## 1. Summary',
    '',
    'R-01 to R-51 are listed in the PRD; section 30 describes CI.',
    '',
    '## 2. Details',
    '',
    'Section 2 says nothing yet.',
    '',
    ...testspec,
    `## ${name === 'TESTSPEC' ? '36' : '9'}. Change log`,
    '',
    '- 2026-12-07 — A Person — First draft.',
    '- 2026-12-17 — A Person — The last line before.',
    ...after,
  ].join('\n')
}

const DOCS: readonly Doc[] = ['PRD', 'DEVSPEC', 'UISPEC', 'TESTSPEC']

/** Two spec files (3 `it` blocks), the four documents with the right counts, nothing pending. */
function repository(): Map<string, string> {
  const files = new Map<string, string>([
    ['src/a/a.spec.ts', "it('one', () => {})\nit('two', () => {})\n"],
    ['src/b/b.spec.tsx', "  it('three', () => {})\n"],
    ['src/b/b.ts', 'export const b = 1\n'],
  ])
  for (const name of DOCS) files.set(`docs/specs/${name}.md`, documentText(name, { files: 2, blocks: 3 }))
  return files
}

const doc = (name: Doc) => `docs/specs/${name}.md`
const fragment = (name: string) => `docs/specs/changes/${name}`

/** Applies a stamp to the in-memory files, as the entry does on disk. */
function applyStamp(files: Map<string, string>, date: string, issue?: number): void {
  const result = stamp(memoryRepo(files), config, date, issue === undefined ? {} : { issue })
  for (const [file, text] of result.writes) files.set(file, text)
  for (const file of result.removes) files.delete(file)
}

/** The stamp's refusal, checking that it throws a SpecDocsError. */
function refusal(files: Map<string, string>, date: string, issue?: number): string {
  try {
    stamp(memoryRepo(files), config, date, issue === undefined ? {} : { issue })
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(SpecDocsError)
    return (error as SpecDocsError).message
  }
  throw new Error('the stamp was not refused')
}

const lines = (text: string | undefined) => (text ?? '').split('\n')

describe('spec documents: counts (Git Issue #137)', () => {
  it('takes each count row from the code', () => {
    expect([...countedValues(memoryRepo(repository()), config)]).toEqual([
      ['Spec files', '2 | spec files'],
      ['Blocks', '3'],
    ])
  })

  it('passes the check when the written counts are the counted ones', () => {
    expect(check(memoryRepo(repository()), config)).toEqual([])
  })

  it('fails the check on a wrong written count, naming the row and both values', () => {
    const files = repository()
    files.set(doc('TESTSPEC'), (files.get(doc('TESTSPEC')) ?? '').replace('| Blocks | 3 |', '| Blocks | 7 |'))
    expect(check(memoryRepo(files), config)).toEqual([
      'docs/specs/TESTSPEC.md: count "Blocks": written "7", counted "3" (run npm run specs:stamp)',
    ])
  })

  it('fails the check and the stamp on a missing count row', () => {
    const files = repository()
    files.set(doc('TESTSPEC'), (files.get(doc('TESTSPEC')) ?? '').replace('| Blocks | 3 |\n', ''))
    expect(check(memoryRepo(files), config)).toContain('docs/specs/TESTSPEC.md: no count row "Blocks"')
    expect(refusal(files, '2026-12-18')).toContain('docs/specs/TESTSPEC.md: no count row "Blocks"')
  })

  it('does not check the counts while a TESTSPEC fragment is pending', () => {
    const files = repository()
    files.set('src/c/c.spec.ts', "it('four', () => {})\n")
    files.set(fragment('143-testspec.md'), '- A Person — Section 3 counts the new file.\n')
    expect(check(memoryRepo(files), config)).toEqual([])
  })

  it('counts only tracked files, so an untracked spec file changes nothing', () => {
    const files = repository()
    files.set('src/c/c.spec.ts', "it('four', () => {})\n")
    expect(check(memoryRepo(files, new Set(['src/c/c.spec.ts'])), config)).toEqual([])
  })

  it('refuses to stamp counts that changed when no TESTSPEC fragment is pending, then writes them with one', () => {
    const files = repository()
    files.set('src/c/c.spec.ts', "it('four', () => {})\n")
    expect(check(memoryRepo(files), config)).toContain(
      'docs/specs/TESTSPEC.md: count "Spec files": written "2 | spec files", counted "3 | spec files" (run npm run specs:stamp)',
    )
    expect(refusal(files, '2026-12-18')).toBe(
      'docs/specs/TESTSPEC.md: the counts differ from the code and no TESTSPEC fragment is pending; add a line saying so to docs/specs/changes/<issue>-testspec.md',
    )
    files.set(fragment('143-testspec.md'), '- A Person — Section 3 counts the new file.\n')
    applyStamp(files, '2026-12-18')
    expect(lines(files.get(doc('TESTSPEC')))).toEqual(expect.arrayContaining(['| Spec files | 3 | spec files |', '| Blocks | 4 |']))
    expect(check(memoryRepo(files), config)).toEqual([])
  })
})

describe('spec documents: fragments (Git Issue #137)', () => {
  it('reads a fragment as a change of its document by its issue', () => {
    const files = repository()
    files.set(fragment('143-devspec.md'), '- A Person — Did a thing.\n')
    files.set(fragment('README.md'), '# Change-log fragments\n')
    expect(readFragments(memoryRepo(files), config)).toEqual({
      fragments: [{ file: fragment('143-devspec.md'), issue: 143, document: 'DEVSPEC', lines: [{ author: 'A Person', sentence: 'Did a thing.' }] }],
      problems: [],
    })
  })

  it.each([
    ['notes.md', '- A Person — A change.\n', 'docs/specs/changes/notes.md: a fragment is named <issue>-<document>.md (prd, devspec, uispec, testspec) or <issue>-<document>-<section>.md (testspec-7)'],
    ['143-readme.md', '- A Person — A change.\n', 'docs/specs/changes/143-readme.md: unknown document "readme" (prd, devspec, uispec, testspec)'],
    ['143-prd.md', '', 'docs/specs/changes/143-prd.md: no change-log line'],
    ['143-prd.md', 'A change.\n', 'docs/specs/changes/143-prd.md:1: expected "- <author> — <one sentence>." (an em dash, ending with a full stop)'],
    ['143-prd.md', '- A Person — no full stop\n', 'docs/specs/changes/143-prd.md:1: expected "- <author> — <one sentence>." (an em dash, ending with a full stop)'],
    ['143-prd.md', '- 2026-12-18 — A Person — A change.\n', 'docs/specs/changes/143-prd.md:1: no date in a fragment; the stamp adds it'],
    ['143-prd.md', '- A Person — Does R-46 name the check?\n', 'docs/specs/changes/143-prd.md:1: the sentence ends with "?"; end it with a full stop (write the question as a statement)'],
    ['143-devspec.md', '- A Person — A change.\r\n', "docs/specs/changes/143-devspec.md: CRLF line endings; save the file with LF line endings (your editor's line-ending setting, or dos2unix docs/specs/changes/143-devspec.md)"],
  ])('refuses the malformed fragment %s %j, naming it, and the stamp writes nothing', (name, text, problem) => {
    const files = repository()
    files.set(fragment(name), text)
    expect(check(memoryRepo(files), config)).toContain(problem)
    expect(refusal(files, '2026-12-18')).toContain(problem)
  })

  it('reads every line of a fragment of several lines, blank lines left out', () => {
    const files = repository()
    files.set(fragment('143-prd.md'), '- A Person — R-46 names the check.\n\n- A Person — The review fixed a word.\n')
    applyStamp(files, '2026-12-18')
    expect((changeLog(files.get(doc('PRD')) ?? '') ?? '').trimEnd()).toMatch(
      /- 2026-12-18 — A Person — R-46 names the check\.\n- 2026-12-18 — A Person — The review fixed a word\.$/,
    )
  })

  it('refuses a document with CRLF line endings, saying what to do', () => {
    const files = repository()
    files.set(doc('DEVSPEC'), (files.get(doc('DEVSPEC')) ?? '').replace(/\n/g, '\r\n'))
    files.set(fragment('143-devspec.md'), '- A Person — A change.\n')
    const problem =
      "docs/specs/DEVSPEC.md: CRLF line endings; save the file with LF line endings (your editor's line-ending setting, or dos2unix docs/specs/DEVSPEC.md)"
    expect(check(memoryRepo(files), config)).toContain(problem)
    expect(refusal(files, '2026-12-18')).toContain(problem)
  })
})

describe('spec documents: the stamp (Git Issue #137)', () => {
  it('gives a document with one fragment its next version, the date, the line and current trace targets; nothing else changes', () => {
    const files = repository()
    const before = new Map(files)
    files.set(fragment('143-devspec.md'), '- A Person — Section 30 describes the check.\n')
    applyStamp(files, '2026-12-18')
    const devspec = files.get(doc('DEVSPEC'))
    expect(lines(devspec)).toContain('**Status:** v0.24 (Git Issue #143) · **Last updated:** 2026-12-18')
    expect(lines(devspec)).toContain('**Trace targets:** PRD v0.16 (R-01…R-51) · UISPEC v0.18 · TESTSPEC v0.24')
    expect((changeLog(devspec ?? '') ?? '').trimEnd()).toMatch(
      /- 2026-12-17 — A Person — The last line before\.\n- 2026-12-18 — A Person — Section 30 describes the check\.$/,
    )
    // The PRD still cites DEVSPEC v0.23: a document without a fragment is not changed.
    expect([...files].filter(([file, text]) => before.get(file) !== text).map(([file]) => file)).toEqual([doc('DEVSPEC')])
    expect(files.has(fragment('143-devspec.md'))).toBe(false)
    expect(check(memoryRepo(files), config)).toEqual([])
  })

  it('cites the new versions in the trace targets of every stamped document', () => {
    const files = repository()
    files.set(fragment('143-devspec.md'), '- A Person — A change.\n')
    files.set(fragment('143-testspec.md'), '- A Person — A change.\n')
    applyStamp(files, '2026-12-18')
    expect(lines(files.get(doc('TESTSPEC')))).toContain('**Trace targets:** PRD v0.16 · DEVSPEC v0.24 · UISPEC v0.18')
    expect(lines(files.get(doc('DEVSPEC')))).toContain('**Trace targets:** PRD v0.16 (R-01…R-51) · UISPEC v0.18 · TESTSPEC v0.25')
  })

  it('makes one version of two fragments for one document, their lines in issue order, before the next section', () => {
    const files = repository()
    files.set(fragment('150-testspec.md'), '- B Person — Section 9 counts the review.\n')
    files.set(fragment('143-testspec.md'), '- A Person — Section 3 is written by script.\n')
    applyStamp(files, '2026-12-18')
    const testspec = files.get(doc('TESTSPEC')) ?? ''
    expect(lines(testspec)).toContain('**Status:** v0.25 (Git Issues #143, #150) · **Last updated:** 2026-12-18')
    const log = changeLog(testspec) ?? ''
    expect(log.trimEnd()).toMatch(
      /- 2026-12-18 — A Person — Section 3 is written by script\.\n- 2026-12-18 — B Person — Section 9 counts the review\.$/,
    )
    expect(testspec.indexOf('## 37. A section after the change log')).toBe(testspec.indexOf(log) + log.length)
  })

  it.each([
    ['v0.1', 'v0.2'],
    ['v0.9', 'v0.10'],
    ['v1.19', 'v1.20'],
  ])('raises the minor number: %s becomes %s', (before, after) => {
    expect(nextVersion(before)).toBe(after)
    const files = repository()
    files.set(doc('UISPEC'), (files.get(doc('UISPEC')) ?? '').replace('v0.18 (', `${before} (`))
    files.set(fragment('143-uispec.md'), '- A Person — A change.\n')
    applyStamp(files, '2026-12-18')
    expect(statusVersion(files.get(doc('UISPEC')) ?? '')).toBe(after)
  })

  it('changes nothing when stamped a second time', () => {
    const files = repository()
    files.set(fragment('143-devspec.md'), '- A Person — A change.\n')
    applyStamp(files, '2026-12-18')
    const again = stamp(memoryRepo(files), config, '2026-12-19')
    expect([...again.writes.keys()]).toEqual([])
    expect(again.removes).toEqual([])
  })

  it('changes only the Status, trace targets, count rows, section 7 and the change log; ids and section numbers stay', () => {
    const files = repository()
    const before = new Map(files)
    files.set('src/c/c.spec.ts', "it('four', () => {})\n")
    files.set(fragment('143-devspec.md'), '- A Person — A change.\n')
    files.set(fragment('143-testspec.md'), '- A Person — A change.\n')
    files.set(fragment('143-testspec-7.md'), '**A run.** All pass.\n')
    applyStamp(files, '2026-12-18')
    const owned = /^(\*\*Status:\*\* |\*\*Trace targets:\*\* |\| (Spec files|Blocks) \|)/
    for (const name of DOCS) {
      const now = new Set(lines(files.get(doc(name))))
      expect(lines(before.get(doc(name))).filter((line) => !now.has(line) && !owned.test(line))).toEqual([])
    }
  })

  it('refuses a document whose Status line is not of the expected form, and writes nothing', () => {
    const files = repository()
    files.set(doc('DEVSPEC'), (files.get(doc('DEVSPEC')) ?? '').replace(/^\*\*Status:\*\* .*$/m, '**Status:** draft'))
    files.set(fragment('143-devspec.md'), '- A Person — A change.\n')
    expect(refusal(files, '2026-12-18')).toContain(
      'docs/specs/DEVSPEC.md: no line "**Status:** vX.Y (<note>) · **Last updated:** YYYY-MM-DD"',
    )
  })

  it('refuses a document with no numbered change log, or a missing document', () => {
    const files = repository()
    files.set(doc('PRD'), (files.get(doc('PRD')) ?? '').replace('## 9. Change log', '## 9. History'))
    files.delete(doc('UISPEC'))
    const message = refusal(files, '2026-12-18')
    expect(message).toContain('docs/specs/PRD.md: no "## <n>. Change log" section')
    expect(message).toContain('docs/specs/UISPEC.md: missing')
  })

  it('refuses a date that is not YYYY-MM-DD', () => {
    expect(refusal(repository(), '18-12-2026')).toBe('the date must be YYYY-MM-DD, not "18-12-2026"')
  })

  it("refuses a fragment of another issue than the branch's, and stamps it when no issue is given (--all)", () => {
    const files = repository()
    files.set(fragment('137-devspec.md'), '- A Person — A change.\n')
    expect(refusal(files, '2026-12-18', 143)).toBe(
      "docs/specs/changes/137-devspec.md: belongs to issue #137, not to this branch's #143 (left by another branch?); remove it, or pass --all to stamp it",
    )
    applyStamp(files, '2026-12-18')
    expect(statusVersion(files.get(doc('DEVSPEC')) ?? '')).toBe('v0.24')
  })
})

describe('spec documents: section 7 entries (Git Issue #137)', () => {
  it("dates a section 7 fragment and puts it at the top of section 7, with its issue's change-log line", () => {
    const files = repository()
    files.set(fragment('143-testspec-7.md'), "**The branch's full gates (Git Issue #143).** All pass.\n\n| Measure | Result |\n")
    files.set(fragment('143-testspec.md'), "- A Person — Section 7 gives the branch's full gates.\n")
    applyStamp(files, '2026-12-18')
    const testspec = files.get(doc('TESTSPEC')) ?? ''
    expect(testspec).toContain(
      "## 7. Current pass count\n\n**The branch's full gates (Git Issue #143), 2026-12-18.** All pass.\n\n| Measure | Result |\n\n**An earlier run, 2026-12-17.** All pass.",
    )
    expect(statusVersion(testspec)).toBe('v0.25')
    expect([...files.keys()].filter((file) => file.startsWith('docs/specs/changes/'))).toEqual([])
  })

  it("needs a change-log line in its issue's fragment", () => {
    const files = repository()
    files.set(fragment('143-testspec-7.md'), '**A run.** All pass.\n')
    const problem = 'docs/specs/changes/143-testspec-7.md: needs a change-log line in docs/specs/changes/143-testspec.md'
    expect(check(memoryRepo(files), config)).toContain(problem)
    expect(refusal(files, '2026-12-18')).toContain(problem)
  })

  it.each([
    ['143-testspec-7.md', 'A run. All pass.', 'docs/specs/changes/143-testspec-7.md: expected a paragraph "**<title>.** <text>" (no date: the stamp adds it)'],
    ['143-testspec-7.md', '**A run.**', 'docs/specs/changes/143-testspec-7.md: expected a paragraph "**<title>.** <text>" (no date: the stamp adds it)'],
    ['143-testspec-7.md', '**A run, 2026-12-18.** All pass.', 'docs/specs/changes/143-testspec-7.md: no date in a fragment; the stamp adds it'],
    ['143-devspec-7.md', '**A run.** All pass.', 'docs/specs/changes/143-devspec-7.md: no section fragments for "devspec-7" (testspec-7)'],
    ['143-testspec-7.md', '**A run.** All pass.\r\n', "docs/specs/changes/143-testspec-7.md: CRLF line endings; save the file with LF line endings (your editor's line-ending setting, or dos2unix docs/specs/changes/143-testspec-7.md)"],
  ])('refuses the malformed section fragment %s %j, naming it', (name, text, problem) => {
    const files = repository()
    files.set(fragment(name), text)
    files.set(fragment('143-testspec.md'), '- A Person — A change.\n')
    expect(check(memoryRepo(files), config)).toContain(problem)
    expect(refusal(files, '2026-12-18')).toContain(problem)
  })

  it('refuses a section fragment whose section the document lacks', () => {
    const files = repository()
    files.set(doc('TESTSPEC'), (files.get(doc('TESTSPEC')) ?? '').replace('## 7. Current pass count', '## 8. Current pass count'))
    files.set(fragment('143-testspec-7.md'), '**A run.** All pass.\n')
    files.set(fragment('143-testspec.md'), '- A Person — A change.\n')
    expect(refusal(files, '2026-12-18')).toBe(
      'docs/specs/TESTSPEC.md: no section "## 7." for docs/specs/changes/143-testspec-7.md',
    )
  })
})

describe('spec documents: the check against a base and before main (Git Issue #137)', () => {
  /** The base branch's documents, and a branch with `edit` applied to one document and a DEVSPEC fragment. */
  function branch(name: Doc, edit: (text: string) => string, withFragment = true): { repo: RepoReader; base: RepoReader } {
    const base = repository()
    const files = new Map(base)
    files.set(doc(name), edit(files.get(doc(name)) ?? ''))
    if (withFragment) files.set(fragment('143-devspec.md'), '- A Person — A change.\n')
    return { repo: memoryRepo(files), base: memoryRepo(base) }
  }

  it.each<[Doc, (text: string) => string, string]>([
    ['DEVSPEC', (text) => text.replace('v0.23 (', 'v0.24 ('), 'docs/specs/DEVSPEC.md: the **Status:** version was changed by hand (v0.23 → v0.24) next to fragments; leave it to npm run specs:stamp'],
    ['PRD', (text) => text.replace('v0.16 (', 'v0.17 ('), 'docs/specs/PRD.md: the **Status:** version was changed by hand (v0.16 → v0.17) next to fragments; leave it to npm run specs:stamp'],
    ['UISPEC', (text) => text.replace('(syllable and sentence references)', '(another note)'), 'docs/specs/UISPEC.md: the **Status:** line was changed by hand next to fragments; leave it to npm run specs:stamp'],
    ['DEVSPEC', (text) => `${text}\n- 2026-12-18 — A Person — A change.`, 'docs/specs/DEVSPEC.md: the change log was edited by hand next to fragments; write the line in a fragment'],
    ['PRD', (text) => `${text}\n- 2026-12-18 — A Person — A change.`, 'docs/specs/PRD.md: the change log was edited by hand next to fragments; write the line in a fragment'],
    // Review L3: a document with no fragment of its own, only its Last updated date or its change log changed.
    ['UISPEC', (text) => text.replace('**Last updated:** 2026-12-17', '**Last updated:** 2026-12-18'), 'docs/specs/UISPEC.md: the **Status:** line was changed by hand next to fragments; leave it to npm run specs:stamp'],
    ['TESTSPEC', (text) => text.replace('- 2026-12-17 — A Person — The last line before.', '- 2026-12-17 — A Person — The last line, reworded.'), 'docs/specs/TESTSPEC.md: the change log was edited by hand next to fragments; write the line in a fragment'],
  ])('on a branch with fragments, fails on a hand edit of %s', (name, edit, problem) => {
    const { repo, base } = branch(name, edit)
    expect(check(repo, config, { base })).toEqual([problem])
  })

  it('passes a branch under the old rule (hand edits, no fragments)', () => {
    const { repo, base } = branch('DEVSPEC', (text) => `${text.replace('v0.23 (', 'v0.24 (')}\n- 2026-12-18 — A Person — A change.`, false)
    expect(check(repo, config, { base })).toEqual([])
  })

  it('skips a document the base does not have', () => {
    const files = repository()
    files.set(fragment('143-devspec.md'), '- A Person — A change.\n')
    const base = repository()
    base.delete(doc('UISPEC'))
    expect(check(memoryRepo(files), config, { base: memoryRepo(base) })).toEqual([])
  })

  it('refuses every fragment left when stamping is required, the README aside', () => {
    const files = repository()
    files.set(fragment('README.md'), '# Change-log fragments\n')
    expect(check(memoryRepo(files), config, { requireStamped: true })).toEqual([])
    files.set(fragment('143-devspec.md'), '- A Person — A change.\n')
    expect(check(memoryRepo(files), config, { requireStamped: true })).toEqual([
      'docs/specs/changes/143-devspec.md: not stamped; a pull request into main carries no fragment (run npm run specs:stamp on the branch before it merges into develop; a fragment already on develop needs a fix-up branch from develop that runs npm run specs:stamp -- --all)',
    ])
  })

  it('checks the counts when stamping is required, even with a TESTSPEC fragment pending', () => {
    const files = repository()
    files.set('src/c/c.spec.ts', "it('four', () => {})\n")
    files.set(fragment('143-testspec.md'), '- A Person — A change.\n')
    expect(check(memoryRepo(files), config, { requireStamped: true })).toContain(
      'docs/specs/TESTSPEC.md: count "Blocks": written "3", counted "4" (run npm run specs:stamp)',
    )
  })
})
