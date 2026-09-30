import { counterReducer, createCounter } from './counter'

describe('counter model', () => {
  it('clamps the initial value into range', () => {
    expect(createCounter({ initial: 20, max: 5 }).value).toBe(5)
  })

  it('rejects a min greater than max', () => {
    expect(() => createCounter({ min: 5, max: 1 })).toThrow(RangeError)
  })

  it('resets to the minimum', () => {
    const state = counterReducer(createCounter({ initial: 3, min: 1, max: 5 }), { type: 'reset' })
    expect(state.value).toBe(1)
  })
})
