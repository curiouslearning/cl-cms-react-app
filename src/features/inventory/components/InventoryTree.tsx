import { Fragment, type ReactNode } from 'react'

import type { InventoryItem } from '@/shared/api'

import { languageName, type EngineNode } from '../model/buildTree'
import { ItemLine } from './ItemLine'

export interface InventoryTreeProps {
  readonly engines: readonly EngineNode[]
  /** Renders the orientation control (or tag) in an engine's summary. */
  readonly renderOrientation?: (engine: EngineNode) => ReactNode
  /** Customizes each item line (channel actions, notes, preview). */
  readonly renderItem?: (item: InventoryItem, label: string) => ReactNode
}

interface LinesProps {
  readonly items: readonly InventoryItem[]
  readonly label: (item: InventoryItem) => string
  readonly renderItem: InventoryTreeProps['renderItem']
}

function Lines({ items, label, renderItem }: LinesProps) {
  return (
    <>
      {items.map((item) => (
        <Fragment key={item.id}>
          {renderItem ? renderItem(item, label(item)) : <ItemLine item={item} label={label(item)} />}
        </Fragment>
      ))}
    </>
  )
}

/** Engine → core → language pack tree (spec US3 scenario 1). */
export function InventoryTree({ engines, renderOrientation, renderItem }: InventoryTreeProps) {
  return (
    <div className="flex flex-col gap-3">
      {engines.map((engine) => {
        const empty = engine.engineItems.length === 0 && engine.cores.length === 0 && engine.langs.length === 0
        return (
          <details key={engine.slug} open className="bg-card rounded-xl border px-4 py-1">
            <summary className="flex cursor-pointer flex-wrap items-center gap-2 py-2 select-none">
              <span className="font-semibold">{engine.title}</span>{' '}
              <span className="text-muted-foreground text-xs">
                {engine.slug} · {engine.countLabel}
              </span>
              {renderOrientation?.(engine)}
            </summary>
            <div className="pb-2">
              {empty ? <p className="text-muted-foreground pl-4 text-xs">No content yet.</p> : null}
              <ul aria-label={`${engine.title} content`}>
                <Lines items={engine.engineItems} label={() => 'Engine runtime'} renderItem={renderItem} />
                {engine.cores.map((core) => (
                  <li key={core.slug} className="list-none">
                    <details className="bg-muted/40 my-2 ml-4 rounded-lg border px-3">
                      <summary className="cursor-pointer py-2 select-none">
                        <span className="font-semibold">{core.title}</span>{' '}
                        <span className="text-muted-foreground text-xs">core · {core.langs.length} lang</span>
                      </summary>
                      {core.coreItems.length === 0 && core.langs.length === 0 ? (
                        <p className="text-muted-foreground pb-2 pl-4 text-xs">Empty</p>
                      ) : (
                        <ul aria-label={`${core.title} content`} className="pb-2">
                          <Lines items={core.coreItems} label={() => 'Core pack'} renderItem={renderItem} />
                          <Lines items={core.langs} label={languageName} renderItem={renderItem} />
                        </ul>
                      )}
                    </details>
                  </li>
                ))}
                <Lines items={engine.langs} label={languageName} renderItem={renderItem} />
              </ul>
            </div>
          </details>
        )
      })}
    </div>
  )
}
