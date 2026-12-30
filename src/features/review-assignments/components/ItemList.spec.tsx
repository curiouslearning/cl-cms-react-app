import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import type { ComponentProps } from 'react'

import type { ReviewAssignmentItem } from '@/shared/api'

import { ItemList } from './ItemList'

/** How often each row was rendered: its text goes through `ContentText` once. */
const mockRendered = jest.fn()
jest.mock('@/shared/ui/content-text', () => ({
  ContentText: ({ children }: { readonly children: string }) => {
    mockRendered(children)
    return children
  },
}))

const items = ['one', 'two', 'three', 'four'].map((text): ReviewAssignmentItem => ({ assetId: text, type: 'word', text, deleted: false, checks: [] }))
const row = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) })

function show(over: Partial<ComponentProps<typeof ItemList>> = {}) {
  const props = { items, lang: 'en', current: 'two', locked: false, isWritten: () => false, onChoose: jest.fn(), ...over }
  const view = render(<ItemList {...props} />)
  return { ...view, ...props, change: (next: typeof over) => view.rerender(<ItemList {...props} {...next} />) }
}

describe('ItemList (Git Issue 62, US2)', () => {
  it('is one tab stop, the shown item, and the arrow keys, Home and End move in it', async () => {
    const { container, onChoose } = show()
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.tab()
    expect(row('two')).toHaveFocus()
    for (const [key, name] of [
      ['{ArrowDown}', 'three'],
      ['{End}', 'four'],
      ['{ArrowDown}', 'four'],
      ['{ArrowUp}', 'three'],
      ['{Home}', 'one'],
      ['{ArrowUp}', 'one'],
    ] as const) {
      await userEvent.keyboard(key)
      expect(row(name)).toHaveFocus()
    }
    expect(onChoose).not.toHaveBeenCalled()
    await userEvent.keyboard('{Enter}')
    expect(onChoose).toHaveBeenCalledWith('one')
    // Leaving and coming back finds the same place; Tab goes on past the list.
    await userEvent.tab()
    expect(document.body).toHaveFocus()
    await userEvent.tab()
    expect(row('one')).toHaveFocus()
  })

  it('leaves keys with a modifier to the browser', async () => {
    show()
    await userEvent.tab()
    expect(fireEvent.keyDown(row('two'), { key: 'ArrowDown', altKey: true })).toBe(true)
    expect(row('two')).toHaveFocus()
  })

  it('renders again only the row that changed, not the whole list', () => {
    const { change } = show()
    mockRendered.mockClear()
    change({ isWritten: ({ assetId }) => assetId === 'two' })
    expect(row('two')).toHaveTextContent('Not saved')
    expect(mockRendered.mock.calls).toEqual([['two']])
  })

  it('scrolls to the item shown, and makes it the tab stop', () => {
    const scroll = jest.spyOn(Element.prototype, 'scrollIntoView')
    const { change } = show()
    expect(scroll.mock.contexts).toEqual([row('two')])
    change({ current: 'four' })
    expect(scroll.mock.contexts).toEqual([row('two'), row('four')])
    expect(scroll).toHaveBeenLastCalledWith({ block: 'nearest' })
    expect(items.map(({ text }) => row(text).tabIndex)).toEqual([-1, -1, -1, 0])
    change({ current: 'four', isWritten: () => true })
    expect(scroll).toHaveBeenCalledTimes(2)
    scroll.mockRestore()
  })
})
