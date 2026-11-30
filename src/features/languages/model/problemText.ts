import type { AppProblem, ChosenPack } from '@/shared/api'

/** The plain-words name of a pack kind. */
export function packKindLabel(kind: ChosenPack['kind']): string {
  switch (kind) {
    case 'engine':
      return 'Engine'
    case 'core':
      return 'Book'
    case 'lang':
      return 'Language'
    default: {
      const exhaustive: never = kind
      return exhaustive
    }
  }
}

/**
 * Why an app can't be published, in plain words with what to do (spec 024 FR-005, AC2). `engineSlug` names the engine
 * the app runs on. An unknown code (the API's list is open) gets a generic line naming it.
 */
export function problemText(problem: AppProblem, engineSlug: string): string {
  switch (problem.code) {
    case 'missing-runtime':
      return problem.missing === 'engine-pack'
        ? `Missing game runtime: upload the ${engineSlug} engine ZIP`
        : `Missing game runtime: the engine "${engineSlug}" is not set up in the CMS`
    case 'invalid-engine-settings':
      return problem.field === 'userType'
        ? `Engine settings need fixing: the user type ${problem.reason}`
        : `Engine settings need fixing: the app's address is ${problem.reason}`
    case 'missing-book-pack':
      return `Missing book: upload the "${problem.bookSlug}" book ZIP`
    case 'missing-icon':
      return `Missing icon: upload language pack v${String(problem.pack.version)} again with an icon`
    case 'pack-not-ready':
      return `${packKindLabel(problem.pack.kind)} pack v${String(problem.pack.version)} is not ready yet: its files are still being prepared`
    case 'other':
      return `Can't be published (${problem.unknownCode})`
    default: {
      const exhaustive: never = problem
      return exhaustive
    }
  }
}
