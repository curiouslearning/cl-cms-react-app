import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState } from 'react'

import { ApiError, errorMessage, useApi, type AppContent, type Language, type LanguageVersionInput, type LanguageVersionResult, type MatchedReference, type ValidationIssue } from '@/shared/api'
import { contentVersionFailureOf } from '@/shared/api/schemaErrors'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, FieldGrid, Muted, Row } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { SectionCard } from '@/shared/ui/section-card'

import { ValidationIssues } from '../components/ValidationIssues'
import { draftAuthor } from '../model/drafts'
import { choiceRows, choicesHeading, defaultVersionName, missingRows, pairingRows, pairingsSummary, summaryLine, type Placed } from '../model/languageVersion'

interface LanguageVersionPanelProps {
  readonly appId: string
  /** The content, shown at a live version: the version copied. */
  readonly content: AppContent
  /** The languages an editor may pick (retired ones left out). */
  readonly languages: readonly Language[]
  /** The stored draft's document (a proposed document, or the target document showing its draft), and its pairings. */
  readonly onCreated: (content: AppContent, matched: readonly MatchedReference[]) => void
}

/**
 * Distinct rows by type (Git Issue 55, browser check): one row per item with how many places use it, the places
 * (paths) folded behind the row, and how many rows are not listed.
 */
function PlacedLists({ rows, idPrefix }: { readonly rows: Placed; readonly idPrefix: string }) {
  return (
    <>
      {rows.groups.map((group) => (
        <Box key={group.type} sx={{ mt: 1 }}>
          <Typography component="h4" variant="body2" id={`${idPrefix}-${group.type}`} sx={{ fontWeight: 600 }}>
            {group.heading}
          </Typography>
          <Box component="ul" aria-labelledby={`${idPrefix}-${group.type}`} sx={{ m: 0, pl: 3 }}>
            {group.rows.map((row) => (
              <li key={row.key}>
                <Box component="details">
                  <Box component="summary" sx={{ cursor: 'pointer' }}>
                    <Typography component="span" variant="body2">
                      {row.text}
                    </Typography>
                  </Box>
                  <Box component="ul" sx={{ m: 0, pl: 3 }}>
                    {row.places.map((place) => (
                      <li key={place}>
                        <Typography variant="body2">{place}</Typography>
                      </li>
                    ))}
                  </Box>
                </Box>
              </li>
            ))}
          </Box>
        </Box>
      ))}
      {rows.more > 0 ? <Muted>and {rows.more} more</Muted> : null}
    </>
  )
}

/**
 * Every pairing a language version made (Git Issue 55, review): the source item and the target item it became, so a
 * reviewer checks each one (a match by key can pair look-alike words); one row per distinct pairing, folded.
 */
export function Pairings({ matched }: { readonly matched: readonly MatchedReference[] }) {
  const id = useId()
  if (matched.length === 0) return null
  const rows = pairingRows(matched)
  return (
    <Box component="details" sx={{ mt: 1 }}>
      <Box component="summary" sx={{ cursor: 'pointer' }}>
        <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
          {pairingsSummary(rows)}
        </Typography>
      </Box>
      <PlacedLists rows={rows} idPrefix={`${id}-pairs`} />
    </Box>
  )
}

/** A check's answer with the request it answers (Git Issue 170): "Create draft" sends that request, whatever the fields say. */
type Checked = { readonly input: LanguageVersionInput; readonly result: LanguageVersionResult }

type Refusal = { readonly message: string; readonly issues: readonly ValidationIssue[] }

/** A refusal in words: the content-version refusal, else the API's message (with a 422's problems). */
function refusalOf(error: unknown): Refusal {
  const failure = contentVersionFailureOf(error)
  if (failure?.kind === 'content-version-missing') {
    return { message: `This content has no live version for revision ${String(failure.schemaRevision ?? '')}: nothing to copy.`, issues: [] }
  }
  if (error instanceof ApiError && error.status === 422) return { message: error.message, issues: error.issues }
  return { message: errorMessage(error), issues: [] }
}

/**
 * Another language's version of a content (Git Issue 55): pick a language (and a name), check what its library fills
 * (a dry run, nothing stored), and when nothing is missing create the draft, which the page opens. What is missing is
 * listed by type, so the editor adds it to the library and checks again.
 */
export function LanguageVersionPanel({ appId, content, languages, onCreated }: LanguageVersionPanelProps) {
  const api = useApi()
  const id = useId()
  const [langCode, setLangCode] = useState('')
  const [name, setName] = useState(content.name)
  // Browser check: the name follows the chosen language until the editor types one.
  const [nameEdited, setNameEdited] = useState(false)
  const [langError, setLangError] = useState<string | null>(null)
  const [checked, setChecked] = useState<Checked | null>(null)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [busy, setBusy] = useState<'checking' | 'creating' | null>(null)
  const inFlight = useRef(false)
  // Git Issue 170: the last request's number; a change of language or name takes one too, so an earlier answer is late.
  const asked = useRef(0)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const revision = content.version?.schemaRevision
  const result = checked?.result ?? null
  const choices = languages.filter((l) => l.code !== content.langCode)
  const languageName = (code: string) => languages.find((l) => l.code === code)?.displayName ?? code
  const sourceLanguage = languages.find((l) => l.code === content.langCode)?.displayName

  useEffect(() => {
    if (checked) resultHeading.current?.focus()
  }, [checked])

  /** A change of language or name: no result, and a check still running answers for nothing (Git Issue 170). */
  const clear = () => {
    asked.current += 1
    inFlight.current = false
    setBusy(null)
    setChecked(null)
    setRefusal(null)
  }

  const run = async (kind: 'checking' | 'creating', input: LanguageVersionInput) => {
    if (inFlight.current) return
    setRefusal(null)
    inFlight.current = true
    asked.current += 1
    const number = asked.current
    setBusy(kind)
    try {
      const answer = await api.appContents.createLanguageVersion(appId, content.id, kind === 'checking' ? { ...input, dryRun: true } : input)
      if (number !== asked.current) return
      if (kind === 'creating' && answer.content) onCreated(answer.content, answer.matched)
      else setChecked({ input, result: answer })
    } catch (e) {
      if (number !== asked.current) return
      setChecked(null)
      setRefusal(refusalOf(e))
    } finally {
      if (number === asked.current) {
        inFlight.current = false
        setBusy(null)
      }
    }
  }

  const check = () => {
    if (!langCode) {
      setLangError('Choose a language.')
      return
    }
    setLangError(null)
    void run('checking', { langCode, name: name.trim() || content.name, ...(revision === undefined ? {} : { schemaRevision: revision }) })
  }

  const grouped = result ? missingRows(result.missing) : null
  const choicesNeeded = result ? choiceRows(result.needsChoice) : null
  const language = result ? languageName(result.langCode) : ''
  return (
    <SectionCard title="Another language’s version">
      <Muted>
        Copies this version and fills its letters, sounds, words, syllables and sentences with the same items of another language’s library. Nothing is stored until you
        create the draft, and the app is not served the draft until an editor accepts it.
      </Muted>
      <FieldGrid>
        <Field>
          <Label htmlFor={`${id}-lang`}>Target language</Label>
          <NativeSelect
            id={`${id}-lang`}
            value={langCode}
            disabled={busy === 'creating'}
            onChange={(e) => {
              setLangCode(e.target.value)
              if (!nameEdited) setName(defaultVersionName(content.name, sourceLanguage, languages.find((l) => l.code === e.target.value)?.displayName))
              setLangError(null)
              clear()
            }}
            aria-invalid={langError ? true : undefined}
            aria-describedby={langError ? `${id}-lang-error` : undefined}
          >
            <option value="">Choose a language</option>
            {choices.map((l) => (
              <option key={l.code} value={l.code}>{`${l.displayName} (${l.code})`}</option>
            ))}
          </NativeSelect>
          {langError ? <ErrorText id={`${id}-lang-error`}>{langError}</ErrorText> : null}
        </Field>
        <Field>
          <Label htmlFor={`${id}-name`}>Name of the new version</Label>
          <Input
            id={`${id}-name`}
            value={name}
            disabled={busy === 'creating'}
            autoComplete="off"
            onChange={(e) => {
              setName(e.target.value)
              setNameEdited(true)
              clear()
            }}
          />
        </Field>
      </FieldGrid>
      <Box sx={{ mt: 1.5 }}>
        <Row>
          <Button variant="outline" aria-disabled={busy !== null || undefined} onClick={check}>
            Check the library
          </Button>
          {busy ? <Muted>{busy === 'checking' ? 'Checking…' : 'Creating the draft…'}</Muted> : null}
        </Row>
      </Box>
      <Box aria-live="polite" sx={{ mt: 1.5, minWidth: 0, overflowWrap: 'anywhere' }}>
        {checked && result && grouped ? (
          <>
            <Typography component="h3" variant="subtitle1" ref={resultHeading} tabIndex={-1} sx={{ fontWeight: 600 }}>
              Result for {language}
            </Typography>
            <Typography variant="body2">{summaryLine(result, language)}</Typography>
            <Pairings matched={result.matched} />
            {result.ready ? (
              <Box sx={{ mt: 1 }}>
                {result.pendingDraft ? (
                  <Typography variant="body2" sx={{ mb: 1 }}>
                    This replaces the draft waiting for review, {draftAuthor(result.pendingDraft)}.
                  </Typography>
                ) : null}
                <Row>
                  <Button aria-disabled={busy !== null || undefined} onClick={() => void run('creating', checked.input)}>
                    Create draft
                  </Button>
                </Row>
              </Box>
            ) : (
              <>
                {choicesNeeded && choicesNeeded.items > 0 ? (
                  <Box sx={{ mt: 1 }}>
                    <Typography component="h4" variant="body2" sx={{ fontWeight: 600 }}>
                      {choicesHeading(choicesNeeded)}
                    </Typography>
                    <Typography variant="body2">
                      Several items in {language} could match these, so none was taken. This page cannot choose yet: tidy the library, or choose through the API, then check
                      again.
                    </Typography>
                    <PlacedLists rows={choicesNeeded} idPrefix={`${id}-choice`} />
                  </Box>
                ) : null}
                {result.missing.length ? <Typography variant="body2">Missing in {language}: add these to its library, then check again.</Typography> : null}
                <PlacedLists rows={grouped} idPrefix={`${id}-missing`} />
              </>
            )}
          </>
        ) : null}
        {refusal ? (
          refusal.issues.length ? (
            <ValidationIssues message={refusal.message} issues={refusal.issues} />
          ) : (
            <ErrorText>{refusal.message}</ErrorText>
          )
        ) : null}
      </Box>
    </SectionCard>
  )
}
