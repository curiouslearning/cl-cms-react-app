import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

it('renders a memory route under jsdom', () => {
  const router = createMemoryRouter([{ path: '/', element: <p>home</p> }])
  render(<RouterProvider router={router} />)
  expect(screen.getByText('home')).toBeInTheDocument()
})
