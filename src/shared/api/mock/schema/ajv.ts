import Ajv2020 from 'ajv/dist/2020'

/**
 * The validators the server uses (contract §5.1): Ajv 2020, strict, every error, with the authoring schema's
 * annotation keywords registered; the public schema registers `x-schema-version` only (§5.2, what an app does).
 * `format` is accepted but not checked (`validateFormats: false`): the mock carries no format library.
 */
export function authoringAjv(): Ajv2020 {
  return new Ajv2020({
    allErrors: true,
    strict: true,
    validateFormats: false,
    logger: false,
    keywords: [{ keyword: 'x-schema-version', schemaType: 'string' }, { keyword: 'x-cms-source' }, { keyword: 'x-cms-ref' }],
  })
}

export function publicAjv(): Ajv2020 {
  return new Ajv2020({
    allErrors: true,
    strict: true,
    validateFormats: false,
    logger: false,
    keywords: [{ keyword: 'x-schema-version', schemaType: 'string' }],
  })
}
