/**
 * jsdom plus the Node globals that jsdom lacks but browsers have: the Fetch API (react-router builds `Request`s
 * during navigation), AbortController (it must be Node's so Node's `Request` accepts its signal), the Encoding API
 * and structuredClone.
 */
const { TestEnvironment } = require('jest-environment-jsdom')

const PASS_THROUGH = [
  'AbortController',
  'AbortSignal',
  'Headers',
  'ReadableStream',
  'Request',
  'Response',
  'TextDecoder',
  'TextEncoder',
  'fetch',
  'structuredClone',
]

class BrowserLikeEnvironment extends TestEnvironment {
  constructor(config, context) {
    super(config, context)
    for (const name of PASS_THROUGH) {
      this.global[name] = globalThis[name]
    }
  }
}

module.exports = BrowserLikeEnvironment
