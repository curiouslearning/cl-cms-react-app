import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState, type ReactNode } from 'react'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type DeliveryStatus, type PublishSummary, type RebuildSummary, type StaticChanges } from '@/shared/api'
import { fmtTime, relativeDays } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { Muted, Row } from '@/shared/ui/layout'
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
                  <TableCell>
                    <Muted>{row[0]}</Muted>
                  </TableCell>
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
    <Stack sx={{ gap: 2 }}>
      <section aria-label="CMS reconciliation">
        <Typography component="h3" variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>CMS reconciliation</Typography>
        <Rows
          rows={[
            ['Status', <strong key="s">{CMS_LABEL[cmsState(r)]}</strong>],
            ['Work', r.mode === 'targeted' ? 'Targeted reconciliation' : 'Full reconciliation'],
            ['Request / completion', `${r.requestId || '—'} / ${r.completionId || '—'}`],
            ['Phase / current item', `${r.phase ?? '—'} / ${r.currentItem ?? '—'}`],
            ['Pending reasons', r.pendingReasons.join(', ') || '—'],
            ['Started / finished', `${fmtTime(r.startedAt)} / ${fmtTime(r.finishedAt)}`],
            ['Latest DB revision represented', String(r.completionId)],
            r.error ? ['Error', <Typography component="span" variant="body2" color="error" key="e">{r.error}</Typography>] : null,
          ]}
        />
      </section>
      <section aria-label="PUBLIC publishing">
        <Typography component="h3" variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>PUBLIC publishing</Typography>
        <Rows
          rows={[
            ['Status', <strong key="s">{PUBLIC_LABEL[publicState(p)]}</strong>],
            ['Intended / represented revision', `${p.intendedRevision} / ${p.representedRevision}`],
            ['Running revision', p.runningRevision === null ? '—' : String(p.runningRevision)],
            ['Started / finished', `${fmtTime(p.startedAt)} / ${fmtTime(p.finishedAt)}`],
            p.failedAt ? ['Failed', fmtTime(p.failedAt)] : null,
            p.error ? ['Error', <Typography component="span" variant="body2" color="error" key="e">{p.error}</Typography>] : null,
          ]}
        />
      </section>
    </Stack>
  )
}

function LastPublish({ status }: { readonly status: DeliveryStatus }) {
  if (!status.lastPublishAt) return <Muted>No publish to the PUBLIC bucket has been recorded yet.</Muted>
  return (
    <Typography variant="body2">
      Last publish to PUBLIC bucket: <strong>{fmtTime(status.lastPublishAt)}</strong>{' '}
      {status.daysSincePublish !== null ? <Badge variant="outline">{relativeDays(status.daysSincePublish)}</Badge> : null}
    </Typography>
  )
}

function ChangeSection({ title, rows }: { readonly title: string; readonly rows: readonly ReactNode[] }) {
  if (rows.length === 0) return null
  return (
    <section aria-label={title}>
      <Typography component="h4" variant="body2" sx={{ fontWeight: 600, mt: 1.5 }}>
        {title} ({rows.length})
      </Typography>
      <Box component="ul" sx={{ pl: 2.5, my: 0.5, typography: 'body2' }}>{rows}</Box>
    </section>
  )
}

function ChangesList({ changes }: { readonly changes: StaticChanges }) {
  if (!changes.since || !changes.changes) return <Muted>No publish recorded yet — everything is unpublished.</Muted>
  const c = changes.changes
  const meta = (text: string) => <Typography component="span" variant="body2" color="text.secondary"> {text}</Typography>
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
  if (sections.every(([, rows]) => rows.length === 0)) return <Muted>No changes since the last publish.</Muted>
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
            job.result.cdnError ? <Typography component="span" variant="body2" color="error" key="cdn">Failed: {job.result.cdnError}</Typography> : (job.result.cdnInvalidated ?? '—'),
          ],
        ]
      : [
          ['Written', job.result.written],
          ['Skipped (unchanged)', job.result.skipped],
          ['Deleted', job.result.deleted],
        ]
  const error = job.kind === 'publish' ? job.result.error : job.result.errors.join('; ') || null
  return (
    <Card aria-label="Last job result">
      <CardTitle>
        {title} {r.ok ? <Typography component="span" variant="body2" color="success.main">✓ OK</Typography> : <Typography component="span" variant="body2" color="error">✗ FAILED</Typography>}
      </CardTitle>
      <Rows rows={[...rows, ['Total artifacts', r.total], ['Duration', `${(r.ms / 1000).toFixed(1)}s`], error ? ['Error', <Typography component="span" variant="body2" color="error" key="e">{error}</Typography>] : null]} />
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
        <Row>
          <Button variant="outline" onClick={() => void loadChanges()}>
            What changed since last publish?
          </Button>
        </Row>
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
                    Cloudflare Zone API <Typography component="span" variant="body2" color="success.main">✓ configured</Typography>
                  </>
                ) : (
                  <Typography component="span" variant="caption" color="text.secondary">
                    not configured — requires a custom domain + Cloudflare zone. Until then, manifest/icon TTLs expire naturally
                    (60 s for manifests, 24 h for icons).
                  </Typography>
                )}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
        {s.publicBaseUrl ? (
          <Typography variant="caption" color="text.secondary" component="p">
            PUBLIC URL: <code>{s.publicBaseUrl}</code>
          </Typography>
        ) : null}
        <Typography variant="caption" color="text.secondary" component="p">CMS static URL base: {s.baseUrl || '(relative)'}</Typography>
        {canEdit(user.role) ? (
          <Row>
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
          </Row>
        ) : null}
        {note && (rebuilding || publishing) ? <Muted>{note}</Muted> : null}
        {job ? <JobResult job={job.job} /> : null}
      </Card>
    </>
  )
}
