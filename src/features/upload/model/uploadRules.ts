import type { EngineMeta, Orientation, ReservedCore, ReservedEngine } from '@/shared/api'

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
