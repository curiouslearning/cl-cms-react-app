# UISPEC — Curious Learning CMS (web)

**Status:** v0.50 (Git Issue #45) · **Last updated:** 2026-12-31
**Trace targets:** PRD v0.43 (R-01 to R-66) · DEVSPEC v0.58 · TESTSPEC v0.60

This document is the source of truth for what a person sees in the CMS web app: every screen, its states, its
wording, and what each role may see and do. It does not define behaviour. Data loading, validation and business rules
live in the web DEVSPEC (cited by feature name, for example "DEVSPEC, Languages") and the API's DEVSPEC; how each item
is checked lives in the TESTSPEC. Requirement ids come from the PRD and are not changed here.

Written from reading the code at `4614e2f` (`main`); not checked by running the app, except where a section says so
(none does). Acceptance criteria come from behaviour the component tests (`*.spec.tsx`) already assert.

The CMS shows content, language assets and staff accounts only. No screen shows or collects learner data (R-43).

---

## 1. Scope and conventions

- **Roles.** `admin`, `user` and `contributor` (PRD §3). "Editor" means admin or user (`canEdit` in
  `src/features/auth/model/permissions.ts`). An unknown role from the server is treated as `contributor`.
- **Screen ids.** `S1` to `S34` below (S31 to S33, UI text, follow S12; S34, the activity library, precedes S13). A screen is a route, a dialog, or a page-level state with its own layout.
- **Wording.** Text in `"double quotes"` is exact on-screen wording. `<x>` marks a value filled in at run time.
  Where a screen has many strings, the section names the file that holds them (see §8).
- **States.** Every state table lists what is visible. "Loading" is the shared `LoadState` line "Loading…"
  (`src/shared/ui/page.tsx`) unless a row says otherwise. Paths are from the repo root; routes from `src/app/routes.tsx`.

## 2. Visual baseline

Defined in `src/app/theme.ts` (MUI theme with CSS variables): the Curious Learning design system (spec 112), from the
design canvas "CL CMS UI" and its tokens; where the two differ, the canvas is followed. The design defines a light
theme only; the dark scheme is derived from its colours. The scheme follows the operating system until the person
picks one with the "Appearance" select in the top bar (§3.3); the choice is kept on the device. Contrast of every text
colour, the focus ring and the field borders is checked in both schemes in `src/app/theme.spec.tsx`.

### 2.1 Colours

| Token | Light | Dark | Use |
|---|---|---|---|
| `primary.main` | `#AA0050` (magenta-500) | `#F27BAE` | Filled buttons, links, selected tab, current menu item, focus ring |
| `primary.dark` | `#8A0042` (magenta-700) | `#F7A6C8` | Hovered link and button |
| `error.main` | `#A2281C` | `#FF8A80` | Destructive buttons, error text |
| `success.main` | `#1E6B3A` | `#6FD18F` | Success badges |
| `warning.main` | `#7A5A00` (yellow-700) | `#F4BF3B` (yellow-500) | Warning badges |
| `info.main` | `#176560` (teal-700) | `#5CC4BC` | Info notices |
| `text.primary` / `text.secondary` | `#000000` / `#5C5657` | `#F6F3F1` / `#B8B0B1` | Body text / muted text |
| `background.default` / `background.paper` | `#F6F3F1` / `#FFFFFF` | `#141213` / `#1E1B1C` | Page and account card / cards, menu, top bar, dialogs |
| `divider` | `#D9D4D3` | `#3A3536` | Card, menu and bar borders |
| `outline` | `#8C8584` | `#857D7E` | Outlined button and chip border |
| `controlBorder` | `#8C8584` | `#857D7E` | Text field and select border (3:1, WCAG 1.4.11) |
| `rowDivider` / `selectedRow` | `#ECE8E6` / `#FBEEF3` | `#2C2829` / `#3A1A28` | Table rows; `selectedRow` is also the current menu item |

Status chips (`status.<tone>.bg` / `.fg`): green `#E2F4E8`/`#1E6B3A` (dark `#17331F`/`#7FD69B`), purple, the
design's magenta, `#FBEEF3`/`#6E0034` (dark `#3A1A28`/`#F5A3C5`), grey `#EFEBE9`/`#5C5657` (dark
`#2C2829`/`#C9C1C2`), red `#FCE8E6`/`#A2281C` (dark `#3D1B18`/`#FF9F96`), amber `#FAE3A6`/`#7A5A00` (dark
`#3A2D0E`/`#F4BF3B`), blue, the design's teal, `#E8F6F5`/`#176560` (dark `#123432`/`#6FD0C8`).

The menu has no colours of its own (the former dark sidebar palette is gone): it uses the tokens above.

### 2.2 Type, shape and spacing

| Item | Value |
|---|---|
| Font (text) | Fira Sans, then `"Trebuchet MS", "Segoe UI", "Noto Sans", "Noto Sans Arabic", sans-serif`; self-hosted (weights 400 to 700) |
| Headings (`h1` to `h3`), menu group labels, brand name | Jost, then `"Century Gothic", Futura, "Avenir Next", "Noto Sans", "Noto Sans Arabic", sans-serif`; self-hosted (600, 700) |
| Monospace (ids, keys, codes) | JetBrains Mono, then `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", "Courier New", monospace`; self-hosted (400, 500), upright only; coding ligatures off, so `!=`, `->` and `www` show character by character |
| Fonts | Served by the app itself from the `@fontsource` packages; no font host is contacted |
| Page heading (`h1`) | 2.25rem (36px), line height 42px, weight 700 |
| Section titles (`h2`) | 1.125rem (18px), weight 700 |
| Card titles (`h3` to `h6`) | 1rem to 1.125rem, weight 600 |
| Body / small / caption | 0.875rem / 0.8125rem / 0.75rem |
| Buttons | No uppercase, weight 600, min height 40px (small 36px), radius 8px, no ripple, no elevation |
| Chips | Pill radius, 0.75rem, weight 600 |
| Cards and outlined panels | Radius 16px (`shape.cardRadius`); controls radius 8px |
| Table header cells | Muted colour, weight 500, 0.75rem |
| Tabs | Weight 600; selected tab and its 2px indicator in `primary.main` |
| Focus ring | 2px solid `primary.main`, offset 2px, on every focusable element, the menu included |
| Layout | Sidebar 264px; main content max width 1296px, padding 28px; top bar padding 12px × 28px |
| Spacing | MUI's 8px unit (the design's 4px steps fall on its halves) |
| Breakpoint | Below MUI `md` (900px) the sidebar becomes a drawer |

## 3. App shell (R-02, R-13, R-46)

The shell of this section is for staff; a reviewer has their own bar and one page (S39, Git Issue #61).

The shell wraps every staff route: `src/app/layout/SignedInShell.tsx` (providers: toasts, confirmations, current
language) and `src/app/layout/AppLayout.tsx` (layout). It is loaded on demand after the session check.

### 3.1 Layout, top to bottom

1. **Skip link** (`SkipLink.tsx`): "Skip to content". Off screen until focused; it is the first Tab stop and moves
   focus to `main#main-content`.
2. **Sidebar** (`SideNav.tsx`), left, sticky, full height, from `md` up: the design's light menu, on the paper colour
   with a divider on its right. Below `md` the same content is in a temporary drawer, on the paper colour too (dialog named "Navigation menu") opened by the top bar's menu button. The drawer closes when the
   route changes or the window widens.
3. **Top bar** (`TopBar.tsx`), a `header` on the paper colour with a bottom border.
4. **Main** (`main#main-content`): the page.
5. **Toasts** (`src/shared/ui/toaster.tsx`), bottom centre.

### 3.2 Sidebar

Brand block: "Curious Learning" in Jost, bold, in `primary.main` and, below it, "Content Management" in Jost bold
capitals in the muted colour. The canvas shows the Curious Learning logo here; the logo file is not in the repository,
so the name stands in for it as text. Group labels are Jost bold capitals in the muted colour. Then a
navigation landmark named "Sections" with the groups below, in this order. Labels come from `NAV_GROUPS` and
`NAV_ITEMS` in `src/features/auth/model/permissions.ts`. "All roles" in this document means the three staff roles.

| Group (label shown in capitals) | Item | Route | Icon | Shown to |
|---|---|---|---|---|
| (none: Home stands above the groups with no label) | Home | `/` | Home | all roles |
| Language library | Languages | `/languages` | Translate | all roles |
| Language library | Library | `/library` | Sort-by-alpha | all roles |
| Language library | UI text | `/ui-text` | Text fields | all roles |
| Language library | Review assignments | `/review-assignments` | Assignment (a clipboard with a tick) | all roles, only where the server's review flow is on (S42) |
| Games | Activity library | `/activity-library` | Extension (a puzzle piece) | all roles |
| Games | Game library | `/apps` | Gamepad | all roles |
| Games | Content versions | `/inventory` | Inventory box | all roles |
| Games | Upload content | `/upload` | Upload file | all roles |
| Release | Manifests | `/manifests` | List | all roles |
| Release | Groups | `/groups` | Groups (three people) | all roles |
| Release | Publish | `/publish` | Publish | all roles |
| Advanced (collapsible) | MCP & developer tools | `/tokens` | Key | all roles |
| Advanced (collapsible) | Users | `/users` | People | admin only |
| Advanced (collapsible) | Audit log | `/audit-log` | History (a clock with an arrow) | admin only |

- "Advanced" is a disclosure button (`aria-expanded`) with a chevron. It starts closed, and opens by itself when the
  current page is inside it (on load or on arrival by link).
- Home is the first link, above "Language library", with no group label; it is a list named "Home". It is the
  current item only at `/`, never on another page.
- Items are in the text colour with a muted icon. The current item (longest matching path prefix, so nested pages
  count) has `aria-current="page"`, bold text in `primary.main`, the `selectedRow` tint, a 3px `primary.main` bar on
  its left and a `primary.main` icon.
- A group with no visible item is not shown (none today, since every group has an all-roles item).
- **User card** (`SidebarUserCard.tsx`), in a region named "Account" at the bottom: the Google picture (or up to two
  initials on a `primary.main` circle), the name (or the email when there is no name), the role in words ("Admin",
  "User" or "Contributor"), and a "Sign out" button outlined in `outline` on the paper colour with `primary.main` text.
  The card sits on the page colour. While signing out the button stays focusable with `aria-disabled`. A failed
  sign-out shows the toast "Couldn't sign out: <message>"; an already-ended session goes to sign-in instead.

### 3.3 Top bar

- Below `md` only: an icon button "Open navigation" (`aria-expanded`, controls the drawer).
- **Breadcrumb** (navigation named "Breadcrumb", from `breadcrumbs.ts`): the group label, then the item label; the
  last crumb is bold and has `aria-current="page"`. Crumbs are plain text, not links. Nested routes show their
  section's crumbs (for example `/apps/<id>/schema` shows "Games › Game library"; `/inventory/requirements/<engine>/versions`
  shows "Games › Content versions"; `/activity-library` shows "Games › Activity library"). `/` shows the single crumb "Home", as its group has no label. A path that matches no item shows the single crumb "Not found".
- **Language picker** (S30) on the right, on every page except `/library`, `/library/worklist` and `/ui-text`, whose page headers carry
  their own.
- **Appearance** (spec 112), after it, on every signed-in page: a labelled select with "Match the system" (the
  default), "Light" and "Dark". A choice applies at once, to the whole app, and is kept on this device (the browser's
  local storage); a stored choice applies from the first paint, on the start-up failure page (S3) too. "Match the
  system" follows the operating system's setting, live. A value it cannot read counts as "Match the system". The
  loading placeholder shown before the app starts follows the operating system.
- There is no global search.

### 3.4 Delivery banner (old model, R-37)

Removed by spec 044: no signed-in page shows a delivery banner or asks for the old delivery status.

### 3.5 Toasts

Plain surfaces in one polite live region (`role="status"`), bottom centre, each shown for 2.6 seconds. Error toasts
have the error colour and border. Toasts never take focus.

## 4. Screens outside the shell

### S1. Sign in (`src/features/auth/components/SignInPage.tsx`)

**Route:** `/sign-in`. **Who:** signed-out visitors; a signed-in visitor is sent on to the page they asked for, or
`/` (Home, S35). **Serves:** R-01, R-46.

Heading (h1): "Curious Learning · Content Management". Body: "Sign in with your Curious Learning Google account to
manage content." The method (Google or mock) is the one the API reports (DEVSPEC, Sign-in).

| State | Visible |
|---|---|
| Checking the session | Centred "Loading…" |
| Google, idle | Button "Sign in with Google" |
| Google, signing in | Button "Signing in…", `aria-busy`, stays focusable (`aria-disabled`); a second click does nothing |
| Google, failed | An error notice (`role="alert"`) above the button, by reason (table below) |
| Google, account not allowed | Notice as below; button becomes "Sign in with a different Google account" |
| Session expired | Info notice "Your session has expired. Sign in again to continue." above everything |
| Mock mode | A card: "Mock mode: choose a role to explore the CMS with sample data." and buttons "Sign in as admin", "Sign in as user", "Sign in as contributor", "Sign in as asset-reviewer", "Sign in as game-reviewer" |
| Mock mode, Google not configured | Adds the note "Google sign-in is not configured on this CMS server: it uses mock sign-in by role. The sign-in provider is chosen in the CMS API's settings." |
| Mock sign-in failed | The error message in red (`role="alert"`) |

Google failure wording (`GoogleFailure` in the same file):

| Reason | Text |
|---|---|
| not-allowed | "<email> isn't allowed in the CMS." (or "This Google account isn't allowed in the CMS.") "To get access, ask a CMS admin to add this address under Users, then sign in again. Or sign in with a different Google account." |
| rejected | "Google sign-in couldn't be verified. Try again." |
| unavailable | "Google sign-in is temporarily unavailable on the CMS server. Try again in a moment." |
| cancelled | "Sign-in was cancelled: the Google window was closed before you finished. Try again." |
| popup-blocked | "Your browser blocked the Google sign-in window. Allow pop-ups for this site, then try again." |
| network | "Can't reach Google sign-in or the CMS server. Check your connection and try again." |
| failed | "Sign-in failed: <message>" |

After a successful sign-in the person returns to the page they were sent from, unless it belonged to a different
person's expired session; after a deliberate sign-out they start at `/`.

**Acceptance criteria**

- AC1. Given a Firebase server, when the page opens, then it offers "Sign in with Google" and no role picker.
- AC2. Given a mock-auth server, when the page opens, then it shows the five "Sign in as <role>" buttons.
- AC3. Given a click on "Sign in with Google", when the person clicks again before it finishes, then only one sign-in
  runs and the button keeps keyboard focus.
- AC4. Given an account that is not on the allowlist, when sign-in returns, then the notice names that email and says
  how to get access, and the button reads "Sign in with a different Google account".
- AC5. Given a fresh visit (no expired session), when the page opens, then the session-expired notice is not shown.

### S2. Server unavailable (`src/features/auth/components/ServerUnavailable.tsx`)

**Route:** any, shown instead of sign-in or the shell when the session check fails. **Who:** anyone. **Serves:**
R-46, R-01.

Layout: h1 heading, an error notice (`role="alert"`), "Details: <message>" in small print (not for "no answer"),
"The CMS can't tell whether you're signed in until the server answers this check.", a "Retry" button, and a status
line "Checking again…" while a retry runs (the button is `aria-disabled` then). Wording is in
`src/features/auth/model/outage.ts`.

| Reason | Heading | Sentence |
|---|---|---|
| No answer (network) | "Can't reach the CMS server" | "The CMS server didn't answer. Check your connection." |
| 502, 503, 504 | "Can't reach the CMS server" | "The CMS server isn't responding right now. It may be restarting or busy; try again in a moment." |
| 429 | "The CMS server is busy" | "The CMS server is handling too many requests right now. Try again shortly." |
| 403 | "The CMS can't check your session" | "The CMS server refused the session check. If this keeps happening, contact the CMS administrator." |
| Other 4xx or 5xx | "The CMS can't check your session" | "The CMS server ran into a problem on its side." |
| Unreadable answer | "The CMS can't check your session" | "The CMS server sent an answer the CMS doesn't understand." |

**Acceptance criteria**

- AC1. Given the session check gets no answer, when the screen shows, then the reason is announced as an alert and
  the detail line is not shown.
- AC2. Given the screen, when the person presses "Retry", then "Checking again…" shows until the check answers.

### S3. Full-page error (`src/app/pages/RouteErrorPage.tsx`, variant `page`)

**Route:** any, when the layout, a guard or the sign-in page fails outside a section, and at start-up when the data
layer can't be loaded (`StartupFailure`, rendered by `boot()` in `src/app/boot.tsx` in place of "Loading the CMS…"). **Serves:** R-46.

A small "Curious Learning · Content Management" line, then the heading and message, then "Reload page". At start-up the
heading is always "The CMS couldn't be loaded", with the download sentence or the error's message; the heading takes
focus and the tab title becomes "The CMS couldn't be loaded · Curious Learning · Content Management".

| Failure | Heading | Message |
|---|---|---|
| Code could not be downloaded | "The CMS couldn't be loaded" | "Its code couldn't be downloaded. A newer version of the CMS may have been released, or your connection dropped. Reload the page to continue." |
| Render error | "Something went wrong" | The error's message (or "Something went wrong" for a non-Error) |

- AC1. Given the signed-in shell's code fails to download, when the page renders, then it names the whole CMS and
  offers only "Reload page".
- AC2. Given the data layer fails to load at start-up, when the page has started, then "The CMS couldn't be loaded",
  the reason as an alert and "Reload page" replace "Loading the CMS…".
- AC3. Given the start-up failure page shows, then focus is on its heading and the tab title names the failure.

## 5. Screens inside the shell

### S4. Section error (`src/app/pages/RouteErrorPage.tsx`, variant `section`)

**Route:** any section route that crashes or whose code cannot be downloaded. The sidebar and top bar stay usable;
choosing another section clears the error. **Serves:** R-46.

| Failure | Heading | Message | Buttons |
|---|---|---|---|
| Chunk download | "This section couldn't be loaded" | The download sentence above | "Reload page" |
| Render error | "Something went wrong while showing this section" | The error's message | "Try again" (re-renders at the same address), "Reload page" (outlined) |

- AC1. Given a section that crashed, when "Try again" is pressed and the section now renders, then it shows without a
  page reload.
- AC2. Given a section whose code failed to download, when the error shows, then only "Reload page" is offered.

### S5. Not found (`src/app/pages/NotFoundPage.tsx`)

**Route:** any unmatched path inside the shell. **Who:** any staff role (a reviewer goes to S39). **Serves:** R-46.

h1 "Not found", "There is no CMS page at this address.", link "Go to the CMS home"; breadcrumb "Not found".

### S6. Not authorized (`src/features/auth/components/RequireRole.tsx`)

**Route:** any role-guarded route opened by a role that may not use it (table in §7). **Serves:** R-02.

In place of the page: heading "Not authorized", "You are not authorized to view this page.", link "Back to the CMS".
It is the page's only heading, also at `/languages/new` and `/languages/:code/edit`.

- AC1. Given a user (not admin), when they open `/users`, then they see "Not authorized" and no user list.
- AC2. Given a contributor, when they open `/languages/new`, then "Not authorized" is the only page heading, with no
  Languages list and no form.

### S35. Home (`src/features/home/components/HomePage.tsx` and siblings)

**Route:** `/`. **Who:** all roles, read only. **Serves:** R-51; shows figures of R-07, R-13, R-28, R-29, R-33, R-34
and R-48 read only. Git Issue #111 (F24). It is where the CMS starts: `/` and a sign-in with no page to return to
open it.

Header: h1 "Home", description "What needs attention across the language library, games and the next publish.",
links "Upload content" (outlined, to S26) and "Go to Publish" (to S27) for every role. The top bar keeps its
language picker; the page does not use it. Below: the four counts; "Needs attention" beside the "Publish" card (one
column below `md`); "Language readiness".

| State | Visible |
|---|---|
| Loading | "Loading…" |
| Error | "Couldn't load the home page: <message>" with "Try again" (named "Try again: load the home page") |
| No languages | "There are no languages yet. They are added and listed on Languages." (a link to S7) in place of every part below; the header's links stay |
| Counts | A list named "Counts" of four cards, each a link of its label over the whole card, described by its number and note (so the count is announced): "Languages" (the total; "<a> active · <d> in setup · <r> retired"), "Library items missing audio" ("Across the languages in setup or active", or "<names> not counted: its (their) library couldn't be read"), "UI text not yet approved" ("Strings missing, in draft or out of date"), "Apps that can't be published" ("Switched on in an active language, with a problem"). They open S7, S10, S31's audit and S27 |
| Needs attention | A card (h2 "Needs attention"), a list of items, each with a tag chip, a bold title, its lines and a link: **Publish** (blue) "Changes are waiting to be published", "<n> language(s) added, <n> changed and <n> dropped since revision <n>." (or "; nothing is live yet."), link "Go to Publish"; **App problem** (red) "<app> can't be published in <language>", one line per problem ("Its book "<slug>" has no uploaded ZIP.", "Its <kind> pack v<n> has no icon." or "is not ready yet.", "Its engine has no uploaded ZIP.", "Its engine is not set up in the CMS.", "Its engine setting "<field>" needs fixing: <reason>.", an unknown code "It can't be published (<code>)."), link "Fix on the language's page" (S9); **Library check** (amber) "<app> in <language>: the library is short" ("The language's library doesn't have enough of what this game needs.") or "…: the library check couldn't run" (the server's reason), link "See the library check" (S25 for that language); **UI text** (amber) "<language>: UI text needs translating", "<n> strings missing and <n> out of date.", link "Open the UI text audit" (S31, audit tab). Each link is named "<its text>: <what the item is about>", with " (<app id>)" added when two apps of one language share a title. In that order: the publish item (left out while a publish is running, which the Publish card says), the apps, the checks, the UI text; no cap. A language not in the readiness rows shows its code |
| Nothing needs attention | "Nothing needs attention right now." |
| Publish | A card (h2 "Publish", link "See the preview" to S27): "Live now", "Revision <n>", "A rollback to revision <n>." when it is one, "Published <local time> by <email>" ("(the time wasn't recorded)" without one), "<l> languages, <a> apps." ("Its languages and apps weren't recorded." without them); or "Nothing is live yet: no revision has been published." A running publish: "Revision <n> is being published, started by <email> at <local time>." Then a tinted line: "A publish now: <l> languages and <a> apps will be live." with the changes line under it; or "Nothing to publish: the live revision is up to date." ("…: no language has an app to publish yet."); or, outlined in the error colour, "The preview isn't available: <reason>." |
| Language readiness | A card (h2 "Language readiness", link "All languages" to S7) with a table: "Language" (the row header: name, a link to S9, and the code), "Status" ("In setup" amber, "Active" green), "Library items", "Audio linked" and "UI text approved" (a percentage, rounded down, after a bar hidden from assistive technology), "Apps published" ("<published> of <total>"), "Library checks" (a chip: "<n> short, <n> couldn't run, <n> with warnings" amber, "<n> complete[, <n> with no requirements]" green, "No requirements set" or "No apps to check" grey, "Checks couldn't run" amber). Cells without a number say why: "Couldn't be read" (library), "No items", "No strings", "Source language" (English), "Not in the audit" |
| Every language retired | "No language is in setup or active." in place of the table |

- No control changes anything: the page's only button is "Try again". Fixes happen on the pages its links open.

**Acceptance criteria**

- AC1. Given anyone signed in, when they open `/` or sign in with no page to return to, then Home shows with "Home"
  current in the menu and in the breadcrumb.
- AC2. Given the summary, then the four counts, each item that needs attention with a link to the page that fixes it,
  the Publish card and one readiness row per language in setup or active show.
- AC3. Given a part the server couldn't read (a language's library or checks, the publish preview), then that part
  says so in words and the rest of the page shows.
- AC4. Given any role, then the page has no control that changes data.

### S7. Languages (`src/features/languages/components/LanguagesPage.tsx`)

**Route:** `/languages` (`/` is Home, S35). **Who:** all roles; actions for editors. **Serves:** R-06,
R-07, R-08, R-09.

h1 "Languages". One card titled "Supported languages" with the description "This list is the source of truth:
content (web upload or MCP) can only target languages listed here. Adding and editing languages is a human-only
activity."

| State | Visible |
|---|---|
| Loading | "Loading…" in the card |
| Error (list or status config) | The error message and "Try again" (named "Try again loading the languages") |
| Empty | "No languages yet." |
| Populated | Status filter, table, then the note "Word counts show items in the language library; the target set is 500–1,000 words per language." |
| Filter matches nothing | "No languages in this status." instead of the table |
| Contributor | "Contributors have read-only access to languages." instead of "Add language"; no actions column |
| Editor | Button "Add language" (link to `/languages/new`) and an actions column |

- **Status filter:** a group named "Filter languages by status" of toggle buttons, one pressed at a time: "All (<n>)"
  and one per status from the API's state config, each with its count. Status names come from the API
  (`/api/languages/_states`), for example "In setup", "Active", "Retired" (DEVSPEC, Languages).
- **Table columns:** "Language" (display name linking to `/languages/<code>`, native name when different, then
  `<code> · <script>`), "Status" (chip with the status name as text), "Letters", "Phonemes", "Words", "Sentences",
  "Games" (each game, or game and book, with a language pack), and an unlabelled actions column for editors.
- **Row actions** (`LanguageRowActions.tsx`): "Edit"; one button per allowed status move, named by the API's
  transition label; "Seed from template" while the language is in its initial status (tooltip "Copy the English words
  and sentences into this language (safe to repeat)"); "Delete" (destructive). Delete is disabled with the tooltip
  "Cannot delete: this language has <n> game(s). Remove its content first; once it has library snapshots (a Publish takes
  one), it can only be retired." when its "Games" number is not zero.
- **Confirmations:** a status move whose transition carries a confirm text asks "<Label> language "<code>"
  (<name>)?" with that text and a destructive "<Label>" button. Delete asks "Delete language "<code>" (<name>)?" with
  "It will disappear from the upload dropdowns, and new content can no longer target this code until it is re-added." and
  a destructive "Delete" (the button's tooltip is "Delete this language"). Neither says the language is empty: the page
  knows its games only, and the API refuses one with letters, words, kept recordings or library snapshots (Git Issues #181, #58).
- **Toasts:** "Language "<code>" is now <status>", "Language "<code>": Seeded <n> words and <m> sentences from the
  English template", "Language "<code>" deleted", or the API's message as an error toast ("This language has recordings that
  are kept; it cannot be deleted; retire it instead" for one that was recorded, even after its items are deleted, Git
  Issue #39; "Language "<code>" has library snapshots, which are never deleted (a Publish takes one), so it can only be
  retired, not deleted; retire it instead" for one whose snapshots are the only reason, Git Issue #58).
- **Focus:** after a change or a delete, if the row left the filtered list (a deleted row always has), focus moves to
  the filter group, or to "Add language" when the last language was deleted and the filter went with the table;
  otherwise, if focus was lost, to the row's "Edit" link (Git Issue #150).

**Acceptance criteria**

- AC1. Given languages of several statuses, when a status chip is pressed, then only that status's rows show and the
  chip is the only pressed one.
- AC2. Given an editor and a language with no games, when they press "Delete" and confirm, then the row is gone, the
  toast says it was deleted and focus is on the status filter; cancelling keeps it.
- AC3. Given a language with games, when an editor looks at its row, then "Delete" is disabled and its tooltip says
  why.
- AC4. Given a contributor, when the page opens, then there is no "Add language" button and no actions column, and the
  read-only note shows.

### S8. Add or edit language (`src/features/languages/components/LanguageForm.tsx`)

**Route:** `/languages/new`, `/languages/:code/edit`, a page of its own (not drawn under the list). **Who:** editors
(others get S6). **Serves:** R-06, R-08.

h1 "Add language" or "Edit language — <code>" and one card with that name. The first field takes focus on open. The
edit page loads the language first ("Loading…"; on failure the error with "Try again loading the language").

| Field | Notes |
|---|---|
| "Language code" | Placeholder "haitian-creole"; help "Cannot be changed after creation"; disabled when editing |
| "Display name" | Placeholder "Haitian Creole" |
| "Native name" | Placeholder "Kreyòl Ayisyen" |
| "Description" | Free text |
| "Script" | Select of the scripts the API allows; default "Latin" |
| "Direction" | Select "LTR" or "RTL"; default LTR |
| "Seed asset lists from the English template" | Checkbox, add only |

Buttons: "Create language" or "Save changes" (disabled while saving), and "Cancel". Cancel and a save return to the
language's page when the form was opened with its "Edit language" (S9), otherwise to `/languages`.
Validation messages, in order: "Display name is required", "Language code is required"; API errors show in red under the
fields. Toasts: "Language created (in setup)", "Language created (in setup). Seeded …", "Language updated", or, when the
seed fails after the create, the error toast "Language created, but seeding from the English template failed:
<message> Use "Seed from template" on its row to try again." An unknown code shows "Language not found", "There is no
language with the code "<code>".", and "Back to languages".

- AC1. Given an editor on `/languages/new`, when the form opens, then "Language code" has focus.
- AC2. Given `/languages/new`, when the route matches, then the add form shows, not a language page for code "new".
- AC3. Given an editor on `/languages/new`, when the page opens, then "Add language" is its only page heading and the
  Languages table is not shown.
- AC4. Given an editor who opened the form with "Edit language" on a language's page, when they press "Cancel" or
  save, then they return to that page.

### S9. Language page (`src/features/languages/components/LanguagePage.tsx`, `LanguageAppsTab.tsx`, `LanguageAppRow.tsx`)

**Route:** `/languages/:code` (`?tab=details` for the Details tab). **Who:** all roles; app changes for editors.
**Serves:** R-29, R-30, R-06, R-07.

Header: eyebrow "Language", h1 the display name, the code (mono) below, and the link "All languages". Tabs named
"Language sections": "Apps" (default) and "Details".

| State | Visible |
|---|---|
| Loading | "Loading…" (whole page) |
| Error | h1 "Language", the message, "Try again" |
| Unknown code | h1 "Language not found", "There is no language with the code <code>." |
| Apps, loading / error | "Loading…" / message with "Try again" |
| Apps, language deleted meanwhile (404) | "This language no longer exists." and "All languages" |
| Apps, no lang packs | Card "Apps": "This language has no lang packs yet, so it has no apps." and "Upload a lang pack" (link to `/upload`) |
| Apps, populated | Card "Apps" with an ordered list named "Apps in order"; card "Removed" when any app is removed |
| Apps, every app removed | "Every app of this language is removed." in "Apps" |
| No app visible | Error notice "No app is visible: <name> will not be published until at least one app is visible." |
| Draft or retired language | Info note "This language is a draft: it is not published while it is in that status. You can still set up its apps." (or "…is retired…") |
| Language manifest in QA (Git Issue #124) | Info note "This language's manifest is in QA, so its apps can't be changed here. Move it back to Development on the Manifests page first."; the lists with "Play draft" and no other control, for every role |
| Save failed | "Couldn't save the change, so it was undone: <message>" in red |
| Contributor | The same lists with "Play draft" and no other control |
| Details tab | Card "Details": Name, Native name (or "—"), Code, Script, Direction ("Left to right" or "Right to left"), Status chip, then the description; editors get "Edit language" (goes to `/languages/<code>/edit`, S8, which returns here) |

Always above the list: "Changes here go live for app users only after the next Publish." with "Go to Publish". Git
Issue #124: the list is the language's manifest; when the API names it, a line says "These apps are the language
manifest, version <n>, <Development|QA|Production>." with "Open in Manifests" (`/manifests/<id>`).

**App row** (an `li` named by the title): drag handle (editors, tooltip "Drag to reorder"), icon or placeholder,
title, "Default title" or "Edited title (default: <title>)", a state chip ("Visible" green, "Off" grey, "Not
published" amber, "Removed" grey), a line "Engine <slug> · Book <slug> · Goes live: <packs>" ("Goes live" only on an
app that is on, published or not: an app that is off or removed doesn't go live; Git Issue #150), and a red list named
"Problems of <title>" (wording in `src/features/languages/model/problemText.ts`, for example "Missing game runtime:
upload the <engine> engine ZIP", "Missing book: upload the "<book>" book ZIP", "Missing icon: upload language pack
v<n> again with an icon").

"Play draft" ("Play draft of <title>", tooltip "Play this game with the library as it is now, before it is published") is on
every row that is not removed, for every role, and opens the draft preview (S21, Git Issue #57).

Editor controls per row: a "Show" switch, move up and move down icon buttons ("Move <title> up/down"), "Edit title"
(opens an inline field: Enter saves, Escape cancels, focus returns to "Edit title"), "Reset" when the app is off or
has an edited title (tooltip "Switch this app on with its default title; it keeps its place"; Git Issue #124), and
"Remove". Removed apps show only "Re-add", with their default title. Remove asks "Remove "<title>" from <language>?"
with "It leaves this language's manifest, with its edited title, and stays out, even when new packs are uploaded. You
can re-add it from "Removed": it comes back at the end with its default title." and a destructive "Remove". The
"Removed" card says "Removed apps are not in the language manifest and stay out, even when new packs are uploaded.
Re-adding one puts it at the end with its default title." Each change shows at once; one save runs
at a time (other controls stay focusable but do nothing). Each reorder is announced: "Moved <title> to position <i>
of <n>."

**Acceptance criteria**

- AC1. Given a language with lang packs, when its page opens from the list, then the Apps tab is selected and lists
  every app with its engine, book, packs and state.
- AC2. Given an app that cannot be published, when the row shows, then its problems are listed in plain words.
- AC3. Given every app hidden, when the tab shows, then the "No app is visible" notice is shown.
- AC4. Given a contributor on the Details tab, when it shows, then there is no "Edit language" link.
- AC5. Given a language with no lang packs, when the Apps tab shows, then it links to the Upload page.
- AC6. Given a language whose manifest is in QA, when an editor opens the Apps tab, then it has no controls but "Play
  draft" and says why (Git Issue #124).

### S10. Library (`src/features/library/components/LibraryPage.tsx` and siblings)

**Route:** `/library?tab=&q=&audio=&usedBy=&page=&asset=`. Old `/graphemes…` and `/words…` links redirect here (§6).
**Who:** all roles; changes for editors. **Serves:** R-10, R-11, R-12, R-13, R-14.

Header: eyebrow is the language picker (S30), h1 "Language library", description "Everything specific to one language,
independent of any game: letters, sounds, phonemes, syllables, words and sentences, each with its audio and where it
is used." Every role gets the link "Recording worklist" (S40); editors get "Take snapshot" and "Add or upload". Contributors see "Contributors have read-only access to the
library." The sidebar item and last crumb say "Library"; this is the one page whose h1 differs from its link (tested
in `src/app/navLabels.spec.tsx`).

Tabs named "Asset types", each with its count in mono: "Letters & sounds", "Phonemes", "Syllables", "Words",
"Sentences" (`src/features/library/model/assetTypes.ts`). Below: the filter bar, then a list and detail layout (list
left, panel named "Asset detail" right).

| State | Visible |
|---|---|
| Languages loading / failed | Header, then "Loading…" or "Couldn't load the languages: <message>" |
| No languages | Card "No languages yet": "Graphemes and words belong to a language. Add a language first." and "Go to Languages" |
| Counts failed | Tabs without counts and "Couldn't load the counts: <message>" with "Try again"; the rest works |
| List loading | Previous rows of the same language and type stay; otherwise "Loading…" |
| List error | "Couldn't load the <plural>: <message>" with "Try again" |
| Empty type | "No <plural> in <language> yet"; editors also see "Add or upload to create one." |
| No match | "No items match these filters" with a way to clear filters |
| Filter refused (unknown "Used by") | The API's message in the filter bar; no list |
| Populated | Table "<Noun>" (with a "Draft waiting" badge under the item when an AI client's picture or recording waits for review, Git Issue #83, which also describes the row's button), "Audio" ("Audio linked" or "Audio missing", play button), "Review" (the item's state in words: "Not reviewed", "AI checked", "Native reviewed" or "Problem found", with "Changed since its review" under it when it is out of date; Git Issue #40), "Used by" ("Not used yet" or "<n> app(s)"); pager "Previous", "Page <p> of <n>", next; 50 per page |
| Nothing selected | Panel: "Select an item to see its details." |
| Item selected | Panel: "<Noun> · …", key (mono), tags, sections "Audio", "Sounds" (letters), "Sounds that use it" (phonemes), "Segments" (words), "Review status" (Git Issue #40), "Recordings" (all but phonemes, Git Issue #39), "Waiting for review" (when an AI client sent a picture or recording, Git Issue #83), "Used by", and "Actions" for editors |
| Item gone | "This item no longer exists" |
| Item failed | "Couldn't load the item: <message>" with "Try again"; above the item as it was last read when reading it again failed, so what was typed stays |

**Filter bar** (`AssetFilterBar.tsx`): Audio select ("Any audio", "Audio missing", "Audio linked"), "Drafts" select
("Any drafts", "Draft waiting", "No draft waiting"; Git Issue #83), "Review" select ("Any review", the four states, each out of date or not, and
"Changed since its review", in any state; Git Issue #40), "Used by"
select ("Used by any app", one per app, "Not used yet"), search field "Search by text" (placeholder "Search",
debounced), and a polite summary "Showing <x> of <n> · Page <p> of <n> · snapshot <id>" (or "· no snapshot yet").

**Detail actions** (editors, `AssetActions.tsx`): "Edit" and "Delete". Delete asks "Delete <noun> "<text>"?" with,
per type: letters "Its sounds and its image are deleted with it; their recordings are kept. This cannot be undone.";
phonemes "This cannot be undone."; syllables, words, sentences "Its recordings are kept. This cannot be undone." A delete refused
because the asset is in use shows a referenced notice with the count and a control that moves focus to "Used by".
Toast "<Noun> "<text>" deleted". Audio panel: "Note about the recording (optional)" (at most 500 characters; it
goes with the next upload, which empties it unless it was changed meanwhile, and stays after a failed one, Git Issue #39), "Upload audio" or "Replace
audio", a remove control (confirm "Remove the
audio of "<text>"?", "The apps stop getting it. The recording is kept.", destructive "Remove"), "Uploading…" or "Removing…", toasts "Audio saved" and "Audio removed",
"No audio yet" when none, and "Couldn't play the audio" on a playback failure.

**Recordings** (Git Issue #39, R-60, `AssetRecordings.tsx`, every role): "Show recordings" ("Hide recordings", with its
expanded state), which loads the list only then, and again each time it is shown. Hiding it stops a player and keeps what was typed in a review form. Every recording the item was ever served, newest first (a letter's by
sound, in the order the panel lists its sounds, removed sounds last): "Version 2" ("Sound /k/, version 2" for a letter, "A
removed sound, version 2" once the sound is gone; those that read the same are numbered, "A removed sound, version 1 (1 of
2)"), the green
label "Served to the apps" on the one the apps get, its note, a native player named as the recording, and "Uploaded by
<email>, <time>" ("Uploaded <time>" for contributors; "From before versions were kept" when nobody knows). "No recordings
yet" when there is none; "Couldn't load the recordings: <message>" with "Try again", above the list as it was last read when there is one. The list follows an upload, a removal
or an accepted draft. After a removal no recording is marked. There is no control to serve an old one again: it is
uploaded again. Each recording says its own review state in words, with "Its item changed since this review" when it did, and has its own review button ("Review status" below).

**Review status** (Git Issue #40, R-61, `AssetReviews.tsx`, every role): the item's state in words, "Set <time>" once it was
reviewed, and "Changed since its review" when what a learner sees or hears described changed after it: text, gloss, picture, sounds, segments or pronunciation, not
tags, notes or recordings (the state stays). Information only: what the
apps get and what Publish ships do not depend on it. One button, with its expanded state, opens the history, read only then:
"Review" ("Close review") for editors, "Show history" ("Hide history") for contributors, named for what it is about ("Review:
cat", "Review: Version 2"). The history is newest first: the state, or "Comment" for a comment alone, the comment, and "By
<email>, <time>" ("By <email> with a token, <time>"; contributors read the time, and "With a token", without the name). "No
reviews yet" when there is none; "Couldn't load the review history: <message>" with "Try again". A recording's entries are
under that recording, the item's under the item. Of a history longer than 200 entries: "Only the newest 200 of <n> entries, this item’s and its recordings’, are read.", and "None among the newest 200" in place of "No reviews yet" when none of them is about it. Above the history, editors get a form, named for what it is about ("Review of cat", "Review of Version 2"): "State" (starts on "Comment only",
then the four states; what was typed is kept when the button closes the form and opens it again), "Comment" (at most 500 characters; while Problem found is chosen it is required and says "Problem found needs a comment") and "Save review" ("Saving…"). Neither a state nor a comment:
"Choose a state or write a comment"; Problem found without a comment: "Say what the problem is"; both at the comment, which
takes the focus, and nothing is sent. A refusal or an error goes when a field changes. A failed save shows the API's message and keeps what was typed; when the item is gone (a 404) it says
"This item no longer exists." ("This recording or its item no longer exists.") with "Reload", which reads the panel and the list again. A review is about the content on the panel: when that changed meanwhile
(a 409), nothing is saved and it says "This item changed after you opened it. Reload it and check it again." with the same "Reload", which moves the focus to
"Comment" and keeps what was typed. However the item is read again with other content, that message goes, and a form that holds a
state or a comment says beside its button "The item changed since you started this review. Check it again before you save.", until it is saved or emptied. After a save: toast
"Review saved", an empty form (what was typed while it saved stays), focus still on the button, and the section, the history and the list's row show the new state.

**Waiting for review** (Git Issue #83, R-58, `AssetMediaDrafts.tsx`): one bordered item per pending media draft, newest
first: what it is ("Picture", "Recording", or "Recording of the sound /k/"), the words "Not served to the apps until
accepted", the sender's note if any (Git Issue #39), the file to look at (an image named "Picture waiting for review: <text>") or play (a native player named
"Recording waiting for review"), and "Sent by <email> with a token, <time>". Editors get "Accept" ("Accepting…"; named for what it reviews, "Accept the recording of map", "Accept the picture of
c", so two drafts' buttons differ) and
"Discard" ("Discarding…"; confirm "Discard this draft?", "The item keeps the file it has now. The draft is not served
and cannot be accepted afterwards.", destructive "Discard draft"); toasts "Draft accepted: it is now the file the apps
get" and "Draft discarded", then the panel reloads with focus on its heading (the item's text), as the section and
its buttons are gone. Contributors see "An editor accepts or discards it." A 409 or 404
shows "This draft is no longer waiting for review: someone reviewed it, or a newer one replaced it." with "Reload".
The state is said in words and a border, never by colour alone; long emails wrap.

**Snapshot:** "Take snapshot" ("Taking snapshot…" while running), then a polite line "Snapshot <id> created" or "No
changes since <id>", or the error in red. Listing snapshots (R-14) has no screen until after cutover; until then they are
listed through MCP or the REST API (decided 2026-12-28, #78). One snapshot has a page, S45 (Git Issue #58).

**Dialogs.** S11 and S12 below.

**Acceptance criteria**

- AC1. Given the library, when it opens, then the tab list "Asset types" shows each count and the first tab is
  selected.
- AC2. Given the tabs, when the person uses arrow keys, Home and End, then focus moves between tabs, and Enter or
  Space selects one and writes it to the URL.
- AC3. Given a URL with an unknown tab or filter value, when the page opens, then the defaults are used with no error.
- AC4. Given the summary request fails, when the page shows, then the tabs have no counts and a retry is offered while
  the list still works.
- AC5. Given "Audio missing" is chosen, when the list reloads, then the URL carries it and the page returns to 1.
- AC6. Given a word whose recording was replaced, when "Show recordings" is pressed, then both recordings are listed and
  play, the newer one marked "Served to the apps" (Git Issue #39).
- AC7. Given an editor on an item, when they pick "Problem found" without a comment and save, then nothing is sent and the
  form asks what the problem is; with a comment, the panel, the history and the row say "Problem found" (Git Issue #40).

### S11. Add or upload dialog (`src/features/library/components/AddAssetDialog.tsx`)

**Opened by:** "Add or upload" on S10 (editors). **Serves:** R-10, R-11.

A modal titled "Add a <noun>" (hidden description "Create a <noun> in <language>."), holding the type's create form:
letter (`GraphemeForm`: "Text", "Notes", "Create grapheme"), phoneme ("Label", "Create phoneme"), syllable ("Text",
"Create syllable"), word (`WordForm`: "Text", "Gloss", "Tags" with "Separate tags with commas.", segments builder,
"Create word") or sentence ("Text", "Gloss", "Create sentence"); words, syllables and sentences can carry an audio
file. A line "Language: <name> (<code>)" names the target. From the create to the end of the audio's upload the form says "Saving…" and the dialog cannot be closed (no close
button; "Cancel" dimmed; Escape and backdrop ignored). If the item was created but its audio failed: "The <noun> was created, but its
audio was not saved: <message>", "It is selected in the list: add the audio from its panel." and "Done". On success
the new item is selected in the list.

### S12. Edit dialog (`src/features/library/components/EditAssetDialog.tsx`)

**Opened by:** "Edit" in the S10 detail panel (editors). **Serves:** R-10, R-11.

A modal titled "Edit <noun>", loaded fresh: "Loading…", "This <noun> no longer exists.", or "Couldn't load the
<noun>: <message>" with "Try again". Buttons read "Save". A letter also shows the "Image" card (toasts "Image saved",
"Image removed") and its sounds (`SoundsSection.tsx`: add an existing phoneme, or create one with "New phoneme label"
and "IPA (optional)"; each sound takes a note with its recording, "Note about the audio of c (/k/) (optional)", and removing
the recording says "The apps stop getting it. The recording is kept.", Git Issue #39;
removing a sound asks for confirmation with "Its recordings are kept. The phoneme stays in the language."); the letter dialog stays open after saving. Other types close once saved. While the form saves, "Cancel" does nothing,
Escape leaves the dialog open and the close button is not there (Git Issue #200). A word's segment builder
says "Type the word first, then auto-fill its segments." when empty and "No segments yet." with no segments.

### S40. Recording worklist (`src/features/worklist/components/WorklistPage.tsx` and siblings)

**Route:** `/library/worklist?type=&neededBy=&page=`, from the link in S10's header. **Who:** all roles; uploads for
editors. **Serves:** R-63 (Git Issue #41), R-11, R-60.

Header: eyebrow is the language picker (S30), h1 "Recording worklist", description "The letters, syllables, words and
sentences that still need a recording, those a game needs first. A letter stays until each of its sounds is recorded."
and the link "Back to the library". Contributors see "Contributors have read-only access to the library." The menu item
and last crumb stay "Library".

**What each game needs** (a card): a table with one row for each game switched on in the language, publishable or not:
"Game", "Still needs" (how many more items its rules ask for that pass their checks: "Up to 15 more", as one item can count for
two rules, or "Nothing more"),
"Items to record" (0 when its rules are met, whatever is unrecorded) and "Items not in the library" ("Up to 12", as two
rules may ask for the same item; 0 when none). A game whose check could not run says "The check couldn't run: <reason>"; one without a list says "No requirements
list in use, so nothing is checked". Under the table: "These numbers can differ from the lines “To be created”. Phonemes, and items an app must already use, are counted here but have no line. When a text is too long for a game, a line may ask for a new item to replace it, which is not counted here." Without a game: "No game is switched on in Swahili."

**Filters** (a `FilterBar`), kept in the address, each going back to page 1: "Kind of item" ("Any kind", then "Letters
(4)", "Syllables", "Words", "Sentences", with how many of each the whole worklist has) and "Needed by" ("Needed or not",
"Needed by a game", then each game switched on). Picking another language clears them: a game belongs to one language.
At the end a polite status "Showing 50 of 214 · Page 1 of 5" (without the page when there is one), empty while a view loads; page 1 adds "· Up to 12 to be created" when a line below asks for items.

**To record** (a card with the table "Items to record in Swahili"), 50 a page: "Item" (its text in its own language, a
link to its panel in S10, with its meaning and pronunciation, and "Draft waiting" when a recording sent for it waits for
review there; a picture does not count), "Kind", "To record" (for a letter each sound without a recording, by its label in the language's
script and its IPA in brackets, with its own "Draft waiting"; "No sound yet: add one in
the library" for a letter without a sound) and "Needed by" (the games' names, or "No game"). What a game needs comes
first, then letters, syllables, words and sentences, each by text. "Previous", "Next" and "1 to 50 of 214" as in S39,
which leave while another filter loads.

**To be created:** page 1 starts with what the games ask for and the library does not have, one row for each kind, tag and
longest text, within the filters: "Up to 7 words tagged “ftm” of at most 8 characters" with the badge "To be created" (words, not
colour alone), its kind and the games. It is no library item: no link, no upload. Editors have "Add", named "Add a word
tagged “ftm” of at most 8 characters"; contributors read "Not in the library yet". "Add" opens S11's dialog on this page, the
tag filled in, with "Up to 7 words tagged “ftm” of at most 8 characters, for The Fox." above the form. A refusal (the word exists, not
allowed) stays in the dialog with what was typed. Once created, the dialog closes, the list is read from its first page and focus
goes to the heading "To record": the line asks for one fewer, and the item is a row to record. When its audio was not saved, the
dialog says "It is in the list now: upload its recording there." "Cancel" gives focus back to "Add".
Known gap: a tag with a comma in it is filled in as two tags, as S11's "Tags" separates tags with commas, so the word does not count
for that line.

Editors have "Upload" beside each missing recording, named "Upload the recording of the word kitabu" or "Upload the
recording of the letter c, sound /k/"; contributors have none.

**Upload a recording** (a dialog). "Cancel", the close button and Escape close it. While a recording made here is not
uploaded, or one is being recorded, they first ask "Discard the recording?" ("It was not uploaded.", "Cancel", "Discard");
with no such recording, a chosen file included, they ask nothing (Git Issue #200). The dialog shows: the item (and the sound) in words, "Audio file" ("MP3, WAV, OGG or WebM, up to 5 MB."),
"Or record it with the microphone" (below), "Note about the recording (optional)", "Cancel" and "Upload recording". No file, a file of another type or one over 5 MB
is explained at the field and nothing is sent. While it uploads a polite status, there from the start, says "Uploading…",
the file field is disabled, "Record again" does nothing, the note is read-only and the dialog cannot be closed. A failed upload keeps the dialog open with the reason above its
buttons (the file field is not marked), the file or the recording, and the note; closing it then reads the page again, as the item may be
gone or already recorded. A saved one closes it, says "Audio saved" and reads the list from its first page, as the rows
move up; until then its row says "Saved" instead of "Upload". Both move focus to the heading "To record".

| State | Visible |
|---|---|
| Loading | "Loading…" in the card; the filters and the games stay while another view of the same language loads |
| Failed | "Couldn't load the worklist: <message>" with "Try again" |
| A game that is not switched on, or one of another language in a link | The API's message with "Clear filters", which shows the whole list |
| Nothing left, and nothing to be created | "Nothing in Swahili is waiting for a recording." |
| Nothing matches the filters | "No item matches these filters." with "Clear filters" |
| A page past the end | Goes back to the page that is now the last |

**Or record it with the microphone** (a group in the dialog, `RecordField.tsx`): one button that reads "Record", "Stop",
then "Record again", so focus stays on it. A polite status beside it says "Waiting for the microphone. Allow it if the
browser asks.", "Recording…", then "Recorded. Listen to it, then upload it.", and is empty while a reason below shows; while it records the running time shows
("0:07", not announced) and the file field is disabled. The recording plays with the browser's own controls, named "Your recording". A new
recording replaces the last one only when it is stopped. The last of a chosen file and a recording is what is sent: a
recording empties the file field, a chosen file drops the recording. "Upload recording" with neither says "Choose an audio
file or record one." at the file field, while it records "Stop the recording first.", and while the browser waits for an answer "Answer the browser
about the microphone first, or choose a file."; a file chosen then ends the attempt. Sending a recording empties the file field, a refused file's reason included. Near 5 MB it stops by itself:
"Stopped at the 5 MB limit. Listen to it, then upload it." Closing the dialog ends the recording, keeps nothing and lets the microphone
go.

| Recording is not possible | Visible |
|---|---|
| The browser cannot record, or the page is not on HTTPS | "This browser cannot record here. Choose a file.", no button |
| It records only a format the CMS refuses (Safari before 18.4: MP4) | "This browser records only in a format the CMS does not accept. Choose a file, or record in Chrome, Edge or Firefox.", no button |
| The microphone is refused | "The browser is not allowed to use the microphone. Allow it for this site in the browser's settings and try again, or choose a file." |
| No microphone | "No microphone was found. Connect one and try again, or choose a file." |
| The microphone does not answer | "The microphone does not answer: it may be in use by another program. Close that and try again, or choose a file." |
| Another failure | "The microphone could not be used. Try again, or choose a file." |
| Nothing was heard from it | "Nothing was recorded. Try again, or choose a file." |

- AC1. Given unrecorded items, when the page opens, then each shows what is missing and who needs it, a game's first.
- AC2. Given an editor, when they upload a word's file from its row, then the word leaves the list and focus is on "To
  record".
- AC3. Given a letter with two unrecorded sounds, when one is uploaded, then the letter stays for the other.
- AC4. Given a contributor, then the page has no "Upload".
- AC5. Given more than 50 items, when "Next" is pressed, then the next ones show and the page is in the address.
- AC6. Given an editor, when they record, stop and upload, then what they heard is saved like a chosen file.
- AC7. Given a refused or missing microphone, then the dialog says why and a file can still be uploaded.

### S42. Review assignments (`src/features/review-assignments/components/AssignmentsPage.tsx`, `NewAssignmentDialog.tsx`)

**Route:** `/review-assignments?assigned=&state=&language=&page=`. **Who:** all roles; assigning for editors.
**Serves:** R-65 (Git Issue #62, roadmap F17).

**Only where the review flow is on** (the server's `REVIEWERS_ENABLED`, off by default; the session's
`canUseReviewAssignments`). Elsewhere S42 and S43 do not exist for any role: the menu has no "Review assignments", and
their addresses show the page of any unknown address ("Not found", "There is no CMS page at this address."), with the
breadcrumb "Not found".

Header: h1 "Review assignments", "Who checks which letters, syllables, words and sentences, and by when. An answer sets
the review status in the library; the apps get the same files." and, for editors, "New assignment". Contributors see
"Contributors have read-only access to review assignments."

**Filters** (a `FilterBar`), kept in the address, each going back to page 1: "Assigned to" ("Assigned to me", where the
page opens, or "Assigned to anyone"; editors only, as nobody else can be assigned), "State" ("Any state", "Open",
"Overdue", "Done", "Cancelled") and "Language". At the end a polite status "Showing 2 of 2" (and "· Page 1 of 3").

**List** (card "Assigned to me" or "All assignments"), 50 a page, in the API's order: overdue first, then open, each by
due date, then done and cancelled, the newest first. A row has the title (a link to S43), the state as a chip in words
(Open blue, Overdue red, Done green, Cancelled grey), the due date, the progress ("12 of 200 done, 3 with a problem"),
the language and, for editors, the reviewer's email, with "Can no longer review" when they lost their role or access.
"Previous" and "Next" when there is more than one page. The table scrolls sideways inside its own region.

| State | What shows |
|---|---|
| Loading | "Loading…" |
| Error | "Couldn't load the review assignments: <message>" with "Try again" (named "Try again: load the review assignments") |
| Nothing for the reader | "Nothing is assigned to you." with "Show everyone's" |
| Nothing matches | "No assignment matches these filters." with "Clear filters" |
| Empty | "There are no review assignments yet." |

**New assignment** (a dialog): "The items are fixed when you assign them: one added to the library later does not
join." Fields: "Language" (the languages that can be picked), "Kind of item" (Letters, Syllables, Words, Sentences),
"Review status" ("Any status", one of S10's four, or "Changed since its review", as in the library's filter), "What to check" ("Text and audio", "Audio only", "Text only"),
"From number" (1) and "To number" (the number of items there are, at most 500, until it is typed in), then a polite line "There
are 214 words to choose from, in the library's order, by text. One assignment holds at most 500." (or that there are
none, or that they couldn't be counted, which stops nothing), "Reviewer" (active admins and editors, with "The CMS sends
no message, so tell them."), "Due date" (from today, UTC) and "Title (optional)" ("Left empty, it is made from the
language, the kind and the numbers."). When "Audio only" is chosen and the range has an item that changed since its review,
a second polite line says "Some of these items changed since their last review. "Audio only" does not clear that: choose
"Text and audio" or "Text only"."

- "Assign" waits for the count while "To number" follows it. It checks what is missing or out of order first, and says it under the field, which takes the focus. What the
  API refuses is said the same way when it names a field of the form, else "Couldn't assign the review: <message>" above
  the buttons. The dialog stays open with everything typed.
- While it saves nothing closes it. Then S43 opens for the new assignment, its title taking the focus, with the toast "Review assigned", and "3
  without a recording were left out." when "Audio only" left items out.

- AC1. Given an editor, when they open the page, then their own assignments show, the overdue ones first.
- AC2. Given a language, a kind, a range, a reviewer and a due date, when the editor assigns, then the new assignment
  opens with those items.
- AC3. Given a refusal, then the dialog keeps what was typed and says what is wrong at its field.
- AC4. Given a contributor, then every assignment shows without anyone's name, and nothing can be assigned.

### S43. Review assignment (`src/features/review-assignments/components/AssignmentPage.tsx`, `ItemList.tsx`, `ItemPanel.tsx`, `CheckForm.tsx`, `AssignmentActions.tsx`)

**Route:** `/review-assignments/:id`, only where S42 is. **Who:** all roles read; the assigned person answers; editors change and cancel.
**Serves:** R-65 (Git Issue #62), R-61.

Header: h1 "Review assignments" with the link "All review assignments", which asks first when answers are not saved
(§7.3). An address of no assignment says "This review
assignment doesn't exist. Check the address, or choose one from the list."; a failed load says "Couldn't load the review
assignment: <message>" with "Try again".

**The assignment** (a panel, h2 its title, its state as a chip): the language, what to check, the due date, "Assigned to
you" or, for editors, "Assigned to <email>"; the progress, a polite status; when it was made and, for editors, by whom.
"<email> can no longer review. Give the rest to someone else." when the reviewer lost their role or access. Anyone who
can't answer reads "Only the person it is assigned to can answer.", and on a cancelled one "It was cancelled, so it takes
no more answers. The review statuses already set stay."

**Items** (a navigation "Items", scrolling by itself): each item a button with its text and "To do", "Part done" (some of its questions
are answered), "Problem", "Done", or "Not saved" while it has answers not sent; the shown one has `aria-current`, and the list scrolls to it. The list is one
tab stop, the shown item, however long it is: the up and down arrows, Home and End move in it, and Enter opens the item.
The page opens on the first item with work left. No other item opens while answers are being saved. Below `md` the list stands above the item.

**The item** (a panel, h3 its text, "Item 3 of 200"), read fresh each time: its meaning, its picture, and a question for
each check: "Is the word right?" ("Are the word, its meaning and its picture right?" when they show) and, for each
recording there was when it was assigned, "Is the recording right?" with a player (a letter's names its sound). Under each
question the reviewer chooses "Yes", "Problem" or "I can't check this" and may write a comment (at most 500 characters).

- An item whose content, or a recording it asks about, changed after its review status was set says "This item changed
  since its last review. Check it as it is now." above the questions, until "Yes" or "Problem" is saved for what changed. A
  question answered before the change stands without a choice, its comment kept, so the same answer can be given again;
  "Save and next" with nothing written asks for it ("Choose an answer"), and with only other questions answered saves those. When no question of the checklist is about what
  changed ("Audio only" and a changed text, "Text only" and a recording's status), the line is "This item changed since its last review
  in a way this checklist does not ask about. It stays marked as changed for a review that does."
- "Save and next" saves the questions that were answered; the others can wait for another day. A question that was written
  on needs an answer ("Choose an answer"), and a comment for "Problem" ("Say what the problem is") and "I can't check
  this" ("Say why you can't check it"); then nothing is sent, and the first field with a problem takes the focus. With
  nothing written on, the open questions say "Choose an answer".
  It sends the answers that changed, one after the other, then opens the next item with work left, an item answered in
  part too, round to the start, and its heading takes the focus; with none left the toast says "Saved. No item is left to
  check." (or "Saved. 3 items changed since their review." when the library still marks some of the assignment's items as changed, and only
  "Saved." when that can't be read), or "Saved. The rest of this item is still to answer." when only the shown item has questions left. While it saves
  ("Saving…") the answers and comments can't be changed; the fields stay, so the focus does too.
- "Yes" sets Native reviewed and "Problem" sets Problem found with the comment, on the item or on the recording (S10).
  "I can't check this" sets nothing. An answer can be changed, but after "Yes" or "Problem" the check is no longer
  skipped: that choice is disabled, and a line says why.
- A deleted item says "This item was deleted from the library." and a removed recording "This recording was removed.";
  either can only be answered with "I can't check this". One that was already answered "Yes" or "Problem" takes no answer any
  more: it shows as for everyone else, a comment not saved as "Not saved: <comment>" with "Discard" (its name says of which question), and the item's other
  questions can still be answered. After "Discard" the item is no longer "Not saved", leaving asks nothing for it, and the
  question takes the focus.
- A recording whose file is not on the API says "This recording can't be played here." and can be answered.
- An item that changed after it was opened is not answered: it is loaded again, the comments stay, the answers not sent
  are cleared, the list shows it as it is now, and "This item changed after you opened it. It was loaded again: look at it
  and answer again." shows, with "Your comment is kept." when there was one. What is answered then is sent, also when it is
  the answer given before. Any other refusal loads the assignment again and says "Couldn't save the answer: <message>". When
  it was cancelled or given to someone else meanwhile, the page becomes read only, the assignment's title takes the
  focus, and what was written shows as "Not saved: <answer>. <comment>".
- An answer not saved whose item changed while another one was open is cleared when the item is opened again, which says
  "This item changed after you answered it, so your answer was cleared: look at it and answer again.", with "Your comment is
  kept." when there was one.
- What is written stays while another item is opened, but for that; leaving the page asks first (§7.3).
- For everyone else the answers show in words with their comment and time, or "Not answered yet".

**Change** (editors, not on a cancelled one): a dialog with "Title", "Due date" and "Reviewer"; the answers so far stay.
It sends only what changed, keeps what was typed when refused, and closes on success with the toast "Assignment
changed". A reviewer who can no longer review is listed as "<email> (can no longer review)" until another is chosen.
**Cancel assignment** asks "Cancel <title>?" (§7.3, red, "Cancel the assignment" or "Keep it"); then "Assignment
cancelled", and the assignment's title takes the focus, as the button is gone. A Done one has no "Cancel assignment",
only "Change". One that became Done while it was open here is refused: the toast says "Couldn't cancel the assignment:
This review assignment is done, so it cannot be cancelled", the page shows it as Done, and the title takes the focus.

- AC1. Given the reviewer, when they answer every question of an item, then the review status shows in the library and
  the next item with work left opens.
- AC2. Given "Problem" or "I can't check this" without a comment, then nothing is sent and the comment field says so.
- AC3. Given a recording replaced while the item was open, then nothing is saved for it and the comment stays.
- AC4. Given anyone but the reviewer, then no answer can be given.
- AC5. Given an editor, when they cancel, then the answers so far stay and no more are taken.
- AC6. Given a Done assignment, then it can be changed and not cancelled.
- AC7. Given an item with two questions, when one is answered and saved, then the item says "Part done", is not counted as
  done, and opens again with that answer when it is its turn or the page is opened another day.
- AC8. Given an item that changed since its last review, then the page says so until what changed is answered.

### S31. UI text (`src/features/ui-text/components/UiTextPage.tsx`, `UiTextAuditPanel.tsx`)

**Route:** `/ui-text?tab=&show=`. **Who:** all roles; changes for editors. **Serves:** R-47, R-48, R-49.

Header: eyebrow is the language picker (S30), h1 "UI text", description "The parent app’s own words (its buttons,
titles and messages): English first, and each language’s translation of them." Everyone gets "Download <code>.json".
Editors on English also get "Add a string" and "Import English file". Contributors see "Contributors have read-only
access to UI text." Tabs named "UI text sections": "Strings" and "Audit".

**Strings tab**

| State | Visible |
|---|---|
| Languages loading / failed / none | Header and picker, then what the Library page shows in that state (S10) |
| Loading | "Loading…" |
| Failed | "Couldn't load the UI text: <message>" with "Try again" |
| No English yet (English) | "No UI text yet. Import the parent app’s English file (en.json) to add its strings."; a contributor, who has no Import button, reads "No UI text yet. An editor imports the parent app’s English file (en.json) to add its strings." (Git Issue #150) |
| No English yet (another language) | "No English UI text yet. Choose English and import the parent app’s English file first."; a contributor reads "No English UI text yet. Once an editor imports the parent app’s English file, its strings can be translated here." |
| English | "<n> strings"; table "Key" (mono), "English", "Recording" ("Recorded" or "None"); editors' "Edit" per row |
| Another language | "<x> of <n> strings translated"; filter "Show" with toggles "All (<n>)", "Missing (<n>)", "Draft (<n>)", "Out of date (<n>)", "Approved (<n>)"; table "Key", "English", "<Language>" (or "Not translated"), "State" (a chip with the word), "Recording"; editors' "Translate" or "Edit" per row |
| Filter with nothing in it | "No <state> strings in <Language>." |

Texts are shown exactly, spaces at their ends kept, each marked with its language.

**Audit tab**

| State | Visible |
|---|---|
| Loading / failed | "Loading…" / "Couldn't load the audit: <message>" with "Try again" |
| No English yet | "No English UI text yet. Choose English and import the parent app’s English file first."; a contributor reads "No English UI text yet. Once an editor imports the parent app’s English file, its strings can be translated here." |
| No language to translate into | "No languages to translate into yet." |
| Populated | "<n> English strings. A language’s file for the app uses its approved, up-to-date translations and the English for the rest."; table "Language" (name and code), "Missing", "Draft", "Out of date", "Approved". Counts above 0, except Approved, are buttons named "Show the <n> <state> strings in <Language>" that open that language's strings in that state |

**Download:** a failure shows the toast "Couldn't download <code>.json: <message>".

**Acceptance criteria**

- AC1. Given no UI text, when an editor imports the English file, then a preview lists what it adds before anything is
  saved, and after "Import" the strings show in the file's order with their spaces kept.
- AC2. Given French with translations in each state, when the page opens, then each row's state is a chip with words,
  and "Show" filters the rows.
- AC3. Given the audit, when a count that needs work is chosen, then that language's strings open, showing those in
  that state; picking another language in the header then shows all.
- AC4. Given any role, when "Download fr.json" is chosen, then the file the API sends is saved.
- AC5. Given a contributor, then no import, add, translate or edit button shows.

### S32. Import the English file (`src/features/ui-text/components/ImportDialog.tsx`)

Title "Import the English file", description "Choose the parent app’s English file (en.json). You’ll see what it adds
and changes before anything is saved." A file field "English file" (JSON). While reading: "Checking the file…". A
file that can't be used shows why, under the field ("This file isn’t JSON. Choose the app’s en.json.", "This file
isn’t a list of keys and texts like the app’s en.json.", or the API's message). The preview: "<file name>: <n>
strings", "<a> new, <c> changed, <u> unchanged" (plus "; <k> in the CMS but not in the file (kept)"), then the lists
"New strings", "Changed strings" (old → new) and "Not in the file (kept)". Buttons "Cancel" and "Import"
("Importing…"); "Import" waits for a preview. Toast "Imported: <a> new, <c> changed".

### S33. A string or translation (`src/features/ui-text/components/UiTextDialog.tsx`)

Title "Add an English string" (until it is saved: then the dialog is the string's edit dialog, "Edit the English
string", with the key as text, and focus moves to the text field if it was in the Key field; Git Issue #150), "Edit the English string", "Translate into <Language>" or "Edit the <Language>
translation". Description "As the app shows it: spaces at the start or end are kept." (English) or "Spaces at the
start or end are kept, as in the English." Shows "Key: <key>" and, for a translation, the English. Fields: "Key" (when
adding; hint "The app’s key, like common.tryAgain.") and the text, labelled "English" or the language. Buttons "Add",
"Save translation" or "Save", and "Cancel" (or "Done" once saved); "Saving…". Toasts "String added", "Translation
saved", "Saved".

- **Recording:** "Save it first to add a recording." until saved; then "No recording yet", "Upload recording" or
  "Replace recording", and a remove control (confirm "Remove the recording of "<key>"?", destructive "Remove");
  "Uploading…" / "Removing…"; toasts "Recording saved", "Recording removed".
- **Delete:** "Delete string" or "Delete translation"; confirm "Delete the English string of "<key>"?" (or "the
  <Language> translation"), destructive "Delete"; toast "Deleted". The API's refusal (an English string with
  translations) shows as it is worded.
- **Review** (a translation): heading "Review" and the state chip. Approved: "Approved by <email>, <time>. The app’s
  file uses it." Draft: "Not approved yet: the app’s file uses the English until an editor approves it." Out of date:
  "The English changed since. Update the translation, or approve it as it is; until then the app’s file uses the
  English.", with "It was written for the English" and that English. Buttons "Approve" or "Approve as is"
  ("Approving…"; toast "Approved"); with an unsaved edit the button is disabled and says "Save your change first,
  then approve it."

### S34. Activity library (`src/features/activity-library/components/ActivityLibraryPage.tsx` and siblings)

**Route:** `/activity-library` (`?engine=<slug>`, `&book=<slug>`, `&language=<code>`). **Who:** all roles, read only.
**Serves:** R-21; shows R-17, R-19 and R-26 to R-28 read only. Git Issue #46 (F6).

h1 "Activity library" with a description of the three tiers. A list and detail layout: on the left a card "Games"
with the tree, on the right a region named "Details" (one column below `lg`). The top bar keeps its language picker;
the page does not use it.

| State | Visible |
|---|---|
| Loading | "Loading…" |
| Error | "Couldn't load the activity library: <message>" with "Try again" (named "Try again: load the activity library") |
| Empty | "Nothing is uploaded or reserved yet." |
| Tree | Nested lists "Engines", "Books of <title>", "Languages of <title>": each node a link with its kind ("Game" blue, "Book player" purple), "Not set up" (amber) when it has no record, and "v<n> · <count> versions" or "No versions". The picked link has `aria-current`; picking replaces the history entry |
| Nothing picked | "Pick a game, a book or a language to see its details." |
| Engine picked | h2 title, slug, kind; "Settings" (Screen orientation, User type, Offline play "Can be played offline" / "Online only", URL template; or "Not set up yet: its settings are set on its first upload."); "Requirements" ("Version <n>, <source>, <count> rules", "Built-in draft, <count> rules" or "No requirements list in use.") with a link "Requirement versions" (S23); "Check a language" (below); "Engine versions"; a line pointing to "Content versions" (S20) |
| Book picked | h2 title, "A book of <game>"; "Requirements": "Its own list: … It applies on top of the game's list." or "No list of its own: only the game's list applies.", the game's list below, link "Requirement versions" (S23 `?book=`); "Check a language" (below); "Book versions" |
| Language picked | h2 "<name> (<code>)", "<book> · <game>"; "App": Title, State (On, Off, Removed), Next Publish ("Ships it" / "Doesn't ship it"), a list "Problems" when any, a link "<name>'s app list" (S9); "Library check": an overall status chip and a table "Rule", "Type", "Needed", "Matching", "Passing", "Short", "Status", "Failing items" (toggle "Show <n>", named "Show <n> failing items: <rule>", `aria-expanded`; "none" when empty), then "Every published app of the language, with the download size: <name>'s language assets" (a link to S25 for that language with the tier's game and book, every role); "Language versions" |
| Check a language (engine or book picked; every role) | h3 "Check a language", "What the game (or book) needs from a language's library and what is missing, also for a language with no versions yet.", a select "Language to check" ("Choose a language", then the pickable languages as "<name> (<code>)"); once one is chosen, a link "Check <name> (<code>)" to that language's node (choosing alone does not change the page; following it is a pick, as in the tree). "Couldn't load the languages: <message>" with "Try again" (named "Try again: load the languages") if they fail |
| Language with no versions picked (or a tier with no app) | h2 "<name> (<code>)" (the code alone when the languages list doesn't have it) with "No “<code>” versions for this game." (or "book") under it, then "Library check": the same status chip and table as a tier's, from the game's (and the book's) lists in force (R-27). A tier whose language has no app shows that check in place of "No check" |
| Versions table | "Version" ("v<n>"; none is marked as what the next Publish uses, Git Issue #148), "Notes" ("none"), "Size", "Uploaded", "By" ("unknown"); "No versions." when empty |
| Check states | "No check: “<code>” isn't in the languages list, or the game or book isn't known."; "The game has no requirements list in use, so nothing is checked." (or "Neither the game nor this book …"); "The check couldn't run: <message>"; "Couldn't check the language: <message>" with "Try again" (named "Try again: check the language") |
| Detail not found (404, or 400 for an address the API refuses) | "“<slug>” isn't in the activity library.", "“<slug>” isn't a book of <game>.", "No “<code>” versions for this game." (or "book") |
| Detail error | "Couldn't load the details: <message>" with "Try again" (named "Try again: load the details") |

- No control changes anything: the only buttons are the retry buttons and the failing-items toggles, and the only
  select ("Language to check") opens a node through its link. Changes are made on S20, S9, S23 and S24. This page took
  over S22 (Git Issue #75) and keeps a check path (decided by George Dzavashvili on 2026-12-15): it checks any pickable
  language against a game or a book, also one with no versions yet (limiting it to the pickable languages is the
  implementation's choice); S23 to S25 stay as standing screens, reached from
  here (decided by George Dzavashvili on 2026-12-15).
- Focus: after the person picks a node (a tree link, or "Check <name> (<code>)", which replaces the history entry like
  a tree link), focus stays on the picked link while the details load, then moves to the new detail's h2, also a
  language with no versions (and, one column below `lg`, the detail scrolls into view); the previous node's heading never takes it.
  When the details fail or name nothing, focus stays on the picked link. Opening the page on an address that already
  names a node leaves focus where it is.

**Acceptance criteria**

- AC1. Given uploads and reservations, when the page opens, then every engine shows with its books and language tiers,
  versions counted, and unset-up nodes marked.
- AC2. Given an engine is picked, then its settings, versions newest first (none marked, Git Issue #148) and its list
  in force show.
- AC3. Given a language tier is picked, then its app, why it isn't shipped, and the library check per rule show.
- AC4. Given any role, then the page has no control that changes data.
- AC5. Given the tree, when the person picks a node, then focus is on the detail's heading once it loads, or stays on
  the picked link if the details fail or name nothing; given the page opened on a node's address, then focus does not
  move.

### S13. Game library (`src/features/apps/components/AppListPage.tsx`)

**Route:** `/apps`. **Who:** all roles; "New app" for admins. **Serves:** R-22, R-23, R-24.

h1 "Game library", card "All apps". Admins get "New app".

| State | Visible |
|---|---|
| Loading / error | "Loading…" / message with "Try again" (named "Try again to load the apps") |
| Empty | "No apps yet — register one with "New app"." (admins) or "No apps yet." |
| Populated | Table "Name" (link), "URL", "Schema version" (with a "Needs import" warning badge when the stored schema could not become a version), "Engine" (the linked engine's slug, or muted "Not linked"), "Contents", "Updated" (local time); a whole row opens the app |

The engine link (R-22) is set on S14, in its "Engine" card.

### S14. App detail (`src/features/apps/components/AppDetailPage.tsx`, `ContentsTable.tsx`, `SchemaViewer.tsx`)

**Route:** `/apps/:id`. **Who:** all roles. **Serves:** R-22, R-23, R-24, R-56, R-62.

h1 "Game library". Four cards: the app, "Engine", "Contents", and the schema; a fifth after the app, the proposed schema, while an engine upload's proposal waits (Git Issue #119).

| State | Visible |
|---|---|
| Loading / error | "Loading…" / "Couldn't load the app: <message>" with "Try again" |
| Not found (404 or malformed id) | "App not found" card with "Back to apps" |
| App card | Title = app name; facts "URL" (opens in a new tab), "Schema version" ("<version> (revision <n>, active)", "None yet" or "Needs import"), "Latest revision" when a newer revision is saved but not active ("Revision <n> is saved but not active."), "Updated"; buttons "Schema versions" and "Back to apps"; admins also "Edit", "Edit schema", "Delete" |
| No schema yet | Note "This app has no schema yet." Admins: "Build its first version in the schema builder, or import a JSON Schema. Contents can be added once it has one." with "Build the first version" and "Import a JSON Schema". Others: "An admin has to build or import its first version before contents can be added." |
| Needs import | "This app needs an import: its stored schema could not become a version." with the problems; admins get "Import a schema in the builder" |
| Proposed schema | Read only, every role (Git Issue #119): a card with the note "Proposed schema", "A proposed schema from the latest engine upload is waiting for an admin: version <v>, from an upload of <engine> by <email> on <time, shown as elsewhere in the CMS, e.g. `2026-09-29 14:00`>."; admins also get "Open the proposal" (to S16, where it is opened and saved). No editing here; nothing shown without a proposal or when it can't be read |
| Contents card | "Filter by language" ("All languages" or a language); editors get "New content"; contributors see "Contributors have read-only access to contents." |
| Contents empty | "No contents yet." or "No contents in <language>." |
| Contents populated | Table "Name", "Language", "Schema version" (with flag badges, and "Draft waiting for review" on a content with an AI client's pending draft), "Updated", and a row per proposed document, which an AI client or a language version created (badge "Proposed by an AI client, waiting for review", or "Generated from another language’s version, waiting for review" for a language version, or "Proposed, waiting for review" when the API sends no source; no other flags, the name linking to its draft), "Actions": "Edit" (or "View" for contributors), "Launch", and "Delete" for editors |
| Engine card | Linked: "This app's active schema version is the gameplay data schema of the engine "<slug>"." Not linked: "This app is not linked to an engine." with "Link it to the engine whose gameplay data it describes." (admins) or "An admin links it to its engine." (others) |
| Engine card, admins | Select "Engine": "Not linked", then each uploaded engine as "<title> (<slug>)"; an engine another app holds reads "<title> (<slug>) — linked to <app>" and cannot be picked. Button "Save engine" ("Saving…"), `aria-disabled` with "Pick another engine to save." while the pick is the current link. While the engines load: "Loading…"; failure: "Couldn't load the engines: <message>" with "Try again" (named "Try again to load the engines"); none: "No engine has been uploaded yet, so there is nothing to link." |
| Engine card, refused | Another app holds the engine: "The engine "<slug>" is already linked to the app "<app>"." with the link "Open <app>", and the select is read again; the message stays while the engines reload and if that reload fails; any other refusal: the server's message in red |
| Schema card | "Schema <version>" with the JSON and "Download schema" |

- Delete app asks "Delete app "<name>"?" with "Its schema versions are deleted with it. An app that still has
  contents cannot be deleted." (destructive "Delete"); the server's refusal shows in red; success toasts "App
  "<name>" deleted" and opens `/apps`.
- Engine card (admins): a first link saves at once (toast "App "<name>" linked to the engine "<slug>""). Moving to
  another engine asks "Move "<name>" to the engine "<slug>"?" ("Move"); unlinking asks "Unlink "<name>" from the
  engine "<slug>"?" ("Unlink"); both say "The engine "<old slug>" will have no gameplay data schema until an app is
  linked to it. The schema versions and contents stay with this app." (not red). Toasts "App "<name>" moved to the
  engine "<slug>"", "App "<name>" unlinked from the engine "<slug>"".
- Delete content asks "Delete content "<name>"?" with "Its document is deleted with it. This cannot be undone.";
  toast "Content "<name>" deleted".
- "Launch" opens the app URL with the content's public URL as the `content` query parameter in a new tab. It is
  `aria-disabled` with a hidden reason when the content has no version for the active schema ("It has no version for
  the active schema version, so the app gets nothing to load.") or was never resolved ("Its references were never
  resolved, so the app gets nothing to load. Re-resolve it first."). This is how anyone signed in
  (contributors included) tries a gameplay document in its game (R-62).

**Acceptance criteria**

- AC1. Given an app, when its page opens, then it shows the name, the URL opening in a new tab, the active schema
  version and revision, and the last update.
- AC2. Given an admin and an app with contents, when they confirm "Delete", then the server's refusal is shown and the
  app stays.
- AC3. Given a user (editor, not admin) and an app with no schema, when the page opens, then it says an admin has to
  give it a first version, with no builder links.
- AC4. Given an unknown id, when the page opens, then "App not found" shows.
- AC5. Given an app linked to an engine, when anyone opens its page, then the "Engine" card names the engine; editors
  and contributors get no controls (spec 053).
- AC6. Given an admin and an unlinked app, when they pick a free engine and save, then it is linked without a
  confirmation; when another app took the engine meanwhile, then that app is named with a link and nothing changes.
- AC7. Given an admin and a linked app, when they move or unlink it, then a confirmation asks first and Cancel changes
  nothing.

### S15. New or edit app (`src/features/apps/components/AppFormPage.tsx`)

**Route:** `/apps/new`, `/apps/:id/edit`. **Who:** admin (others get S6). **Serves:** R-22.

h1 "Game library"; card "New app" or "Edit app "<name>"", with "Back to apps" or "Back to the app". Fields "Name",
"URL"; on create also "Schema version" with "The server checks the schema when you create the app; afterwards the
app's builder checks it as you edit." On edit: "The schema is edited in the app's schema builder, as versions."
Buttons "Create app" or "Save" ("Saving…"). Toasts "App "<name>" created with schema <version>", "App "<name>"
saved". A refused schema shows "The server refused the schema: fix the problems shown in the builder."

### S16. Schema builder (`src/features/apps/components/SchemaBuilderPage.tsx`, `src/features/apps/builder/*`)

**Route:** `/apps/:id/schema` (`?from=<revision>` to start from a revision, `?import=1` to open Import at once).
**Who:** admin. **Serves:** R-23.

h1 "Game library"; card "Schema of <app>" with "Import" and "Back to app". A start line says which revision the
builder opened, with "Active"/"Not active" and "Latest" badges, or "This app has no schema version yet: the builder
starts from an empty document, version 1.0.0." Panels: "Fields" (tree), the selected row's editor, "Problems"
("The server found no problem." when clean), a content-form preview, and "Version". The type select names the
reference type "Reference (grapheme, word, sound, syllable, sentence)"; a reference's editor has the checkboxes "Can
point at": Grapheme, Word, Sound, Syllable, Sentence, in that order, the last ticked one disabled.

| State | Visible |
|---|---|
| No schema | Note "This app has no schema yet: build its first version here, or import a JSON Schema." "Its first saved version becomes active." and "Import a JSON Schema" |
| Needs import | "This app needs an import: its stored schema could not become a version." with problems and "Import a JSON Schema" |
| Proposed by an upload | Note "Proposed schema" (Git Issue #119): "A game upload proposed a schema: version <v>, uploaded by <email> on <time, shown as elsewhere in the CMS, e.g. `2026-09-29 14:00`>." and "Open it to review it in the builder, then save it as a version, or dismiss it." with "Open the proposal" and "Dismiss"; once opened, "It is open in the builder: saving a version dismisses it." and only "Dismiss". Failures in the note: "Couldn't dismiss the proposal: <reason>", "The version was saved, but the proposal could not be dismissed: <reason>". After Dismiss takes the note away, focus moves to the builder's heading. When a newer upload replaced the proposal dismissed or saved, nothing is dismissed and the note shows the newer one with the status "A newer game upload proposed a schema since this one was opened, so nothing was dismissed. The newer proposal is shown." |
| Checking | "Checking…" after an edit until the server check answers |
| Checked | "Checked: <n> errors, <m> warnings. Fix the errors before saving." or "Checked: No problems. Ready to save." |
| Check failed | The failure with "Retry" |
| Version panel | Field "Schema version" prefilled with the suggestion; bump text ("First version", "No change since the latest version", "Patch: …", "Minor: additions only; existing content stays valid", "Major: breaking changes; existing content may become invalid"), "Suggested: <v> (latest: <v>)"; lists "Breaking changes" and "Additive changes"; "Save version" ("Saving…"), disabled with "Saving waits for a check without errors." |
| Saved | "Revision <n> (version <v>) saved. It is the active version." or "… It is not active yet." |
| Refused | "The server refused the definition: fix the errors listed below.", "Version <v> is already used by revision <n>. Choose another version.", or "The version must be greater than the latest version, <v>." |

Confirmations: leaving with the "Back to app" link after edits ("Discard your changes?", "Your edits to the schema are not saved.",
"Discard"; the sidebar, navigation drawer and browser Back ask the same way (§7.3), the breadcrumb has no links, and closing or reloading the tab gets the browser's own prompt), import over edits ("Replace your edits?", "Replace"), loading another revision after a conflict ("Load
revision <n>?", "Your edits are discarded.", "Load"), dismissing a proposal ("Dismiss the proposed schema?", "The game upload's
schema is dropped; the upload itself stays.", "Dismiss").

**Import dialog** (`builder/ImportDialog.tsx`): title "Import a JSON Schema", "The schema is converted into the
builder's fields. Nothing is saved until you save a version." Radio "Upload a file" or "Fetch once from the app URL";
file field "JSON Schema file" ("No file chosen yet.", "Chosen: <name>", "The file isn't valid JSON: …", "The schema
must be a JSON object."); button "Import" ("Importing…"). Afterwards: "Imported from <url> (or the file). Review it,
then save a version." Opening a proposal says "Opened the proposal from the game upload. Review it, then save a
version." and keeps its version; saving it sends it as an upload import and then dismisses the proposal.

- AC1. Given an app with versions, when the builder opens, then the latest version's definition shows as a tree and
  the start line names its revision.
- AC2. Given an edit, when the check has not answered, then "Checking…" shows.
- AC3. Given `?import=1`, when the page opens, then the Import dialog is open.
- AC4. Given a reference field, when its editor shows, then "Can point at" offers Grapheme, Word, Sound, Syllable and
  Sentence, and ticking Sentence alone makes the field point at sentences only.
- AC5. Given an app with a schema proposal, when the builder opens, then the "Proposed schema" note names it; when it
  is opened and saved, then the save is an upload import and the note goes (Git Issue #119).

### S17. Schema versions (`src/features/apps/components/SchemaVersionsPage.tsx`, `versions/ActivationHistory.tsx`)

**Route:** `/apps/:id/schema/versions`. **Who:** all roles. **Serves:** R-23.

h1 "Game library"; buttons "Edit schema" (admins) and "Back to app". Note: "The active version is the one in use: the
content form and what the app receives. Saving a new version does not change it; an admin activates a version."
Table "Revision" (link), "Version", "Source", "Saved", "Contents with a version", "Contents without"; or "This app has
no schema version yet." Card "Activation history": "No version has been activated yet." or an ordered list of
activations ("…, the first activation." / "…, replacing revision <n>."). Errors: "Couldn't load the versions:
<message>" with "Try again".

### S18. Schema version (`src/features/apps/components/SchemaVersionPage.tsx`, `versions/ActivationPanel.tsx`)

**Route:** `/apps/:id/schema/versions/:revision`. **Who:** all roles; activation for admins. **Serves:** R-23.

h1 "Game library"; card "<app>: revision <n> (version <v>)" with badges, "Start from this revision" (admins) and "All
versions". Facts: "Source", "Saved", "Contents with a version", "Contents without one", "Compared with". Card
"Activation":

| State | Visible |
|---|---|
| Active | "This is the active version: the content form and what the app receives." |
| Checking readiness | "Loading…" |
| Readiness failed | "Couldn't check the readiness: <message>" |
| Blocked | "Not ready: one content blocks activation." (or "<n> contents block") and a list "Contents that block activation" |
| Ready | "Ready to activate: every content has a version for <v>." |
| Admin | Button "Activate version <v>" ("Activating…"), `aria-disabled` while blocked; confirm "Activate version <v>?" with "Every content of <app> switches to its version for <v>, and the app receives these documents from now on. You can switch back later." |
| Refused | "Activation was refused: these contents still block it." with the list |

Then "Changes and warnings when saved" ("No breaking or additive change.", "No warning.") and two JSON viewers
"Authoring schema (content form)" and "Public schema (what the app receives)" with "Download public schema". Missing
revision: "Version not found" with "All versions".

### S19. Content form (`src/features/apps/components/ContentFormPage.tsx`, `src/features/apps/editor/*`, `src/features/apps/versions/*`)

**Route:** `/apps/:id/contents/new` (editors), `/apps/:id/contents/:contentId` (all roles; read-only for
contributors); `?schemaRevision=<n>&draft=true` shows that revision's pending draft. **Serves:** R-24, R-56, R-57.

h1 "Game library"; card "New content" or "Content "<name>"" with "Back to the app". Contributors see "Contributors
have read-only access to contents." Fields "Name" and "Content language" (placeholder option "Choose a language";
retired languages are not offered but a retired value is kept). A "Schema version shown" select lists the content's
versions ("<v> (revision <n>), active, references outdated") and "Create version for <v> (revision <n>)" entries;
"Not versioned (stored document)" for an unversioned content, with "This content has no version yet: it is the
document the previous release stored." Document editor tabs "Form" (disabled when the schema does not compile) and
"JSON"; "Problems are checked when you save." A JSON file can be loaded into the JSON tab without sending anything.

| State | Visible |
|---|---|
| Loading / error | "Loading…" / "Couldn't load the content: <message>" with "Try again" |
| Not found | "Content not found" (or "The content "<id>" has no version for revision <n>.", or on a draft's address "The content "<id>" has no draft waiting for review for revision <n>.") |
| Local check fails | "The document has <n> problem(s) for schema <v>. Nothing was sent." and a list "Problems", each also on its field |
| Server refuses (422) | The server's problems listed and on their fields |
| Too large (413) | "The document is too large to save: the server accepts at most <size>." |
| No schema | "This app has no schema yet: an admin has to build or import its first version before contents can be saved." |
| Copy for another version | "The copy is valid for <v> and can be saved as is." or "The copy has <n> problems for <v>: fix them, then save." |
| Reference field | One picker labelled by the field's title; groups "Graphemes", "Words", "Sounds", "Syllables", "Sentences" (those the field allows); help "Pick a <kinds> of the content’s language."; "Play <label>" for a chosen item with a recording; a stored item the language lacks: "Unknown <kind> <id>: the content’s language has no such item. Choose another." |
| CMS items not ready | Reference pickers disabled. No language: the note "Choose the content language to pick the CMS’s items." Lists failed: the alert "Couldn't load the CMS's items: <message>." (plus " Fields with suggestions accept any text meanwhile." when the form has such fields) with "Retry". A language with none of the field's kinds: the open picker says "No options" |
| Outdated references | A list "Outdated references" ("<Kind> <id> at <path>: <reason>.", the kind in words, Syllable and Sentence included) and "Re-resolve" ("Re-resolving…"); toast "References re-resolved" |
| Version history | "Show version history" / "Hide version history"; entries marked served, live or superseded, and drafts "draft, waiting for review", "draft, accepted by <email>", "draft, discarded by <email>" or "draft, replaced by a newer draft" (made "written by an AI client", or "generated from another language’s version" for a language version; the accepted version "accepted from a draft"); opening one shows it read-only ("Live and served: the app receives it.", or for a draft "An AI client’s draft (<state>): never served to the app." or "A draft generated from another language’s version (<state>): never served to the app.") with "Close"; a draft has no "Create version from this" |
| Pending drafts (on the live version) | A note "Draft waiting for review" (or "<n> drafts waiting for review"), one line per draft: "Draft for <v> (revision <n>), <author>. The app is not served it until an editor accepts it. Written <time>." with "View draft"; <author> is "written by an AI client with <email>’s token", "generated from another language’s version by <email>", or "written by <email>" when the API sends no source |
| Draft shown | A region "Draft, not live": "Draft, not live: you are looking at a draft. Read only." and the draft's line; the form, name and language are read only, with no "Save" and no "Schema version shown". Editors get "Accept draft" ("Accepting…"; toast "Draft accepted: it is now the live version", then the revision's live version) and "Discard draft" ("Discarding…"; asks "Discard this draft?" with "The draft stays in the version history as discarded. The live version does not change." and destructive "Discard draft"; toast "Draft discarded"); contributors read "An editor accepts or discards drafts."; "Back to the live version" when the content has one. A document an AI client proposed opens on its draft; accepted, it is a content; discarded, the app's page opens. After an accept or a discard the content's title ("Content "<name>"") has the focus; Cancel on the confirmation returns it to "Discard draft". The banner and the draft lines wrap long emails and versions |
| Draft review refused | 422: "The draft can’t be accepted: <message>" with the problems; 409: "This draft is no longer waiting for review: someone reviewed it, or a newer draft replaced it." with "Reload" (a content's live version; a proposed document's draft address again, showing its newer draft); 409 on a proposed document whose name another document of its language now has: "This proposed document can’t be accepted: another document in this language is now named “<name>”. Discard this proposal." with no "Reload"; else the server's message in red |

Buttons: "Create content" or "Save" and, for editors on an existing content, "Delete" ("Saving…", "Deleting…").
Toasts "Content "<name>" created", "Content saved", "Version for <v> saved".

**Another language's version** (Git Issue #55, R-57; `versions/LanguageVersionPanel.tsx`): under the content's card,
for editors on a content shown at a live version (not on a draft, a copy for another version, a proposed document or
a new content), a section "Another language’s version": "Copies this version and fills its letters, sounds, words,
syllables and sentences with the same items of another language’s library. Nothing is stored until you create the
draft, and the app is not served the draft until an editor accepts it." Fields "Target language" (the pickable
languages but the content's own; "Choose a language") and "Name of the new version" (the content's name to start
with, the source language's name in it replaced by the chosen language's, "English – ready for 3.0.0" becoming
"Hindi – ready for 3.0.0"; once typed in, a change of language keeps it); "Check the library" ("Checking…") checks the shown version's revision without storing anything ("Choose a
language." without one). The result, in a polite live region whose heading "Result for <language>" takes the focus:
"<filled> of <n> references found in <language>." (or "The document has no library references: nothing to look up in
<language>."); when something is missing, "Missing in <language>: add these to its library, then check again." and,
per type in the reference kinds' order, a heading "<Graphemes|Words|Sounds|Syllables|Sentences> (<n> items, <m>
places)" over one row per distinct item, "<source text>, in <k> places" ("An item no longer in the library" when the
source item is gone), its places (paths) behind it as a disclosure; at most 50 rows listed and "and <n> more". Every
filled reference is listed, folded, under "Pairings to check (<n> pairings, <m> places)", by type the same way: one
row per distinct pairing, "<source text> → <target text>, in <k> places", with ", chosen" before the count when a
choice filled it. A reference whose key has a collision suffix
(`-2`, `-3`, …) on either side, or whose slug several target items share, is never filled by itself: under "Needs a
choice (<n> items, <m> places)", "Several items in <language> could match these, so none was taken. Choose one for
each: <c> of <n> chosen." over the rows by type, "<source text>, in <k> places", every one listed, each with a select
"<Grapheme|Word|Sound|Syllable|Sentence> for <source text>" ("Choose one", then the items it could be; nothing is
chosen to start with; a select's name or an item that reads like another gets its position, "c /k/ (1 of 2)"), whose choice fills every place (Git Issue #170). When the target document has a draft waiting for review for the revision, "This
replaces the draft waiting for review, <author>." (the author as in a draft's line). When nothing is missing and
every item that needs a choice has one, "Create draft" ("Creating the draft…", the fields disabled meanwhile;
the selects are disabled during a check too), for the language and name that were checked, after which the toast "Language version created as a
draft: "<name>" in <language>" shows and the draft opens (`?schemaRevision=<n>&draft=true`: the target language's
document of that name, or a proposed document) with the focus on its title (as after an accept or a discard); when the editor has left
the page meanwhile, only the toast shows and nothing opens (Git Issue #170); and a
card "Pairings in this draft" ("The language version that made
this draft paired these items: check each one before accepting the draft." and the pairings); the pairings are not
stored, so the draft opened later shows no such card. When the library changed since
the check and the create stored nothing, the new result starts with "The draft was not created: the library changed since
the check." (Git Issue #170). A change of language or name clears the result, and a check still running for the earlier ones is
dropped: its answer never shows, and "Check the library" works at once. The choices stay for a new check of the same
language, those still offered, and go with a change of language.
Refusals: "This content has no live version for revision <n>: nothing to copy.", a 422's message with its problems,
or the API's message.

- AC1. Given a saved content, when it opens, then the name, language, Form tab and JSON tab show its document.
- AC2. Given an invalid document, when "Save" is pressed, then nothing is sent and the problems are listed and shown on
  their fields.
- AC3. Given a new content, when it is created, then the app's page opens.
- AC4. Given the server answers 413, when saving, then the too-large message shows.
- AC5. Given a field allowing syllables and sentences, when its picker opens, then the language's syllables and
  sentences are listed by text under "Syllables" and "Sentences", and choosing one stores `{ type, id }`.

### S20. Content versions (`src/features/inventory/components/InventoryPage.tsx` and siblings)

**Route:** `/inventory`. **Who:** all roles; changes for editors. **Serves:** R-17, R-19, R-20.

h1 "Content versions", no header buttons. The requirements screens are reached from S34 (Git Issue #75 removed the
"Asset requirements" button with S22).

| State | Visible |
|---|---|
| Loading / error | "Loading…" / the error as an alert with "Try again" (named "Try again loading the content versions") |
| Empty | "No content yet." |
| Populated | One outlined disclosure per engine, open by default: title, "<slug> · <count>" ("<n> core", or "<n> lang" with each language counted once, however many versions it has; Git Issue #150), controls, then engine runtimes ("Engine runtime"), one nested disclosure per core ("core · <n> lang", languages counted the same way; "Empty" when it has nothing) with "Core pack" lines and language-pack lines, then the engine's language packs. An engine with nothing says "No content yet." |
| Version line | Label, "v<n>" (a link to S44, named "v<n>, <label> of <game>: where it came from"; Git Issue #58), size, a grey badge "Pinned by <names>" on a version manifests pin (the first three names, then "and <n> more"; tooltip "The manifests that pin this version: <every name>", which a badge that leaves names out also shows on keyboard focus and gives as its description), none on a version no manifest pins (Git Issue #148: Publish ships the language manifests' pins, so no version is marked as going live), version notes with an edit control, or "add notes" |
| Language pack line | A thumbnail button "Preview game" (named "Preview <label> v<n> of <game>") that opens S21 |
| Editor | Per engine: "Screen orientation for <engine>" select and the switch "Can be played offline for <engine>"; per version: "Delete this version", "add notes" / "edit", named "Delete this version, <label> v<n> of <game>", "Add version notes for …" and "Edit version notes for …" |
| Contributor | Badges with the orientation value and "Can be played offline" or "Online only"; no version actions |

- Notes dialog (`NotesDialog.tsx`): title "Version notes", field "Notes" (placeholder "What changed in this version?");
  toasts "Notes saved" or "Notes cleared", errors "Failed: <message>".
- Orientation and offline toasts: "Orientation set to <value>", "<engine> can now be played offline", "<engine> can
  no longer be played offline", "Failed: <message>". One offline save at a time per engine; a failure keeps the old
  value.
- Delete asks "Delete <label> v<n>?" with the item's description and "This deletes the version and its files. It
  cannot be undone." When the live revision uses it, a second confirm "<label> v<n> is live" explains "App users get
  this version until the next Publish. If you delete it anyway, publish again afterwards so they stop using it." with
  "Delete anyway". A version a manifest pins can't be deleted, "Delete anyway" or not: the error toast says
  "<label> v<n> can't be deleted: the manifest <name> pins it. Move its pin on Manifests first." ("the manifests
  <A> and <B> pin it. Move their pins …"; "a manifest pins it" when the answer names none), and the version stays
  (Git Issue #123). Toast "Version deleted" (or the API's message). Focus moves to the nearest list or summary still
  present.
- The badge names manifests as the API gives them, as the "can't be deleted" message does: two manifests with one
  name (names are not unique) read alike, "Pinned by English, Pilot and Pilot" (Git Issue #148).
- `<game>` in a button's name is the engine's title, or for a book's core and language packs the book's title with the
  engine's in brackets ("The Fox (Word Garden)"; the book's slug while it has no title), so no two games' versions
  share a name (Git Issue #150).
- There is no promote, demote or channel on this page (§6.3). Removing superseded versions (R-19) has no web control, by
  decision: it is done through the REST API by an editor signed in with a session, and there is no MCP tool (decided
  2026-12-28, #78).

**Acceptance criteria**

- AC1. Given uploads, when the page opens, then content is grouped by engine, sorted by title, with slug and count.
- AC2. Given versions that manifests pin and one that none pins, when the page shows, then each pinned version names
  its manifests ("Pinned by …") and the other has no badge, whichever is newest (Git Issue #148).
- AC3. Given a user or contributor, when the page shows, then there is no promote or demote and no development or
  production label.
- AC4. Given an editor toggles "Can be played offline" and the save fails, when it answers, then the old value stays
  and a toast says why.

### S44. Content version (`src/features/inventory/components/VersionPage.tsx`)

**Route:** `/inventory/versions/:id`, from a version's number on S20. **Who:** all roles, read only. **Serves:** R-66 (Git
Issue #58).

Header: h1 "Content version" with the link "All content versions". An address of no version says "This version doesn't
exist. It may have been deleted: choose one from the list."; a failed load says "Couldn't load the version: <message>"
with "Try again".

- **The version** (a panel, h2 for example "Language pack — <game> / <language> (v<n>)"): "Came from" ("A ZIP that
  was uploaded, not built from a snapshot"), "Uploaded" (the time), "Uploaded by (user id)", "Role then" and "ZIP
  checksum (SHA-256)". What was not kept reads "Not recorded". No name and no email shows, for any role.
- **Published in revision <n>** (a panel; "Live" as a chip when it is): "The newest Publish that sent this version,
  <time>", and for a rollback "A rollback: it put revision <n> back, and this is that revision's record". Then one part
  per language: "Games", "Library snapshot" (a link to S45; "None: these games used no library item"), "Review states
  then" (a chip per state with its number; "No items"), or "Not recorded" for both. "Show the <n> library items" / "Hide
  …" opens a table: the item's key, its review state then (", changed since" when it had changed after the review), each
  recording's version and state, and the audio fingerprint ("No audio"). It shows 50 items at a time, with "Previous", "Next"
  and "<first> to <last> of <n>" under it when there are more.
- Never sent: h2 "Not published", "No Publish has sent this version yet."

- AC1. Given an uploaded version, then the page shows the uploader's id and role, the time and the checksum.
- AC2. Given a version a Publish sent, then each language leads to its snapshot and shows its review states then.
- AC3. Given a version or a Publish from before this was recorded, then it says "Not recorded".

### S45. Library snapshot (`src/features/library/components/SnapshotPage.tsx`)

**Route:** `/library/snapshots/:id`, from S44. **Who:** all roles, read only. **Serves:** R-14, R-66 (Git Issue #58).

Header: h1 "Library snapshot" with the link "Language library". A panel, h2 the snapshot's id: the language, when it was
taken and, for editors, by whom; the number of items of each type; "The library as it was then. A snapshot never
changes."; and a table of its items (text, type, key, audio fingerprint or "No audio"), or "The library was empty." An
address of no snapshot says "This snapshot doesn't exist. Check the address."; a failed load says "Couldn't load the
snapshot: <message>" with "Try again".

- AC1. Given the link on S44, then the snapshot's items show as they were when it was taken.

### S21. Game preview dialog (`src/features/preview/components/PreviewDialog.tsx`)

**Opened by:** the preview thumbnail on S20. **Who:** all roles. **Serves:** R-20.

A wide modal without a close icon. Title "Loading preview…", then "<title>" (or "Preview unavailable"); no channel.
Toolbar: a status dot and label, "Clear log", "Close". Body: a phone frame (portrait 9:19.5 or landscape 19.5:9 by
engine orientation) holding a sandboxed iframe named "Preview: <title>", and a region named "Console" with the game's
log. Errors show in red as an alert; if the game loads nothing within 25 seconds: "The game loaded no content within 25
seconds. It may be hung (bad engine URL template, missing assets, or a blocked resource). See the console panel for
details." The frame stays in case a slow game still boots.

**Draft preview** (Git Issue #57), opened by "Play draft" on S9 for all roles: the same dialog under a note, "**Draft.** This
plays the library as it is now, changes that are not published included. Recordings and assets that are not yet reviewed
play too. Nothing here reaches the apps, and the preview ends after 30 minutes. Before you publish, also check the game on
a real phone." The review state is not looked at, so the note says so. The check on a phone is done by hand.
When the game has several gameplay documents, the note has a select "Gameplay data"; another choice starts the game again
and keeps focus. A game that cannot be played shows the API's reason, for example "<title> has no gameplay data in the
CMS for <language>, so nothing from the library would show in it".

### S22. Asset requirements (removed)

Retired into S34 by Git Issue #75 (its language-tier check and lists in force); `/inventory/requirements` redirects
to S34 (§6.2).

### S23. Requirement versions (`src/features/requirements/components/RequirementVersionsPage.tsx`)

**Route:** `/inventory/requirements/:engine/versions` (`?book=<slug>` for a book). **Not in the menu**; reached from
S34 (an engine's or a book's "Requirement versions"), S24 and the upload result. **Who:** all roles; activation for
admins. **Serves:** R-26.

h1 "Requirement versions", description "Every saved version of the list for <scope>. Only the active version is
used." Links "Edit list" (admins) and "Back to the activity library" (S34 at the game, or the book with `?book=`). A pending-version note ends "Activate it below to check
against it." (admins) or "An admin can activate it.". Table "Version" (with an "active" badge), "Where from", "Note"
("none"), "Rules", "Saved", "Actions" ("Show rules" / "Hide rules", and an activate control for admins). Activation
asks "Make version <n> the active one?" with "From now on, <scope> is checked against version <n>. You can switch back
at any time."; toast "Version <n> is now active". Card "Change log": "When", "Who", "What" ("Saved version <n>
(<source>): <note>", "Activated version <n> (was <m>)"), or "Nothing yet.".

### S24. Edit requirements (`src/features/requirements/components/RequirementsBuilderPage.tsx`)

**Route:** `/inventory/requirements/:engine/edit` (`?book=`). **Not in the menu.** **Who:** admin (others get S6).
**Serves:** R-26, R-27.

h1 "Edit requirements", description "The list for <scope>. Saving makes a new version; the first version becomes
active, later ones wait until you activate them." (plus, for a book, "A book rule replaces the game's rule with the
same key; other book rules are added."). Links "Versions" and "Back to the activity library" (to S34 at the game or book; both ask "Discard your changes?" when
edited, and so do the sidebar and browser Back (§7.3); the breadcrumb is plain text, not a link). A start line says where the draft came from ("Started from the built-in draft: …", "Started from an empty
list: …", or the revision with "Active"/"Not active"/"Latest" badges).

Each rule is a card "Rule <i>: <label>" with move up, move down and remove buttons and the fields "Key", "Label"
(placeholder "Letters with their sounds"), "Item type", "Only items tagged (words only)", "Only items used by app
(id)", "Minimum count", "Which items must pass" ("At least the minimum count" / "Every matching item (the minimum is a
floor)"), "Audio required" ("Yes, blocking" / "Yes, as a warning"), "Longest text (characters as a reader sees them,
empty for no limit)", "Too long is", "Most stones (words only, empty for no limit)", "Too many stones is". Then "Add
rule"; a field "Note (what changed and why)"; a card "Dry run" ("Checks this unsaved list against one language.
Nothing is stored.", a language select, "Run dry run", result table); and "Save as new version", "Download as
asset-requirements.json", "Import a file" (a button that opens the file picker). With invalid fields: "Fix the fields with an error message first." Toasts:
"Saved version <n>, now active" or "… Activate it on the versions page to use it", "Imported as version <n>", "Same
rules as version <n>: nothing saved", "That file is not JSON".

### S25. Language assets (`src/features/requirements/components/LanguageAssetsPage.tsx`)

**Route:** `/inventory/requirements/language-assets?language=<code>`. **Not in the menu**; reached from a language tier on S34. **Who:**
all roles. **Serves:** R-28, R-27.

h1 "Language assets", description "The library assets a language's published apps use, what each app still lacks,
and the download size. It informs only: it never blocks Publish." Link "Back to the activity library": to S34 at the tier it was opened from (the game and book in the address, the language picked here), or S34 with nothing picked when the address names no game. Picking another language keeps the game and book.
Select "Language to check" (named apart from the top bar's picker). Under it, one line: "To check this language against
one game or book, also one it has no versions of yet, use “Check a language” on the activity library.", the quoted
words a link to S34 at the game and book in the address (or S34 with nothing picked).

| State | Visible |
|---|---|
| Nothing picked | "Pick a language." |
| Language published | "Publish ships this language: its file lists this set." |
| Not published | Info note starting "Publish doesn't ship this language now: it isn't Active, or none of its apps is published." |
| Per app | A card per published app with its check table ("Rule", "Type", "Needed", "Matching", "Passing", "Short", "Status", "Failing items" with "Show/Hide <n> failing items: <rule>"), or "This app's game has no requirements list in use yet, so nothing is checked." |
| Download size | Card "Download size": "<n> assets, about <size> to download" |
| Asset list | Card "Assets (<n>)": table "Key", "Type", "Size", or "No assets." |

### S26. Upload content (`src/features/upload/components/UploadPage.tsx`, `ReserveCards.tsx`, `UploadCards.tsx`)

**Route:** `/upload`. **Who:** all roles; the upload cards for editors and admins only (Git Issue #83), contributors
reserve slugs and see "Signed in, only an editor or an admin uploads a ZIP here. Contributors reserve slugs here, and an upload token still uploads through the API." **Serves:** R-16,
R-18, R-17, R-26.

h1 "Upload content". After loading ("Loading…", or the error with "Try again" named "Try again loading the upload
forms"), five cards in order (contributors get only the first two, then the note above):

| Card | Fields and button |
|---|---|
| "Create engine slug" | "Reserve the permanent game identity before its first upload. It can never be renamed, deleted, or reused." Field "New engine slug"; "Create engine slug" |
| "Create core slug" | "Initialized core-level engine" select, "New core slug"; "Create core slug" |
| "Upload engine game ZIP" | "Reserved engine slug" (options "<slug> — core required" / "— no core"), "Title (required on first upload)" (placeholder "Feed The Monster"), "URL template (required on first upload)", "Has core level?" ("No (engine + lang)" / "Yes (engine + core + lang)"), "Orientation" ("Portrait", "Landscape", "Auto (rotates with device)"), "Version notes (optional)", the ZIP; "Upload engine" |
| "Upload core content ZIP (engines with a core level)" | "Initialized core-level engine", "Reserved core slug", "Core title" (placeholder "The Fox"), notes, the ZIP; "Upload core content" |
| "Upload language pack (ZIP + app icon)" | "Initialized engine", "Language" (pickable languages only; "Languages are managed on the Languages page — add a language there before uploading content for it.", linking "Languages page"), "Reserved core slug (required for core-level engines)", notes, "App icon (PNG)"; "Upload language pack" |

- Before asking, the slug is checked against the API's rule (trimmed: lowercase letters, digits and hyphens, a letter
  or digit first, at most 64 characters); one that breaks it gets the error toast "An engine slug can have only
  lowercase letters, digits and hyphens, must start with a letter or digit, and can be at most 64 characters." ("A
  core slug …"), no question and nothing sent (Git Issue #150).
- Reserve asks "Reserve engine slug "<slug>"?" or "Reserve core slug "<engine>/<slug>"?" with "This identity is
  permanent. It can never be renamed, deleted, or reused." and "Reserve". Toasts "Engine slug reserved", "Core slug
  reserved". A reserved slug is preselected in the matching upload card.
- Uploading shows a spinner and a polite "Uploading…". Success toast: "<Engine|Core content> uploaded (v<n>). Publish
  doesn't ship it until a manifest pins it: move the pin to it, or add the game, on Manifests.", and for a language
  pack "Language pack uploaded (v<n>). Publish doesn't ship it until <language>'s manifest pins it: move the pin to it,
  or add the game, on Manifests." (Git Issue #148: an upload changes no manifest; one sentence names both routes, as
  the answer doesn't say whether the game is in the manifest).
- Client checks (error toasts, nothing sent): "Choose a ZIP", "Pick a reserved engine", "Enter an engine slug", "Pick
  an engine and enter a core slug", "Pick a language (add new ones on the Languages page)", "Choose an app icon (PNG).
  Every new version needs one.", "The app icon must be 2 MB or smaller."
- (Removed, Git Issue #83: the locked engine settings for a contributor; contributors no longer upload.)
- When the ZIP held `asset-requirements.json`, a notice says it was saved as a waiting version, matched an existing
  one, or was not used, with a "Requirement versions" link (wording in `src/features/upload/model/uploadRules.ts`).
- When an engine ZIP held `content-schema.json` (Git Issue #119), a note says it was kept as a proposed schema for
  its app ("Open the proposal", to the app's schema builder, for admins only; the text is the same for every role), matched a revision ("Schema versions"), was not kept
  because no schema app is linked to the engine, or was not used (an alert with the reason). Wording in
  `uploadRules.ts` (`schemaOutcome`).

- AC1. Given no ZIP chosen, when an upload button is pressed, then "Choose a ZIP" shows and nothing is sent.
- AC2. Given a language pack without an icon, or with one over 2 MB, when uploading, then the matching message shows
  and nothing is sent; exactly 2 MB is accepted.
- AC3. Given a contributor and an initialized engine, when they pick it, then its settings are locked.
- AC4. Given the language select, when it lists languages, then retired languages are not offered.
- AC5. Given the page, when it renders, then it mentions neither the old model's manifests nor the development
  channel (spec 044); only the success toast names the manifests that pin a version (Git Issue #148).

### S36. Manifests (`src/features/manifests/components/ManifestsPage.tsx`, `ManifestList.tsx`, `ManifestDialogs.tsx`)

**Route:** `/manifests` and `/manifests/:id` (one page, two panels; Git Issue #116). **Who:** all roles; changes for
editors. **Serves:** R-52, R-55. Git Issues #123 and #116 (F12), #122 (F13, the states).

Header: h1 "Manifests", description "The games each manifest lists, and the version of each part it pins. A
language's manifest is what Publish ships.", and for editors "New manifest". Contributors see "Contributors have
read-only access to manifests."

Two panels: on the left the list, on the right the manifest of `/manifests/:id` (S37) or, at `/manifests`, "Choose a
manifest from the list." (not shown when there are none). The page is the parent route of both addresses, so choosing
another manifest keeps the list; the list is read again after every change. Below the `lg` breakpoint (1200px) one
panel shows at a time: the list at `/manifests`, the manifest at `/manifests/:id` (with "All manifests"). From 360px
up the page never scrolls sideways: the manifest's header actions wrap, and its games table scrolls in its own region
(S37).

| State | Visible |
|---|---|
| Loading | "Loading…" in the list panel |
| Error | "Couldn't load the manifests: <message>" with "Try again" (named "Try again: load the manifests") |
| Empty | "There are no manifests yet. Each language gets its language manifest when it is added on Languages." (a link to S7) |
| Populated | A navigation named "Manifests list": the group headings (h2) "Language manifests" then "Other manifests" (study, pilot and other; an empty group is left out), each in the API's order; each row a link to `/manifests/<id>` with the name, its state chip ("Development" grey, "QA" amber, "Production" green; Git Issue #122; name and chip wrap) and "<language> · <purpose>" ("Language manifest", "Study", "Pilot", "Other"); the selected one is `aria-current="page"`, on `selectedRow` with the primary bar |

- "New manifest" (editors) opens the dialog "New manifest": "Purpose" (Study, Pilot, Other; a language's own manifest
  is made with the language), "Language" (draft and active languages, "<name> (<code>)"), "Name" and "Description
  (optional)", "Create manifest" and "Cancel". An empty name says "Give the manifest a name." and sends nothing. The
  new manifest opens and the list shows it. A refusal stays in the dialog: "Couldn't create the manifest: <reason>". While it
  saves nothing closes the dialog, as with S37's two (Git Issue #62).

**Acceptance criteria**

- AC1. Given anyone signed in, when they choose "Manifests" in the Release group, then every manifest is listed,
  grouped, with its language and purpose, and "Manifests" is current in the menu and the breadcrumb.
- AC2. Given a contributor, then the page says they have read-only access and offers no "New manifest".
- AC3. Given a link to `/manifests/<id>`, when it opens, then that manifest shows beside the list with its row
  current; Back returns to the one before.
- AC4. Given an editor, when they create a study, pilot or other manifest, then it opens and the list shows it.
- AC5. Given manifests in each state, then each row shows its state in words (Git Issue #122).

### S37. Manifest (`src/features/manifests/components/ManifestPage.tsx`, `ManifestGames.tsx`, `PinSelect.tsx`, `AddGame.tsx`, `LanguageAssetsCard.tsx`, `ManifestDialogs.tsx`)

**Route:** `/manifests/:id`, the right panel of S36. **Who:** all roles; changes for editors. **Serves:** R-53 (and
R-52's header), R-55 (states, promote, move back). Git Issues #123 and #116 (F12), #122 (F13). The menu item
"Manifests" stays current.

A region named by its h2, the manifest's name, with the purpose chip and the state chip ("Development", "QA",
"Production", as in S36) beside it, the line "<language> (<code>) · Version <n> · changed <local time> by <who>", and
on the right the editor's "Promote to QA" (in Development) or "Move back to Development" (in QA; neither in
Production, which only Publish reaches), "Edit name and description" and, for a study, pilot or other manifest, "Delete
manifest", then "All manifests" (outlined, to `/manifests`). Below: a refused promote or move back (below); the
description when there is one; a note: for a language manifest, by its state, "This is <language>'s language manifest:
the next Publish ships its games that ship, with the versions pinned here, once the language is Active." (Production), "This is <language>'s
language manifest, in QA: the next Publish ships its games that ship, with the versions pinned here, once the language is Active, and makes it
Production." or "This is <language>'s language manifest, in Development: the next Publish skips <language>. Promote it
to QA so that the next Publish ships it once the language is Active.", each with "Go to Publish" (S27), otherwise "This manifest is not published:
only a language's language manifest is."; for editors on a manifest in QA, "This manifest is in QA, so it can't be
changed: QA keeps exactly what was promoted. Move it back to Development to change it."; and, when games' checks are
short or couldn't run, a notice "<n> game(s) need(s) library assets this language doesn't have, or couldn't be
checked." with "See the language assets" (S25 for the manifest's language). No link to the QA files (where they live is
still to settle with the parent app team).

| State | Visible |
|---|---|
| Loading | The h2 "Manifest", "All manifests" and "Loading…" |
| Error | "Couldn't load the manifest: <message>" with "Try again" (named "Try again: load the manifest") |
| Unknown id | "This manifest doesn't exist." with a link "All manifests"; no "Try again" |
| No games | A card "Games" with "This manifest has no games yet." |
| Games | A card "Games" with a table in position order: "#", "Game" (the row header: title and app key), "Pinned versions" (a list named "Pinned versions of <game>": "Engine:", "Book:" (book games), "Language pack:", each with its pin "v<n>" and a "not ready" chip while its pack is not stored, "Pinned version is gone" when the game's problems say the pinned version no longer exists, or "Nothing pinned"; a blue chip "Newer version available: v<n>"), "Ships" ("Ships" green, "Off" grey, or "Has problems" red with a list named "Problems of <game>": "Its pinned <part> version no longer exists: pin another version", "No engine version: upload the <engine> engine ZIP", "The engine "<engine>" is not set up in the CMS", "Engine settings need fixing: <field> <reason>", "No book version: upload the "<book>" book ZIP", "Language pack v<n> has no icon", "<Part> v<n> is not ready yet: its files are still being prepared", an unknown code "Can't be shipped (<code>)"), "Asset check" ("Complete" green, "Warnings" amber, "Short" red, "No requirements" grey, "Couldn't run" amber, "Not checked" grey, with the server's message under it) |
| Editor, manifest in QA (Git Issue #122) | As for a contributor (pins as text, no actions column, no "Add a game", no "Edit name and description" or "Delete manifest"), with the QA note and "Move back to Development" |
| Editor | Each pin is a select named "<Part> version of <game>": the part's uploaded versions, newest first ("v<n> (newest)"), or first "Nothing pinned" (or "Pinned version is gone", when the game's problems say the pinned version no longer exists). A column "Actions": "Move up" and "Move down" (named "Move <game> up/down"; none up on the first game, none down on the last), "Switch off" or "Switch on" (named "Switch <game> off/on"), "Rename" (named "Rename <game>") and "Remove" (named "Remove <game>"). Below, a card "Add a game": "It is added at the end, pinned to the newest ready version of each part.", the select "Game to add" ("<title> (<key>)") and "Add game"; or "Every game with a language pack in <language> is already in this manifest." |
| Versions not loaded (editor) | The pins as text, and "Couldn't load the versions to pin: <message>" with "Try again" (named "Try again: load the versions to pin") |

The games table is in a region named "Games table", in the tab order, which scrolls sideways when the panel is
narrower than the table; its columns keep a readable width (the title and key, the pin selects, each button on one
line).

A card "Language library assets delivered", under the games, from the language's asset set (`GET
/api/languages/{code}/assets`, read again at each new version of the manifest). A language with no asset set (no
library item, no game checked) gets only "<language> has no asset set yet.". Otherwise: "The library items that
<language>'s games that ship need and its live content uses, counted for the language, not for this manifest
alone."; a list named "Library items by type" with a tile per type it has ("Letters", "Sounds", "Syllables", "Words",
"Sentences", each with its count), or "<language>'s asset set has no library items yet."; a list named "What is
missing", one line per short rule of a switched-on game of this manifest that the answer checks ("<game>: <rule> —
<n> short (<matching> of <needed> <type>)"), or, when a game is checked, "Nothing is missing for the <n> game(s)
checked."; and "Every game of this manifest is checked.", "<n> game(s) of this manifest is/are not checked: it
is/each is switched off, or not among the games <language> ships." or, when none is, "None of this manifest's games
is checked: each is switched off, or not among the games <language> ships." No
download size and no UI audio or UI text counts (the API gives none per manifest). Loading: "Loading…"; failure:
"Couldn't load the language's assets: <message>" with "Try again" (named "Try again: load the language's assets"),
the games staying on screen.

- "Promote to QA" asks "Promote <manifest> to QA?" ("Its games that ship must pass their asset check. In QA it can't
  be changed, and it is ready for QA testing." then "The next Publish ships it to <language>'s apps once the
  language is Active, and makes it Production." for a language manifest, or "It is not published."), "Promote to QA" and "Cancel"; toast "Promoted
  to QA". "Move back to Development" asks "Move <manifest> back to Development?" ("It can be changed again, and it
  is no longer in QA testing.", and for a language manifest "The next Publish skips <language> until it is promoted
  again."), "Move back" and "Cancel"; toast "Moved back to Development". The header and the list follow, and focus
  goes to the other action. A refusal shows in the panel as an alert until the next change: the cross-check
  "Couldn't promote it to QA: these games that ship fail their asset check. Add the library assets they need, or
  switch them off, then try again." with a list named "Games that fail their asset check" ("<game>: short of library
  assets" or "<game>: its asset check couldn't run", the API's message in brackets when it gives one) and "See the
  language assets"; "Couldn't promote it to QA: no game of this manifest ships. Switch on a game that has no problems,
  then try again."; any other "Couldn't promote it to QA: <reason>" / "Couldn't move it back: <reason>". When the
  state changed meanwhile: the error toast "Someone else changed the state of this manifest. It was loaded again, so
  check it and try again." and the page reads it again (and the list).
- Moving a pin asks "Move the pin of <game>?" ("<Part> goes from v<a> to v<b>. The next Publish ships v<b> in
  <language>." or "… This manifest is not published."), "Move pin" and "Cancel". The select keeps the pinned
  version until the answer; toast "Pin moved to v<n>".
- Removing asks "Remove <game> from <manifest>?" ("Its pins are dropped. The game stays on Apps and can be added
  again.", destructive "Remove"); toast "Game removed". Adding asks nothing; toast "Game added".
- Switching asks nothing (switching back undoes it); toast "<game> switched off" / "<game> switched on".
- "Rename" opens the dialog "Title of <game>" ("The title this manifest gives the game. Leave it empty to use the
  default title, "<default>"."), "Title", "Save" and "Cancel"; empty brings back the default; toast "Title saved". A
  refusal keeps the dialog open with what was typed and "Couldn't save the title: <reason>" in it.
- Moving a game up or down sends the whole order; toast "<game> moved up/down"; focus stays on the moved game's
  button, or its other move button when it reached an end (found by the game's key, so two games with one title
  can't swap it).
- "Edit name and description" opens the dialog "Name and description" ("Of <manifest>. Saving raises its version by
  one."), "Name", "Description (optional)", "Save" and "Cancel"; nothing changed sends nothing; an empty name says
  "Give the manifest a name."; toast "Name and description saved". A refusal keeps the dialog open with what was typed
  and "Couldn't save the name and description: <reason>" in it.
- "Delete manifest" asks "Delete <manifest>?" ("Its games list goes with it. Language manifests aren't affected.",
  destructive "Delete"); toast "Manifest deleted"; the list drops it, and the page goes to `/manifests` with focus on
  the manifests list (unless the person chose another manifest while the delete ran: then the address stays). A manifest
  groups list stays (Git Issue #65), with an alert in the panel until the next change: "This manifest wasn't deleted:
  groups get it. Take it away from each one first. If a group is closed, reopen it, take the manifest away and close it
  again." and a list named "Groups
  that get this manifest", each a link to S41. A
  language manifest offers no delete (the API refuses it).
- Every change sends the version shown. When someone else changed the manifest first, the error toast says "Someone
  else changed this manifest. It was loaded again, so check it and try again." and the page reads it again (and the
  list). Any other refusal: "Couldn't <what>: <reason>" ("move the pin", "add the game", "remove the game", "switch
  <game> off/on", "save the title", "move <game> up/down", "save the name and description", "delete the manifest"),
  as an error toast, or in the dialog for the title and the name and description. A change refused because the manifest
was promoted to QA meanwhile: "This manifest is in QA now, so it can't be changed. It was loaded again." and the page
reads it again. A change answered 404 (the manifest
  or the game is gone): "Couldn't <what>: it no longer exists. The manifest was loaded again." and the page reads the
  manifest and the list again, so "This manifest doesn't exist." shows when it is gone. One change at a time; the controls are `aria-disabled` while one runs.
- A limit: the select offers every uploaded version of the part, also one whose files are not stored yet (the list
  can't tell). Choosing it is refused after the confirmation (422 `PACK_NOT_READY`) with "Couldn't move the pin: that
  version's files are not stored yet. Nothing was changed." (the same for adding a game); the pin stays.
- Not on this page: links to the QA files (#122, where they live is still to settle); "not native reviewed" (#40); "Open
  worklist" (#41); "Preview on device" (no such feature); who receives a manifest (#65); a download size for a new
  device, UI audio and UI text counts (the API gives none per manifest).

**Acceptance criteria**

- AC1. Given a manifest, then its header and each game's pins, newer versions, shipping state, problems and asset
  check show.
- AC2. Given an editor, when they choose another version and confirm, then the pin moves and the version rises;
  Cancel changes nothing.
- AC3. Given an editor, when they add or remove a game (removing after a confirm), then the games list follows.
- AC4. Given a stale page, when an editor changes it, then they are told and the manifest is read again.
- AC5. Given a contributor, then no control that changes data is rendered.
- AC6. Given an editor, when they switch a game, rename it or move it, then the games list follows and the version
  rises.
- AC7. Given an editor, when they rename or describe the manifest, or delete a study, pilot or other one after a
  confirm, then the header and the list follow.
- AC8. Given the language's asset set, then the counts by type and what this manifest's games are short of show.
- AC9. Given an editor and a manifest in Development, when they promote it and confirm, then it is in QA, the header
  and the list say so and focus is on "Move back to Development"; moving back works the same way; Cancel sends nothing
  (Git Issue #122).
- AC10. Given a refused promote, then the reason shows in the panel, with the failing games for the cross-check.
- AC11. Given an editor and a manifest in QA, then no change is offered and the page says why; Production stays
  editable.

### S27. Publish (`src/features/publish/components/PublishPage.tsx` and siblings)

**Route:** `/publish`. **Who:** all roles; Publish and roll back for editors. **Serves:** R-32, R-33, R-34.

h1 "Publish", description "What app users get now, and publishing the current content to them." No delivery banner
on this page. A polite region named "Publish result" holds success messages. Three section cards:

**"Live revision"** (`LiveRevision.tsx`). Editors get, in the card header, "Publish" ("Publishing…"), with "Nothing
to publish" beside it when the preview finds nothing; the button is `aria-disabled` then, while any action runs, and
while a publish is running.

| State | Visible |
|---|---|
| Loading / error | "Loading…" / message with "Try again" |
| Never published | "Nothing published yet" |
| Live | "Revision <n>", "Rollback of revision <m>" when it is one, "Published <time> by <who>", counts, and an amber list "Warnings" (each with what it means for app users) |
| Running | Blue strip "A publish by <who> is running (started <time>)." with "Check again" (focus moves to the card title when the run is over) |

**"Preview"** (`RevisionPreview.tsx`, wording in `src/features/publish/model/previewWords.ts`) with "Refresh preview".
A line "Compared with the live revision <n>." (or "Nothing published yet: everything below would be new."), then "A
publish now: <n> languages and <m> apps will be live." or "Nothing to publish: no Active language has an app that can
be published." / "Nothing to publish: the live revision already has the current content."; a list "Changes by
language" ("Added", "Dropped: <reason>" — "no longer Active", "no app can be published", "deleted from the CMS", "its
language manifest is in Development" (Git Issue #122) —, "Changed: <fields>", pack and title changes); an amber list "Problems". A
missing engine or book pack reads "Its engine has no uploaded pack." or "The book "<slug>" has no uploaded pack.",
never "in production".

**"History"** (`RevisionHistory.tsx`): a list "Revisions" with status chips "Published" (green), "Failed" (red),
"Running" (blue) and "Live" (purple), paged; editors see "Roll back to this" on older published revisions.

The live revision has it too once a later publish or rollback was attempted and did not succeed (Git Issue #182), under
the note "Revision <n> was attempted after this one and may have left other files live. Roll back to put this
revision's files back.", which also describes the button. While the live status names that attempt as running, the note is
"Revision <n> is still running." and the button is disabled. An attempt that stopped without an outcome is no longer
named after the API's 10-minute limit: its row keeps the "Running" chip, and the live revision has the button with the
first note. When the live revision is further down the history than is loaded, the "Live
revision" card tells editors: "Revision <n> was attempted after this one and may have left other files live. To roll
back to revision <m>, use "Show more revisions" in the history until it shows."

"Roll back to this" reads the live revision and the newest attempt again before it asks, with "Publish" and every "Roll
back to this" disabled meanwhile and the last outcome's message gone. When either changed, no confirmation opens and the
page shows the current data (the outcomes below); if that reload fails too and the button goes, the focus moves to the
"Live revision" heading. Nothing opens once the editor has left the page. After an action, "Roll back to this" stays
disabled until the history shows it.

| Outcome | Visible |
|---|---|
| Publish confirm | "Publish to app users?" with "<n> languages and <m> apps will be live. It takes a few seconds." and "Publish" |
| Published | "Published revision <n>: <n> languages, <m> apps." plus "Devices may take a few minutes to see the change." when relevant |
| Publish failed | A headline and a next step from `src/features/publish/model/publishOutcome.ts` (for example "A publish by <who> is already running." / "Wait for it to finish."; "The content storage couldn't be reached." / "Try again in a minute."), with missing files and warnings listed |
| Rollback confirm | "Roll back to revision <n>?" with "App users get revision <n> again (<counts>), as a new revision. The CMS content does not change." and "Roll back". For the live revision it starts with "Revision <m> was attempted after revision <n> and may have left other files live." |
| Rolled back | "Rolled back to revision <n> as revision <m>: <counts>." |
| Changed meanwhile | "The live content changed meanwhile: revision <n> is live now. Nothing was rolled back." or "Revision <n> was started meanwhile. Nothing was rolled back.", then "Check the live revision and the history, then choose again." |
| What is live couldn't be read | "What is live now couldn't be read, so nothing was rolled back." and the error's message |
| Rollback failed | Headline and next step from `src/features/publish/model/rollbackOutcome.ts`, with missing apps |
| Live is a rollback | Amber note "App users have revision <n> again. The next Publish publishes the current CMS data, including whatever the rollback undid." |

**Acceptance criteria**

- AC1. Given a live revision, when the page opens, then its number, when and by whom it was published, and its counts
  show.
- AC2. Given a contributor, when the page opens, then there is no Publish button and no "Roll back to this".
- AC3. Given an editor presses "Publish" and cancels the confirmation, then nothing is published.
- AC4. Given a running publish, when the page shows, then it names who started it, Publish is disabled, and "Check
  again" reads the status again.
- AC5. Given the page, when it renders, then no delivery banner and no CMS/PUBLIC labels are shown.
- AC6. Given an editor and a history whose newest revision is a failed attempt after the live revision, when the page
  shows, then the live revision has "Roll back to this" with the reason; when the live revision is the newest, it has
  neither.
- AC7. Given a colleague's publish lands after the page was read, when an editor presses "Roll back to this", then no
  confirmation opens, nothing is rolled back, and the page says that the live content changed and shows it.

### S28. MCP & developer tools (`src/features/tokens/components/TokensPage.tsx`, `TokenRevealDialog.tsx`)

**Route:** `/tokens` (under "Advanced"). **Who:** all roles; "All tokens" for admins. **Serves:** R-04, R-38.

h1 "MCP & developer tools". Cards:

- **"Create MCP token"**: "Personal API tokens authenticate MCP clients against `/api/mcp` (as `Authorization: Bearer
  <token>`). Actions performed with a token are attributed to you. The token value is shown once at
  creation — store it safely." Field "Token name" (placeholder "e.g. wordgarden upload bot"); radio group
  "Permission": "Upload only (uploads + read tools)" and, for editors only, "Edit (also edits content and the language
  library)"; "Create token". Empty name: "Give the token a name" inline, nothing created.
- **"Your tokens"**: table "Name", "Permission" (badge "edit", titled "Uploads plus edits: version notes, content and
  the language library", or "upload only"), "Token" (last four characters),
  "Created", and "Delete" per row; or "No tokens yet — create one above."
- **"All tokens (admin)"** (admins only): one section per owner ("Tokens of <email>"), same table; or "No tokens
  exist."

Reveal dialog (cannot be dismissed by backdrop, no close icon): title "New MCP token — <name>", "Copy it now. For
security, this token is shown only once — after you close this dialog it can never be viewed again (only its last 4
characters are kept).", the value (named "Token value"), status "Token copied to clipboard" or "Copy failed — the
token is selected, press Ctrl+C / ⌘C to copy it", buttons "I've saved it — close" and "Copy token" ("✓ Copied!").
Delete asks "Delete token "<name>" (…<last4>) owned by <email>?" with "Any MCP client using it loses access
immediately."; toast "Token deleted".

- AC1. Given a new token, when it is created, then its value shows once, can be copied, and the list shows only its
  last four characters.
- AC2. Given a contributor, when the form shows, then only "Upload only" is offered.
- AC3. Given a non-admin, when the page shows, then "All tokens (admin)" is absent.

### S29. Users (`src/features/users/components/UsersPage.tsx`)

**Route:** `/users` (under "Advanced"). **Who:** admin (others get S6). **Serves:** R-03.

h1 "Users". Card "Add user": fields "Email", "Note" (placeholder "Reviewer"), "Permission level" ("User — everything
except user management", "Admin — everything", "Contributor — upload only, read-only elsewhere", "Asset reviewer —
text, pictures and recordings of their languages only", "Game reviewer — games of their languages only"); the two reviewer levels show
only where the server lets an admin add reviewers, which is off by default. For a reviewer level, the group "Languages
they review" with a checkbox for each language (Git Issue #61); "Add user"; then
"Only users listed here can sign in. Roles come solely from this list." and "Deactivated users stay listed. Reactivate
brings back the same account and its history." Card "All users" (Git Issue #117): every user, active and deactivated,
by email; table "Email", "Status" (a chip "Active", green, or "Deactivated", grey, followed by the local time of the
deactivation when the API sends it: the word is always there, never colour alone), "Role" (a select showing "Admin", "User", "Contributor", "Asset reviewer", "Game reviewer",
saving the role on change; the reviewer roles, like the levels, only where the server allows them, and always the one the
row has; text on a deactivated row; for a reviewer, below it, "Languages: <codes>" or "No languages:
they see nothing yet", and on an active row "Change languages"; wide enough that the chosen role shows whole and a
short list of languages stays on one or two lines, the table scrolling sideways in its card when it does not fit), "Note", "Added by", and the row's action:
"Deactivate" on an active row, "Reactivate" on a deactivated one. The signed-in admin's own row shows the role as text and "You" in place of "Deactivate":
nobody changes or deactivates their own account here (the mock also refuses a change to one's own role, "You cannot
change your own admin role"). A failed load shows the error with "Try again" (named "Try again loading the users"). Toasts "Enter email", "User added", "Role updated", "Deactivated", and the API's
message when an add fails (an email already on the list). After an add the form empties ("Permission level" back to
"User"). "Add user" is `aria-disabled` while an add is in flight, and a second press sends nothing; a "Deactivate" or
"Reactivate" pressed while a change is in flight neither asks nor sends: from the confirmation until the list has
reloaded the busy row's button reads "Deactivating…" or "Reactivating…" and every row action is `aria-disabled`. Deactivate asks "Deactivate user "<email>"?" with "They will
no longer be able to sign in. Adding the email again brings back the same account." and a destructive "Deactivate";
afterwards the user stays listed as "Deactivated". "Reactivate" (named "Reactivate <email>") always asks (George's
decision, 16 Dec 2026) "Reactivate user "<email>"?" with "They will be able to sign in again as <Role>." and a
non-destructive "Reactivate"; it brings back the same account with the role and note the row shows, then
"Reactivated" shows and the row reads "Active". After either change, once the list has reloaded, focus returns to that
row's action button, now the opposite action, once per change and only if focus is on the page body or still on that
button (an admin who moved on during the reload, for example to "Add user", keeps their place); "Cancel" sends nothing and returns focus to the button that opened the
dialog. A failure shows the error and the row stays as it was; when the answer says the row was stale (409 on
Reactivate: already active; 404 on Deactivate: already deactivated, by another admin) the list also reloads, so the
row shows the current status and its action. A reactivation is a
re-add: "Added by" becomes the admin who reactivated and the deactivation time is cleared. A failed role change
shows the reason, puts the previous value back and loads the list again, since another admin may have changed the user or
the change may have been saved although its answer was lost. The change says which role the row showed, so one made on a
row that is out of date is refused: "The role of <email> was changed by someone else; reload and try again" (Git Issue #61). The page never says "Remove", and never shows user ids.

"Change languages" (Git Issue #61) opens the dialog "Languages of <email>" with the same checkboxes, "Cancel" and "Save
languages" ("Saving…" while it runs); a success shows "Languages updated", a failure shows its reason in the dialog. The save
says which languages the dialog opened with, so one that another admin took away meanwhile is not given back: nothing is
saved, the list loads again, and the dialog stays open with the languages the reviewer has now ticked and "This reviewer
was changed meanwhile. The languages shown are the ones they have now; choose again and save." (Git Issue #181). Ticks
made since the dialog opened are dropped. The change can be the admin's own: an earlier save that went on after "Cancel",
or one whose answer was lost. That also happens when one of the reviewer's languages was deleted meanwhile, which is then
no longer offered; a deleted language they did not have is left out of what is saved. When the row on the page already
shows other languages or another role than the dialog opened with, the change is not even sent. When they are no longer an active reviewer, or the list
cannot be loaded again, the dialog closes and a message says "Languages of <email> not saved: <reason>"; focus goes to the
row's action button, or stays on "Change languages" when the row still has it. A save goes on
after "Cancel", but closes no dialog opened since and leaves its ticks alone; if it fails, the same message says so,
and when the person is no longer an active reviewer, focus left on "Change languages" goes to the row's action button.
Known limit: while a dialog is open, a screen reader does not reach the page behind it, the messages included.
Known limit: when the dialog closes itself, the message is the only explanation; it shows for 2.6 seconds and may not be
announced.
Known limit: a list of users asked for before another change to a row can arrive after it, and shows the older row until
the next load.
This
page is the one place an outside reviewer is let in: nobody is one until an admin adds them, and none is to be added
before the owner says so (decision of 28 Dec 2026). Where the server has reviewers switched off and the page still
offers a level (it was switched off after the page loaded), its answer shows: "Reviewer accounts are not switched on in
this environment"; some or all of a reviewer's languages can still be taken away there. A reactivated reviewer keeps their languages; a role changed to staff clears them.

A change between a staff role and a reviewer role asks first, both ways: "Change <email> from <Role> to <Role>?" with
"They lose every staff page at once and see only their review page, with the languages you then give them. Their access
tokens are deleted." or "They become staff, with everything the <Role> role may see and do. Their list of languages to
review is cleared.", and a destructive "Change role". "Cancel" sends nothing and the select keeps the old role. A change
from one staff role, or one reviewer role, to the other asks nothing.

- AC1. Given users, when the page opens, then each shows its role, note and who added it.
- AC2. Given no email, when "Add user" is pressed, then "Enter email" shows.
- AC3. Given a role change that fails, when it answers, then the previous role is shown again.
- AC4. Given a user, when the admin confirms "Deactivate", then "Deactivated" shows and the user stays listed as
  "Deactivated", with "Reactivate".
- AC5. Given a deactivated user, when the admin adds the same email, then the same account (same id) is listed again
  with the new role and note.
- AC6. Given an active user, when the admin adds their email again, then the error shows and nothing changes.
- AC7. Given the admin's own row, then it shows the role as text and "You", with no role select and no "Deactivate".
- AC8. Given an add in flight, when "Add user" is pressed again, then nothing more is sent; when the add succeeds, the
  form is empty again.
- AC9. Given a deactivated user, when the page opens, then their row says "Deactivated" with the time (none when the
  API sends none), shows the role as text and offers "Reactivate" (Git Issue #117).
- AC10. Given a deactivated user, when the admin presses "Reactivate", then a confirmation names the user and the role
  it restores; when they confirm, then "Reactivated" shows, the row is "Active" with the same account, role and note,
  and focus is on the row's "Deactivate"; until the list has reloaded, no row action sends anything. When they cancel,
  nothing is sent and focus returns to "Reactivate".
- AC11. Given a reviewer level, when the admin ticks languages and adds the user, then those languages are saved; for a
  staff level no languages show and none are sent (Git Issue #61).
- AC12. Given a reviewer's row, when the admin changes their languages, then the row names the new ones.
- AC13. Given a server with reviewers switched off, then no reviewer level or role is offered, and a reviewer's own row
  still shows theirs (Git Issue #61).
- AC14. Given a change between staff and reviewer, when the admin cancels, then nothing changes; when they confirm, then
  the role is saved.
- AC15. Given a user whose role another admin changed since the page loaded, when the admin changes their role or
  languages, then nothing is saved, the reason shows and the row shows the real role (Git Issue #61).
- AC16. Given a reviewer whose languages another admin changed while "Change languages" was open, when the admin saves,
  then nothing is saved, the reason shows and the row shows the real languages (Git Issue #61).

### S39. Review (`src/features/review/components/ReviewPage.tsx`, `ReviewAssets.tsx`, `ReviewGames.tsx`)

**Route:** `/review`. **Who:** asset reviewers and game reviewers only (staff are sent to `/`); it is their only page,
and every other address sends them here. **Serves:** R-59 (Git Issue #61).

It has its own frame (`src/app/layout/ReviewerLayout.tsx`): "Skip to content", then a bar with "Curious Learning", the
name (or email) and role in words ("Asset reviewer", "Game reviewer"), the Appearance select and "Sign out". There is no
sidebar, breadcrumb or S30 picker. The canvas's "Reviewer view" also draws a checklist, verdicts and comments: they come
with review assignments (Git Issue #62), and nothing on the page records an answer.

h1 "Review", with one line saying what is shown, and a "Language" select with the languages the admin gave them (the first
is chosen, and the choice is not remembered).

| State | Visible |
|---|---|
| Loading | "Loading…" |
| Error | "Couldn't load your languages: <message>" (or "the letters", "the games" and so on) with "Try again" |
| No language | "No language is assigned to you yet. Ask your contact at Curious Learning to add one." |
| Asset reviewer | A "Kind of asset" select (Letters, Words, Syllables, Sentences; kept when the language changes) and a table: the text in its own language, a letter's picture or "No picture", and an audio player for each recording or "No recording" (a letter has one for each sound, with the sound's label; players of one letter with the same label are numbered in their names). The text is its row's header. 50 to a page with "Previous", "Next" and "1 to 50 of 214" when there are more; the range is announced politely when it changes, and a page past the end of a list that has become shorter goes back to the last one. Empty: "Swahili has no letters yet." |
| Game reviewer | A table "Games": each published game of the language (the ones that are live, with the title and versions of the last Publish or rollback: an edit staff made since does not show, nor a manifest only in QA; none for a language that is not Active; decision of 28 Dec 2026) and its versions ("Engine v3 · Book v2 · Language v1"). The name is its row's header. Empty: "Swahili has no published game yet." |

- AC1. Given a reviewer, when they sign in or open any address, then S39 shows.
- AC2. Given a reviewer with no language, then the page says so and lists nothing.
- AC3. Given an asset reviewer, then no games show; given a game reviewer, then no assets show.
- AC4. Given more than 50 assets, when "Next" is pressed, then the next 50 show and "Next" keeps focus.

### S41. Groups (`src/features/groups/components/GroupsPage.tsx`, `GroupList.tsx`, `GroupPage.tsx`, `GroupDialogs.tsx`)

**Route:** `/groups` and `/groups/:id` (one page, two panels). **Who:** all roles; changes for editors. **Serves:**
R-64 (Git Issue #65, F15, slice 1).

Header: h1 "Groups", "Which content a pilot or a study gets, language by language. Everyone else gets the normal
content.", and for editors "New group". In every state a note under it: "Groups don't reach phones yet. You can prepare
them here, but nothing on this page changes what any phone gets." Contributors also see "Contributors have read-only
access to groups."

Two panels as on S36: the list, and the group of `/groups/:id` or "Choose a group from the list." (not shown when there
are none). Below `lg` one shows at a time, and the group has "All groups" back. The page never scrolls sideways; the
table of a group scrolls in its own region.

**List:** "Search groups by name or code", then a navigation "Groups list": each group a link with its name, a grey chip
"Closed" when closed, and "<code> · Normal content in every language" or "<code> · Own content in <n> language(s)". Open
ones first, then by name (the API's order). `aria-current` marks the selected one.

| State | Visible |
|---|---|
| Loading | "Loading…" in the panel that loads |
| Error | "Couldn't load the groups: <message>" or "Couldn't load the group: <message>", each with "Try again" (named "Try again: load the groups" / "load the group") |
| Empty | "There are no groups yet." |
| No match | "No group matches "<text>".", in a status region, so it is read out |
| Unknown id, or no id (the API's 400) | "This group doesn't exist. Check the address, or choose a group from the list."; the list stays |

**Group** (a region named by its h2, the group's name, with the chip "Closed" when closed): "Code" and the code with
"Copy code" (toast "Code copied", or "Couldn't copy the code. Select it and copy it yourself."), "Version <n> · changed
<local time> by <who>", the description, then "What this group gets": a table in the region "Languages with their own
content" with "Language", "Manifest" (a link to S37), "Purpose", "State" and, for editors on an open group, "Actions";
under it "Every other language gets the normal content." With none: "This group has no manifests, so it gets the normal
content in every language."

- "New group": "Name", "Description (optional)", "Code", "Create group" and "Cancel". The first two have the hint "Don't
  enter names, phone numbers or device ids of the people in the group."; the code has "Lower-case letters, digits and
  hyphens, such as pilot-north. Phones will hold it, so it can never be changed or used again, even after the group is
  closed." Checked before sending: "Give the group a name.", "A code is 3 to 32 lower-case letters, digits and single
  hyphens, such as pilot-north." (a long code is refused, never cut). A refusal stays in the dialog: "Another group, open or closed, has the code "<code>".
  Choose another one." or "Couldn't create the group: <reason>". The new group opens, with the toast "Group created" and focus on its heading.
- "Give a manifest": the select "Manifest" with every study, pilot and other manifest the group does not list, "<language>
  (<code>): <name> (<purpose>, <state>)"; when the group has one for that language, "It takes the place of "<name>",
  which the group has for <language> now."; "Give manifest". Nothing chosen: "Choose a manifest." None left: "There is no
  study, pilot or other manifest left to give. Make one first." with "Go to Manifests". Toast "Manifest given".
- "Take away" (named "Take away <manifest>") asks "Take <manifest> away?" ("The group gets the normal content in
  <language> again. The manifest itself stays.", destructive "Take away"); toast "Manifest taken away"; focus goes to
  "Give a manifest".
- "Edit name and description": "The code <code> stays as it is.", the two fields with the hint, "Save"; both are saved
  without the spaces around them, as in "New group"; nothing changed sends nothing; toast "Name and description saved".
- "Close group" asks "Close <group>?" ("Its manifests stay listed. It takes no other change until it is reopened, and its
  code stays taken.", "Close group"); toast "Group closed". A closed group offers only "Reopen group", which asks nothing;
  toast "Group reopened". Focus goes to the other of the two.
- A closed group keeps the manifests it lists from being deleted, as an open one does (decided by george, 30 Dec 2026):
  reopen the group, take the manifest away and close it again. S37's refusal says so.
- Every change sends the version on screen. When someone else changed the group, the group and the list are read again
  and "Someone else changed this group. It was loaded again, so check it and try again." shows. Any other refusal is
  "Couldn't <action>: <reason>"; when the group or the manifest was not found (404), they are read again too, and after
  any refusal "Give a manifest" reads the manifests on offer again. Either shows in the dialog when one is open, else in
  an error toast. A dialog stays open with what was typed or chosen; a field nobody typed in follows the group, and the
  next save uses the new version. When the group is now closed, the dialog says "Someone else closed this group, so it takes no changes. Reopen it first." and
  sends nothing. When the group can't be loaded again, the one on screen and an open dialog stay as they are, and the
  message is "Someone else changed this group, but it couldn't be loaded again. Try again in a moment." or, after a 404,
  "Couldn't <action>: <reason> (the group couldn't be loaded again)". When the group loaded again no longer has the button used, focus goes to "Give a manifest", or to
  "Reopen group" when the group is closed.
- While one of the three dialogs saves, "Cancel" is disabled, the Close button is hidden, and Escape and the backdrop do
  nothing.

- AC1. Given anyone signed in, when they open "Groups", then every group shows, open ones first, and the note says that
  groups don't reach phones yet.
- AC2. Given an editor, when they make a group and give it a manifest, then the group lists the language with it.
- AC3. Given a group with a manifest for a language, when another of that language is chosen, then the dialog says which
  one it takes the place of before it is given.
- AC4. Given a closed group, then its code and manifests stay and only "Reopen group" is offered.
- AC5. Given a contributor, then everything shows and only "Copy code" is offered.

### S38. Audit log (`src/features/audit-log/components/AuditLogPage.tsx` and siblings)

**Route:** `/audit-log` (under "Advanced"). **Who:** admin (others get S6). **Serves:** R-54 (Git Issues #171 and
#178).

h1 "Audit log", with "Every change made in the CMS: who made it, when and to which records. Entries are never edited or
removed." The page only reads: it has no action on an entry.

**Filters** (a `FilterBar`), each keeping the others and going back to page 1: "Person" ("Anyone", then every user by
email, a deactivated one followed by "(deactivated)"); "Kind of record" ("Any kind of record", "Languages", "Library and
UI text", "Game library", "Engines and slugs", "Content versions", "Asset requirements", "Manifests", "Groups", "Review assignments", "Publish", "MCP
tokens", "Users"); "From" and "To", two days in the reader's time zone, both included, in the years 2000 to 2100. A day
still being typed changes nothing, and left unfinished the field shows the day in use again. At the end of the row, a
status text "Showing X of N · Page p of q", of the entries on screen: the page before while the next one loads. When the
people can't load, "Couldn't load the people: <message>" with "Try again" shows above the entries, which still work.

**List** (card "Entries"), newest first, 50 a page: "What" (a button: "Publish", "Rollback", "Promote to QA", "Move back
to Development" or "Change", and under it the operation, "Revision N", "Revision N, back to revision M" or the
languages), "Kind of record" ("Not known" when the API can't tell), "Who" (the email they had then), "When" (local time)
and "Outcome" (a chip in words: "Succeeded", green; "Failed", red; "Refused", amber). "Previous" and "Next" stay
focusable at the ends (`aria-disabled`). While another page or a filter's entries load, the rows still on screen open
nothing: they are dimmed, with no hand pointer and no hover colour, and their buttons are `aria-disabled`, still
focusable (Git Issue #181). A kind of entry or record this version does not know shows by the API's name.
The five columns fit beside the panel from 1280px. On narrower screens they keep their width and the table scrolls
sideways in its region, "Audit log entries", which the keyboard reaches; an email and an operation wrap between their
words and the time stays on one line.

**Panel** "Entry detail", beside the list from `lg`, below it on narrow screens: "Select an entry to see what changed."
until one is opened; then what was done as its heading and the facts "Who", "When", "Kind of record", "Outcome",
"Reason" (the message and its code), "Revision", "Put back revision", "Languages" (their codes) and "Manifests" (each
"<language> · version N · <manifest id>"); for a change "How" ("Signed in to the CMS", "With a token, through the API",
"With a token, by an AI client (MCP)"), "Token" (its id), "Operation", "Address", "Records" and "Status". A fact the
entry does not have is left out. A change ends with "The log says which records this change touched. It does not keep the
values from before or after it."

A change that gave a person access, changed it or took it (Git Issue #178) has three more facts, before "How". "Access"
says what it was: "Added, or added back" (the log does not say which), "Removed", "Role changed", "Languages changed" or
"Role and languages changed"; the same languages in another order are not a change. "Access before" and "Access after" say
what the person had and has: "No access", the role by the name the Users page gives it (S29), or the role and a reviewer's
languages, "Asset reviewer: English (en), Swahili (sw)", in the order of their codes; "Asset reviewer, no languages" when
there is none. A language that is gone from the CMS shows by its code, as all do until their names have loaded or when
they can't be; a role this version does not know shows by the API's name. Such an entry ends with "The log keeps the role
and languages shown here, and no other values from before or after this change." The person is named by their user id under
"Records", and by their email, as it is now, in a fact "Person" ("People" when there are several) that every entry whose
records name a person has, a language's delete included (Git Issue #200; an API from before it sends none). An entry about a user without these facts altered neither, or is from before the log kept them. A language's
delete has none either: its "Records" name the reviewers it was taken from.

"Close" beside the heading, or Escape in the list or the panel, closes the entry and
puts focus back on its row's button.

An entry opened with the keyboard moves focus to the panel's heading. On narrow screens an entry a person opens, by
keyboard, mouse or touch, is scrolled into view; one the address opens is not, and moves no focus either: a link, Back
and Forward. "First page", "Clear filters" and "Clear selection" go away once pressed, and move focus to the filters.
Picking the open entry again adds no step to the browser's history. While the page of the entry in the address loads,
the panel says "Loading…".

Known limit: an email in the list may wrap before `@` and `.`, and some screen readers may read it in those pieces. The
panel's "Who" holds it whole.

Filters, page and open entry are in the address (`?person=&record=&from=&to=&page=&entry=`), so a view can be shared; an
entry stays on its page of the log only until newer ones move it. A kind of record the API does not know, a person's id
longer than 200 characters, or a day that does not exist, is read as no filter.

States: loading; "Couldn't load the audit log: <message>" with "Try again" and, when a filter is set, "Clear filters";
"Nothing recorded yet"; "No entries match these filters" with "Clear filters"; "There is no page N" with "First page";
"The first day is after the last day. Change one of them." (nothing is sent); in the panel "This entry is not on this
page of the log." with "Clear selection".

- AC1. Given an admin, when the page opens, then the entries show newest first with who, when, the kind of record and the
  outcome in words.
- AC2. Given more than 50 entries, when "Next" is pressed, then the older ones show and the page is in the address.
- AC3. Given a person, a kind of record or days, when they are chosen, then only matching entries show, from page 1.
- AC4. Given an entry, when it is opened, then the panel shows everything the log holds about it; opened with the
  keyboard, focus moves to the panel's heading; closed, focus goes back to its row.
- AC5. Given a user or a contributor, then the menu has no "Audit log", and the address shows S6 and reads nothing.
- AC6. Given a page or a filter's entries still loading, when a row on screen is picked, then nothing opens and the
  address stays as it is (Git Issue #181).
- AC7. Given a change to a person's role or review languages, or their being added or removed, when its entry is opened,
  then the panel says in words what changed and the access before and after, and that no other value is kept (Git Issue
  #178).

### S30. Current-language picker (`src/features/current-language/components/LanguageSelector.tsx`)

**Where:** the top bar on every page except `/library`, and the headers of the library and the recording worklist (S40). **Serves:** R-13, R-07.

| State | Visible |
|---|---|
| Loading | "Loading languages…" |
| Error | "Couldn't load the languages: <message>" and "Retry" (named "Retry loading the languages") |
| No languages | "No languages yet" |
| Ready | Label "Language" and a compact select "<name> (<code>)" |

It lists pickable languages only (in setup and active, not retired), chosen in this order: the one remembered in this
browser (`localStorage` key `cms.language`) while it is still listed, else English (`en`), else the first. The list is
read once, again after a language is added, edited, moved or deleted in the CMS, on "Retry", and when the person comes
back to the browser tab, so changes made elsewhere appear or drop then; moving between pages does not read it again.

- AC1. Given nothing remembered, when the picker loads, then English is chosen and retired languages are not listed.
- AC2. Given the remembered language was retired, when the picker loads, then it falls back to English without
  overwriting the remembered value.
- AC3. Given the browser refuses storage, when a language is chosen, then the picker still works.

## 6. Screens outside the menu, redirects and the old model

### 6.1 Reachable but not in the menu

| Screen | Route | How to get there |
|---|---|---|
| S9 Language page | `/languages/:code` | Language name link on S7 |
| S8 Language form | `/languages/new`, `/languages/:code/edit` | "Add language", "Edit", "Edit language" |
| S40 Recording worklist | `/library/worklist` (`?type=&neededBy=&page=`) | "Recording worklist" on S10 (the menu item "Library" stays current) |
| S45 Library snapshot | `/library/snapshots/:id` | A language's snapshot on S44 (the menu item "Library" stays current) |
| S44 Content version | `/inventory/versions/:id` | A version's number on S20 (the menu item "Content versions" stays current) |
| S14 to S19 | `/apps/...` | From S13 (the menu item "Game library" stays current) |
| S34 Activity library (detail) | `/activity-library?engine=&book=&language=` | A node of the S34 tree (the menu item "Activity library" stays current) |
| S23 Requirement versions | `/inventory/requirements/:engine/versions` | "Requirement versions" on an S34 engine or book, S24, upload result link |
| S24 Edit requirements | `/inventory/requirements/:engine/edit` | "Edit list" on S23 (admins) |
| S25 Language assets | `/inventory/requirements/language-assets` (`?language=&engine=&book=`) | "<name>'s language assets" on an S34 language tier; an old `/inventory/requirements?language=` link |

### 6.2 Redirects

| Old route | Goes to (history entry replaced) |
|---|---|
| `/graphemes`, `/graphemes/new` | `/library?tab=letters` |
| `/graphemes/:id` | `/library?tab=letters&asset=<id>` |
| `/words`, `/words/new` | `/library?tab=words` |
| `/words/:id` | `/library?tab=words&asset=<id>` |
| `/inventory/requirements` (`?engine=&book=&language=`) | `/activity-library` with the same `engine`, `book` and `language`, so a language lands on its check (S22 is retired, Git Issue #75) |
| `/inventory/requirements?language=` (no `engine`) | `/inventory/requirements/language-assets?language=` (S25 for that language; the old page fell back to the first game in its list, an arbitrary pick) |

### 6.3 Old-model screens (kept in code, not reachable)

Removed by spec 044: the old model's Manifests pages (R-36), the promote and demote controls (R-35) and the delivery
banner (R-37) are deleted. `/manifests` is now S36, the manifests of R-52 and R-53 (Git Issue #123).

## 7. Cross-screen rules

### 7.1 Role-based visibility (R-02)

- Reviewers (asset and game) have S39 and nothing else; staff do not have S39 (Git Issue #61). The rest of this section
  is about staff.
- The menu shows only the items a role may use (§3.2). Hiding is not the only guard: role-guarded routes render S6.
- Guarded routes: editors only for `/languages/new`, `/languages/:code/edit`, `/apps/:id/contents/new`; admin only
  for `/apps/new`, `/apps/:id/edit`, `/apps/:id/schema`, `/inventory/requirements/:engine/edit`, `/users`, `/audit-log`.
- Inside open pages, controls a role may not use are not rendered (not shown disabled), with these exceptions: the
  language "Delete" is shown disabled when blocked. (A contributor's engine settings in S26 are no longer shown: the
  upload cards are for editors and admins, Git Issue #83.)

### 7.2 Read-only for contributors

Contributors can open every page except the guarded ones and see the same data. Pages say so in muted text:
"Contributors have read-only access to languages." (S7), "…to the library." (S10, S40), "…to contents." (S14, S19),
"…to manifests." (S36, once for the page and the S37 panel beside it), "…to review assignments." (S42). On
S20 contributors see read-only engine settings and no version actions; on S27 no Publish or rollback; on S28 only
upload-only tokens. On S26 they reserve slugs and have no upload cards.

### 7.3 Confirmations

- Every destructive or irreversible action asks first through the shared alert dialog
  (`src/shared/ui/confirm-dialog.tsx`): a title (h2), a description when it has one (without one the title is all it
  says, and a screen reader reads it once; Git Issue #150), "Cancel" (focused first, so Enter never
  confirms by accident) and a confirm button (red when destructive). Escape cancels; a click outside does nothing;
  focus returns to the control that asked.
- Moving a manifest's pin (S37) asks through the same dialog, not red; removing a game from a manifest and deleting a
  manifest are red. Switching a game on or off, retitling and moving it ask nothing: each is undone the same way.
- Moving or removing an app's engine link (S14) asks through the same dialog, not red: nothing is deleted, but the
  old engine is left without a gameplay data schema.
- Cancelling a review assignment (S43) is red, as it can't be opened again; its answers not sent ask "Discard your
  changes?" before the page is left, as an edited schema's do.
- If the dialog's code cannot be downloaded, nothing changes and a persistent notice says "Part of the CMS couldn't be
  downloaded, so nothing was changed. A newer version may have been released, or your connection dropped. Reload the
  page to continue." with "Reload page" and "Dismiss".
- An edited schema (S16) or requirements list (S24) asks "Discard your changes?" (with "Cancel" and "Discard")
  before its own links ("Back to app", "Versions", "Back to the activity library"), the sidebar or navigation drawer, or the
  browser's Back and Forward leave it (`src/shared/ui/unsaved-changes.tsx`). Choosing the address already shown does
  not ask. The breadcrumb has no links. Closing or reloading the tab gets the browser's `beforeunload` prompt.
  - "Discard" after Back leaves the page, to the CMS home page when the page was the tab's first (or when the page is
    still showing a moment later), and the tab then closes or reloads without the browser's prompt. This holds after
    a reload of the edited page and after Forward back onto it.
  - A second Back while the question is open is meant to keep the page and the question. This is checked in jsdom
    only and not verified in real browsers: a browser may skip the guard entry the page re-adds during Back (Chrome's
    history-manipulation intervention without a user gesture), and then the second Back leaves the page.
  - A Ctrl, Cmd, Shift or Alt click, or a middle click, on a sidebar link is left to the browser (a new tab or window)
    and does not ask.
  - Leaving after a save (for example to the versions page) leaves no extra entry behind: one Back returns to the
    editor.

### 7.4 Error display (R-41, R-46)

- Messages shown are the API's `error.message` (envelope in the API DEVSPEC); the web adds context ("Couldn't load the
  <thing>: <message>").
- Load failures inside a page use `LoadFailure` (`src/shared/ui/load-failure.tsx`): the message as an alert and a
  "Try again" button whose name says what is retried. While the retry runs the button says "Trying again…", is
  `aria-disabled` and ignores presses; when the content replaces the failure while the button had focus, focus moves
  to the main content (`main#main-content`), or to the page's h1 where there is none, without scrolling the page.
  Inside a dialog or alert dialog the dialog's own focus handling applies.
- Action failures appear as an error toast or as red text next to the action. Form validation shows inline in red.
- A session that ends mid-visit returns the person to S1 with the expired notice, remembering the page.
- Section crashes and failed downloads use S4; failures outside a section use S3; an unreachable server uses S2.

### 7.5 Focus and accessibility (R-46)

- Zero axe violations is the bar for the URLs and dialogs `src/app/a11y.spec.tsx`, `a11y.library.spec.tsx`, `a11y.forms.spec.tsx` and the three per-role files `src/app/a11y.<role>.spec.tsx` check: 31 URLs for each role (S23, S25, S36, S40, S41 with an open and a closed group, S42, S43, and an S34 language with no versions among them), S37 opened from S36
  for each role (the dialogs "New manifest", "Name and description" and "Title of <game>" and the delete confirmation
  are checked in the manifests feature's own specs), the
  editor forms, Users and Audit log for one role, dialogs, the drawer and "Advanced" open. S24 is checked as an editor
  form for an admin.
- Every page has one `h1` (the `PageHeader`). Landmarks: `header`, `nav` "Sections", `nav` "Breadcrumb", `main`,
  region "Account".
- Visible focus ring on every keyboard stop, one ring in `primary.main` everywhere, the menu included (§2.2). A skip
  link comes first.
- Busy buttons use `aria-disabled` rather than `disabled`, so keyboard focus stays on them; a guard ignores repeat
  clicks. The "Can be played offline" switch is the exception: it uses `disabled` while busy.
- Modal dialogs trap focus and return it on close (`src/shared/ui/dialog.tsx`); dialogs with a running request cannot
  be closed.
- No page scrolls sideways at a 1,024 px window: text for screen readers only is 1 px and clipped, and stays inside a
  table that scrolls sideways (Git Issue #150).
- After a change removes the focused control, focus moves to the nearest sensible element (S7 filter, "Add language"
  when no language is left, or Edit link, S9
  the moved or new control, S10 the table heading after a delete, S40 the heading "To record" after an upload, S20 the nearest list or summary, S29 the row's
  action button after a deactivation or a reactivation, as the row stays, once and only if focus has not moved elsewhere). Picking a node in S34 moves focus to its detail heading.
- Status is never by colour alone: chips carry text; the current menu item also has a bar and bold text.
- Live regions: toasts and most results are polite; errors and session notices are alerts.
- Content text in a language's own script is rendered with its `lang` (`src/shared/ui/content-text.tsx`). Times use
  `LocalTime` (`src/shared/ui/local-time.tsx`, browser time zone); sizes use `fmtBytes` (`src/shared/lib/format.ts`).

### 7.6 Current language

The picker (S30) sets the language the library works in. Changing it takes the library back to page 1 with nothing
selected and stops any playing audio, and clears the recording worklist's filters (S40). Other pages carry their own language selects (content language on S19, filter on
S14, "Language to check" on S25 and on S34, the dry-run select on S24, the language-pack select on S26); these
do not change the current language.

## 8. Where the wording lives

There is no message catalogue or translation layer; the UI is in English. Most strings are inline in the components
named in each section. Strings that several places share, or that map codes to sentences, are in:

| File | Holds |
|---|---|
| `src/features/auth/model/permissions.ts` | Menu group and item labels (also the breadcrumbs and most `h1`s) |
| `src/features/auth/model/outage.ts` | S2 headings and sentences |
| `src/app/pages/RouteErrorPage.tsx`, `routeError.ts` | S3 and S4 headings and messages |
| `src/features/languages/model/problemText.ts` | S9 app problems |
| `src/features/languages/model/languageRules.ts` | S7 and S8 validation, seed and delete-block text |
| `src/features/library/model/assetTypes.ts` | S10 tab labels and nouns |
| `src/features/worklist/model/worklistParams.ts` | S40 kinds of item; the rest inline in its components |
| `src/shared/lib/reviewLabels.ts` | S10 and S42 review statuses |
| `src/features/review-assignments/model/assignmentWords.ts`, `answers.ts` | S42 and S43 states, checklists, kinds, progress, questions, answers and what one lacks; the rest inline in its components |
| `src/features/ui-text/model/uiText.ts` | S31 state labels ("Missing", "Draft", "Out of date", "Approved") |
| `src/features/activity-library/model/activityLibrary.ts` | S34 kinds, version counts, list wording, app problems, check statuses and failed checks |
| `src/features/apps/model/contentFlags.ts` | S14 content flags and launch reasons |
| `src/features/apps/model/drafts.ts` | S19 draft lines, version sources and version states (drafts included) |
| `src/features/apps/model/languageVersion.ts` | S19 "Another language’s version": the result line, the missing groups and item lines |
| `src/features/upload/model/uploadRules.ts` | S26 requirements notices |
| `src/features/publish/model/previewWords.ts` | S27 preview wording |
| `src/features/manifests/model/manifestWords.ts` | S36 and S37 parts, game problems, shipping and check chips, the cross-check notice; `manifestList.ts` S36's groups; `deliveredAssets.ts` S37's asset card |
| `src/features/inventory/components/useDeleteVersion.ts` | S20's delete confirmations and the pinned-version message |
| `src/shared/lib/manifestLabels.ts` | S36, S37 and S41 purposes, states and "the CMS" |
| `src/features/groups/components/*.tsx`, `model/groupWords.ts`, `model/groupCode.ts` | S41 |
| `src/features/audit-log/model/entryText.ts` | S38 actions, kinds of record, outcomes and how a change was made |
| `src/features/review/components/*.tsx` | S39, inline |
| `src/features/home/model/homeWords.ts` | S35 counts, attention items, app problems, Publish card lines, readiness cells and status words |
| `src/features/publish/model/publishOutcome.ts`, `rollbackOutcome.ts` | S27 outcomes |
| API `/api/languages/_states` | Language status and transition labels and confirm texts (not in the web repo) |

## 9. Visibility matrix

"Yes" = visible and usable; "View" = visible, read-only; "No" = absent; "S6" = the route shows Not authorized. A
signed-out visitor is always sent to S1 (or sees S2), so every in-shell cell is "No" for them. A reviewer (asset
or game) is not a column: they see S39 and, when the check fails, S2; every other screen and every action of 9.2 is "No"
(Git Issue #61).

### 9.1 Screens

| Screen | Admin | User | Contributor | Signed out |
|---|---|---|---|---|
| S1 Sign in | No (redirected) | No (redirected) | No (redirected) | Yes |
| S2 Server unavailable | When the check fails | When the check fails | When the check fails | When the check fails |
| S35 Home | View | View | View | No |
| S7 Languages | Yes | Yes | View | No |
| S8 Language form | Yes | Yes | S6 | No |
| S9 Language page | Yes | Yes | View | No |
| S10 Library (+ S11, S12) | Yes | Yes | View (no dialogs) | No |
| S40 Recording worklist | Yes | Yes | View (no upload) | No |
| S42 Review assignments (where the review flow is on) | Yes | Yes | View (no names) | No |
| S43 Review assignment (where the review flow is on) | Yes (answers when assigned) | Yes (answers when assigned) | View (no names) | No |
| S31 UI text (+ S32, S33) | Yes | Yes | View (no dialogs; download Yes) | No |
| S34 Activity library | View | View | View | No |
| S13 Game library | Yes | View (no "New app") | View | No |
| S14 App detail | Yes | View, contents Yes | View | No |
| S15 App form | Yes | S6 | S6 | No |
| S16 Schema builder | Yes | S6 | S6 | No |
| S17 Schema versions | Yes | View | View | No |
| S18 Schema version | Yes | View | View | No |
| S19 Content form (new) | Yes | Yes | S6 | No |
| S19 Content form (existing) | Yes | Yes | View | No |
| S20 Content versions (+ S21) | Yes | Yes | View (preview Yes) | No |
| S44 Content version | View | View | View | No |
| S45 Library snapshot | View | View | View (not who took it) | No |
| S22 Asset requirements | Removed (redirects to S34) | | | |
| S23 Requirement versions | Yes | View | View | No |
| S24 Edit requirements | Yes | S6 | S6 | No |
| S25 Language assets | View | View | View | No |
| S26 Upload content | Yes | Yes | Yes (engine settings locked once set) | No |
| S36 Manifests | Yes | Yes | View | No |
| S37 Manifest | Yes | Yes | View | No |
| S41 Groups | Yes | Yes | View | No |
| S27 Publish | Yes | Yes | View | No |
| S28 MCP & developer tools | Yes (+ All tokens) | Yes | Yes (upload-only) | No |
| S29 Users | Yes | S6 | S6 | No |
| S38 Audit log | View | S6 | S6 | No |
| S39 Review | No (redirected to S35) | No (redirected to S35) | No (redirected to S35) | No |

### 9.2 Main actions

| Action | Screen | Admin | User | Contributor |
|---|---|---|---|---|
| Add, edit language | S7, S8, S9 | Yes | Yes | No |
| Change language status, seed, delete | S7 | Yes | Yes | No |
| Show, hide, reorder, retitle, reset, remove, re-add an app | S9 | Yes | Yes | No |
| Play a game with the library as it is now | S9 | Yes | Yes | Yes |
| Add, edit, delete a library item; audio; image; sounds | S10 to S12 | Yes | Yes | No |
| Upload a missing recording from the worklist | S40 | Yes | Yes | No |
| Assign a review; change or cancel an assignment | S42, S43 | Yes | Yes | No |
| Answer a review | S43 | The person it is assigned to | The person it is assigned to | No |
| Take snapshot | S10 | Yes | Yes | No |
| Import the English UI text file, add an English string | S31, S32 | Yes | Yes | No |
| Translate, edit or delete UI text; its recordings | S31, S33 | Yes | Yes | No |
| Approve a UI text translation | S33 | Yes | Yes | No |
| See the UI text audit, download a language's file | S31 | Yes | Yes | Yes |
| New app, edit app, delete app, edit schema | S13 to S16 | Yes | No | No |
| Link, move or unlink an app's engine | S14 | Yes | No | No |
| Activate a schema version | S18 | Yes | No | No |
| New, edit, delete content; re-resolve | S14, S19 | Yes | Yes | No |
| Launch content | S14 | Yes | Yes | Yes |
| Set orientation, offline play | S20 | Yes | Yes | No |
| Edit version notes, delete a version | S20 | Yes | Yes | No |
| Preview a language pack | S20, S21 | Yes | Yes | Yes |
| Edit or activate a requirements list | S23, S24 | Yes | No | No |
| Check a language against requirements | S34, S25 | Yes | Yes | Yes |
| Reserve slugs, upload ZIPs | S26 | Yes | Yes | Yes |
| Change an initialized engine's settings on upload | S26 | Yes | Yes | No |
| Move a pin, add or remove a game in a manifest | S37 | Yes | Yes | No |
| Switch a game on or off, retitle or reorder it in a manifest | S37 | Yes | Yes | No |
| Create a study, pilot or other manifest | S36 | Yes | Yes | No |
| Rename or describe a manifest; delete a study, pilot or other one | S37 | Yes | Yes | No |
| Create, rename, describe, close or reopen a group; give it a manifest or take it away | S41 | Yes | Yes | No |
| Publish, roll back | S27 | Yes | Yes | No |
| Refresh preview, check again | S27 | Yes | Yes | Yes |
| Create upload-only token | S28 | Yes | Yes | Yes |
| Create edit token | S28 | Yes | Yes | No |
| See and delete everyone's tokens | S28 | Yes | No | No |
| Add, change role, remove a user; choose a reviewer's languages | S29 | Yes | No | No |

## 10. Change log

- 2026-12-07 — george dzavashvili — First draft, describing the code on `main` at `4614e2f`.
- 2026-12-10 — Bernhard Cena — UI text (Git Issue #43): screens S31 to S33, the menu item, the top bar's picker, the
  wording and visibility rows.
- 2026-12-11 — George Dzavashvili — Users (Git Issue #47): S29 says "Deactivate" instead of "Remove", notes that
  re-adding a deactivated email brings back the same account, and gains AC4 to AC6.
- 2026-12-11 — George Dzavashvili — The old publishing model leaves the screens (spec 044, Git Issue #44): no delivery banner, no Manifests or promote/demote screens, a preview title without the channel, and new wording for the language delete rule, the publish problems and the token hints.
- 2026-12-11 — George Dzavashvili — Activity library (Git Issue #46): screen S34, the menu item, the breadcrumb, the
  reachable-screens, wording and visibility rows.
- 2026-12-11 — George Dzavashvili — Merge of the activity library (Git Issue #46) with specs 044 and 047: both sides kept; no screen changed by the merge.
- 2026-12-11 — George Dzavashvili — Engine link (Git Issue #53, web part): S13's "Engine" column and S14's "Engine"
  card, its confirmations, acceptance criteria AC5 to AC7 and the visibility row.
- 2026-12-11 — George Dzavashvili — Merge of the engine link (Git Issue #53) with specs 044, 046 and 047: both sides kept; no screen changed by the merge.
- 2026-12-11 — George Dzavashvili — Screen fixes (Git Issue #77): start-up failure page, retry on Content versions, Upload and Users, unsaved-edit guard on the sidebar and Back, the language form as its own page, and corrected wording.
- 2026-12-11 — George Dzavashvili — Merge of the screen fixes (Git Issue #77) with specs 044, 046, 047 and 053: S29 keeps "Deactivate" and gains the role names and "Try again".
- 2026-12-14 — George Dzavashvili — Review fixes of the work merged on 11 December (Git Issues #46, #47, #53, #77): S3's start-up failure takes focus and names the tab (rendered by `boot()`), S14's "already linked" message survives a failed reload, S16 and §7.3 say the schema builder's sidebar and Back ask and how the guard treats a second Back, Discard on the first entry, modified clicks and leaving after a save, §7.4's "Trying again…" and focus after a retry, S29's own row, focus after a deactivation, form reset and in-flight guards, S34's focus after a pick (kept on the picked link while loading and on failure) and 400 as not found; following the review of PR #31, §7.3 also says Discard leaves after a reload or Forward onto the page and that the second-Back hold is not verified in real browsers, §7.4 focuses without scrolling and leaves alert dialogs alone, S24's "Import a file" is a button, and S29 shows "Deactivating…".
- 2026-12-14 — George Dzavashvili — Asset requirements page retired (Git Issue #75): S22 keeps its heading with a note and its address redirects to S34 (§6.2); S20 loses its "Asset requirements" button; S34's language tier links to S25 and its notes say what it took over; S23 to S25 are reached from S34 and link "Back to the activity library"; §3.3, §6.1, §7.3, §7.5 (22 URLs, the requirements screens checked), §7.6 and the role tables follow.
- 2026-12-15 — George Dzavashvili — Review of PR #34 (Git Issue #75): S34 checks any pickable language ("Check a language" on an engine or a book; a language with no versions, or a tier with no app, shows the library check) and no longer records a narrowing; S25's link carries and returns to the tier; §6.1 and §6.2 (a language-only old link opens S25); S24 says the sidebar and Back ask and the breadcrumb is not a link; §7.5 counts 23 URLs; §7.6 lists S34's select.
- 2026-12-15 — George Dzavashvili — Second review of PR #34 (Git Issue #75): S34's "Check <language>" is a pick (focus moves to the node's h2 and the history entry is replaced), a language with no versions has an h2, the picker's failed language list has "Try again", and the S34 note credits the owner with keeping a check path and the implementation with the pickable-languages limit; S25 points to "Check a language"; §6.2 gives the true reason a language-only old link opens S25.
- 2026-12-15 — George Dzavashvili — S34's note (Git Issue #75): S23 to S25 stay as standing screens reached from S34 (decided by George Dzavashvili on 2026-12-15), in place of #75's open question.
- 2026-12-16 — George Dzavashvili — The Curious Learning design system (Git Issue #112): §2 takes the design's colours, a dark scheme derived from them, the self-hosted Jost, Fira Sans and JetBrains Mono, the new type scale and 16px cards, and drops the sidebar palette; §3 the light menu, the text brand block, the account card and the top bar's "Appearance" select; §7.5 one focus ring everywhere.
- 2026-12-16 — George Dzavashvili — The design system's review (Git Issue #112): §2.2 says the monospace face is upright only with its coding ligatures off; §3.3 says a stored scheme applies from the first paint on the start-up failure page too.
- 2026-12-16 — George Dzavashvili — Home (Git Issue #111): new screen S35 (states, parts and wording); §3.2 Home first in the menu with no group label, §3.3 the single crumb "Home", S1's landing, §6.2 `/` no longer redirects, §8 `homeWords.ts`, §9.1 S35 read only for every role.
- 2026-12-16 — George Dzavashvili — S35's review (Git Issue #111, PR #38): no waiting-publish item while a publish runs, the app id in repeated link names, each count announced with its link, the Language cell as the row header; S7 no longer says `/` redirects to it.
- 2026-12-16 — George Dzavashvili — Users (Git Issue #117): S29's list is "All users", with a Status column ("Active" or "Deactivated" with the time), a deactivated user stays listed with "Reactivate", the "Add user" note says so, and AC4 changes and AC9 and AC10 are new; Reactivate asks for confirmation, focus returns to the row's action once, only if the admin has not moved on, a stale row (409, 404) reloads the list, and a reactivation sets "Added by" to the reactivating admin.
- 2026-12-17 — George Dzavashvili — Syllable and sentence references (Git Issue #114, F9): S16's "Can point at" and type label name the five kinds (AC4), S19's reference picker offers "Syllables" and "Sentences" and names them in outdated references (AC5).
- 2026-12-18 — George Dzavashvili — Review of syllable and sentence references (Git Issue #114): S19 gains the "CMS items not ready" state (disabled pickers, the note and alert naming the CMS's items, the free-text clause only for fields with suggestions, "No options" for a language without the field's kinds).
- 2026-12-18 — George Dzavashvili — Manifests (Git Issue #123): new screens S36 (the list) and S37 (a manifest, with moving a pin, adding and removing a game), Manifests in the Release group (§3.2), S20's pinned-version message, §6.2 without the `/manifests` redirect, §6.3, §7.2, §7.3, §7.5 (25 URLs, S36 and S37; it said 23 where `develop` checks 24), §8 and §9.
- 2026-12-19 — George Dzavashvili — Faster web CI (Git Issue #132): section 7.5 names the per-role accessibility spec files beside `a11y.spec.tsx`.
- 2026-12-19 — George Dzavashvili — Manifests in two panels (Git Issue #116): S36 becomes the grouped list beside the selected manifest with "New manifest", S37 gains rename, describe and delete, switching a game on or off, retitling and reordering, and the "Language library assets delivered" card, with §7.2, §7.3, §7.5, §8 and §9 to match.
- 2026-12-19 — George Dzavashvili — Manifests after review (Git Issue #116): the edit and title dialogs stay open with the reason on a refusal, a change answered 404 shows that the manifest no longer exists, a delete moves focus to the list and leaves another chosen manifest alone, and the assets card counts only switched-on games, is read again after each change and says the set includes what live content uses.
- 2026-12-19 — George Dzavashvili — Manifests found in the browser (Git Issue #116): S36 shows one panel below `lg` and never scrolls sideways from 360px, S37's games table scrolls in its own region "Games table", and the assets card says how many games are checked, that every one is when so, and only that a language has no asset set when it has none.
- 2026-12-21 — George Dzavashvili — Manifest states (Git Issue #122, F13): the state chips in S36 and S37, Promote to QA and Move back to Development with their confirmations, refusals and focus, a manifest in QA locked with its note, the language manifest's note per state, and S27's drop reason for a language manifest in Development.
- 2026-12-21 — George Dzavashvili — The Apps tab is a view of the language manifest (Git Issue #124): it names the manifest, its version and state with a link to the Manifests page, is read-only while the manifest is in QA (new AC6), Reset shows only for an app that is off or has an edited title and keeps its place, and a removed or re-added app shows its default title.
- 2026-12-22 — Bernhard Cena — S20, S26 and S34 say what the next Publish ships since the API's Git Issue 121: Content versions marks each version with the manifests that pin it ("Pinned by …", every name in a tooltip also shown on keyboard focus) instead of the newest as going live, the upload's message says a new version ships only once a manifest pins it, and the Activity library's versions table marks no version "Next Publish" (Git Issue #148).
- 2026-12-22 — Bernhard Cena — S20 says the badge names manifests as the API gives them, as the "can't be deleted" message does, so two manifests with one name read alike (Git Issue #148).
- 2026-12-22 — Bernhard Cena — 3.2, S7, S9, S20, S26, S31, S33, 7.3 and 7.5 follow the small fixes of the test of `develop`: the sidebar's icons for UI text and Activity library, focus on the status filter after a language is deleted ("Add language" after the last), "Goes live" only on apps that are on, "N lang" counting languages, version and preview buttons that name their game, the slug's format checked before the reservation's question, Languages called a page, UI text's empty text by role, the Add string dialog becoming the edit dialog once saved (with focus on its text field when the save took it away), a confirmation without a description read once, and no page scrolling sideways (Git Issue #150).
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game (Git Issue #119): S16 adds the "Proposed schema" note (open, save then dismiss, dismiss with its confirmation, failures) and AC5, and the upload page says what became of an engine ZIP's content-schema.json.
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): S16's proposal note keeps and shows a newer upload's proposal when the one dismissed or saved was replaced, and says so.
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): the upload page's schema note links to the builder for admins only, with the same text for every role.
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): S14 shows every role a read-only note that a proposed schema waits for an admin, with the builder link for admins.
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): S16 moves focus to the builder's heading after Dismiss takes the proposal note away.
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): S14's and S16's proposal notes print the upload time in the CMS's usual form (`2026-09-29 14:00`).
- 2026-12-22 — George Dzavashvili — S14 marks a content with an AI client's pending draft and lists the documents an AI client proposed, and S19 shows pending drafts as a note and a shown draft as a read-only "Draft, not live" region that editors accept or discard (focus on the title afterwards, the app's page after a proposed document's discard), with drafts named in the version history and no "Create version from this" on a draft (Git Issue 120).
- 2026-12-22 — George Dzavashvili — S19's refused draft review says plainly when a proposed document can't be accepted because another document of its language now has its name (discard it, no "Reload"), and "Reload" after a 409 shows a proposed document's newer draft rather than the app's page (Git Issue 120, second review).
- 2026-12-22 — George Dzavashvili — Tokens can't change app-facing content without a person, the web half of Git Issue #83 (`specs/083-tokens-and-publish-rest`): S10's asset panel adds the "Waiting for review" section, where every role sees an AI client's pending picture or recording in words with its file and editors accept or discard it; S26 shows the upload cards to editors and admins only, contributors keeping the slug cards with a note, and drops the locked engine settings; after an Accept or a Discard the panel's heading takes the focus; S26's note to a contributor says that an upload token still uploads through the API; S10's list marks an item with a draft waiting ("Draft waiting") and its filter bar has a "Drafts" select; each Accept and Discard is named for the draft and the item ("Accept the recording of map").
- 2026-12-23 — George Dzavashvili — S19 gains the section "Another language’s version" for editors on a live version (target language and name, "Check the library" with the found count and the missing items grouped by type, "Create draft" when nothing is missing, which opens the draft), and S14 and S19 name drafts without assuming an AI client where the source is unknown ("Proposed, waiting for review", "written by <email>") and a generated draft "generated from the library" (Git Issue #55).
- 2026-12-23 — George Dzavashvili — The review of Git Issue #55: S19's "Another language’s version" lists every pairing under "Pairings to check", the references that need a choice (with their candidates, and no "Create draft"), the draft waiting for review that creating replaces, and the pairings on the created draft; a draft's author is named truthfully (with an AI client's token, generated from another language's version, or by email), and S14 marks a proposed document by how its draft was written.
- 2026-12-23 — George Dzavashvili — The browser check of Git Issue #55: S19's lists show one row per distinct item or pairing with its places folded (counts of items and places per type, the cap on rows), the created draft opens with the focus on its title, and the new version's name starts with the target language's name in place of the source's.
- 2026-12-23 — George Dzavashvili — The merge with #83's web half: #83 had cited R-57, which the API's PRD (on its develop) gives to Git Issue #55, so the web's references to the media drafts of Git Issue #83 cite R-58.
- 2026-12-28 — George Dzavashvili — Git Issue #173: S14's "Launch" serves R-62, and S10 and S20 record the decisions of 28 December for #78 that reading library snapshots and removing superseded versions have no screen.
- 2026-12-28 — George Dzavashvili — Cleanup after the 23 Dec release (Git Issue #172): section 7.5 names the two accessibility spec files split out of `a11y.spec.tsx`.
- 2026-12-28 — George Dzavashvili — S19’s "Another language’s version" gives each item that needs a choice a select with the items it could be, offers "Create draft" once each has one, and drops the answer of a check whose language or name was changed (Git Issue #170, R-57).
- 2026-12-28 — George Dzavashvili — S19: a language version’s draft that is created after the editor left the page is announced and not opened (the review of Git Issue #170).
- 2026-12-28 — George Dzavashvili — S19: selects and items that read alike under "Needs a choice" get their position (the review of Git Issue #170).
- 2026-12-28 — George Dzavashvili — S19: a create that stored nothing says the draft was not created because the library changed (the review of Git Issue #170).
- 2026-12-28 — George Dzavashvili — S19: the selects under "Needs a choice" are disabled during a check too (the review of Git Issue #170).
- 2026-12-28 — George Dzavashvili — Audit log page (Git Issue #171): new S38 with its filters, list, panel (closed with "Close" or Escape, scrolled into view on narrow screens), focus (none for an entry Back or Forward opens) and states, the known limit of an email read in pieces, its item under "Advanced" for admins, the guarded route, its wording file and its row in the visibility matrix.
- 2026-12-28 — George Dzavashvili — Reviewer roles (Git Issue #61, `specs/061-reviewer-roles`): new screen S39 (Review) with its own frame, S29's reviewer levels and languages, S1's two more mock buttons, and sections 3, 7.1 and 9 say where reviewers stand.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the reviews (Git Issue #61): S29 offers the reviewer levels only where the server allows them and asks before a change between staff and reviewer; S39 shows published games only, numbers repeated players, announces the range and goes back from a page past the end.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the second security review (Git Issue #61): S29 refuses a change made on a row that is out of date and loads the list again after a failed role change; S39 shows what is live.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the browser check (Git Issue #61): S29's Role column has a least width, so the chosen role and a reviewer's languages can be read on narrow screens.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the third review (Git Issue #61): S29's "Change languages" does not give back a language another admin took away meanwhile, and shows the real list.
- 2026-12-29 — George Dzavashvili — Audio as a managed asset, the web half of Git Issue #39 (`specs/039-audio-managed-asset`): S10 adds the "Recordings" section and the note beside "Upload audio" and "Replace audio", shows a draft's note, and its delete confirmations say recordings are kept; S12's sounds take a note and its sound and recording removals say the same; the Languages page shows why a language with recordings is not deleted.
- 2026-12-29 — George Dzavashvili — Four fixes from the 29 Dec release review (Git Issue #181): S38's rows open nothing while another page or a filter's entries load (AC6), S29's languages dialog goes on from the reviewer as they are now after a conflict and a cancelled save touches no other dialog and says when it failed, and S7's delete question and tooltip no longer say the language has no content.
- 2026-12-30 — George Dzavashvili — Audit log, a person's access (Git Issue #178): S38's panel says what a change to a person's access was, with the role and languages before and after, and its closing sentence now speaks of the entry's own change, with another wording where these values are kept (AC7).
- 2026-12-30 — George Dzavashvili — Review status of library items and recordings, the web part (Git Issue #40, `specs/040-asset-review-status`): S10 adds the "Review" column and filter, the "Review status" section with its history and the editors' form, each recording's own state, and AC7; a review is about the content on the panel, so an item that changed or went meanwhile is said in a sentence with "Reload".
- 2026-12-30 — George Dzavashvili — Rolling back to the live revision after a later attempt (Git Issue #182): S27 offers "Roll back to this" on the live revision with the reason, the confirmation says it too, and the page reads what is live again before it asks; AC6 and AC7 are new.
- 2026-12-30 — George Dzavashvili — Recording worklist, the web half of Git Issue #41 (`specs/041-recording-worklist`): new screen S40 with its games, filters, list, upload dialog, states and what is not built, its link in S10's header, its route outside the menu, the picker in its header, focus after an upload, its wording and its rows in the visibility matrix.
- 2026-12-30 — George Dzavashvili — S40 after the reviews (Git Issue #41): "Still needs" for each game, the announced count, a waiting recording per sound, a sound's label with its IPA, the upload's status and what follows a saved or a failed one, a game of another language in a link; 7.2 says contributors have no upload cards on S26.
- 2026-12-30 — George Dzavashvili — S40 after the second review (Git Issue #41): "Up to 15 more", the upload's status is there from the start, and the note is read-only while a recording uploads.
- 2026-12-30 — George Dzavashvili — Groups (Git Issue #65, slice 1): new screen S41 with its note that groups do not reach phones yet, Groups in the Release group of the menu, the groups S37 names when it refuses a delete, the kind of record "Groups" on S38, and the visibility tables.
- 2026-12-30 — George Dzavashvili — The table of where the words are has `shared/lib/manifestLabels.ts` for S36, S37 and S41 (Git Issue #65).
- 2026-12-30 — George Dzavashvili — S41 after the review: what was typed stays when someone else changed the group, also when it can't be loaded again, nothing closes a dialog that saves, where focus goes, and how a manifest leaves a closed group before it is deleted, which S37 says too (Git Issue #65).
- 2026-12-30 — George Dzavashvili — S40's upload dialog records with the microphone (Git Issue #41, slice 2, `specs/175-worklist-recording`): "Record", "Stop" and "Record again", the recording to listen to, the 5 MB stop, why recording is not possible, and AC6 and AC7.
- 2026-12-30 — George Dzavashvili — S40's recording after the review (Git Issue #41, slice 2): one message at a time, a file can be chosen while the browser waits for an answer about the microphone, and a recording is sent beside an empty file field.
- 2026-12-30 — George Dzavashvili — S40: the lines "To be created" with "Add" for editors, their words, the count, the empty state, why a game's "Items not in the library" can differ from the lines, and the known gap of a tag with a comma in it (Git Issue #41, slice 3, `specs/191-worklist-placeholders`).
- 2026-12-30 — George Dzavashvili — Review assignments (Git Issue #62, slice 1): new screens S42, the list with "New assignment", and S43, one assignment with its checklist, its change and its cancelling; the menu item in "Language library", the audit log's kind of record, the confirmation, the wording table and the visibility matrix follow.
- 2026-12-30 — George Dzavashvili — S42 and S43 after the review (Git Issue #62): the way back asks before it discards answers, nothing changes and no other item opens while answers are saved, a check that takes no answer any more doesn't stop the others and what is not saved of it can be discarded, an answer given again after a change is always sent, the item list is one tab stop that follows the item shown, where the focus goes, and what "Not saved" shows; nothing closes a manifest's dialog while it saves (S36, S37).
- 2026-12-30 — George Dzavashvili — S42, S43 and their menu item exist only where the server's review flow is on; elsewhere their addresses are not found (Git Issue #62, `specs/196-review-assignments-gate`).
- 2026-12-30 — George Dzavashvili — New screens S44 (a content version: where it came from and what its newest Publish was made from) and S45 (one library snapshot), and S20's version numbers link to S44 (Git Issue #58).
- 2026-12-30 — George Dzavashvili — S7's Delete tooltip and refusal name library snapshots, and S44 shows a language's library items 50 at a time (Git Issue #58, after the review).
- 2026-12-30 — George Dzavashvili — S12 does not close while its form saves, S40's upload dialog asks before it discards a recording that was not uploaded, S38's panel names a person by email, and the requirement range reads R-01 to R-65 (Git Issue #200).
- 2026-12-30 — George Dzavashvili — S42 offers "Changed since its review"; S43 has no "Cancel assignment" on a done one, says when an item changed since its last review, saves an item answered in part ("Part done"), and clears an unsaved answer whose item changed; both say what a checklist cannot clear (Git Issue #62, `specs/197-review-assignments-slice2`).
- 2026-12-30 — George Dzavashvili — Merge of `develop` (Git Issues #200 and #62, slice 2) into build provenance (Git Issue #58): both sides kept.
- 2026-12-31 — George Dzavashvili — "Play draft" on S9 for every role and the draft preview on S21, with its note and its choice of gameplay data (Git Issue #57).
- 2026-12-31 — George Dzavashvili — S21: the draft preview's note says that recordings and assets that are not yet reviewed play too (Git Issue #57, after the security review).
- 2026-12-31 — George Dzavashvili — The Languages table has one "Games" column in place of "In production" and "In development", and Delete is off when that number is not zero (Git Issue #45).
