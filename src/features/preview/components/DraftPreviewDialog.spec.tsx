import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, ApiProvider, type DraftPreviewInfo } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { DraftPreviewDialog } from './PreviewDialog'

const LEVELS = { id: 'c1', name: 'Levels' }
const EASY = { id: 'c2', name: 'Easy levels' }
const info = (content: DraftPreviewInfo['content'], contents: DraftPreviewInfo['contents']): DraftPreviewInfo => ({
  title: 'Feed The Monster — English',
  orientation: 'portrait',
  entryUrl: `/mock-preview.html?content=${content.id}`,
  content,
  contents,
})

function open(answer: (contentId?: string) => Promise<DraftPreviewInfo>) {
  const { api } = createMockApi({ signedInAs: 'contributor' })
  const create = jest.spyOn(api.content, 'draftPreviewInfo').mockImplementation((_lang, _app, contentId) => answer(contentId))
  const onClose = jest.fn()
  render(
    <ApiProvider api={api}>
      <DraftPreviewDialog game={{ langCode: 'en', appKey: 'feed-the-monster' }} onClose={onClose} />
    </ApiProvider>,
  )
  return { create, onClose, dialog: within(screen.getByRole('dialog')) }
}

describe('DraftPreviewDialog (Git Issue 57)', () => {
  it('plays the game and says it is a draft that reaches no app, for 30 minutes, with a real phone still to check', async () => {
    const { create, onClose, dialog } = open(() => Promise.resolve(info(LEVELS, [LEVELS])))
    expect(await dialog.findByTitle('Preview: Feed The Monster — English')).toHaveAttribute('src', '/mock-preview.html?content=c1')
    expect(create).toHaveBeenCalledTimes(1)
    expect(create).toHaveBeenCalledWith('en', 'feed-the-monster', undefined)
    const note = dialog.getByRole('note')
    expect(note).toHaveTextContent('Draft. This plays the library as it is now, changes that are not published included. Recordings and assets that are not yet reviewed play too.')
    expect(note).toHaveTextContent('Nothing here reaches the apps, and the preview ends after 30 minutes.')
    expect(note).toHaveTextContent('check the game on a real phone')
    // One document: nothing to choose.
    expect(dialog.queryByRole('combobox')).not.toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('starts the game again with another gameplay document, and keeps focus on the choice', async () => {
    const { create, dialog } = open((id) => Promise.resolve(info(id === 'c1' ? LEVELS : EASY, [EASY, LEVELS])))
    const choice = await dialog.findByRole('combobox', { name: 'Gameplay data' })
    expect(choice).toHaveValue('c2')
    expect(await axe(document.body)).toHaveNoViolations()
    choice.focus()
    await userEvent.selectOptions(choice, 'Levels')
    await waitFor(() => expect(dialog.getByTitle(/^Preview:/)).toHaveAttribute('src', '/mock-preview.html?content=c1'))
    expect(create).toHaveBeenLastCalledWith('en', 'feed-the-monster', 'c1')
    expect(choice).toHaveValue('c1')
    expect(choice).toHaveFocus()
  })

  it('says why a game cannot be played', async () => {
    const { dialog } = open(() => Promise.reject(new ApiError('Feed The Monster has no gameplay data in the CMS for English', 409)))
    expect(await dialog.findByRole('heading', { name: 'Preview unavailable' })).toBeInTheDocument()
    expect(dialog.getByRole('alert')).toHaveTextContent('Feed The Monster has no gameplay data in the CMS for English')
    expect(dialog.queryByTitle(/^Preview:/)).not.toBeInTheDocument()
  })
})
