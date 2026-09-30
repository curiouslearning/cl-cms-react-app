import { errorMessage, useApi, type InventoryItem } from '@/shared/api'
import { useConfirm } from '@/shared/ui/confirm-context'
import { useToast } from '@/shared/ui/toast-context'

import { describeItem } from '../model/buildTree'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Promote / demote with the old page's confirmations, including the demotion cascade (US3 scenarios 4–6). */
export function useChannelActions(onChanged: () => void) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()

  const promote = async (item: InventoryItem) => {
    const ok = await confirm({ title: 'Promote to production?', description: describeItem(item), confirmLabel: 'Promote' })
    if (!ok) return
    try {
      await api.content.promote(item.id)
      toast.show('Promoted to production')
      onChanged()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  const demote = async (item: InventoryItem) => {
    const ok = await confirm({
      title: 'Demote to development?',
      description: `${describeItem(item)}\n\nIt will be removed from the production manifest and the APK pre-load bundle.`,
      confirmLabel: 'Demote',
      destructive: true,
    })
    if (!ok) return
    try {
      const cascade = await api.content.previewDemote(item.id)
      if (cascade.length > 0) {
        const again = await confirm({
          title: `This will also demote everything below it (${plural(cascade.length, 'item')})`,
          description: `${cascade.map((c) => `• ${describeItem(c)}`).join('\n')}\n\nApps relying on these packs will disappear from the production channel. Are you sure?`,
          confirmLabel: 'Demote all',
          destructive: true,
        })
        if (!again) return
      }
      const demoted = await api.content.demote(item.id)
      toast.show(`Demoted to development${demoted.length ? ` (+${plural(demoted.length, 'dependent item')})` : ''}`)
      onChanged()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  return { toggle: (item: InventoryItem) => (item.status === 'production' ? demote(item) : promote(item)) }
}
