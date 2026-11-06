import { useState } from 'react'

import { useCurrentLanguage } from '@/features/current-language'
import type { LibraryAssetDetail } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Row } from '@/shared/ui/layout'

import { EditAssetDialog } from './EditAssetDialog'
import { PanelSection } from './PanelSection'

export interface AssetActionsProps {
  readonly asset: LibraryAssetDetail
  /** The asset was changed: reload its row and panel. */
  readonly onChanged: () => void
}

/** The editor's actions in the panel (spec 016, FR-023): Edit now; audio and Delete join it in later tasks. */
export function AssetActions({ asset, onChanged }: AssetActionsProps) {
  const current = useCurrentLanguage()
  const [editing, setEditing] = useState(false)
  const language = current.status === 'ready' ? current.language : null
  return (
    <PanelSection title="Actions">
      <Row>
        <Button variant="outline" size="sm" disabled={language === null} onClick={() => setEditing(true)}>
          Edit
        </Button>
      </Row>
      {editing && language ? (
        <EditAssetDialog type={asset.type} id={asset.id} language={language} onClose={() => setEditing(false)} onChanged={onChanged} />
      ) : null}
    </PanelSection>
  )
}
