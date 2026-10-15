import { SignInPage } from './index'

describe('auth feature entry (spec 004, T027)', () => {
  it('exposes the sign-in page as a lazy component, so signed-in visits never download it', () => {
    expect(Reflect.get(SignInPage, '$$typeof')).toBe(Symbol.for('react.lazy'))
  })
})
