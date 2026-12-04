# Contract: language apps (CLT-213)

Copied from `cl-cms-express-api` on its `main` (`5f5c811`, PR #25): `docs/openapi.yaml` (the five paths and the
schemas) and `src/features/language-apps/language-apps.types.ts`. The API is the source of truth; this copy is what
the client of spec 024 was built against.

## Paths (`docs/openapi.yaml`)

```yaml
  /api/languages/{code}/apps:
    parameters:
      - name: code
        in: path
        required: true
        schema: { $ref: '#/components/schemas/LanguageCode' }
    get:
      tags: [languages]
      operationId: listLanguageApps
      summary: "CLT-213: the language's app list (spec 029), with each app's state, title, order, packs and problems"
      description: An unknown language is 404.
      x-roles: [admin, user, contributor]
      responses:
        '200':
          description: OK.
          content:
            application/json:
              schema: { $ref: '#/components/schemas/LanguageAppList' }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '404': { $ref: '#/components/responses/NotFound' }
  /api/languages/{code}/apps/order:
    parameters:
      - name: code
        in: path
        required: true
        schema: { $ref: '#/components/schemas/LanguageCode' }
    put:
      tags: [languages]
      operationId: setLanguageAppOrder
      summary: "CLT-213: save the order of the language's apps that are not removed"
      description: >-
        `appKeys` names each of the language's apps that are not removed exactly once; they get the saved orders 1, 2,
        3 … (only rows whose order changes are written). A missing, unknown, removed or repeated key is a 400
        `VALIDATION_ERROR` and nothing changes. Removed apps keep their saved order. Answers the app list.
      x-roles: [admin, user]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              additionalProperties: false
              required: [appKeys]
              properties:
                appKeys: { type: array, maxItems: 500, items: { $ref: '#/components/schemas/AppKey' } }
      responses:
        '200':
          description: The app list after the change.
          content:
            application/json:
              schema: { $ref: '#/components/schemas/LanguageAppList' }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
  /api/languages/{code}/apps/{appKey}/state:
    parameters:
      - name: code
        in: path
        required: true
        schema: { $ref: '#/components/schemas/LanguageCode' }
      - $ref: '#/components/parameters/AppKey'
    put:
      tags: [languages]
      operationId: setLanguageAppState
      summary: "CLT-213: turn an app on or off, or remove it, in one language"
      description: >-
        Overrides are kept by language and app key, so new pack versions keep them. Setting `on` on an app with no
        title and no saved order deletes its override. A key that is neither in the list nor has an override is 404;
        a removed app can always be set back to `on`. Answers the app list.
      x-roles: [admin, user]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              additionalProperties: false
              required: [state]
              properties:
                state: { $ref: '#/components/schemas/AppState' }
      responses:
        '200':
          description: The app list after the change.
          content:
            application/json:
              schema: { $ref: '#/components/schemas/LanguageAppList' }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
  /api/languages/{code}/apps/{appKey}/title:
    parameters:
      - name: code
        in: path
        required: true
        schema: { $ref: '#/components/schemas/LanguageCode' }
      - $ref: '#/components/parameters/AppKey'
    put:
      tags: [languages]
      operationId: setLanguageAppTitle
      summary: "CLT-213: set or clear an app's title in one language"
      description: >-
        The title is trimmed; null, empty or whitespace only clears it and the default title (the book's or engine's)
        applies. Answers the app list.
      x-roles: [admin, user]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              additionalProperties: false
              required: [title]
              properties:
                title: { type: [string, 'null'], maxLength: 200 }
      responses:
        '200':
          description: The app list after the change.
          content:
            application/json:
              schema: { $ref: '#/components/schemas/LanguageAppList' }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
  /api/languages/{code}/apps/{appKey}/override:
    parameters:
      - name: code
        in: path
        required: true
        schema: { $ref: '#/components/schemas/LanguageCode' }
      - $ref: '#/components/parameters/AppKey'
    delete:
      tags: [languages]
      operationId: resetLanguageApp
      summary: "CLT-213: reset an app to automatic in one language (deletes its override)"
      x-roles: [admin, user]
      responses:
        '204': { description: The app is automatic. }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
```

## Schemas (`docs/openapi.yaml`)

```yaml
    AppKey: { type: string, pattern: '^[a-z0-9][a-z0-9-]*(:[a-z0-9][a-z0-9-]*)?$', maxLength: 200 }
    AppState: { type: string, enum: [on, off, removed], description: '`off` and `removed` are both unpublished; a removed app is hidden from the order.' }
    LanguageAppList:
      type: object
      description: "Spec 029: one language's apps, in list order (saved orders first, then title, then app key)."
      required: [langCode, apps, visibleCount]
      properties:
        langCode: { $ref: '#/components/schemas/LanguageCode' }
        visibleCount: { type: integer, minimum: 0, description: Apps Publish will ship (state on and no problem). }
        apps:
          type: array
          items:
            type: object
            required: [appKey, appId, engineSlug, bookSlug, state, title, defaultTitle, isDefaultTitle, order, packs, icon, engine, problems, visible]
            properties:
              appKey: { $ref: '#/components/schemas/AppKey' }
              appId: { type: string, description: '`<appKey>::<langCode>`' }
              engineSlug: { type: string }
              bookSlug: { type: [string, 'null'] }
              state: { $ref: '#/components/schemas/AppState' }
              title: { type: string }
              defaultTitle: { type: string }
              isDefaultTitle: { type: boolean }
              order: { type: [integer, 'null'] }
              packs:
                type: array
                items:
                  type: object
                  required: [kind, id, version, size]
                  properties:
                    kind: { type: string, enum: [engine, core, lang] }
                    id: { type: string }
                    version: { type: integer }
                    size: { type: [integer, 'null'] }
              icon:
                type: [object, 'null']
                properties:
                  path: { type: string }
                  size: { type: integer }
                  sha256: { type: string }
              engine:
                type: [object, 'null']
                properties:
                  orientation: { type: string }
                  userType: { type: [string, 'null'] }
                  cacheable: { type: boolean }
                  urlTemplate: { type: string }
                  url: { type: [string, 'null'] }
              problems:
                type: array
                description: Why the app cannot be published; an open list of codes (spec 029).
                items: { type: object, required: [code], properties: { code: { type: string } } }
              visible: { type: boolean }
```

## Types (`src/features/language-apps/language-apps.types.ts`)

```ts
import type { Orientation, PackKind, UserType } from '@/features/v2-format';

/** An app's state in one language (spec 029). On devices `off` and `removed` are the same: not published. */
export const APP_STATES = ['on', 'off', 'removed'] as const;
export type AppState = (typeof APP_STATES)[number];

/** One pack version, as problems name it. */
export interface PackRef {
  id: string;
  kind: PackKind;
  version: number;
}

/**
 * Why an app cannot be published. An open union: later tickets may add codes, and consumers show an unknown code
 * generically.
 */
export type AppProblem =
  | { code: 'missing-runtime'; missing: 'engine-pack' | 'engine-record' }
  | { code: 'invalid-engine-settings'; field: 'userType' | 'url'; reason: string }
  | { code: 'missing-book-pack'; bookSlug: string }
  | { code: 'missing-icon'; pack: PackRef }
  | { code: 'pack-not-ready'; pack: PackRef };
export type AppProblemCode = AppProblem['code'];

/** A chosen pack: the v2 `V2Pack` fields plus `version`; `size` is null while the pack has no public files. */
export interface ChosenPack {
  kind: PackKind;
  id: string;
  version: number;
  size: number | null;
}

/** The content-store icon of the chosen language pack. */
export interface AppIcon {
  path: string;
  size: number;
  sha256: string;
}

export interface AppEngineSettings {
  orientation: Orientation;
  /** Null when the stored value is not child, parent or both (problem `invalid-engine-settings`). */
  userType: UserType | null;
  cacheable: boolean;
  urlTemplate: string;
  /** The template filled with the language and book; null when it cannot be (problem `invalid-engine-settings`). */
  url: string | null;
}

/** One app of a language (spec 029 FR-003). */
export interface LanguageApp {
  appKey: string;
  appId: string;
  engineSlug: string;
  bookSlug: string | null;
  state: AppState;
  title: string;
  defaultTitle: string;
  isDefaultTitle: boolean;
  order: number | null;
  /** Engine, core (book apps), language; only the slots that have a version. */
  packs: ChosenPack[];
  icon: AppIcon | null;
  /** Null only when the engine record is missing. */
  engine: AppEngineSettings | null;
  problems: AppProblem[];
  /** True when the v2 generator will publish the app: state `on` and no problems. */
  visible: boolean;
}

export interface LanguageAppList {
  langCode: string;
  apps: LanguageApp[];
  visibleCount: number;
}
```
