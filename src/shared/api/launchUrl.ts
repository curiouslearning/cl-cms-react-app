/**
 * The address that opens an app with a content (spec 008, amended contract; research R3): the app's URL with its
 * `content` search parameter set to the content's `publicUrl`, as the API gave it. Other parameters and the hash are
 * kept; an existing `content` is replaced. The frontend never builds the public address itself.
 */
export function buildLaunchUrl(appUrl: string, publicUrl: string): string {
  const url = new URL(appUrl)
  url.searchParams.set('content', publicUrl)
  return url.href
}
