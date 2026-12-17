import { ThemeProvider } from '@mui/material/styles'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { theme } from '@/app/theme'
import { ApiProvider, type CmsApi, type Grapheme, type JsonObject, type Word } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { ftmSchemaWithSources } from '@/test/ftmSchemaWithSources'

import type { CmsSource } from '../model/cmsSources'
import { CmsOptionsNote, CmsOptionsProvider } from './cmsOptions'
import { useCmsOptions } from './cmsOptionsContext'

/** Shows what a field sees: the state, and the options for `sources` when ready. */
function Probe({ sources = ['grapheme', 'word'] }: { readonly sources?: readonly CmsSource[] }) {
  const state = useCmsOptions()
  return (
    <output aria-label="Options">
      {state.status}
      {state.status === 'ready' ? `: ${state.catalog.options(sources).map((o) => o.value).join(',')}` : ''}
    </output>
  )
}

interface SetupProps {
  readonly api: CmsApi
  readonly langCode: string
  readonly schema?: JsonObject
  readonly probes?: number
}

function Tree({ api, langCode, schema = ftmSchemaWithSources, probes = 1 }: SetupProps) {
  return (
    <ThemeProvider theme={theme}>
      <ApiProvider api={api}>
        <CmsOptionsProvider schema={schema} langCode={langCode}>
          <CmsOptionsNote />
          {Array.from({ length: probes }, (_, i) => (
            <Probe key={i} />
          ))}
        </CmsOptionsProvider>
      </ApiProvider>
    </ThemeProvider>
  )
}

function setup(props: Omit<SetupProps, 'api'>) {
  const { api } = createMockApi({ signedInAs: 'user' })
  const graphemes = jest.spyOn(api.graphemes, 'list')
  const words = jest.spyOn(api.words, 'list')
  const view = render(<Tree api={api} {...props} />)
  const rerender = (next: Omit<SetupProps, 'api'>) => view.rerender(<Tree api={api} {...next} />)
  return { api, graphemes, words, rerender, view }
}

const options = () => screen.getAllByRole('status', { name: 'Options' })

/** A promise settled by the test. */
function deferred<T>() {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

describe('CmsOptionsProvider: the CMS’s options, once per language (spec 009, US1)', () => {
  it('loads the language’s graphemes and words once, however many fields use them (scenario 7, SC-002)', async () => {
    const { graphemes, words } = setup({ langCode: 'en', probes: 40 })
    expect(options()[0]).toHaveTextContent('loading')
    expect(await screen.findAllByText(/^ready: a,b,c/)).toHaveLength(40)
    expect(options()[0]).toHaveTextContent(/,cat,dog,map$/)
    expect(graphemes).toHaveBeenCalledTimes(1)
    expect(graphemes).toHaveBeenCalledWith('en')
    expect(words).toHaveBeenCalledTimes(1)
  })

  it('reloads when the language changes, and reuses a language chosen again (scenarios 6, 7)', async () => {
    const { graphemes, words, rerender } = setup({ langCode: 'en' })
    await screen.findByText(/^ready: a,/)
    rerender({ langCode: 'sw' })
    await waitFor(() => expect(options()[0]).toHaveTextContent(/^ready:$/))
    expect(graphemes).toHaveBeenLastCalledWith('sw')
    rerender({ langCode: 'en' })
    expect(await screen.findByText(/^ready: a,/)).toBeInTheDocument()
    expect(graphemes).toHaveBeenCalledTimes(2)
    expect(words).toHaveBeenCalledTimes(2)
  })

  it('uses only the current language’s answer when an older one arrives late (edge case)', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const slow = deferred<Grapheme[]>()
    const real = api.graphemes.list.bind(api.graphemes)
    jest.spyOn(api.graphemes, 'list').mockImplementation((lang) => (lang === 'en' ? slow.promise : real(lang)))
    jest.spyOn(api.words, 'list').mockResolvedValue([])
    const view = render(<Tree api={api} langCode="en" />)
    view.rerender(<Tree api={api} langCode="sw" />)
    await waitFor(() => expect(options()[0]).toHaveTextContent(/^ready:$/))
    slow.resolve(await real('en'))
    await new Promise((r) => setTimeout(r, 0))
    expect(options()[0]).toHaveTextContent(/^ready:$/)
  })

  it('uses a language’s pending first load when it is chosen again meanwhile (QA round 1)', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const slow = deferred<Grapheme[]>()
    const real = api.graphemes.list.bind(api.graphemes)
    const graphemes = jest.spyOn(api.graphemes, 'list').mockImplementation((lang) => (lang === 'en' ? slow.promise : real(lang)))
    const view = render(<Tree api={api} langCode="en" />)
    view.rerender(<Tree api={api} langCode="sw" />)
    await waitFor(() => expect(options()[0]).toHaveTextContent(/^ready:$/))
    view.rerender(<Tree api={api} langCode="en" />)
    expect(options()[0]).toHaveTextContent('loading')
    slow.resolve(await real('en'))
    expect(await screen.findByText(/^ready: a,/)).toBeInTheDocument()
    expect(graphemes.mock.calls.map(([lang]) => lang)).toEqual(['en', 'sw'])
  })

  it('reports a failed graphemes list even when the words list loads, and Retry loads both (QA round 1)', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const graphemes = jest.spyOn(api.graphemes, 'list').mockRejectedValueOnce(new Error('Graphemes unavailable'))
    const words = jest.spyOn(api.words, 'list')
    render(<Tree api={api} langCode="en" />)
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the CMS's items: Graphemes unavailable.")
    expect(options()[0]).toHaveTextContent('error')
    expect(words).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText(/^ready: a,/)).toBeInTheDocument()
    expect(graphemes).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('requests nothing for a schema without annotations', async () => {
    const plain: JsonObject = { 'x-schema-version': '1', type: 'object', properties: { a: { type: 'string' } } }
    const { graphemes, words } = setup({ langCode: 'en', schema: plain })
    expect(options()[0]).toHaveTextContent('off')
    await new Promise((r) => setTimeout(r, 0))
    expect(graphemes).not.toHaveBeenCalled()
    expect(words).not.toHaveBeenCalled()
  })

  it('requests only the lists the annotations need', async () => {
    const wordsOnly: JsonObject = { 'x-schema-version': '1', type: 'object', properties: { a: { type: 'string', 'x-cms-source': 'word' } } }
    const { graphemes, words } = setup({ langCode: 'en', schema: wordsOnly })
    expect(await screen.findByText(/^ready: /)).toBeInTheDocument()
    expect(graphemes).not.toHaveBeenCalled()
    expect(words).toHaveBeenCalledTimes(1)
  })

  it('requests nothing for a read-only editor: contributors get plain values (scenario 17)', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const graphemes = jest.spyOn(api.graphemes, 'list')
    render(
      <ApiProvider api={api}>
        <CmsOptionsProvider schema={ftmSchemaWithSources} langCode="en" readOnly>
          <Probe />
        </CmsOptionsProvider>
      </ApiProvider>,
    )
    expect(options()[0]).toHaveTextContent('off')
    await new Promise((r) => setTimeout(r, 0))
    expect(graphemes).not.toHaveBeenCalled()
  })

  it('says to choose the content language first, and requests nothing (scenario 10)', async () => {
    const { graphemes } = setup({ langCode: '' })
    expect(options()[0]).toHaveTextContent('no-language')
    expect(screen.getByRole('note')).toHaveTextContent(
      'Choose the content language to pick the CMS’s items.',
    )
    expect(graphemes).not.toHaveBeenCalled()
  })

  it('says when the lists can’t be loaded and loads them again on Retry (scenario 11)', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const list = jest.spyOn(api.words, 'list').mockRejectedValueOnce(new Error('Server unavailable'))
    const { container } = render(<Tree api={api} langCode="en" />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      "Couldn't load the CMS's items: Server unavailable. Fields with suggestions accept any text meanwhile.",
    )
    expect(options()[0]).toHaveTextContent('error')
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText(/^ready: a,/)).toBeInTheDocument()
    expect(list).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('promises no free text when only reference fields wait for the lists: they stay disabled (review of #114)', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    jest.spyOn(api.graphemes, 'list').mockRejectedValueOnce(new Error('Server unavailable'))
    const refsOnly: JsonObject = { type: 'object', properties: { Letter: { type: 'object', 'x-cms-ref': ['grapheme'] } } }
    render(<Tree api={api} langCode="en" schema={refsOnly} />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/^Couldn't load the CMS's items: Server unavailable\.$/)
  })

  it('builds preview addresses from the API’s own audio addresses', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const word: Word = { ...(await api.words.get(seedIds.word('cat'))), hasAudio: true, publicAudioUrl: 'https://x.org/w/audio' }
    jest.spyOn(api.words, 'list').mockResolvedValue([word])
    jest.spyOn(api.graphemes, 'list').mockResolvedValue([])
    jest.spyOn(api.words, 'audioUrl').mockReturnValue('cms-audio')
    function Preview() {
      const state = useCmsOptions()
      return <output aria-label="Preview">{state.status === 'ready' ? state.catalog.options(['audio'])[0]?.previewUrl : ''}</output>
    }
    render(
      <ApiProvider api={api}>
        <CmsOptionsProvider schema={ftmSchemaWithSources} langCode="en">
          <Preview />
        </CmsOptionsProvider>
      </ApiProvider>,
    )
    expect(await screen.findByText('cms-audio')).toBeInTheDocument()
    expect(api.words.audioUrl).toHaveBeenCalledWith(seedIds.word('cat'), word.updatedAt)
  })

  describe('syllables and sentences for reference fields (Git Issue 114)', () => {
    const refSchema = (kinds: readonly string[]): JsonObject => ({ type: 'object', properties: { Line: { type: 'object', 'x-cms-ref': [...kinds] } } })
    function Refs({ kinds }: { readonly kinds: readonly ('syllable' | 'sentence' | 'grapheme')[] }) {
      const state = useCmsOptions()
      return <output aria-label="Refs">{state.status === 'ready' ? `ready: ${state.catalog.references(kinds).map((o) => `${o.group}/${o.label}/${o.previewUrl ?? '-'}`).join(',')}` : state.status}</output>
    }
    function load(kinds: readonly ('syllable' | 'sentence' | 'grapheme')[]) {
      const { api } = createMockApi({ signedInAs: 'user' })
      const spies = {
        graphemes: jest.spyOn(api.graphemes, 'list'),
        words: jest.spyOn(api.words, 'list'),
        syllables: jest.spyOn(api.syllables, 'list'),
        sentences: jest.spyOn(api.sentences, 'list'),
      }
      render(
        <ApiProvider api={api}>
          <CmsOptionsProvider schema={refSchema(kinds)} langCode="en">
            <Refs kinds={kinds} />
          </CmsOptionsProvider>
        </ApiProvider>,
      )
      return spies
    }

    it('loads the language’s syllables and sentences once for a schema that allows them, and offers them grouped', async () => {
      const { graphemes, words, syllables, sentences } = load(['syllable', 'sentence'])
      expect(await screen.findByText(/^ready: /)).toHaveTextContent(
        'ready: Syllables/ca/-,Syllables/do/-,Syllables/ma/-,Sentences/The cat sat./-,Sentences/Where is the dog?/-',
      )
      expect(syllables).toHaveBeenCalledWith('en')
      expect(sentences).toHaveBeenCalledWith('en')
      expect(syllables).toHaveBeenCalledTimes(1)
      expect(sentences).toHaveBeenCalledTimes(1)
      expect(graphemes).not.toHaveBeenCalled()
      expect(words).not.toHaveBeenCalled()
    })

    it('asks for neither list when no reference allows them', async () => {
      const graphemeOnly = load(['grapheme'])
      expect(await screen.findByText(/^ready: /)).toBeInTheDocument()
      expect(graphemeOnly.syllables).not.toHaveBeenCalled()
      expect(graphemeOnly.sentences).not.toHaveBeenCalled()
    })

    it.each(['syllables', 'sentences'] as const)('says when the %s list can’t be loaded, and Retry loads it (review of #114)', async (list) => {
      const { api } = createMockApi({ signedInAs: 'user' })
      const failing = jest.spyOn(api[list], 'list').mockRejectedValueOnce(new Error('Server unavailable'))
      render(
        <ThemeProvider theme={theme}>
          <ApiProvider api={api}>
            <CmsOptionsProvider schema={refSchema(['syllable', 'sentence'])} langCode="en">
              <CmsOptionsNote />
              <Refs kinds={['syllable', 'sentence']} />
            </CmsOptionsProvider>
          </ApiProvider>
        </ThemeProvider>,
      )
      expect(await screen.findByRole('alert')).toHaveTextContent(/^Couldn't load the CMS's items: Server unavailable\.$/)
      expect(screen.getByRole('status', { name: 'Refs' })).toHaveTextContent('error')
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
      expect(await screen.findByText(/^ready: Syllables\/ca/)).toBeInTheDocument()
      expect(failing).toHaveBeenCalledTimes(2)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('gives a recorded syllable the CMS’s own audio address as its preview', async () => {
      const { api } = createMockApi({ signedInAs: 'user' })
      const [ca] = await api.syllables.list('en')
      if (!ca) throw new Error('no seed')
      jest.spyOn(api.syllables, 'list').mockResolvedValue([{ ...ca, hasAudio: true }])
      jest.spyOn(api.syllables, 'audioUrl').mockReturnValue('cms-syllable-audio')
      render(
        <ApiProvider api={api}>
          <CmsOptionsProvider schema={refSchema(['syllable'])} langCode="en">
            <Refs kinds={['syllable']} />
          </CmsOptionsProvider>
        </ApiProvider>,
      )
      expect(await screen.findByText('ready: Syllables/ca/cms-syllable-audio')).toBeInTheDocument()
      expect(api.syllables.audioUrl).toHaveBeenCalledWith(ca.id, ca.updatedAt)
    })
  })
})
