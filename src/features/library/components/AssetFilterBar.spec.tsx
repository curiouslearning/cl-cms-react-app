import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { useState } from 'react'

import type { AppSummary } from '@/shared/api'
import { renderThemed } from '@/test/style'

import { DEFAULT_VIEW, type LibraryView } from '../model/libraryParams'
import { AssetFilterBar, SEARCH_DEBOUNCE_MS, type AssetFilterBarProps, type FilterChange } from './AssetFilterBar'

const app = (id: string, name: string): AppSummary => ({
  id,
  name,
  url: 'https://x.org/',
  schemaVersion: '1.0.0',
  contentCount: 1,
  createdAt: '',
  updatedAt: '',
  schemaRevision: 1,
  latestSchemaRevision: 1,
  schemaStatus: 'current',
  engineSlug: null,
})
const APPS = [app('a1', 'Feed The Monster'), app('a2', 'Word Garden')]

function Harness(props: Partial<AssetFilterBarProps> & { readonly onChange?: (c: FilterChange) => void }) {
  const [view, setView] = useState<LibraryView>(props.view ?? DEFAULT_VIEW)
  return (
    <AssetFilterBar
      view={view}
      languageCode="en"
      apps={APPS}
      result={{ shown: 8, total: 742 }}
      snapshotId="sw-2026-10-30.1"
      onClear={() => undefined}
      {...props}
      onChange={(change) => {
        props.onChange?.(change)
        setView((v) => ({ ...v, ...change }))
      }}
    />
  )
}

describe('AssetFilterBar (spec 016, US2)', () => {
  afterEach(() => jest.useRealTimers())

  it('is a group named "Filter" with an audio select (any, missing, linked), a "Used by" select and a search box', () => {
    renderThemed(<Harness />)
    expect(screen.getByRole('group', { name: 'Filter' })).toBeInTheDocument()
    const audio = screen.getByRole('combobox', { name: 'Audio' })
    expect(Array.from(audio.querySelectorAll('option')).map((o) => [o.value, o.textContent])).toEqual([
      ['any', 'Any audio'],
      ['missing', 'Audio missing'],
      ['linked', 'Audio linked'],
    ])
    // Git Issue 83: the items with a picture or recording waiting for review.
    const drafts = screen.getByRole('combobox', { name: 'Drafts' })
    expect(Array.from(drafts.querySelectorAll('option')).map((o) => [o.value, o.textContent])).toEqual([
      ['any', 'Any drafts'],
      ['pending', 'Draft waiting'],
      ['none', 'No draft waiting'],
    ])
    // Git Issue 40.
    const review = screen.getByRole('combobox', { name: 'Review' })
    expect(Array.from(review.querySelectorAll('option')).map((o) => [o.value, o.textContent])).toEqual([
      ['any', 'Any review'],
      ['notReviewed', 'Not reviewed'],
      ['aiChecked', 'AI checked'],
      ['nativeReviewed', 'Native reviewed'],
      ['problemFound', 'Problem found'],
      ['changed', 'Changed since its review'],
    ])
    const usedBy = screen.getByRole('combobox', { name: 'Used by' })
    expect(Array.from(usedBy.querySelectorAll('option')).map((o) => [o.value, o.textContent])).toEqual([
      ['any', 'Used by any app'],
      ['a1', 'Feed The Monster'],
      ['a2', 'Word Garden'],
      ['none', 'Not used yet'],
    ])
    expect(screen.getByRole('searchbox', { name: 'Search by text' })).toHaveAttribute('maxlength', '100')
  })

  it('reports the audio and the app that were chosen (scenarios 1, 2)', async () => {
    const onChange = jest.fn()
    renderThemed(<Harness onChange={onChange} />)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Audio' }), 'missing')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Used by' }), 'none')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Used by' }), 'a2')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Drafts' }), 'pending')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Review' }), 'aiChecked')
    expect(onChange.mock.calls).toEqual([[{ audio: 'missing' }], [{ usedBy: 'none' }], [{ usedBy: 'a2' }], [{ mediaDrafts: 'pending' }], [{ review: 'aiChecked' }]])
  })

  it('reports the search once typing pauses for 300 ms, not per keystroke (scenario 3)', async () => {
    jest.useFakeTimers()
    const onChange = jest.fn()
    renderThemed(<Harness onChange={onChange} />)
    const box = screen.getByRole('searchbox', { name: 'Search by text' })
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
    await user.type(box, 'kit')
    expect(onChange).not.toHaveBeenCalled()
    act(() => {
      jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1)
    })
    expect(onChange).not.toHaveBeenCalled()
    act(() => {
      jest.advanceTimersByTime(1)
    })
    expect(onChange.mock.calls).toEqual([[{ q: 'kit' }]])
  })

  it('shows what the URL holds, and follows a change of it (Clear filters)', () => {
    const view: LibraryView = { ...DEFAULT_VIEW, audio: 'linked', usedBy: 'a1', q: 'kit' }
    const { rerender } = renderThemed(<AssetFilterBar view={view} languageCode="en" apps={APPS} result={null} snapshotId={null} onChange={jest.fn()} onClear={jest.fn()} />)
    expect(screen.getByRole('combobox', { name: 'Audio' })).toHaveValue('linked')
    expect(screen.getByRole('combobox', { name: 'Used by' })).toHaveValue('a1')
    expect(screen.getByRole('searchbox')).toHaveValue('kit')
    rerender(<AssetFilterBar view={DEFAULT_VIEW} languageCode="en" apps={APPS} result={null} snapshotId={null} onChange={jest.fn()} onClear={jest.fn()} />)
    expect(screen.getByRole('searchbox')).toHaveValue('')
  })

  it('keeps an app id the apps list does not hold as an option, so the select shows it', () => {
    renderThemed(<Harness view={{ ...DEFAULT_VIEW, usedBy: 'gone' }} />)
    expect(screen.getByRole('combobox', { name: 'Used by' })).toHaveValue('gone')
  })

  it('says "Showing X of N · snapshot <id>" in a polite status, the id in mono (scenario 4)', () => {
    renderThemed(<Harness />)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Showing 8 of 742 · snapshot sw-2026-10-30.1')
    expect(screen.getByText('sw-2026-10-30.1')).toBeInTheDocument()
  })

  it('adds "Page X of Y" to the status text (T027)', () => {
    renderThemed(<Harness view={{ ...DEFAULT_VIEW, page: 3 }} result={{ shown: 50, total: 742 }} />)
    expect(screen.getByRole('status')).toHaveTextContent('Showing 50 of 742 · snapshot sw-2026-10-30.1 · Page 3 of 15')
  })

  it('says "no snapshot yet", and shows no snapshot text while the summary loads', () => {
    const { rerender } = renderThemed(<Harness snapshotId={null} />)
    expect(screen.getByRole('status')).toHaveTextContent('Showing 8 of 742 · no snapshot yet')
    rerender(<Harness snapshotId={undefined} />)
    expect(screen.getByRole('status')).toHaveTextContent(/^Showing 8 of 742 · Page 1 of 15$/)
  })

  it('has no status before the first result set', () => {
    renderThemed(<Harness result={null} />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows a refused filter with a Clear filters button', async () => {
    const onClear = jest.fn()
    renderThemed(<Harness problem="usedBy: Unknown app" onClear={onClear} />)
    expect(screen.getByRole('alert')).toHaveTextContent('usedBy: Unknown app')
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(onClear).toHaveBeenCalled()
  })

  it('has no accessibility violations', async () => {
    const { container } = renderThemed(<Harness problem="Nope" />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
