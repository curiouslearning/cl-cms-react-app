import type { AppSummary, Engine } from '@/shared/api'

/** One engine in the admin's picker (spec 053): `heldBy` names the other app linked to it, which blocks the pick. */
export interface EngineOption {
  readonly slug: string
  readonly label: string
  readonly heldBy: string | null
}

/** Every initialized engine, labelled "<title> (<slug>)", with the app other than `appId` that holds it. */
export function engineOptions(
  engines: readonly Pick<Engine, 'slug' | 'title'>[],
  apps: readonly Pick<AppSummary, 'id' | 'name' | 'engineSlug'>[],
  appId: string,
): EngineOption[] {
  return engines.map((engine) => ({
    slug: engine.slug,
    label: `${engine.title} (${engine.slug})`,
    heldBy: apps.find((a) => a.engineSlug === engine.slug && a.id !== appId)?.name ?? null,
  }))
}

/** What saving `picked` does to the current link: a move or an unlink asks first (spec 053, FR-006). */
export type LinkChange =
  | { readonly kind: 'none' }
  | { readonly kind: 'link'; readonly to: string }
  | { readonly kind: 'move'; readonly from: string; readonly to: string }
  | { readonly kind: 'unlink'; readonly from: string }

export function linkChange(current: string | null, picked: string | null): LinkChange {
  if (current === picked) return { kind: 'none' }
  if (current === null) return picked === null ? { kind: 'none' } : { kind: 'link', to: picked }
  return picked === null ? { kind: 'unlink', from: current } : { kind: 'move', from: current, to: picked }
}
