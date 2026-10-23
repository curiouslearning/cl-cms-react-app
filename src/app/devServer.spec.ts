import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Local ports (spec 013, FR-019; contract §12): the CMS block is 5710–5719; the standalone API listens on 5713. */
const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8')

describe('local development ports (contract §12)', () => {
  const config = read('vite.config.ts')

  it('serves the dev server on port 5712 and fails instead of moving when it is busy', () => {
    expect(config).toMatch(/export const DEV_SERVER_PORT = 5712\b/)
    expect(config).toMatch(/server: \{ port: DEV_SERVER_PORT, strictPort: true, proxy \}/)
  })

  it('forwards /api and /health to the API on port 5713 unless CMS_API_PROXY_TARGET says otherwise', () => {
    expect(config).toMatch(/export const DEFAULT_API_PROXY_TARGET = 'http:\/\/localhost:5713'/)
    expect(config).toMatch(/env\['CMS_API_PROXY_TARGET'\] \|\| DEFAULT_API_PROXY_TARGET/)
    expect(read('.env.example')).toMatch(/^CMS_API_PROXY_TARGET=http:\/\/localhost:5713$/m)
  })
})
