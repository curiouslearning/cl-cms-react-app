import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { ReserveCoreCard, ReserveEngineCard } from './ReserveCards'

export function UploadPage() {
  const api = useApi()
  const result = useAsync(async () => {
    const [engines, cores, languages] = await Promise.all([api.slugs.engines(), api.slugs.cores(), api.languages.list()])
    return { engines, cores, languages }
  }, [api])

  return (
    <>
      <PageHeader title="Upload" />
      {result.status === 'ready' ? (
        <>
          <ReserveEngineCard onReserved={() => result.reload()} />
          <ReserveCoreCard engines={result.data.engines} onReserved={() => result.reload()} />
        </>
      ) : (
        <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
      )}
    </>
  )
}
