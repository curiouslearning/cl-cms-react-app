# Contract: New reference kinds, as the web app uses them (Git Issue #114)

The API's contract is the API's `specs/114-reference-kinds/contracts/reference-kinds.md` (pull request #134). This file
records what the web app relies on, and pins the two new reserved definitions the mock's compiler emits.

## 1. Kinds

`ReferenceKind` is `grapheme | word | sound | syllable | sentence`, in that canonical order. Anything else in a
definition's `to`, an outdated reference's `type` or a usage reference's `type` is refused by the client's decoders as
before.

## 2. Reads the content form makes

| Kind | List (per content language) | Option label | Play (signed in) |
|---|---|---|---|
| `syllable` | `GET /api/syllables?language=<lang>` (`id`, `text`, `hasAudio`, `updatedAt`) | `text` | `GET /api/syllables/:id/audio` when `hasAudio` |
| `sentence` | `GET /api/sentences?language=<lang>` (also `gloss`, not shown) | `text` | `GET /api/sentences/:id/audio` when `hasAudio` |

The picker writes `{ type, id }`; the server resolves it on save.

## 3. Resolution in the mock

`{ type: "syllable" | "sentence", id }` in the content's language resolves to `{ type, id, text, audioUrl }`, with
`audioUrl` `<base>/api/public/syllables/<id>/audio` (or `sentences`) or `null` without a recording; missing →
`REFERENCE_NOT_FOUND`, another language → `REFERENCE_WRONG_LANGUAGE`. Usages: one per live content version referencing
it; `DELETE` while referenced → 409 `REFERENCED` `{ contentCount }`.

## 4. Reserved public definitions

Appended in the order `cms-grapheme`, `cms-word`, `cms-sound`, `cms-grapheme-sound`, `cms-syllable`, `cms-sentence`,
only the ones the schema uses. The first four are spec 013's contract §5.3, unchanged. The two new ones, serialized
exactly as the API's `src/features/apps/__tests__/fixtures/cms-public-defs.json` at `63df276` (two-space JSON, a final
newline); `compile.spec.ts` checks the mock against this block byte for byte:

```json
{
  "cms-syllable": {
    "title": "Syllable",
    "description": "A syllable picked in the CMS, resolved when the content was saved: its text and recording. Open: the CMS may add keys; readers ignore unknown keys.",
    "type": "object",
    "required": [
      "type",
      "id",
      "text",
      "audioUrl"
    ],
    "properties": {
      "type": {
        "title": "Kind",
        "enum": [
          "syllable"
        ]
      },
      "id": {
        "title": "Syllable id",
        "type": "string",
        "pattern": "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
      },
      "text": {
        "title": "Text",
        "description": "The syllable, e.g. \"ka\".",
        "type": "string",
        "minLength": 1
      },
      "audioUrl": {
        "title": "Recording URL",
        "description": "Absolute URL of the recording (a CMS public audio link), or null when there is no recording yet. The game plays nothing for null.",
        "anyOf": [
          {
            "type": "string"
          },
          {
            "type": "null"
          }
        ]
      }
    }
  },
  "cms-sentence": {
    "title": "Sentence",
    "description": "A sentence picked in the CMS, resolved when the content was saved: its text and recording. Open: the CMS may add keys; readers ignore unknown keys.",
    "type": "object",
    "required": [
      "type",
      "id",
      "text",
      "audioUrl"
    ],
    "properties": {
      "type": {
        "title": "Kind",
        "enum": [
          "sentence"
        ]
      },
      "id": {
        "title": "Sentence id",
        "type": "string",
        "pattern": "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
      },
      "text": {
        "title": "Text",
        "description": "The sentence, e.g. \"The cat sat.\".",
        "type": "string",
        "minLength": 1
      },
      "audioUrl": {
        "title": "Recording URL",
        "description": "Absolute URL of the recording (a CMS public audio link), or null when there is no recording yet. The game plays nothing for null.",
        "anyOf": [
          {
            "type": "string"
          },
          {
            "type": "null"
          }
        ]
      }
    }
  }
}
```
