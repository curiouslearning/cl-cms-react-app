/**
 * A microphone and a `MediaRecorder` for tests: jsdom has neither. `ask` answers the browser's permission question
 * (default: allowed). The recorder hands over data as a browser's does: while it records only when it was started with a
 * timeslice, the rest on `stop`; it stops by itself when its microphone goes away (`unplug`).
 */
export interface FakeMicrophone {
  /** The microphone's tracks that nobody has stopped. */
  readonly inUse: () => number
  /** The addresses made with `URL.createObjectURL` that nobody has revoked. */
  readonly addresses: () => readonly string[]
  /** What the last recorder was made and started with. */
  readonly settings: () => { readonly mimeType: string | undefined; readonly timeslice: number | undefined } | null
  /** Sound of this many bytes; a timeslice passes with it. */
  readonly hear: (bytes: number) => void
  readonly unplug: () => void
  readonly restore: () => void
}

export interface FakeMicrophoneOptions {
  readonly formats?: readonly string[]
  readonly ask?: () => Promise<void>
  /** Bytes heard just before `stop`. */
  readonly tail?: number
  /** Where the recorder fails: when it is made, or when it starts. */
  readonly fails?: 'made' | 'started'
}

export function installMicrophone({
  formats = ['audio/webm;codecs=opus'],
  ask = () => Promise.resolve(),
  tail = 4,
  fails,
}: FakeMicrophoneOptions = {}): FakeMicrophone {
  const live = new Set<object>()
  const streams = new Set<unknown>()
  const recorders: FakeRecorder[] = []
  const last = () => recorders.at(-1)

  class FakeRecorder {
    static isTypeSupported = (type: string) => formats.includes(type)
    readonly mimeType: string | undefined
    timeslice: number | undefined
    state: 'inactive' | 'recording' = 'inactive'
    ondataavailable: ((event: { data: Blob }) => void) | null = null
    onstop: (() => void) | null = null
    private waiting = 0
    constructor(stream: unknown, options?: { readonly mimeType?: string }) {
      if (!streams.has(stream)) throw new TypeError('Not a stream of this microphone')
      if (fails === 'made') throw new DOMException('raw', 'NotSupportedError')
      this.mimeType = options?.mimeType
      recorders.push(this)
    }
    start(timeslice?: number) {
      if (fails === 'started') throw new DOMException('raw', 'UnknownError')
      this.timeslice = timeslice
      this.state = 'recording'
    }
    hear(bytes: number) {
      this.waiting += bytes
      if (this.timeslice !== undefined) this.give()
    }
    stop() {
      if (this.state === 'inactive') throw new DOMException('Not recording', 'InvalidStateError')
      this.state = 'inactive'
      // As in a browser, the last data and the end come after `stop` returns.
      queueMicrotask(() => {
        this.waiting += tail
        this.give()
        this.onstop?.()
      })
    }
    private give() {
      const data = new Blob([new Uint8Array(this.waiting)])
      this.waiting = 0
      this.ondataavailable?.({ data })
    }
  }

  const getUserMedia = async () => {
    await ask()
    const track = { stop: () => void live.delete(track) }
    live.add(track)
    const stream = { getTracks: () => [track] }
    streams.add(stream)
    return stream
  }
  const addresses = new Set<string>()
  let made = 0
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
  Object.defineProperty(globalThis, 'MediaRecorder', { configurable: true, value: FakeRecorder })
  // Left in place by `restore`: what is on screen is taken down after it.
  Object.assign(URL, {
    createObjectURL: () => {
      const address = `blob:take-${String((made += 1))}`
      addresses.add(address)
      return address
    },
    revokeObjectURL: (address: string) => void addresses.delete(address),
  })

  return {
    inUse: () => live.size,
    addresses: () => [...addresses],
    settings: () => {
      const recorder = last()
      return recorder ? { mimeType: recorder.mimeType, timeslice: recorder.timeslice } : null
    },
    hear: (bytes) => last()?.hear(bytes),
    unplug: () => last()?.stop(),
    restore: () => {
      Reflect.deleteProperty(navigator, 'mediaDevices')
      Reflect.deleteProperty(globalThis, 'MediaRecorder')
    },
  }
}
