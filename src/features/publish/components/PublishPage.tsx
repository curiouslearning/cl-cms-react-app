import { useState, type ReactNode } from 'react'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type DeliveryStatus, type PublishSummary, type RebuildSummary, type StaticChanges } from '@/shared/api'
import { fmtTime, relativeDays } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { CMS_LABEL, cmsState, PUBLIC_LABEL, publicState } from '../model/deliveryModel'
import { useDelivery } from './delivery-context'
import { useDeliveryActions } from './useDeliveryActions'

function Rows({ rows }: { readonly rows: readonly (readonly [string, ReactNode] | null)[] }) {
  return (
    <Table>
      <TableBody>
        {rows.flatMap((row) =>
          row
            ? [
                <TableRow key={row[0]}>
                  <TableCell className="text-muted-foreground w-64">{row[0]}</TableCell>
                  <TableCell>{row[1]}</TableCell>
                </TableRow>,
              ]
            : [],
        )}
      </TableBody>
    </Table>
  )
}

function DeliveryDetail({ status }: { readonly status: DeliveryStatus }) {
  const r = status.rebuild
  const p = status.publish
  return (
    <div className="grid gap-4">
      <section aria-label="CMS reconciliation">
        <h3 className="mb-1 text-sm font-semibold">CMS reconciliation</h3>
        <Rows
          rows={[
            ['Status', <strong key="s">{CMS_LABEL[cmsState(r)]}</strong>],
            ['Work', r.mode === 'targeted' ? 'Targeted reconciliation' : 'Full reconciliation'],
            ['Request / completion', `${r.requestId || '—'} / ${r.completionId || '—'}`],
            ['Phase / current item', `${r.phase ?? '—'} / ${r.currentItem ?? '—'}`],
            ['Pending reasons', r.pendingReasons.join(', ') || '—'],
            ['Started / finished', `${fmtTime(r.startedAt)} / ${fmtTime(r.finishedAt)}`],
            ['Latest DB revision represented', String(r.completionId)],
            r.error ? ['Error', <span key="e" className="text-destructive">{r.error}</span>] : null,
          ]}
        />
      </section>
      <section aria-label="PUBLIC publishing">
        <h3 className="mb-1 text-sm font-semibold">PUBLIC publishing</h3>
        <Rows
          rows={[
            ['Status', <strong key="s">{PUBLIC_LABEL[publicState(p)]}</strong>],
            ['Intended / represented revision', `${p.intendedRevision} / ${p.representedRevision}`],
            ['Running revision', p.runningRevision === null ? '—' : String(p.runningRevision)],
            ['Started / finished', `${fmtTime(p.startedAt)} / ${fmtTime(p.finishedAt)}`],
            p.failedAt ? ['Failed', fmtTime(p.failedAt)] : null,
            p.error ? ['Error', <span key="e" className="text-destructive">{p.error}</span>] : null,
          ]}
        />
      </section>
    </div>
  )
}

function LastPublish({ status }: { readonly status: DeliveryStatus }) {
  if (!status.lastPublishAt) return <p className="text-muted-foreground text-sm">No publish to the PUBLIC bucket has been recorded yet.</p>
  return (
    <p className="text-sm">
      Last publish to PUBLIC bucket: <strong>{fmtTime(status.lastPublishAt)}</strong>{' '}
      {status.daysSincePublish !== null ? <Badge variant="outline">{relativeDays(status.daysSincePublish)}</Badge> : null}
    </p>
  )
}

function ChangeSection({ title, rows }: { readonly title: string; readonly rows: readonly ReactNode[] }) {
  if (rows.length === 0) return null
  return (
    <section aria-label={title}>
      <h4 className="mt-3 text-sm font-semibold">
        {title} ({rows.length})
      </h4>
      <ul className="list-disc pl-5 text-sm">{rows}</ul>
    </section>
  )
}

function ChangesList({ changes }: { readonly changes: StaticChanges }) {
  if (!changes.since || !changes.changes) return <p className="text-muted-foreground text-sm">No publish recorded yet — everything is unpublished.</p>
  const c = changes.changes
  const meta = (text: string) => <span className="text-muted-foreground"> {text}</span>
  const sections = [
    ['Uploaded content', c.uploaded.map((u) => <li key={`${u.label}${u.at}`}>{u.label}{meta(`by ${u.by ?? '?'} · ${fmtTime(u.at)} · ${u.status}`)}</li>)],
    [
      'Promoted to production',
      c.promoted.map((p) => (
        <li key={`${p.label}${p.at}`}>
          {p.label}
          {meta(`by ${p.by ?? '?'} · ${fmtTime(p.at)}${p.currentStatus === 'development' ? ' · since demoted' : ''}`)}
        </li>
      )),
    ],
    ['Demoted to development', c.demoted.map((d) => <li key={`${d.label}${d.at}`}>{d.label}{meta(`by ${d.by ?? '?'} · ${fmtTime(d.at)}`)}</li>)],
    [
      'Manifest changes',
      c.manifests.map((m) => (
        <li key={`${m.name}${m.updatedAt}`}>
          {m.name}
          {meta(`(${m.type}${m.langCode ? ` · ${m.langCode}` : ''}) updated ${fmtTime(m.updatedAt)}${m.updatedBy ? ` by ${m.updatedBy}` : ''}`)}
        </li>
      )),
    ],
    ['New languages', c.languages.map((l) => <li key={l.code}>{l.displayName}{meta(`(${l.code}) added ${fmtTime(l.createdAt)}`)}</li>)],
  ] as const
  if (sections.every(([, rows]) => rows.length === 0)) return <p className="text-muted-foreground text-sm">No changes since the last publish.</p>
  return (
    <div>
      {sections.map(([title, rows]) => (
        <ChangeSection key={title} title={title} rows={rows} />
      ))}
    </div>
  )
}

type LastJob = { readonly kind: 'rebuild'; readonly result: RebuildSummary } | { readonly kind: 'publish'; readonly result: PublishSummary }

function lastJob(status: DeliveryStatus): { job: LastJob; at: string } | null {
  if (status.rebuild.running || status.publish.running) return null
  const jobs: { job: LastJob; at: string }[] = []
  if (status.rebuild.lastResult) jobs.push({ job: { kind: 'rebuild', result: status.rebuild.lastResult }, at: status.rebuild.finishedAt ?? '' })
  if (status.publish.lastResult) jobs.push({ job: { kind: 'publish', result: status.publish.lastResult }, at: status.publish.finishedAt ?? '' })
  return jobs.sort((a, b) => b.at.localeCompare(a.at))[0] ?? null
}

function JobResult({ job }: { readonly job: LastJob }) {
  const title = job.kind === 'publish' ? 'Publish to PUBLIC bucket' : 'CMS bucket reconciliation'
  const r = job.result
  const rows: (readonly [string, ReactNode])[] =
    job.kind === 'publish'
      ? [
          ['Copied', job.result.copied],
          ['Up to date', job.result.upToDate],
          ['Deleted', job.result.deleted],
          [
            job.result.cdnInvalidated === null ? 'CDN purge' : 'CDN paths purged',
            job.result.cdnError ? <span key="cdn" className="text-destructive">Failed: {job.result.cdnError}</span> : (job.result.cdnInvalidated ?? '—'),
          ],
        ]
      : [
          ['Written', job.result.written],
          ['Skipped (unchanged)', job.result.skipped],
          ['Deleted', job.result.deleted],
        ]
  const error = job.kind === 'publish' ? job.result.error : job.result.errors.join('; ') || null
  return (
    <Card aria-label="Last job result" className="mt-3">
      <CardTitle>
        {title} {r.ok ? <span className="text-success">✓ OK</span> : <span className="text-destructive">✗ FAILED</span>}
      </CardTitle>
      <Rows rows={[...rows, ['Total artifacts', r.total], ['Duration', `${(r.ms / 1000).toFixed(1)}s`], error ? ['Error', <span key="e" className="text-destructive">{error}</span>] : null]} />
    </Card>
  )
}

export function PublishPage() {
  const api = useApi()
  const user = useCurrentUser()
  const { state } = useDelivery()
  const actions = useDeliveryActions()
  const [changes, setChanges] = useState<{ status: 'idle' } | { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: StaticChanges }>({
    status: 'idle',
  })
  const [note, setNote] = useState<string | null>(null)

  const loadChanges = async () => {
    setChanges({ status: 'loading' })
    try {
      setChanges({ status: 'ready', data: await api.publish.changes() })
    } catch (e) {
      setChanges({ status: 'error', message: errorMessage(e) })
    }
  }

  if (state.status !== 'ready') {
    return (
      <>
        <PageHeader title="Publish" />
        <LoadState error={state.status === 'error' ? state.message : undefined} />
      </>
    )
  }
  const s = state.data
  const rebuilding = s.rebuild.running
  const publishing = s.publish.running
  const job = lastJob(s)

  return (
    <>
      <PageHeader title="Publish" />
      <Card aria-label="Publish status">
        <CardTitle>Publish status</CardTitle>
        <DeliveryDetail status={s} />
        <LastPublish status={s} />
        <Button variant="outline" className="self-start justify-self-start" onClick={() => void loadChanges()}>
          What changed since last publish?
        </Button>
        {changes.status === 'ready' ? <ChangesList changes={changes.data} /> : null}
        {changes.status === 'loading' || changes.status === 'error' ? (
          <LoadState error={changes.status === 'error' ? changes.message : undefined} />
        ) : null}
      </Card>
      <Card aria-label="Static content publishing">
        <CardTitle>Static content publishing</CardTitle>
        <CardDescription>
          Every CMS mutation automatically regenerates the static artifacts (manifest list, manifest documents, pack manifests,
          pack files, icons, video embed page) in the <b>CMS bucket</b>. "Publish to PUBLIC bucket" syncs those artifacts to
          the <b>PUBLIC bucket</b> — nothing reaches production devices until you publish.
        </CardDescription>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Component</TableHead>
              <TableHead>Backend</TableHead>
              <TableHead>Static artifacts</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>CMS bucket</TableCell>
              <TableCell>{s.cms.backend}</TableCell>
              <TableCell>{s.cms.artifacts}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>PUBLIC bucket</TableCell>
              <TableCell>
                {s.public.backend === 'r2-cloudflare'
                  ? 'Cloudflare R2'
                  : s.public.backend === 'local-filesystem'
                    ? 'local-filesystem (stub — real R2 bucket not provisioned)'
                    : s.public.backend}
              </TableCell>
              <TableCell>{s.public.artifacts}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>CDN cache purge</TableCell>
              <TableCell colSpan={2}>
                {s.cdnEnabled ? (
                  <>
                    Cloudflare Zone API <span className="text-success">✓ configured</span>
                  </>
                ) : (
                  <span className="text-muted-foreground text-xs">
                    not configured — requires a custom domain + Cloudflare zone. Until then, manifest/icon TTLs expire naturally
                    (60 s for manifests, 24 h for icons).
                  </span>
                )}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
        {s.publicBaseUrl ? (
          <p className="text-muted-foreground text-xs">
            PUBLIC URL: <code>{s.publicBaseUrl}</code>
          </p>
        ) : null}
        <p className="text-muted-foreground text-xs">CMS static URL base: {s.baseUrl || '(relative)'}</p>
        {canEdit(user.role) ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={rebuilding}
              onClick={() =>
                void actions.rebuild().then((ok) => ok && setNote('A fresh full reconciliation was requested from the database source of truth.'))
              }
            >
              {rebuilding ? 'Reconciling…' : 'Start fresh full reconciliation'}
            </Button>
            <Button
              disabled={publishing}
              onClick={() => void actions.publish().then((ok) => ok && setNote('Publishing to PUBLIC bucket… this can take a while for large libraries.'))}
            >
              {publishing ? 'Publishing…' : 'Publish to PUBLIC bucket'}
            </Button>
          </div>
        ) : null}
        {note && (rebuilding || publishing) ? <p className="text-muted-foreground text-sm">{note}</p> : null}
        {job ? <JobResult job={job.job} /> : null}
      </Card>
    </>
  )
}
