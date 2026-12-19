# Test Plan: [FEATURE NAME]

**Feature**: `specs/[###-feature]/` | **Branch**: `[###-feature-name]` | **Date**: [DATE]
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: [Draft | Ready for sign-off | Signed off]

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- [User stories / capabilities covered by this feature]

### Out of scope

- [What this plan intentionally does not cover, and why]

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event       | `src/features/[feature]/**/*.spec.tsx` (beside target) |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/[feature]/model/*.spec.ts` (beside target) |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build                      | Vite production build                           | `npm run build`                                  |
| Manual / exploratory       | Browser + assistive tech (see §5)               | n/a                                              |

Each rule is tested once, at the lowest layer that can prove it (TESTSPEC section 2.2); list each criterion under one level only.

**Environments**: Node [version], jsdom (automated); [browsers/devices] (manual).

## 3. Traceability Matrix

Every acceptance criterion in `spec.md` MUST appear here.

| Story | Acceptance criterion (Given/When/Then)         | Spec file → test name                           | Target file                | Status |
| ----- | ---------------------------------------------- | ----------------------------------------------- | -------------------------- | ------ |
| US1   | [AC text]                                      | `[Name].spec.tsx` → "[it(...) name]"            | `[Name].tsx`               | ✅ Pass |
| US1   | [AC text]                                      | Manual (§5): [justification for no automation]  | n/a                        | ⏳      |

## 4. Edge Cases & Negative Tests

| Case                                   | Covered by                         | Status |
| -------------------------------------- | ---------------------------------- | ------ |
| [Boundary / error / empty state]       | `[Name].spec.tsx` → "[it(...)]"    | ✅      |

## 5. Manual & Exploratory Checklist

- [ ] Keyboard-only navigation: every interactive element is reachable and operable
- [ ] Screen reader announces labels and live updates ([NVDA / VoiceOver])
- [ ] Color contrast meets WCAG 2.2 AA (light and dark themes)
- [ ] Responsive layout at 360px, 768px and 1280px widths
- [ ] Cross-browser: Chrome, Firefox, Safari, Edge (latest)
- [ ] [Feature-specific exploratory charter]

## 6. Results

### Latest `npm run verify`

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      |       |
| typecheck   | ✅      |       |
| test        | ✅ [N/N scenarios passed] |  |
| build       | ✅ [bundle gzip size]     |  |

### Coverage (`npm run test:coverage`)

| Scope                         | Statements | Branches | Functions | Lines |
| ----------------------------- | ---------- | -------- | --------- | ----- |
| `src/features/[feature]/`     | [ ]%       | [ ]%     | [ ]%      | [ ]%  |

## 7. Known Gaps & Risks

- [Gap/risk, impact, mitigation or follow-up issue]

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer |      |      |          |
| Reviewer  |      |      |          |
