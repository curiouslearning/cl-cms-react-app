import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The current docs describe the current stack (spec 015, US4): MUI with the theme in `src/app/theme.ts`. History in
 * `specs/` and `CHANGELOG.md` may mention the former stack and is not scanned. Constitution V.
 */
const root = process.cwd()
const read = (file: string) => readFileSync(join(root, file), 'utf8')

const DOCS = ['README.md', 'AGENTS.md', 'CLAUDE.md'] as const

/** The former stack's names, assembled so this file does not trip `styling.spec.ts`, which scans source for them. */
const FORMER_STACK = new RegExp(['shad', 'cn|rad', 'ix|tail', 'wind'].join(''), 'i')

describe('current docs name the current stack (spec 015, US4)', () => {
  it.each(DOCS)('%s names none of the former UI stack', (file) => {
    expect(read(file)).not.toMatch(FORMER_STACK)
  })

  it.each(DOCS)('%s says MUI', (file) => {
    expect(read(file)).toMatch(/\bMUI\b/)
  })

  it('AGENTS.md (UI conventions and key paths) names the theme tokens, the fonts and the shared building blocks', () => {
    const agents = read('AGENTS.md')
    expect(agents).toMatch(/src\/app\/theme\.ts/)
    expect(agents).toMatch(/system font/i)
    for (const block of ['PageHeader', 'StatusChip', 'SectionCard', 'FilterBar', 'ListDetailLayout']) {
      expect(agents).toContain(block)
    }
    expect(agents).toMatch(/palette\.status|status tones/)
  })

  it('README.md describes the design system: tokens, system fonts and the shared building blocks', () => {
    const readme = read('README.md')
    expect(readme).toMatch(/src\/app\/theme\.ts/)
    expect(readme).toMatch(/system font/i)
    expect(readme).toContain('src/shared/ui')
  })
})
