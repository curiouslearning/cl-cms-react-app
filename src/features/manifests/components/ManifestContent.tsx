import type { InventoryItem, ManifestDraft, ManifestEntry, ResolvedEntry } from '@/shared/api'
import { Card } from '@/shared/ui/card'

import type { EntriesChange } from '../model/manifestModel'
import { LanguageChecklist } from './LanguageChecklist'

export interface ManifestContentProps {
  readonly draft: ManifestDraft
  readonly resolved: readonly ResolvedEntry[]
  readonly items: readonly InventoryItem[]
  readonly readOnly: boolean
  /** Whether the manifest exists on the server yet. */
  readonly saved: boolean
  /** Settings of unticked entries, remembered while the editor is open. */
  readonly stash: ReadonlyMap<string, ManifestEntry>
  readonly onStash: (stash: ReadonlyMap<string, ManifestEntry>) => void
  readonly onChange: (entries: readonly ManifestEntry[], mode: EntriesChange) => void
}

/** The manifest's content: a checklist for language manifests, an ordered entry list otherwise. */
export function ManifestContent(props: ManifestContentProps) {
  const { draft } = props
  if (draft.type === 'language') {
    if (!draft.langCode) {
      return (
        <Card>
          <p className="text-muted-foreground text-sm">
            Pick a language code above, then the content checklist for that language appears here.
          </p>
        </Card>
      )
    }
    return <LanguageChecklist {...props} />
  }
  return (
    <Card aria-label="Content entries">
      <p className="text-muted-foreground text-sm">{draft.entries.length} entries</p>
    </Card>
  )
}
