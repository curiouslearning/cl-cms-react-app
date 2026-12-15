# Research: Requirements screens (Git Issue #75)

## R1. Which trial screen the activity library supersedes

- **Decision**: S22 "Asset requirements" only. S23, S24 and S25 stay at their routes.
- **Rationale**: the code comparison in spec.md ("What the activity library already shows"): S34 shows the lists in
  force and the per-language library check; it shows no versions, activation, log, editing, dry run, import or a
  language's asset set, and its AC4 forbids data-changing controls. Moving those is a product decision (spec.md,
  "Open product question").
- **Alternatives**: retire all four (rejected: removes R-26 and R-28 web capabilities with no settled home); retire
  none (rejected: the product owner decided S22's view is folded into S34).

## R2. The old address

- **Decision**: a small `RequirementsRedirect` in `src/app/pages` that reads `engine`, `book` and `language` from the
  old query and renders `<Navigate replace>` to `/activity-library` with the same names.
- **Rationale**: the pattern of `LibraryRedirect` (spec 016); it imports nothing from a feature, so the requirements
  chunk is not pulled in; S34 already reads those three parameters.
- **Alternatives**: a `<Navigate>` without the query (rejected: loses the node an old link named); a 404 (rejected:
  breaks bookmarks).

## R3. Links of the screens that stay

- **Decision**: S23 and S24 "Back to results" become "Back to the activity library" to `/activity-library?engine=<e>[&book=<b>]`;
  S25 "Asset requirements" becomes "Back to the activity library" to `/activity-library`; S34's language tier gets
  "<name>'s language assets" to `/inventory/requirements/language-assets?language=<code>`.
- **Rationale**: S34 is where staff reach these screens now; features link by path (the upload feature already writes
  the versions path out).

## R4. Client calls

- **Decision**: remove `RequirementsApi.check` (interface, HTTP, mock, the client path table row). Keep the mock's
  internal check builder (`appCheck` and `dryRun` use it) and the `RequirementCheck` type (`dryRun` answers it).
- **Rationale**: only `RequirementsPage` called it. The API keeps the route.

## R5. Tests of existing behaviour

- **Decision**: the tests of S23 and of the HTTP client describe behaviour that already exists, so they pass when
  first run. Each task records that run; the red step of this change is in the tasks that change behaviour (links,
  redirect, removal), whose tests are written first and seen failing.
- **Rationale**: Principle III's test-first applies to new behaviour; characterization tests cannot fail against code
  that already does what they say. To prove they can fail, each new characterization file is run once against a
  deliberately wrong expectation while being written (not committed).
