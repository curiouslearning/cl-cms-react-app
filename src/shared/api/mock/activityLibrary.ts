import type { ActivityLibraryApi } from '../CmsApi'
import type {
  ActivityBook,
  ActivityBookDetail,
  ActivityEngine,
  ActivityLanguage,
  ItemKind,
  TierSummary,
  TierVersion,
} from '../types'
import { findCore, findEngine, findLanguage, type ItemRecord, type MockDb } from './db'
import { buildLanguageApps } from './languageApps'
import type { MockRequirementLists } from './requirements'
import { notFound, type MockRuntime } from './runtime'

const byText = (a: string, b: string) => a.localeCompare(b, 'en')

const version = (item: ItemRecord): TierVersion => ({
  id: item.id,
  version: item.version,
  versionNotes: item.versionNotes,
  size: item.size,
  // The mock extracts nothing, so it never knows the pack's size or file count.
  packBytes: null,
  fileCount: null,
  hasIcon: item.hasIcon,
  uploadedBy: item.uploadedBy,
  createdAt: item.createdAt,
})

/** One tier's versions, newest first. */
function versionsOf(db: MockDb, kind: ItemKind, engineSlug: string, bookSlug: string | null, langCode: string | null): TierVersion[] {
  return db.items
    .filter((i) => i.kind === kind && i.engineSlug === engineSlug && i.bookSlug === bookSlug && i.langCode === langCode)
    .sort((a, b) => b.version - a.version)
    .map(version)
}

const summary = (versions: readonly TierVersion[]): TierSummary => ({ count: versions.length, newest: versions[0] ?? null })

/** Every engine slug the API would list: a record, a reserved slug or an upload. */
const engineSlugs = (db: MockDb) => [...new Set([...db.engineSlugs, ...db.engines.map((e) => e.slug), ...db.items.map((i) => i.engineSlug)])]

/** The language tiers under an engine (`bookSlug` null) or a book, by language name. */
function languagesOf(db: MockDb, engineSlug: string, bookSlug: string | null): ActivityLanguage[] {
  const codes = new Set(
    db.items.filter((i) => i.kind === 'lang' && i.engineSlug === engineSlug && i.bookSlug === bookSlug).map((i) => i.langCode ?? ''),
  )
  return [...codes]
    .map((code) => ({
      langCode: code,
      languageDisplayName: findLanguage(db, code)?.displayName ?? null,
      lang: summary(versionsOf(db, 'lang', engineSlug, bookSlug, code)),
    }))
    .sort((a, b) => byText(a.languageDisplayName ?? a.langCode, b.languageDisplayName ?? b.langCode))
}

/** A book: a reserved core slug (its title is set by its first core upload) or uploads under its slug. */
function book(db: MockDb, engineSlug: string, slug: string): ActivityBook {
  const title = findCore(db, engineSlug, slug)?.title ?? null
  return {
    slug,
    title: title ?? slug,
    initialized: title !== null,
    core: summary(versionsOf(db, 'core', engineSlug, slug, null)),
    languages: languagesOf(db, engineSlug, slug),
  }
}

function engine(db: MockDb, slug: string): ActivityEngine {
  const record = findEngine(db, slug)
  const bookSlugs = new Set([
    ...db.cores.filter((c) => c.engineSlug === slug).map((c) => c.slug),
    ...db.items.flatMap((i) => (i.engineSlug === slug && i.bookSlug !== null ? [i.bookSlug] : [])),
  ])
  return {
    slug,
    title: record?.title ?? slug,
    kind: record?.hasCoreLevel ? 'book-player' : 'game',
    initialized: record !== undefined,
    engine: summary(versionsOf(db, 'engine', slug, null, null)),
    books: [...bookSlugs].map((b) => book(db, slug, b)).sort((a, b) => byText(a.title, b.title)),
    languages: languagesOf(db, slug, null),
  }
}

function knownEngine(db: MockDb, slug: string): ActivityEngine {
  if (!engineSlugs(db).includes(slug)) throw notFound(`Unknown engine "${slug}"`)
  return engine(db, slug)
}

/**
 * Git Issue #46: the activity library's three reads, built from the mock's engines, books, uploads, requirement lists
 * and language apps, as the API builds them (engines and books by title, languages by name, versions newest first).
 * The mock's engines have no user type: it answers `child`, the API's default.
 */
export function mockActivityLibrary(rt: MockRuntime, lists: MockRequirementLists): ActivityLibraryApi {
  return {
    tree: () =>
      rt.call('signed-in', () => ({
        engines: engineSlugs(rt.db)
          .map((slug) => engine(rt.db, slug))
          .sort((a, b) => byText(a.title, b.title)),
      })),
    engine: (slug) =>
      rt.call('signed-in', () => {
        const found = knownEngine(rt.db, slug)
        const record = findEngine(rt.db, slug)
        const books: ActivityBookDetail[] = found.books.map((b) => ({
          ...b,
          versions: versionsOf(rt.db, 'core', slug, b.slug, null),
          requirements: lists.inForce({ engineSlug: slug, coreSlug: b.slug }),
        }))
        return {
          ...found,
          settings: record
            ? { orientation: record.orientation, userType: 'child', cacheable: record.cacheable, urlTemplate: record.urlTemplate }
            : null,
          versions: versionsOf(rt.db, 'engine', slug, null, null),
          requirements: lists.inForce({ engineSlug: slug, coreSlug: null }),
          books,
        }
      }),
    language: (slug, code, bookSlug) =>
      rt.call('signed-in', () => {
        const found = knownEngine(rt.db, slug)
        const versions = versionsOf(rt.db, 'lang', slug, bookSlug, code)
        if (versions.length === 0) throw notFound(`No "${code}" versions for this activity`)
        const language = findLanguage(rt.db, code)
        const appKey = bookSlug === null ? slug : `${slug}:${bookSlug}`
        const listed = language ? buildLanguageApps(rt.db, code, rt.nowIso()).apps.find((a) => a.appKey === appKey) : undefined
        const app = listed
          ? { appKey, state: listed.state, title: listed.title, visible: listed.visible, problems: listed.problems, packs: listed.packs }
          : null
        return {
          engine: { slug, title: found.title, kind: found.kind },
          book: bookSlug === null ? null : { slug: bookSlug, title: findCore(rt.db, slug, bookSlug)?.title ?? bookSlug },
          language: { code, displayName: language?.displayName ?? null },
          versions,
          app,
          library: listed ? lists.appCheck({ engineSlug: slug, coreSlug: bookSlug }, code, { appId: listed.appId, title: listed.title }) : null,
        }
      }),
  }
}
