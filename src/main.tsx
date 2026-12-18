// The design's faces (spec 112), self-hosted: the build bundles each weight's font rules and woff2 files and the
// app serves them from its own origin. Imported here only, the one module Jest never loads, so tests need no CSS stub.
import '@fontsource/jost/600.css'
import '@fontsource/jost/700.css'
import '@fontsource/fira-sans/400.css'
import '@fontsource/fira-sans/500.css'
import '@fontsource/fira-sans/600.css'
import '@fontsource/fira-sans/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'

import { boot } from '@/app/boot'

// Start-up lives in `src/app/boot.tsx`, where it is tested (spec 077, US1); this file hands it the page and the build
// settings.
void boot(document.getElementById('root'), import.meta.env)
