import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderApp } from '@/app/test/renderApp'
import { defaultSeed } from '@/shared/api/mock/seed'

const NOW = () => new Date('2026-09-30T09:00:00.000Z')
const region = (name: string) => screen.findByRole('region', { name }).then((el) => within(el))

describe('PublishPage (US6)', () => {
  afterEach(() => jest.useRealTimers())

  it('shows the last publish with its age, backends, CDN and the delivery detail', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', now: NOW })
    const status = await region('Publish status')
    expect(status.getByText(/Last publish to PUBLIC bucket:/)).toHaveTextContent('3 days ago')
    const cms = within(status.getByRole('region', { name: 'CMS reconciliation' }))
    expect(cms.getByText('Current')).toBeInTheDocument()
    const pub = within(status.getByRole('region', { name: 'PUBLIC publishing' }))
    expect(pub.getByText('Pending')).toBeInTheDocument()
    expect(pub.getByText('12 / 10')).toBeInTheDocument()

    const publishing = await region('Static content publishing')
    expect(publishing.getByRole('cell', { name: 'Cloudflare R2' })).toBeInTheDocument()
    expect(publishing.getByText('✓ configured')).toBeInTheDocument()
    expect(publishing.getByText('https://crparentcontent.curiouslearning.net/')).toBeInTheDocument()
  })

  it('lists what changed since the last publish', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', now: NOW })
    const status = await region('Publish status')
    await userEvent.click(status.getByRole('button', { name: 'What changed since last publish?' }))
    const uploads = within(await status.findByRole('region', { name: 'Uploaded content' }))
    expect(uploads.getByRole('heading', { name: 'Uploaded content (4)' })).toBeInTheDocument()
    expect(uploads.getByText('engine feed-the-monster v2')).toBeInTheDocument()
    expect(status.getByRole('region', { name: 'Manifest changes' })).toHaveTextContent('English')
    expect(status.getByRole('region', { name: 'New languages' })).toHaveTextContent('Zulu')
  })

  it('says when nothing changed', async () => {
    const seed = defaultSeed()
    seed.delivery.lastPublishAt = '2026-09-30T08:00:00.000Z'
    renderApp({ url: '/publish', signedInAs: 'user', now: NOW, seed })
    const status = await region('Publish status')
    await userEvent.click(status.getByRole('button', { name: 'What changed since last publish?' }))
    expect(await status.findByText('No changes since the last publish.')).toBeInTheDocument()
  })

  it('publishes to PUBLIC, disabling the button until the status reports it finished', async () => {
    jest.useFakeTimers()
    let t = NOW().getTime()
    const { controls } = renderApp({ url: '/publish', signedInAs: 'admin', now: () => new Date(t), publishMs: 3000 })
    const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) })
    const publishing = await region('Static content publishing')
    await user.click(publishing.getByRole('button', { name: 'Publish to PUBLIC bucket' }))
    expect(await publishing.findByRole('button', { name: 'Publishing…' })).toBeDisabled()
    expect(screen.getByText('Publish started — running in background')).toBeInTheDocument()

    t += 3000
    await act(async () => {
      jest.advanceTimersByTime(2000)
    })
    expect(await publishing.findByRole('button', { name: 'Publish to PUBLIC bucket' })).toBeEnabled()
    expect(controls.db.delivery.publicRevision).toBe(12)
    expect(within(await publishing.findByRole('region', { name: 'Last job result' })).getByText('✓ OK')).toBeInTheDocument()
  })

  it('starts a fresh full reconciliation', async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    const publishing = await region('Static content publishing')
    await userEvent.click(publishing.getByRole('button', { name: 'Start fresh full reconciliation' }))
    expect(await screen.findByText('Fresh full reconciliation requested')).toBeInTheDocument()
    expect(controls.db.delivery.rebuildStartedAt).not.toBeNull()
    expect(await publishing.findByRole('button', { name: 'Reconciling…' })).toBeDisabled()
  })

  it('lets contributors see the status but not act on it', async () => {
    renderApp({ url: '/publish', signedInAs: 'contributor' })
    const publishing = await region('Static content publishing')
    expect(publishing.queryByRole('button', { name: 'Publish to PUBLIC bucket' })).not.toBeInTheDocument()
    expect(publishing.queryByRole('button', { name: 'Start fresh full reconciliation' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Publish status' })).toBeInTheDocument()
  })

  it('opens from the banner link', async () => {
    const { router } = renderApp({ url: '/inventory', signedInAs: 'user' })
    const banner = within(await screen.findByRole('region', { name: 'Delivery status' }))
    await userEvent.click(banner.getByRole('link', { name: 'Publish detail' }))
    expect(router.state.location.pathname).toBe('/publish')
    expect(await screen.findByRole('region', { name: 'Publish status' })).toBeInTheDocument()
  })
})
