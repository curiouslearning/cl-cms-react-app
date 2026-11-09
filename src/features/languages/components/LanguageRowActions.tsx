import { useRef, useState } from 'react'
import { Link } from 'react-router'

import { errorMessage, useApi, type LanguageStatus, type LanguageWithCounts, type StateMachineConfig } from '@/shared/api'
import { stateLabel, transitionOf } from '@/shared/lib/stateConfig'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Row } from '@/shared/ui/layout'
import { useToast } from '@/shared/ui/toast-context'

import { deleteBlockReason, seedSummary } from '../model/languageRules'

interface LanguageRowActionsProps {
  readonly language: LanguageWithCounts
  readonly config: StateMachineConfig
  /** Called after any status change or seed attempt, successful or not, so the row shows what is true now. */
  readonly onChanged: () => void
  readonly onDelete: (language: LanguageWithCounts) => void
}

/**
 * A language's actions: Edit, one button per entry of its `allowedTransitions` (their names and confirmation text come
 * from the API's state config; whether a move is allowed is the API's answer, never decided here), "Seed from template"
 * while it is in setup, and Delete (spec 017, FR-004 to FR-006, FR-018).
 */
export function LanguageRowActions({ language, config, onChanged, onDelete }: LanguageRowActionsProps) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  // A second click while a call runs does nothing; the buttons stay focusable (`aria-disabled`, not `disabled`).
  const running = useRef(false)
  const blocked = deleteBlockReason(language)

  const move = async (to: LanguageStatus) => {
    if (running.current) return
    const step = transitionOf(config, language.status, to)
    const label = step?.label ?? stateLabel(config, to)
    // Held from the click, so a second click cannot open a second confirmation or start a second call.
    running.current = true
    setBusy(true)
    try {
      if (step?.confirm) {
        const ok = await confirm({
          title: `${label} language "${language.code}" (${language.displayName})?`,
          description: step.confirm,
          confirmLabel: label,
          destructive: true,
        })
        if (!ok) {
          running.current = false
          setBusy(false)
          return
        }
      }
      const updated = await api.languages.setStatus(language.code, to)
      toast.show(`Language "${language.code}" is now ${stateLabel(config, updated.status)}`)
    } catch (e) {
      // A refused move (409 INVALID_TRANSITION) means the row was stale: the API's message is shown, then the row reloads.
      toast.show(errorMessage(e), 'error')
    } finally {
      running.current = false
      setBusy(false)
      onChanged()
    }
  }

  const seed = async () => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      toast.show(`Language "${language.code}": ${seedSummary(await api.languages.seedFromTemplate(language.code))}`)
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    } finally {
      running.current = false
      setBusy(false)
      onChanged()
    }
  }

  return (
    <Row>
      <Button asChild variant="outline" size="sm">
        <Link to={`/languages/${encodeURIComponent(language.code)}/edit`} aria-label={`Edit ${language.code}`} data-language-edit={language.code}>
          Edit
        </Link>
      </Button>
      {language.allowedTransitions.map((to) => {
        const label = transitionOf(config, language.status, to)?.label ?? stateLabel(config, to)
        return (
          <Button
            key={to}
            variant="outline"
            size="sm"
            aria-disabled={busy || undefined}
            aria-label={`${label} ${language.code}`}
            onClick={() => void move(to)}
          >
            {label}
          </Button>
        )
      })}
      {/* Seeding is for a language still in setup: the state machine's initial state (the API refuses it otherwise). */}
      {language.status === config.initial ? (
        <Button
          variant="outline"
          size="sm"
          aria-disabled={busy || undefined}
          aria-label={`Seed from template for ${language.code}`}
          title="Copy the English words and sentences into this language (safe to repeat)"
          onClick={() => void seed()}
        >
          Seed from template
        </Button>
      ) : null}
      <Button
        variant="destructive"
        size="sm"
        disabled={blocked !== null}
        title={blocked ?? 'Delete this language (it has no content)'}
        aria-label={`Delete ${language.code}`}
        onClick={() => onDelete(language)}
      >
        Delete
      </Button>
    </Row>
  )
}
