import { ApiError, GAME_MANIFEST_STATES } from '@/shared/api'

import { moveBackConfirm, promoteConfirm, publishNote, QA_LOCKED, stateLabel, stateRefusal } from './manifestStates'

describe('manifest states in words (Git Issue 122)', () => {
  it('names every state with its tone', () => {
    expect(GAME_MANIFEST_STATES.map((s) => [stateLabel(s).label, stateLabel(s).tone])).toEqual([
      ['Development', 'grey'],
      ['QA', 'amber'],
      ['Production', 'green'],
    ])
  })
})

describe('promote and move back in words (Git Issue 122)', () => {
  const language = { name: 'Swahili', purpose: 'language' } as const
  const study = { name: 'Grade 1', purpose: 'study' } as const

  it('says what promoting does: the cross-check, no change in QA, ready for QA testing, and Publish for a language manifest only', () => {
    expect(promoteConfirm(language, 'Swahili')).toEqual({
      title: 'Promote Swahili to QA?',
      description:
        "Its games that ship must pass their asset check. In QA it can't be changed, and it is ready for QA testing. The next Publish ships it to Swahili's apps once the language is Active, and makes it Production.",
      confirmLabel: 'Promote to QA',
    })
    expect(promoteConfirm(study, 'Swahili').description).toMatch(/QA testing\. It is not published\.$/)
  })

  it('says what moving back does', () => {
    expect(moveBackConfirm(language, 'Swahili')).toEqual({
      title: 'Move Swahili back to Development?',
      description: 'It can be changed again, and it is no longer in QA testing. The next Publish skips Swahili until it is promoted again.',
      confirmLabel: 'Move back',
    })
    expect(moveBackConfirm(study, 'Swahili').description).toBe('It can be changed again, and it is no longer in QA testing.')
  })

  const entries = [{ appKey: 'wg', title: 'Word Garden' }]
  const refusedWith = (code: string, details?: unknown) => new ApiError('Refused by the API.', 409, { code, details })

  it('lists the games the cross-check refused, by title, with what is wrong and the API message', () => {
    const games = [
      { appKey: 'wg', status: 'blocking', message: null },
      { appKey: 'gone', status: 'check-failed', message: 'No list.' },
    ]
    expect(stateRefusal('promote', refusedWith('CROSS_CHECK_FAILED', { games }), entries)).toEqual({
      text: "Couldn't promote it to QA: these games that ship fail their asset check. Add the library assets they need, or switch them off, then try again.",
      games: ['Word Garden: short of library assets', "gone: its asset check couldn't run (No list.)"],
      assetsLink: true,
    })
    expect(stateRefusal('promote', refusedWith('CROSS_CHECK_FAILED'), entries)).toMatchObject({ text: expect.stringContaining('fail their asset check') as unknown, games: [] })
  })

  it('says when no game ships, and gives the reason of any other refusal', () => {
    expect(stateRefusal('promote', new ApiError('x', 422, { code: 'NOTHING_TO_PROMOTE' }), entries)).toEqual({
      text: "Couldn't promote it to QA: no game of this manifest ships. Switch on a game that has no problems, then try again.",
      games: [],
      assetsLink: false,
    })
    expect(stateRefusal('move-back', new ApiError('The QA location is down.', 503), entries)).toEqual({ text: "Couldn't move it back: The QA location is down.", games: [], assetsLink: false })
  })
})

describe('what Publish does with a language manifest in each state (Git Issue 122)', () => {
  it('ships Production as today, ships QA and makes it Production, and skips Development', () => {
    expect(publishNote('production', 'Swahili')).toBe("This is Swahili's language manifest: the next Publish ships its games that ship, with the versions pinned here, once the language is Active.")
    expect(publishNote('qa', 'Swahili')).toBe(
      "This is Swahili's language manifest, in QA: the next Publish ships its games that ship, with the versions pinned here, once the language is Active, and makes it Production.",
    )
    expect(publishNote('development', 'Swahili')).toBe(
      "This is Swahili's language manifest, in Development: the next Publish skips Swahili. Promote it to QA so that the next Publish ships it once the language is Active.",
    )
  })

  it('says why a manifest in QA offers no change', () => {
    expect(QA_LOCKED).toBe("This manifest is in QA, so it can't be changed: QA keeps exactly what was promoted. Move it back to Development to change it.")
  })
})
