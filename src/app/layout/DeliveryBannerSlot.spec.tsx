import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { reloadPage } from '../pages/reload'
import { renderApp } from '../test/renderApp'

jest.mock('../pages/reload', () => ({ reloadPage: jest.fn() }))

// The banner's code "fails to download" (T042).
jest.mock('@/features/publish/components/DeliveryBanner', () => {
  throw new TypeError('Failed to fetch dynamically imported module: https://cms.example/assets/DeliveryBanner-x1.js')
})

describe('the delivery banner loads on demand (spec 004, T042)', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(() => jest.restoreAllMocks())

  it('keeps the page when its code cannot be downloaded, saying so in the banner with a reload', async () => {
    renderApp({ url: '/languages', signedInAs: 'user' })
    const banner = await screen.findByRole('region', { name: 'Delivery status' })
    expect(await within(banner).findByRole('alert')).toHaveTextContent("Delivery status couldn't be loaded")
    // The section and navigation stay usable.
    expect(await screen.findByRole('heading', { level: 1, name: 'Languages' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
    await userEvent.click(within(banner).getByRole('button', { name: 'Reload page' }))
    expect(reloadPage).toHaveBeenCalledTimes(1)
  })

  it('is not shown on the Publish page, which replaced the delivery detail (spec 021, AC8)', async () => {
    renderApp({ url: '/publish', signedInAs: 'user' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Publish' })).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Live revision' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Delivery status' })).not.toBeInTheDocument()
  })
})
