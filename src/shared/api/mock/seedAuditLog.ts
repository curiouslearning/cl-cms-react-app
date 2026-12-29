import type { AuditEntry } from '../types'

const ADMIN = { userId: '00000000-0000-4000-8000-000000000001', email: 'admin@curiouslearning.org' }
const EDITOR = { userId: '00000000-0000-4000-8000-000000000003', email: 'editor@curiouslearning.org' }
/** Deactivated since: what they did stays in the log. */
const FORMER = { userId: '00000000-0000-4000-8000-000000000005', email: 'former@partner.org' }

const base = { outcome: 'succeeded', revision: null, rollbackOf: null, languages: [], manifests: [], reason: null, change: null } as const

/** Git Issue 171: one entry of each sort the Audit log page shows. */
export function auditEntries(): AuditEntry[] {
  return [
    {
      ...base,
      id: 'audit-1',
      kind: 'change',
      at: '2026-09-08T08:15:00.000Z',
      actor: FORMER,
      change: { via: 'session', operation: 'PATCH /api/words/{id}', path: '/api/words/w-1', records: ['w-1'], status: 200, tokenId: null, access: null },
      recordType: 'library',
    },
    {
      ...base,
      id: 'audit-2',
      kind: 'publish',
      outcome: 'failed',
      at: '2026-09-20T10:00:00.000Z',
      actor: EDITOR,
      revision: 2,
      reason: { code: 'MISSING_FILES', message: 'Some files are missing from storage.' },
      recordType: 'publish',
    },
    {
      ...base,
      id: 'audit-3',
      kind: 'publish',
      at: '2026-09-21T10:00:00.000Z',
      actor: EDITOR,
      revision: 3,
      languages: ['en', 'sw'],
      manifests: [
        { langCode: 'en', manifestId: 'manifest-en', version: 4 },
        { langCode: 'sw', manifestId: 'manifest-sw', version: 2 },
      ],
      recordType: 'publish',
    },
    {
      ...base,
      id: 'audit-4',
      kind: 'change',
      at: '2026-09-25T14:30:00.000Z',
      actor: EDITOR,
      change: { via: 'mcp', operation: 'library_upsert_assets', path: null, records: ['w-1', 'w-2'], status: null, tokenId: 'tok-3', access: null },
      recordType: 'library',
    },
    {
      ...base,
      id: 'audit-5',
      kind: 'change',
      at: '2026-09-28T09:05:00.000Z',
      actor: ADMIN,
      change: {
        via: 'session',
        operation: 'POST /api/languages/{code}/status',
        path: '/api/languages/haitian-creole/status',
        records: ['haitian-creole'],
        status: 200,
        tokenId: null,
        access: null,
      },
      recordType: 'language',
    },
    {
      ...base,
      id: 'audit-6',
      kind: 'promote',
      at: '2026-09-29T16:45:00.000Z',
      actor: ADMIN,
      languages: ['haitian-creole'],
      manifests: [{ langCode: 'haitian-creole', manifestId: 'manifest-ht', version: 1 }],
      recordType: 'manifest',
    },
  ]
}
