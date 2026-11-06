import { useParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'

import { GraphemeImage } from './GraphemeImage'
import { SoundsSection } from './SoundsSection'

/**
 * Test hosts for the pieces the library's edit dialog hosts: each loads the grapheme of `/graphemes/:id` and keeps it in
 * state as the dialog does (`setData` as `onChange`), so a spec exercises the piece and its data flow without a page.
 */
function useGrapheme() {
  const { id = '' } = useParams()
  const api = useApi()
  return useAsync(() => api.graphemes.get(id), [api, id])
}

export function ImageHost() {
  const grapheme = useGrapheme()
  const editable = canEdit(useCurrentUser().role)
  return grapheme.status === 'ready' ? <GraphemeImage grapheme={grapheme.data} editable={editable} onChange={grapheme.setData} /> : null
}

export function SoundsHost() {
  const grapheme = useGrapheme()
  const editable = canEdit(useCurrentUser().role)
  return grapheme.status === 'ready' ? <SoundsSection grapheme={grapheme.data} editable={editable} onChange={grapheme.setData} /> : null
}

/** Both pieces on one grapheme, as the edit dialog shows them (their changes are applied to the same state). */
export function BothHost() {
  const grapheme = useGrapheme()
  const editable = canEdit(useCurrentUser().role)
  if (grapheme.status !== 'ready') return null
  return (
    <>
      <GraphemeImage grapheme={grapheme.data} editable={editable} onChange={grapheme.setData} />
      <SoundsSection grapheme={grapheme.data} editable={editable} onChange={grapheme.setData} />
    </>
  )
}
