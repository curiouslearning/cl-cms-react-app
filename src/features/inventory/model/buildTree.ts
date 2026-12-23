import type { InventoryItem, ItemKind } from '@/shared/api'

export interface CoreNode {
  readonly slug: string
  readonly title: string
  readonly coreItems: readonly InventoryItem[]
  readonly langs: readonly InventoryItem[]
  /** `"2 lang"`: the languages of its packs, each counted once (Git Issue 150). */
  readonly countLabel: string
}

export interface EngineNode {
  readonly slug: string
  readonly title: string
  readonly hasCoreLevel: boolean
  readonly engineItems: readonly InventoryItem[]
  readonly cores: readonly CoreNode[]
  /** Language packs directly under the engine (engines without a core level). */
  readonly langs: readonly InventoryItem[]
  /** `"2 core"` for core-level engines, otherwise `"3 lang"`: the languages of its packs, each counted once. */
  readonly countLabel: string
}

export function languageName(item: Pick<InventoryItem, 'languageDisplayName' | 'langCode'>): string {
  return item.languageDisplayName ?? item.langCode ?? '(lang)'
}

/**
 * The game a version belongs to, for its buttons' names (Git Issue 150): the engine's title for its runtimes and its
 * own language packs; for a book's core and language packs, the book's title with the engine's in brackets (the
 * book's slug while it has no title, as the tree's heading).
 */
export function gameTitle(item: Pick<InventoryItem, 'engineTitle' | 'bookSlug' | 'bookTitle'>): string {
  return item.bookSlug ? `${item.bookTitle ?? item.bookSlug} (${item.engineTitle})` : item.engineTitle
}

/** How many languages these packs are in: one per language, however many versions it has (Git Issue 150). */
function languageCount(langs: readonly InventoryItem[]): number {
  return new Set(langs.map((item) => item.langCode ?? languageName(item))).size
}

const byVersionDesc = (a: InventoryItem, b: InventoryItem) => b.version - a.version
const byLanguage = (a: InventoryItem, b: InventoryItem) => languageName(a).localeCompare(languageName(b)) || byVersionDesc(a, b)

interface MutableCore {
  slug: string
  title: string
  coreItems: InventoryItem[]
  langs: InventoryItem[]
}

/** Groups the flat inventory into engine → core → language pack, sorted as the old admin page did. */
export function buildTree(items: readonly InventoryItem[]): EngineNode[] {
  const engines = new Map<
    string,
    { title: string; hasCoreLevel: boolean; engineItems: InventoryItem[]; cores: Map<string, MutableCore>; langs: InventoryItem[] }
  >()

  for (const item of items) {
    let engine = engines.get(item.engineSlug)
    if (!engine) {
      engine = { title: item.engineTitle, hasCoreLevel: item.engineHasCoreLevel, engineItems: [], cores: new Map(), langs: [] }
      engines.set(item.engineSlug, engine)
    }
    const core = (slug: string) => {
      let node = engine.cores.get(slug)
      if (!node) {
        node = { slug, title: item.bookTitle ?? slug, coreItems: [], langs: [] }
        engine.cores.set(slug, node)
      }
      return node
    }
    switch (item.kind) {
      case 'engine':
        engine.engineItems.push(item)
        break
      case 'core':
        core(item.bookSlug ?? '(core)').coreItems.push(item)
        break
      case 'lang':
        if (item.bookSlug) core(item.bookSlug).langs.push(item)
        else engine.langs.push(item)
        break
      default: {
        const exhaustive: never = item.kind
        throw new Error(`Unknown item kind ${String(exhaustive)}`)
      }
    }
  }

  return [...engines.entries()]
    .map(([slug, e]): EngineNode => {
      const cores = [...e.cores.values()]
        .map(
          (c): CoreNode => ({
            ...c,
            coreItems: [...c.coreItems].sort(byVersionDesc),
            langs: [...c.langs].sort(byLanguage),
            countLabel: `${String(languageCount(c.langs))} lang`,
          }),
        )
        .sort((a, b) => a.title.localeCompare(b.title))
      const langs = [...e.langs].sort(byLanguage)
      return {
        slug,
        title: e.title,
        hasCoreLevel: e.hasCoreLevel,
        engineItems: [...e.engineItems].sort(byVersionDesc),
        cores,
        langs,
        countLabel: e.hasCoreLevel ? `${cores.length} core` : `${String(languageCount(langs))} lang`,
      }
    })
    .sort((a, b) => a.title.localeCompare(b.title))
}

const KIND_LABEL: Record<ItemKind, string> = {
  engine: 'Engine runtime',
  core: 'Core pack',
  lang: 'Language pack',
}

/** `"Language pack — word-garden / the-fox / Swahili (v1)"`, used in confirmations and dialogs. */
export function describeItem(
  item: Pick<InventoryItem, 'kind' | 'engineSlug' | 'bookSlug' | 'langCode' | 'version'> & { readonly languageDisplayName?: string | null },
): string {
  const bits = [item.engineSlug]
  if (item.bookSlug) bits.push(item.bookSlug)
  if (item.kind === 'lang') bits.push(item.languageDisplayName ?? item.langCode ?? '(lang)')
  return `${KIND_LABEL[item.kind]} — ${bits.join(' / ')} (v${item.version})`
}
