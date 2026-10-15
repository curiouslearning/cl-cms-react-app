/**
 * Where an app serves its content schema (amended contract §4, schema discovery): `content-schema.json` resolved
 * against the app's URL without its query, hash and userinfo. A last path segment that contains a `.` (a file such as
 * `index.html`) is dropped; otherwise a `/` is added when the path doesn't end with one. The API derives the same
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
  base.username = ''
  base.password = ''
  const segments = base.pathname.split('/')
  const last = segments.at(-1) ?? ''
  if (last.includes('.')) base.pathname = `${segments.slice(0, -1).join('/')}/`
  else if (!base.pathname.endsWith('/')) base.pathname = `${base.pathname}/`
  return new URL('content-schema.json', base).href
}

/** Whether an absolute URL carries a username or password, which the API refuses for an app (amended §4). */
export function hasUserinfo(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.username !== '' || parsed.password !== ''
  } catch {
    return false
  }
}
