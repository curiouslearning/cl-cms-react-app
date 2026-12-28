import { useState } from 'react'

import { useCurrentLanguage } from '@/features/current-language'
import { errorMessage, useApi, type LibraryAssetDetail } from '@/shared/api'
import { referencedCountOf } from '@/shared/api/schemaErrors'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ContentText } from '@/shared/ui/content-text'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { ReferencedNotice } from '@/shared/ui/referenced-notice'
import { useToast } from '@/shared/ui/toast-context'

import { nounOf } from '../model/assetTypes'
import { EditAssetDialog } from './EditAssetDialog'
import { PanelSection } from './PanelSection'

export interface AssetActionsProps {
  readonly asset: LibraryAssetDetail
  /** The asset was changed: reload its row and panel. */
  readonly onChanged: () => void
  /** The asset was deleted: clear the selection, reload the counts and the list. */
  readonly onDeleted: () => void
  /** Moves focus to the "Used by" section, after a delete refused because contents reference the asset. */
  readonly onShowUsages: () => void
}

/** What a deletion also removes, for the confirmation; recordings are never removed (Git Issue 39). */
const DELETE_NOTE: Readonly<Record<LibraryAssetDetail['type'], string>> = {
  grapheme: 'Its sounds and its image are deleted with it; their recordings are kept. This cannot be undone.',
  phoneme: 'This cannot be undone.',
  syllable: 'Its recordings are kept. This cannot be undone.',
  word: 'Its recordings are kept. This cannot be undone.',
  sentence: 'Its recordings are kept. This cannot be undone.',
}

/** The editor's actions in the panel (spec 016, FR-023, FR-025): Edit and Delete (audio has its own buttons). */
export function AssetActions({ asset, onChanged, onDeleted, onShowUsages }: AssetActionsProps) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const current = useCurrentLanguage()
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A delete refused with 409 REFERENCED: how many contents use the asset.
  const [usedBy, setUsedBy] = useState<number | null>(null)
  const language = current.status === 'ready' ? current.language : null
  const what = `${nounOf(asset.type)} "${asset.text}"`
  const quoted = (
    <>
      {`${nounOf(asset.type)} "`}
      <ContentText lang={asset.languageCode}>{asset.text}</ContentText>
      {'"'}
    </>
  )

  const removeAsset = (): Promise<void> => {
    switch (asset.type) {
      case 'grapheme':
        return api.graphemes.remove(asset.id)
      case 'phoneme':
        return api.phonemes.remove(asset.id)
      case 'syllable':
        return api.syllables.remove(asset.id)
      case 'word':
        return api.words.remove(asset.id)
      case 'sentence':
        return api.sentences.remove(asset.id)
      default: {
        const exhaustive: never = asset.type
        return exhaustive
      }
    }
  }

  const remove = async () => {
    if (busy) return
    const ok = await confirm({
      title: (
        <>
          {`Delete ${nounOf(asset.type).toLowerCase()} "`}
          <ContentText lang={asset.languageCode}>{asset.text}</ContentText>
          {'"?'}
        </>
      ),
      description: DELETE_NOTE[asset.type],
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    setError(null)
    setUsedBy(null)
    setBusy(true)
    try {
      await removeAsset()
      toast.show(`${what} deleted`)
      onDeleted()
    } catch (e) {
      const count = referencedCountOf(e)
      if (count !== null) setUsedBy(count)
      else setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <PanelSection title="Actions">
      <Row>
        <Button variant="outline" size="sm" disabled={language === null} aria-disabled={busy || undefined} onClick={() => setEditing(true)}>
          Edit
        </Button>
        <Button variant="destructive" size="sm" aria-disabled={busy || undefined} onClick={() => void remove()}>
          Delete
        </Button>
        {busy ? <Muted>Deleting…</Muted> : null}
      </Row>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {usedBy !== null ? <ReferencedNotice what={quoted} count={usedBy} onShow={onShowUsages} /> : null}
      {editing && language ? (
        <EditAssetDialog type={asset.type} id={asset.id} language={language} onClose={() => setEditing(false)} onChanged={onChanged} />
      ) : null}
    </PanelSection>
  )
}
