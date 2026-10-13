import { buildLaunchUrl, publicContentUrl } from './launchUrl'

const ORIGIN = 'https://cms.example.org'

describe('publicContentUrl (spec 008, research R3)', () => {
  it('appends /api/public/contents/<id> to an absolute API base', () => {
    expect(publicContentUrl('https://cms-api.example.org', 'c-1', ORIGIN)).toBe('https://cms-api.example.org/api/public/contents/c-1')
  })

  it('is absolute when the API base is empty (same origin, as with the development proxy)', () => {
    expect(publicContentUrl('', 'c-1', 'http://localhost:5173')).toBe('http://localhost:5173/api/public/contents/c-1')
  })

  it('is absolute when the API base is a path on the CMS’s origin', () => {
    expect(publicContentUrl('/cms-api', 'c-1', ORIGIN)).toBe('https://cms.example.org/cms-api/api/public/contents/c-1')
  })

  it('keeps a path in an absolute API base', () => {
    expect(publicContentUrl('https://example.org/cms', 'c-1', ORIGIN)).toBe('https://example.org/cms/api/public/contents/c-1')
  })

  it('encodes the content id as one path segment', () => {
    expect(publicContentUrl('', 'a/b c', ORIGIN)).toBe('https://cms.example.org/api/public/contents/a%2Fb%20c')
  })
})

describe('buildLaunchUrl (spec 008, US5)', () => {
  it('adds ?content=<URL-encoded absolute public content URL> to an app URL without a query', () => {
    expect(
      buildLaunchUrl({ appUrl: 'http://localhost:8080/', apiBaseUrl: 'https://api.example.org', contentId: 'c-1', origin: ORIGIN }),
    ).toBe('http://localhost:8080/?content=https%3A%2F%2Fapi.example.org%2Fapi%2Fpublic%2Fcontents%2Fc-1')
  })

  it('appends &content= when the app URL already has a query, keeping its parameters', () => {
    expect(
      buildLaunchUrl({ appUrl: 'https://ftm.example.org/play?cr_lang=en&cr_user_id=7', apiBaseUrl: '', contentId: 'c-1', origin: ORIGIN }),
    ).toBe('https://ftm.example.org/play?cr_lang=en&cr_user_id=7&content=https%3A%2F%2Fcms.example.org%2Fapi%2Fpublic%2Fcontents%2Fc-1')
  })

  it('resolves a relative API base against the CMS’s origin, so the app gets an absolute address', () => {
    const url = new URL(buildLaunchUrl({ appUrl: 'http://localhost:8080/', apiBaseUrl: '', contentId: 'c-1', origin: 'http://localhost:5173' }))
    expect(url.searchParams.get('content')).toBe('http://localhost:5173/api/public/contents/c-1')
  })

  it('round-trips a content id that needs encoding', () => {
    const url = new URL(buildLaunchUrl({ appUrl: 'http://localhost:8080/', apiBaseUrl: '', contentId: 'x&y=z', origin: ORIGIN }))
    expect(url.searchParams.get('content')).toBe('https://cms.example.org/api/public/contents/x%26y%3Dz')
    expect([...url.searchParams.keys()]).toEqual(['content'])
  })
})
