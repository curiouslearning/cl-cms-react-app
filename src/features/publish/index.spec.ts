import { DeliveryBanner, PublishPage } from './index'

describe('publish feature entry (spec 004, T004)', () => {
  it('exposes the Publish page as a lazy component, so its code stays out of the entry chunk', () => {
    // The delivery banner is in the signed-in shell (entry chunk); the page loads on first visit like every section.
    expect(Reflect.get(PublishPage, '$$typeof')).toBe(Symbol.for('react.lazy'))
  })

  it('exposes the delivery banner as a lazy component too (T027)', () => {
    expect(Reflect.get(DeliveryBanner, '$$typeof')).toBe(Symbol.for('react.lazy'))
  })
})
