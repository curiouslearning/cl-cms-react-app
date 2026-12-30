import { screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

import type { InventoryItem } from '@/shared/api'
import { renderThemed, resolvedStyle } from '@/test/style'

import { ItemLine } from './ItemLine'

const item: InventoryItem = {
  id: 'item-1',
  kind: 'engine',
  engineSlug: 'feed-the-monster',
  engineTitle: 'Feed The Monster',
  engineHasCoreLevel: false,
  bookSlug: null,
  bookTitle: null,
  langCode: null,
  languageDisplayName: null,
  version: 2,
  size: 1024,
  hasIcon: false,
  versionNotes: '',
  createdAt: '2026-12-22T00:00:00.000Z',
  pinnedBy: [{ id: 'm1', name: 'English', langCode: 'en' }],
}

describe('ItemLine: the version buttons name their game (Git Issue 150, US6)', () => {
  const noop = () => undefined

  it('names the delete and notes buttons with the version and its game', () => {
    const { rerender } = renderThemed(
      <MemoryRouter><ul>
        <ItemLine item={item} label="Engine runtime" onEditNotes={noop} onDelete={noop} />
      </ul></MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Delete this version, Engine runtime v2 of Feed The Monster' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add version notes for Engine runtime v2 of Feed The Monster' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'v2, Engine runtime of Feed The Monster: where it came from' })).toHaveAttribute('href', '/inventory/versions/item-1')
    rerender(
      <MemoryRouter><ul>
        <ItemLine item={{ ...item, versionNotes: 'Faster boot' }} label="Engine runtime" onEditNotes={noop} onDelete={noop} />
      </ul></MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Edit version notes for Engine runtime v2 of Feed The Monster' })).toBeInTheDocument()
  })

  it('names a book\'s version with the book and its engine', () => {
    const pack: InventoryItem = { ...item, kind: 'lang', engineSlug: 'word-garden', engineTitle: 'Word Garden', bookSlug: 'the-fox', bookTitle: 'The Fox', langCode: 'sw', languageDisplayName: 'Swahili', version: 1 }
    renderThemed(
      <MemoryRouter><ul>
        <ItemLine item={pack} label="Swahili" onEditNotes={noop} onDelete={noop} />
      </ul></MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Delete this version, Swahili v1 of The Fox (Word Garden)' })).toBeInTheDocument()
  })
})

describe('ItemLine (Git Issue 148)', () => {
  it('shows "Pinned by" in the neutral grey tone, not green: a pin is not a promise that the version ships (review)', () => {
    renderThemed(
      <MemoryRouter><ul>
        <ItemLine item={item} label="Engine runtime" />
      </ul></MemoryRouter>,
    )
    const chip = screen.getByText('Pinned by English').parentElement
    if (!chip) throw new Error('no chip')
    expect(resolvedStyle(chip, 'background-color')).toBe('var(--mui-palette-status-grey-bg)')
    expect(resolvedStyle(chip, 'color')).toBe('var(--mui-palette-status-grey-fg)')
  })
})
