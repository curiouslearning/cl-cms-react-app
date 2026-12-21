import type { TierVersion } from '@/shared/api'
import { fmtBytes } from '@/shared/lib/format'
import { Muted } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

/**
 * A tier's versions, newest first. None is marked as what the next Publish uses (Git Issue 148): Publish ships the
 * versions the language manifests pin; a language tier's app says whether the next Publish ships it.
 */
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
        {versions.map((version) => (
          <TableRow key={version.id}>
            <TableCell>{`v${String(version.version)}`}</TableCell>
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
