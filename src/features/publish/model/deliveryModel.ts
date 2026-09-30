import type { DeliveryStatus, PublishState, RebuildState } from '@/shared/api'
import { fmtTime, shortId } from '@/shared/lib/format'

export type CmsState = 'current' | 'queued' | 'rebuilding' | 'failed'
export type PublicState = 'pending' | 'running' | 'succeeded' | 'failed'
export type OverallState = 'current' | 'queued' | 'rebuilding' | 'failed'

export function cmsState(rebuild: RebuildState): CmsState {
  switch (rebuild.state) {
    case 'running':
      return 'rebuilding'
    case 'queued':
      return 'queued'
    case 'failed':
      return 'failed'
    case 'idle':
    case 'current':
      return 'current'
    default: {
      const exhaustive: never = rebuild.state
      return exhaustive
    }
  }
}

export function publicState(publish: PublishState): PublicState {
  switch (publish.state) {
    case 'running':
      return 'running'
    case 'failed':
      return 'failed'
    case 'idle':
    case 'pending':
    case 'succeeded':
      return publish.representedRevision < publish.intendedRevision ? 'pending' : 'succeeded'
    default: {
      const exhaustive: never = publish.state
      return exhaustive
    }
  }
}

/** Overall delivery state, as the old banner computed it. */
export function overallState(status: DeliveryStatus): OverallState {
  const cms = cmsState(status.rebuild)
  const pub = publicState(status.publish)
  if (cms === 'current' && pub === 'succeeded') return 'current'
  if (cms === 'failed' || pub === 'failed') return 'failed'
  if (cms === 'rebuilding' || pub === 'running') return 'rebuilding'
  return 'queued'
}

export const OVERALL_LABEL: Record<OverallState, string> = {
  current: 'Current on PUBLIC',
  queued: 'Not yet current on PUBLIC',
  rebuilding: 'Delivery in progress',
  failed: 'Delivery failed',
}

export const CMS_LABEL: Record<CmsState, string> = {
  current: 'Current',
  queued: 'Queued',
  rebuilding: 'Rebuilding',
  failed: 'Failed',
}

export const PUBLIC_LABEL: Record<PublicState, string> = {
  pending: 'Pending',
  running: 'Running',
  succeeded: 'Succeeded',
  failed: 'Failed',
}

/** Poll slowly once everything is current, quickly while delivery is moving (FR-011). */
export function pollInterval(state: OverallState): number {
  return state === 'current' ? 10_000 : 2_000
}

/** The banner's compact meta line: states, revisions, request/phase details and timings. */
export function bannerMeta(status: DeliveryStatus): string {
  const r = status.rebuild
  const p = status.publish
  const bits = [
    `CMS: ${cmsState(r)}`,
    `PUBLIC: ${publicState(p)}`,
    `intended revision ${p.intendedRevision}`,
    `PUBLIC revision ${p.representedRevision}`,
  ]
  if (r.requestId) bits.push(`request ${shortId(r.requestId)}`)
  if (r.completionId) bits.push(`completion ${shortId(r.completionId)}`)
  if (r.phase) bits.push(`phase ${r.phase}`)
  if (r.currentItem) bits.push(r.currentItem)
  if (r.pendingReasons.length) bits.push(`pending: ${r.pendingReasons.join(', ')}`)
  if (r.startedAt) bits.push(`started ${fmtTime(r.startedAt)}`)
  if (r.finishedAt) bits.push(`finished ${fmtTime(r.finishedAt)}`)
  return bits.join(' · ')
}

/** The error to surface: reconciliation first, then publishing. */
export function deliveryError(status: DeliveryStatus): string | null {
  return status.rebuild.error ?? status.publish.error ?? null
}
