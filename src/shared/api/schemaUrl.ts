/**
 * Where an app serves its content schema (contract v2 §4, schema discovery): `content-schema.json` resolved against the
 * app's URL without its query and hash, with a `/` added to the path when it has none. The API derives the same
 * address (`App.schemaUrl`); the app form uses this to show where a save will load the schema from. `null` when
 * `appUrl` isn't an absolute http(s) URL.
 */
export function schemaUrlFor(appUrl: string): string | null {
  let base: URL
  try {
    base = new URL(appUrl)
  } catch {
    return null
  }
  if (base.protocol !== 'http:' && base.protocol !== 'https:') return null
  base.search = ''
  base.hash = ''
  if (!base.pathname.endsWith('/')) base.pathname = `${base.pathname}/`
  return new URL('content-schema.json', base).href
}
