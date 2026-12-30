# Feature Specification: Review assignments are shown only where the review flow is on

**Feature Branch**: `62-review-assignments-gate` (from `origin/develop` at `1c4c1e8e`)

**Created**: 2026-12-30

**Status**: Clarified and analysed by the agent; building.

**Issue**: curiouslearning/cl-cms-express-api#62. Its own folder, `specs/062-review-assignments`, is merged and closed, so
this follow-up has the folder number of the API's one, `specs/196-review-assignments-gate`, which holds the decision.

**Roadmap**: Stage 1, feature **F17** (review assignments).

**Requirements touched**: R-65 (off until the server's `REVIEWERS_ENABLED`).

## User Story 1 - Nobody meets review assignments before the owner switches the flow on (Priority: P1)

**Independent test**: sign in to a server with the setting off and look for the page.

1. **Given** the server says the person may not use review assignments, **When** they open the CMS, **Then** the menu has no
   "Review assignments", and `/review-assignments` and `/review-assignments/:id` show the page any unknown address shows,
   breadcrumb included.
2. **Given** a server from before this change, which does not say, **Then** it reads as no.
3. **Given** the server says they may, **Then** everything is as before.

## Requirements

- **FR-001**: The client MUST read `permissions.canUseReviewAssignments` from the session answer; missing means no.
- **FR-002**: The menu item, both pages and the hint to download their code MUST be there only with that permission.
- **FR-003**: The mock API MUST mirror the setting: with it off the permission is not given and every call answers 404.

## Clarifications (answered by the agent)

- Q: Is the setting on in the mock? → A: yes, as `reviewersEnabled` already was: the feature's tests and the accessibility
  sweep keep testing the real pages, and the off state has its own tests. The server's default is off.
- Q: Which releases first? → A: either. An older API sends no permission, so the web shows nothing; an older web on the new
  API with the setting off would show the menu item and an error, and no release holds that web.
- Q: Does the audit log still offer "Review assignments" as a type of record? → A: yes. It is a filter for admins, not a link
  to the feature, and past entries stay readable.
