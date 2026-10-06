import OutlinedInput from '@mui/material/OutlinedInput'
import type { ChangeEvent, ComponentProps } from 'react'

function isInputChange(event: ChangeEvent<HTMLTextAreaElement | HTMLInputElement>): event is ChangeEvent<HTMLInputElement> {
  return event.target instanceof HTMLInputElement
}

/**
 * A single-line text (or file) field on MUI `OutlinedInput` (spec 004). The value and change handler go through MUI
 * (it calls only its own `onChange` prop); every other native attribute (id, type, ARIA, …) goes to the `<input>`
 * itself, and `ref` reaches it, so labels, focus and tests work as before.
 */
function Input({ className, ref, disabled, value, onChange, ...inputProps }: ComponentProps<'input'>) {
  return (
    <OutlinedInput
      size="small"
      fullWidth
      className={className}
      inputRef={ref}
      value={value}
      disabled={disabled ?? false}
      onChange={(event) => {
        if (onChange && isInputChange(event)) onChange(event)
      }}
      slotProps={{ input: { ...inputProps, disabled } }}
    />
  )
}

export { Input }
