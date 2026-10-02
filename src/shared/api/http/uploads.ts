import type { UploadsApi } from '../CmsApi'
import { ApiError, NetworkError } from '../errors'
import type { InventoryItem, ItemKind } from '../types'
import { object } from './decode'
import { inventoryItem } from './dto'
import type { Transport } from './transport'

/** `UploadResult` → its item (`autoAddedTo` and `deduped` have no place in `CmsApi`; http-mapping.md, mismatch 10). */
const uploadResult = object({ item: inventoryItem })

export interface UploadOptions {
  /** Makes an idempotency key; injectable for tests. */
  readonly newKey?: () => string
}

/**
 * Whether the server may have stored the upload anyway, so a resubmission must reuse its key: no answer, a server
 * error, "still in progress" (409) or a rate limit (429). Anything else is a definite answer.
 */
function outcomeUncertain(error: unknown): boolean {
  if (error instanceof NetworkError) return true
  return error instanceof ApiError && error.status !== null && (error.status >= 500 || error.status === 409 || error.status === 429)
}

/**
 * Multipart uploads (contract: `POST /api/content-items`, research §R10). Each `File` keeps its `Idempotency-Key`
 * until the server gives a definite answer, so resubmitting the same file after a dropped connection replays the
 * first upload instead of storing a second version.
 */
export function httpUploads(transport: Transport, { newKey = () => crypto.randomUUID() }: UploadOptions = {}) {
  const keys = new WeakMap<File, string>()

  const upload = async (
    kind: ItemKind,
    file: File,
    fields: Readonly<Record<string, string>>,
    icon: File | null = null,
  ): Promise<InventoryItem> => {
    const key = keys.get(file) ?? newKey()
    keys.set(file, key)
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
      keys.delete(file)
      return result.item
    } catch (error) {
      if (!outcomeUncertain(error)) keys.delete(file)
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
      ),
  }
  return api
}
