import type { UploadsApi } from '../CmsApi'
import { ApiError } from '../errors'
import type { ItemKind, PackageUploadResult, RequirementsUploadNotice, SchemaUploadNotice } from '../types'
import { nullable, number, object, oneOf, string, withDefault, type Decoder } from './decode'
import { inventoryItem } from './dto'
import type { Transport } from './transport'

/** CLT-129: what became of an engine or book ZIP's asset-requirements.json. */
const requirementsNotice: Decoder<RequirementsUploadNotice> = (value, path) => {
  const { outcome } = object({ outcome: oneOf(['none', 'saved', 'unchanged', 'invalid', 'error']) })(value, path)
  switch (outcome) {
    case 'none':
      return { outcome }
    case 'saved':
    case 'unchanged':
      return { outcome, revision: object({ revision: number })(value, path).revision }
    case 'invalid':
    case 'error':
      return { outcome, message: object({ message: string })(value, path).message }
    default: {
      const unknown: never = outcome
      return unknown
    }
  }
}

/** Git Issue 119: what became of an engine ZIP's content-schema.json. */
const schemaNotice: Decoder<SchemaUploadNotice> = (value, path) => {
  const { outcome } = object({ outcome: oneOf(['none', 'proposed', 'unchanged', 'unlinked', 'invalid', 'error']) })(value, path)
  switch (outcome) {
    case 'none':
    case 'unlinked':
      return { outcome }
    case 'proposed':
      return { outcome, appId: object({ appId: string })(value, path).appId }
    case 'unchanged': {
      const { appId, revision } = object({ appId: string, revision: number })(value, path)
      return { outcome, appId, revision }
    }
    case 'invalid':
    case 'error':
      return { outcome, message: object({ message: string })(value, path).message }
    default: {
      const unknown: never = outcome
      return unknown
    }
  }
}

/**
 * `UploadResult` → its item and what became of the ZIP's requirements and schema files (`autoAddedTo` and `deduped`
 * have no place in `CmsApi`; http-mapping.md, mismatch 10). A server without those features sends none.
 */
const uploadResult = object({
  item: inventoryItem,
  requirements: withDefault(nullable(requirementsNotice), null),
  schema: withDefault(nullable(schemaNotice), null),
})

export interface UploadOptions {
  /** Makes an idempotency key; injectable for tests. */
  readonly newKey?: () => string
}

/**
 * Whether the server may have stored the upload anyway, so a resubmission must reuse its key. Only a definite refusal
 * ends the key: a 4xx, except a rate limit (429) and "still in progress" (a 409 **with** `Retry-After`). Everything
 * else is uncertain: no answer, a server error, a 2xx whose body we couldn't read (the upload may be stored), or an
 * error that isn't an `ApiError` at all (T039).
 */
function outcomeUncertain(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.status === null) return true
  if (error.status === 409) return error.retryAfter !== null
  if (error.status === 429) return true
  return error.status < 400 || error.status >= 500
}

/**
 * Multipart uploads (contract: `POST /api/content-items`, research §R10). Each upload (a `File` with the same kind,
 * fields and icon) keeps its own `Idempotency-Key` until the server gives a definite answer, so resubmitting it after
 * a dropped connection replays the first upload instead of storing a second version. Keys are kept per file **and**
 * per fingerprint, so changing a field and changing it back reuses the first key, and two uploads of one file never
 * delete each other's keys (T039).
 *
 * A language pack always carries its icon (spec 019). The icon is part of the fingerprint although the server's key
 * ignores it: a new icon after an uncertain attempt gets a new key, so the server stores it instead of replaying the
 * first item and silently dropping the new icon (spec 019, research R4).
 */
export function httpUploads(transport: Transport, { newKey = () => crypto.randomUUID() }: UploadOptions = {}) {
  const keys = new WeakMap<File, Map<string, string>>()
  // Icons are compared by identity: each icon File gets a number for the fingerprint.
  const iconIds = new WeakMap<File, number>()
  let lastIconId = 0
  const iconId = (icon: File | null): number => {
    if (!icon) return 0
    const known = iconIds.get(icon)
    if (known !== undefined) return known
    lastIconId += 1
    iconIds.set(icon, lastIconId)
    return lastIconId
  }

  const upload = async (
    kind: ItemKind,
    file: File,
    fields: Readonly<Record<string, string>>,
    icon: File | null = null,
  ): Promise<PackageUploadResult> => {
    const fingerprint = JSON.stringify([kind, Object.entries(fields), iconId(icon)])
    let pending = keys.get(file)
    if (!pending) {
      pending = new Map()
      keys.set(file, pending)
    }
    const key = pending.get(fingerprint) ?? newKey()
    pending.set(fingerprint, key)
    const forget = () => {
      // Only our own entry: another submit may have replaced it meanwhile.
      if (pending.get(fingerprint) === key) pending.delete(fingerprint)
    }
    const form = new FormData()
    form.append('kind', kind)
    for (const [name, value] of Object.entries(fields)) form.append(name, value)
    form.append('file', file, file.name)
    if (icon) form.append('icon', icon, icon.name)
    try {
      const result = await transport.request('POST', '/api/content-items', uploadResult, {
        form,
        headers: { 'Idempotency-Key': key },
      })
      forget()
      return result
    } catch (error) {
      if (!outcomeUncertain(error)) forget()
      throw error
    }
  }

  const api: UploadsApi = {
    uploadEngine: (u) =>
      upload('engine', u.file, {
        engineSlug: u.engineSlug,
        versionNotes: u.versionNotes,
        // A contributor's new version of an initialized engine sends no settings (spec 001).
        ...(u.meta
          ? {
              title: u.meta.title,
              urlTemplate: u.meta.urlTemplate,
              hasCoreLevel: u.meta.hasCoreLevel ? 'true' : 'false',
              orientation: u.meta.orientation,
            }
          : {}),
      }),
    uploadCore: (u) =>
      upload('core', u.file, {
        engineSlug: u.engineSlug,
        bookSlug: u.bookSlug,
        bookTitle: u.bookTitle,
        versionNotes: u.versionNotes,
      }),
    uploadLanguagePack: (u) =>
      upload(
        'lang',
        u.file,
        {
          engineSlug: u.engineSlug,
          langCode: u.langCode,
          // Only for core-level engines; two-tier engines send no book slug.
          ...(u.bookSlug === null ? {} : { bookSlug: u.bookSlug }),
          versionNotes: u.versionNotes,
        },
        u.icon,
      ).then(({ item }) => item),
  }
  return api
}
