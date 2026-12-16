# Calendar and recurring operations direction

## Rule directory design selected — 2026-12-16

The owner accepted [A+ for the directory](https://github.com/Gollardo/Hermes/issues/21#issuecomment-7777864123).
Start with the compact list and offer optional frequency groups. This is a
design decision for future implementation. On the disposable `codex/prototype-calendar-rules`
branch, run `npm --prefix frontend run prototype:rules` after installing frontend
dependencies. The isolated host opens at the directory. Scroll up to see the
accepted catch-up view and the same month grid in all three variants.

- `/calendar?variant=A` shows six compact rows per page, with the account,
  schedule, amount and actions visible together.
- `/calendar?variant=B` starts with frequency groups. Expand one to see its
  rules. The count includes every match in the group.
- `/calendar?variant=C` starts with source accounts. Choose one to browse its
  rules alongside the other accounts on wide screens or below them on phones.

The selected design combines A's compact presentation with B's frequency groups. Open
`/calendar?variant=A&group=frequency` or switch on **By frequency** next
to search in A. A+ places group names and matching counts above the same
six rows. Monthly opens first when available. Choose a different frequency
without expanding the list. Only groups with matches are shown. Search
can temporarily show the first matching group when the preferred one has
no results. Clearing search restores the preferred group if available.

Try enabling grouping from page two of A and selecting Weekly. Switching
grouping off restores the original page. Search and status stay the same
across the toggle. Changing either resets pagination. Look up both music
subscriptions, edit one and compare the same results with grouping off.

Use the bottom arrows or Left and Right outside inputs and dialogs. All
variants share the search, selected status, and simulated edits. Counts beside
each status reflect the search. An enabled rule whose inclusive end date is
past appears under Ended. Disabled rules stay under Disabled. These are
display groups. The rule's enabled flag remains independent of its end date.
One-off plans stay in the calendar.

The fixture has 30 active rules, eight disabled and two ended. Find the music
subscription on the family card, edit the amount, then check that the other
card still has its original amount. Compare disabling that rule and backing
out, re-enabling a disabled rule, extending the photography course and finding
the shifted cleaning schedule. The disabled home internet rule still has an
unresolved plan on 9 December. Rule changes are local to the directory.
The sample grid is fixed for comparison. No occurrences are regenerated or
cancelled by the directory. Reload restores the sample.

## Catch-up design selected — 2026-12-16

The owner accepted [revised B and its acceptance examples](https://github.com/Gollardo/Hermes/issues/19)
for development. Show today separately, review older plans one day at a time
and edit one dated plan in a dialog. The running application still uses the
attention list described below. This choice does not change the month grid.

The [review of overdue plans](https://github.com/Gollardo/Hermes/issues/19)
compares three interactions above the existing month grid. On the disposable
`codex/prototype-calendar-catchup` branch, run `npm --prefix frontend run prototype:calendar`
with frontend dependencies installed. Open the printed loopback address.
The host serves synthetic data only and never forwards requests to Hermes.

Use the floating arrows or Left and Right outside a form control or dialog.
All variants share one selection in the current tab. The reset button or a
reload restores the original week.

- `/calendar?variant=A` shows a compact scrollable list. The checkbox selects
  a date and the cross at the end of a row reviews that occurrence alone.
- `/calendar?variant=B` shows one day at a time. The revised
  version keeps selection on the checkbox. Clicking the name or amount
  opens a separate editor. Move focuses the date with Today and Tomorrow
  shortcuts. The same editor opens from Today and actionable day details.
- `/calendar?variant=C` keeps the week behind one action. Its dialog groups
  existing occurrences by rule and offers individual dates as exceptions.

Start with fourteen open plans from 8–14 December, two due today and the next
lunch tomorrow. Select all lunches except 11 December. Check the six dates,
back out, return to the selection and apply once. Verify the electricity bill
remains open, today's items and tomorrow's repeat stay visible and the grid
reflects the cancelled dates. Try clearing the remaining backlog.

In revised B, move a lunch to tomorrow and change its amount. Reopen it from
the month grid. Compare changing one plan with confirming an actual expense
on a non-future date. Confirmation warns about creating a duplicate if the
statement already recorded the expense. Editing a selected occurrence removes
it from the cancellation selection. Other selections and repeats stay intact.

The comparison limits group cancellation to overdue occurrences, reviews the
selection once and applies calendar filters only to the grid. These are
prototype assumptions pending the [cancellation policy decision](https://github.com/Gollardo/Hermes/issues/20).
Editing the planned amount of one recurring occurrence before confirmation
needs new support. The current application supports a reviewed amount at
confirmation. The fixture has no rules that
shift the series. Rules are read-only and there is no real posting, matching
or persistent cancellation.

One discrepancy for the [cancellation review](https://github.com/Gollardo/Hermes/issues/20)
is the date shown after cancelling a postponed repeat. In the sample, electricity
remains visible as cancelled on 11 December. The live command resets the due
date to the scheduled date plus the applied series offset, 7 December in this
case. The choice of date and any recovery behavior are still open.

## Day dialog boundary — 2026-10-21

The selected-day dialog is an isolated presentational component. Scheduling retains occurrence
state and navigation ownership. The dialog uses the shared focus contract, closes with Escape and
restores focus to the day that opened it.

Modal and popover motion follows the shared [motion contract](../motion.md).
Financial content and keyboard interactions remain immediate.


## Visual refresh — 2026-09-26

The calendar retains attention before the month grid. Occurrence date and
confirmation controls are aligned more compactly without changing confirmation
dates or lifecycle. The month title, day surfaces and controls use the shared
visual language; deliberate internal calendar scrolling is retained.
See [atlas refresh](../atlas-refresh.md). This records implementation under the
owner-authorized redesign, not separate final visual acceptance.

## Status

Owner-confirmed beta.1 scope implemented using the existing preliminary visual
direction. This is not approval of a final design system.

## User job

The owner needs to see what is expected, distinguish it from posted money and
resolve an occurrence with one deliberate action. The screen combines the
monthly context, an action-oriented upcoming list and recurring-rule management.

## Information hierarchy

1. Explanation that expected events do not affect actual balances.
2. Only today's and overdue actionable occurrences with confirm, date-specific
   postpone and cancel actions; future items remain in the calendar grid.
3. Month navigation and visible account/type filters.
4. Seven-column monthly grid with signed daily net summaries.
5. Rule list and create/edit form.

The attention list is the primary action surface and remains before the dense
monthly grid at every width. The calendar uses an internally scrollable grid on
narrow screens instead of expanding the document. It never includes future
events merely because they are within the next 30 days.

The compact month grid has seven equal columns with an 8-rem minimum per day
instead of the former occurrence-card width. Weekday headings and cells share
the same column sizing. The scroll hint follows the calendar panel width through
a container query; it is hidden when the complete week fits. Long monetary
summaries wrap and cells can grow vertically without clipping significant digits.

## States and actions

- `pending` and `postponed` expose quick actions.
- A one-off plan is visibly labelled “One-off”, never presented as a recurrence
  rule, and offers confirmation with a visible editable fact date, edit, move
  and cancel. Confirmation defaults to the earlier of the due date and server
  application today; future fact dates are blocked. Failed confirmation
  preserves the selected date.
- `confirmed` remains visible and links to the exact posted operation; route
  navigation resets scroll so the linked-fact context is visible immediately.
- `cancelled` remains visible but visually secondary.
- Overdue is communicated by text and boundary treatment, never by color alone.
- A calendar day displays one signed net amount for pending or postponed income
  and expense occurrences; confirmed snapshots remain visible in day details
  but do not enter the planned aggregate. A zero net amount remains blank.
  Transfers do not enter that aggregate because they are neutral for the
  all-account total.
- A date with events and its daily amount open the complete day list. The list
  retains every occurrence title, type, status and amount; color and
  strike-through remain supplementary signals there.
- Opening an actionable recurring occurrence starts a reviewed confirmation in
  the established operation composer instead of editing its rule. The composer
  allows the selected occurrence's operation fields to change, states both the
  plan date and editable actual fact date, and keeps rule editing separate.
- A daily amount is a restrained bordered control, not an occurrence card.
  Negative daily amounts use the existing soft risk surface with a textual
  minus sign; a day with overdue occurrences also states their count in text
  beside the aggregate.
- A failed confirmation keeps the occurrence and entered postpone date visible.
- A rule may expose an explicit “shift following events” option. Before a
  postpone action, the interface states the signed day delta and that only
  untouched later events move; the result reports shifted and preserved counts.
- An automatically cancelled dated exception protected during a series shift
  remains cancelled and carries a visible preservation explanation; it is not
  presented as an occurrence that received the new offset.
- An actionable occurrence presents its formatted template amount first. Its
  confirmation amount becomes editable through an explicit secondary action so
  an approximate amount can still be corrected without editing the rule.
- Actionable occurrences are grouped by due date. Each date is stated once,
  while type and status remain visible on every occurrence. Amount correction,
  confirmation and secondary actions form one compact decision area.
- A fund-allocating transfer names that side effect beside the action and uses
  an explicit transfer-and-allocate action.
- Disabling a rule explains that untouched future occurrences are cancelled;
  manual and confirmed decisions are preserved.
- Editing a rule on a narrow screen moves focus context to the existing form;
  archived references already used by that rule stay named, but an active rule
  must select available references before it can be saved.

## Form rules

- Type is explicit: income, expense or transfer.
- Amount is an unsigned exact decimal with the base currency visible. The field
  accepts exact addition and subtraction expressions and resolves them on blur.
- Income and expense require a matching category and one account.
- Transfer requires two different accounts and no category.
- A transfer may opt into immediate distribution across active funds by their
  configured percentages; the option is visible only for transfers and states
  that percentages are resolved when the occurrence is confirmed.
- Start date is visible; end date is optional and inclusive.
- Weekly rules expose weekday checkboxes and an every 1–3 weeks interval.
- Monthly rules expose the anchor day through `start_on` and an every 1–3
  months interval. Yearly rules keep the month/day while the year advances.
- Monthly rules explain the supported 1–28 day range before submission.
- Description is optional and used as the human calendar title.
- Omitting the end date means recurrence continues indefinitely; only the next
  year is materialized at any given time.
- Long checkbox choices retain their native control size and align the control
  with the first text line when the label wraps on a narrow screen.
- A calendar day keeps a compact, stable row height and exposes details through
  its date or signed daily amount, without rendering individual occurrence
  cards in the month grid.

## Deliberately deferred

- Drag-and-drop rescheduling.
- Notification delivery outside the application.
- Forecast balances or insufficiency projections inside calendar cells.
- Final decision whether Calendar and Forecast share a permanent top-level
  “Plan” container.

## Multilingual presentation

The implemented RU/EN presentation follows the shared
[internationalization contract](../internationalization.md). Language changes
update screen copy and accessible labels while preserving financial semantics,
user-entered data, dates, selected context and exact monetary payloads.

## Localized series-shift presentation

Rule summaries and the editor render the accumulated shift through the shared
signed-day plural helper, including `+1 day` / `+1 день`, `+2 days` / `+2 дня`,
and negative shifts. This only changes presentation; scheduled dates and shift
semantics remain unchanged.
