import type { RegistryFieldsType, RegistryWidgetsType, RJSFSchema } from '@rjsf/utils'

import { CmsPickerWidget } from './CmsPickerWidget'
import { CmsObjectField } from './CmsRefField'
import { CollapsibleArrayItem, GroupTitle, HelpText } from './templates'

/** Settings every generated form shares: no own submit button (the page saves). */
export const FORM_UI = { 'ui:submitButtonOptions': { norender: true } } as const
/** Collapsible array items (research R19) and headings in order. */
export const FORM_TEMPLATES = {
  ArrayFieldItemTemplate: CollapsibleArrayItem,
  TitleFieldTemplate: GroupTitle,
  DescriptionFieldTemplate: HelpText,
}

/** String fields annotated with `x-cms-source` become CMS pickers; the others stay rjsf's text input (spec 009, R1). */
export const FORM_WIDGETS: RegistryWidgetsType = { TextWidget: CmsPickerWidget }

/** Objects with `x-cms-ref` become one strict reference picker (spec 013, research R7). */
export const FORM_FIELDS: RegistryFieldsType = { ObjectField: CmsObjectField }

/**
 * The id prefix of a collection item's own form, from its path (`root_Levels_3`), so its fields' ids, labels,
 * descriptions, errors and picker hints don't clash with another open item's or the root form's (spec 009, T017). A
 * key's characters that can't be in an id become `-`.
 */
export function itemIdPrefix(collectionKey: string, index: number): string {
  return `root_${collectionKey.replace(/[^A-Za-z0-9_-]/g, '-')}_${String(index)}`
}

/** An item's label: its schema's title (else "Item"), numbered from 1. */
export function itemLabel(schema: RJSFSchema, index: number): string {
  return `${typeof schema.title === 'string' && schema.title ? schema.title : 'Item'} ${String(index + 1)}`
}
