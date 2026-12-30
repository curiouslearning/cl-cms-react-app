import type { WorklistToCreate } from '@/shared/api'

import { addLabel, upToLabel } from './toCreate'

const line = (over: Partial<WorklistToCreate>): WorklistToCreate => ({ type: 'word', upTo: 7, tag: null, maxTextLength: null, neededBy: [], ...over })

describe('what is still to be created, in words (Git Issue 41)', () => {
  it.each([
    [{}, 'Up to 7 words', 'Add a word'],
    [{ tag: 'ftm' }, 'Up to 7 words tagged “ftm”', 'Add a word tagged “ftm”'],
    [{ type: 'sentence', maxTextLength: 40 }, 'Up to 7 sentences of at most 40 characters', 'Add a sentence of at most 40 characters'],
    [{ tag: 'ftm', maxTextLength: 8 }, 'Up to 7 words tagged “ftm” of at most 8 characters', 'Add a word tagged “ftm” of at most 8 characters'],
    [{ type: 'grapheme', upTo: 1, maxTextLength: 1 }, 'Up to 1 letter of at most 1 character', 'Add a letter of at most 1 character'],
  ] as const)('%j', (over, upTo, add) => {
    expect(upToLabel(line(over))).toBe(upTo)
    expect(addLabel(line(over))).toBe(add)
  })
})
