import ToggleButton from '@mui/material/ToggleButton'
import type { Ref } from 'react'

import type { Language, StateMachineConfig } from '@/shared/api'
import { FilterBar } from '@/shared/ui/filter-bar'

import { filterChips, type StatusFilter } from '../model/statusFilter'

interface LanguageStatusFilterProps {
  readonly config: StateMachineConfig
  readonly languages: readonly Language[]
  readonly value: StatusFilter
  readonly onChange: (value: StatusFilter) => void
  /** Where focus goes when the row someone just changed leaves the filtered list (WCAG 2.4.3). */
  readonly groupRef?: Ref<HTMLDivElement>
}

/**
 * "All N" plus one chip per status of the API's state config. A named group of toggle buttons (`aria-pressed`, one
 * pressed at a time): it filters one table, so it is not a tab list (spec 017, D4, FR-001).
 */
export function LanguageStatusFilter({ config, languages, value, onChange, groupRef }: LanguageStatusFilterProps) {
  return (
    <FilterBar label="Filter by status" {...(groupRef ? { groupRef } : {})}>
      {filterChips(config, languages).map((chip) => (
        <ToggleButton
          key={chip.value}
          value={chip.value}
          selected={chip.value === value}
          size="small"
          onChange={() => onChange(chip.value)}
          aria-label={`${chip.label}, ${String(chip.count)} languages`}
          sx={{ textTransform: 'none', borderRadius: 4, px: 1.5, py: 0.25 }}
        >
          {chip.label} ({chip.count})
        </ToggleButton>
      ))}
    </FilterBar>
  )
}
