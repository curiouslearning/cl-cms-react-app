import type { AppContentsApi, AppsApi } from '../CmsApi'
import { NotImplementedError } from '../errors'

const notYet = (operation: string) => () => Promise.reject(new NotImplementedError(operation))

/** Apps (spec 008): stubs until T003 implements the contract's endpoints. */
export function httpApps(): AppsApi {
  return {
    list: notYet('apps.list'),
    get: notYet('apps.get'),
    create: notYet('apps.create'),
    update: notYet('apps.update'),
    remove: notYet('apps.remove'),
  }
}

/** App contents (spec 008): stubs until T003 implements the contract's endpoints. */
export function httpAppContents(): AppContentsApi {
  return {
    list: notYet('appContents.list'),
    get: notYet('appContents.get'),
    create: notYet('appContents.create'),
    update: notYet('appContents.update'),
    remove: notYet('appContents.remove'),
    launchUrl: () => {
      throw new NotImplementedError('appContents.launchUrl')
    },
  }
}
