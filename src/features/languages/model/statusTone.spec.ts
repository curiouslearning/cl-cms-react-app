import { statusTone } from './statusTone'

describe('status tone', () => {
  it('gives each known status its tone', () => {
    expect([statusTone('draft'), statusTone('active'), statusTone('retired')]).toEqual(['amber', 'green', 'grey'])
  })

  it('falls back to grey for a status it does not know', () => {
    expect(statusTone('paused')).toBe('grey')
  })
})
