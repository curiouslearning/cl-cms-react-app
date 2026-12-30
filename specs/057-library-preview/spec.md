# Feature: Play a game with the library as it is now

**Branch**: `57-library-preview` | **Created**: 2026-12-31 | **Status**: Built
**Issue**: Git Issue #57 (F11), the library half. **Requirements**: R-20, R-29.
**API part**: `specs/057-library-preview/` in the API repo; it is released first.

## Scope

Decided by the owner on 30 December 2026: a game can be played with changed library assets before they are published.
Playing gameplay data that is still being edited waits for the structure editor (Git Issues #54 and #56).

## User Story 1 (P1): play from the language page

As a member of staff, I play a language's game with the letters, words and recordings as they are now, before anyone
publishes them.

1. **Given** a language's Apps tab, **when** any member of staff presses "Play draft" on a game, **then** the game opens
   in the preview dialog with the library as it is now, whatever the manifest's state.
2. **Given** that dialog, **then** it says it is a draft, that nothing in it reaches the apps, how long it lasts, and that a
   check on a real phone is still to be done by hand.
3. **Given** a game with several gameplay documents, **when** the person picks another one, **then** the game starts again
   with it, and focus stays on the choice.
4. **Given** a game that cannot be played (no pack, no gameplay data, a reference that no longer resolves), **then** the
   dialog says why, in the API's words.
5. **Given** a removed game, **then** it has no "Play draft".

## Requirements

- **FR-001**: every "Play draft" asks for a new preview; nothing else is written, and the Apps tab does not change.
- **FR-002**: the game frame, its sandbox, the console and the 25-second watchdog are those of S21.
- **FR-003**: the dialog has no accessibility violation (`jest-axe`).

## Clarifications (answered from the specs and the API part)

- Q: Who sees the button? A: every staff role: a preview changes nothing (R-20). Reviewers have no language page.
- Q: Starting at one level? A: out; the game starts at its own first screen.
- Q: Does an app that is off have it? A: yes: trying it before switching it on is the point.
