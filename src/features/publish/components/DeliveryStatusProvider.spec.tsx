import { act, render, screen } from '@testing-library/react'

import { ApiProvider, NetworkError, type CmsApi, type DeliveryStatus } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { overallState, pollInterval } from '../model/deliveryModel'
import { useDelivery } from './delivery-context'
import { DeliveryStatusProvider, ERROR_RETRY_MS } from './DeliveryStatusProvider'

function Probe() {
  const { state, refresh } = useDelivery()
  return (
    <>
      <p>
        {state.status === 'ready'
          ? `ready: PUBLIC revision ${String(state.data.publish.representedRevision)}`
          : state.status === 'error'
            ? `error: ${state.message}`
            : 'loading'}
      </p>
      <button type="button" onClick={refresh}>
        Refresh
      </button>
    </>
  )
}

/** The mock API with `publish.status` replaced by `status`. */
function apiWith(status: CmsApi['publish']['status']): CmsApi {
  const { api } = createMockApi({ signedInAs: 'admin' })
  return { ...api, publish: { ...api.publish, status } }
}

async function realStatus(): Promise<DeliveryStatus> {
  return createMockApi({ signedInAs: 'admin' }).api.publish.status()
}

const renderWith = (api: CmsApi) =>
  render(
    <ApiProvider api={api}>
      <DeliveryStatusProvider>
        <Probe />
      </DeliveryStatusProvider>
    </ApiProvider>,
  )

/** Lets pending promise callbacks run under fake timers. */
const flush = () => act(async () => undefined)

describe('DeliveryStatusProvider (FR-011, US6 of spec 001)', () => {
  let status: DeliveryStatus
  beforeAll(async () => {
    status = await realStatus()
  })
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('shares the fetched status and polls again after the poll interval', async () => {
    const fetchStatus = jest.fn(() => Promise.resolve(status))
    renderWith(apiWith(fetchStatus))
    expect(screen.getByText('loading')).toBeInTheDocument()
    await flush()
    expect(screen.getByText(`ready: PUBLIC revision ${String(status.publish.representedRevision)}`)).toBeInTheDocument()
    expect(fetchStatus).toHaveBeenCalledTimes(1)
    const interval = pollInterval(overallState(status))
    await act(async () => {
      await jest.advanceTimersByTimeAsync(interval - 1)
    })
    expect(fetchStatus).toHaveBeenCalledTimes(1)
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1)
    })
    expect(fetchStatus).toHaveBeenCalledTimes(2)
  })

  it('reports a failed status check and retries after ERROR_RETRY_MS (edge case: the server goes away)', async () => {
    const fetchStatus = jest
      .fn<Promise<DeliveryStatus>, []>()
      .mockRejectedValueOnce(new NetworkError())
      .mockResolvedValue(status)
    renderWith(apiWith(fetchStatus))
    await flush()
    expect(screen.getByText("error: Can't reach the CMS server. Check your connection and try again.")).toBeInTheDocument()
    await act(async () => {
      await jest.advanceTimersByTimeAsync(ERROR_RETRY_MS - 1)
    })
    expect(fetchStatus).toHaveBeenCalledTimes(1)
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1)
    })
    expect(fetchStatus).toHaveBeenCalledTimes(2)
    expect(screen.getByText(/^ready/)).toBeInTheDocument()
  })

  it('fetches again at once on refresh', async () => {
    const fetchStatus = jest.fn(() => Promise.resolve(status))
    renderWith(apiWith(fetchStatus))
    await flush()
    act(() => screen.getByRole('button', { name: 'Refresh' }).click())
    await flush()
    expect(fetchStatus).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['an answer', (answer: { resolve: (s: DeliveryStatus) => void; reject: (e: unknown) => void }, s: DeliveryStatus) => answer.resolve(s)],
    ['a failure', (answer: { resolve: (s: DeliveryStatus) => void; reject: (e: unknown) => void }) => answer.reject(new NetworkError())],
  ])('ignores %s that arrives after it is unmounted, and stops polling', async (_, settle) => {
    let answer: { resolve: (s: DeliveryStatus) => void; reject: (e: unknown) => void } = {
      resolve: () => undefined,
      reject: () => undefined,
    }
    const fetchStatus = jest.fn(
      () =>
        new Promise<DeliveryStatus>((resolve, reject) => {
          answer = { resolve, reject }
        }),
    )
    const { unmount } = renderWith(apiWith(fetchStatus))
    unmount()
    settle(answer, status)
    await flush()
    await act(async () => {
      await jest.advanceTimersByTimeAsync(ERROR_RETRY_MS * 2)
    })
    expect(fetchStatus).toHaveBeenCalledTimes(1)
  })

  it('refuses to be used outside the provider', () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Probe />)).toThrow('useDelivery must be used inside <DeliveryStatusProvider>')
    jest.restoreAllMocks()
  })
})
