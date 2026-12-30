import { useState } from 'react'

import type { AsyncState } from '@/shared/hooks/useAsync'

/**
 * Git Issue 40: the data of the last load that worked (`null`: none yet), so a panel can stay on screen, with what was
 * typed in it, when reading it again fails. For a component that loads one thing for its whole life.
 */
export function useLastReady<T>(result: AsyncState<T>): T | null {
  const [last, setLast] = useState<T | null>(null)
  if (result.status !== 'ready') return last
  if (result.data !== last) setLast(result.data)
  return result.data
}
