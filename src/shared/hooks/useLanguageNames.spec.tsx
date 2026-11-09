import { render, screen } from '@testing-library/react'

import { ApiProvider } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { forgetLanguageNames, languageNameOf, loadLanguageNames, useLanguageNames } from './useLanguageNames'

function View() {
  const result = useLanguageNames()
  return <p>{result.status === 'ready' ? [...result.data].map(([c, n]) => `${c}=${n}`).join(',') : result.status}</p>
}

describe('language names', () => {
  it('maps every code to its name from the unfiltered list, retired languages included', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const list = jest.spyOn(api.languages, 'list')
    render(
      <ApiProvider api={api}>
        <View />
      </ApiProvider>,
    )
    expect(await screen.findByText(/bn=Bengali/)).toBeInTheDocument()
    expect(list).toHaveBeenCalledWith()
  })

  it('asks once per API instance until it is told to forget, and does not keep a failure', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const list = jest.spyOn(api.languages, 'list')
    controls.failNext('Boom')
    await expect(loadLanguageNames(api)).rejects.toThrow('Boom')
    await loadLanguageNames(api)
    await loadLanguageNames(api)
    expect(list).toHaveBeenCalledTimes(2)
    forgetLanguageNames(api)
    await loadLanguageNames(api)
    expect(list).toHaveBeenCalledTimes(3)
  })

  it('falls back to the code for an unknown language', () => {
    expect(languageNameOf(new Map([['sw', 'Swahili']]), 'sw')).toBe('Swahili')
    expect(languageNameOf(new Map(), 'xx')).toBe('xx')
    expect(languageNameOf(null, 'xx')).toBe('xx')
  })
})
