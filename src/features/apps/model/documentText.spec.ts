import { parseDocument } from './documentText'

describe('parseDocument (spec 008, US4 scenario 9)', () => {
  it('parses JSON documents of any kind', () => {
    expect(parseDocument('{"title":"x"}')).toEqual({ ok: true, value: { title: 'x' } })
    expect(parseDocument(' [1] ')).toEqual({ ok: true, value: [1] })
  })

  it('names the parser’s reason for text that isn’t JSON', () => {
    const parsed = parseDocument('{')
    expect(parsed.ok).toBe(false)
    expect(!parsed.ok && parsed.problem).toMatch(/^The document isn't valid JSON: .+/)
  })
})
