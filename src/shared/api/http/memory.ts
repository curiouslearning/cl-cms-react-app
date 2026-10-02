/** What the HTTP client remembers between calls, to answer synchronous `CmsApi` members (research §R6). */
export interface ClientMemory {
  /** The PUBLIC bucket's base URL, from the last delivery status. */
  publicBaseUrl: string | null
  /** Each manifest's public URL, from the last manifest answer that included it. */
  readonly manifestUrls: Map<string, string>
}

export function createClientMemory(): ClientMemory {
  return { publicBaseUrl: null, manifestUrls: new Map() }
}
