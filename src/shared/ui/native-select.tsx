import MuiNativeSelect from '@mui/material/NativeSelect'
import OutlinedInput from '@mui/material/OutlinedInput'
import type { ComponentProps } from 'react'

/**
 * A native `<select>` inside an MUI outlined control (spec 004): keyboard and screen-reader behaviour come from the
 * platform, the look from the theme. Attributes go to the `<select>` itself.
 */
function NativeSelect({ className, ref, children, value, onChange, disabled, ...selectProps }: ComponentProps<'select'>) {
  return (
    <MuiNativeSelect
      input={<OutlinedInput size="small" />}
      fullWidth
      className={className}
      inputRef={ref}
      value={value}
      disabled={disabled ?? false}
      {...(onChange ? { onChange } : {})}
      inputProps={{ ...selectProps, disabled }}
    >
      {children}
    </MuiNativeSelect>
  )
}

export { NativeSelect }
