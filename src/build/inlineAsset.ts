/**
 * The build's inline rule (`build.assetsInlineLimit` in `vite.config.ts`; spec 112, review fix 1). Font files are never
 * inlined: Vite would embed the font packages' small subsets (under its 4 kB limit) as base64 in the start-up
 * stylesheet, which blocks the first paint, although a browser downloads a subset only when a page uses its characters.
 * Every other asset is left to Vite's default limit (`undefined`).
 *
 * Plain, erasable TypeScript with no imports, so `vite.config.ts` loads it and Jest tests it.
 */
export function inlineAsset(filePath: string): false | undefined {
  return /\.woff2?$/i.test(filePath) ? false : undefined
}
