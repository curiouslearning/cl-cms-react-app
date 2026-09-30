import type {
  Channel,
  InventoryItem,
  Language,
  Manifest,
  ManifestDraft,
  ManifestEntry,
  ManifestSummary,
} from '@/shared/api'

export const PROTECTED_MANIFEST_NAME = 'all-development'

/**
 * How an entry change reaches the server: saved at once (checklist), re-validated until "Save manifest", or kept
 * local when the change cannot affect resolution (title, user type, cacheable).
 */
export type EntriesChange = 'persist' | 'validate' | 'local'

/** The all-development manifest is maintained automatically and can't be edited or deleted. */
export function isProtected(manifest: Pick<ManifestDraft, 'type' | 'name'>): boolean {
  return manifest.type === 'other' && manifest.name === PROTECTED_MANIFEST_NAME
}

/** Read-only for contributors everywhere, and for everyone on the protected manifest. */
export function isReadOnly(canEdit: boolean, manifest: Pick<ManifestDraft, 'type' | 'name'>): boolean {
  return !canEdit || isProtected(manifest)
}

export function emptyDraft(): ManifestDraft {
  return {
    type: 'other',
    name: '',
    langCode: null,
    displayName: '',
    displayNameNative: '',
    description: '',
    enabled: true,
    entries: [],
  }
}

export function toDraft(manifest: Manifest): ManifestDraft {
  const { type, name, langCode, displayName, displayNameNative, description, enabled, entries } = manifest
  return { type, name, langCode, displayName, displayNameNative, description, enabled, entries }
}

/** The first problem that blocks saving, or `null`. */
export function validateDraft(draft: ManifestDraft): string | null {
  if (!draft.name.trim()) return 'Name is required'
  if (draft.type === 'language' && !draft.langCode) return 'Language manifests need a language code'
  return null
}

// ── Content combos (engine + optional core + language) ───────────────────────

export interface Combo {
  readonly key: string
  readonly engineSlug: string
  readonly bookSlug: string | null
  readonly langCode: string
  readonly label: string
}

/** Identifies an engine/core pair; a language manifest holds at most one entry per pair. */
export function comboKey(engineSlug: string, bookSlug: string | null): string {
  return `${engineSlug}|${bookSlug ?? ''}`
}

/** Key under which the editor remembers an unticked entry's settings: language + engine + core. */
export function stashKey(entry: Pick<ManifestEntry, 'engineSlug' | 'bookSlug' | 'langCode'>): string {
  return `${entry.langCode}|${comboKey(entry.engineSlug, entry.bookSlug)}`
}

export function entryLabel(entry: Pick<ManifestEntry, 'engineSlug' | 'bookSlug' | 'langCode'>): string {
  return [entry.engineSlug, entry.bookSlug, entry.langCode].filter(Boolean).join(' / ')
}

function uniqueCombos(items: readonly InventoryItem[], label: (item: InventoryItem) => string, filter: (item: InventoryItem) => boolean) {
  const seen = new Set<string>()
  const out: Combo[] = []
  for (const item of items) {
    if (item.kind !== 'lang' || !item.langCode || !filter(item)) continue
    const key = `${comboKey(item.engineSlug, item.bookSlug)}|${item.langCode}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ key, engineSlug: item.engineSlug, bookSlug: item.bookSlug, langCode: item.langCode, label: label(item) })
  }
  return out.sort((a, b) => a.label.localeCompare(b.label))
}

/** Every language pack combo in the inventory ("Engine / core / Language"), for "other" manifests. */
export function allCombos(items: readonly InventoryItem[]): Combo[] {
  return uniqueCombos(
    items,
    (i) => [i.engineTitle, i.bookSlug, i.languageDisplayName ?? i.langCode].filter(Boolean).join(' / '),
    () => true,
  )
}

/** The engine/core combos available in one language ("Engine / Core title"), for language manifests. */
export function languageCombos(items: readonly InventoryItem[], langCode: string): Combo[] {
  return uniqueCombos(
    items,
    (i) => [i.engineTitle, i.bookTitle ?? i.bookSlug].filter(Boolean).join(' / '),
    (i) => i.langCode === langCode,
  ).map((c) => ({ ...c, key: comboKey(c.engineSlug, c.bookSlug) }))
}

export function newEntry(combo: Pick<Combo, 'engineSlug' | 'bookSlug' | 'langCode'>, channel: Channel = 'production'): ManifestEntry {
  return {
    engineSlug: combo.engineSlug,
    bookSlug: combo.bookSlug,
    langCode: combo.langCode,
    channel,
    pinnedVersion: null,
    title: null,
    userType: null,
    cacheable: true,
  }
}

// ── Language checklist ───────────────────────────────────────────────────────

export interface ChecklistRow {
  readonly key: string
  readonly label: string
  readonly combo: Combo
  /** Index into `entries`, or -1 when the row is not included. */
  readonly entryIndex: number
}

export function entryIndexFor(entries: readonly ManifestEntry[], key: string, langCode: string): number {
  return entries.findIndex((e) => comboKey(e.engineSlug, e.bookSlug) === key && e.langCode === langCode)
}

/**
 * One row per engine/core available in the manifest's language, plus rows for included entries that no longer
 * match anything in the inventory, so they can still be unticked.
 */
export function checklistRows(entries: readonly ManifestEntry[], items: readonly InventoryItem[], langCode: string): ChecklistRow[] {
  const combos = languageCombos(items, langCode)
  const known = new Set(combos.map((c) => c.key))
  const rows: ChecklistRow[] = combos.map((combo) => ({
    key: combo.key,
    label: combo.label,
    combo,
    entryIndex: entryIndexFor(entries, combo.key, langCode),
  }))
  entries.forEach((entry, index) => {
    const key = comboKey(entry.engineSlug, entry.bookSlug)
    if (known.has(key)) return
    const label = `${[entry.engineSlug, entry.bookSlug].filter(Boolean).join(' / ')} (not in inventory)`
    rows.push({ key, label, combo: { key, engineSlug: entry.engineSlug, bookSlug: entry.bookSlug, langCode: entry.langCode, label }, entryIndex: index })
  })
  return rows
}

/** Stored versions of a language pack, newest first (for the pinned-version options). */
export function langVersions(
  items: readonly InventoryItem[],
  entry: Pick<ManifestEntry, 'engineSlug' | 'bookSlug' | 'langCode'>,
): InventoryItem[] {
  return items
    .filter((i) => i.kind === 'lang' && i.engineSlug === entry.engineSlug && i.bookSlug === entry.bookSlug && i.langCode === entry.langCode)
    .sort((a, b) => b.version - a.version)
}

/**
 * Picks a language for a language manifest: takes its names from the Languages list and drops entries of other
 * languages (returned so the editor can remember their settings).
 */
export function applyLanguage(
  draft: ManifestDraft,
  langCode: string | null,
  languages: readonly Language[],
): { draft: ManifestDraft; dropped: ManifestEntry[] } {
  const language = languages.find((l) => l.code === langCode)
  const keep = draft.entries.filter((e) => !langCode || e.langCode === langCode)
  const dropped = draft.entries.filter((e) => langCode && e.langCode !== langCode)
  return {
    draft: {
      ...draft,
      langCode,
      displayName: language?.displayName ?? draft.displayName,
      displayNameNative: language?.displayNameNative ?? draft.displayNameNative,
      entries: keep,
    },
    dropped,
  }
}

// ── List helpers ─────────────────────────────────────────────────────────────

export function moveItem<T>(list: readonly T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction
  const a = list[index]
  const b = list[target]
  if (a === undefined || b === undefined) return [...list]
  const next = [...list]
  next[index] = b
  next[target] = a
  return next
}

export function removeAt<T>(list: readonly T[], index: number): T[] {
  return list.filter((_, i) => i !== index)
}

export function replaceAt<T>(list: readonly T[], index: number, value: T): T[] {
  return list.map((item, i) => (i === index ? value : item))
}

export type SummaryStatus =
  | { readonly kind: 'ok' }
  | { readonly kind: 'issues'; readonly broken: number; readonly dev: number }

export function summaryStatus(summary: Pick<ManifestSummary, 'brokenEntryCount' | 'devEntryCount'>): SummaryStatus {
  return summary.brokenEntryCount || summary.devEntryCount
    ? { kind: 'issues', broken: summary.brokenEntryCount, dev: summary.devEntryCount }
    : { kind: 'ok' }
}
