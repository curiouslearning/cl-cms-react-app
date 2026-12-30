import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { MAX_MEDIA_BYTES } from '@/shared/lib/media'
import { installMicrophone, type FakeMicrophone } from '@/test/microphone'

import { RecordField } from './RecordField'
import { useRecorder } from './useRecorder'

const onTake = jest.fn()
function Field({ disabled = false }: { readonly disabled?: boolean }) {
  const recorder = useRecorder(onTake)
  return (
    <>
      <RecordField recorder={recorder} disabled={disabled} />
      <p>{recorder.take ? `${recorder.take.file.name} ${String(recorder.take.file.size)}` : 'nothing'}</p>
    </>
  )
}
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const kept = () => screen.getByText(/^(nothing|recording\.)/).textContent
const player = () => screen.queryByLabelText('Your recording')

describe('RecordField (Git Issue 41, slice 2)', () => {
  let mic: FakeMicrophone
  const plugIn = (options?: Parameters<typeof installMicrophone>[0]) => (mic = installMicrophone(options))
  beforeEach(() => onTake.mockClear())
  afterEach(() => mic.restore())

  it('records, stops, offers the recording to listen to, and lets the microphone go', async () => {
    plugIn()
    const { container, unmount } = render(<Field />)
    expect(screen.getByRole('group', { name: 'Or record it with the microphone' })).toBeInTheDocument()
    const status = screen.getByRole('status')
    expect(status).toBeEmptyDOMElement()
    await press('Record')
    // The same button, so the keyboard stays where it was.
    expect(await screen.findByRole('button', { name: 'Stop' })).toHaveFocus()
    expect(status).toHaveTextContent('Recording…')
    expect(mic.inUse()).toBe(1)
    // The format it is saved as, and data while it records, which the 5 MB stop needs.
    expect(mic.settings()).toEqual({ mimeType: 'audio/webm;codecs=opus', timeslice: 1000 })
    act(() => mic.hear(10))
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('button', { name: 'Record again' })).toHaveFocus()
    expect(status).toHaveTextContent('Recorded. Listen to it, then upload it.')
    expect(player()).toHaveAttribute('src', 'blob:take-1')
    expect(player()).toHaveAttribute('controls')
    expect(kept()).toBe('recording.webm 14')
    expect(onTake).toHaveBeenCalledTimes(1)
    expect(mic.inUse()).toBe(0)
    expect(await axe(container)).toHaveNoViolations()
    expect(mic.addresses()).toEqual(['blob:take-1'])
    unmount()
    expect(mic.addresses()).toEqual([])
  })

  it('shows how long it has recorded, outside what is announced', async () => {
    jest.useFakeTimers()
    try {
      const typing = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      plugIn()
      render(<Field />)
      await typing.click(screen.getByRole('button', { name: 'Record' }))
      await screen.findByRole('button', { name: 'Stop' })
      act(() => jest.advanceTimersByTime(65_000))
      expect(screen.getByRole('status')).not.toContainElement(screen.getByText(/^1:0[56]$/))
    } finally {
      jest.useRealTimers()
    }
  })

  it('replaces the recording only once the next one is stopped', async () => {
    plugIn()
    render(<Field />)
    await press('Record')
    await press('Stop')
    await press('Record again')
    expect(kept()).toBe('recording.webm 4')
    expect(player()).not.toBeInTheDocument()
    act(() => mic.hear(100))
    await press('Stop')
    await waitFor(() => expect(kept()).toBe('recording.webm 104'))
    // The replaced recording's address is given back.
    expect(mic.addresses()).toEqual(['blob:take-2'])
  })

  it('stops by itself near 5 MB and says so', async () => {
    plugIn()
    render(<Field />)
    await press('Record')
    act(() => mic.hear(MAX_MEDIA_BYTES - 256 * 1024))
    expect(await screen.findByText('Stopped at the 5 MB limit. Listen to it, then upload it.')).toBeInTheDocument()
    expect(kept()).toMatch(/^recording\.webm/)
    expect(mic.inUse()).toBe(0)
  })

  it('keeps what was recorded when the microphone goes away', async () => {
    plugIn()
    render(<Field />)
    await press('Record')
    act(() => mic.hear(20))
    act(() => mic.unplug())
    await waitFor(() => expect(kept()).toBe('recording.webm 24'))
  })

  it('says when nothing was recorded', async () => {
    plugIn({ tail: 0 })
    render(<Field />)
    await press('Record')
    await press('Stop')
    expect(await screen.findByRole('alert')).toHaveTextContent('Nothing was recorded. Try again, or choose a file.')
    expect(kept()).toBe('nothing')
    expect(onTake).not.toHaveBeenCalled()
  })

  it('says why the microphone was refused, and can be tried again', async () => {
    let allowed = false
    plugIn({ ask: () => (allowed ? Promise.resolve() : Promise.reject(new DOMException('', 'NotAllowedError'))) })
    render(<Field />)
    await press('Record')
    expect(await screen.findByRole('alert')).toHaveTextContent('The browser is not allowed to use the microphone.')
    expect(screen.getByRole('button', { name: 'Record' })).toHaveFocus()
    allowed = true
    await press('Record')
    expect(await screen.findByRole('button', { name: 'Stop' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each(['made', 'started'] as const)('lets the microphone go when the recorder cannot be %s', async (fails) => {
    plugIn({ fails })
    render(<Field />)
    await press('Record')
    expect(await screen.findByRole('alert')).toHaveTextContent('The microphone could not be used. Try again, or choose a file.')
    expect(mic.inUse()).toBe(0)
    expect(screen.getByRole('button', { name: 'Record' })).not.toHaveAttribute('aria-disabled')
  })

  it('says only what went wrong when recording again fails, and keeps the earlier recording', async () => {
    let allowed = true
    plugIn({ ask: () => (allowed ? Promise.resolve() : Promise.reject(new DOMException('', 'NotAllowedError'))) })
    render(<Field />)
    await press('Record')
    await press('Stop')
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Recorded.'))
    allowed = false
    await press('Record again')
    expect(await screen.findByRole('alert')).toHaveTextContent('The browser is not allowed to use the microphone.')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(player()).toBeInTheDocument()
    expect(kept()).toBe('recording.webm 4')
  })

  it('lets the microphone go when it is left while recording', async () => {
    plugIn()
    const { unmount } = render(<Field />)
    await press('Record')
    await screen.findByRole('button', { name: 'Stop' })
    unmount()
    expect(mic.inUse()).toBe(0)
    expect(onTake).not.toHaveBeenCalled()
  })

  it('lets go of a microphone that is given after it was left', async () => {
    let allow: () => void = () => undefined
    plugIn({ ask: () => new Promise((resolve) => (allow = resolve)) })
    const { unmount } = render(<Field />)
    await press('Record')
    expect(screen.getByRole('status')).toHaveTextContent('Waiting for the microphone. Allow it if the browser asks.')
    expect(screen.getByRole('button', { name: 'Record' })).toHaveAttribute('aria-disabled', 'true')
    unmount()
    await act(async () => {
      allow()
      await Promise.resolve()
    })
    await waitFor(() => expect(mic.inUse()).toBe(0))
  })

  it('does not record while disabled', async () => {
    plugIn()
    render(<Field disabled />)
    await press('Record')
    expect(mic.inUse()).toBe(0)
    expect(screen.getByRole('button', { name: 'Record' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('says why there is no recording: a browser without it, or with no format the CMS accepts', () => {
    plugIn({ formats: ['audio/mp4'] })
    const { unmount } = render(<Field />)
    expect(screen.getByText('This browser records only in a format the CMS does not accept. Choose a file, or record in Chrome, Edge or Firefox.')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    unmount()
    mic.restore()
    render(<Field />)
    expect(screen.getByText('This browser cannot record here. Choose a file.')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
