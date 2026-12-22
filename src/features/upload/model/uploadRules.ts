import type { EngineMeta, Orientation, RequirementsUploadNotice, ReservedCore, ReservedEngine, SchemaUploadNotice } from '@/shared/api'

export interface EngineFormValues {
  readonly title: string
  readonly urlTemplate: string
  readonly hasCoreLevel: boolean
  readonly orientation: Orientation
}

/**
 * The largest app icon a language pack upload may carry: the API's icon limit (`DEFAULT_UPLOAD_LIMITS.icon`, 2 MiB,
 * refused with 413 when larger). Checked in the form so the editor does not wait for the whole ZIP first (spec 019).
 */
export const MAX_ICON_BYTES = 2 * 1024 * 1024

const BLANK_ENGINE: EngineFormValues = { title: '', urlTemplate: '', hasCoreLevel: false, orientation: 'portrait' }

/** Engine form values for a picked reservation: its metadata once initialized, blanks before. */
export function engineFormFor(reserved: ReservedEngine | undefined): EngineFormValues {
  const engine = reserved?.engine
  if (!engine) return BLANK_ENGINE
  return { title: engine.title, urlTemplate: engine.urlTemplate, hasCoreLevel: engine.hasCoreLevel, orientation: engine.orientation }
}

/**
 * The engine metadata to send with an engine upload. Contributors may initialize a reservation, but an initialized
 * engine's metadata is protected: they send none (the server rejects it otherwise).
 */
export function engineUploadMeta(reserved: ReservedEngine | undefined, canEdit: boolean, values: EngineFormValues): EngineMeta | null {
  if (reserved?.initialized && !canEdit) return null
  return { ...values, title: values.title.trim(), urlTemplate: values.urlTemplate.trim() }
}

/** The API's rule for a content slug (`ContentSlug`): lowercase letters, digits and hyphens, a letter or digit first. */
const CONTENT_SLUG = /^[a-z0-9][a-z0-9-]*$/

/** The API's longest content slug (`ContentSlug`'s `maxLength`). */
const SLUG_MAX = 64

/**
 * What is wrong with a new engine or core slug, in the form's words, or null when the API's `ContentSlug` rule takes
 * it. Checked before the "permanent" question, so no one confirms a slug the API then refuses (Git Issue 150). The
 * value is trimmed first, as the API does.
 */
export function slugProblem(kind: 'engine' | 'core', value: string): string | null {
  const slug = value.trim()
  if (CONTENT_SLUG.test(slug) && slug.length <= SLUG_MAX) return null
  const which = kind === 'engine' ? 'An engine' : 'A core'
  return `${which} slug can have only lowercase letters, digits and hyphens, must start with a letter or digit, and can be at most ${String(SLUG_MAX)} characters.`
}

export function engineUploadLabel(reserved: ReservedEngine): string {
  return `${reserved.slug}${reserved.initialized ? ' — ready' : ' — reserved, first upload needed'}`
}

export function languagePackEngineLabel(reserved: ReservedEngine): string {
  return `${reserved.slug}${reserved.engine?.hasCoreLevel ? ' — core required' : ' — no core'}`
}

export function initializedEngines(engines: readonly ReservedEngine[]): ReservedEngine[] {
  return engines.filter((e) => e.initialized)
}

/** Initialized engines with a core level: the ones that take core slugs and core content. */
export function coreLevelEngines(engines: readonly ReservedEngine[]): ReservedEngine[] {
  return engines.filter((e) => e.initialized && e.engine?.hasCoreLevel === true)
}

export function coresFor(cores: readonly ReservedCore[], engineSlug: string): ReservedCore[] {
  return cores.filter((c) => c.engineSlug === engineSlug)
}

/** A core selector is only usable once an engine with a core level is picked (US5 scenario 6). */
export function coreSelectDisabled(engines: readonly ReservedEngine[], engineSlug: string): boolean {
  if (!engineSlug) return true
  return engines.find((e) => e.slug === engineSlug)?.engine?.hasCoreLevel !== true
}

/** The note under an engine or book upload form, about the ZIP's asset-requirements.json. */
export interface RequirementsOutcome {
  readonly tone: 'info' | 'error'
  readonly text: string
}

/**
 * CLT-129: what an engine or book upload did with its ZIP's asset-requirements.json (finding 9); null when there's
 * nothing to say (no such file in the ZIP, or a language pack).
 */
export function requirementsOutcome(notice: RequirementsUploadNotice | null): RequirementsOutcome | null {
  if (notice === null) return null
  switch (notice.outcome) {
    case 'none':
      return null
    case 'saved':
      return {
        tone: 'info',
        text: `The ZIP's asset-requirements.json was saved as version ${String(notice.revision)} of the requirements list. It isn't used until an admin activates it.`,
      }
    case 'unchanged':
      return {
        tone: 'info',
        text: `The ZIP's asset-requirements.json matches version ${String(notice.revision)} of the requirements list, so no new version was saved.`,
      }
    case 'invalid':
      return { tone: 'error', text: `The ZIP's asset-requirements.json was not used: ${notice.message}` }
    case 'error':
      return { tone: 'error', text: `The ZIP's asset-requirements.json could not be saved: ${notice.message}` }
    default: {
      const unknown: never = notice
      return unknown
    }
  }
}

/**
 * The requirements versions page of a game, or of one of its books. The requirements feature's own route (its
 * `versionsPath`), written out here because features link to each other by path, not by import.
 */
export const requirementVersionsLink = (engineSlug: string, coreSlug: string | null): string =>
  `/inventory/requirements/${encodeURIComponent(engineSlug)}/versions${coreSlug === null ? '' : `?book=${encodeURIComponent(coreSlug)}`}`

/** The note under the engine upload form about the ZIP's content-schema.json, with the page it points to. */
export interface SchemaOutcome {
  readonly tone: 'info' | 'error'
  readonly text: string
  readonly link: { readonly to: string; readonly label: string } | null
}

/**
 * An app's schema builder and versions pages. The apps feature's own routes (`appSchemaPath`, `appSchemaVersionsPath`),
 * written out here because features link to each other by path, not by import.
 */
const appSchemaLink = (appId: string): string => `/apps/${encodeURIComponent(appId)}/schema`

/**
 * Git Issue 119: what an engine upload did with its ZIP's content-schema.json; null when there's nothing to say (no
 * such file, or a book or language pack). A proposal is never saved by the upload: an admin saves it, so only an
 * `admin` gets the link to the builder; the text is the same for everyone.
 */
export function schemaOutcome(notice: SchemaUploadNotice | null, admin: boolean): SchemaOutcome | null {
  if (notice === null) return null
  const file = "The ZIP's content-schema.json"
  switch (notice.outcome) {
    case 'none':
      return null
    case 'proposed':
      return {
        tone: 'info',
        text: `${file} was kept as a proposed schema for its app. It isn't saved until an admin saves it as a version.`,
        link: admin ? { to: appSchemaLink(notice.appId), label: 'Open the proposal' } : null,
      }
    case 'unchanged':
      return {
        tone: 'info',
        text: `${file} matches revision ${String(notice.revision)} of its app's schema, so nothing was kept.`,
        link: { to: `${appSchemaLink(notice.appId)}/versions`, label: 'Schema versions' },
      }
    case 'unlinked':
      return { tone: 'info', text: `${file} was not kept: no schema app is linked to this engine. Link the engine to an app first.`, link: null }
    case 'invalid':
      return { tone: 'error', text: `${file} was not used: ${notice.message}`, link: null }
    case 'error':
      return { tone: 'error', text: `${file} could not be kept: ${notice.message}`, link: null }
    default: {
      const unknown: never = notice
      return unknown
    }
  }
}

