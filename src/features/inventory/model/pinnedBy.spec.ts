import type { PinningManifest } from '@/shared/api'

import { pinnedByBadge } from './pinnedBy'

const pinnedBy = (...names: string[]): PinningManifest[] => names.map((name, i) => ({ id: `m${String(i)}`, name, langCode: 'en' }))

describe('pinnedByBadge (Git Issue 148, US2)', () => {
  it('gives no badge to a version no manifest pins', () => {
    expect(pinnedByBadge([])).toBeNull()
  })

  it.each([
    [['English'], 'Pinned by English', 'The manifests that pin this version: English', true],
    [['English', 'Swahili'], 'Pinned by English and Swahili', 'The manifests that pin this version: English and Swahili', true],
    [['English', 'Hindi', 'Swahili'], 'Pinned by English, Hindi and Swahili', 'The manifests that pin this version: English, Hindi and Swahili', true],
    [['A', 'B', 'C', 'D'], 'Pinned by A, B, C and 1 more', 'The manifests that pin this version: A, B, C and D', false],
    [['A', 'B', 'C', 'D', 'E'], 'Pinned by A, B, C and 2 more', 'The manifests that pin this version: A, B, C, D and E', false],
  ])('names %j: the first three, then how many more, and every one in the tooltip', (names, text, title, allNamed) => {
    expect(pinnedByBadge(pinnedBy(...names))).toEqual({ text, title, allNamed })
  })
})
