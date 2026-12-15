import Typography from '@mui/material/Typography'
import { useContext, useId, useState, type MouseEvent } from 'react'
import { Link } from 'react-router'

import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'
import { Label } from '@/shared/ui/label'
import { Muted, Row } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { NativeSelect } from '@/shared/ui/native-select'

import { languageName, pickHref } from '../model/activityLibrary'
import { Part } from './DetailParts'
import { PendingPickContext, plainClick } from './pickCount'

/**
 * "Check a language" on a game or a book (Git Issue #75, US6): any pickable language, also one with no versions yet,
 * opens that language's node, where its library check shows. Choosing only shows the link (no change of page on
 * input); nothing here changes data. Following the link is a pick, as in the tree: it replaces the history entry and
 * the node's heading takes focus.
 */
export function CheckLanguagePicker({ engineSlug, bookSlug }: { readonly engineSlug: string; readonly bookSlug: string | null }) {
  const api = useApi()
  const pending = useContext(PendingPickContext)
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
        <LoadFailure
          message={`Couldn't load the languages: ${errorMessage(languages.error)}`}
          onRetry={languages.reload}
          retryLabel="Try again: load the languages"
        />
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
            <Typography
              component={Link}
              to={pickHref({ kind: 'language', engine: engineSlug, book: bookSlug, language: chosen.code })}
              replace
              onClick={(event: MouseEvent) => {
                if (plainClick(event)) pending.mark()
              }}
              variant="body2"
              sx={{ color: 'primary.main', textUnderlineOffset: 4, textDecoration: 'underline' }}
            >
              {`Check ${languageName(chosen.code, chosen.displayName)}`}
            </Typography>
          ) : null}
        </Row>
      )}
    </Part>
  )
}
