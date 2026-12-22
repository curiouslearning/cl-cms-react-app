# Feature Specification: Tokens can't change app-facing content without a person, web (Git Issue #83)

**Feature Branch**: `083-tokens-and-publish-rest-web` | **Created**: 2026-12-22 | **Status**: Ready
**Issue**: curiouslearning/cl-cms-express-api#83 (the API half: branch `083-tokens-and-publish-rest`, feature folder
`specs/161-tokens-and-publish-rest`) | **Requirements**: R-02, R-05, R-18, R-57 (new in the API's PRD)

## Context

The product owner decided on 22 Dec 2026 (recorded word for word in the API's `specs/161-tokens-and-publish-rest/spec.md`):

1. Uploads need an editor or an admin (session or their `edit` token); a contributor and every `upload` token get 403.
   The extraction at upload time is accepted.
2. A token's letter picture or recording is a draft a signed-in editor accepts or discards; nothing a token writes is
   served before that. The web library shows a pending draft plainly (not by colour alone), with Accept and Discard for
   editors, and the sample data lets a person see one.
3. Activating a schema version needs a signed-in admin (the web app already activates with a session: no change).
4. Rebuild requests from token edits: not built (Git Issue #45).

After review, the product owner restated decision 1 (George, 22 Dec 2026), verbatim; it replaces decision 1's reading:
"Keep upload tokens working: editors and admins can upload, and so can a token with the upload scope, as today.
Contributors signed in to the web app can no longer upload. Game developers' existing upload tokens keep working."
For the web app nothing changes but the note's words: the upload cards stay for editors and admins, a contributor
signed in sees the slug cards and a note that says upload tokens still upload through the API (T008).

## User Scenarios & Testing

### User Story 1 - See an AI client's picture or recording and accept or discard it (P1)

An editor opens a letter, word, syllable or sentence in the library. A pending media draft shows as a section headed
"Waiting for review" with the words "Not served to the apps until accepted", what it is (picture, recording, or the
recording of a sound), who sent it and when, the file to look at or play, and Accept and Discard buttons.

1. **Given** a word with a pending recording draft, **When** an editor opens it, **Then** the section names the draft
   in words, plays its file, and offers Accept and Discard.
2. **Given** that draft, **When** the editor accepts it, **Then** the panel reloads, the draft is gone and the word's
   recording is the accepted file; a status line says so.
3. **Given** that draft, **When** the editor discards it, **Then** the draft is gone and the recording is unchanged.
4. **Given** a contributor, **When** they open the item, **Then** they see the draft and its words but no buttons.
5. **Given** a refusal (409, the draft was reviewed meanwhile, or 404), **Then** the message says so and the panel reloads.

6. **Given** an item with a draft waiting (added after the browser check), **Then** its library row says "Draft
   waiting", and the filter bar's "Drafts" select ("Draft waiting") lists only such items.

### User Story 2 - Only editors upload (P1)

1. **Given** a contributor on "Upload content", **Then** they see the two slug cards and "Signed in, only an
   editor or an admin uploads a ZIP here. Contributors reserve slugs here, and an upload token still uploads through
   the API." but no upload card (they still reserve slugs: the page stays).
2. **Given** the mock, **When** a contributor uploads, **Then** it answers 403, as the API does.

### Edge cases

- A draft whose file can't be loaded shows the browser's broken image or a silent player; the words still say what it is.
- Long emails and file types wrap: no sideways scroll at 360 and 1024 px.

## Requirements

- **FR-001** The client decodes `mediaDrafts` on the asset detail (the API's `MediaDraft`), with `[]` for an older
  API, and makes the draft's `fileUrl` absolute on the API's own origin (dropped otherwise).
- **FR-002** `library.acceptMediaDraft(id)` and `library.discardMediaDraft(id)` call
  `POST /api/library/media-drafts/{id}/accept|discard` and decode the `MediaDraft` answered.
- **FR-003** The mock keeps media drafts apart from the files it serves; accept makes the draft's file the asset's file;
  discard leaves it; a reviewed draft answers 409; editors only; the seed holds one pending recording draft.
- **FR-004** The asset panel shows pending drafts as described in US1, in words, for every role; Accept and Discard for
  editors only; accessible (axe), keyboard reachable, no sideways scroll.
- **FR-005** The upload cards are for editors and admins; contributors keep the page for slug reservation, with a note;
  the mock refuses a contributor's upload (403). The contributor-only upload rules (engine settings locked, a book's
  title kept) can no longer be reached and go.

## Clarifications (answered by the implementer)

- Q: Where does the draft show? A: In the asset panel, as its own section above "Used by", so a person sees it beside
  the item it changes; the list rows are unchanged (out of scope).
- Q: How is a recording draft of a letter's sound named? A: "Recording of the sound /<phoneme>/".
- Q: What does a contributor see? A: The section without buttons, as with gameplay drafts (Git Issue 120).
- Q: Hide "Upload content" from contributors? A: No: the page also holds the slug reservation cards, which contributors
  still use (R-17); only the upload cards are hidden.
- Q: Does the client need the draft file route as a call? A: No: the file is shown through its URL (`<img>`, `<audio>`),
  which the browser loads with the session cookie.

## Success Criteria

- An editor accepts or discards a seeded draft in the mock app; the words say "Waiting for review" and "Not served to
  the apps until accepted"; axe finds nothing; the page does not scroll sideways at 360 and 1024 px.
