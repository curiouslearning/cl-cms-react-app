import Stack from '@mui/material/Stack'
import { Fragment, useState } from 'react'
import { Link as RouterDomLink, useSearchParams } from 'react-router'

import { useCurrentLanguage } from '@/features/current-language'
import { errorMessage, useApi, type LanguageAppAssetCheck, type LanguageAppCheckStatus, type LanguageAssets } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'
import { fmtBytes } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { ContentText } from '@/shared/ui/content-text'
import { Label } from '@/shared/ui/label'
import { Code, Field, FieldGrid, Muted, Row } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { Notice } from '@/shared/ui/notice'
import { RouterLink } from '@/shared/ui/link'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { ACTIVITY_LIBRARY_PATH, activityLibraryPath, ASSET_TYPE_LABELS, describeFailure, STATUS_BADGES } from '../model/requirements'

const APP_BADGES: Record<LanguageAppCheckStatus, 'success' | 'warning' | 'destructive' | 'default'> = {
  ...STATUS_BADGES,
  'no-requirements': 'default',
  'check-failed': 'default',
}

const count = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`

/** Required versus available for one app the language publishes (CLT-130 AC3), the failing items behind a toggle. */
function AppCheck({ app, langCode }: { readonly app: LanguageAppAssetCheck; readonly langCode: string }) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <SectionCard title={app.title}>
      <Stack sx={{ gap: 1 }}>
        <Row gap={1}>
          <Badge variant={APP_BADGES[app.status]}>{app.status}</Badge>
          <Muted>{app.appId}</Muted>
        </Row>
        {app.status === 'check-failed' ? (
          <Notice tone="error" role="note">
            The check couldn&apos;t run: {app.message ?? 'no reason given'}
          </Notice>
        ) : app.status === 'no-requirements' ? (
          <Notice tone="info" role="note">
            {app.book === null
              ? "This app's game has no requirements list in use yet, so nothing is checked."
              : 'Neither the game nor this book has a requirements list in use yet, so nothing is checked.'}
          </Notice>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rule</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Needed</TableHead>
                <TableHead>Matching</TableHead>
                <TableHead>Passing</TableHead>
                <TableHead>Short</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Failing items</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {app.rules.map((rule) => (
                <Fragment key={rule.key}>
                  <TableRow>
                    <TableCell>
                      {rule.label}
                      {rule.note === null ? null : <Muted>{rule.note}</Muted>}
                    </TableCell>
                    <TableCell>{ASSET_TYPE_LABELS[rule.assetType]}</TableCell>
                    <TableCell>{rule.needed}</TableCell>
                    <TableCell>{rule.matching}</TableCell>
                    <TableCell>{rule.passing}</TableCell>
                    <TableCell>{rule.short}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGES[rule.status]}>{rule.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {rule.failing.length === 0 ? (
                        <Muted>none</Muted>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-expanded={open === rule.key}
                          // Named after its rule, so several toggles on one page tell apart (the visible text starts it).
                          aria-label={`${open === rule.key ? 'Hide' : 'Show'} ${count(rule.failing.length, 'failing item', 'failing items')}: ${rule.label}`}
                          onClick={() => setOpen(open === rule.key ? null : rule.key)}
                        >
                          {open === rule.key ? 'Hide' : 'Show'} {rule.failing.length}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                  {open === rule.key ? (
                    <TableRow>
                      <TableCell colSpan={8}>
                        {rule.failing.map((item) => (
                          <div key={item.key}>
                            <strong>
                              <ContentText lang={langCode}>{item.text}</ContentText>
                            </strong>{' '}
                            <Code>{item.key}</Code>{' '}
                            <Muted>fails: {item.failed.map((check) => describeFailure(check)).join(', ')}</Muted>
                          </div>
                        ))}
                      </TableCell>
                    </TableRow>
                  ) : null}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        )}
      </Stack>
    </SectionCard>
  )
}

/** The estimate, each published app's check, and the asset list (CLT-130 AC1, AC3, AC5). */
function AssetsView({ result }: { readonly result: LanguageAssets }) {
  const { assets, estimate, apps } = result
  return (
    <>
      {result.published ? (
        <Muted>Publish ships this language: its file lists this set.</Muted>
      ) : (
        <Notice tone="info" role="note">
          Publish doesn&apos;t ship this language now: it isn&apos;t Active, or none of its apps is published. Its file would list
          this set once Publish ships it.
        </Notice>
      )}
      <SectionCard title="Download size">
        <Stack sx={{ gap: 0.5 }}>
          <span>{`${count(assets.length, 'asset', 'assets')}, about ${fmtBytes(estimate.bytes)} to download`}</span>
          {estimate.unknownSizes > 0 ? (
            <Muted>
              {count(estimate.unknownSizes, 'asset has', 'assets have')} no known size yet (stored before sizes were kept), so the
              download is larger.
            </Muted>
          ) : null}
          <Muted>{estimate.note}</Muted>
        </Stack>
      </SectionCard>
      {apps.length === 0 ? (
        <Notice tone="info" role="note">
          This language publishes no app yet (no app is on with its packs ready), so no requirements list adds to its asset set.
        </Notice>
      ) : (
        apps.map((app) => <AppCheck key={app.appId} app={app} langCode={result.langCode} />)
      )}
      <SectionCard title={`Assets (${String(assets.length)})`} padding="compact">
        {assets.length === 0 ? (
          <Muted>No assets.</Muted>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Key</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Size</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assets.map((asset) => (
                <TableRow key={asset.key}>
                  <TableCell>
                    <Code>{asset.key}</Code>
                  </TableCell>
                  <TableCell>{ASSET_TYPE_LABELS[asset.type]}</TableCell>
                  <TableCell>{asset.size === null ? 'unknown' : fmtBytes(asset.size)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </SectionCard>
    </>
  )
}

/**
 * CLT-130: one language's asset set, what each app it publishes still lacks, and the download size. The language
 * starts as the header's; a link's `?language=` wins. It lives next to the requirements pages until the language Apps
 * tab (CLT-214) and the Publish preview (CLT-220) exist (PIN P5).
 */
export function LanguageAssetsPage() {
  const api = useApi()
  const current = useCurrentLanguage()
  const [search, setSearch] = useSearchParams()

  const languages = useAsync(() => loadPickableLanguages(api), [api])
  const ready = languages.status === 'ready' ? languages.data : null
  // The header's language once it is known; without one, the first language offered.
  const headerLanguage = current.status === 'ready' ? current.code : current.status === 'loading' ? null : (ready?.[0]?.code ?? null)
  const language = search.get('language') ?? headerLanguage ?? ''
  // The tier the person came from (the link on the activity library carries its game and book): back returns there.
  const engine = search.get('engine')
  const scope = engine ? { engineSlug: engine, coreSlug: search.get('book') || null } : null
  const back = scope ? activityLibraryPath(scope, language || null) : ACTIVITY_LIBRARY_PATH
  // One game's check, also for a language with no versions of it, is on the activity library (Git Issue #75, US6).
  const checkOne = scope ? activityLibraryPath(scope) : ACTIVITY_LIBRARY_PATH

  const result = useAsync(async (): Promise<LanguageAssets | null> => (language ? api.requirements.languageAssets(language) : null), [
    api,
    language,
  ])

  const pick = (value: string) =>
    setSearch(
      (currentSearch) => {
        const next = new URLSearchParams(currentSearch)
        if (value) next.set('language', value)
        else next.delete('language')
        return next
      },
      { replace: true },
    )

  return (
    <>
      <PageHeader
        title="Language assets"
        description="The library assets a language's published apps use, what each app still lacks, and the download size. It informs only: it never blocks Publish."
        actions={
          <Button asChild variant="outline" size="sm">
            <RouterDomLink to={back}>Back to the activity library</RouterDomLink>
          </Button>
        }
      />
      {ready ? (
        <Stack sx={{ gap: 2 }}>
          <FieldGrid columns={3}>
            <Field>
              <Label htmlFor="assets-language">Language to check</Label>
              <NativeSelect id="assets-language" value={language} onChange={(e) => pick(e.target.value)}>
                {language && !ready.some((l) => l.code === language) ? <option value={language}>{language}</option> : null}
                {ready.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.displayName} ({l.code})
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </FieldGrid>
          <Muted>
            To check this language against one game or book, also one it has no versions of yet, use{' '}
            <RouterLink to={checkOne}>“Check a language” on the activity library</RouterLink>.
          </Muted>
          {result.status === 'ready' ? (
            result.data === null ? (
              current.status === 'loading' ? (
                <LoadState />
              ) : (
                <Muted>Pick a language.</Muted>
              )
            ) : (
              <AssetsView result={result.data} />
            )
          ) : (
            <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
          )}
        </Stack>
      ) : (
        <LoadState error={languages.status === 'error' ? errorMessage(languages.error) : undefined} />
      )}
    </>
  )
}
