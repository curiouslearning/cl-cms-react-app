import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { useState, type ComponentProps } from 'react'

import { ApiError } from '@/shared/api'

import { ConfirmProvider } from './confirm'
import { MediaFile } from './media-file'
import { ToastProvider } from './toaster'

type Props = ComponentProps<typeof MediaFile>

function setup(overrides: Partial<Props> = {}) {
  const props: Props = {
    kind: 'audio',
    label: 'audio of c (/k/)',
    url: null,
    editable: true,
    onUpload: jest.fn<Promise<void>, [File]>().mockResolvedValue(undefined),
    onRemove: jest.fn<Promise<void>, []>().mockResolvedValue(undefined),
    ...overrides,
  }
  const view = render(
    <ToastProvider>
      <ConfirmProvider>
        <MediaFile {...props} />
      </ConfirmProvider>
    </ToastProvider>,
  )
  return { ...view, props }
}

const mp3 = new File(['id3'], 'k.mp3', { type: 'audio/mpeg' })
// The picker's `accept` would filter wrong types out; these tests check the component's own refusal.
const user = () => userEvent.setup({ applyAccept: false })

describe('MediaFile (spec 007)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('offers an upload for a missing file and uploads the picked file', async () => {
    const { props } = setup()
    expect(screen.getByText('No audio')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upload audio of c (/k/)' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument()
    await user().upload(screen.getByLabelText('Choose the audio of c (/k/) file'), mp3)
    expect(props.onUpload).toHaveBeenCalledWith(mp3, undefined)
  })

  it('opens the file picker from the Upload button', async () => {
    setup()
    const input = screen.getByLabelText<HTMLInputElement>('Choose the audio of c (/k/) file')
    const click = jest.spyOn(input, 'click')
    await userEvent.click(screen.getByRole('button', { name: 'Upload audio of c (/k/)' }))
    expect(click).toHaveBeenCalled()
    expect(input).toHaveAttribute('accept', 'audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/x-wav,audio/wave,audio/vnd.wave,video/webm,audio/mp3')
  })

  it('refuses a wrong type or a file over 5 MB without uploading, and says why', async () => {
    const { props } = setup()
    await user().upload(screen.getByLabelText('Choose the audio of c (/k/) file'), new File(['x'], 'k.flac', { type: 'audio/flac' }))
    expect(screen.getByRole('alert')).toHaveTextContent('"k.flac" is not an MP3, WAV, OGG or WebM audio file.')
    const big = new File(['x'.repeat(5 * 1024 * 1024 + 1)], 'big.mp3', { type: 'audio/mpeg' })
    await user().upload(screen.getByLabelText('Choose the audio of c (/k/) file'), big)
    expect(screen.getByRole('alert')).toHaveTextContent('"big.mp3" is larger than 5 MB.')
    expect(props.onUpload).not.toHaveBeenCalled()
  })

  it('uploads WAV a browser labels audio/x-wav (contract alias)', async () => {
    const { props } = setup()
    const wav = new File(['RIFF'], 'k.wav', { type: 'audio/x-wav' })
    expect(screen.getByLabelText('Choose the audio of c (/k/) file').getAttribute('accept')).toContain('audio/x-wav')
    await user().upload(screen.getByLabelText('Choose the audio of c (/k/) file'), wav)
    expect(props.onUpload).toHaveBeenCalledWith(wav, undefined)
  })

  it('shows the server’s refusal of an upload (413, 415)', async () => {
    setup({ onUpload: jest.fn<Promise<void>, [File]>().mockRejectedValue(new ApiError('File too large: the limit is 5 MB', 413)) })
    await user().upload(screen.getByLabelText('Choose the audio of c (/k/) file'), mp3)
    expect(await screen.findByRole('alert')).toHaveTextContent('File too large: the limit is 5 MB')
  })

  it('shows that an upload is in progress', async () => {
    let finish: () => void = () => undefined
    setup({ onUpload: () => new Promise<void>((resolve) => (finish = resolve)) })
    await user().upload(screen.getByLabelText('Choose the audio of c (/k/) file'), mp3)
    expect(screen.getByText('Uploading…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upload audio of c (/k/)' })).toHaveAttribute('aria-disabled', 'true')
    finish()
    await waitFor(() => expect(screen.queryByText('Uploading…')).not.toBeInTheDocument())
  })

  it('plays existing audio and offers to replace and remove it', async () => {
    const play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    setup({ url: 'data:audio/mpeg;base64,AA==' })
    await userEvent.click(screen.getByRole('button', { name: 'Play audio of c (/k/)' }))
    expect(play).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Replace audio of c (/k/)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove audio of c (/k/)' })).toBeInTheDocument()
  })

  it('says when audio cannot be played', async () => {
    jest.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new Error('no supported source'))
    setup({ url: '/a.mp3' })
    await userEvent.click(screen.getByRole('button', { name: 'Play audio of c (/k/)' }))
    expect(await screen.findByText('Couldn\'t play the audio of c (/k/): no supported source')).toBeInTheDocument()
  })

  it('removes the file only after confirmation', async () => {
    const { props } = setup({ url: '/a.mp3' })
    await userEvent.click(screen.getByRole('button', { name: 'Remove audio of c (/k/)' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove the audio of c (/k/)?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(props.onRemove).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Remove audio of c (/k/)' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(props.onRemove).toHaveBeenCalledTimes(1))
  })

  it('empties the note after an upload, unless it was changed meanwhile (Git Issue 39)', async () => {
    const finish: (() => void)[] = []
    const { props } = setup({ kept: true, onUpload: jest.fn(() => new Promise<void>((resolve) => finish.push(resolve))) })
    const note = screen.getByLabelText('Note about the audio of c (/k/) (optional)')
    const picker = screen.getByLabelText('Choose the audio of c (/k/) file')
    await userEvent.type(note, 'one')
    await user().upload(picker, mp3)
    await userEvent.type(note, ' two')
    finish[0]?.()
    await waitFor(() => expect(screen.queryByText('Uploading…')).not.toBeInTheDocument())
    expect(note).toHaveValue('one two')
    await user().upload(picker, mp3)
    finish[1]?.()
    await waitFor(() => expect(note).toHaveValue(''))
    expect(props.onUpload).toHaveBeenLastCalledWith(mp3, 'one two')
  })

  it('says a kept recording stays when it is removed (Git Issue 39); an image has no such line', async () => {
    const { unmount } = setup({ url: '/a.mp3', kept: true })
    await userEvent.click(screen.getByRole('button', { name: 'Remove audio of c (/k/)' }))
    expect(within(await screen.findByRole('alertdialog')).getByText(/The recording is kept/)).toBeInTheDocument()
    unmount()
    setup({ kind: 'image', label: 'image of "c"', url: 'data:image/png;base64,AA==' })
    await userEvent.click(screen.getByRole('button', { name: 'Remove image of "c"' }))
    expect(within(await screen.findByRole('alertdialog')).queryByText(/is kept/)).not.toBeInTheDocument()
  })

  it('moves focus to the Upload button after a removal (T024)', async () => {
    function Removable() {
      const [url, setUrl] = useState<string | null>('/a.mp3')
      return (
        <MediaFile
          kind="audio"
          label="audio of c (/k/)"
          url={url}
          editable
          onUpload={() => Promise.resolve()}
          onRemove={() => {
            setUrl(null)
            return Promise.resolve()
          }}
        />
      )
    }
    render(
      <ToastProvider>
        <ConfirmProvider>
          <Removable />
        </ConfirmProvider>
      </ToastProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Remove audio of c (/k/)' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Upload audio of c (/k/)' })).toHaveFocus())
  })

  it('previews an image with its label as the text alternative', () => {
    setup({ kind: 'image', label: 'image of "c"', url: 'data:image/png;base64,AA==' })
    expect(screen.getByRole('img', { name: 'image of "c"' })).toHaveAttribute('src', 'data:image/png;base64,AA==')
    expect(screen.getByLabelText('Choose the image of "c" file')).toHaveAttribute('accept', 'image/png,image/jpeg,image/webp')
  })

  it('is view-only when not editable', () => {
    setup({ url: '/a.mp3', editable: false })
    expect(screen.getByRole('button', { name: 'Play audio of c (/k/)' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Replace|Remove|Upload/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Choose the/)).not.toBeInTheDocument()
  })

  it('has no axe violations', async () => {
    const { container } = setup({ kind: 'image', label: 'image of "c"', url: 'data:image/png;base64,AA==' })
    expect(await axe(container)).toHaveNoViolations()
  })
})
