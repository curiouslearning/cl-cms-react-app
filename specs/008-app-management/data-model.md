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
  readonly createdAt: string
  readonly updatedAt: string
}

export interface AppInput {
  readonly name: string
  readonly url: string
  readonly schema: JsonObject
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
  /** Admin. 400 invalid, 409 duplicate name. */
  create(input: AppInput): Promise<App>
  /** Admin. Existing contents keep their own schemaVersion. */
  update(id: string, patch: AppPatch): Promise<App>
  /** Admin. 409 while the app has contents. */
  remove(id: string): Promise<void>
}

export interface AppContentsApi {
  /** Without `data`; `langCode` filters. */
  list(appId: string, langCode?: string): Promise<ContentSummary[]>
  get(appId: string, contentId: string): Promise<AppContent>
  /** Editors. 422 with `issues` when `data` doesn't match the app's schema; 409 duplicate name+language. */
  create(appId: string, input: ContentInput): Promise<AppContent>
  update(appId: string, contentId: string, patch: ContentPatch): Promise<AppContent>
  remove(appId: string, contentId: string): Promise<void>
  /** The address that launches `appUrl` with this content (research R3). Synchronous; no request. */
  launchUrl(appUrl: string, contentId: string): string
}
```

`CmsApi` gains `readonly apps: AppsApi` and `readonly appContents: AppContentsApi`.

## Mock tables

```ts
export interface AppRecord {
  readonly id: string
  name: string
  url: string
  schema: JsonObject
  schemaVersion: string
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

`MockDb` gains `apps: AppRecord[]` and `appContents: AppContentRecord[]`. Seed: `app-ftm` (Feed The Monster,
`http://localhost:8080/`, the fixture schema, 1.0.0) and `ac-ftm-en-starter` (English – starter levels, `en`, 1.0.0,
the fixture document). Deleting a language that an app content uses answers 409 in the mock, as the contract's
foreign key would refuse it.

## Rules (both implementations; the mock enforces, the UI pre-checks)

| Field | Rule |
| --- | --- |
| App name | trimmed, 1–100 characters, unique (409) |
| App URL | absolute `http:` or `https:` URL |
| App schema | JSON object with a string `x-schema-version` (server also compiles it) |
| Content name | trimmed, 1–100 characters, unique per app + language (409) |
| Content langCode | an existing language code (400 otherwise) |
| Content data | a JSON object (400 otherwise), valid against the app's schema (422 with issues) |
