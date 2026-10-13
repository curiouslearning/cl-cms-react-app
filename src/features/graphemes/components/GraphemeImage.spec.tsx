import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'

import { GraphemeDetailPage } from './GraphemeDetailPage'

const C = seedIds.grapheme('c')
const routes = [{ path: '/graphemes/:id', element: <GraphemeDetailPage /> }]
const open = (role: Role = 'user', mock = createMockApi({ signedInAs: role })) => renderSection(routes, { url: `/graphemes/${C}`, role, mock })
const imageCard = async () => within(await screen.findByRole('region', { name: 'Image' }))
const png = new File(['png'], 'c.png', { type: 'image/png' })
const webp = new File(['webp'], 'c.webp', { type: 'image/webp' })
const user = () => userEvent.setup({ applyAccept: false })

describe('GraphemeImage (spec 007, US2)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('uploads an image and previews it', async () => {
    open()
    const card = await imageCard()
    expect(card.getByText('No image')).toBeInTheDocument()
    await user().upload(card.getByLabelText('Choose the image of "c" file'), png)
    const img = await card.findByRole('img', { name: 'image of "c"' })
    expect(img.getAttribute('src')).toMatch(/^data:image\/png;base64,/)
    expect(screen.getByText('Image saved')).toBeInTheDocument()
  })

  it('replaces the image, asking for it at the grapheme’s new version', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.graphemes.uploadImage(C, png)
    const imageUrl = jest.spyOn(mock.api.graphemes, 'imageUrl')
    open('user', mock)
    const card = await imageCard()
    expect((await card.findByRole('img')).getAttribute('src')).toMatch(/^data:image\/png/)
    const before = mock.controls.db.graphemes.find((g) => g.id === C)?.updatedAt
    expect(imageUrl).toHaveBeenLastCalledWith(C, before)
    await user().upload(card.getByLabelText('Choose the image of "c" file'), webp)
    await waitFor(() => expect(card.getByRole('img').getAttribute('src')).toMatch(/^data:image\/webp/))
    expect(imageUrl).toHaveBeenLastCalledWith(C, mock.controls.db.graphemes.find((g) => g.id === C)?.updatedAt)
  })

  it('removes the image after confirmation', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.graphemes.uploadImage(C, png)
    const get = jest.spyOn(mock.api.graphemes, 'get')
    open('user', mock)
    const card = await imageCard()
    await userEvent.click(await card.findByRole('button', { name: 'Remove image of "c"' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Remove the image of "c"?' })).getByRole('button', { name: 'Remove' }))
    expect(await card.findByText('No image')).toBeInTheDocument()
    expect(mock.controls.db.graphemes.find((g) => g.id === C)?.image).toBeNull()
    // The upload answers the grapheme and the removal needs no answer: nothing is read again (T020).
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('refuses a file of another type or over 5 MB before uploading', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const upload = jest.spyOn(mock.api.graphemes, 'uploadImage')
    open('user', mock)
    const card = await imageCard()
    await user().upload(card.getByLabelText('Choose the image of "c" file'), new File(['g'], 'c.gif', { type: 'image/gif' }))
    expect(card.getByRole('alert')).toHaveTextContent('"c.gif" is not a PNG, JPEG or WebP image.')
    await user().upload(card.getByLabelText('Choose the image of "c" file'), new File(['x'.repeat(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' }))
    expect(card.getByRole('alert')).toHaveTextContent('"big.png" is larger than 5 MB.')
    expect(upload).not.toHaveBeenCalled()
  })

  it('shows the server’s refusal (413, 415)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.graphemes, 'uploadImage').mockRejectedValue(new ApiError('Unsupported file type "image/png"', 415))
    open('user', mock)
    const card = await imageCard()
    await user().upload(card.getByLabelText('Choose the image of "c" file'), png)
    expect(await card.findByRole('alert')).toHaveTextContent('Unsupported file type "image/png"')
    expect(card.getByText('No image')).toBeInTheDocument()
  })

  it('shows the image read-only to contributors', async () => {
    const mock = createMockApi({ signedInAs: 'contributor' })
    mock.controls.signInAs('user')
    await mock.api.graphemes.uploadImage(C, png)
    mock.controls.signInAs('contributor')
    open('contributor', mock)
    const card = await imageCard()
    expect(await card.findByRole('img', { name: 'image of "c"' })).toBeInTheDocument()
    expect(card.queryByRole('button')).not.toBeInTheDocument()
  })

  it('has no axe violations with an image', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.graphemes.uploadImage(C, png)
    const { container } = open('user', mock)
    await (await imageCard()).findByRole('img')
    expect(await axe(container)).toHaveNoViolations()
  })
})
