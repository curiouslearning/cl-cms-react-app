import OutlinedInput from '@mui/material/OutlinedInput'
import type { ChangeEvent, ComponentProps } from 'react'

function isTextareaChange(event: ChangeEvent<HTMLTextAreaElement | HTMLInputElement>): event is ChangeEvent<HTMLTextAreaElement> {
  return event.target instanceof HTMLTextAreaElement
}

/** A multi-line field on MUI `OutlinedInput` (spec 004); attributes go to the `<textarea>`. */
function Textarea({ className, ref, disabled, value, onChange, id, rows, ...rest }: ComponentProps<'textarea'>) {
  return (
    <OutlinedInput
      multiline
      minRows={rows ?? 3}
      fullWidth
      size="small"
      className={className}
      inputRef={ref}
      id={id}
      value={value}
      disabled={disabled ?? false}
      onChange={(event) => {
        if (onChange && isTextareaChange(event)) onChange(event)
      }}
      inputProps={rest}
    />
  )
}

export { Textarea }
