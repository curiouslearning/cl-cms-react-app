import { parseView, writeView } from './assignmentParams'

const parse = (query: string, assignable = true) => parseView(new URLSearchParams(query), assignable)

describe("the assignments list's address (Git Issue 62)", () => {
  it('opens on the reader’s own, and on everyone’s for someone who cannot be assigned', () => {
    expect(parse('')).toEqual({ mine: true, state: null, language: null, page: 1 })
    expect(parse('assigned=everyone')).toMatchObject({ mine: false })
    expect(parse('', false)).toMatchObject({ mine: false })
  })

  it('reads what it writes, and leaves the defaults out', () => {
    const view = { mine: false, state: 'overdue', language: 'sw', page: 3 } as const
    expect(writeView(view, true).toString()).toBe('assigned=everyone&state=overdue&language=sw&page=3')
    expect(parse(writeView(view, true).toString())).toEqual(view)
    expect(writeView(parse(''), true).toString()).toBe('')
    expect(writeView(parse('', false), false).toString()).toBe('')
  })

  it.each(['state=late', 'page=0', 'page=1.5', 'page=99999999', 'language='])('reads %s as not given', (query) => {
    expect(parse(query)).toEqual(parse(''))
  })
})
