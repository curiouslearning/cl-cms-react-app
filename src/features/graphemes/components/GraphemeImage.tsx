import { useApi, type Grapheme } from '@/shared/api'
import { Card, CardTitle } from '@/shared/ui/card'
import { MediaFile } from '@/shared/ui/media-file'
import { useToast } from '@/shared/ui/toast-context'

export interface GraphemeImageProps {
  readonly grapheme: Grapheme
  readonly editable: boolean
  /** Applies a change to the latest grapheme (T029). */
  readonly onChange: (update: (current: Grapheme) => Grapheme) => void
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
          const saved = await api.graphemes.uploadImage(grapheme.id, file)
          // Only the image fields: sounds added meanwhile stay (T029).
          onChange((g) => ({ ...g, hasImage: saved.hasImage, updatedAt: saved.updatedAt }))
          toast.show('Image saved')
        }}
        onRemove={async () => {
          await api.graphemes.removeImage(grapheme.id)
          onChange((g) => ({ ...g, hasImage: false }))
          toast.show('Image removed')
        }}
      />
    </Card>
  )
}
