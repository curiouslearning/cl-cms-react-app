import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { CurrentLanguageProvider, LANGUAGE_KEY } from '@/features/current-language'
import { ApiError, type CmsApi, type LanguageAssets } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderRoute } from '@/test/render'

import { LANGUAGE_ASSETS_PATH } from '../model/requirements'
import { LanguageAssetsPage } from './LanguageAssetsPage'

const ENGLISH: LanguageAssets = {
  langCode: 'en',
  published: true,
  assets: [
    { key: 'en.grapheme.a', type: 'grapheme', size: 1300 },
    { key: 'en.grapheme.q', type: 'grapheme', size: 0 },
    { key: 'en.word.cat', type: 'word', size: null },
  ],
  estimate: { bytes: 1300, unknownSizes: 1, note: 'Library assets only. Audio with no library type stays in the language packs.' },
  apps: [
    {
      appId: 'ftm::en',
      engine: 'ftm',
      book: null,
      title: 'Feed The Monster',
      status: 'blocking',
      message: null,
      rules: [
        {
          key: 'letters',
          label: 'Letters with their sounds',
          assetType: 'grapheme',
          needed: 2,
          matching: 2,
          passing: 1,
          short: 1,
          status: 'blocking',
          note: null,
          failing: [{ key: 'en.grapheme.q', text: 'q', failed: [{ type: 'audioRequired', severity: 'blocking', measured: null }] }],
        },
      ],
    },
    { appId: 'crwp:the-cat::en', engine: 'crwp', book: 'the-cat', title: 'The Cat', status: 'check-failed', message: 'Unknown book', rules: [] },
    { appId: 'crwp:my-family::en', engine: 'crwp', book: 'my-family', title: 'My Family', status: 'no-requirements', message: null, rules: [] },
  ],
}

/** The mock API, with the language asset set answered by `answer`. */
const withAnswer = (answer: (code: string) => Promise<LanguageAssets>) => {
  const mock = createMockApi({ signedInAs: 'user' })
  const calls: string[] = []
  const api: CmsApi = {
    ...mock.api,
    requirements: {
      ...mock.api.requirements,
      languageAssets: (code) => {
        calls.push(code)
        return answer(code)
      },
    },
  }
  return { api, controls: mock.controls, calls }
}

/** The page as the signed-in shell has it: inside the header language's provider. */
const page = (
  <CurrentLanguageProvider>
    <LanguageAssetsPage />
  </CurrentLanguageProvider>
)

const render = (url: string, answer: (code: string) => Promise<LanguageAssets> = () => Promise.resolve(ENGLISH)) => {
  const { api, controls, calls } = withAnswer(answer)
  return { ...renderRoute(page, { path: LANGUAGE_ASSETS_PATH, url, role: 'user', api, controls }), calls }
}

describe('LanguageAssetsPage (CLT-130)', () => {
  afterEach(() => window.localStorage.clear())

  it("shows the language's download estimate, and says what it leaves out", async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=en`)
    expect(await screen.findByText('3 assets, about 1.3 KB to download')).toBeInTheDocument()
    expect(screen.getByText(/1 asset has no known size yet/)).toBeInTheDocument()
    expect(screen.getByText(/Audio with no library type stays in the language packs/)).toBeInTheDocument()
    expect(screen.getByText(/It informs only: it never blocks Publish/)).toBeInTheDocument()
  })

  it('counts several unknown sizes in the plural (CLT-130 QA)', async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=en`, () => Promise.resolve({ ...ENGLISH, estimate: { ...ENGLISH.estimate, unknownSizes: 2 } }))
    expect(await screen.findByText(/^2 assets have no known size yet/)).toBeInTheDocument()
  })

  it("shows each published app's check, with the failing items behind a toggle", async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=en`)
    const ftm = within(await screen.findByRole('region', { name: 'Feed The Monster' }))
    expect(ftm.getByText('ftm::en')).toBeInTheDocument()
    // The app's own status, and its one rule's.
    expect(ftm.getAllByText('blocking')).toHaveLength(2)
    const row = within(ftm.getByRole('row', { name: /Letters with their sounds/ }))
    expect(row.getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
      'Letters with their sounds',
      'Letters',
      '2',
      '2',
      '1',
      '1',
      'blocking',
      'Show 1',
    ])
    await userEvent.click(row.getByRole('button', { name: 'Show 1 failing item: Letters with their sounds' }))
    expect(ftm.getByText('en.grapheme.q')).toBeInTheDocument()
    expect(ftm.getByText(/no recording \(blocking\)/)).toBeInTheDocument()
    expect(row.getByRole('button', { name: 'Hide 1 failing item: Letters with their sounds' })).toHaveAttribute('aria-expanded', 'true')
  })

  it("shows a failing item's text in the language's own direction (CLT-130 review #12)", async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=en`)
    const ftm = within(await screen.findByRole('region', { name: 'Feed The Monster' }))
    await userEvent.click(ftm.getByRole('button', { name: /^Show 1 failing item/ }))
    const text = ftm.getByText('q')
    expect(text.tagName).toBe('BDI')
    expect(text).toHaveAttribute('lang', 'en')
    expect(text).toHaveAttribute('dir', 'auto')
  })

  it('links back to the activity library, where it is reached from (Git Issue #75)', async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=hi`)
    await screen.findByRole('region', { name: 'Assets (3)' })
    expect(screen.getByRole('link', { name: 'Back to the activity library' })).toHaveAttribute('href', '/activity-library')
    expect(screen.queryByRole('link', { name: 'Asset requirements' })).not.toBeInTheDocument()
  })

  it("says when an app's check couldn't run, and when neither a book app's game nor its book has a list", async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=en`)
    const cat = within(await screen.findByRole('region', { name: 'The Cat' }))
    expect(cat.getByText(/The check couldn't run: Unknown book/)).toBeInTheDocument()
    const family = within(screen.getByRole('region', { name: 'My Family' }))
    expect(family.getByText('Neither the game nor this book has a requirements list in use yet, so nothing is checked.')).toBeInTheDocument()
  })

  it("says when a game app's game has no list (CLT-130 QA)", async () => {
    const game: LanguageAssets['apps'][number] = { appId: 'ftm::en', engine: 'ftm', book: null, title: 'Feed The Monster', status: 'no-requirements', message: null, rules: [] }
    render(`${LANGUAGE_ASSETS_PATH}?language=en`, () => Promise.resolve({ ...ENGLISH, apps: [game] }))
    const ftm = within(await screen.findByRole('region', { name: 'Feed The Monster' }))
    expect(ftm.getByText("This app's game has no requirements list in use yet, so nothing is checked.")).toBeInTheDocument()
  })

  it('says Publish ships the language when it does (CLT-130 review #8)', async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=en`)
    expect(await screen.findByText('Publish ships this language: its file lists this set.')).toBeInTheDocument()
    expect(screen.queryByText(/Publish doesn't ship this language/)).not.toBeInTheDocument()
  })

  it("says Publish doesn't ship a language that isn't Active or has no published app (CLT-130 review #8)", async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=en`, () => Promise.resolve({ ...ENGLISH, published: false }))
    expect(await screen.findByText(/Publish doesn't ship this language now/)).toBeInTheDocument()
    expect(screen.queryByText('Publish ships this language: its file lists this set.')).not.toBeInTheDocument()
  })

  it('lists every asset by key, with its type and size', async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=en`)
    const list = within(await screen.findByRole('region', { name: 'Assets (3)' }))
    const rows = list.getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell').map((cell) => cell.textContent))).toEqual([
      ['en.grapheme.a', 'Letters', '1.3 KB'],
      ['en.grapheme.q', 'Letters', '0 B'],
      ['en.word.cat', 'Words', 'unknown'],
    ])
  })

  it("starts with the header's language when the link names none", async () => {
    // Hindi, not the mock's first and default language, so the header's choice is what the page asks for.
    window.localStorage.setItem(LANGUAGE_KEY, 'hi')
    const { calls } = render(LANGUAGE_ASSETS_PATH)
    await screen.findByRole('region', { name: 'Assets (3)' })
    expect(calls).toEqual(['hi'])
    expect(screen.getByLabelText('Language to check')).toHaveValue('hi')
  })

  it.each([
    ['a book', '&engine=word-garden&book=the-fox', '/activity-library?engine=word-garden&book=the-fox&language=hi'],
    ['a game', '&engine=feed-the-monster', '/activity-library?engine=feed-the-monster&language=hi'],
  ])('leads back to the language tier of %s it was reached from (Git Issue #75, review)', async (_, from, back) => {
    render(`${LANGUAGE_ASSETS_PATH}?language=hi${from}`)
    await screen.findByRole('region', { name: 'Assets (3)' })
    expect(screen.getByRole('link', { name: 'Back to the activity library' })).toHaveAttribute('href', back)
  })

  it.each([
    ['nothing', '', '/activity-library'],
    ['the game and book it came from', '&engine=word-garden&book=the-fox', '/activity-library?engine=word-garden&book=the-fox'],
  ])('points to "Check a language" on the activity library (at %s), to check the language against one game (Git Issue #75, review)', async (_, from, href) => {
    render(`${LANGUAGE_ASSETS_PATH}?language=hi${from}`)
    await screen.findByRole('region', { name: 'Assets (3)' })
    const pointer = screen.getByRole('link', { name: '“Check a language” on the activity library' })
    expect(pointer).toHaveAttribute('href', href)
    expect(pointer.parentElement).toHaveTextContent(
      'To check this language against one game or book, also one it has no versions of yet, use “Check a language” on the activity library.',
    )
  })

  it('keeps the game and the book when another language is picked, and leads back to that language', async () => {
    const { router } = render(`${LANGUAGE_ASSETS_PATH}?language=en&engine=word-garden&book=the-fox`)
    await screen.findByRole('region', { name: 'Assets (3)' })
    await userEvent.selectOptions(screen.getByLabelText('Language to check'), 'hi')
    expect(router.state.location.search).toBe('?language=hi&engine=word-garden&book=the-fox')
    expect(screen.getByRole('link', { name: 'Back to the activity library' })).toHaveAttribute(
      'href',
      '/activity-library?engine=word-garden&book=the-fox&language=hi',
    )
  })

  it('asks for another language when one is picked, and keeps it in the URL', async () => {
    const { calls, router } = render(`${LANGUAGE_ASSETS_PATH}?language=en`)
    await screen.findByRole('region', { name: 'Assets (3)' })
    await userEvent.selectOptions(screen.getByLabelText('Language to check'), 'hi')
    expect(calls).toEqual(['en', 'hi'])
    expect(router.state.location.search).toBe('?language=hi')
  })

  it("still offers a link's language that isn't one to pick (CLT-130 QA)", async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=zz`)
    await screen.findByRole('region', { name: 'Assets (3)' })
    expect(screen.getByLabelText('Language to check')).toHaveValue('zz')
    expect(screen.getByRole('option', { name: 'zz' })).toBeInTheDocument()
  })

  it("shows the API's error for an unknown language", async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=xx`, () => Promise.reject(new ApiError('Unknown language "xx"', 404, { code: 'NOT_FOUND' })))
    expect(await screen.findByText(/Unknown language "xx"/)).toBeInTheDocument()
  })

  it('says so when the language publishes no app', async () => {
    render(`${LANGUAGE_ASSETS_PATH}?language=en`, () => Promise.resolve({ ...ENGLISH, published: false, assets: [], estimate: { ...ENGLISH.estimate, bytes: 0, unknownSizes: 0 }, apps: [] }))
    expect(await screen.findByText(/publishes no app yet/)).toBeInTheDocument()
    expect(screen.getByText('0 assets, about 0 B to download')).toBeInTheDocument()
    expect(screen.getByText(/Publish doesn't ship this language now/)).toBeInTheDocument()
  })

  it('has no accessibility violations, with the failing items open too', async () => {
    const { container } = render(`${LANGUAGE_ASSETS_PATH}?language=en`)
    await screen.findByRole('region', { name: 'Assets (3)' })
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(screen.getByRole('button', { name: /^Show 1 failing item/ }))
    expect(await axe(container)).toHaveNoViolations()
  })
})
