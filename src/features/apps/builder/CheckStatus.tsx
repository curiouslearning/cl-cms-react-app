import Typography from '@mui/material/Typography'

import { Button } from '@/shared/ui/button'
import { Row } from '@/shared/ui/layout'

import type { CheckState } from './useSchemaCheck'

const plural = (n: number, word: string) => `${String(n)} ${word}${n === 1 ? '' : 's'}`

/**
 * The live check's status (spec 013, US1 scenarios 7, 10): "Checking…" while an edit waits for its answer, the counts
 * once checked, and the failure with Retry. Saving waits for a check without errors.
 */
export function CheckStatus({ state, onRetry }: { readonly state: CheckState; readonly onRetry: () => void }) {
  switch (state.status) {
    case 'off':
      return null
    case 'checking':
      return (
        <Typography role="status" variant="body2" color="textSecondary">
          Checking…
        </Typography>
      )
    case 'failed':
      return (
        <Row>
          <Typography role="alert" variant="body2" color="error">
            The check failed: {state.message} Saving waits for a successful check.
          </Typography>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </Row>
      )
    case 'ready': {
      const { errors, warnings } = state.result
      const summary = errors.length || warnings.length ? `${plural(errors.length, 'error')}, ${plural(warnings.length, 'warning')}.` : 'No problems.'
      return (
        <Typography role="status" variant="body2" color={errors.length ? 'error' : 'textSecondary'}>
          Checked: {summary} {errors.length ? 'Fix the errors before saving.' : 'Ready to save.'}
        </Typography>
      )
    }
    default: {
      const unknown: never = state
      return unknown
    }
  }
}
