import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { useState } from 'react'

import { theme } from '@/app/theme'
import type { JsonObject, ValidationIssue } from '@/shared/api'
import ftmEnglishStarter from '@/shared/api/mock/fixtures/ftm-english-starter.json'
import ftmContentSchema from '@/shared/api/mock/fixtures/ftm-content-schema.json'
import { ThemeProvider } from '@mui/material/styles'

import { ApiProvider } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import * as cmsSources from '../model/cmsSources'
import { CmsOptionsProvider } from './cmsOptions'
import { DocumentForm, type ProblemSnapshot } from './DocumentForm'
import { createFormValidator } from './schemaTools'

// Every test here renders a whole FTM document. On a loaded machine one that takes 0.4 s alone has taken 15.8 s,
// past the 15 s of jest.config.js (Git Issue #199).
jest.setTimeout(60_000)

const schema: JsonObject = ftmContentSchema
type Doc = typeof ftmEnglishStarter

interface HarnessProps {
  readonly initial: unknown
  readonly issues?: readonly ValidationIssue[]
  readonly readonly?: boolean
  readonly spy?: (document: unknown) => void
}

function Harness({ initial, issues = [], readonly = false, spy }: HarnessProps) {
  const [document, setDocument] = useState<unknown>(initial)
  const [validator] = useState(createFormValidator)
  const [problems] = useState<ProblemSnapshot>({ issues, document: initial })
  return (
    <ThemeProvider theme={theme}>
      {/* The page's and the card's headings, as on the content page. */}
      <h1>Apps</h1>
      <h2>Content</h2>
      <DocumentForm
        schema={schema}
        validator={validator}
        document={document}
        problems={problems}
        readonly={readonly}
        onChange={(update) =>
          setDocument((current: unknown) => {
            const next = update(current)
            spy?.(next)
            return next
          })
        }
      />
    </ThemeProvider>
  )
}

/** The FTM English shape with `n` levels (the full English document has 150). */
function bigDocument(n: number): Doc {
  const levels = Array.from({ length: n }, (_, i) => ftmEnglishStarter.Levels[i % 3]).flatMap((level) => (level ? [level] : []))
  return { ...ftmEnglishStarter, Levels: levels }
}

const levels = () => within(screen.getByRole('region', { name: 'Levels' }))
const last = (spy: jest.Mock): Doc => spy.mock.calls.at(-1)?.[0] as Doc

describe('DocumentForm: the Form tab (spec 008, US4)', () => {
  it('generates fields from the schema, labelled by title with the description as help (scenario 15)', () => {
    render(<Harness initial={ftmEnglishStarter} />)
    expect(screen.getByRole('textbox', { name: 'Game title' })).toHaveValue(ftmEnglishStarter.title)
    expect(screen.getByRole('checkbox', { name: 'Right-to-left script' })).not.toBeChecked()
    expect(screen.getByRole('spinbutton', { name: 'Content major version' })).toHaveValue(ftmEnglishStarter.majversion)
    expect(screen.getByText(/Game title shown on the start screen/)).toBeInTheDocument()
    // Arrays of strings are lists in the form; arrays of objects are collections.
    expect(screen.getByText('Praise words')).toBeInTheDocument()
    expect(levels().getAllByRole('button', { name: /^Open Level \d+$/ })).toHaveLength(3)
  })

  it('opens a level as its own form, with selects for enums (scenario 15)', async () => {
    render(<Harness initial={ftmEnglishStarter} />)
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 1' }))
    expect(levels().getByRole('button', { name: 'Close Level 1' })).toHaveAttribute('aria-expanded', 'true')
    expect(levels().getByRole('spinbutton', { name: 'Level number' })).toHaveValue(0)
    expect(levels().getByRole('combobox', { name: 'Prompt type' })).toBeInTheDocument()
    // Puzzles inside the level start closed too.
    expect(levels().getAllByRole('button', { name: /^Open Puzzle \d+$/ }).length).toBeGreaterThan(0)
  })

  it('changes a root field without touching the levels', async () => {
    const spy = jest.fn()
    render(<Harness initial={ftmEnglishStarter} spy={spy} />)
    const title = screen.getByRole('textbox', { name: 'Game title' })
    await userEvent.clear(title)
    await userEvent.type(title, 'Nourris')
    expect(last(spy).title).toBe('Nourris')
    expect(last(spy).Levels).toBe(ftmEnglishStarter.Levels)
  })

  it('adds, moves and removes levels (scenario 16)', async () => {
    const spy = jest.fn()
    render(<Harness initial={ftmEnglishStarter} spy={spy} />)
    await userEvent.click(levels().getByRole('button', { name: 'Add level' }))
    expect(last(spy).Levels).toHaveLength(4)
    expect(last(spy).Levels[3]).toMatchObject({ LevelMeta: { PromptType: 'Visible', LevelType: 'LetterOnly' } })
    // The new level opens.
    expect(levels().getByRole('button', { name: 'Close Level 4' })).toBeInTheDocument()
    await userEvent.click(levels().getByRole('button', { name: 'Move Level 1 down' }))
    expect(last(spy).Levels.slice(0, 2)).toEqual([ftmEnglishStarter.Levels[1], ftmEnglishStarter.Levels[0]])
    expect(levels().getByRole('button', { name: 'Move Level 1 up' })).toBeDisabled()
    await userEvent.click(levels().getByRole('button', { name: 'Remove Level 4' }))
    expect(last(spy).Levels).toHaveLength(3)
    expect(levels().queryByRole('button', { name: /Level 4/ })).not.toBeInTheDocument()
  })

  it('keeps a level open across a move (stable keys)', async () => {
    render(<Harness initial={ftmEnglishStarter} />)
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 2' }))
    await userEvent.click(levels().getByRole('button', { name: 'Move Level 2 up' }))
    expect(levels().getByRole('button', { name: 'Close Level 1' })).toBeInTheDocument()
    expect(levels().getByRole('button', { name: 'Open Level 2' })).toBeInTheDocument()
  })

  it('adds, moves and removes items of nested arrays, which start closed (scenario 16)', async () => {
    const spy = jest.fn()
    render(<Harness initial={ftmEnglishStarter} spy={spy} />)
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 1' }))
    const puzzles = ftmEnglishStarter.Levels[0]?.Puzzles ?? []
    expect(levels().getByRole('button', { name: 'Open Puzzle 1' })).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(levels().getByRole('button', { name: 'Move Puzzle 1 down' }))
    expect(last(spy).Levels[0]?.Puzzles.slice(0, 2)).toEqual([puzzles[1], puzzles[0]])
    await userEvent.click(levels().getByRole('button', { name: 'Remove Puzzle 1' }))
    expect(last(spy).Levels[0]?.Puzzles).toHaveLength(puzzles.length - 1)
    await userEvent.click(levels().getByRole('button', { name: 'Open Puzzle 1' }))
    expect(levels().getByRole('textbox', { name: 'Prompt text' })).toBeInTheDocument()
  })

  it('shows problems on their fields, and counts them on a closed level (scenarios 11, 19)', async () => {
    const doc = { ...ftmEnglishStarter, title: '' }
    render(
      <Harness
        initial={doc}
        issues={[
          { path: '/title', message: 'must NOT have fewer than 1 characters' },
          { path: '', message: "must have required property 'langname'" },
          { path: '/Levels/1/LevelMeta/LevelNumber', message: 'must be >= 0' },
          { path: '/Levels/1/LevelMeta', message: "must have required property 'PromptType'" },
          { path: '/Levels/7', message: 'not shown on a field' },
        ]}
      />,
    )
    expect(screen.getByText('must NOT have fewer than 1 characters')).toBeInTheDocument()
    expect(screen.getByText("must have required property 'langname'")).toBeInTheDocument()
    expect(levels().getByText('2 problems')).toBeInTheDocument()
    expect(screen.queryByText('not shown on a field')).not.toBeInTheDocument()
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 2' }))
    expect(levels().getByText('must be >= 0')).toBeInTheDocument()
  })

  it('stays usable with a full FTM-sized document: only headers exist and a change touches one level (scenario 20)', async () => {
    const big = bigDocument(150)
    expect(JSON.stringify(big).length).toBeGreaterThan(100_000)
    const spy = jest.fn()
    render(<Harness initial={big} spy={spy} />)
    expect(levels().getAllByRole('button', { name: /^Open Level \d+$/ })).toHaveLength(150)
    // No level has fields until it is opened.
    expect(levels().queryAllByRole('textbox')).toHaveLength(0)
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 75' }))
    const number = levels().getByRole('spinbutton', { name: 'Level number' })
    await userEvent.clear(number)
    await userEvent.type(number, '9')
    const changed = last(spy)
    expect(changed.Levels[74]?.LevelMeta.LevelNumber).toBe(9)
    // Every other level is the very same object: nothing else was re-processed.
    expect(changed.Levels.filter((level, i) => level !== big.Levels[i])).toHaveLength(1)
    expect(changed.title).toBe(big.title)
  })

  it('stays usable with a ~1.7 MB document (600 levels): only headers exist and a change touches one level (SC-004)', async () => {
    const big = bigDocument(600)
    // About the size of a full FTM language as stored (indented), the contract's 1–2 MB.
    expect(JSON.stringify(big, null, 2).length).toBeGreaterThan(1_500_000)
    const spy = jest.fn()
    render(<Harness initial={big} spy={spy} />)
    expect(levels().getAllByRole('button', { name: /^Open Level \d+$/ })).toHaveLength(600)
    expect(levels().queryAllByRole('textbox')).toHaveLength(0)
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 400' }))
    const number = levels().getByRole('spinbutton', { name: 'Level number' })
    await userEvent.clear(number)
    await userEvent.type(number, '7')
    const changed = last(spy)
    expect(changed.Levels[399]?.LevelMeta.LevelNumber).toBe(7)
    expect(changed.Levels.filter((level, i) => level !== big.Levels[i])).toHaveLength(1)
  }, 60_000)

  it('is read-only for contributors (scenario 21)', async () => {
    render(<Harness initial={ftmEnglishStarter} readonly />)
    expect(screen.getByRole('textbox', { name: 'Game title' })).toBeDisabled()
    expect(levels().queryByRole('button', { name: 'Add level' })).not.toBeInTheDocument()
    expect(levels().queryByRole('button', { name: /^Remove / })).not.toBeInTheDocument()
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 1' }))
    expect(levels().getByRole('spinbutton', { name: 'Level number' })).toBeDisabled()
  })

  it('renders a document whose root isn’t an object as one form (edge case)', () => {
    render(<Harness initial={[1]} />)
    expect(screen.queryByRole('region', { name: 'Levels' })).not.toBeInTheDocument()
  })

  it('has no axe violations, with a level open', async () => {
    const { container } = render(<Harness initial={ftmEnglishStarter} />)
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 1' }))
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('DocumentForm with CMS pickers: a full FTM document (spec 009, FR-010, SC-002, SC-003)', () => {
  afterEach(() => jest.restoreAllMocks())

  /** The Form tab as the editor renders it: inside the options provider, for English. */
  function withPickers(initial: unknown, spy: (document: unknown) => void) {
    const { api } = createMockApi({ signedInAs: 'user' })
    const lists = { graphemes: jest.spyOn(api.graphemes, 'list'), words: jest.spyOn(api.words, 'list') }
    // Every options array any field got, by sources: one array per source set means nothing was built per field.
    const handedOut = new Map<string, Set<unknown>>()
    const build = cmsSources.buildCatalog
    const builds = jest.spyOn(cmsSources, 'buildCatalog').mockImplementation((...args) => {
      const catalog = build(...args)
      return {
        ...catalog,
        options: (sources) => {
          const options = catalog.options(sources)
          const key = [...sources].sort().join('+')
          handedOut.set(key, (handedOut.get(key) ?? new Set()).add(options))
          return options
        },
      }
    })
    render(
      <ApiProvider api={api}>
        <CmsOptionsProvider schema={schema} langCode="en">
          <Harness initial={initial} spy={spy} />
        </CmsOptionsProvider>
      </ApiProvider>,
    )
    return { lists, builds, handedOut }
  }

  /**
   * Opens a level and its first puzzle (with `all`, every puzzle and stone of it too) and replaces the first puzzle's
   * prompt text with `letter` in one keystroke. Answers how many stone pickers the level shows.
   */
  async function editAPrompt(level: number, letter: string, all: boolean) {
    const toggle = levels().getByRole('button', { name: `Open Level ${String(level)}` })
    await userEvent.click(toggle)
    expect(toggle).toHaveAccessibleName(`Close Level ${String(level)}`)
    // Queries stay inside the opened level: role queries over hundreds of level headers are what is slow in jsdom.
    const body = document.getElementById(toggle.getAttribute('aria-controls') ?? '')
    if (!body) throw new Error('no level body')
    const inLevel = within(body)
    const puzzles = inLevel.getAllByRole('button', { name: /^Open Puzzle \d+$/ })
    for (const button of all ? puzzles : puzzles.slice(0, 1)) await userEvent.click(button)
    if (all) for (const button of inLevel.getAllByRole('button', { name: /^Open Stone \d+$/ })) await userEvent.click(button)
    const [prompt] = inLevel.getAllByRole('combobox', { name: 'Prompt text' })
    if (!(prompt instanceof HTMLInputElement)) throw new Error('no prompt picker')
    await userEvent.type(prompt, letter, { initialSelectionStart: 0, initialSelectionEnd: prompt.value.length })
    return inLevel.queryAllByRole('combobox', { name: 'Stone text' }).length
  }

  it.each([
    [150, true],
    [600, false],
  ])('loads the lists once and hands every picker the same options, with %i levels', async (n, all) => {
    const big = bigDocument(n)
    const spy = jest.fn()
    const { lists, builds, handedOut } = withPickers(big, spy)
    expect(levels().getAllByRole('button', { name: /^Open Level \d+$/ })).toHaveLength(n)
    // No level has fields until opened (checked by role on the smaller document; both are the same code).
    if (all) expect(levels().queryAllByRole('combobox')).toHaveLength(0)
    const level = Math.floor(n / 2)
    await waitFor(() => expect(builds).toHaveBeenCalledTimes(1))
    const stones = await editAPrompt(level, 'q', all)
    // With every puzzle and stone of a level open, the level holds well over ten stone pickers besides its prompts.
    if (all) expect(stones).toBeGreaterThan(10)
    const changed = last(spy)
    expect(changed.Levels[level - 1]?.Puzzles[0]?.prompt.PromptText).toBe('q')
    // Typing touched one level only.
    expect(changed.Levels.filter((l, i) => l !== big.Levels[i])).toHaveLength(1)
    expect(lists.graphemes).toHaveBeenCalledTimes(1)
    expect(lists.words).toHaveBeenCalledTimes(1)
    expect(builds).toHaveBeenCalledTimes(1)
    // One options array per source set, however many pickers: stones (grapheme), prompts (both), recordings (audio).
    if (all) expect(handedOut.get('grapheme')?.size).toBe(1)
    expect(handedOut.get('grapheme+word')?.size).toBe(1)
    expect(handedOut.get('audio')?.size).toBe(1)
  }, 60_000)
})

describe('DocumentForm with several items open: ids and names (spec 009, T017, QA round 2)', () => {
  /** The Form tab as the editor renders it, pickers included (English). */
  function renderWithPickers(issues: readonly ValidationIssue[] = []) {
    const { api } = createMockApi({ signedInAs: 'user' })
    return render(
      <ApiProvider api={api}>
        <CmsOptionsProvider schema={schema} langCode="en">
          <Harness initial={ftmEnglishStarter} issues={issues} />
        </CmsOptionsProvider>
      </ApiProvider>,
    )
  }

  /** Opens Level 1 and Level 2, then Puzzle 1 of each. */
  async function openTwoLevels() {
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 1' }))
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 2' }))
    for (const button of levels().getAllByRole('button', { name: 'Open Puzzle 1' })) await userEvent.click(button)
    expect(levels().getAllByRole('button', { name: 'Close Puzzle 1' })).toHaveLength(2)
  }

  it('gives every element on the page its own id, and every label one field', async () => {
    renderWithPickers()
    await openTwoLevels()
    // The seeded recordings aren't the CMS's: each open puzzle shows a hint, with its own id.
    expect(await levels().findAllByText('Not in CMS')).toHaveLength(2)
    const ids = [...document.querySelectorAll('[id]')].map((element) => element.id)
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
    for (const label of document.querySelectorAll('label[for]')) {
      expect(label instanceof HTMLLabelElement && document.querySelectorAll(`[id="${label.htmlFor}"]`).length).toBe(1)
    }
  })

  it('gives each level’s inputs and pickers their own accessible name', async () => {
    renderWithPickers()
    await openTwoLevels()
    for (const number of levels().getAllByRole('spinbutton', { name: 'Level number' })) {
      expect(number).toHaveAccessibleName('Level number')
    }
    expect(levels().getAllByRole('spinbutton', { name: 'Level number' })).toHaveLength(2)
    expect(levels().getAllByRole('combobox', { name: 'Prompt text' })).toHaveLength(2)
    expect(levels().getAllByRole('combobox', { name: 'Prompt recording' })).toHaveLength(2)
    for (const role of ['textbox', 'spinbutton', 'combobox'] as const) {
      for (const field of levels().queryAllByRole(role)) expect(field).toHaveAccessibleName()
    }
  })

  it('marks Level 2’s field for a server problem in Level 2, not Level 1’s', async () => {
    renderWithPickers([{ path: '/Levels/1/Puzzles/0/prompt/PromptText', message: 'must be a letter of level 2' }])
    await openTwoLevels()
    const [first, second] = levels().getAllByRole('combobox', { name: 'Prompt text' })
    expect(second).toHaveAttribute('aria-invalid', 'true')
    expect(second).toHaveAccessibleDescription(/must be a letter of level 2/)
    expect(first).not.toHaveAttribute('aria-invalid', 'true')
    expect(first).not.toHaveAccessibleDescription(/must be a letter of level 2/)
  })
})
