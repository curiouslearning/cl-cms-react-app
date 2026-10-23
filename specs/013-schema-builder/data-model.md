# Data Model: CMS Schema Builder

Frontend types (`src/shared/api/types.ts`) for contract v5. Field names follow the server's JSON.

## Definition (contract §2)

```ts
type ReferenceKind = 'grapheme' | 'word' | 'sound'
type PickFrom = 'grapheme' | 'word' | 'audio'
type ScalarValue = string | number | boolean

interface Annotations { title?: string; description?: string }

type DefinitionNode =
  | StringNode | IntegerNode | NumberNode | BooleanNode | EnumNode
  | ObjectNode | MapNode | ArrayNode | ReferenceNode | UnionNode | RefNode | RawNode

interface StringNode extends Annotations { type: 'string'; minLength?; maxLength?; pattern?; default?: string; pickFrom?: PickFrom[] }
interface IntegerNode extends Annotations { type: 'integer'; minimum?; maximum?; default?: number }
interface NumberNode  extends Annotations { type: 'number'; minimum?; maximum?; default?: number }
interface BooleanNode extends Annotations { type: 'boolean'; default?: boolean }
interface EnumNode    extends Annotations { type: 'enum'; values: ScalarValue[]; default?: ScalarValue }
interface ObjectNode  extends Annotations { type: 'object'; fields: Field[] }
interface MapNode     extends Annotations { type: 'map'; values: DefinitionNode; fields?: Field[] }
interface ArrayNode   extends Annotations { type: 'array'; items: DefinitionNode; minItems?; maxItems? }
interface ReferenceNode extends Annotations { type: 'reference'; to: ReferenceKind[] }
interface UnionNode   extends Annotations { type: 'union'; options: UnionOption[]; default?: ScalarValue }
interface RefNode     extends Annotations { type: 'ref'; definition: string; pickFrom?: PickFrom[] }
interface RawNode     { type: 'raw'; schema: JsonObject }

type UnionOption =
  | { type: 'string'; minLength?; maxLength?; pattern? }
  | { type: 'integer' | 'number'; minimum?; maximum? }
  | { type: 'boolean' }

interface Field { key: string; required: boolean; node: DefinitionNode }

interface Definition {
  format: 'cms-definition/1'
  schemaVersion: string
  root: ObjectNode | MapNode
  definitions: Record<string, DefinitionNode>   // insertion order kept
}
```

All readonly in code. A tree edit returns a new tree that shares every untouched node (R4, R6).

## Problems and suggestions (§3.4, §7.1)

```ts
type Severity = 'error' | 'warning' | 'strong-warning'
interface Problem { code: string; severity: Severity; message: string; path?: string; at?: string; depth?: number }
type Bump = 'initial' | 'none' | 'patch' | 'minor' | 'major'
interface Change { code: string; path: string; at?: string; message: string }
interface VersionSuggestion { latest: string | null; bump: Bump;   // v5: was `current`
  suggested: string; breakingChanges: Change[]; additiveChanges: Change[] }
```

## Versions (§8.1)

```ts
type SchemaSource = 'builder' | 'import-upload' | 'import-app-url' | 'legacy'
interface SchemaVersionSummary { id; appId; revision: number; schemaVersion; source: SchemaSource; sourceUrl: string | null;
  createdAt; createdBy: string;
  contentCount: number          // contents with a live content version for it
  missingContentCount: number   // contents without one (what blocks activating it)
  active: boolean; latest: boolean }   // v5: replace `current`
interface SchemaVersion extends SchemaVersionSummary { definition: Definition; compiled: JsonObject; publicSchema: JsonObject;
  warnings: Problem[]; versionSuggestion: VersionSuggestion }
interface CheckResult { ok: boolean; errors: Problem[]; warnings: Problem[]; compiled: JsonObject | null;
  publicSchema: JsonObject | null; versionSuggestion: VersionSuggestion }
interface ImportResult extends CheckResult { definition: Definition; source: 'import-upload' | 'import-app-url'; sourceUrl: string | null }
interface SaveVersionInput { definition: Definition; baseRevision: number | null;
  importedFrom?: { source: 'import-upload' | 'import-app-url'; sourceUrl?: string } }
type ImportSource = { from: 'upload'; schema: JsonObject } | { from: 'app-url' }
```

## Activation (§8.1a)

```ts
type BlockingReason = 'missing-version' | 'previous-release-edit'
interface BlockingContent { contentId; name; langCode; reason: BlockingReason }
interface ActivationReadiness { revision: number; active: boolean; ready: boolean; blocking: BlockingContent[] }
interface SchemaActivation { id; appId; revision: number; schemaVersion; previousRevision: number | null;
  activatedAt; activatedBy: string }
```

## Apps (§8.2), contents (§8.3), usages (§8.5)

```ts
type SchemaStatus = 'current' | 'needs-import'
AppSummary += { schemaRevision: number | null       // the ACTIVE revision (schemaVersion is the active version's)
                latestSchemaRevision: number | null; schemaStatus: SchemaStatus }   // schemaUrl, schemaFetchedAt dropped
App        += { schemaRevision; latestSchemaRevision; schemaStatus; schemaProblems: Problem[] }   // sent only when needs-import (v5.1 §8.2); the decoder reads it as [] when absent
AppInput    = { name; url; definition: Definition }
AppPatch    = { name?; url? }

type PublicStatus = 'served' | 'legacy' | 'not-resolved' | 'missing-version'
interface LiveContentVersion { id; schemaRevision: number; schemaVersion; createdAt; createdBy;
  active: boolean; schemaOutdated: boolean; referencesOutdated: boolean }
ContentSummary += { schemaRevision: number | null          // the served version's
                    versions: LiveContentVersion[]          // by schemaRevision ascending; [] when unversioned
                    schemaOutdated: boolean                  // no live version for the ACTIVE schema version
                    referencesOutdated: boolean              // the served version's
                    previousReleaseEdit: boolean; publicStatus: PublicStatus }
AppContent     += { version: ContentVersionSummary | null; resolvedAt: string | null;
                    outdatedReferences: OutdatedReference[] }   // all of the SHOWN version
type ContentVersionSource = 'editor' | 're-resolve' | 'adopted'
interface ContentVersionSummary { id; contentId; schemaRevision: number; schemaVersion; source: ContentVersionSource;
  basedOnVersionId: string | null; createdAt; createdBy; live: boolean; served: boolean; schemaOutdated: boolean;
  hasReferences: boolean; resolvedAt: string | null }
interface ContentVersion extends ContentVersionSummary { data: JsonObject; referencesOutdated: boolean;
  outdatedReferences: OutdatedReference[] }
interface PreparedContentVersion { schemaRevision: number; schemaVersion; basedOnVersionId: string | null;
  data: JsonObject; ok: boolean; issues: ValidationIssue[] }
ContentInput += { schemaRevision?: number }                          // POST
ContentPatch  = { name?; langCode?; data?; schemaRevision?; basedOnVersionId? }   // PATCH (rules §8.3)
interface OutdatedReference { path; type: ReferenceKind; id; reason: 'changed' | 'missing' | 'wrong-language' | 'snapshot-stale' }
ValidationIssue += { code?: string }
interface Usage { appId; appName; contentId; contentName; langCode;
  contentVersionId; schemaRevision: number; schemaVersion; active: boolean;   // v5
  references: { path; type: ReferenceKind; id }[] }
```

## Errors (R3)

```ts
ApiError += { code: string | null; details: unknown }
type SaveFailure =
  | { kind: 'definition-invalid'; errors: Problem[]; warnings: Problem[]; versionSuggestion: VersionSuggestion | null }
  | { kind: 'revision-conflict'; latestRevision: number }                        // v5: was currentRevision
  | { kind: 'version-taken'; revision: number | null }
  | { kind: 'version-not-greater'; latestSchemaVersion: string; suggested: string } // v5: was currentSchemaVersion
// v5 readers: activationBlockedOf (ACTIVATION_BLOCKED → { revision, blocking }), contentVersionFailureOf
// (SCHEMA_REVISION_UNKNOWN → schemaRevision, CONTENT_VERSION_UNKNOWN → contentVersionId, CONTENT_VERSION_MISSING → schemaRevision)
```

## CmsApi changes

- `apps`: `create(AppInput)`, `update(id, AppPatch)`; `reloadSchema` removed.
- `schemas` (new): `active(appId)` (`GET …/schema`), `versions(appId)`, `version(appId, revision)`,
  `save(appId, SaveVersionInput)`, `check(appId, definition)`, `importSchema(appId, ImportSource)`,
  `activate(appId, revision)`, `readiness(appId, revision)`, `activations(appId)`.
- `appContents`: `get(appId, contentId, { schemaRevision? })`, `create(appId, ContentInput)`,
  `update(appId, contentId, ContentPatch)`, `versions(appId, contentId)`, `version(appId, contentId, versionId)`,
  `prepare(appId, contentId, { schemaRevision, fromVersionId? })`, `resolve(appId, contentId, { schemaRevision? })`.
- `graphemes`: `usages(id)`, `soundUsages(id, soundId)`; `words`: `usages(id)`.

## Mock records (`src/shared/api/mock/db.ts`)

- `SchemaVersionRecord`: the `SchemaVersion` fields minus `contentCount`/`missingContentCount`/`active`/`latest`
  (computed on read).
- `SchemaActivationRecord`: the `SchemaActivation` fields.
- `AppRecord` += `activeRevision: number | null`, `legacyProblems: Problem[]` (needs-import reasons); `schema` and
  `schemaVersion` stay the active compiled authoring schema and its version (or the legacy ones).
- `ContentVersionRecord`: `id`, `contentId`, `schemaRevision`, `source`, `basedOnVersionId`, `createdAt`, `createdBy`,
  `data`, `resolved: unknown | null`, `resolvedAt: string | null`, `references: { path, type, id, fingerprint }[]`
  (fingerprint = canonical JSON of the projection without the URL base, T010). Immutable once stored.
- `AppContentRecord` keeps `data`/`schemaVersion` as the **mirror** (the served version's, else the newest live one's),
  += `previousReleaseEdit: boolean` (seed only, A6). Live, served and the flags are computed on read.
