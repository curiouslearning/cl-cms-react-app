# Change-log fragments

A branch does not append to a spec document's change log or pick its `**Status:**` version (Git Issue #137). For each
document it changes it adds one file here, `<issue>-<document>.md` (`<document>` is `prd`, `devspec`, `uispec` or
`testspec`), holding one or more lines:

```text
- <author> — <one sentence>.
```

Each sentence ends with a full stop (write a question as a statement); the file has LF line endings.

A TESTSPEC section 7 entry (a branch's full gates, "Current pass count") is a fragment too, `<issue>-testspec-7.md`,
one entry with a bold title and no date (its text may go on with a table), next to a line in the same issue's
`testspec` fragment:

```text
**<title>.** <text>
```

The stamp writes it at the top of section 7 as `**<title>, YYYY-MM-DD.** <text>`.

No date: `npm run specs:stamp`, run in the branch's last commit after merging `develop`, adds the date (today in UTC),
gives the document its next version, joins the lines into its change log, writes the TESTSPEC's section 3 counts and
removes the files.

Only a document with a fragment changes, its trace targets included. A document the stamp does not touch keeps its
`**Trace targets:**` line as it was, so it can cite an older version of a document that was just stamped; it catches up
at its own next stamp. Do not fix that line by hand: on a branch with fragments `specs:check` refuses hand edits to the
Status line and change log, and the trace targets are the stamp's to write. `npm run specs:check` (CI's `verify` job) refuses a malformed fragment. Both read what is staged, not the working tree,
so `git add` a fragment (and any document edit) first: an untracked fragment is ignored, and the stamp refuses one with
edits not added. The rules are in `AGENTS.md`
§6 and the constitution ("Living Specs (SDAD) and Spec Kit").
