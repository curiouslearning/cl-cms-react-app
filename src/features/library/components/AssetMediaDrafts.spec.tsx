import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import type { AudioPlayback } from './useAudioPlayback'
import { AssetDetail } from './AssetDetail'

const playback = (): AudioPlayback => ({ state: 'idle', activeId: null, play: jest.fn(), stop: jest.fn() })

function open(role: 'user' | 'contributor' = 'user') {
  const mock = createMockApi({ signedInAs: role })
  const view = renderRoute(
    <aside aria-label="Asset detail">
      <AssetDetail assetId={seedIds.word('map')} playback={playback()} onClear={jest.fn()} editable={role !== 'contributor'} />
    </aside>,
    { api: mock.api, controls: mock.controls, requireSession: false },
  )
  return { mock, view }
}
const review = async () => within(await screen.findByRole('region', { name: 'Waiting for review' }))

// Git Issue 83: an AI client's picture or recording waits for a person before the apps get it.
describe('AssetDetail: media drafts (Git Issue 83)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('shows a pending recording in words, with its file to play and who sent it, apart from the served audio', async () => {
    open()
    const section = await review()
    expect(section.getByText('Recording')).toBeInTheDocument()
    expect(section.getByText('Not served to the apps until accepted')).toBeInTheDocument()
    // Git Issue 39: what the sender wrote about it.
    expect(section.getByText('First try, read slowly')).toBeInTheDocument()
    expect(section.getByText(/editor@curiouslearning\.org/)).toBeInTheDocument()
    expect(section.getByLabelText('Recording waiting for review')).toHaveAttribute('src', expect.stringMatching(/^data:audio\//))
    expect(within(screen.getByRole('region', { name: 'Audio' })).getByText('No audio yet')).toBeInTheDocument()
  })

  it('accepts: the draft goes, the recording is the accepted file, and a status says so', async () => {
    open()
    await userEvent.click((await review()).getByRole('button', { name: 'Accept the recording of map' }))
    expect(await screen.findByText('Draft accepted: it is now the file the apps get')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Waiting for review' })).not.toBeInTheDocument())
    expect(within(screen.getByRole('region', { name: 'Audio' })).queryByText('No audio yet')).not.toBeInTheDocument()
    // The section and its buttons are gone, so focus goes to the panel's heading instead of the page.
    expect(screen.getByRole('heading', { name: 'map' })).toHaveFocus()
  })

  it('discards: the draft goes and the recording stays as it was', async () => {
    open()
    await userEvent.click((await review()).getByRole('button', { name: 'Discard the recording of map' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Discard this draft?' })).getByRole('button', { name: 'Discard draft' }))
    expect(await screen.findByText('Draft discarded')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Waiting for review' })).not.toBeInTheDocument())
    expect(within(screen.getByRole('region', { name: 'Audio' })).getByText('No audio yet')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'map' })).toHaveFocus()
  })

  // The API serves a pending draft's file to any signed-in caller (FR-006), so a contributor gets the player too.
  it("shows a contributor the draft and its file, without Accept or Discard", async () => {
    open('contributor')
    const section = await review()
    expect(section.getByText('Not served to the apps until accepted')).toBeInTheDocument()
    expect(section.getByLabelText('Recording waiting for review')).toHaveAttribute('src', expect.stringMatching(/^data:audio\//))
    expect(section.queryByRole('button')).not.toBeInTheDocument()
  })

  it('explains a refusal next to the buttons (a draft reviewed meanwhile)', async () => {
    const { mock } = open()
    jest.spyOn(mock.api.library, 'acceptMediaDraft').mockRejectedValue(new ApiError('Media draft d1 is not pending', 409))
    await userEvent.click((await review()).getByRole('button', { name: 'Accept the recording of map' }))
    expect(await (await review()).findByText('This draft is no longer waiting for review: someone reviewed it, or a newer one replaced it.')).toBeInTheDocument()
    expect((await review()).getByRole('button', { name: 'Reload' })).toBeInTheDocument()
  })

  // A letter with a picture draft and a recording draft: each button names what it reviews, so they differ.
  it('names each Accept and Discard after the draft and the item, so two drafts are told apart', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const c = seedIds.grapheme('c')
    const sound = mock.controls.db.sounds.find((s) => s.graphemeId === c)
    if (!sound) throw new Error('no sound of c')
    const base = { assetId: c, assetType: 'grapheme' as const, bytes: 8, status: 'pending' as const, createdAt: '2026-11-06T09:00:00.000Z', createdBy: 'ai@example.org', reviewedBy: null, reviewedAt: null, note: null }
    mock.controls.db.mediaDrafts.push(
      { ...base, id: 'd-image', field: 'image', soundId: null, file: { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', type: 'image/png' } },
      { ...base, id: 'd-audio', field: 'audio', soundId: sound.id, file: { dataUrl: 'data:audio/wav;base64,UklGRg==', type: 'audio/wav' } },
    )
    renderRoute(
      <aside aria-label="Asset detail">
        <AssetDetail assetId={c} playback={playback()} onClear={jest.fn()} editable />
      </aside>,
      { api: mock.api, controls: mock.controls, requireSession: false },
    )
    const section = await review()
    expect(section.getByRole('button', { name: 'Accept the picture of c' })).toHaveTextContent('Accept')
    expect(section.getByRole('button', { name: 'Discard the picture of c' })).toHaveTextContent('Discard')
    expect(section.getByRole('button', { name: /^Accept the recording of the sound \/.+\/ of c$/ })).toHaveTextContent('Accept')
    expect(section.getByRole('button', { name: /^Discard the recording of the sound \/.+\/ of c$/ })).toHaveTextContent('Discard')
  })

  it("names the one draft's buttons after it too", async () => {
    open()
    const section = await review()
    expect(section.getByRole('button', { name: 'Accept the recording of map' })).toBeInTheDocument()
    expect(section.getByRole('button', { name: 'Discard the recording of map' })).toBeInTheDocument()
  })

  it('has no accessibility violations with a draft shown', async () => {
    const { view } = open()
    await review()
    expect(await axe(view.container)).toHaveNoViolations()
  })
})
