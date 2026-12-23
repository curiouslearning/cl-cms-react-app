import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useId, useState, type FormEvent } from 'react'

import { errorMessage, useApi, type ReservedEngine } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { NativeSelect } from '@/shared/ui/native-select'
import { useToast } from '@/shared/ui/toast-context'

import { coreLevelEngines, slugProblem } from '../model/uploadRules'

const PERMANENT = 'This identity is permanent. It can never be renamed, deleted, or reused.'

/** Reserve a permanent engine slug before its first upload (US5 scenario 1). */
export function ReserveEngineCard({ onReserved }: { readonly onReserved: (slug: string) => void }) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const id = useId()
  const [slug, setSlug] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const value = slug.trim()
    if (!value) {
      toast.show('Enter an engine slug', 'error')
      return
    }
    const problem = slugProblem('engine', value)
    if (problem) {
      toast.show(problem, 'error')
      return
    }
    if (!(await confirm({ title: `Reserve engine slug "${value}"?`, description: PERMANENT, confirmLabel: 'Reserve' }))) return
    try {
      await api.slugs.reserveEngine(value)
      setSlug('')
      toast.show('Engine slug reserved')
      onReserved(value)
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  return (
    <Card aria-label="Create engine slug">
      <CardTitle>Create engine slug</CardTitle>
      <CardDescription>Reserve the permanent game identity before its first upload. It can never be renamed, deleted, or reused.</CardDescription>
      <Stack component="form" direction="row" onSubmit={(e) => void submit(e)} sx={{ flexWrap: 'wrap', alignItems: 'flex-end', gap: 1.5 }}>
        <Stack sx={{ gap: 0.75, minWidth: 240, flex: 1 }}>
          <Label htmlFor={id}>New engine slug</Label>
          <Input id={id} value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="word-garden" />
        </Stack>
        <Button type="submit">Create engine slug</Button>
      </Stack>
    </Card>
  )
}

interface ReserveCoreCardProps {
  readonly engines: readonly ReservedEngine[]
  readonly onReserved: (engineSlug: string, slug: string) => void
}

/** Reserve a permanent core slug for an initialized core-level engine (US5 scenario 2). */
export function ReserveCoreCard({ engines, onReserved }: ReserveCoreCardProps) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const id = useId()
  const [engineSlug, setEngineSlug] = useState('')
  const [slug, setSlug] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const value = slug.trim()
    if (!engineSlug || !value) {
      toast.show('Pick an engine and enter a core slug', 'error')
      return
    }
    const problem = slugProblem('core', value)
    if (problem) {
      toast.show(problem, 'error')
      return
    }
    if (!(await confirm({ title: `Reserve core slug "${engineSlug}/${value}"?`, description: PERMANENT, confirmLabel: 'Reserve' }))) return
    try {
      await api.slugs.reserveCore(engineSlug, value)
      setSlug('')
      toast.show('Core slug reserved')
      onReserved(engineSlug, value)
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  return (
    <Card aria-label="Create core slug">
      <CardTitle>Create core slug</CardTitle>
      <CardDescription>
        For an initialized engine + core + language game, reserve each permanent content-unit identity before its first core
        upload.
      </CardDescription>
      <Box component="form" onSubmit={(e) => void submit(e)} sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr auto' }, alignItems: { sm: 'end' } }}>
        <Stack sx={{ gap: 0.75, minWidth: 0 }}>
          <Label htmlFor={`${id}-engine`}>Initialized core-level engine</Label>
          <NativeSelect id={`${id}-engine`} value={engineSlug} onChange={(e) => setEngineSlug(e.target.value)}>
            <option value="">— pick an initialized core-level engine —</option>
            {coreLevelEngines(engines).map((e) => (
              <option key={e.slug} value={e.slug}>
                {e.slug}
              </option>
            ))}
          </NativeSelect>
        </Stack>
        <Stack sx={{ gap: 0.75, minWidth: 0 }}>
          <Label htmlFor={`${id}-slug`}>New core slug</Label>
          <Input id={`${id}-slug`} value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="the-fox" />
        </Stack>
        <Button type="submit">Create core slug</Button>
      </Box>
    </Card>
  )
}
