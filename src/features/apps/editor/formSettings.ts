import type { RJSFSchema } from '@rjsf/utils'

import { CollapsibleArrayItem, GroupTitle, HelpText } from './templates'

/** Settings every generated form shares: no own submit button (the page saves). */
export const FORM_UI = { 'ui:submitButtonOptions': { norender: true } } as const
/** Collapsible array items (research R19) and headings in order. */
export const FORM_TEMPLATES = {
  ArrayFieldItemTemplate: CollapsibleArrayItem,
  TitleFieldTemplate: GroupTitle,
  DescriptionFieldTemplate: HelpText,
}

/** An item's label: its schema's title (else "Item"), numbered from 1. */
export function itemLabel(schema: RJSFSchema, index: number): string {
  return `${typeof schema.title === 'string' && schema.title ? schema.title : 'Item'} ${String(index + 1)}`
}
