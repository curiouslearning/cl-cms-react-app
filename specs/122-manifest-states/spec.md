# Feature Specification: Manifest states and promote (web)

**Feature Branch**: `122-manifest-states-web` (from `origin/develop` at `9a3541c`)

**Created**: 2026-12-19

**Status**: Ready (clarified and analyzed by the agent; answers recorded below)

**Input**: GitHub issue #122 in curiouslearning/cl-cms-express-api ("F13 · Manifest states and promote"), its comment
of 19 Dec 2026, and its API part (API pull request #156, branch `122-manifest-states`, not merged yet: its
`docs/openapi.yaml`, its PRD R-55 and its `specs/122-manifest-states/spec.md` with the project owner's decisions of
19 Dec 2026). This folder is the web part: the state of each manifest on the Manifests page, and Promote and Move back.

**Issue**: #122 in curiouslearning/cl-cms-express-api; the folder number matches it (`specs/122-…` is free here).
Roadmap: CMS Product Features, Stage 3, **F13** (environment tags). The API part's spec calls the web part #123 (the
Manifests page issue); this work is filed under #122, which owns the states.

**Release**: the API part is not released to `main` without this web part (decision 2 of 19 Dec 2026): the API part
makes new manifests start in Development, and only this screen can promote them. The two are released together.

**Requirements touched**: **R-55** (manifest states, promote and move back: this change gives it its web screen),
**R-52** (a manifest in QA cannot be changed: the page says so and offers no change), **R-33** (the preview's new drop
reason, a language manifest in Development), **R-32** (Publish ships the language manifests in QA and Production, not
Development: said on the manifest's note), **R-46** (the new dialogs' accessibility and focus).

## How it works, from the API (read only here)

| | Development | QA | Production |
|---|---|---|---|
| Reached by | Created (new language, new study, pilot or other manifest); moved back from QA | Promote (editor, session), cross-check passing | Publish of a language manifest in QA; every manifest made before states |
| Can be changed | Yes | **No** (409 `MANIFEST_IN_QA`): move it back first | Yes, and it stays Production; the change ships at the next Publish |
| Shipped by Publish | No (a live language whose language manifest is in Development is dropped, reason `manifest-in-development`) | Yes, and Publish moves it to Production | Yes |

Routes: `POST /api/game-manifests/{id}/promotion` and `/demotion`, session only, roles `admin` and `user`, optional
body `{ expectedVersion }`, answer the manifest (`state` `qa` / `development`, version unchanged). Refusals:
`CROSS_CHECK_FAILED` (409, `details.games`: `{ appKey, status, message }` of each game that would ship and is
`blocking` or `check-failed`), `NOTHING_TO_PROMOTE` (422), `MANIFEST_NOT_IN_DEVELOPMENT` and `MANIFEST_NOT_IN_QA`
(409, `details.state`), `MANIFEST_CHANGED` (409), 404, 503 `SERVICE_UNAVAILABLE`. Every summary carries `state`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See each manifest's state (Priority: P1)

Anyone signed in sees, on the Manifests page, whether each manifest is in Development, QA or Production: a chip beside
its name in the list and in the manifest's header, with the state in words (not by colour alone), readable in light and
dark themes.

**Independent Test**: open the Manifests page on the mock: the list shows "Production" on English, "QA" on Haitian
Creole and "Development" on Hindi and Zulu; opening Haitian Creole shows "QA" beside its name.

**Acceptance Scenarios**:

1. **Given** manifests in each state, **When** the list shows, **Then** each row has a chip "Development", "QA" or
   "Production" after its name.
2. **Given** a manifest, **When** it opens, **Then** its header shows the purpose chip and the state chip.
3. **Given** a language manifest, **When** it opens, **Then** its note says what the next Publish does with it: in
   Development it skips the language (promote it to QA first); in QA it ships it and makes it Production; in Production
   it ships its games that ship, as today.

---

### User Story 2 - Promote to QA, and move back (Priority: P1)

An editor (`admin` or `user`) promotes a manifest in Development to QA, and moves one in QA back to Development, each
after a confirmation that says what will happen. Contributors are offered neither.

**Independent Test**: as an editor on the mock, open a manifest in Development, choose "Promote to QA", confirm: the
chip and the list say QA, a toast says so, and focus is on "Move back to Development". Move it back the same way.

**Acceptance Scenarios**:

1. **Given** an editor and a manifest in Development, **When** they choose "Promote to QA" and confirm, **Then** the
   manifest is promoted (`POST …/promotion` with the shown version), the header and the list show QA, a toast says
   "Promoted to QA", and focus moves to "Move back to Development".
2. **Given** an editor and a manifest in QA, **When** they choose "Move back to Development" and confirm, **Then** it
   is moved back, the header and the list show Development, a toast says "Moved back to Development", and focus moves
   to "Promote to QA".
3. **Given** the confirmation, **When** they cancel, **Then** nothing is sent.
4. **Given** a manifest in Production, **Then** neither action is offered (only Publish reaches it).
5. **Given** a contributor, **Then** neither action is offered.
6. **Given** a refusal, **Then** a plain message shows in the manifest's panel (role `alert`) and stays until the next
   action: `CROSS_CHECK_FAILED` lists each game that fails (its title, "short of library assets" or "its asset check
   couldn't run", and the API's message when there is one) with a link to the language's assets; `NOTHING_TO_PROMOTE`
   says no game of the manifest ships; any other refusal says "Couldn't <promote it to QA / move it back>: <reason>".
7. **Given** a stale page (`MANIFEST_CHANGED`, `MANIFEST_NOT_IN_DEVELOPMENT`, `MANIFEST_NOT_IN_QA`, 404), **Then** the
   page says so, and reads the manifest and the list again.
8. **Given** a promote or move back running, **Then** the page's controls are `aria-disabled` and a second request is
   not sent.

---

### User Story 3 - A manifest in QA cannot be changed (Priority: P1)

While a manifest is in QA the page offers no change the API would refuse, and says why; a manifest in Production stays
editable.

**Acceptance Scenarios**:

1. **Given** an editor and a manifest in QA, **Then** no pin select, game action, "Add a game", "Edit name and
   description" or "Delete manifest" is offered, and a note says "This manifest is in QA, so it can't be changed: QA
   keeps exactly what was promoted. Move it back to Development to change it."
2. **Given** an editor and a manifest in Production or Development, **Then** every change is offered as before.
3. **Given** another editor promoted the manifest after the page was read, **When** a change is refused with
   `MANIFEST_IN_QA`, **Then** the page says the manifest is now in QA and reads it again (it then shows as in 3.1).
4. **Given** the Languages Apps tab of a language whose language manifest is in QA, **When** a change is refused with
   `MANIFEST_IN_QA`, **Then** the existing message shows the API's reason and the change is undone (no new Apps tab
   screen; the mock refuses as the API does).

---

### User Story 4 - The mock answers as the API (Priority: P2)

The mock API keeps a state on each manifest, answers promote and move back with the API's refusals, refuses changes of
a manifest in QA (its Apps tab too), skips Development in its Publish and moves published QA manifests to Production,
and seeds manifests in more than one state.

**Acceptance Scenarios**:

1. **Given** the seed, **Then** English, Swahili and Bengali are Production, Haitian Creole QA, Hindi and Zulu
   Development; a language added later and a new study, pilot or other manifest start in Development.
2. **Given** promote and move back, **Then** the mock checks the state, then the version, then the cross-check
   (`blocking` or `check-failed` of a game that would ship), then that a game ships, in the API's order and with its
   codes and details; neither raises the version.
3. **Given** a Publish, **Then** a language whose language manifest is in Development is not shipped (a live one is
   dropped with `manifest-in-development`), and each published language manifest in QA becomes Production.

---

### User Story 5 - Publish says why a language leaves (Priority: P3)

The Publish preview names the new drop reason: "Dropped: its language manifest is in Development". Home reads the same
reason without failing.

### Edge Cases

- An unknown state is refused by the decoder (the contract's enum), as an unknown purpose is.
- `CROSS_CHECK_FAILED` without `details.games`, or naming a game the manifest no longer lists: the message says the
  games fail their asset check without the list, or names the game by its key.
- A refusal shown in the panel is cleared by the next promote, move back or change.
- The QA location's files are not linked (decision 4: where QA files live is still to settle with the parent app
  team).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The client MUST decode `state` (`development`, `qa`, `production`) on every manifest summary and
  manifest, and offer `gameManifests.promote(id, expectedVersion)` and `gameManifests.demote(id, expectedVersion)`
  (`POST /api/game-manifests/{id}/promotion` / `/demotion` with `{ expectedVersion }`).
- **FR-002**: The list and the header MUST show the state as a `StatusChip` with its word: Development (grey), QA
  (amber), Production (green).
- **FR-003**: Editors MUST be offered "Promote to QA" on a manifest in Development and "Move back to Development" on
  one in QA, each behind a confirmation saying what happens; none on Production; none for contributors.
- **FR-004**: After a successful promote or move back the page MUST show the answered manifest, read the list again,
  toast, and move focus to the other action.
- **FR-005**: Promote and move back refusals MUST show as plain messages in the panel; `CROSS_CHECK_FAILED` lists the
  failing games from `details.games`; stale-state refusals read the manifest and the list again.
- **FR-006**: A manifest in QA MUST offer no change and MUST say why; `MANIFEST_IN_QA` on any change reads the manifest
  again with a message.
- **FR-007**: The language manifest's note MUST say what the next Publish does in each state.
- **FR-008**: The preview's drop reason `manifest-in-development` MUST be decoded (Publish and Home) and shown in words
  on Publish.
- **FR-009**: The mock MUST answer state, promote, move back, `MANIFEST_IN_QA` (manifests and Apps tab) and the
  Publish rule as the API does, with seed manifests in all three states.
- **FR-010**: The new dialogs MUST pass `axe(document.body)` in the feature's own specs; the page stays in the shared
  `SECTIONS` sweep, unchanged.
- **FR-011**: No QA file link is shown.

### Key Entities

- **GameManifestState**: `'development' | 'qa' | 'production'`, on `GameManifestSummary` (and so `GameManifest`).
- **Cross-check failure**: `{ appKey, status, message }`, read from `details.games` of `CROSS_CHECK_FAILED`.

## Success Criteria *(mandatory)*

- **SC-001**: On the mock, every manifest shows its state in the list and the header in words.
- **SC-002**: An editor promotes or moves back a manifest in two actions (the button, confirm).
- **SC-003**: Zero axe violations on the page and with each new confirmation open.
- **SC-004**: The page shows no sideways scroll at 360, 768, 1024 and 1440 px (the chips and actions wrap; the games
  table keeps its own scroll region).

## Assumptions

- The API contract of pull request #156 is final for this work; the contract snapshot is refreshed from it.
- The cross-check statuses reuse the asset check's meaning: `blocking` is short of library assets, `check-failed`
  could not run.

## Clarifications

### Session 2026-12-19 (answered by the agent, with reasons)

- Q: UISPEC S37 says "their chip and three steps". Are the three steps a stepper? → A: **No stepper**: the state chip,
  the note that says what Publish does in each state, and the two actions carry the three steps. The scope names a chip
  and the two actions; a stepper would repeat the chip.
- Q: Should "Promote to QA" be disabled while the page's checks show a short game? → A: **No**, offered, and the API
  answers. The web app has no business rules of its own (PRD section 3); the checks on the page can be stale, and the
  refusal lists exactly what is missing. The confirmation mentions the cross-check.
- Q: Toast or in-page message for refusals? → A: **In the panel**, role `alert`, kept until the next action: the
  cross-check list can be long and needs a link; a toast times out.
- Q: Where does focus go after a promote or move back? → A: To the other action (it replaces the one used, which
  unmounts). On a refusal or Cancel, MUI returns focus to the button used.
- Q: Hide or disable the changes of a manifest in QA? → A: **Not rendered**, with a note saying why and what to do:
  disabled controls that never enable would each need their own explanation; contributors already get this read-only
  view.
- Q: Chip tones? → A: Development grey (nothing ships), QA amber (on its way), Production green (live): the existing
  status palette, whose contrast `theme.spec.tsx` checks in light and dark; the word is always shown.
- Q: The Languages Apps tab also writes the language manifest. A new screen state there? → A: **No**: its existing
  failure message shows the API's reason and undoes the change; the mock now refuses there too. A state hint on the
  Apps tab is left for later (listed in the pull request).
- Q: Does the mock's Publish follow the states? → A: **Yes, minimally**: it skips languages whose language manifest is
  in Development (drop reason `manifest-in-development` for a live one) and moves published QA language manifests to
  Production, so the sample data tells one story.
- Q: Where do QA files live, and are they linked? → A: Not linked (decision 4 of 19 Dec 2026).

### Analyze (2026-12-19)

- Coverage: FR-001 → T001, T002; FR-002 → T004; FR-003, FR-004, FR-005, FR-010 → T005; FR-006, FR-007 → T006; FR-008
  → T003; FR-009 → T001 to T003; FR-011 → nothing to build. Documents: T007 to T011.
- Terminology: "move back" in words, `demote` / `demotion` in the client and the route; "promote" in both.
- Constitution: no new dependency; `StatusChip`; dialogs through `useConfirm` (MUI's focus trap and return); each rule
  tested once at its lowest layer (words in `model/` specs, decoding in `http/`, mock rules in `mock/`, the page's
  wiring in `ManifestPage.spec.tsx`).
- The contract snapshot comes from an unmerged API branch; acceptable because the two parts are released together
  (decision 2), and said in the pull request.

## Out of scope

- A state hint on the Languages Apps tab; QA file links; choosing the languages of one Publish (decision 3); sending
  edits of a Production manifest through QA (decision 1); the audit log entries (#63).
