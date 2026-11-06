/** A content's page at the schema revision of the version that uses the item (the content page's `?schemaRevision=`). */
export const contentHref = (appId: string, contentId: string, schemaRevision?: number): string =>
  `/apps/${encodeURIComponent(appId)}/contents/${encodeURIComponent(contentId)}${schemaRevision === undefined ? '' : `?schemaRevision=${String(schemaRevision)}`}`
