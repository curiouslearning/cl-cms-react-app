import type { JsonObject } from '@/shared/api'
import ftmContentSchema from '@/shared/api/mock/fixtures/ftm-content-schema.json'

/**
 * The seeded FTM content schema (2.0.0) with exactly the `x-cms-source` annotations contract v3 §5 gives schema 2.1.0:
 * `stone.StoneText` → "grapheme", `prompt.PromptText` → ["grapheme", "word"], `prompt.PromptAudio` → "audio" (next to
 * its `$ref`). Tests use it until ftm-cms releases 2.1.0 and the seed is re-synced (spec 009, research R7).
 */
const { stone, prompt, ...defs } = ftmContentSchema.$defs

export const ftmSchemaWithSources: JsonObject = {
  ...ftmContentSchema,
  'x-schema-version': '2.1.0-test',
  $defs: {
    ...defs,
    stone: {
      ...stone,
      properties: { StoneText: { ...stone.properties.StoneText, 'x-cms-source': 'grapheme' } },
    },
    prompt: {
      ...prompt,
      properties: {
        PromptText: { ...prompt.properties.PromptText, 'x-cms-source': ['grapheme', 'word'] },
        PromptAudio: { ...prompt.properties.PromptAudio, 'x-cms-source': 'audio' },
      },
    },
  },
}
