# Forecast

## Primary chart selected — 2026-12-16

The owner chose [A, by date](https://github.com/Gollardo/Hermes/issues/22#issuecomment-7781805210)
after comparing the three layouts and reviewing longer periods. Use the
stepped balance chart with direct date selection as the primary interaction.
The selected day shows its opening balance, net change, closing balance and
all contributing payments together. Keep quiet days and brief dips selectable.
The linked decision records the acceptance examples for development.

The owner frequently checks longer periods. Keep the calculation period
visible while inspecting a day. The comparison controls belong to the
prototype. The exact zoom controls, two-month preset and separate five-day
view remain proposals. Review the remaining cases in
[Keep shortfalls visible across forecast periods and accounts](https://github.com/Gollardo/Hermes/issues/23).
The live forecast remains unchanged.

## Longer periods in A+ — 2026-12-16

[Open A+ at six months](http://127.0.0.1:4323/forecast?variant=A&months=6)
on the comparison host below. The following behaviors describe the trial.

- The header changes the calculation period. The comparison supports one,
  two, three and six months from 1 April 2026. Two months is an interpretation
  of the owner’s request and a local slice of the quarterly example. The
  existing forecast API still has its original horizons. All four examples
  use the same synthetic stream up to the inclusive end date.
- In A, the full period keeps every daily close, including a one-day low,
  with labels thinned for the available width. A diamond marks the low.
  Buttons below the line magnify a month. Keep the selected day when it is
  visible, otherwise start at the earliest low within that month. Full period
  restores the overview with the selected date. The last month includes the
  closing boundary on the first of the following month.
- The end balance, safe spend and minimum always describe the header period.
  Zooming or inspecting a day leaves them intact. Choose a day and month
  independently or move by one day. Changing months clamps the day to the
  available dates. Shortening the forecast keeps a date that still fits,
  otherwise it resets to the initial selection. Changing the period exits zoom.
- Explore low opens C's five-day view at the overall low. The return button
  or Escape restores the original day and scale, even after inspecting the
  recovery. Choosing a date outside those five days resumes the full chart.
  B and C remain available through the comparison bar. In longer periods B
  lists the selected calendar month.

Try zooming to June, selecting 9 June, inspecting the low, selecting the
following payday and returning to June. Compare the three-month and six-month
recommendations. The longer example adds a home insurance expense in August.
This fixture covers a positive balance above the buffer. Separate trials
remain for shortfalls, account changes, balance modes and annual aggregation.

## Chart comparison reference — 2026-12-16

[Explore the same forecast by date, by payment and by low point](https://github.com/Gollardo/Hermes/issues/22)
compares three hypotheses on the disposable `codex/prototype-forecast` branch.
After installing frontend dependencies, run `npm --prefix frontend run prototype:forecast`.
Open [the comparison](http://127.0.0.1:4323/forecast?variant=A) on that machine.
The host provides only synthetic data. The initial comparison uses free money across
all accounts for 1 April through 1 May 2026 inclusive. The one-month original chart link
opens the existing forecast screen on the same fixture in a separate tab.
Application navigation and account or balance-mode changes are disabled in this exercise.

- **A, by date** (`?variant=A`). Preview a day with the pointer. Leaving the
  plot restores the selected date. Click or tap to keep a date, or jump straight
  to a payment day below the stepped line. Tab enters the chart once. Left and
  Right move one day at a time. Home and End reach the endpoints.
- **B, by payment** (`?variant=B`). Each payment date shows a single closing
  balance and a signed change. Ranges without payments show the unchanged
  balance. Selecting a range opens its first day. Use the date picker to
  inspect a specific date in the range.
- **C, around the low** (`?variant=C`). Start at the minimum with nearby
  daily closes and the next inflow. Selecting a date outside the five-day
  window moves the window. Jump to the low and return to the previous date.
  The explanation and scale are specific to this synthetic month.

The arrows in the floating bar switch views without losing the selected day.
Left and Right also switch views outside the date picker and plot. The
day controls cover all dates, including days without payments. The date and
projected close appear above the plot on narrow screens. Transactions for one
date explain one daily change without implying an order within the day.
Switching views preserves the previous date for a one-step return. Reload
resets selection and keeps the variant.

Try explaining the drop, following the balance between rent and payday,
and reading the close on 9 April in each view. Compare the current balance,
the chosen day's close and the amount available to spend. The implemented
behavior below remains the baseline until the selected design ships.

## Shareable scope — 2026-10-21

Account, horizon and free-or-total balance mode are represented in validated query parameters.
Unknown accounts fall back to all accounts, and invalid horizon or balance-mode values fall back to
the documented defaults without changing forecast calculations.

## Follow-up review corrections

Safe spend precedes the plot; minimum, ending balance and net flow follow it before the event feed in DOM and visual order. Mobile uses a native period select, with account and balance mode visible. Empty account scope is a display value, not a placeholder or submitted account identifier.

This implemented correction supersedes older geometry descriptions below.


## Visual refresh — 2026-09-26

Controls use flexible columns that wrap with available width. The existing
figures remain fully visible without horizontal KPI
scrolling. The chart, point selection, known-plans boundary, risk explanation
and fund projection retain their existing calculation and interaction contracts.
See [atlas refresh](../atlas-refresh.md). This records implementation under the
owner-authorized redesign, not separate final visual acceptance.

On a successful pointer-driven result or explicit scope, horizon or balance-mode
change, the already-rendered forecast line may reveal left-to-right over the
shared 320 ms chart motion. Points, values, axes, tooltips and all non-success
states remain static; keyboard, reduced-motion and history navigation skip the
effect. See [interface motion](../motion.md).

## Status

The owner approved the implemented `0.4.0` composition on 2026-08-18 as the
first-public-release baseline, and its calculation policy matches the domain
contract. The “Oracle · What if?” product direction is confirmed, but its
screen, domain contract, and implementation remain future release scope.

## Screen goal

Show the probable trajectory of money and explain a potential shortfall early.
The forecast is a verifiable baseline built from the current ledger-derived
balance and known future events, not a prediction of user behavior. It exists as
the foundation for future decision comparison, not as a chart to observe for
its own sake.

## Primary user jobs

- choose one account or a compatible combined scope;
- choose a horizon: two weeks, month, quarter, half-year, or year;
- see starting and ending projected balance;
- find the minimum balance and first possible negative date;
- reveal events influencing a chart point;
- understand contributions from income, expenses, transfers, and obligations;
- open an expected event for confirmation, postponement, or cancellation;
- launch “What if?” and compare a temporary scenario with the baseline without
  changing the actual ledger or confirmed plan.

## Important information

- scope and currency;
- actual starting balance with a time marker;
- safe amount that can be spent without taking the known forecast below the
  active minimum balance buffer;
- selected horizon and granularity;
- forecast series;
- minimum balance and date;
- first possible negative date;
- chronological list of influencing events;
- status and source of each future event;
- inclusion and exclusion rules available without searching documentation.

## Secondary information

- total expected inflows and outflows;
- breakdown by event type;
- a calendar view of the same timeline;
- archived and cancelled events in a separate diagnostic mode;
- alternative scenarios, assumptions, and uncertainty after the confirmed
  “Oracle · What if?” direction is implemented;
- the historical actual line as context when it does not overload the chart.

## Implemented composition

1. One row for account scope, horizon, and free/all-money mode.
2. Safe spend above the plot; minimum, period end and net flow below the plot.
   Cash gap is not duplicated in another KPI card.
3. The primary chart with an actual starting point, forecast line, a labelled
   zero boundary where relevant, and a labelled minimum-balance-buffer boundary
   when no cash gap exists.
4. Synchronized timeline and details for the selected day or interval.
5. A compact column of risks and period totals.
6. Contextual disclosure of the free-money model boundary.

The chart and point list are two views of one calculation model. Buttons below
the chart select an exact date and reveal its events, opening balance, net
change, and closing balance.

## Primary actions

- change scope and horizon;
- select a point or range;
- open an influencing event;
- confirm, postpone, or cancel an expected event in its Scheduling workflow;
- open a specific account;
- reset filters;
- in the future, open “What if?” with the current scope and horizon.

The future scenario flow is documented in [Oracle · What if?](scenarios.md).

## Chart presentation

- The actual starting point labeled “Now” is visually distinct from projected
  closing points and always participates in the Y scale.
- The Y domain follows the actual series range with rounded padding. Zero is not
  automatically included in a safely positive range, but appears for a
  negative or near-zero balance.
- Every available closing point remains keyboard-accessible, while visual
  emphasis is limited to events, selection, minimum, and risk; the chart does
  not become a uniformly weighted strip of points.
- Daily end balance may be the baseline display, but same-day ordering requires
  an approved rule.
- A risk threshold has a label and is not encoded only as a red area. The
  minimum-balance buffer is a persisted Settings value; Forecast links to it
  rather than presenting a second editor.
- Tooltip shows exact date or interval, closing balance, net change in the shared
  two-place UI format, and event count. Opening balance and events appear in the
  synchronized detail panel.
- A transfer between included accounts does not change the combined total. In
  single-account scope it appears as an outgoing or incoming movement.
- A long horizon aggregates visual points while drill-down preserves source
  events. If a daily cash gap recovers before a monthly closing point, a
  separate labeled risk marker preserves it and opens the exact day's details.

## Possible states

### No future events

Show the actual starting point and “No known events in the selected period”. A
horizontal line is not called a stable forecast without this explanation.

### Only expected events

Every future point has a clear planned style. Actual data does not extend
visually into the future.

### Possible shortfall

The summary shows first date, minimum, and affected scope. The chart focuses the
first crossing, with concrete events and possible actions nearby.

### Overdue expected event

It is neither silently moved to today nor included in calculation. The screen
shows how many events were excluded in the current scope and links to Calendar.

### Transfers

A transfer between included accounts is neutral in combined scope but remains
available in the explanation. It affects the selected account line in
single-account scope.

### Incompatible currencies

Accounts are not summed without an approved rate and conversion model. The
owner receives separate forecasts or an explicit scope limitation rather than
an approximate hidden total.

### Many events

The chart aggregates according to scale. The timeline uses virtualization or
pagination and day grouping. A type filter does not silently change the
calculation: “hide from list” and “exclude from scenario” are distinct.

### Partial source failure

An incomplete forecast is not presented as complete. The screen names the
unavailable source and offers retry; actual balance may appear separately.

## UX failures to avoid

- a smooth line implying false precision between events;
- a forecast without starting balance or source list;
- mixing a confirmed actual operation with its linked expected occurrence;
- silently excluding overdue or postponed events;
- one style for fact, plan, and approximate amount;
- treating a combined-scope internal transfer as system expense;
- a filter that silently changes the financial scenario;
- a combined total across incompatible currencies;
- a tooltip with only date and amount but no explanation of change;
- risk represented only by red;
- a complex fan chart or probabilistic model without confirmed probabilities.

## Implemented decisions through 0.4.0

- By default, the chart shows free money: physical balance minus current fund
  reserves. An explicit switch includes all money, including allocated money.
- Below the primary forecast, a fund perspective covers the same horizon: a
  large high-contrast chart of ending-balance shares and exact current-to-end
  values. It includes only future transfers explicitly configured for
  percentage allocation. Manual mode uses stored percentages; dynamic mode
  recalculates them sequentially before each top-up from projected fund
  balances using each goal's relative unfilled share.
- In free mode, future expenses do not choose a reserve automatically. A
  transfer explicitly configured for percentage allocation reduces the free
  forecast by the exact amount assigned to funds and reserve. Dynamic excess
  remains reserved after targets fill; manual allocation remainders stay free. The same internal transfer remains
  neutral in total mode.
- The default selection is all accounts and one calendar month.
- Forecast uses exact daily closing balance with no intraday model.
- Overdue events are explicitly excluded; postponed future events are included.
- Approximate amounts, ranges, and what-if scenarios are not implemented.
- One forecast view model derives current, end, minimum, first-negative, total
  income and expense, net flow, and `safeToSpend`. Safe to spend is
  `max(0, minimumBalance - minimumBalanceBuffer)`, so a projected shortfall or
  buffer breach never leads the interface to recommend spending the current balance.
- Decision KPIs, chart, upcoming-event feed, risks, and period totals use one
  dataset and one set of derived metrics. Separate cards show minimum and date,
  period end, and first cash gap; an empty risk state reserves no space.
- Single-account totals separately show nonzero net transfer effect so income,
  expenses, and overall net flow remain arithmetically explainable. Internal
  transfers are neutral in all-accounts total mode; their allocated portion
  appears as a decrease in free money in free mode.
- The primary layout places safe spend above the full-width chart and supporting
  figures below it. Risks and totals sit below in two columns; narrow screens
  stack them vertically without a horizontal KPI strip.
- An event list for the selected point appears beside the chart; event actions
  remain in Calendar. Upcoming events and risk items select the same chart date.
- The chart uses `Number` only for screen coordinates. Every displayed and
  domain amount arrives as an exact decimal string from the backend.
- X coordinates represent calendar distance between dates rather than event
  order. During a scope or period change, the old series disappears until the
  response arrives so new controls never label old amounts.
- Every event links to its exact calendar month with source-occurrence focus.
- The Y scale uses rounded monetary ticks and an adaptive domain with upper and
  lower padding. A safe forecast focuses on its real range; a near-zero or
  negative balance includes zero. The area below zero has a light red tint, and
  the negative segment and points become red, so risk is not color-only.
- The X axis thins labels by horizon and measured plot width without losing
  source precision or selectable points. A conservative 80-pixel label budget
  limits density; first and last labels align inward. Without ResizeObserver,
  the scale falls back to at most two endpoint labels. Point selection happens
  directly on the chart and reveals an explanation below.
- Two weeks, month, quarter, and half-year show a point for each day; year groups
  by calendar month. Points and labels thin within a responsive chart viewport;
  the chart has no internal scrolling.
- Mouse hover or keyboard focus shows closing balance calculated from exact data
  in the shared two-place UI format, date, change, and event count. Click keeps
  the point selected and reveals its operations below.
- The chart reserves upper space for tooltips. A point near the top opens its
  tooltip downward so the scroll container does not clip it.
- Significant events use points, while permanent labels for every operation do
  not clutter the line. The trend/recommendation layer was removed because it
  did not explain known planned operations and had no approved model.
- Interactive points, timeline, and risk items have focus states and text
  accessibility labels. The amount sign appears in text rather than only color.
  Forecast points use roving tabindex: `Tab` enters once, while `ArrowLeft`,
  `ArrowRight`, `Home`, and `End` move selection. The exact monthly risk marker
  remains a separate infrequent action.

## Multilingual presentation

The implemented RU/EN presentation follows the shared
[internationalization contract](../internationalization.md). Language changes
update screen copy and accessible labels while preserving financial semantics,
user-entered data, dates, selected context and exact monetary payloads.

## Forecast reserve correction

The visible model notice states that only known plans are included: historical
unplanned spending is not extrapolated. The available-to-spend explanation is
explicitly conditional on those plans in both RU and EN. The free-money
disclosure distinguishes manual free remainders from dynamic excess held in
reserve. Existing charts, event links and error/retry behavior are retained.
