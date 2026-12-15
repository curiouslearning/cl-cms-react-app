import { useId, useState } from 'react'

import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'
import { Label } from '@/shared/ui/label'
import { Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { NativeSelect } from '@/shared/ui/native-select'

import { languageName, pickHref } from '../model/activityLibrary'
import { Part } from './DetailParts'

/**
 * "Check a language" on a game or a book (Git Issue #75, US6): any pickable language, also one with no versions yet,
 * opens that language's node, where its library check shows. Choosing only shows the link (no change of page on
 * input); nothing here changes data.
 */
export function CheckLanguagePicker({ engineSlug, bookSlug }: { readonly engineSlug: string; readonly bookSlug: string | null }) {
  const api = useApi()
  const id = useId()
  const languages = useAsync(() => loadPickableLanguages(api), [api])
  const [code, setCode] = useState('')
  const chosen = languages.status === 'ready' ? languages.data.find((l) => l.code === code) : undefined
  return (
    <Part title="Check a language">
      <Muted>
        {`What the ${bookSlug === null ? 'game' : 'book'} needs from a language’s library and what is missing, also for a language with no versions yet.`}
      </Muted>
      {languages.status === 'error' ? (
        <Muted>{`Couldn’t load the languages: ${errorMessage(languages.error)}`}</Muted>
      ) : (
        <Row gap={1.5}>
          <Label htmlFor={id}>Language to check</Label>
          <NativeSelect id={id} compact value={code} disabled={languages.status === 'loading'} onChange={(e) => setCode(e.target.value)}>
            <option value="">Choose a language</option>
            {languages.status === 'ready'
              ? languages.data.map((l) => (
                  <option key={l.code} value={l.code}>
                    {languageName(l.code, l.displayName)}
                  </option>
                ))
              : null}
          </NativeSelect>
          {chosen ? (
            <RouterLink to={pickHref({ kind: 'language', engine: engineSlug, book: bookSlug, language: chosen.code })}>
              {`Check ${languageName(chosen.code, chosen.displayName)}`}
            </RouterLink>
          ) : null}
        </Row>
      )}
    </Part>
  )
}
