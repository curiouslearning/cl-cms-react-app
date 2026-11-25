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

describe('the selector engine behind getComputedStyle (spec 022)', () => {
  afterEach(() => {
    document.head.innerHTML = ''
    document.body.innerHTML = ''
  })

  // MUI's NativeSelect rule has this shape: a long hyphenated class inside `:has()`, followed by `~`.
  const longClass = `css-${Array.from({ length: 24 }, (_, i) => `Mui${String(i)}`).join('-')}`

  it('matches a :has() selector with a long hyphenated class before "~" correctly, in milliseconds (US1-1)', () => {
    document.body.innerHTML = `<div class="root"><input class="${longClass}"><span class="adorn"></span></div><div class="root"><input class="${longClass}"></div>`
    const [withAdornment, without] = document.querySelectorAll('.root')
    const selector = `.root:has(> .${longClass} ~ .adorn)`
    const start = performance.now()
    expect(withAdornment?.matches(selector)).toBe(true)
    expect(without?.matches(selector)).toBe(false)
    // nwsapi's own expression backtracks exponentially in the hyphens: seconds per match at this length.
    expect(performance.now() - start).toBeLessThan(500)
  })

  it('matches identifiers that start with or contain hyphens, and escaped characters, as before (US2-1)', () => {
    document.head.innerHTML = '<style>.-a { display: none } .c--d- { visibility: hidden } #-x--y { color: red }</style>'
    document.body.innerHTML = '<p class="-a"></p><p class="--b"></p><p class="c--d-"></p><p id="-x--y"></p><p class="e:f"></p>'
    expect(document.querySelectorAll('.-a')).toHaveLength(1)
    expect(document.querySelectorAll('.--b')).toHaveLength(1)
    expect(document.querySelectorAll('.c--d-')).toHaveLength(1)
    expect(document.querySelectorAll('.c-d-')).toHaveLength(0)
    expect(document.querySelectorAll('#-x--y')).toHaveLength(1)
    expect(document.querySelectorAll('.e\\:f')).toHaveLength(1)
    const [a, , cd, xy] = document.querySelectorAll('p')
    expect(a && getComputedStyle(a).display).toBe('none')
    expect(cd && getComputedStyle(cd).visibility).toBe('hidden')
    expect(xy && getComputedStyle(xy).color).toBe('rgb(255, 0, 0)')
  })

  it('compiles each selector once when the document has more than 1000 rules (US1-2)', () => {
    /**
     * The median time of getComputedStyle per element with `rules` rules in the document, after a first element has
     * compiled them. The selectors are slow to compile and quick to reject, as in a real stylesheet.
     */
    function perElement(rules: number) {
      const rule = (i: number) =>
        `main > :is(section, article, aside, nav, header, footer) .r${String(rules)}-${String(i)}:not([data-off], :disabled) { order: ${String(i)} }`
      document.head.innerHTML = `<style>${Array.from({ length: rules }, (_, i) => rule(i)).join('\n')}</style>`
      document.body.innerHTML = Array.from({ length: 31 }, () => '<p class="rule"></p>').join('')
      const [first, ...rest] = document.querySelectorAll('p')
      if (!first) throw new Error('no paragraphs')
      expect(getComputedStyle(first).order).toBe('')
      // The median of 30 elements, so a garbage-collection pause or a busy CI runner during one of them doesn't count.
      const times = rest.map((element) => {
        const start = performance.now()
        expect(getComputedStyle(element).order).toBe('')
        return performance.now() - start
      })
      return times.sort((a, b) => a - b)[Math.floor(times.length / 2)] ?? 0
    }
    // With every selector compiled once, 6× the rules costs about 6× the time (4–5× measured). nwsapi's own cache holds
    // 1000, so past that it compiled every selector again for every element: about 35× measured.
    const few = perElement(500)
    const many = perElement(3000)
    expect(many / few).toBeLessThan(15)
  })
})
