// The JSON tab's text (spec 008, research R18). Apart from contentRules so the editor's lazy chunk carries it.
export type ParsedDocument = { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly problem: string }

/** The document typed in the JSON editor, or the parser's reason it isn't JSON (US4 scenario 9). */
export function parseDocument(text: string): ParsedDocument {
  try {
    const value: unknown = JSON.parse(text)
    return { ok: true, value }
  } catch (error) {
    return { ok: false, problem: `The document isn't valid JSON: ${error instanceof Error ? error.message : String(error)}` }
  }
}
