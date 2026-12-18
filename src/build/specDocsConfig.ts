/**
 * This repository's settings for the spec-documents script (Git Issue 137; specs/143-spec-numbers-fast-flow; the
 * engine is `specDocs.ts`, the entry `scripts/specs.mjs`). The stamp writes the TESTSPEC's section 3 table from the
 * spec files git tracks: each layer's spec files and blocks (section 3's grep pattern), the Total and the `it.each`
 * blocks. The per-section counts (sections 8 to 31) are not written: their cells and prose carry notes no pattern
 * reproduces (spec.md, Clarifications). Section 7 takes dated entries. Plain, erasable TypeScript, like the engine.
 */
import type { CountRow, RepoReader, SpecDocsConfig } from './specDocs'

const SPEC_FILE = /\.spec\.tsx?$/
/** A type argument: `<Role>`, one level of nesting (`<[string, Decoder<unknown>]>`) and arrow types (`() => T`). */
const TYPE_ARGUMENT = '<(?:=>|[^<>]|<(?:=>|[^<>])*>)*>'
/** Section 3's block pattern: `it(`, `test(`, `it.each(`, `test.each(`, also with a type argument (`it.each<Role>(`). */
export const BLOCK = new RegExp(`^\\s*(it|test)(\\.each)?(${TYPE_ARGUMENT})?\\s*[(\`]`)
/** The `it.each` and `test.each` blocks of `BLOCK`, which expand at run time (a part of the Total, so the same shape). */
export const EACH = new RegExp(`^\\s*(it|test)\\.each(${TYPE_ARGUMENT})?\\s*[(\`]`)

/** One row of section 3's table: its spec files are those `holds` accepts. */
export interface Layer {
  label: string
  /** The table's Where cell, given the layer's spec files. */
  where(repo: RepoReader, files: readonly string[]): string
  holds(file: string): boolean
}

const specFiles = (repo: RepoReader): string[] => repo.tracked('src').filter((file) => SPEC_FILE.test(file))
const linesMatching = (repo: RepoReader, files: readonly string[], pattern: RegExp): number =>
  files.reduce((sum, file) => sum + (repo.read(file) ?? '').split('\n').filter((line) => pattern.test(line)).length, 0)

const fixed =
  (cell: string) =>
  (): string =>
    cell

export const LAYERS: readonly Layer[] = [
  {
    label: 'Feature component, page and model specs',
    where: fixed('`src/features/<feature>/{components,model,builder,editor,versions}`'),
    holds: (file) => file.startsWith('src/features/'),
  },
  {
    label:
      'App-level specs (accessibility, focus, routing, shell, navigation labels, architecture and source rules, theme, start-up, workflows, web image)',
    where: fixed('`src/app/*.spec.ts(x)`'),
    holds: (file) => /^src\/app\/[^/]+$/.test(file),
  },
  {
    label: 'App shell layout and error pages',
    where: fixed('`src/app/layout/`, `src/app/pages/`'),
    holds: (file) => /^src\/app\/(layout|pages)\//.test(file),
  },
  {
    label:
      "Build output analysis and the spec documents' numbers (chunk graph, prefetch manifest, inline rule, `specs:stamp` and `specs:check`)",
    where: fixed('`src/build/`'),
    holds: (file) => file.startsWith('src/build/'),
  },
  {
    label: 'API client: entry, errors, mode selection',
    where: fixed('`src/shared/api/*.spec.ts(x)`'),
    holds: (file) => /^src\/shared\/api\/[^/]+$/.test(file),
  },
  {
    label: 'API client: HTTP implementation and DTO decoders',
    where: fixed('`src/shared/api/http/`'),
    holds: (file) => file.startsWith('src/shared/api/http/'),
  },
  {
    label: 'API client: Firebase Google sign-in',
    where: fixed('`src/shared/api/firebase/`'),
    holds: (file) => file.startsWith('src/shared/api/firebase/'),
  },
  {
    label: 'Mock API (the test backend)',
    where: (repo, files) => {
      const schema = files.filter((file) => file.startsWith('src/shared/api/mock/schema/'))
      const count = schema.length
      return `\`src/shared/api/mock/\` (incl. \`schema/\`, ${String(count)} file${count === 1 ? '' : 's'}, ${String(linesMatching(repo, schema, BLOCK))})`
    },
    holds: (file) => file.startsWith('src/shared/api/mock/'),
  },
  {
    label: 'Shared UI building blocks',
    where: fixed('`src/shared/ui/`'),
    holds: (file) => file.startsWith('src/shared/ui/'),
  },
  {
    label: 'Shared hooks and helpers',
    where: fixed('`src/shared/hooks/`, `src/shared/lib/`'),
    holds: (file) => /^src\/shared\/(hooks|lib)\//.test(file),
  },
  {
    label: 'Test environment and contract fixtures',
    where: fixed('`src/test/`'),
    holds: (file) => file.startsWith('src/test/'),
  },
]

const layerRow = (layer: Layer): CountRow => ({
  label: layer.label,
  value: (repo) => {
    const files = specFiles(repo).filter((file) => layer.holds(file))
    return `${layer.where(repo, files)} | ${String(files.length)} | ${String(linesMatching(repo, files, BLOCK))}`
  },
})

/** What the entry says when git does not see a repository here (the two ways a gate container gets there). */
export const NOT_A_REPOSITORY =
  'not in a git repository as git sees it, and the counts are taken from the files git tracks. In a container: a git worktree\'s .git points outside the mount (mount the main repository\'s .git at the same path), or git refuses a repository owned by another user as "dubious ownership" (git config --global --add safe.directory \'*\'); env.README.md gives a command that works'

/** What the entry and the tests say when `git` is not on the PATH (the slim gate image has none). */
export const GIT_MISSING =
  'the gate container needs git: git is not on the PATH; install it as env.README.md shows ("Full local run in Docker": apt-get install git)'

export const specDocsConfig: SpecDocsConfig = {
  specsDir: 'docs/specs',
  documents: ['PRD', 'DEVSPEC', 'UISPEC', 'TESTSPEC'],
  fragmentsDir: 'docs/specs/changes',
  countsDocument: 'TESTSPEC',
  sectionFragments: [{ document: 'TESTSPEC', section: '7' }],
  countRows: [
    ...LAYERS.map(layerRow),
    {
      label: '**Total**',
      value: (repo) => {
        const files = specFiles(repo)
        return `| **${String(files.length)}** | **${String(linesMatching(repo, files, BLOCK))}**`
      },
    },
    {
      label: 'Of these, `it.each` and `test.each` blocks (each expands at run time)',
      value: (repo) => `| | ${String(linesMatching(repo, specFiles(repo), EACH))}`,
    },
  ],
}
