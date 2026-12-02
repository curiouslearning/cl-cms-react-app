import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Fragment, type ReactNode } from 'react'

import type { InventoryItem } from '@/shared/api'

import { languageName, type EngineNode } from '../model/buildTree'
import { ItemLine } from './ItemLine'

export interface InventoryTreeProps {
  readonly engines: readonly EngineNode[]
  /** Renders the orientation control (or tag) at the top of an engine's expanded content. */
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

/**
 * A `<summary>` row: keyboard-operable by the platform, styled by the theme. As a flex row it loses the native
 * disclosure triangle (QA MUI-4), so a chevron takes its place: right when closed, down when open.
 */
const summarySx = {
  cursor: 'pointer',
  userSelect: 'none',
  py: 1,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 1,
  listStyle: 'none',
  '&::-webkit-details-marker': { display: 'none' },
  '& > svg': { color: 'text.secondary', transition: 'transform 150ms' },
  'details[open] > & > svg': { transform: 'rotate(90deg)' },
  '@media (prefers-reduced-motion: reduce)': { '& > svg': { transition: 'none' } },
} as const

function Summary({ children }: { readonly children: ReactNode }) {
  return (
    <Box component="summary" sx={summarySx}>
      <ChevronRightIcon aria-hidden="true" fontSize="small" />
      {children}
    </Box>
  )
}

/** A plain list for the item lines (no bullets, no indent). */
const listSx = { listStyle: 'none', m: 0, p: 0 } as const

function Title({ children }: { readonly children: ReactNode }) {
  return (
    <Typography component="span" sx={{ fontWeight: 600 }}>
      {children}
    </Typography>
  )
}

function Meta({ children }: { readonly children: ReactNode }) {
  return (
    <Typography component="span" variant="caption" color="textSecondary">
      {children}
    </Typography>
  )
}

/** Engine → core → language pack tree (spec US3 scenario 1). Native `<details>` keep their disclosure semantics. */
export function InventoryTree({ engines, renderOrientation, renderItem }: InventoryTreeProps) {
  return (
    <Stack sx={{ gap: 1.5 }}>
      {engines.map((engine) => {
        const empty = engine.engineItems.length === 0 && engine.cores.length === 0 && engine.langs.length === 0
        return (
          <Paper key={engine.slug} component="details" open variant="outlined" sx={{ borderRadius: 3, px: 2, py: 0.5 }}>
            <Summary>
              <Title>{engine.title}</Title>{' '}
              <Meta>
                {engine.slug} · {engine.countLabel}
              </Meta>
            </Summary>
            <Box sx={{ pb: 1 }}>
              {/* Not inside <summary>: a control there would be nested in the disclosure button (axe nested-interactive). */}
              {renderOrientation ? <Box sx={{ pl: 2, pb: 0.5 }}>{renderOrientation(engine)}</Box> : null}
              {empty ? (
                <Typography variant="caption" color="textSecondary" component="p" sx={{ pl: 2 }}>
                  No content yet.
                </Typography>
              ) : null}
              <Box component="ul" tabIndex={-1} aria-label={`${engine.title} content`} sx={listSx}>
                <Lines items={engine.engineItems} label={() => 'Engine runtime'} renderItem={renderItem} />
                {engine.cores.map((core) => (
                  <Box component="li" key={core.slug} sx={{ listStyle: 'none' }}>
                    <Paper component="details" variant="outlined" sx={{ my: 1, ml: 2, px: 1.5, bgcolor: 'action.hover' }}>
                      <Summary>
                        <Title>{core.title}</Title> <Meta>core · {core.langs.length} lang</Meta>
                      </Summary>
                      {core.coreItems.length === 0 && core.langs.length === 0 ? (
                        <Typography variant="caption" color="textSecondary" component="p" sx={{ pb: 1, pl: 2 }}>
                          Empty
                        </Typography>
                      ) : (
                        <Box component="ul" tabIndex={-1} aria-label={`${core.title} content`} sx={{ ...listSx, pb: 1 }}>
                          <Lines items={core.coreItems} label={() => 'Core pack'} renderItem={renderItem} />
                          <Lines items={core.langs} label={languageName} renderItem={renderItem} />
                        </Box>
                      )}
                    </Paper>
                  </Box>
                ))}
                <Lines items={engine.langs} label={languageName} renderItem={renderItem} />
              </Box>
            </Box>
          </Paper>
        )
      })}
    </Stack>
  )
}
