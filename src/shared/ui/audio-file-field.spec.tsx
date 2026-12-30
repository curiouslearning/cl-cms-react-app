import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { AudioFileField } from './audio-file-field'

const user = () => userEvent.setup({ applyAccept: false })
const mp3 = new File(['id3'], 'kitabu.mp3', { type: 'audio/mpeg' })
const flac = new File(['x'], 'a.flac', { type: 'audio/flac' })
const HINT = 'MP3, WAV, OGG or WebM, up to 5 MB.'

describe('AudioFileField', () => {
  it('gives the chosen file, and none for a refused one, which it explains', async () => {
    const onChange = jest.fn()
    render(<AudioFileField label="Audio file" onChange={onChange} />)
    const field = screen.getByLabelText<HTMLInputElement>('Audio file')
    expect(field).toHaveAccessibleDescription(HINT)
    await user().upload(field, mp3)
    expect(onChange).toHaveBeenLastCalledWith(mp3)
    await user().upload(field, flac)
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(field).toHaveAccessibleDescription('"a.flac" is not an MP3, WAV, OGG or WebM audio file.')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    // Dropped, so the same file can be picked again.
    expect(field.value).toBe('')
    await user().upload(field, mp3)
    expect(field).not.toHaveAttribute('aria-invalid')
  })

  it("shows the form's own problem at the field, in place of a refused file's", async () => {
    const { rerender } = render(<AudioFileField label="Audio file" onChange={jest.fn()} />)
    const field = screen.getByLabelText('Audio file')
    await user().upload(field, flac)
    rerender(<AudioFileField label="Audio file" problem="Choose an audio file." onChange={jest.fn()} />)
    expect(field).toHaveAccessibleDescription('Choose an audio file.')
    expect(field).toHaveAttribute('aria-invalid', 'true')
  })

  it('names the file the form holds, and can be disabled', () => {
    render(<AudioFileField label="Audio file (optional)" file={mp3} disabled onChange={jest.fn()} />)
    expect(screen.getByLabelText('Audio file (optional)')).toHaveAccessibleDescription('kitabu.mp3')
    expect(screen.getByLabelText('Audio file (optional)')).toBeDisabled()
  })
})
