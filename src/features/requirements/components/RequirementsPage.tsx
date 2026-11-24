import Stack from '@mui/material/Stack'
import { Link as RouterDomLink, useSearchParams } from 'react-router'

import { isAdmin, useCurrentUser } from '@/features/auth'
import { useCurrentLanguage } from '@/features/current-language'
import { errorMessage, useApi, type RequirementCheck, type RequirementListRef, type RequirementScope } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { Field, FieldGrid, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { NativeSelect } from '@/shared/ui/native-select'
import { Notice } from '@/shared/ui/notice'
import { LoadState, PageHeader } from '@/shared/ui/page'

import {
  builderPath,
  LANGUAGE_ASSETS_PATH,
  SOURCE_LABELS,
  STATUS_BADGES,
  uploadedBooks,
  versionsPath,
  waitingVersion,
} from '../model/requirements'
import { CheckResultTable } from './RequirementTables'

const describeList = (ref: RequirementListRef | null) =>
  ref === null ? 'none' : `${ref.revision === null ? '' : `version ${String(ref.revision)}, `}${SOURCE_LABELS[ref.source]}`

/** The check's answer: no list in use (finding 15), or what the language has and lacks for each rule. */
function CheckView({ result, admin }: { readonly result: RequirementCheck; readonly admin: boolean }) {
  const book = result.coreSlug !== null
  if (result.status === 'no-requirements') {
    return (
      <Notice tone="info" role="note">
        {book ? 'Neither the game nor this book has a requirements list in use yet.' : 'This game has no requirements list in use yet.'}
        {admin ? ` Use "Edit game list"${book ? ' or "Edit book list"' : ''} to write one.` : ''}
      </Notice>
    )
  }
  return (
    <Stack sx={{ gap: 1 }}>
      <Row gap={1}>
        <Badge variant={STATUS_BADGES[result.status]}>{result.status}</Badge>
        <Muted>
          Game list: {describeList(result.engineList)}
          {book ? ` · Book list: ${describeList(result.coreList)}` : ''}
        </Muted>
      </Row>
      <CheckResultTable result={result} />
    </Stack>
  )
}

/**
 * Pick a game, an optional book and a language: what the language has for each rule, and what it lacks (piece 9). The
 * language starts as the header's (N8); a link's `?language=` wins. Only uploaded books are offered (N7).
 */
export function RequirementsPage() {
  const api = useApi()
  const admin = isAdmin(useCurrentUser().role)
  const current = useCurrentLanguage()
  const [search, setSearch] = useSearchParams()

  const options = useAsync(async () => {
    const [engines, inventory, languages] = await Promise.all([api.content.engines(), api.content.inventory(), loadPickableLanguages(api)])
    return { engines, books: uploadedBooks(inventory), languages }
  }, [api])

  const ready = options.status === 'ready' ? options.data : null
  const engineSlug = search.get('engine') ?? ready?.engines[0]?.slug ?? ''
  const engine = ready?.engines.find((e) => e.slug === engineSlug)
  const books = ready?.books.filter((b) => b.engineSlug === engineSlug) ?? []
  const coreSlug = engine?.hasCoreLevel ? search.get('book') || null : null
  // The header's language once it is known; without one, the first language offered.
  const headerLanguage =
    current.status === 'ready' ? current.code : current.status === 'loading' ? null : (ready?.languages[0]?.code ?? null)
  const language = search.get('language') ?? headerLanguage ?? ''
  const scope: RequirementScope = { engineSlug, coreSlug }

  // Unknown games, books and languages are errors, shown as they are; no list is an answer (finding 15).
  const check = useAsync(async (): Promise<RequirementCheck | null> => {
    if (!engineSlug || !language) return null
    return api.requirements.check({ engineSlug, coreSlug }, language)
  }, [api, engineSlug, coreSlug, language])

  // Versions from uploaded ZIPs that aren't used yet (finding 9). Only a hint, so a failed lookup shows nothing.
  const waiting = useAsync(async () => {
    if (!engineSlug) return []
    const lists: RequirementScope[] = [{ engineSlug, coreSlug: null }, ...(coreSlug === null ? [] : [{ engineSlug, coreSlug }])]
    const found = await Promise.all(
      lists.map(async (list) => {
        try {
          const version = waitingVersion(await api.requirements.versions(list))
          return version === null ? [] : [{ list, version }]
        } catch {
          return []
        }
      }),
    )
    return found.flat()
  }, [api, engineSlug, coreSlug])

  const pick = (key: 'engine' | 'book' | 'language', value: string) =>
    setSearch(
      (currentSearch) => {
        const next = new URLSearchParams(currentSearch)
        if (value) next.set(key, value)
        else next.delete(key)
        if (key === 'engine') next.delete('book')
        return next
      },
      { replace: true },
    )

  return (
    <>
      <PageHeader
        title="Asset requirements"
        description="What each game needs from a language's library, and what one language still lacks. POC for CLT-129."
        actions={
          <Row gap={1}>
            <Button asChild variant="outline" size="sm">
              <RouterDomLink to={language ? `${LANGUAGE_ASSETS_PATH}?${new URLSearchParams({ language }).toString()}` : LANGUAGE_ASSETS_PATH}>
                Language assets
              </RouterDomLink>
            </Button>
            <Button asChild variant="outline" size="sm">
              <RouterDomLink to="/inventory">Content versions</RouterDomLink>
            </Button>
          </Row>
        }
      />
      {ready ? (
        <Stack sx={{ gap: 2 }}>
          <FieldGrid columns={3}>
            <Field>
              <Label htmlFor="req-engine">Game</Label>
              <NativeSelect id="req-engine" value={engineSlug} onChange={(e) => pick('engine', e.target.value)}>
                {ready.engines.map((e) => (
                  <option key={e.slug} value={e.slug}>
                    {e.title} ({e.slug})
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <Label htmlFor="req-book">Book</Label>
              <NativeSelect
                id="req-book"
                value={coreSlug ?? ''}
                disabled={!engine?.hasCoreLevel}
                onChange={(e) => pick('book', e.target.value)}
              >
                <option value="">{engine?.hasCoreLevel ? 'The game only' : 'This game has no books'}</option>
                {/* A link may name a book that was never uploaded: show it as such (N7). */}
                {coreSlug !== null && !books.some((b) => b.slug === coreSlug) ? (
                  <option value={coreSlug}>{coreSlug} (not uploaded)</option>
                ) : null}
                {books.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.title} ({b.slug})
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <Label htmlFor="req-language">Language</Label>
              <NativeSelect id="req-language" value={language} onChange={(e) => pick('language', e.target.value)}>
                {language && !ready.languages.some((l) => l.code === language) ? <option value={language}>{language}</option> : null}
                {ready.languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.displayName} ({l.code})
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </FieldGrid>

          <Row gap={1}>
            <Button asChild variant="outline" size="sm">
              <RouterDomLink to={versionsPath({ engineSlug, coreSlug: null })}>Game list versions</RouterDomLink>
            </Button>
            {admin ? (
              <Button asChild variant="outline" size="sm">
                <RouterDomLink to={builderPath({ engineSlug, coreSlug: null })}>Edit game list</RouterDomLink>
              </Button>
            ) : null}
            {coreSlug !== null ? (
              <>
                <Button asChild variant="outline" size="sm">
                  <RouterDomLink to={versionsPath(scope)}>Book list versions</RouterDomLink>
                </Button>
                {admin ? (
                  <Button asChild variant="outline" size="sm">
                    <RouterDomLink to={builderPath(scope)}>Edit book list</RouterDomLink>
                  </Button>
                ) : null}
              </>
            ) : null}
          </Row>

          {waiting.status === 'ready'
            ? waiting.data.map(({ list, version }) => (
                <Notice key={list.coreSlug ?? ''} tone="info" role="note">
                  Version {version.revision} of the {list.coreSlug === null ? 'game' : 'book'} list came with an uploaded ZIP and
                  isn't used until an admin activates it.{' '}
                  <RouterLink to={versionsPath(list)}>{list.coreSlug === null ? 'Game' : 'Book'} list versions</RouterLink>
                </Notice>
              ))
            : null}

          {check.status === 'ready' ? (
            check.data === null ? (
              current.status === 'loading' ? (
                <LoadState />
              ) : (
                <Muted>Pick a game and a language.</Muted>
              )
            ) : (
              <CheckView result={check.data} admin={admin} />
            )
          ) : (
            <LoadState error={check.status === 'error' ? errorMessage(check.error) : undefined} />
          )}
        </Stack>
      ) : (
        <LoadState error={options.status === 'error' ? errorMessage(options.error) : undefined} />
      )}
    </>
  )
}
