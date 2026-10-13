import { useApi, type Grapheme } from '@/shared/api'
import { Card, CardTitle } from '@/shared/ui/card'
import { MediaFile } from '@/shared/ui/media-file'
import { useToast } from '@/shared/ui/toast-context'

export interface GraphemeImageProps {
  readonly grapheme: Grapheme
  readonly editable: boolean
  readonly onChange: (grapheme: Grapheme) => void
}

/**
 * A grapheme's illustrative image (spec 007, US2): preview, upload, replace, remove. The address carries the
 * grapheme's `updatedAt`, which every image change bumps, so a replaced image isn't served from the browser cache.
 */
export function GraphemeImage({ grapheme, editable, onChange }: GraphemeImageProps) {
  const api = useApi()
  const toast = useToast()
  return (
    <Card aria-labelledby="grapheme-image-title">
      <CardTitle id="grapheme-image-title">Image</CardTitle>
      <MediaFile
        kind="image"
        label={`image of "${grapheme.text}"`}
        url={grapheme.hasImage ? api.graphemes.imageUrl(grapheme.id, grapheme.updatedAt) : null}
        editable={editable}
        onUpload={async (file) => {
          onChange(await api.graphemes.uploadImage(grapheme.id, file))
          toast.show('Image saved')
        }}
        onRemove={async () => {
          await api.graphemes.removeImage(grapheme.id)
          onChange(await api.graphemes.get(grapheme.id))
          toast.show('Image removed')
        }}
      />
    </Card>
  )
}
