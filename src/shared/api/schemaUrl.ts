/**
 * Where an app serves its content schema (amended contract §4, schema discovery): `content-schema.json` resolved
 * against the app's URL without its query, hash and userinfo. A last path segment that contains a `.` (a file such as
 * `index.html`) is dropped; otherwise a `/` is added when the path doesn't end with one. Since spec 013 it is used only
 * by the builder's one-time import from the app URL (contract v5 §4), which the admin starts; creating or editing an
 * app never loads a schema. The app rules also use it to check that a URL is absolute http(s). `null` when `appUrl`
 * isn't an absolute http(s) URL.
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
