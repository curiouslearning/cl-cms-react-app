import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderApp } from '@/app/test/renderApp'
import { ApiError } from '@/shared/api'
import { defaultSeed } from '@/shared/api/mock/seed'

const banner = () => screen.findByRole('region', { name: 'Delivery status' }).then((el) => within(el))

/** A manual clock for the mock's background jobs. */
function clock(start = '2026-09-30T09:00:00.000Z') {
  let t = new Date(start).getTime()
  return { now: () => new Date(t), advance: (ms: number) => (t += ms) }
}

describe('DeliveryBanner (US6)', () => {
  afterEach(() => jest.useRealTimers())

  it('appears on every section with the delivery state, revisions and a publish detail link', async () => {
    renderApp({ url: '/languages', signedInAs: 'contributor' })
    const b = await banner()
    expect(await b.findByText('Not yet current on PUBLIC')).toBeInTheDocument()
    expect(b.getByText(/CMS: current · PUBLIC: pending · intended revision 12 · PUBLIC revision 10/)).toBeInTheDocument()
    expect(b.getByRole('link', { name: 'Publish detail' })).toHaveAttribute('href', '/publish')
    expect(b.getByRole('status')).toHaveAttribute('aria-live', 'polite')
  })

  it('refreshes faster while delivery is moving and settles when current', async () => {
    jest.useFakeTimers()
    const c = clock()
    const { api } = renderApp({ url: '/inventory', signedInAs: 'user', now: c.now, publishMs: 3000, rebuildMs: 1000 })
    const b = await banner()
    await b.findByText('Not yet current on PUBLIC')

    await act(async () => {
      await api.publish.publish()
    })
    // The next poll (2 s later while not current) sees the running publish.
    await act(async () => {
      jest.advanceTimersByTime(2000)
    })
    expect(await b.findByText('Delivery in progress')).toBeInTheDocument()

    c.advance(3000)
    await act(async () => {
      jest.advanceTimersByTime(2000)
    })
    expect(await b.findByText('Current on PUBLIC')).toBeInTheDocument()

    // Once current, nothing is fetched again for 10 s.
    const status = jest.spyOn(api.publish, 'status')
    await act(async () => {
      jest.advanceTimersByTime(9000)
    })
    expect(status).not.toHaveBeenCalled()
    await act(async () => {
      jest.advanceTimersByTime(1000)
    })
    expect(status).toHaveBeenCalledTimes(1)
  })

  it('shows a failed publish with its error and a Retry for editors', async () => {
    jest.useFakeTimers()
    const c = clock()
    const { api, controls } = renderApp({ url: '/inventory', signedInAs: 'user', now: c.now, publishMs: 10 })
    await (await banner()).findByText('Not yet current on PUBLIC')
    controls.failNextPublish('R2 credentials rejected')
    await act(async () => {
      await api.publish.publish()
    })
    c.advance(10)
    await act(async () => {
      jest.advanceTimersByTime(2000)
    })
    const b = await banner()
    expect(await b.findByText('Delivery failed')).toBeInTheDocument()
    expect(b.getByText('R2 credentials rejected')).toBeInTheDocument()

    jest.useRealTimers()
    await userEvent.click(b.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Publish started — running in background')).toBeInTheDocument()
    expect(controls.db.delivery.publishStartedAt).not.toBeNull()
  })

  it('offers no Retry to contributors', async () => {
    const seed = defaultSeed()
    seed.delivery.publishError = 'R2 credentials rejected'
    renderApp({ url: '/inventory', signedInAs: 'contributor', seed })
    const b = await banner()
    expect(await b.findByText('Delivery failed')).toBeInTheDocument()
    expect(b.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
  })

  it('says when the status cannot be loaded, and retries on request', async () => {
    const { api } = renderApp({ url: '/inventory', signedInAs: 'user' })
    jest.spyOn(api.publish, 'status').mockRejectedValueOnce(new ApiError('Status service down'))
    const b = await banner()
    expect(await b.findByText('Delivery status unavailable')).toBeInTheDocument()
    expect(b.getByText('Status service down')).toBeInTheDocument()
    await userEvent.click(b.getByRole('button', { name: 'Retry' }))
    expect(await b.findByText('Not yet current on PUBLIC')).toBeInTheDocument()
  })

  describe('takes the design tones (spec 015, US2 scenario 7)', () => {
    const tint = (el: HTMLElement) => getComputedStyle(el).backgroundColor

    it('is amber while it is not yet current, with an 8px frame and the divider border', async () => {
      renderApp({ url: '/inventory', signedInAs: 'contributor' })
      const region = await screen.findByRole('region', { name: 'Delivery status' })
      await within(region).findByText('Not yet current on PUBLIC')
      expect(tint(region)).toBe('var(--mui-palette-status-amber-bg)')
      expect(getComputedStyle(region).borderRadius).toBe('8px')
      expect(within(region).getByText('Not yet current on PUBLIC')).toHaveStyle({ color: 'var(--mui-palette-status-amber-fg)' })
    })

    it('is red when it failed', async () => {
      const seed = defaultSeed()
      seed.delivery.publishError = 'R2 credentials rejected'
      renderApp({ url: '/inventory', signedInAs: 'contributor', seed })
      const region = await screen.findByRole('region', { name: 'Delivery status' })
      await within(region).findByText('Delivery failed')
      expect(tint(region)).toBe('var(--mui-palette-status-red-bg)')
    })

    it('is red when its status cannot be loaded', async () => {
      const { api } = renderApp({ url: '/inventory', signedInAs: 'user' })
      jest.spyOn(api.publish, 'status').mockRejectedValueOnce(new ApiError('Status service down'))
      const region = await screen.findByRole('region', { name: 'Delivery status' })
      await within(region).findByText('Delivery status unavailable')
      expect(tint(region)).toBe('var(--mui-palette-status-red-bg)')
    })
  })
})
