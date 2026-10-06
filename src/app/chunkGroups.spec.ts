import { CHUNK_GROUPS } from './chunkGroups'

/**
 * Shared lazy chunks (spec 004, T040): MUI pieces only signed-in screens use are grouped into a few cacheable chunks,
 * so Rolldown neither copies them into each section nor merges them into a chunk the start-up code imports.
 * Module ids are matched as Rolldown sees them (forward slashes).
 */
const groupOf = (id: string) => CHUNK_GROUPS.filter((group) => group.test.test(id)).map((group) => group.name)

const nm = (path: string) => `/app/node_modules/${path}`

describe('chunk groups (spec 004, T040)', () => {
  it.each([
    ['@mui/material/Stack/Stack.mjs', 'mui-layout'],
    ['@mui/system/Stack/createStack.mjs', 'mui-layout'],
    ['@mui/material/Paper/Paper.mjs', 'mui-layout'],
    ['@mui/material/Chip/Chip.mjs', 'mui-layout'],
    ['@mui/material/Link/Link.mjs', 'mui-layout'],
    ['@mui/material/SvgIcon/SvgIcon.mjs', 'mui-layout'],
    ['@mui/icons-material/esm/Close.js', 'mui-layout'],
    ['@mui/material/OutlinedInput/OutlinedInput.mjs', 'mui-forms'],
    ['@mui/material/InputBase/InputBase.mjs', 'mui-forms'],
    ['@mui/material/NativeSelect/NativeSelect.mjs', 'mui-forms'],
    ['@mui/material/Checkbox/Checkbox.mjs', 'mui-forms'],
    ['@mui/material/internal/SwitchBase.mjs', 'mui-forms'],
    ['@mui/material/TextareaAutosize/TextareaAutosize.mjs', 'mui-forms'],
    ['@mui/material/Select/selectClasses.mjs', 'mui-forms'],
    ['@mui/material/internal/switchBaseClasses.mjs', 'mui-forms'],
    ['@mui/material/Dialog/Dialog.mjs', 'mui-dialog'],
    ['@mui/material/Modal/Modal.mjs', 'mui-dialog'],
    ['@mui/material/Unstable_TrapFocus/FocusTrap.mjs', 'mui-dialog'],
    ['@mui/material/TableCell/TableCell.mjs', 'mui-table'],
    ['@mui/material/TableContainer/TableContainer.mjs', 'mui-table'],
  ])('puts %s in the shared lazy chunk %s', (path, group) => {
    expect(groupOf(nm(path))).toEqual([group])
  })

  it.each([
    '@mui/material/Button/Button.mjs',
    '@mui/material/ButtonBase/ButtonBase.mjs',
    '@mui/material/Typography/Typography.mjs',
    '@mui/material/Box/Box.mjs',
    '@mui/material/CssBaseline/CssBaseline.mjs',
    '@mui/material/styles/createThemeWithVars.mjs',
    '@mui/material/transitions/utils.mjs',
    '@emotion/react/dist/emotion-react.browser.esm.js',
  ])('leaves start-up piece %s out of the lazy groups', (path) => {
    expect(groupOf(nm(path)).filter((name) => name.startsWith('mui-'))).toEqual([])
  })

  it.each(['card', 'table', 'badge', 'link', 'layout', 'page', 'dialog', 'native-select', 'input', 'textarea', 'label'])(
    'puts the shared %s wrapper with the other signed-in UI pieces',
    (name) => {
      expect(groupOf(`/app/src/shared/ui/${name}.tsx`)).toEqual(['ui'])
    },
  )

  it.each(['button', 'load-state', 'notice', 'confirm', 'confirm-dialog', 'toaster'])(
    'leaves %s out of the shared UI chunk (start-up, or loaded on its own)',
    (name) => {
      expect(groupOf(`/app/src/shared/ui/${name}.tsx`)).toEqual([])
    },
  )
})
