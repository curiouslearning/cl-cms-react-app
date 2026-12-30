/** Recording in the browser (Git Issue 41): what to record in, the file it becomes, and why it could not be done. */

/** The formats the API accepts that browsers can record, the best described first. */
const FORMATS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/ogg'] as const

/** The format to record in, or `null` when the browser records none the CMS accepts (Safari before 18.4: only MP4). */
export function recordingFormat(isSupported: (type: string) => boolean): string | null {
  return FORMATS.find(isSupported) ?? null
}

/** What was recorded as a file like a chosen one: its type is the bare one (`audio/webm`), as every upload's. */
export function takeFile(parts: readonly Blob[], format: string): File {
  const type = format.split(';')[0] ?? format
  return new File([...parts], `recording.${type.replace('audio/', '')}`, { type })
}

/** The browser's refusal of the microphone, in words. */
export function whyNoMicrophone(error: unknown): string {
  switch (error instanceof Error ? error.name : '') {
    case 'NotAllowedError':
    case 'SecurityError':
      return "The browser is not allowed to use the microphone. Allow it for this site in the browser's settings and try again, or choose a file."
    case 'NotFoundError':
      return 'No microphone was found. Connect one and try again, or choose a file.'
    case 'NotReadableError':
    case 'AbortError':
      return 'The microphone does not answer: it may be in use by another program. Close that and try again, or choose a file.'
    default:
      return 'The microphone could not be used. Try again, or choose a file.'
  }
}
