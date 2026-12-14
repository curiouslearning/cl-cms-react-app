import { PublishPage } from './index'

describe('publish feature entry (spec 004, T004)', () => {
  it('exposes the Publish page as a lazy component, so its code stays out of the entry chunk', () => {
    expect(Reflect.get(PublishPage, '$$typeof')).toBe(Symbol.for('react.lazy'))
  })
})
