import { fileText } from './fileText'

describe('fileText', () => {
  it('reads a file as UTF-8 text', async () => {
    await expect(fileText(new File(['{"a":"ü"}'], 'a.json'))).resolves.toBe('{"a":"ü"}')
  })
})
