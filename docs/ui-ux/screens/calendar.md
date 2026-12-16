# Calendar and recurring operations direction

## Daily review and rule directory — 2026-12-16

The selected daily review keeps today above a collapsible overdue section.
The date strip shows selection progress. Checkboxes select a row or the
current day. Switching dates and closing a review preserve the selection.
The row shortcut reviews only that row. A single cancellation review lists
dates, titles, account directions and amounts. Its final button applies the
explicit set once. Conflicts invalidate stale choices and refresh the list.
There is no automatic matching of previously imported transactions.

The name or amount opens an isolated plan editor. Move focuses its date.
Today, tomorrow and a specific date are available. Changing an occurrence
removes it from the cancellation selection. Posting is a separate mode with
a nonfuture fact date, duplicate warning and the transfer allocation warning
where applicable. Only month-grid content follows the grid filters.

The directory below the unchanged month grid starts with active rules and
six rows per page. Disabled rules have their own section. Active rules past
their inclusive end date are in Ended. Search updates the three counts.
Optional frequency grouping starts with monthly rules when available and
preserves search, section and the flat page when toggled. Status changes
require a separate explanation of the consequences. One-off plans stay in
the calendar.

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
- The day dialog opens the same occurrence editor for actionable items.
  All fields opens the existing operation composer with the appropriate
  one-off or recurring occurrence identifier.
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
- The editor keeps the original plan amount and date visible while either
  the plan or the posted amount is being corrected.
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
