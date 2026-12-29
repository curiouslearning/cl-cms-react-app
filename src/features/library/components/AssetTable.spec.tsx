import { render, screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'

import type { LibraryAssetSummary } from '@/shared/api'
import { TestProviders } from '@/test/providers'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { tabOf } from '../model/assetTypes'
import type { AudioPlayback } from './useAudioPlayback'
import { AssetTable } from './AssetTable'

const arabic: LibraryAssetSummary = {
  id: 'w1',
  key: 'ar.word.kitab',
  type: 'word',
  languageCode: 'ar',
  text: 'كتاب',
  gloss: 'book',
  pronunciation: 'k i t a b',
  tags: [],
  audioState: 'missing',
  audioUrl: null,
  soundsWithAudio: null,
  soundsTotal: null,
  usedByApps: [],
  pendingMediaDrafts: 0,
  review: { state: 'notReviewed', reviewedAt: null, changedSince: false },
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}
const playback: AudioPlayback = { state: 'idle', activeId: null, play: jest.fn(), stop: jest.fn() }

function table(item = arabic) {
  const { api } = createMockApi({ signedInAs: 'user' })
  return render(
    <TestProviders api={api}>
      <AssetTable
        tab={tabOf('words')}
        languageName="Arabic"
        result={{ items: [item], total: 1, limit: 50, offset: 0 }}
        loading={false}
        error={null}
        onRetry={jest.fn()}
        filtered={false}
        onClearFilters={jest.fn()}
        editable
        page={1}
        onPage={jest.fn()}
        selectedId={null}
        onSelect={jest.fn()}
        playback={playback}
      />
    </TestProviders>,
  )
}

describe('AssetTable content text (spec 016, T024)', () => {
  it('renders an Arabic word in a bdi with automatic direction and its language', () => {
    table()
    const word = screen.getByText('كتاب')
    expect(word.tagName).toBe('BDI')
    expect(word).toHaveAttribute('dir', 'auto')
    expect(word).toHaveAttribute('lang', 'ar')
  })

  it('shows the gloss and the pronunciation as separate elements, the pronunciation left to right', () => {
    table()
    const row = within(screen.getByRole('row', { name: /كتاب/ }))
    expect(row.getByText('“book”')).toHaveAttribute('lang', 'ar')
    const ipa = row.getByText('/k i t a b/')
    expect(ipa).toHaveAttribute('dir', 'ltr')
    expect(ipa).toHaveAttribute('lang', 'und-fonipa')
  })

  it('shows no play button for a row whose audio address was dropped (T029)', () => {
    table({ ...arabic, audioState: 'linked', audioUrl: null })
    expect(screen.queryByRole('button', { name: /^Play / })).not.toBeInTheDocument()
    expect(screen.getByText('Audio linked')).toBeInTheDocument()
  })

  it('has no accessibility violations', async () => {
    const { container } = table()
    expect(await axe(container)).toHaveNoViolations()
  })
})

// Git Issue 83: an AI client's picture or recording waits for review; the list says so, so it is not left unseen.
describe('AssetTable: a draft waiting (Git Issue 83)', () => {
  it('marks a row whose item has a draft waiting in words, and the row button is described by it', async () => {
    const { container } = table({ ...arabic, pendingMediaDrafts: 2 })
    const mark = screen.getByText('Draft waiting')
    expect(screen.getByRole('button', { name: 'كتاب' })).toHaveAccessibleDescription(/Draft waiting/)
    expect(mark).toBeVisible()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('shows no mark when nothing waits', () => {
    table()
    expect(screen.queryByText('Draft waiting')).not.toBeInTheDocument()
  })
})
