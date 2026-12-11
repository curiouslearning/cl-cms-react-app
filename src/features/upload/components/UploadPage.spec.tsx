import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderRoute } from '@/test/render'

import { UploadPage } from './UploadPage'

describe('UploadPage (spec 077, US1)', () => {
  it('shows the five upload cards', async () => {
    renderRoute(<UploadPage />, { path: '/upload', role: 'user' })
    expect(await screen.findByRole('heading', { name: 'Create engine slug' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Upload language pack (ZIP + app icon)' })).toBeInTheDocument()
  })

  it('offers to try again when the upload forms fail to load', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    jest.spyOn(api.slugs, 'engines').mockRejectedValueOnce(new Error('Slugs are unavailable'))
    renderRoute(<UploadPage />, { path: '/upload', role: 'user', api, controls })
    expect(await screen.findByRole('alert')).toHaveTextContent('Slugs are unavailable')
    await userEvent.click(screen.getByRole('button', { name: 'Try again loading the upload forms' }))
    expect(await screen.findByRole('heading', { name: 'Create engine slug' })).toBeInTheDocument()
    expect(screen.queryByText('Slugs are unavailable')).not.toBeInTheDocument()
  })
})
