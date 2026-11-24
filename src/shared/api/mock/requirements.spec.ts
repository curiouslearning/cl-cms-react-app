import { ApiError } from '../errors'
import { createMockApi } from './createMockApi'

describe('mock requirements: a language asset set (CLT-130, PIN: the mock publishes no app)', () => {
  it('answers an empty set that Publish does not ship, for a known language', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const answer = await api.requirements.languageAssets('en')
    expect(answer).toMatchObject({ langCode: 'en', published: false, assets: [], apps: [] })
    expect(answer.estimate).toMatchObject({ bytes: 0, unknownSizes: 0 })
  })

  it('is 404 for an unknown language, as the API is', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const failure = api.requirements.languageAssets('xx')
    await expect(failure).rejects.toBeInstanceOf(ApiError)
    await expect(failure).rejects.toMatchObject({ status: 404 })
  })
})
