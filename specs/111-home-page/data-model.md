# Data model: Home page

The web types mirror the API's `src/features/home/home.types.ts` (develop, PR #126); nothing is stored.

| Type | Fields |
|---|---|
| `HomeSummary` | `counts`, `attention`, `publish`, `languages` |
| `HomeCounts` | `languages: Record<'draft' \| 'active' \| 'retired', number>`, `missingAudio`, `uiTextNotApproved`, `appsThatCannotPublish` |
| `HomeAttention` | `appProblems: HomeAppProblem[]`, `shortChecks: HomeShortCheck[]`, `uiText: HomeUiTextGap[]` |
| `HomeAppProblem` | `langCode`, `appId`, `title`, `problems: AppProblem[]` (unknown codes kept as `other`) |
| `HomeShortCheck` | `langCode`, `appId`, `title`, `status: 'blocking' \| 'check-failed'`, `message: string \| null` |
| `HomeUiTextGap` | `langCode`, `displayName`, `missing`, `outOfDate` |
| `HomePublish` | `live: HomeLiveRevision \| null`, `running: HomeRunningPublish \| null`, `pending: HomePending \| null`, `pendingError: {code, message} \| null` |
| `HomeLiveRevision` | `number`, `publishedAt: string \| null`, `publishedBy` (email), `rollbackOf: number \| null`, `summary: {languageCount, appCount} \| null` |
| `HomeRunningPublish` | `number`, `startedBy`, `startedAt` |
| `HomePending` | `comparedTo: {number, rollbackOf} \| null`, `summary: {languageCount, appCount}`, `anythingToPublish`, `changes: HomePendingChange[]` |
| `HomePendingChange` | `langCode`, `change: 'added' \| 'dropped' \| 'changed'`, `reason: 'not-active' \| 'no-visible-apps' \| 'deleted' \| null`, `apps` |
| `HomeLanguageReadiness` | `code`, `displayName`, `status`, `library: {items, missingAudio} \| null`, `uiText: {total, approved, draft, missing, outOfDate} \| null`, `apps: {published, total}`, `checks: {complete, warnings, blocking, noRequirements, checkFailed}`, `failed: ('library' \| 'checks')[]` |

Derived on the page (`model/homeWords.ts`, pure):

- Count notes, attention items (kind, tone, title, body, link, link name), readiness cells (text, optional
  percentage), the checks cell (text, tone) and the publish lines.
