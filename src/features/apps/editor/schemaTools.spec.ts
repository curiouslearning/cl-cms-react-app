import type { RJSFSchema } from '@rjsf/utils'

import type { JsonObject } from '@/shared/api'
import ftmEnglishStarter from '@/shared/api/mock/fixtures/ftm-english-starter.json'
import ftmContentSchema from '@/shared/api/mock/fixtures/ftm-content-schema.json'
import { ftmSchemaWithSources, withoutSources } from '@/test/ftmSchemaWithSources'

import { createFormValidator, documentLayout, formSchema, resolveRef, schemaDefaults, validateDocument } from './schemaTools'

const ftm: JsonObject = ftmContentSchema

describe('validateDocument (spec 008, research R15)', () => {
  it('passes the seeded FTM document against the FTM schema (x-schema-version known, strict Ajv 2020)', () => {
    expect(validateDocument(ftm, ftmEnglishStarter)).toEqual({ ok: true, issues: [] })
  })

  it('reports problems with JSON Pointer paths and Ajv’s messages, extra properties named', () => {
    const { title: _title, ...noTitle } = ftmEnglishStarter
    const broken = { ...noTitle, Extra: 1, Levels: [{ ...ftmEnglishStarter.Levels[0], LevelMeta: 3 }] }
    const check = validateDocument(ftm, broken)
    expect(check.ok).toBe(true)
    const issues = check.ok ? check.issues : []
    expect(issues).toEqual(
      expect.arrayContaining([
        { path: '', message: "must have required property 'title'" },
        { path: '', message: 'must NOT have additional property "Extra"' },
        { path: '/Levels/0/LevelMeta', message: 'must be object' },
      ]),
    )
  })

  it('says when a schema can’t be compiled in the browser', () => {
    const check = validateDocument({ 'x-schema-version': '1', type: 'object', unknownKeyword: true }, {})
    expect(check).toEqual({ ok: false, problem: expect.stringMatching(/^The app's schema can't be checked in the browser: /) })
  })

  it('compiles each schema object on its own, even when two share an $id', () => {
    const a = { $id: 'https://x.org/s.json', 'x-schema-version': '1', type: 'object', required: ['a'] }
    const b = { $id: 'https://x.org/s.json', 'x-schema-version': '2', type: 'object', required: ['b'] }
    expect(validateDocument(a, { b: 1 })).toEqual({ ok: true, issues: [{ path: '', message: "must have required property 'a'" }] })
    expect(validateDocument(b, { b: 1 })).toEqual({ ok: true, issues: [] })
  })
})

describe('x-cms-source is an annotation (spec 009, US1 scenario 9, research R6)', () => {
  const annotated: JsonObject = ftmSchemaWithSources

  it('compiles an annotated schema in the browser check and checks documents exactly as without it', () => {
    expect(validateDocument(annotated, ftmEnglishStarter)).toEqual({ ok: true, issues: [] })
    const broken = { ...ftmEnglishStarter, Levels: [{ ...ftmEnglishStarter.Levels[0], LevelMeta: 3 }] }
    const plain = withoutSources(annotated)
    expect(JSON.stringify(plain)).not.toContain('x-cms-source')
    expect(validateDocument(annotated, broken)).toEqual(validateDocument(plain, broken))
  })

  it('accepts unknown annotation values and never validates with them', () => {
    const schema = { 'x-schema-version': '1', type: 'object', properties: { a: { type: 'string', 'x-cms-source': ['nope', 7] } } }
    expect(validateDocument(schema, { a: 'anything' })).toEqual({ ok: true, issues: [] })
  })

  it('keeps the keyword in the form schema, and rjsf’s validator renders with it', () => {
    const schema = formSchema(annotated)
    expect(resolveRef({ $ref: '#/$defs/prompt' }, schema).properties).toMatchObject({
      PromptAudio: { 'x-cms-source': 'audio' },
    })
    const validator = createFormValidator()
    expect(validator.isValid(schema, ftmEnglishStarter, schema)).toBe(true)
    expect(validator.isValid(schema, {}, schema)).toBe(false)
  })
})

describe('the form validator (spec 008, research R14)', () => {
  it('renders draft 2020-12 schemas with x-schema-version', () => {
    const validator = createFormValidator()
    const schema = formSchema(ftm)
    expect(validator.isValid(schema, ftmEnglishStarter, schema)).toBe(true)
    expect(validator.isValid(schema, {}, schema)).toBe(false)
  })

  it('drops $id, so a reloaded schema with the same $id isn’t validated against the stale one', () => {
    const v1 = formSchema({ $id: 'https://x.org/s.json', 'x-schema-version': '1', type: 'object', required: ['a'] })
    const v2 = formSchema({ $id: 'https://x.org/s.json', 'x-schema-version': '2', type: 'object', required: ['b'] })
    expect(v1).not.toHaveProperty('$id')
    const validator = createFormValidator()
    expect(validator.isValid(v1, { a: 1 }, v1)).toBe(true)
    expect(validator.isValid(v2, { a: 1 }, v2)).toBe(false)
    expect(validator.isValid(v2, { b: 1 }, v2)).toBe(true)
  })
})

describe('resolveRef', () => {
  const root: RJSFSchema = { $defs: { a: { type: 'string', title: 'A' }, b: { $ref: '#/$defs/a' }, 'x/y': { type: 'integer' } } }

  it('follows local references, keeping the referring schema’s other keywords', () => {
    expect(resolveRef({ $ref: '#/$defs/b', description: 'here' }, root)).toEqual({ type: 'string', title: 'A', description: 'here' })
    expect(resolveRef({ $ref: '#/$defs/x~1y' }, root)).toEqual({ type: 'integer' })
  })

  it('leaves unknown and remote references alone', () => {
    expect(resolveRef({ $ref: '#/$defs/nope' }, root)).toEqual({ $ref: '#/$defs/nope' })
    expect(resolveRef({ $ref: 'https://x.org/s.json' }, root)).toEqual({ $ref: 'https://x.org/s.json' })
  })
})

describe('documentLayout (spec 008, research R19)', () => {
  it('edits FTM’s Levels as a collection of separately-formed levels', () => {
    const layout = documentLayout(formSchema(ftm))
    expect(layout.collections.map((c) => [c.key, c.title, c.itemTitle])).toEqual([['Levels', 'Levels', 'Level']])
    const levels = layout.collections[0]
    expect(levels?.itemSchema.required).toEqual(['LevelMeta', 'Puzzles'])
    expect(levels?.itemSchema.$defs).toBeDefined()
    expect(Object.keys(layout.rootSchema.properties ?? {})).not.toContain('Levels')
    expect(layout.rootSchema.required).not.toContain('Levels')
    expect(layout.rootSchema.required).toContain('title')
    // Arrays of strings stay in the root form.
    expect(Object.keys(layout.rootSchema.properties ?? {})).toContain('FeedbackTexts')
  })

  it('doesn’t split a root that isn’t an object schema', () => {
    const schema: RJSFSchema = { type: 'array', items: { type: 'object' } }
    expect(documentLayout(schema)).toEqual({ rootSchema: schema, collections: [] })
  })
})

describe('schemaDefaults (spec 008, research R20)', () => {
  it('starts a new FTM document from the schema’s defaults', () => {
    const validator = createFormValidator()
    const document = schemaDefaults(validator, formSchema(ftm))
    expect(document).toMatchObject({ RightToLeft: false, Levels: [expect.any(Object)] })
  })

  it('starts a new level from the level schema’s defaults', () => {
    const validator = createFormValidator()
    const levels = documentLayout(formSchema(ftm)).collections[0]
    const level = levels ? schemaDefaults(validator, levels.itemSchema) : null
    expect(level).toMatchObject({ LevelMeta: { PromptType: 'Visible', LevelType: 'LetterOnly' } })
  })
})
