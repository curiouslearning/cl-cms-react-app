import { chunkGraphProblems, parseChunk, type BuiltChunk } from './chunkGraph'

const chunk = (file: string, staticImports: string[] = [], dynamicImports: string[] = []): BuiltChunk => ({
  file,
  staticImports,
  dynamicImports,
})

describe('chunk graph of the built output (spec 004, T046)', () => {
  it('reads static and dynamic imports from minified chunk code, not the preload list', () => {
    const code =
      'import{a as e}from"./react-1.js";import"./side-2.js";const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/lazy-3.js"])))=>i.map(i=>d[i]);' +
      'const x=()=>e(()=>import(`./lazy-3.js`),__vite__mapDeps([0]));const y=import("./lazy-4.js");'
    expect(parseChunk('index-0.js', code)).toEqual(chunk('index-0.js', ['react-1.js', 'side-2.js'], ['lazy-3.js', 'lazy-4.js']))
  })

  it('accepts a graph without cycles whose lazy chunks are only imported dynamically', () => {
    expect(
      chunkGraphProblems([
        chunk('index.js', ['react.js'], ['languages.js']),
        chunk('react.js'),
        chunk('languages.js', ['react.js', 'shared.js']),
        chunk('shared.js', ['react.js']),
      ]),
    ).toEqual([])
  })

  it('reports a cycle between chunks (QA: mui-forms <-> Input crashed the production build)', () => {
    const problems = chunkGraphProblems([
      chunk('index.js', [], ['manifests.js']),
      chunk('manifests.js', ['mui-forms.js']),
      chunk('mui-forms.js', ['Input.js']),
      chunk('Input.js', ['mui-forms.js']),
    ])
    expect(problems).toContain('import cycle between chunks: Input.js -> mui-forms.js -> Input.js')
  })

  it('reports a chunk that statically imports a lazily loaded chunk (QA: mui-forms -> manifests, tokens)', () => {
    const problems = chunkGraphProblems([
      chunk('index.js', [], ['manifests.js', 'tokens.js']),
      chunk('mui-forms.js', ['manifests.js']),
      chunk('manifests.js'),
      chunk('tokens.js'),
    ])
    expect(problems).toEqual(['mui-forms.js statically imports the lazily loaded chunk manifests.js'])
  })
})
