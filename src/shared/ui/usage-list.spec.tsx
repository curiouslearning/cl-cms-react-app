import { render, screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'
import { MemoryRouter } from 'react-router'

import type { Usage } from '@/shared/api'

import { contentHref } from './content-href'
import { UsageList } from './usage-list'

const usage = (over: Partial<Usage> = {}): Usage => ({
  appId: 'a1',
  appName: 'FTM',
  contentId: 'c1',
  contentName: 'English',
  langCode: 'en',
  contentVersionId: 'v1',
  schemaRevision: 2,
  schemaVersion: '3.0.0',
  active: false,
  references: [
    { path: '/Levels/0/stone', type: 'grapheme', id: 'g1' },
    { path: '/Levels/0/audio', type: 'sound', id: 's1' },
  ],
  ...over,
})

describe('UsageList (spec 013, US7 scenario 1)', () => {
  it('lists one entry per content version: linked at its revision, its schema version, active or not, and what each reference names', () => {
    render(
      <MemoryRouter>
        <UsageList usages={[usage(), usage({ contentVersionId: 'v2', schemaRevision: 1, schemaVersion: '2.1.0', active: true, references: [{ path: '/w', type: 'word', id: 'w1' }] })]} />
      </MemoryRouter>,
    )
    const items = within(screen.getByRole('list', { name: 'Used in' })).getAllByRole('link')
    expect(items.map((a) => a.getAttribute('href'))).toEqual(['/apps/a1/contents/c1?schemaRevision=2', '/apps/a1/contents/c1?schemaRevision=1'])
    expect(screen.getByText('· schema 3.0.0, not active')).toBeInTheDocument()
    expect(screen.getByText('· schema 2.1.0, active')).toBeInTheDocument()
    expect(screen.getByText('/Levels/0/stone (the grapheme)')).toBeInTheDocument()
    expect(screen.getByText('/Levels/0/audio (a sound)')).toBeInTheDocument()
    expect(screen.getByText('/w (the word)')).toBeInTheDocument()
  })

  it('names a syllable’s and a sentence’s references (Git Issue 114)', () => {
    render(
      <MemoryRouter>
        <UsageList usages={[usage({ references: [{ path: '/Beat', type: 'syllable', id: 'y1' }, { path: '/Line', type: 'sentence', id: 's1' }] })]} />
      </MemoryRouter>,
    )
    expect(screen.getByText('/Beat (the syllable)')).toBeInTheDocument()
    expect(screen.getByText('/Line (the sentence)')).toBeInTheDocument()
  })

  it('says when nothing uses the item, and has no accessibility violations', async () => {
    const { container } = render(
      <MemoryRouter>
        <main>
          <UsageList usages={[]} />
        </main>
      </MemoryRouter>,
    )
    expect(screen.getByText('Not used by any content.')).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('contentHref (spec 016)', () => {
  it('builds a content page address, with the schema revision when given, escaping ids', () => {
    expect(contentHref('a1', 'c1')).toBe('/apps/a1/contents/c1')
    expect(contentHref('a1', 'c1', 2)).toBe('/apps/a1/contents/c1?schemaRevision=2')
    expect(contentHref('a/1', 'c 1')).toBe('/apps/a%2F1/contents/c%201')
  })
})
