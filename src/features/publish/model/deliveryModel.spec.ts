import type { DeliveryStatus, PublishState, RebuildState } from '@/shared/api'

import { bannerMeta, cmsState, deliveryError, overallState, pollInterval, publicState } from './deliveryModel'

const rebuild = (patch: Partial<RebuildState> = {}): RebuildState => ({
  state: 'current',
  running: false,
  scheduled: false,
  mode: null,
  phase: null,
  currentItem: null,
  pendingReasons: [],
  requestId: 12,
  completionId: 12,
  startedAt: null,
  finishedAt: null,
  error: null,
  lastResult: null,
  ...patch,
})

const publish = (patch: Partial<PublishState> = {}): PublishState => ({
  state: 'succeeded',
  running: false,
  intendedRevision: 12,
  representedRevision: 12,
  runningRevision: null,
  startedAt: null,
  finishedAt: null,
  failedAt: null,
  error: null,
  lastResult: null,
  ...patch,
})

const status = (r: Partial<RebuildState> = {}, p: Partial<PublishState> = {}): DeliveryStatus => ({
  cms: { backend: 'gcs', artifacts: 10 },
  public: { backend: 'r2-cloudflare', artifacts: 10 },
  baseUrl: '',
  publicBaseUrl: '',
  cdnEnabled: false,
  lastPublishAt: null,
  daysSincePublish: null,
  rebuild: rebuild(r),
  publish: publish(p),
})

describe('delivery model', () => {
  it('maps reconciliation states', () => {
    expect(cmsState(rebuild({ state: 'running' }))).toBe('rebuilding')
    expect(cmsState(rebuild({ state: 'queued' }))).toBe('queued')
    expect(cmsState(rebuild({ state: 'failed' }))).toBe('failed')
    expect(cmsState(rebuild({ state: 'idle' }))).toBe('current')
  })

  it('treats a PUBLIC bucket behind the CMS revision as pending', () => {
    expect(publicState(publish({ representedRevision: 10 }))).toBe('pending')
    expect(publicState(publish({ state: 'idle' }))).toBe('succeeded')
    expect(publicState(publish({ state: 'running' }))).toBe('running')
    expect(publicState(publish({ state: 'failed' }))).toBe('failed')
  })

  it('derives the overall state', () => {
    expect(overallState(status())).toBe('current')
    expect(overallState(status({}, { representedRevision: 10 }))).toBe('queued')
    expect(overallState(status({ state: 'running' }))).toBe('rebuilding')
    expect(overallState(status({}, { state: 'running' }))).toBe('rebuilding')
    expect(overallState(status({ state: 'running' }, { state: 'failed' }))).toBe('failed')
  })

  it('polls fast unless current', () => {
    expect(pollInterval('current')).toBe(10_000)
    expect(pollInterval('queued')).toBe(2_000)
  })

  it('builds the banner meta line', () => {
    expect(bannerMeta(status({ phase: 'artifacts', pendingReasons: ['upload'] }, { representedRevision: 10 }))).toBe(
      'CMS: current · PUBLIC: pending · intended revision 12 · PUBLIC revision 10 · request 12 · completion 12 · phase artifacts · pending: upload',
    )
  })

  it('surfaces the reconciliation error first', () => {
    expect(deliveryError(status({ error: 'disk full' }, { error: 'R2 down' }))).toBe('disk full')
    expect(deliveryError(status({}, { error: 'R2 down' }))).toBe('R2 down')
    expect(deliveryError(status())).toBeNull()
  })
})
