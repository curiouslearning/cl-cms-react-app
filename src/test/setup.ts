import '@testing-library/jest-dom'
import { TextDecoder, TextEncoder } from 'node:util'

// jsdom lacks the Encoding API that react-router uses at import time.
Object.assign(globalThis, { TextEncoder, TextDecoder })
