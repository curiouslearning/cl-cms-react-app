import type { LanguageApp, LanguageAppList } from '@/shared/api'

import { canReset, controlId, goesLiveText, withReset, packText, splitApps, stateLabel, withOrder, withState, withTitle } from './appRows'

const app = (appKey: string, over: Partial<LanguageApp> = {}): LanguageApp => ({
  appKey,
  appId: `${appKey}::sw`,
  engineSlug: appKey,
  bookSlug: null,
  state: 'on',
  title: appKey.toUpperCase(),
  defaultTitle: appKey.toUpperCase(),
  isDefaultTitle: true,
  order: null,
  packs: [],
  hasIcon: true,
  problems: [],
  visible: true,
  ...over,
})

const list = (...apps: LanguageApp[]): LanguageAppList => ({ langCode: 'sw', apps, visibleCount: apps.filter((a) => a.visible).length })

describe('language app rows (spec 024)', () => {
  it('splits the listed apps from the removed ones, keeping the order', () => {
    const { listed, removed } = splitApps([app('a'), app('b', { state: 'removed' }), app('c', { state: 'off' })])
    expect(listed.map((a) => a.appKey)).toEqual(['a', 'c'])
    expect(removed.map((a) => a.appKey)).toEqual(['b'])
  })

  it('labels the state: visible, off, not published (a problem), removed', () => {
    expect(stateLabel(app('a'))).toBe('Visible')
    expect(stateLabel(app('a', { state: 'off', visible: false }))).toBe('Off')
    expect(stateLabel(app('a', { visible: false, problems: [{ code: 'missing-book-pack', bookSlug: 'x' }] }))).toBe('Not published')
    expect(stateLabel(app('a', { state: 'removed', visible: false }))).toBe('Removed')
  })

  it('writes the pack versions engine, book, language', () => {
    const packs = [
      { kind: 'lang', id: 'l', version: 5, size: 1 },
      { kind: 'engine', id: 'e', version: 3, size: 1 },
      { kind: 'core', id: 'c', version: 2, size: null },
    ] as const
    expect(packText(app('a', { packs }))).toBe('Engine v3 · Book v2 · Language v5')
  })

  it('says which pack versions go live for an app that is on, published or not: an app that is off or removed does not go live (Git Issue 150, US2)', () => {
    const packs = [
      { kind: 'engine', id: 'e', version: 1, size: 1 },
      { kind: 'lang', id: 'l', version: 1, size: 1 },
    ] as const
    expect(goesLiveText(app('a', { packs }))).toBe('Engine v1 · Language v1')
    expect(goesLiveText(app('a', { packs, state: 'off', visible: false }))).toBeNull()
    expect(goesLiveText(app('a', { packs, state: 'removed', visible: false }))).toBeNull()
    expect(goesLiveText(app('a'))).toBeNull()
    // On but kept out by a problem: the line stays; the chip and the problems say why it isn't published.
    expect(goesLiveText(app('a', { packs, visible: false, problems: [{ code: 'missing-icon', pack: { id: 'l', kind: 'lang', version: 1 } }] }))).toBe('Engine v1 · Language v1')
  })

  it('can be reset when it is off or has an edited title; its place is not a change (Git Issue 124)', () => {
    expect(canReset(app('a'))).toBe(false)
    expect(canReset(app('a', { state: 'off' }))).toBe(true)
    expect(canReset(app('a', { isDefaultTitle: false }))).toBe(true)
    expect(canReset(app('a', { order: 1 }))).toBe(false)
  })

  it('shows a state change at once, with visibility and the count', () => {
    const next = withState(list(app('a'), app('b')), 'a', 'off')
    expect(next.apps[0]).toMatchObject({ state: 'off', visible: false })
    expect(next.visibleCount).toBe(1)
    const back = withState(next, 'a', 'on')
    expect(back.apps[0]?.visible).toBe(true)
    // An app with a problem stays not visible when turned on.
    const blocked = withState(list(app('a', { state: 'off', visible: false, problems: [{ code: 'other', unknownCode: 'x' }] })), 'a', 'on')
    expect(blocked.apps[0]?.visible).toBe(false)
  })

  it('shows a title change at once; an empty title shows the default', () => {
    const named = withTitle(list(app('a')), 'a', '  Monster ')
    expect(named.apps[0]).toMatchObject({ title: 'Monster', isDefaultTitle: false })
    expect(withTitle(named, 'a', '   ').apps[0]).toMatchObject({ title: 'A', isDefaultTitle: true })
  })

  it('shows a new order at once, the removed apps after the listed ones', () => {
    const next = withOrder(list(app('a'), app('b'), app('r', { state: 'removed', visible: false }), app('c')), ['c', 'a', 'b'])
    expect(next.apps.map((a) => a.appKey)).toEqual(['c', 'a', 'b', 'r'])
    expect(next.apps.map((a) => a.order)).toEqual([1, 2, 3, null])
  })

  it("names each control of an app, so focus can go back to it", () => {
    expect(controlId(app('word-garden:the-fox'), 'remove')).toBe('word-garden:the-fox|remove')
  })

  it('shows a reset at once: on, the default title, in the same place (T010, Git Issue 124)', () => {
    const next = withReset(list(app('a', { state: 'off', visible: false, title: 'X', isDefaultTitle: false, order: 2 })), 'a')
    expect(next.apps[0]).toMatchObject({ state: 'on', title: 'A', isDefaultTitle: true, order: 2, visible: true })
    expect(next.visibleCount).toBe(1)
  })

  it('shows a removed or re-added app with its default title at once (Git Issue 124)', () => {
    const removed = withState(list(app('a', { title: 'X', isDefaultTitle: false, order: 1 })), 'a', 'removed')
    expect(removed.apps[0]).toMatchObject({ state: 'removed', title: 'A', isDefaultTitle: true, order: null })
    const back = withState(list(app('a', { state: 'removed', visible: false })), 'a', 'on')
    expect(back.apps[0]).toMatchObject({ state: 'on', title: 'A', isDefaultTitle: true })
    const off = withState(list(app('a', { title: 'X', isDefaultTitle: false })), 'a', 'off')
    expect(off.apps[0]).toMatchObject({ title: 'X', isDefaultTitle: false })
  })
})
