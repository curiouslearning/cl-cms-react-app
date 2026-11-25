/**
 * jsdom plus the Node globals that jsdom lacks but browsers have: the Fetch API (react-router builds `Request`s
 * during navigation), AbortController (it must be Node's so Node's `Request` accepts its signal), the Encoding API
 * and structuredClone.
 *
 * It also loads jsdom's selector engine (nwsapi) with small fixes for speed, before jsdom is first required (see
 * `NWSAPI_FIXES` and specs/022-ci-test-speed). jsdom's getComputedStyle matches every CSS rule in the document against
 * the element it styles, and every role query (accessible names, hidden checks) and axe call it on every element they
 * look at, so nwsapi's speed sets the speed of most of our UI specs.
 */
const fs = require('node:fs')
const Module = require('node:module')
const path = require('node:path')

/**
 * Each fix replaces one line of nwsapi 2.2.x (`src/nwsapi.js`) and leaves what it matches unchanged. If an nwsapi
 * update no longer has a line, the environment throws, so the fix is looked at again rather than silently lost.
 */
const NWSAPI_FIXES = [
  {
    // A CSS identifier was `(?:-|--|<escape>|<non-ascii>|[\w-])+`: a hyphen can be matched three ways, so a match that
    // fails after a long hyphenated class backtracks exponentially in its hyphens. MUI's NativeSelect has the rule
    // `.MuiInputBase-root:has(> .css-…-MuiNativeSelect-root-MuiSelect-select-…-MuiOutlinedInput-input ~
    // .MuiInputAdornment-root)`, whose `:has()` argument goes through that expression on every match (about 0.5 ms on
    // a laptop, for every element of every getComputedStyle). Without `-|--|` the language is the same (`[\w-]`
    // already matches each hyphen) and there is one way to match it.
    find: "identifier = '(?:-|--|' + unicode",
    replace: "identifier = '(?:' + unicode",
  },
  {
    // Compiled selectors are kept in LRU caches of 1000 entries. getComputedStyle walks every rule of every
    // stylesheet in the same order for each element, and the app's MUI/Emotion stylesheet has more than 1000 rules,
    // so a cyclic scan larger than the cache missed on every lookup: every selector was parsed and compiled again for
    // every element. The caches hold compiled matchers only, never DOM results, so their size can't change a match.
    find: 'CACHE_LIMIT = 1000,',
    replace: 'CACHE_LIMIT = 50000,',
  },
]

/** Marks the nwsapi module loaded here, so a copy loaded without the fixes isn't mistaken for it. */
const FIXED = Symbol.for('cl-cms.nwsapi-fixed')

function loadFastNwsapi() {
  const jsdomDir = path.dirname(require.resolve('jsdom/package.json'))
  const file = require.resolve('nwsapi', { paths: [jsdomDir] })
  const cached = require.cache[file]
  if (cached) {
    if (cached[FIXED]) return
    throw new Error(`${file} was loaded before src/test/jsdom-environment.cjs could apply NWSAPI_FIXES`)
  }
  let source = fs.readFileSync(file, 'utf8')
  for (const { find, replace } of NWSAPI_FIXES) {
    if (!source.includes(find)) {
      throw new Error(`${file} no longer has \`${find}\`: re-check NWSAPI_FIXES in src/test/jsdom-environment.cjs`)
    }
    source = source.replace(find, replace)
  }
  const fixed = new Module(file, module)
  fixed.filename = file
  fixed.paths = Module._nodeModulePaths(path.dirname(file))
  fixed._compile(source, file)
  fixed.loaded = true
  fixed[FIXED] = true
  require.cache[file] = fixed
}

loadFastNwsapi()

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
