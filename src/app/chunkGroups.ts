/**
 * Rolldown chunk groups (`vite.config.ts` → `build.rolldownOptions.output.codeSplitting.groups`).
 *
 * - `react`: React and the other CommonJS packages every page needs share one chunk. Left alone, Rolldown put its
 *   CommonJS helpers into the first lazy chunk that needed them (the mock data layer), and the entry then imported
 *   that chunk statically, defeating its lazy loading (spec 004, T026).
 * - `mui-*`: MUI pieces only signed-in screens use, in a few shared, cacheable chunks (T040). Without them Rolldown
 *   merged some (Stack) into the start-up core chunk. Nothing the start-up code needs (Button, Typography, Box,
 *   CssBaseline, the theme and Emotion) may match a `mui-*` group, or that whole group would load at start-up;
 *   `chunkGroups.spec.ts` and `npm run size` check it.
 *
 * Kept in `src` so Jest can test it; plain data, no imports.
 */
export const CHUNK_GROUPS: readonly { readonly name: string; readonly test: RegExp }[] = [
  {
    name: 'react',
    test: /node_modules\/(react|react-dom|scheduler|react-is|hoist-non-react-statics|prop-types|use-sync-external-store)\//,
  },
  {
    // Layout and display pieces of the signed-in screens, and the icons.
    name: 'mui-layout',
    test: /node_modules\/@mui\/(material\/(Stack|Paper|Chip|Link|IconButton|SvgIcon|internal\/svg-icons|utils\/createSvgIcon)\b|system\/Stack\/|icons-material\/)/,
  },
  {
    // Form fields: text inputs, selects, checkboxes and radios.
    name: 'mui-forms',
    test: /node_modules\/@mui\/material\/(InputBase|OutlinedInput|NativeSelect|FormControl|FormControlLabel|FormGroup|FormLabel|FormHelperText|Checkbox|Radio|RadioGroup|TextareaAutosize|Select\/selectClasses|internal\/SwitchBase|internal\/switchBaseClasses)\b/,
  },
  {
    // Dialogs and what they are built from (modal, backdrop, focus trap, fade). Not react-transition-group, which
    // Fade shares with other MUI transitions and is left to Rolldown's own placement.
    name: 'mui-dialog',
    test: /node_modules\/@mui\/material\/(Dialog|DialogContent|DialogTitle|DialogActions|Modal|Backdrop|Fade|Portal|Unstable_TrapFocus)\b/,
  },
  {
    name: 'mui-table',
    test: /node_modules\/@mui\/material\/Table\w*\//,
  },
  {
    // The app's own thin wrappers that only signed-in screens use, in one chunk rather than a dozen tiny ones. Not
    // button, load-state or notice (start-up), nor the confirmation (loaded on its own).
    name: 'ui',
    test: /\/src\/shared\/ui\/(card|table|badge|link|layout|page|dialog|native-select|input|textarea|label)\.tsx$/,
  },
]
