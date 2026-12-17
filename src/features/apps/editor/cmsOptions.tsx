import Box from '@mui/material/Box'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { errorMessage, useApi, type JsonObject } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { Notice } from '@/shared/ui/notice'

import { refKindsUsedBy } from '../model/cmsRefs'
import { buildCatalog, sourcesUsedBy, type CmsCatalog } from '../model/cmsSources'
import { CmsOptionsContext, LOADING, NO_LANGUAGE, OFF, useCmsOptions, type CmsOptionsState } from './cmsOptionsContext'

type Outcome = { readonly ok: true; readonly catalog: CmsCatalog } | { readonly ok: false; readonly message: string }

export interface CmsOptionsProviderProps {
  /** The app's schema: only the lists its annotations need are loaded. */
  readonly schema: JsonObject
  /** The content's language; `''` while none is chosen. */
  readonly langCode: string
  /** Contributors see plain values (spec 009, US3): nothing is loaded. */
  readonly readOnly?: boolean
  readonly children: ReactNode
}

/**
 * Loads the CMS's graphemes and words (and, for reference fields, syllables and sentences) of the content language once per language and shares them with every picker
 * (spec 009, research R2): one request per list and language per page, reused when a language is chosen again, and an
 * answer for a language no longer chosen is ignored.
 */
export function CmsOptionsProvider({ schema, langCode, readOnly = false, children }: CmsOptionsProviderProps) {
  const api = useApi()
  const used = useMemo(() => sourcesUsedBy(schema), [schema])
  // Spec 013: reference fields (`x-cms-ref`) need the lists too; read-only forms still show the chosen item's label.
  const refs = useMemo(() => refKindsUsedBy(schema), [schema])
  const needsGraphemes = used.has('grapheme') || used.has('audio') || refs.has('grapheme') || refs.has('sound')
  const needsWords = used.has('word') || used.has('audio') || refs.has('word')
  // Git Issue 114: syllables and sentences only for a reference that allows them.
  const needsSyllables = refs.has('syllable')
  const needsSentences = refs.has('sentence')
  const freeText = used.size > 0 && !readOnly
  const enabled = freeText || refs.size > 0
  // Per editor, so the lists are as fresh as the page (and don't outlive the signed-in user).
  const cache = useRef(new Map<string, Promise<CmsCatalog>>())
  const [settled, setSettled] = useState<{ readonly langCode: string; readonly outcome: Outcome } | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled || !langCode) return
    let current = true
    let loading = cache.current.get(langCode)
    if (!loading) {
      loading = Promise.all([
        needsGraphemes ? api.graphemes.list(langCode) : Promise.resolve([]),
        needsWords ? api.words.list(langCode) : Promise.resolve([]),
        needsSyllables ? api.syllables.list(langCode) : Promise.resolve([]),
        needsSentences ? api.sentences.list(langCode) : Promise.resolve([]),
      ]).then(([graphemes, words, syllables, sentences]) =>
        buildCatalog(graphemes, words, {
          sound: (graphemeId, soundId, version) => api.graphemes.soundAudioUrl(graphemeId, soundId, version),
          word: (wordId, version) => api.words.audioUrl(wordId, version),
          syllable: (syllableId, version) => api.syllables.audioUrl(syllableId, version),
          sentence: (sentenceId, version) => api.sentences.audioUrl(sentenceId, version),
        }, { syllables, sentences }),
      )
      cache.current.set(langCode, loading)
    }
    loading.then(
      (catalog) => {
        if (current) setSettled({ langCode, outcome: { ok: true, catalog } })
      },
      (error: unknown) => {
        // Not cached: Retry asks again.
        cache.current.delete(langCode)
        if (current) setSettled({ langCode, outcome: { ok: false, message: errorMessage(error) } })
      },
    )
    return () => {
      current = false
    }
  }, [api, langCode, enabled, needsGraphemes, needsWords, needsSyllables, needsSentences, attempt])

  const state = useMemo<CmsOptionsState>(() => {
    if (!enabled) return OFF
    if (!langCode) return NO_LANGUAGE
    if (settled?.langCode !== langCode) return LOADING
    const { outcome } = settled
    return outcome.ok
      ? { status: 'ready', catalog: outcome.catalog }
      : { status: 'error', message: outcome.message, retry: () => setAttempt((n) => n + 1), freeText }
  }, [enabled, freeText, langCode, settled])

  return <CmsOptionsContext value={state}>{children}</CmsOptionsContext>
}

/** One line for the whole form about the options: no language chosen yet, or the lists couldn't be loaded (R8). */
export function CmsOptionsNote() {
  const state = useCmsOptions()
  switch (state.status) {
    case 'off':
    case 'loading':
    case 'ready':
      return null
    case 'no-language':
      return (
        <Box role="note" sx={{ mb: 1 }}>
          <Muted>Choose the content language to pick the CMS’s items.</Muted>
        </Box>
      )
    case 'error':
      return (
        <Box sx={{ mb: 1, display: 'grid', gap: 1, justifyItems: 'start' }}>
          <Notice tone="error" role="alert">
            Couldn't load the CMS's items: {state.message}.{state.freeText ? ' Fields with suggestions accept any text meanwhile.' : ''}
          </Notice>
          <Button type="button" variant="outline" size="sm" onClick={state.retry}>
            Retry
          </Button>
        </Box>
      )
    default: {
      const unknown: never = state
      return unknown
    }
  }
}
