/**
 * Reads the block-YAML subset the GitHub Actions workflows use, for `src/app/workflows.spec.ts` (specs/014-env-pipeline,
 * plan.md "Reading YAML without a dependency"). Supported: block mappings and sequences (including `- key: value`
 * items), `|` block scalars, flow lists `[a, b]`, the empty map `{}`, single- and double-quoted and plain scalars, and
 * comments. Anything else (tabs in indentation, anchors, aliases, tags, `>` scalars, flow maps, document markers,
 * duplicate keys, odd indentation) throws, so an unsupported construct fails the test instead of being misread.
 */
export type YamlValue = string | number | boolean | null | YamlValue[] | { [key: string]: YamlValue }

interface Line {
  indent: number
  text: string
}

const KEY = /^([A-Za-z0-9_][A-Za-z0-9_.\-/]*):(?:\s+(.*))?$/
const isSeqItem = (text: string) => text === '-' || text.startsWith('- ')

/** Cuts a trailing comment (`#` at the start or after whitespace, outside quotes). A quote opens a string only where
 * a token starts, so the apostrophe in a plain `don't` is not one. */
const stripComment = (value: string): string => {
  let quote: string | null = null
  for (let i = 0; i < value.length; i += 1) {
    const char = value.charAt(i)
    if (quote !== null) {
      if (quote === "'" && char === "'" && value.charAt(i + 1) === "'") i += 1 // '' is an escaped quote
      else if (char === quote) quote = null
    } else if ((char === '"' || char === "'") && (i === 0 || /[\s[,]/.test(value.charAt(i - 1)))) {
      quote = char
    } else if (char === '#' && (i === 0 || /\s/.test(value.charAt(i - 1)))) {
      return value.slice(0, i).trimEnd()
    }
  }
  return value.trimEnd()
}

export function parseWorkflowYaml(source: string): YamlValue {
  const raw = source.replace(/\r\n/g, '\n').split('\n')
  const lines: Line[] = raw.map((text) => {
    const body = text.trimStart()
    return { indent: text.length - body.length, text: body }
  })
  let pos = 0

  const fail = (message: string): never => {
    throw new Error(`workflow YAML, line ${pos + 1}: ${message}`)
  }

  /** The next line with content, skipping blank and comment-only lines. */
  const current = (): Line | undefined => {
    while (pos < lines.length) {
      const line = lines[pos] as Line
      if (/^[ ]*\t/.test(raw[pos] ?? '')) fail('tab in indentation')
      if (line.text === '' || line.text.startsWith('#')) {
        pos += 1
        continue
      }
      if (line.indent === 0 && (line.text.startsWith('---') || line.text.startsWith('...'))) fail('document marker')
      return line
    }
    return undefined
  }

  const scalar = (value: string): YamlValue => {
    if (/^[&*!%@`>|]/.test(value)) return fail(`unsupported value "${value}"`)
    if (value.startsWith('"')) {
      if (!value.endsWith('"') || value.length < 2) return fail('unterminated double-quoted string')
      return JSON.parse(value) as string
    }
    if (value.startsWith("'")) {
      if (!value.endsWith("'") || value.length < 2) return fail('unterminated single-quoted string')
      return value.slice(1, -1).replace(/''/g, "'")
    }
    if (value.startsWith('[')) {
      if (!value.endsWith(']')) return fail('unterminated flow list')
      const inner = value.slice(1, -1).trim()
      return inner === '' ? [] : inner.split(',').map((item) => scalar(item.trim()))
    }
    if (value.startsWith('{')) return value === '{}' ? {} : fail('flow maps other than {} are not supported')
    if (value === 'true' || value === 'false') return value === 'true'
    if (value === 'null' || value === '~') return null
    if (/^-?\d+$/.test(value)) return Number(value)
    return value
  }

  /** A `|`, `|-` or `|+` block scalar whose parent sits at `indent`; `pos` is on the first content line. */
  const blockScalar = (indent: number, header: string): string => {
    if (!/^\|[-+]?$/.test(header)) return fail(`unsupported block scalar "${header}"`)
    const body: string[] = []
    while (pos < raw.length && ((lines[pos] as Line).text === '' || (lines[pos] as Line).indent > indent)) {
      body.push(raw[pos] ?? '')
      pos += 1
    }
    const first = body.find((text) => text.trim() !== '')
    const contentIndent = first === undefined ? 0 : first.length - first.trimStart().length
    const text = body.map((line) => line.slice(contentIndent)).join('\n')
    if (header === '|+') return `${text}\n`
    const trimmed = text.replace(/\n+$/, '')
    return header === '|-' || trimmed === '' ? trimmed : `${trimmed}\n`
  }

  const node = (): YamlValue => {
    const line = current()
    if (line === undefined) return null
    return isSeqItem(line.text) ? sequence(line.indent) : mapping(line.indent)
  }

  /** The value after `key:` (or after `-`) whose own line sits at `indent`. */
  const valueAfter = (indent: number, rest: string, allowSameIndentSeq: boolean): YamlValue => {
    if (rest.startsWith('|') || rest.startsWith('>')) return blockScalar(indent, rest)
    if (rest !== '') return scalar(rest)
    const next = current()
    if (next === undefined || next.indent < indent) return null
    if (next.indent > indent) return node()
    return allowSameIndentSeq && isSeqItem(next.text) ? sequence(indent) : null
  }

  function mapping(indent: number): { [key: string]: YamlValue } {
    const result: { [key: string]: YamlValue } = {}
    for (let line = current(); line !== undefined && line.indent >= indent; line = current()) {
      if (line.indent > indent) fail('unexpected indentation')
      if (isSeqItem(line.text)) break
      const match = KEY.exec(line.text)
      if (match === null) return fail(`expected "key: value", got "${line.text}"`)
      const key = match[1] as string
      if (Object.prototype.hasOwnProperty.call(result, key)) fail(`duplicate key "${key}"`)
      pos += 1
      result[key] = valueAfter(indent, stripComment(match[2] ?? ''), true)
    }
    return result
  }

  function sequence(indent: number): YamlValue[] {
    const result: YamlValue[] = []
    for (let line = current(); line !== undefined && line.indent >= indent; line = current()) {
      if (line.indent > indent) fail('unexpected indentation')
      if (!isSeqItem(line.text)) break
      const after = line.text.slice(1)
      const rest = after.trimStart()
      if (KEY.test(stripComment(rest))) {
        // `- key: value`: the item is a mapping whose keys line up with this first key.
        lines[pos] = { indent: indent + 1 + (after.length - rest.length), text: rest }
        result.push(mapping(indent + 1 + (after.length - rest.length)))
      } else {
        if (isSeqItem(rest)) fail('nested inline sequences are not supported')
        pos += 1
        result.push(valueAfter(indent, stripComment(rest), false))
      }
    }
    return result
  }

  const value = node()
  if (current() !== undefined) fail('unexpected content after the document')
  return value
}
