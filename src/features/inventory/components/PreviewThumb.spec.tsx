import { render, screen } from '@testing-library/react'

import type { InventoryItem } from '@/shared/api'

import { PreviewThumb } from './PreviewThumb'

const pack: InventoryItem = {
  id: 'item-9',
  kind: 'lang',
  engineSlug: 'word-garden',
  engineTitle: 'Word Garden',
  engineHasCoreLevel: true,
  bookSlug: 'the-fox',
  bookTitle: 'The Fox',
  langCode: 'sw',
  languageDisplayName: 'Swahili',
  version: 1,
  size: 1024,
  hasIcon: false,
  versionNotes: '',
  createdAt: '2026-12-22T00:00:00.000Z',
  pinnedBy: [],
}

describe('PreviewThumb', () => {
  it('names the preview with the version and its game, so two games\' packs never share a name (Git Issue 150, US6)', () => {
    render(<PreviewThumb item={pack} label="Swahili" iconUrl="/icon.png" onPreview={() => undefined} />)
    expect(screen.getByRole('button', { name: 'Preview Swahili v1 of The Fox (Word Garden)' })).toBeInTheDocument()
  })
})
