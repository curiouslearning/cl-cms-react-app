# Data Model: Graphemes and Words

Client-side types (`src/shared/api/types.ts`), mirroring the contract's DTOs
([contracts/graphemes-words-contract.md](./contracts/graphemes-words-contract.md)). All fields are `readonly`.

```ts
interface PhonemeRef { id: string; label: string; ipa: string | null }

interface Phoneme extends PhonemeRef { languageCode: string }

interface Sound {
  id: string; graphemeId: string
  phoneme: PhonemeRef
  hasAudio: boolean
  sortOrder: number
}

interface Grapheme {
  id: string; languageCode: string; text: string; notes: string
  hasImage: boolean
  sounds: readonly Sound[]          // ordered by sortOrder
  createdAt: string; updatedAt: string
}

interface SegmentSound extends Sound { graphemeText: string }
interface WordSegment { position: number; sound: SegmentSound }

interface Word {
  id: string; languageCode: string; text: string; hasAudio: boolean
  segments: readonly WordSegment[]
  createdAt: string; updatedAt: string
}

// Inputs
interface GraphemeInput { languageCode: string; text: string; notes?: string }
interface GraphemePatch { text?: string; notes?: string }
interface SoundPatch { phonemeId?: string; sortOrder?: number }
interface PhonemeInput { languageCode: string; label: string; ipa?: string }
interface PhonemePatch { label?: string; ipa?: string | null }
interface WordInput { languageCode: string; text: string; segments: readonly string[] }   // sound ids in order
interface WordPatch { text?: string; segments?: readonly string[] }
```

## API namespaces (`src/shared/api/CmsApi.ts`)

| Member | Request |
| --- | --- |
| `graphemes.list(languageCode)` | `GET /api/graphemes?language={code}` → `Grapheme[]` |
| `graphemes.get(id)` | `GET /api/graphemes/:id` |
| `graphemes.create(input)` | `POST /api/graphemes` → 201 `Grapheme` |
| `graphemes.update(id, patch)` | `PATCH /api/graphemes/:id` → `Grapheme` |
| `graphemes.remove(id)` | `DELETE /api/graphemes/:id` → 204 |
| `graphemes.uploadImage(id, file)` | `PUT /api/graphemes/:id/image` (multipart `file`) → `Grapheme` |
| `graphemes.removeImage(id)` | `DELETE /api/graphemes/:id/image` → 204 |
| `graphemes.imageUrl(id, version?)` | synchronous: `GET /api/graphemes/:id/image` address |
| `graphemes.addSound(id, phonemeId)` | `POST /api/graphemes/:id/sounds` → 201 `Sound` |
| `graphemes.updateSound(id, soundId, patch)` | `PATCH /api/graphemes/:id/sounds/:soundId` → `Sound` |
| `graphemes.removeSound(id, soundId)` | `DELETE /api/graphemes/:id/sounds/:soundId` → 204 |
| `graphemes.uploadSoundAudio(id, soundId, file)` | `PUT …/sounds/:soundId/audio` (multipart `file`), body not read |
| `graphemes.removeSoundAudio(id, soundId)` | `DELETE …/sounds/:soundId/audio` → 204 |
| `graphemes.soundAudioUrl(id, soundId, version?)` | synchronous: `GET …/sounds/:soundId/audio` address |
| `phonemes.list(languageCode)` | `GET /api/phonemes?language={code}` → `Phoneme[]` |
| `phonemes.create(input)` | `POST /api/phonemes` → 201 `Phoneme` |
| `phonemes.update(id, patch)` | `PATCH /api/phonemes/:id` → `Phoneme` |
| `phonemes.remove(id)` | `DELETE /api/phonemes/:id` → 204 |
| `words.list(languageCode)` | `GET /api/words?language={code}` → `Word[]` |
| `words.get(id)` | `GET /api/words/:id` |
| `words.create(input)` | `POST /api/words` → 201 `Word` |
| `words.update(id, patch)` | `PATCH /api/words/:id` → `Word` |
| `words.remove(id)` | `DELETE /api/words/:id` → 204 |
| `words.uploadAudio(id, file)` | `PUT /api/words/:id/audio` (multipart `file`), body not read |
| `words.removeAudio(id)` | `DELETE /api/words/:id/audio` → 204 |
| `words.audioUrl(id, version?)` | synchronous: `GET /api/words/:id/audio` address |

`PATCH /api/phonemes/:id` has no stated answer in the contract; like the other PATCHes it is read as the updated
`Phoneme`.

## UI state

- **Current language** (`features/current-language`): `loading` | `error` (with `retry`) | `ready` with `languages`,
  `code: string | null` (`null` only when there are no languages), `language: Language | null`, `choose(code)`.
- **Segment draft** (`features/words/model/segments.ts`): `readonly SegmentOption[]`, where
  `SegmentOption = { soundId, graphemeText, phonemeLabel }`; converted to `string[]` (sound ids) for the API.

## Mock records (`src/shared/api/mock/db.ts`)

```ts
interface StoredFile { dataUrl: string; type: string }
interface GraphemeRecord { id; languageCode; text; notes; image: StoredFile | null; createdAt; updatedAt }
interface PhonemeRecord { id; languageCode; label; ipa: string | null; createdAt; updatedAt }
interface SoundRecord { id; graphemeId; phonemeId; audio: StoredFile | null; sortOrder; createdAt; updatedAt }
interface WordRecord { id; languageCode; text; audio: StoredFile | null; segments: string[]; createdAt; updatedAt }
```
