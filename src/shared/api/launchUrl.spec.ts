import { buildLaunchUrl } from './launchUrl'

const PUBLIC = 'https://cms-api.example.org/api/public/contents/50000000-0000-4000-8000-000000000001'
const ENCODED = encodeURIComponent(PUBLIC)

describe('buildLaunchUrl (spec 008, amended contract; US5)', () => {
  it('sets content=<publicUrl> on an app URL without a query (scenario 1)', () => {
    expect(buildLaunchUrl('http://localhost:8080/', PUBLIC)).toBe(`http://localhost:8080/?content=${ENCODED}`)
  })

  it('keeps the existing parameters (scenario 2)', () => {
    expect(buildLaunchUrl('https://ftm.example.org/play?cr_lang=en&cr_user_id=7', PUBLIC)).toBe(
      `https://ftm.example.org/play?cr_lang=en&cr_user_id=7&content=${ENCODED}`,
    )
  })

  it('keeps the hash at the end (scenario 3)', () => {
    const url = buildLaunchUrl('https://ftm.example.org/play?cr_lang=en#start', PUBLIC)
    expect(url).toBe(`https://ftm.example.org/play?cr_lang=en&content=${ENCODED}#start`)
    expect(new URL(url).hash).toBe('#start')
  })

  it('replaces an existing content parameter', () => {
    const url = new URL(buildLaunchUrl('https://ftm.example.org/?content=old', PUBLIC))
    expect(url.searchParams.getAll('content')).toEqual([PUBLIC])
  })

  it('round-trips a public address that needs encoding', () => {
    const odd = 'https://x.org/api/public/contents/a&b=c d#e'
    expect(new URL(buildLaunchUrl('http://localhost:8080/', odd)).searchParams.get('content')).toBe(odd)
  })
})
