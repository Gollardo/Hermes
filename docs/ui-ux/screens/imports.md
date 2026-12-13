# Statement import

## Visual refresh — 2026-09-26

Setup field groups and the review summary adopt the shared surface hierarchy.
File mapping, duplicate/plan review, merge consent, exact inputs, retry identity
and posting boundaries are unchanged.
See [atlas refresh](../atlas-refresh.md). This records implementation under the
owner-authorized redesign, not separate final visual acceptance.

## Status

Implemented as a separate `/imports` review flow entered from the operation
journal. Uses existing page, field, state, exact-money and responsive patterns.
This is not a replacement design system.

The source-date mapping slice is implemented: profiles record the source-date
column and bounded text format, native XLSX dates need no text format, and each
recognized row starts with its own editable fact date. Invalid dates remain
visible and correctable. Searchable category, plan and existing-fact controls,
import-period filtering, durable provenance and chronological confirmation are
implemented and covered at automated boundaries. The owner selected the single-day layout with a separate editor on 2026-12-13.
[Browser checks](../../project-status.md#statement-review-by-day--2026-12-14)
covered synthetic CSV and XLSX data on desktop and at 390 CSS pixels.

## User flow

1. Upload CSV or XLSX; choose worksheet, header, column mapping and CSV settings.
2. Reuse or save a format profile. Choose the account and map the statement
   column and explicit text format that supply row fact dates. Native XLSX date
   cells do not require a text format.
3. Review one bank day at a time. The day heading supplies the source date.
   Each purchase shows the bank label, signed amount, currency and time when
   available. Missing dates have a separate destination. The day rail shows
   undecided counts and scrolls horizontally on phones. Status filters cover
   the whole source period. Pending, completed, unknown-status and invalid
   rows remain reachable. A separate dialog shows the original bank fields.
   Apply saves only the edited draft. Cancel and Escape discard the edit.
4. Choose skip, new fact, planned payment or existing fact. Category suggestions
   remain editable in the established searchable category combobox, with the
   parent-child path visible. Planned payments use a searchable combobox with
   suggestions first and the remaining eligible window available. Suggested
   facts/plans explain matching amount, description and date.
5. Review the actual date, type, category, accounts, optional fund, selected
   plan/existing fact and account effects. A transfer requires both accounts.
   The draft total and confirmation include every selected day in the source
   period. Switching days or status filters cannot exclude a decision.
   Problems appear by the purchase. The next-problem action crosses day
   boundaries. A server error with a source row returns to that row.
6. Confirm the selected batch. Success appears only after database commit.
   Errors preserve the review for correction and retry. Completed rows are
   excluded from further submission and link to the journal. The summary shows
   ascending fact-date posting order, with source order retained within a date.
   More than 200 selected rows show a blocking instruction to narrow the import
   period. The screen never splits the selection into multiple requests.
   The result counts source rows and journal operations separately and groups
   links by operation ID.

## Contracts

The mapped statement date supplies each row's editable fact-date default; no
date comes from the browser. The preview exposes its complete derived inclusive
source-date period. An optional inclusive start/end filter defaults to that
complete period, shows the number of excluded rows and can be reset. Source
amounts remain exact;
rendering uses two fractional digits and never rewrites the payload. All strings
are RU/EN except user/source values. Mapping changes invalidate the preview.
The user must rerun review after a stale fact/plan conflict. Empty selections
cannot post. Desktop forms reorganize into one column on narrow screens;
source details wrap instead of overflowing. Financial effects are text, never
color-only. File/draft state is browser memory only and is lost on reload.

Missing, invalid and future dates keep their rows visible and blocked until
corrected or skipped; there is no implicit date fallback. A source date-time
uses its written calendar date without timezone conversion.

The range filter uses source dates. The review and confirmation summaries label
the source-date import period separately from the fact-date posting period.
If a corrected fact date lies outside the import period, the row stays selected
and a warning explains the expanded posting period. Filtering a row out keeps
its browser-draft edits; resetting the filter restores the edited row. Reloading
the page still clears the draft. This source-period filtering, excluded-row
count, separate posting-period summary and out-of-period warning are implemented
in the 2026-10-21 refinement slice.

## Presentation refinement (2026-09-11)

The file, format profile, account and date-column mapping form the primary setup
block. Existing native details disclose format and column settings; the summary
keeps the selected profile, derived import period and search window visible.
Settings start collapsed
before upload, open for a file without a selected profile, and collapse for
review. Manual expansion remains available. XLSX exposes worksheet selection;
CSV exposes encoding and delimiter controls. Hiding controls preserves mapping
values and does not change parser or API behavior.

A legacy profile without a date mapping remains readable, but review requires
the owner to select the date column and text format and then offers to resave
the profile. The screen does not silently restore the old shared-date control.

The screen reuses global panel, secondary action, hint and error treatments,
without importing another page's stylesheet. Local grids own field spacing;
long mapping values receive full rows, short numeric settings are bounded, and
the profile name stays beside its save action. Narrow layouts stack controls.

Review rows lead with source context and the exact formatted amount. A new fact
starts with an empty optional operation description and offers an explicit
copy-from-source action. Choosing a plan uses its description; linking an
existing fact preserves the existing description. These description controls
and outcomes are implemented in the 2026-10-21 refinement slice. Completed
rows retain status, operation link and source details without a disabled action
selector. Unrecognized rows remain visible with a textual error. Source data
follows financial context and retains its original values. An empty selection
explicitly states that it causes no account changes. Posting rules, all-row
review, matching, receipts and financial calculations are unchanged.

## Explicit plan-row grouping

Selecting one existing plan on several rows exposes an unchecked merge
control by the affected purchases. The summary links back to the group.
The user must explicitly accept the group before posting. Changing membership,
amount, fact date, type, account, category, fund or plan version invalidates the
consent. This also applies when narrowing the period changes group membership.
The group shows source row numbers, the exact formatted total, selected date
and plan description. It explains that the
group posts at its first member's position. Each row still exposes its account,
category, fund and original source details. Incompatible groups explain the
required matching date, type, account, category and fund; existing facts and
transfers cannot be merged. Group errors preserve every row and selection.
Successful members link to the same journal operation and cannot resubmit.
A refreshed preview resets merge consent. No automatic grouping or partial
settlement is introduced. Checkbox labels wrap with a fixed native control size
at narrow widths, reusing the established form pattern.

Candidate plans are evaluated separately around each row's editable fact date,
using the existing default window of three days before and after that row.
Source descriptions remain visible in each member's source details.
The user may widen the window for one row without changing its fact date.
The plan and existing-fact comboboxes show the complete eligible row window,
with explained suggestions first and manual candidates after them. Results show
date, exact formatted amount, category, description and either the advisory
reasons or a manual-candidate label. Search accepts any combination of those
fields in RU or EN. Empty results remain explicit; long and duplicate labels
retain their supporting date, amount and category context.

All rows default to skip. The browser distinguishes undecided rows from
explicit skips. Both stay out of confirmation. Suggestions never choose a
posting action. The day view offers a shortcut for a unique named plan of the
same date and direction when its description matches. A reviewed plan in the
current period can also suggest another eligible occurrence with the same
plan name and category for an identical bank label, account and direction.
The amount may differ. Date alone is insufficient. Possible existing facts at
the same amount take priority for manual review. Ambiguity opens the editor.
This is a local presentation heuristic. Learning from earlier files and
accepting several suggestions together remain open design questions.
 Category
search matches within both the parent and child names, so a query need not start
at the beginning of the displayed path.

An active category root is a selectable row. Active children appear beneath it
with indentation and a supporting `Parent → Child` path. Archived categories
are absent from new-fact choices but remain visible for existing facts.

The existing-fact control is a searchable combobox. Likely duplicates
remain first; search covers date, operation description, category and exact
amount. More than 200 selected rows block confirmation and direct the owner to
narrow the period. The screen does not split a confirmation automatically.
Bulk action, category and plan assignment are outside this refinement.

After posting, expandable operation details expose each receipt's original
source date and source description in a separately labelled statement-evidence
block. Ordinary operations do not show that block. The complete source row and
file remain available only during the active browser review and are not persisted.
No separate import-history screen is introduced.
