import type { TierVersion } from '@/shared/api'
import { fmtBytes } from '@/shared/lib/format'
import { Muted, Row } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

/** A tier's versions, newest first; the newest is the one the next Publish uses. */
export function VersionsTable({ versions }: { readonly versions: readonly TierVersion[] }) {
  if (versions.length === 0) return <Muted>No versions.</Muted>
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Version</TableHead>
          <TableHead>Notes</TableHead>
          <TableHead>Size</TableHead>
          <TableHead>Uploaded</TableHead>
          <TableHead>By</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {versions.map((version, index) => (
          <TableRow key={version.id}>
            <TableCell>
              <Row gap={1}>
                {`v${String(version.version)}`}
                {index === 0 ? (
                  <StatusChip tone="green" title="The next Publish uses this version">
                    Next Publish
                  </StatusChip>
                ) : null}
              </Row>
            </TableCell>
            <TableCell>{version.versionNotes || <Muted>none</Muted>}</TableCell>
            <TableCell>{fmtBytes(version.size)}</TableCell>
            <TableCell>
              <LocalTime value={version.createdAt} />
            </TableCell>
            <TableCell>{version.uploadedBy ?? <Muted>unknown</Muted>}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
