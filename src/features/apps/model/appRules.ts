/** Addresses of the Apps section (spec 008). */
export const APPS_PATH = '/apps'
export const NEW_APP_PATH = '/apps/new'
export const appPath = (id: string) => `/apps/${encodeURIComponent(id)}`
export const appEditPath = (id: string) => `${appPath(id)}/edit`
