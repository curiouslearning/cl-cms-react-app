/**
 * Launch addresses (spec 008, research R3). Pure functions, so the one formula both API implementations use is tested
 * without a browser.
 */

/**
 * The absolute address of a content's public document: `<API base>/api/public/contents/<id>`. A relative base (`''`
 * for same origin, as with the development proxy, or a path such as `/cms-api`) is resolved against `origin` (the
 * CMS's own `window.location.origin`), so an app in another tab or origin can fetch it.
 */
export function publicContentUrl(apiBaseUrl: string, contentId: string, origin: string): string {
  return new URL(`${apiBaseUrl}/api/public/contents/${encodeURIComponent(contentId)}`, origin).href
}

export interface LaunchUrlInput {
  /** The app's URL, as saved. */
  readonly appUrl: string
  /** The API's base URL without a trailing slash (`createApi` strips it); `''` = the CMS's own origin. */
  readonly apiBaseUrl: string
  readonly contentId: string
  /** The CMS's origin, to resolve a relative `apiBaseUrl`. */
  readonly origin: string
}

/**
 * The address that opens the app with a content: the app's URL plus `content=<URL-encoded public content URL>`,
 * joined with `&` when the URL already has a query, else `?` (the contract's formula).
 */
export function buildLaunchUrl({ appUrl, apiBaseUrl, contentId, origin }: LaunchUrlInput): string {
  const separator = appUrl.includes('?') ? '&' : '?'
  return `${appUrl}${separator}content=${encodeURIComponent(publicContentUrl(apiBaseUrl, contentId, origin))}`
}
