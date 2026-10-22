# Data Model: CMS Schema Builder

Frontend types (`src/shared/api/types.ts`) for contract v4. Field names follow the server's JSON.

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
interface VersionSuggestion { current: string | null; bump: Bump; suggested: string; breakingChanges: Change[]; additiveChanges: Change[] }
```

## Versions (§8.1)

```ts
type SchemaSource = 'builder' | 'import-upload' | 'import-app-url' | 'legacy'
interface SchemaVersionSummary { id; appId; revision: number; schemaVersion; source: SchemaSource; sourceUrl: string | null;
  createdAt; createdBy: string; contentCount: number; current: boolean }
interface SchemaVersion extends SchemaVersionSummary { definition: Definition; compiled: JsonObject; publicSchema: JsonObject;
  warnings: Problem[]; versionSuggestion: VersionSuggestion }
interface CheckResult { ok: boolean; errors: Problem[]; warnings: Problem[]; compiled: JsonObject | null;
  publicSchema: JsonObject | null; versionSuggestion: VersionSuggestion }
interface ImportResult extends CheckResult { definition: Definition; source: 'import-upload' | 'import-app-url'; sourceUrl: string | null }
interface SaveVersionInput { definition: Definition; baseRevision: number | null;
  importedFrom?: { source: 'import-upload' | 'import-app-url'; sourceUrl?: string } }
type ImportSource = { from: 'upload'; schema: JsonObject } | { from: 'app-url' }
```

## Apps (§8.2), contents (§8.3), usages (§8.5)

```ts
type SchemaStatus = 'current' | 'needs-import'
AppSummary += { schemaRevision: number | null; schemaStatus: SchemaStatus }          // schemaUrl, schemaFetchedAt dropped
App        += { schemaRevision; schemaStatus; schemaProblems: Problem[] }            // [] unless needs-import
AppInput    = { name; url; definition: Definition }
AppPatch    = { name?; url? }
ContentSummary += { schemaRevision: number | null; schemaOutdated: boolean; referencesOutdated: boolean }
AppContent     += { resolvedAt: string | null; outdatedReferences: OutdatedReference[] }
interface OutdatedReference { path; type: ReferenceKind; id; reason: 'changed' | 'missing' | 'wrong-language' | 'snapshot-stale' }
ValidationIssue += { code?: string }
interface Usage { appId; appName; contentId; contentName; langCode; references: { path; type: ReferenceKind; id }[] }
```

## Errors (R3)

```ts
ApiError += { code: string | null; details: unknown }
type SaveFailure =
  | { kind: 'definition-invalid'; errors: Problem[]; warnings: Problem[]; versionSuggestion: VersionSuggestion | null }
  | { kind: 'revision-conflict'; currentRevision: number }
  | { kind: 'version-taken'; revision: number | null }
  | { kind: 'version-not-greater'; currentSchemaVersion: string; suggested: string }
```

## CmsApi changes

- `apps`: `create(AppInput)`, `update(id, AppPatch)`; `reloadSchema` removed.
- `schemas` (new): `current(appId)`, `versions(appId)`, `version(appId, revision)`, `save(appId, SaveVersionInput)`,
  `check(appId, definition)`, `importSchema(appId, ImportSource)`.
- `appContents`: `resolve(appId, contentId)`.
- `graphemes`: `usages(id)`, `soundUsages(id, soundId)`; `words`: `usages(id)`.

## Mock records (`src/shared/api/mock/db.ts`)

- `SchemaVersionRecord`: the `SchemaVersion` fields minus `contentCount`/`current` (computed on read).
- `AppRecord` += `currentRevision: number | null`, `legacyProblems: Problem[]` (needs-import reasons); `schema` and
  `schemaVersion` stay the current compiled authoring schema and its version (or the legacy ones).
- `AppContentRecord` += `schemaRevision: number | null`, `resolved: unknown | null`, `resolvedAt: string | null`,
  `references: { path, type, id, fingerprint }[]` (fingerprint = canonical JSON of the projection without the URL base).
