# Data Model: Game asset requirements (front end)

The API's resources are the [contract](contracts/game-asset-requirements-contract.md)'s (section 3). The client mirrors
them as `readonly` types in `src/shared/api/types.ts`.

## Client types (`src/shared/api/types.ts`)

| Type | Contract |
|---|---|
| `RequirementSeverity`, `RequirementValidation`, `RequirementAssetType`, `RequirementFilter`, `RequirementRule` | `Severity`, `Validation`, `AssetType`, `RuleFilter`, `Rule` |
| `RequirementScope` | `{ engineSlug, coreSlug: string \| null }` |
| `RequirementSavedSource`, `RequirementListSource` | `SavedSource`, `ListSource` |
| `RequirementList`, `RequirementVersionSummary`, `RequirementVersion`, `RequirementImport` | `RequirementList`, `VersionSummary`, `Version`, `ImportResult` |
| `RequirementLogEntry` | `LogEntry` |
| `RequirementStatus`, `RequirementCheckStatus` | `RuleStatus`, `CheckStatus` |
| `RequirementFailure`, `RequirementRuleResult`, `RequirementListRef`, `RequirementCheck` | `ItemFailure`, `CheckedRule`, `ListRef`, `CheckResult` |
| `RequirementSaveInput` | `SaveBody` (`baseRevision` always sent) |
| `RequirementsUploadNotice`, `PackageUploadResult` | `RequirementsNotice`; `{ item, requirements }` of an engine or core upload |

## Feature types (`src/features/requirements/model/requirements.ts`)

```ts
/** A rule as the builder edits it: every field a string, so inputs can be half-typed. */
interface RuleDraft {
  key: string; label: string; assetType: RequirementAssetType
  tag: string; usedBy: string; minCount: string
  audio: 'off' | RequirementSeverity
  maxLength: string; maxSeverity: RequirementSeverity
  allMustPass: boolean
  maxStones: string; stonesSeverity: RequirementSeverity
}
type DraftProblems = Partial<Record<'minCount' | 'maxLength' | 'maxStones', string>>

/** A book with at least one uploaded version. */
interface UploadedBook { engineSlug: string; slug: string; title: string }
```

In the builder page: what the form started from.

```ts
type Origin =
  | { kind: 'version'; revision: number; source: RequirementSavedSource; active: boolean
      latestRevision: number; activeRevision: number | null }
  | { kind: 'built-in' }
  | { kind: 'empty' }
```

## Rules between draft and rule

| Draft | Rule sent |
|---|---|
| `key`, `label` | trimmed |
| `tag` | trimmed, only for Words, left out when empty |
| `usedBy` | trimmed, left out when empty |
| `minCount` | `Number(…)`; must be a whole number of 0 or more |
| `allMustPass` | `allMustPass: true` only when set |
| `audio` | an `audioRequired` check unless `off` |
| `maxLength` + `maxSeverity` | a `maxTextLength` check when not empty (whole number of 1 or more) |
| `maxStones` + `stonesSeverity` | a `maxStones` check for Words when not empty (whole number of 1 or more) |

A new draft (`emptyDraft`) is `rule-N`, Words, minimum `0`, audio blocking, no limits.

## Derived values

- `waitingVersion(versions)`: the newest version from a ZIP whose revision is above the active one's (or above 0 when
  none is active), or null.
- `uploadedBooks(items)`: the inventory's `core` items, one per game and book, titled by `bookTitle` (else the slug),
  sorted by slug.
- `describeOrigin(rule)`: "Game", "Book: replaces the game's rule" or "Book: added".
- `requirementsOutcome(notice)` (upload feature): `{ tone: 'info' | 'error', text }`, or null for `none` and null.
