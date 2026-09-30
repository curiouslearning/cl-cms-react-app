import '@testing-library/jest-dom'
import { TextDecoder, TextEncoder } from 'node:util'
import { deserialize, serialize } from 'node:v8'

// jsdom lacks the Encoding API that react-router uses at import time.
Object.assign(globalThis, { TextEncoder, TextDecoder })

// jsdom lacks structuredClone, which browsers have natively. V8 serialization gives the same deep copy.
if (typeof globalThis.structuredClone !== 'function') {
  const structuredClone = (value: unknown): unknown => deserialize(serialize(value))
  Object.assign(globalThis, { structuredClone })
}
