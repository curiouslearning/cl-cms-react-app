import { codeProblem } from './groupCode'

describe('a group code (Git Issue 65, FR-006)', () => {
  it.each(['abc', 'pilot-north', '2025-arm-b', 'a'.repeat(32)])('accepts %s', (code) => {
    expect(codeProblem(code)).toBeNull()
  })

  it.each(['', 'ab', 'a'.repeat(33), 'Pilot', 'pilot north', '-pilot', 'pilot-', 'pilot--north', 'pilóto'])('refuses "%s", saying what a code is', (code) => {
    expect(codeProblem(code)).toBe('A code is 3 to 32 lower-case letters, digits and single hyphens, such as pilot-north.')
  })
})
