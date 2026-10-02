/**
 * Reloads the page, fetching the current `index.html` and chunk names. `target` exists for tests: jsdom does not
 * implement navigation, and its `window.location` cannot be replaced.
 */
export function reloadPage(target: Pick<Location, 'reload'> = window.location): void {
  target.reload()
}
