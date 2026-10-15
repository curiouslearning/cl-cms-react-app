import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { SchemaViewer } from './SchemaViewer'

const app = { name: 'Feed The Monster', schemaVersion: '1.0.0', schema: { 'x-schema-version': '1.0.0', type: 'object' } }

describe('SchemaViewer (spec 008, US3 scenarios 2–3)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('shows the schema as indented JSON in a labelled, focusable, read-only region', async () => {
    render(<SchemaViewer app={app} />)
    const region = screen.getByRole('region', { name: 'Schema of Feed The Monster' })
    expect(region.textContent).toBe(JSON.stringify(app.schema, null, 2))
    expect(region).toHaveTextContent('"x-schema-version": "1.0.0"')
    await userEvent.tab()
    await userEvent.tab()
    expect(region).toHaveFocus()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('downloads the schema as <slug>-schema-<version>.json', async () => {
    const blobs: Blob[] = []
    const createObjectURL = jest.fn((blob: Blob) => {
      blobs.push(blob)
      return 'blob:schema'
    })
    const revokeObjectURL = jest.fn()
    Object.assign(URL, { createObjectURL, revokeObjectURL })
    const names: string[] = []
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download)
    })
    render(<SchemaViewer app={app} />)
    await userEvent.click(screen.getByRole('button', { name: 'Download schema' }))
    expect(names).toEqual(['feed-the-monster-schema-1.0.0.json'])
    expect(blobs[0]?.type).toBe('application/json')
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:schema')
  })

  it('has no axe violations', async () => {
    const { container } = render(<SchemaViewer app={app} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
