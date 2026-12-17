import { createContext, useContext } from 'react'

import type { CmsCatalog } from '../model/cmsSources'

/** What the pickers see (spec 009, data-model.md). Hints show only when `ready`. */
export type CmsOptionsState =
  /** The schema uses no annotation (or the editor is read-only): nothing is loaded, fields are plain. */
  | { readonly status: 'off' }
  | { readonly status: 'no-language' }
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly catalog: CmsCatalog }
  /** `freeText`: the form has fields with suggestions, which take any text meanwhile (reference fields wait). */
  | { readonly status: 'error'; readonly message: string; readonly retry: () => void; readonly freeText: boolean }

export const OFF: CmsOptionsState = { status: 'off' }
export const NO_LANGUAGE: CmsOptionsState = { status: 'no-language' }
export const LOADING: CmsOptionsState = { status: 'loading' }

export const CmsOptionsContext = createContext<CmsOptionsState>(OFF)

/** The content language's CMS options, shared by every picker of the form. */
export function useCmsOptions(): CmsOptionsState {
  return useContext(CmsOptionsContext)
}
