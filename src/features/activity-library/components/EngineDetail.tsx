import type { EngineSettings } from '@/shared/api'
import { useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Code, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadState } from '@/shared/ui/page'
import { StatusChip } from '@/shared/ui/status-chip'

import { CONTENT_VERSIONS_PATH, KIND_LABELS, requirementsText, requirementVersionsPath } from '../model/activityLibrary'
import { CheckLanguagePicker } from './CheckLanguagePicker'
import { DetailFailure, DetailHeading, Facts, Part } from './DetailParts'
import { VersionsTable } from './VersionsTable'

function Settings({ settings }: { readonly settings: EngineSettings | null }) {
  if (settings === null) return <Muted>Not set up yet: its settings are set on its first upload.</Muted>
  return (
    <Facts
      facts={[
        ['Screen orientation', settings.orientation],
        ['User type', settings.userType],
        ['Offline play', settings.cacheable ? 'Can be played offline' : 'Online only'],
        ['URL template', <Code key="url">{settings.urlTemplate}</Code>],
      ]}
    />
  )
}

/** An engine: its settings, its requirements list in force and every engine version (Git Issue #46, US2). */
export function EngineDetail({ engineSlug }: { readonly engineSlug: string }) {
  const api = useApi()
  const detail = useAsync(() => api.activityLibrary.engine(engineSlug), [api, engineSlug])
  if (detail.status === 'loading') return <LoadState />
  if (detail.status === 'error') {
    return <DetailFailure error={detail.error} notFound={`“${engineSlug}” isn’t in the activity library.`} onRetry={detail.reload} />
  }
  const engine = detail.data
  return (
    <>
      <DetailHeading title={engine.title}>
        <Row gap={1}>
          <Code>{engine.slug}</Code>
          <StatusChip tone={engine.kind === 'game' ? 'blue' : 'purple'}>{KIND_LABELS[engine.kind]}</StatusChip>
          {engine.initialized ? null : <StatusChip tone="amber">Not set up</StatusChip>}
        </Row>
      </DetailHeading>
      <Part title="Settings">
        <Settings settings={engine.settings} />
      </Part>
      <Part title="Requirements">
        <Row gap={1.5}>
          <span>{requirementsText(engine.requirements)}</span>
          <RouterLink to={requirementVersionsPath(engine.slug, null)}>Requirement versions</RouterLink>
        </Row>
      </Part>
      <CheckLanguagePicker engineSlug={engine.slug} bookSlug={null} />
      <Part title="Engine versions">
        <VersionsTable versions={engine.versions} />
      </Part>
      <Muted>
        Editors change settings, notes and versions on <RouterLink to={CONTENT_VERSIONS_PATH}>Content versions</RouterLink>.
      </Muted>
    </>
  )
}
