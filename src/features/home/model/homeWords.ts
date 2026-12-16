import type { HomeLanguageReadiness, HomeSummary } from '@/shared/api'

/**
 * Git Issue 111 (R-51): the Home page's words, worked out from the summary. Pure, so each sentence is tested without
 * rendering; the components only lay them out.
 */

/** "English", "English and Hausa", "English, Hausa and Swahili". */
function namesOf(languages: readonly HomeLanguageReadiness[]): string {
  const names = languages.map((l) => l.displayName)
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export interface CountCard {
  readonly label: string
  readonly value: number
  readonly note: string
  /** The page that holds what is counted. */
  readonly to: string
}

/** The four counts at the top of the page (US2), in the canvas's order. */
export function countCards(summary: HomeSummary): CountCard[] {
  const { languages, missingAudio, uiTextNotApproved, appsThatCannotPublish } = summary.counts
  const unread = summary.languages.filter((l) => l.library === null)
  return [
    {
      label: 'Languages',
      value: languages.draft + languages.active + languages.retired,
      note: `${languages.active} active · ${languages.draft} in setup · ${languages.retired} retired`,
      to: '/languages',
    },
    {
      label: 'Library items missing audio',
      value: missingAudio,
      note:
        unread.length === 0
          ? 'Across the languages in setup or active'
          : `${namesOf(unread)} not counted: ${unread.length === 1 ? 'its' : 'their'} library couldn't be read`,
      to: '/library',
    },
    { label: 'UI text not yet approved', value: uiTextNotApproved, note: 'Strings missing, in draft or out of date', to: '/ui-text?tab=audit' },
    {
      label: "Apps that can't be published",
      value: appsThatCannotPublish,
      note: 'Switched on in an active language, with a problem',
      to: '/publish',
    },
  ]
}
