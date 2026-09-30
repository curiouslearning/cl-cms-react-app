import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

describe('test environment', () => {
  it('provides the browser globals jsdom lacks', () => {
    expect(typeof Request).toBe('function')
    expect(new Request('http://localhost/', { signal: new AbortController().signal }).url).toBe('http://localhost/')
    expect(structuredClone({ a: [1] })).toEqual({ a: [1] })
    expect(new TextEncoder().encode('a')).toHaveLength(1)
  })

  it('runs react-router navigation under jsdom', async () => {
    const router = createMemoryRouter([
      { path: '/', element: <p>home</p> },
      { path: '/next', element: <p>next</p> },
    ])
    render(<RouterProvider router={router} />)
    expect(screen.getByText('home')).toBeInTheDocument()
    await router.navigate('/next')
    expect(await screen.findByText('next')).toBeInTheDocument()
  })
})
