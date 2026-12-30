/**
 * A microphone and a `MediaRecorder` for tests: jsdom has neither. `ask` answers the browser's permission question
 * (default: allowed). The recorder hands over data as a browser's does: a piece when told (`hear`), one more on `stop`,
 * and stops by itself when its microphone goes away (`unplug`).
 */
export interface FakeMicrophone {
  /** The microphone's tracks that nobody has stopped. */
  readonly inUse: () => number
  readonly hear: (bytes: number) => void
  readonly unplug: () => void
  readonly restore: () => void
}

export function installMicrophone({
  formats = ['audio/webm;codecs=opus'],
  ask = () => Promise.resolve(),
  tail = 4,
}: { readonly formats?: readonly string[]; readonly ask?: () => Promise<void>; /** Bytes handed over on `stop`. */ readonly tail?: number } = {}): FakeMicrophone {
  const live = new Set<object>()
  const recorders: FakeRecorder[] = []
  const last = () => recorders.at(-1)

  class FakeRecorder {
    static isTypeSupported = (type: string) => formats.includes(type)
    state: 'inactive' | 'recording' = 'inactive'
    ondataavailable: ((event: { data: Blob }) => void) | null = null
    onstop: (() => void) | null = null
    constructor() {
      recorders.push(this)
    }
    start() {
      this.state = 'recording'
    }
    give(bytes: number) {
      this.ondataavailable?.({ data: new Blob([new Uint8Array(bytes)]) })
    }
    stop() {
      if (this.state === 'inactive') throw new DOMException('Not recording', 'InvalidStateError')
      this.state = 'inactive'
      // As in a browser, the last data and the end come after `stop` returns.
      queueMicrotask(() => {
        this.give(tail)
        this.onstop?.()
      })
    }
  }

  const getUserMedia = async () => {
    await ask()
    const track = { stop: () => void live.delete(track) }
    live.add(track)
    return { getTracks: () => [track] }
  }
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
  Object.defineProperty(globalThis, 'MediaRecorder', { configurable: true, value: FakeRecorder })
  // Left in place by `restore`: what is on screen is taken down after it.
  Object.assign(URL, { createObjectURL: () => 'blob:take', revokeObjectURL: () => undefined })

  return {
    inUse: () => live.size,
    hear: (bytes) => last()?.give(bytes),
    unplug: () => last()?.stop(),
    restore: () => {
      Reflect.deleteProperty(navigator, 'mediaDevices')
      Reflect.deleteProperty(globalThis, 'MediaRecorder')
    },
  }
}
