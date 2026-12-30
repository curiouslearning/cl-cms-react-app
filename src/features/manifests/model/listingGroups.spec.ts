import { ApiError } from '@/shared/api'

import { listingGroups } from './listingGroups'

const refusal = (details: unknown, code = 'MANIFEST_IN_GROUPS') => new ApiError('Refused', 409, { code, details })

describe('the groups a refused manifest delete names (Git Issue 65, FR-012)', () => {
  it('reads each group, and leaves a malformed one out', () => {
    expect(listingGroups(refusal({ groups: [{ id: 'g1', code: 'arm-a', name: 'Arm A' }, { id: 'g2' }, null] }))).toEqual([{ id: 'g1', name: 'Arm A' }])
  })

  it('names none when the details are not what the API sends', () => {
    for (const details of [undefined, null, 'x', {}, { groups: 'x' }]) expect(listingGroups(refusal(details))).toEqual([])
  })

  it('is null for any other failure', () => {
    expect(listingGroups(refusal({ groups: [] }, 'MANIFEST_CHANGED'))).toBeNull()
    expect(listingGroups(new Error('x'))).toBeNull()
  })
})
