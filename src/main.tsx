import { boot } from '@/app/boot'

// Start-up lives in `src/app/boot.tsx`, where it is tested (spec 077, US1); this file hands it the page and the build
// settings.
void boot(document.getElementById('root'), import.meta.env)
