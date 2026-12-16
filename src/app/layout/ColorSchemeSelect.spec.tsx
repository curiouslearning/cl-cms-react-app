import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '../test/renderApp'

/** MUI's key for the chosen mode (`ThemeProvider` `modeStorageKey`, its default). */
const STORED = 'mui-mode'
const scheme = () => document.documentElement.getAttribute('data-mui-color-scheme')

async function appearance(url = '/inventory') {
  const view = renderApp({ url, signedInAs: 'user' })
  const select = await within(await screen.findByRole('banner')).findByRole('combobox', { name: 'Appearance' })
  return { ...view, select: select as HTMLSelectElement }
}

afterEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-mui-color-scheme')
  jest.restoreAllMocks()
})

describe('the light/dark switch (spec 112, US4)', () => {
  it('offers "Match the system", "Light" and "Dark", and follows the system until someone chooses', async () => {
    const { select } = await appearance()
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Match the system', 'Light', 'Dark'])
    expect(select).toHaveValue('system')
    expect(localStorage.getItem(STORED)).toBeNull()
  })

  it('switches to dark at once and remembers it on this device', async () => {
    const { select } = await appearance()
    await userEvent.selectOptions(select, 'Dark')
    expect(select).toHaveValue('dark')
    expect(scheme()).toBe('dark')
    expect(localStorage.getItem(STORED)).toBe('dark')
    await userEvent.selectOptions(select, 'Light')
    expect(scheme()).toBe('light')
    expect(localStorage.getItem(STORED)).toBe('light')
  })

  it('shows and applies a stored choice from the first render', async () => {
    localStorage.setItem(STORED, 'dark')
    const { select } = await appearance()
    expect(select).toHaveValue('dark')
    expect(scheme()).toBe('dark')
  })

  it('reads an unknown stored value as "Match the system" and puts that back', async () => {
    localStorage.setItem(STORED, 'sepia')
    const { select } = await appearance()
    expect(select).toHaveValue('system')
    expect(localStorage.getItem(STORED)).toBe('system')
  })

  it('still switches for the visit when the device refuses to store the choice', async () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    })
    const { select } = await appearance()
    await userEvent.selectOptions(select, 'Dark')
    expect(select).toHaveValue('dark')
    expect(scheme()).toBe('dark')
  })

  it('follows an operating system in dark mode while "Match the system" is chosen', async () => {
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: query === '(prefers-color-scheme: dark)',
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia
    try {
      const { select } = await appearance()
      expect(select).toHaveValue('system')
      expect(scheme()).toBe('dark')
    } finally {
      window.matchMedia = original
    }
  })

  it('shows "Match the system", and still switches, when the device refuses to read the stored choice', async () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })
    const { select } = await appearance()
    expect(select).toHaveValue('system')
    await userEvent.selectOptions(select, 'Dark')
    expect(select).toHaveValue('dark')
    expect(scheme()).toBe('dark')
  })

  it('is in the top bar on every page, those with their own language picker too', async () => {
    await appearance('/library')
  })

  it('has no accessibility violations', async () => {
    const { container } = await appearance()
    expect(await axe(container)).toHaveNoViolations()
  })
})
