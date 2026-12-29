import type { Group } from '@/shared/api'

import { matchingGroups, ownContentText } from './groupWords'

const group = (name: string, code: string): Group => ({
  id: code,
  code,
  name,
  description: '',
  status: 'open',
  version: 1,
  manifests: [],
  createdAt: '',
  createdBy: '',
  updatedAt: '',
  updatedBy: '',
})

describe('the words of a group (Git Issue 65)', () => {
  it.each([
    [0, 'Normal content in every language'],
    [1, 'Own content in 1 language'],
    [3, 'Own content in 3 languages'],
  ])('says what %i manifests mean', (count, text) => {
    expect(ownContentText(count)).toBe(text)
  })

  it('finds groups by a part of their name or code, whatever the case', () => {
    const groups = [group('Pilot schools', 'north-1'), group('Arm B', 'pilot-b'), group('Study', 'study-1')]
    expect(matchingGroups(groups, ' PILOT ').map((g) => g.code)).toEqual(['north-1', 'pilot-b'])
    expect(matchingGroups(groups, '')).toEqual(groups)
  })
})
