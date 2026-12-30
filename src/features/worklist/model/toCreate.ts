import type { WorklistToCreate } from '@/shared/api'

import { KINDS } from './worklistParams'

const count = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`

/** Which items count: " tagged “ftm” of at most 8 characters", or nothing. */
const which = ({ tag, maxTextLength }: WorklistToCreate) =>
  `${tag === null ? '' : ` tagged “${tag}”`}${maxTextLength === null ? '' : ` of at most ${count(maxTextLength, 'character', 'characters')}`}`

/** "Up to 7 words tagged “ftm”": an upper bound, as one new item can count for two lines. */
export function upToLabel(line: WorklistToCreate): string {
  const { one, many } = KINDS[line.type]
  return `Up to ${count(line.upTo, one.toLowerCase(), many.toLowerCase())}${which(line)}`
}

/** "Add a word tagged “ftm”": names the line's button. */
export function addLabel(line: WorklistToCreate): string {
  return `Add a ${KINDS[line.type].one.toLowerCase()}${which(line)}`
}
