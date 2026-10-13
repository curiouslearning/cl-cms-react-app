/**
 * A picked file's text (UTF-8). `FileReader` rather than `Blob.text()`, which jsdom (the test environment) lacks;
 * both behave the same in browsers.
 */
export function fileText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error ?? new Error('The file could not be read'))
    reader.readAsText(file)
  })
}
