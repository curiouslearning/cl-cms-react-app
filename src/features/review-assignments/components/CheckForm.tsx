import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import { useId, type ReactNode } from 'react'

import { REVIEW_VERDICTS } from '@/shared/api'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted } from '@/shared/ui/layout'
import { Textarea } from '@/shared/ui/textarea'

import type { AnswerDraft } from '../model/answers'
import { VERDICT_LABELS } from '../model/assignmentWords'

/** The API's limit for a comment. */
const MAX_COMMENT = 500

export interface CheckFormProps {
  readonly question: string
  readonly answer: AnswerDraft
  /** It is being sent, so it can't be changed: what is typed now would be lost. The fields stay, and with them the focus. */
  readonly saving: boolean
  /** The answers that can be given, at least one; the others stay visible, disabled. */
  readonly verdicts: readonly (typeof REVIEW_VERDICTS)[number][]
  readonly problem: string | null
  readonly onChange: (answer: AnswerDraft) => void
  /** The recording it asks about. */
  readonly children?: ReactNode
}

/** Git Issue 62 (US2): one question with Yes, Problem and "I can't check this", and its comment. */
export function CheckForm({ question, answer, saving, verdicts, problem, onChange, children }: CheckFormProps) {
  const id = useId()
  const needsComment = answer.verdict === 'problem' || answer.verdict === 'skipped'
  const aboutComment = problem !== null && answer.verdict !== null
  const settled = !verdicts.includes('skipped')
  return (
    <FormControl component="fieldset" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.75, minWidth: 0 }}>
      <FormLabel component="legend" id={`${id}-question`} sx={{ typography: 'body1', fontWeight: 600, color: 'text.primary', '&.Mui-focused': { color: 'text.primary' }, mb: 0.75 }}>
        {question}
      </FormLabel>
      {children}
      <RadioGroup
        row
        name={`${id}-verdict`}
        value={answer.verdict ?? ''}
        aria-labelledby={`${id}-question`}
        aria-describedby={problem !== null && !aboutComment ? `${id}-problem` : undefined}
        data-invalid={problem !== null && !aboutComment ? 'true' : undefined}
        aria-readonly={saving || undefined}
        onChange={(e) => saving || onChange({ ...answer, verdict: REVIEW_VERDICTS.find((v) => v === e.target.value) ?? null })}
      >
        {REVIEW_VERDICTS.map((verdict) => (
          <FormControlLabel key={verdict} value={verdict} disabled={!verdicts.includes(verdict)} control={<Radio size="small" />} label={VERDICT_LABELS[verdict]} />
        ))}
      </RadioGroup>
      {settled ? <Muted>It set the review status, so it can be changed but no longer skipped.</Muted> : null}
      {problem !== null && !aboutComment ? <ErrorText id={`${id}-problem`}>{problem}</ErrorText> : null}
      <Field>
        <Label htmlFor={`${id}-comment`}>{needsComment ? 'Comment' : 'Comment (optional)'}</Label>
        <Textarea
          id={`${id}-comment`}
          rows={2}
          maxLength={MAX_COMMENT}
          value={answer.comment}
          readOnly={saving}
          aria-required={needsComment || undefined}
          aria-invalid={aboutComment || undefined}
          aria-describedby={aboutComment ? `${id}-problem` : undefined}
          onChange={(e) => onChange({ ...answer, comment: e.target.value })}
        />
        {aboutComment ? <ErrorText id={`${id}-problem`}>{problem}</ErrorText> : null}
      </Field>
    </FormControl>
  )
}
