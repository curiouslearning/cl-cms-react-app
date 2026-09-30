import { Minus, Plus, RotateCcw } from 'lucide-react'

import { Button } from '@/shared/ui/button'

import type { CounterOptions } from '../model/counter'
import { useCounter } from '../model/useCounter'

export type CounterProps = CounterOptions

export function Counter(props: CounterProps) {
  const { value, max, canIncrement, canDecrement, increment, decrement, reset } = useCounter(props)

  return (
    <section aria-labelledby="counter-heading" className="flex flex-col items-center gap-4 rounded-xl border bg-card p-6 shadow-sm">
      <h2 id="counter-heading" className="text-lg font-semibold">
        Counter
      </h2>
      <output aria-live="polite" aria-label="Current count" className="text-5xl font-bold tabular-nums">
        {value}
      </output>
      <p className="text-sm text-muted-foreground">Maximum: {max}</p>
      <div className="flex gap-2">
        <Button variant="outline" size="icon" aria-label="Decrement" onClick={decrement} disabled={!canDecrement}>
          <Minus />
        </Button>
        <Button size="icon" aria-label="Increment" onClick={increment} disabled={!canIncrement}>
          <Plus />
        </Button>
        <Button variant="ghost" onClick={reset}>
          <RotateCcw />
          Reset
        </Button>
      </div>
    </section>
  )
}
