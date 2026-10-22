import { ApiError } from './errors'
import { referencedCountOf } from './schemaErrors'

describe('reading refusals (spec 013, research R3)', () => {
  it('reads how many contents use an item from a 409 REFERENCED (contract §7.2)', () => {
    expect(referencedCountOf(new ApiError('Used', 409, { code: 'REFERENCED', details: { contentCount: 3 } }))).toBe(3)
  })

  it('answers null for anything else, or a REFERENCED without a usable count', () => {
    expect(referencedCountOf(new ApiError('Used', 409, { code: 'CONFLICT', details: { contentCount: 3 } }))).toBeNull()
    expect(referencedCountOf(new ApiError('Used', 409, { code: 'REFERENCED', details: { contentCount: 'x' } }))).toBeNull()
    expect(referencedCountOf(new ApiError('Used', 409, { code: 'REFERENCED' }))).toBeNull()
    expect(referencedCountOf(new Error('x'))).toBeNull()
  })
})
