import type { ReactNode } from 'react'

import { Button } from './button'
import { ErrorText, Row } from './layout'

/**
 * A delete refused because contents reference the item (409 `REFERENCED`, spec 013, US7 scenario 3): how many, and a
 * way to see where.
 */
export function ReferencedNotice({ what, count, onShow }: { readonly what: ReactNode; readonly count: number; readonly onShow?: (() => void) | undefined }) {
  return (
    <Row>
      <ErrorText>
        {what}
        {` is used by ${String(count)} content${count === 1 ? '' : 's'} and can’t be deleted while they reference it.`}
      </ErrorText>
      {onShow ? (
        <Button variant="outline" size="sm" onClick={onShow}>
          Show where
        </Button>
      ) : null}
    </Row>
  )
}
