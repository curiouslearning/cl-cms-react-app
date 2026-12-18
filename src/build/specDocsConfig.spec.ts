import { execFileSync } from 'node:child_process'

import { countedValues, type RepoReader } from './specDocs'
import { BLOCK, EACH, LAYERS, specDocsConfig } from './specDocsConfig'

/**
 * This repository's settings for the spec-documents script (Git Issue #137, specs/143-spec-numbers-fast-flow): the
 * TESTSPEC section 3 table is written from the spec files git tracks, one row per layer, the Total and the `it.each`
 * blocks. The per-section counts (sections 8 to 31) stay by hand (spec.md, Clarifications).
 */

function memoryRepo(files: Record<string, string>): RepoReader {
  const list = (dir: string) => Object.keys(files).filter((file) => file.startsWith(`${dir}/`)).sort()
  return { read: (file) => files[file], list, tracked: list }
}

const blocks = (count: number) => "it('a case', () => {})\n".repeat(count)

describe("spec documents' settings for this repository (Git Issue #137)", () => {
  it('names the four documents, the fragments folder and section 7 for dated entries', () => {
    expect(specDocsConfig).toMatchObject({
      specsDir: 'docs/specs',
      documents: ['PRD', 'DEVSPEC', 'UISPEC', 'TESTSPEC'],
      fragmentsDir: 'docs/specs/changes',
      countsDocument: 'TESTSPEC',
      sectionFragments: [{ document: 'TESTSPEC', section: '7' }],
    })
  })

  it('writes each layer row of section 3 (its Where cell, spec files, blocks), the Total and the it.each blocks', () => {
    const repo = memoryRepo({
      'src/features/a/components/A.spec.tsx': blocks(2),
      'src/features/a/model/a.spec.ts': `${blocks(1)}  it.each([1, 2])('each %s', () => {})\n`,
      'src/features/a/components/A.tsx': blocks(9),
      'src/app/App.spec.tsx': "  test('app', () => {})\n",
      'src/app/layout/SideNav.spec.tsx': blocks(1),
      'src/build/specDocs.spec.ts': blocks(3),
      'src/shared/api/errors.spec.ts': blocks(1),
      'src/shared/api/http/transport.spec.ts': blocks(1),
      'src/shared/api/firebase/google.spec.ts': blocks(1),
      'src/shared/api/mock/db.spec.ts': blocks(2),
      'src/shared/api/mock/schema/compile.spec.ts': `${blocks(1)}  test.each<number>([1])('each %s', () => {})\n`,
      'src/shared/ui/button.spec.tsx': blocks(1),
      'src/shared/lib/format.spec.ts': blocks(1),
      'src/shared/hooks/useAsync.spec.tsx': blocks(1),
      'src/test/fixtures.spec.ts': blocks(1),
    })
    expect([...countedValues(repo, specDocsConfig)]).toEqual([
      ['Feature component, page and model specs', '`src/features/<feature>/{components,model,builder,editor,versions}` | 2 | 4'],
      [
        'App-level specs (accessibility, focus, routing, shell, navigation labels, architecture and source rules, theme, start-up, workflows, web image)',
        '`src/app/*.spec.ts(x)` | 1 | 1',
      ],
      ['App shell layout and error pages', '`src/app/layout/`, `src/app/pages/` | 1 | 1'],
      [
        "Build output analysis and the spec documents' numbers (chunk graph, prefetch manifest, inline rule, `specs:stamp` and `specs:check`)",
        '`src/build/` | 1 | 3',
      ],
      ['API client: entry, errors, mode selection', '`src/shared/api/*.spec.ts(x)` | 1 | 1'],
      ['API client: HTTP implementation and DTO decoders', '`src/shared/api/http/` | 1 | 1'],
      ['API client: Firebase Google sign-in', '`src/shared/api/firebase/` | 1 | 1'],
      ['Mock API (the test backend)', '`src/shared/api/mock/` (incl. `schema/`, 1 file, 2) | 2 | 4'],
      ['Shared UI building blocks', '`src/shared/ui/` | 1 | 1'],
      ['Shared hooks and helpers', '`src/shared/hooks/`, `src/shared/lib/` | 2 | 2'],
      ['Test environment and contract fixtures', '`src/test/` | 1 | 1'],
      ['**Total**', '| **14** | **20**'],
      ['Of these, `it.each` and `test.each` blocks (each expands at run time)', '| | 2'],
    ])
  })

  it("counts section 3's grep pattern: it, test and their .each, also with a type argument, and nothing else", () => {
    const counted = [
      "it('a', () => {})",
      "  test('b', () => {})",
      "it.each(['x'])('c %s', () => {})",
      "  test.each<Role>(roles)('d %s', () => {})",
      'it.each`',
      "it ('e', () => {})",
    ]
    const notCounted = ["describe('f', () => {})", "describe.each(['x'])('g', () => {})", 'const it = 1', "  // it('h')", 'split(']
    expect(counted.filter((line) => BLOCK.test(line))).toEqual(counted)
    expect(notCounted.filter((line) => BLOCK.test(line))).toEqual([])
    expect(['it.each([1])', '  test.each<Role>(roles)', 'it.each(\n'].every((line) => EACH.test(line))).toBe(true)
    expect(EACH.test("it('a', () => {})")).toBe(false)
  })

  it('counts in the it.each row only the .each lines the block pattern counts, so the row is a part of the Total (Fix T002)', () => {
    const repo = memoryRepo({
      'src/features/a/model/a.spec.ts': "it.each([1])('each %s', () => {})\nit.each<A<B<C>>>([\n",
    })
    expect(new Map(countedValues(repo, specDocsConfig)).get('**Total**')).toBe('| **1** | **1**')
    expect(new Map(countedValues(repo, specDocsConfig)).get('Of these, `it.each` and `test.each` blocks (each expands at run time)')).toBe(
      '| | 1',
    )
  })

  it('counts an it.each or test.each whose type argument nests one level, or holds an arrow type (review L2)', () => {
    const lines = [
      'it.each<A<B>>([1])',
      '  test.each<[string, Decoder<unknown>, unknown, string]>([',
      '  it.each<[string, () => Promise<unknown>]>([',
      'it.each<[Doc, (text: string) => string, string]>([',
    ]
    expect(lines.filter((line) => BLOCK.test(line))).toEqual(lines)
    expect(lines.filter((line) => EACH.test(line))).toEqual(lines)
    expect(BLOCK.test('it.each<A<B<C>>>([1])')).toBe(false)
  })

  it('puts every spec file git tracks in this repository in exactly one layer', () => {
    const tracked = execFileSync('git', ['ls-files', '-z', '--', 'src'], { encoding: 'utf8' })
      .split('\0')
      .filter((file) => /\.spec\.tsx?$/.test(file))
    expect(tracked.length).toBeGreaterThan(0)
    expect(tracked.filter((file) => LAYERS.filter((layer) => layer.holds(file)).length !== 1)).toEqual([])
  })
})
