import { Navigate, useParams } from 'react-router'

/**
 * An old `/graphemes/:id` or `/words/:id` link: opens the library on that tab with the item selected (spec 016, FR-034).
 * The old URL is replaced in history.  It imports nothing from the library, so the library stays in its own chunk.
 */
export function LibraryRedirect({ tab }: { readonly tab: 'letters' | 'words' }) {
  const { id = '' } = useParams()
  return <Navigate to={`/library?tab=${tab}&asset=${encodeURIComponent(id)}`} replace />
}
