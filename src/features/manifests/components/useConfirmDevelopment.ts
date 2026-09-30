import { useConfirm } from '@/shared/ui/confirm-context'

/** Adding development content to a manifest needs two confirmations (FR-009, US4 scenario 6). */
export function useConfirmDevelopment() {
  const confirm = useConfirm()
  return async (description: string): Promise<boolean> => {
    const first = await confirm({
      title: 'Add development content?',
      description: `WARNING: you are adding DEVELOPMENT-channel content to this manifest.\n\n${description}\n\nDevelopment content is unreviewed and can change or break at any time for every device using this manifest. Continue?`,
      confirmLabel: 'Continue',
      destructive: true,
    })
    if (!first) return false
    return confirm({
      title: 'Second confirmation required',
      description: `Really include DEVELOPMENT content in this manifest?\n\n${description}`,
      confirmLabel: 'Include development content',
      destructive: true,
    })
  }
}
