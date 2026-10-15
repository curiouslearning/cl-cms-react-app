# Data Model: App Management

Types added to `src/shared/api/types.ts`, the API members added to `src/shared/api/CmsApi.ts`, and the mock tables in
`src/shared/api/mock/db.ts`. Field names follow the contract's JSON.

## Types

```ts
/** A JSON object as parsed from JSON (a schema's root). */
export type JsonObject = Readonly<Record<string, unknown>>

/** One reason the server rejected a document (422). `path` is a JSON pointer; '' or '/' = the whole document. */
export interface ValidationIssue {
  readonly path: string
  readonly message: string
}

export interface AppSummary {
  readonly id: string
  readonly name: string
  readonly url: string
  readonly schemaVersion: string
  readonly contentCount: number
  readonly createdAt: string
  readonly updatedAt: string
}

export interface App {
  readonly id: string
  readonly name: string
  readonly url: string
  readonly schema: JsonObject
  /** The schema's `x-schema-version`. */
  readonly schemaVersion: string
  /** v2: where the app serves its schema: `content-schema.json` next to `url` (contract §4). */
  readonly schemaUrl: string
  /** v2: when the schema was last loaded from `schemaUrl` (ISO); `null` when it was uploaded. */
  readonly schemaFetchedAt: string | null
  readonly createdAt: string
  readonly updatedAt: string
}

export interface AppInput {
  readonly name: string
  readonly url: string
  /** v2: optional; without it the API loads the schema from the app. */
  readonly schema?: JsonObject
}

export type AppPatch = Partial<AppInput>

export interface ContentSummary {
  readonly id: string
  readonly appId: string
  readonly name: string
  readonly langCode: string
  /** The app's schema version when this content was last validated. */
  readonly schemaVersion: string
  readonly createdAt: string
  readonly updatedAt: string
}

export interface AppContent extends ContentSummary {
  /** The JSON document (any JSON value). */
  readonly data: unknown
}

export interface ContentInput {
  readonly name: string
  readonly langCode: string
  readonly data: unknown
}

export type ContentPatch = Partial<ContentInput>
```

`ApiError` gains `readonly issues: readonly ValidationIssue[]` (empty unless the server listed problems).

## API members

```ts
export interface AppsApi {
  /** Sorted by name. */
  list(): Promise<AppSummary[]>
  /** 404 when the app does not exist. */
  get(id: string): Promise<App>
  /** Admin. 400 invalid, 409 duplicate name; v2: without `schema` the API loads it (422 `SCHEMA_FETCH_FAILED`). */
  create(input: AppInput): Promise<App>
  /** Admin. Existing contents keep their own schemaVersion. */
  update(id: string, patch: AppPatch): Promise<App>
  /** Admin. 409 while the app has contents. */
  remove(id: string): Promise<void>
  /** v2. Admin. Loads the schema again from the app (`POST /api/apps/:id/schema/reload`); 422, 400. */
  reloadSchema(id: string): Promise<App>
}

export interface AppContentsApi {
  /** Without `data`; `langCode` filters. */
  list(appId: string, langCode?: string): Promise<ContentSummary[]>
  get(appId: string, contentId: string): Promise<AppContent>
  /** Editors. 422 with `issues` when `data` doesn't match the app's schema; 409 duplicate name+language. */
  create(appId: string, input: ContentInput): Promise<AppContent>
  update(appId: string, contentId: string, patch: ContentPatch): Promise<AppContent>
  remove(appId: string, contentId: string): Promise<void>
}
```

Amended contract (T020): every `ContentSummary` (and so `AppContent`) carries `publicUrl: string`, the API's
absolute public address of the document; `launchUrl` left the interface and launches use
`buildLaunchUrl(appUrl, publicUrl)` from `src/shared/api/launchUrl.ts`.

`CmsApi` gains `readonly apps: AppsApi` and `readonly appContents: AppContentsApi`.

## Mock tables

```ts
export interface AppRecord {
  readonly id: string
  name: string
  url: string
  schema: JsonObject
  schemaVersion: string
  /** v2: set by a load from the app, cleared by an upload; `null` for the seed. */
  schemaFetchedAt: string | null
  readonly createdAt: string
  updatedAt: string
  readonly createdBy: string | null
}

export interface AppContentRecord {
  readonly id: string
  readonly appId: string
  name: string
  langCode: string
  schemaVersion: string
  data: unknown
  readonly createdAt: string
  updatedAt: string
  readonly createdBy: string | null
  updatedBy: string | null
}
```

`MockDb` gains `apps: AppRecord[]` and `appContents: AppContentRecord[]`. Seed: `40000000-0000-4000-8000-000000000001` (Feed The Monster,
`http://localhost:8080/`, the fixture schema, 2.0.0) and `50000000-0000-4000-8000-000000000001` (English – starter levels, `en`, 2.0.0,
the fixture document). The seeded app's `schemaFetchedAt` is `null`; `schemaUrl` is derived
(`http://localhost:8080/content-schema.json`). The runtime option `fetchSchema(schemaUrl)` stands in for the API's
fetch (research R13). Deleting a language that an app content uses answers 409 in the mock, as the contract's
foreign key would refuse it.

## Rules (both implementations; the mock enforces, the UI pre-checks)

| Field | Rule |
| --- | --- |
| App name | trimmed, 1–100 characters, unique (409) |
| App URL | absolute `http:` or `https:` URL |
| App schema | JSON object with a string `x-schema-version` (server also compiles it); v2: loaded from `schemaUrl` when not uploaded (fetch failures 422 `SCHEMA_FETCH_FAILED`) |
| Content name | trimmed, 1–100 characters, unique per app + language (409) |
| Content langCode | an existing language code (400 otherwise) |
| Content data | a JSON object (400 otherwise), valid against the app's schema (422 with issues); v2: the UI validates it in the browser with Ajv 2020 before sending |

## Document editor model (v2, `src/features/apps/editor/` and `model/documentIssues.ts`)

```ts
/** A JSON Pointer split into unescaped segments; `[]` is the root. */
type PointerPath = readonly string[]

/** How the form splits a document (research R19). */
interface DocumentLayout {
  /** Root properties edited as lists of separately-formed items (arrays of objects); empty when not splittable. */
  readonly collections: readonly { readonly key: string; readonly title: string; readonly itemSchema: RJSFSchema }[]
  /** The root schema without the collections (the root form's schema). */
  readonly rootSchema: RJSFSchema
}

/** Problems routed to the form that shows them (an rjsf ErrorSchema per form). */
interface RoutedIssues {
  readonly root: ErrorSchema
  /** Per collection key, per item index. */
  readonly items: ReadonlyMap<string, ReadonlyMap<number, ErrorSchema>>
}
```
