import type { JsonObject } from '@/shared/api'
import ftmContentSchema from '@/shared/api/mock/fixtures/ftm-content-schema.json'

/**
 * The seeded FTM content schema 2.1.0 (ftm-cms 702627c9), which carries the contract v3 §5 annotations:
 * `stone.StoneText` → "grapheme", `prompt.PromptText` → ["grapheme", "word"], `prompt.PromptAudio` → "audio" (spec 009,
 * research R7; T012 replaced the test-only copy with the released schema).
 */
export const ftmSchemaWithSources: JsonObject = ftmContentSchema

function strip(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(strip)
  if (typeof value !== 'object' || value === null) return value
  return withoutSources(Object.fromEntries(Object.entries(value)))
}

/** A copy of `schema` without any `x-cms-source`: what the same schema checks like without the annotation. */
export function withoutSources(schema: JsonObject): JsonObject {
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([key]) => key !== 'x-cms-source')
      .map(([key, value]) => [key, strip(value)]),
  )
}
