import FormLabel from '@mui/material/FormLabel'
import type { ComponentProps } from 'react'

/** A field label (MUI `FormLabel` rendered as `<label>`), linked to its control by `htmlFor`. */
function Label({ className, htmlFor, children, id }: Pick<ComponentProps<'label'>, 'className' | 'htmlFor' | 'children' | 'id'>) {
  return (
    <FormLabel
      htmlFor={htmlFor}
      id={id}
      className={className}
      sx={{ fontSize: '0.75rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}
    >
      {children}
    </FormLabel>
  )
}

export { Label }
