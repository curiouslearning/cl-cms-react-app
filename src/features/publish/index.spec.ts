import * as entry from './index'
import { PublishPage } from './index'

describe('publish feature entry (spec 004, T004)', () => {
  it('exposes the Publish page as a lazy component, so its code stays out of the entry chunk', () => {
    expect(Reflect.get(PublishPage, '$$typeof')).toBe(Symbol.for('react.lazy'))
  })

  it('exposes only the Publish page: no old delivery banner or status provider (spec 044, US1)', () => {
    expect(Object.keys(entry)).toEqual(['PublishPage'])
  })
})
