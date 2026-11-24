# Research: Language assets page (React)

## R1. A page of its own, next to the requirements pages

- **Decision**: `/inventory/requirements/language-assets`, in the requirements feature and its lazy chunk (PIN P5).
- **Why**: the screens the ticket names (the language Apps tab, CLT-214; the Publish preview, CLT-220) don't exist;
  adding a column to CLT-129's Results page would mix one game's check with a whole language's set.
- **Rejected**: waiting for CLT-214 (the ticket would ship nothing visible).

## R2. The client call lives on `RequirementsApi`

- **Decision**: `CmsApi.requirements.languageAssets(language)`.
- **Why**: the page belongs to the requirements screens, and a new namespace would touch the session guard and every
  namespace list for one call. The URL is the languages route the API chose (PIN P8).

## R3. A card per app instead of a column

- **Decision**: one `SectionCard` per published app, with CLT-129's rule columns.
- **Why**: there is no app table to add a column to; a card per app reads the same as CLT-129's Results page.

## R4. Accessible names and text direction

- **Decision**: each toggle's name starts with its visible text and adds the rule ("Show 1 failing item: Letters with
  their sounds"), so the label stays in the name (WCAG 2.5.3); item text goes in `ContentText` (`bdi`, `dir="auto"`,
  `lang`).

## R5. The mock answers an empty set

- **Decision**: the mock checks the language and answers no assets, no apps and `published: false`.
- **Why**: the mock has no unpacked packs, so none of its apps would be published (as CLT-129's mock check reports 0
  matching items).
