# Research: Publish page: preview, history and rollback

- **R1. Contract source**: PR #28 is open; the contract is copied from its branch (`clt-220`, `7409e8c`): the spec 036
  contract, `docs/openapi.yaml` (tag `revisions`) and `src/features/revisions/revisions.types.ts`. If review changes
  it, the copy and the client follow before merge.
- **R2. Older API**: test runs spec 032 today. `rollbackOf` and `langCode` decode with defaults so the live revision
  still reads; preview and history fail to load there until PR #28 is deployed (each card shows its own retry).
- **R3. Where errors are read**: rollback shares most refusal codes with publish, so `readRollbackError` delegates to
  `readPublishError` and adds three codes; spec 021's `describeFailure` is reused unchanged.
- **R4. Disabled Publish**: spec 021 keeps busy buttons focusable with `aria-disabled` (T013); the same for nothing to
  publish, with the reason as the accessible description.
- **R5. Paging size**: 20 per page keeps the card short; the API allows 1–200.
- **R6. Mock preview**: a full diff of the v2 files would duplicate the API; the mock diffs languages and apps only and
  takes a staged preview for the rest (packs, fields, order, problems), which the component tests use.
