/**
 * Images and audio the CMS uploads (spec 007, contract v1): the accepted types, the 5 MB limit, and playing audio.
 * The server enforces the same rules (415, 413); checking first spares a doomed upload.
 */

export type MediaKind = 'image' | 'audio'

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024

const TYPES: Readonly<Record<MediaKind, readonly string[]>> = {
  image: ['image/png', 'image/jpeg', 'image/webp'],
  // The contract's audio types, then the labels browsers also give WAV, WebM and MP3 files (accepted, stored canonical).
  audio: [
    ...['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/webm'],
    ...['audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'video/webm', 'audio/mp3'],
  ],
}

const DESCRIPTION: Readonly<Record<MediaKind, string>> = {
  image: 'a PNG, JPEG or WebP image',
  audio: 'an MP3, WAV, OGG or WebM audio file',
}

/** The `accept` attribute of a file picker for `kind`. */
export function acceptFor(kind: MediaKind): string {
  return TYPES[kind].join(',')
}

/** Why `file` can't be uploaded as `kind`, or `null` when it can. */
export function checkFile(file: File, kind: MediaKind): string | null {
  if (!TYPES[kind].includes(file.type)) return `"${file.name}" is not ${DESCRIPTION[kind]}.`
  if (file.size > MAX_MEDIA_BYTES) return `"${file.name}" is larger than 5 MB.`
  return null
}

/** Plays `url` once; rejects when the browser can't (no source, autoplay policy, unsupported format). */
export async function playAudio(url: string): Promise<void> {
  const audio = new Audio(url)
  await audio.play()
}
