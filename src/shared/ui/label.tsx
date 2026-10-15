import FormLabel from '@mui/material/FormLabel'
import type { ComponentProps } from 'react'

/** A field label (MUI `FormLabel` rendered as `<label>`), linked to its control by `htmlFor`. */
function Label({ htmlFor, children, id }: Pick<ComponentProps<'label'>, 'htmlFor' | 'children' | 'id'>) {
  return (
    <FormLabel
      htmlFor={htmlFor}
      id={id}
      sx={{ fontSize: '0.75rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}
    >
      {children}
    </FormLabel>
  )
}

export { Label }
