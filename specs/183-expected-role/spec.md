# Feature Specification: Every change of a user says which role the page showed

**Feature Branch**: `183-expected-role` (from `origin/develop` at `a790d3a`)

**Created**: 2026-12-29

**Status**: Clarified and analysed by the agent; building.

**Input**: GitHub issue #183 in curiouslearning/cl-cms-express-api ("Require `expectedRole` when changing a user"), the
web's part: "the web app's role and language changes still work against the new API".

**Issue**: Git Issue #183; the folder number matches it. It follows #61, which made the page send the role.

**Roadmap**: Stage 1, feature **F26** (users). No feature changes state.

**Requirements touched**: none changes. Read: R-03, R-59.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The page's changes keep working once the server insists (Priority: P1)

The server will refuse every change of a user that does not say which role its sender saw. An admin changes roles and
languages on Users as today, and no later change to the page can forget to say it.

**Why this priority**: it is the issue. A forgotten field would make every change of a user fail.

**Independent Test**: change a role and a reviewer's languages on Users; both are saved and both requests name the role.

**Acceptance Scenarios**:

1. **Given** a contributor, **When** an admin changes their role, **Then** the request names the role the row showed.
2. **Given** a reviewer, **When** an admin saves their languages, **Then** the request names the role and the languages
   the dialog opened with.
3. **Given** a row that shows another role than the user has, **When** its admin changes it, **Then** the change is
   refused, with the reason, and the list loads again, as before.

### Edge Cases

- Code that changes a user without the role seen does not compile.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The client's change of a user MUST require `expectedRole`, and always send it.
- **FR-002**: The sample-data server MUST compare it on every change, as the API does (409).
- **FR-003**: What the Users page shows and does MUST NOT change.

## Success Criteria *(mandatory)*

- **SC-001**: Every request that changes a user names the role the page showed.
- **SC-002**: The page works against the API from before and after #183.

## Clarifications

### Session 2026-12-29 (answered by the agent)

- Q: Does the released web already send it? → A: yes, with both changes it makes (`2443c9e`, 29 December). The release
  before it (`9d0b3b1`, 23 December) does not: rolled back that far, a change of a role would answer 400 and change nothing.
- Q: Which goes first, the web or the API? → A: either. This web works against the released API (`fbc6cfce`), which
  accepts the field; the released web works against the new API.
- Q: Does the sample-data server need the 400 for a missing field? → A: no. The type makes one impossible, and the
  sample data has no other caller.
- Q: Does the contract snapshot change? → A: no. It holds the contract's named schemas, and this request's body is
  written in the operation. Refreshing it would only bring in #178's audit field, which is that issue's web part.

### Analysis 2026-12-29 (answered by the agent)

- Q: Which acceptance scenario has no new test? → A: all three are tested already (`UsersPage.spec.tsx`,
  `UsersPage.reviewers.spec.tsx`); the client's and the sample data's tests change with the type.

## Assumptions

- The page sends no note and no manifest change.
