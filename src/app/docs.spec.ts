import { existsSync, readFileSync } from 'node:fs'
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
    expect(agents).toMatch(/self-hosted/i)
    expect(agents).toMatch(/@fontsource/)
    expect(agents).not.toMatch(/palette\.sidebar/)
    for (const block of ['PageHeader', 'StatusChip', 'SectionCard', 'FilterBar', 'ListDetailLayout']) {
      expect(agents).toContain(block)
    }
    expect(agents).toMatch(/palette\.status|status tones/)
  })

  it('README.md describes the design system: tokens, the self-hosted fonts, the switch and the shared building blocks', () => {
    const readme = read('README.md')
    expect(readme).toMatch(/src\/app\/theme\.ts/)
    expect(readme).toMatch(/Curious Learning design system/)
    expect(readme).toMatch(/self-hosted/i)
    expect(readme).toMatch(/Appearance/)
    expect(readme).not.toMatch(/dark sidebar/)
    expect(readme).toContain('src/shared/ui')
  })
})

describe('the README describes the app as it is (spec 077, US6)', () => {
  it('names only files and folders of this repository that exist', () => {
    const named = [...read('README.md').matchAll(/`((?:src|scripts|docs|specs)\/[\w./-]+)`/g)].map((m) => m[1] ?? '')
    expect(named.length).toBeGreaterThan(0)
    expect(named.filter((path) => !existsSync(join(root, path)))).toEqual([])
  })

  it('gives no operation count that goes out of date', () => {
    expect(read('README.md')).not.toMatch(/All \d+ `CmsApi` operations/)
  })

  it('lists the routes the app has', () => {
    const readme = read('README.md')
    for (const route of ['/:code', '/library', '/ui-text', '/inventory/requirements']) expect(readme).toContain(`\`${route}\``)
  })

  it('says `/` opens Home, not Languages (Git Issue 111)', () => {
    const readme = read('README.md')
    expect(readme).toContain('`/` (Home')
    expect(readme.replace(/\s+/g, ' ')).not.toContain('`/` goes to `/languages`')
  })
})

