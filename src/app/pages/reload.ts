/**
 * Reloads the page, fetching the current `index.html` and chunk names. It takes no parameters on purpose: passed
 * straight to `onClick`, an optional parameter would receive the click event (QA, T054).
 */
export function reloadPage(): void {
  window.location.reload()
}
