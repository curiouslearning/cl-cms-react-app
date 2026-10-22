import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'

import { ApiProvider, type CheckResult, type Definition } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS } from '@/shared/api/mock/seed'

import { CHECK_DELAY_MS, checkAllowsSave, useSchemaCheck } from './useSchemaCheck'

const FTM = APP_SEED_IDS.ftm
const def = (schemaVersion: string): Definition => ({ format: 'cms-definition/1', schemaVersion, root: { type: 'object', fields: [] }, definitions: {} })
const okResult = (version: string): CheckResult => ({
  ok: true,
  errors: [],
  warnings: [],
  compiled: { 'x-schema-version': version },
  publicSchema: {},
  versionSuggestion: { latest: '2.1.0', bump: 'major', suggested: '3.0.0', breakingChanges: [], additiveChanges: [] },
})

function setup(check?: (appId: string, definition: Definition) => Promise<CheckResult>) {
  const mock = createMockApi({ signedInAs: 'admin' })
  const spy = check ? jest.spyOn(mock.api.schemas, 'check').mockImplementation(check) : jest.spyOn(mock.api.schemas, 'check')
  const wrapper = ({ children }: { readonly children: ReactNode }) => <ApiProvider api={mock.api}>{children}</ApiProvider>
  return { mock, spy, wrapper }
}

/** Lets the debounce run out and the answer settle. */
async function pause(ms = CHECK_DELAY_MS) {
  await act(async () => {
    jest.advanceTimersByTime(ms)
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe('useSchemaCheck (spec 013, US1 scenarios 7, 10; research R4)', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('checks only after a pause, once for a burst of edits, and only the latest definition', async () => {
    const { spy, wrapper } = setup((_, d) => Promise.resolve(okResult(d.schemaVersion)))
    const first = def('1.0.0')
    const { result, rerender } = renderHook(({ d }) => useSchemaCheck(FTM, d), { wrapper, initialProps: { d: first } })
    expect(result.current.state).toEqual({ status: 'checking' })
    await pause(CHECK_DELAY_MS - 1)
    expect(spy).not.toHaveBeenCalled()
    const second = def('1.0.1')
    rerender({ d: second })
    await pause(CHECK_DELAY_MS - 1)
    expect(spy).not.toHaveBeenCalled()
    await pause(1)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(FTM, second)
    expect(result.current.state).toEqual({ status: 'ready', result: okResult('1.0.1') })
    expect(checkAllowsSave(result.current.state)).toBe(true)
  })

  it('ignores an answer that arrives after a newer edit, showing "checking" until the newer one answers', async () => {
    const answers: ((r: CheckResult) => void)[] = []
    const { wrapper } = setup(() => new Promise((resolve) => answers.push(resolve)))
    const first = def('1.0.0')
    const { result, rerender } = renderHook(({ d }) => useSchemaCheck(FTM, d), { wrapper, initialProps: { d: first } })
    await pause()
    const second = def('1.0.1')
    rerender({ d: second })
    await act(async () => {
      answers[0]?.(okResult('1.0.0'))
      await Promise.resolve()
    })
    expect(result.current.state).toEqual({ status: 'checking' })
    expect(checkAllowsSave(result.current.state)).toBe(false)
    await pause()
    await act(async () => {
      answers[1]?.(okResult('1.0.1'))
      await Promise.resolve()
    })
    expect(result.current.state).toEqual({ status: 'ready', result: okResult('1.0.1') })
  })

  it('reports a failure and checks again on retry', async () => {
    const { mock, wrapper } = setup()
    mock.controls.failNext('Server error')
    const d = def('3.0.0')
    const { result } = renderHook(() => useSchemaCheck(FTM, d), { wrapper })
    await pause()
    expect(result.current.state).toEqual({ status: 'failed', message: 'Server error' })
    expect(checkAllowsSave(result.current.state)).toBe(false)
    act(() => result.current.retry())
    expect(result.current.state).toEqual({ status: 'checking' })
    await pause()
    expect(result.current.state).toMatchObject({ status: 'ready', result: { ok: true } })
  })

  it('names the place of a malformed definition (400 VALIDATION_ERROR, edge case)', async () => {
    const { wrapper } = setup()
    // A malformed definition, as a broken client could send it.
    const bad = { ...def('1.0.0'), root: { type: 'object', fields: [{ key: 'a' }] } } as unknown as Definition
    const { result } = renderHook(() => useSchemaCheck(FTM, bad), { wrapper })
    await pause()
    expect(result.current.state).toMatchObject({ status: 'failed', message: expect.stringMatching(/^Request validation failed: definition\.root\.fields\.0\.(required|node): /) })
  })

  it('does not check without an app (a new app, G1)', async () => {
    const { spy, wrapper } = setup()
    const d = def('1.0.0')
    const { result } = renderHook(() => useSchemaCheck(null, d), { wrapper })
    await pause()
    expect(spy).not.toHaveBeenCalled()
    expect(result.current.state).toEqual({ status: 'off' })
  })
})
