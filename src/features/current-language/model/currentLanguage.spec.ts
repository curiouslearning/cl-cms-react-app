import type { Language } from '@/shared/api'

import { browserLanguageStore, DEFAULT_LANGUAGE, LANGUAGE_KEY, pickLanguage } from './currentLanguage'

const lang = (code: string): Language => ({ code, displayName: code, displayNameNative: code, description: '' })
const LIST = [lang('haitian-creole'), lang('en'), lang('sw')]

describe('pickLanguage (spec 007, US1)', () => {
  it('keeps the remembered language while it exists', () => {
    expect(pickLanguage(LIST, 'sw')).toBe('sw')
  })

  it('defaults to English when nothing is remembered', () => {
    expect(DEFAULT_LANGUAGE).toBe('en')
    expect(pickLanguage(LIST, null)).toBe('en')
  })

  it('falls back to the default when the remembered language no longer exists', () => {
    expect(pickLanguage(LIST, 'zu')).toBe('en')
  })

  it('takes the first language when there is no English', () => {
    expect(pickLanguage([lang('sw'), lang('hi')], null)).toBe('sw')
  })

  it('has nothing to pick without languages', () => {
    expect(pickLanguage([], 'en')).toBeNull()
  })
})

describe('browserLanguageStore', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => jest.restoreAllMocks())

  it('remembers the choice in localStorage, per browser', () => {
    expect(browserLanguageStore.load()).toBeNull()
    browserLanguageStore.save('sw')
    expect(window.localStorage.getItem(LANGUAGE_KEY)).toBe('sw')
    expect(browserLanguageStore.load()).toBe('sw')
  })

  it('works without storage: nothing is remembered and nothing throws', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    expect(browserLanguageStore.load()).toBeNull()
    expect(() => browserLanguageStore.save('sw')).not.toThrow()
  })
})
