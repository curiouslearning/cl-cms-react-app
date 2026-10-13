import { appEditPath, appPath } from './appRules'

describe('app addresses (spec 008)', () => {
  it('encodes ids', () => {
    expect(appPath('app-ftm')).toBe('/apps/app-ftm')
    expect(appPath('a/b')).toBe('/apps/a%2Fb')
    expect(appEditPath('a b')).toBe('/apps/a%20b/edit')
  })
})
