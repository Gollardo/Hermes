# Project status

Last reviewed: 2026-12-16. This is the current release snapshot, not a task log.
Detailed history belongs in [CHANGELOG](../CHANGELOG.md); future scope belongs in
[roadmap](roadmap.md). Domain rules remain authoritative under [domains](index.md#domains).

## Current release

[Hermes 1.1.0](https://github.com/Gollardo/Hermes/releases/tag/v1.1.0) was published
on 2026-09-09 at commit `0c9c5c9` with annotated tag `v1.1.0`. It follows the
first public release, `1.0.0`, published on 2026-08-28. Distribution is tagged
source built with Docker Compose; no registry image is published.

The product is a single-owner modular monolith supported in a protected
environment. Direct public-internet exposure and multi-user hosting are unsupported.
Publication did not deploy the owner server. Operational hardening remains
explicitly deferred; the next product milestone is Oracle `2.0.0`, whose detailed
design still requires approval.

## Implemented capabilities

The owner-authorized security slice closes five source-confirmed boundaries:
initialized setup rejects before backup work, including a concurrent ownership
commit; streamed request byte budgets precede parsing; password change shares
persisted sensitive-action throttling; anonymous failures have separate source
counters and bounded aggregate work; XLSX coordinates are bounded before numeric
conversion. Migration `0017_auth_admission` adds abuse-control state only.
Financial rules, backup schemas and existing UI flows are preserved. RU/EN
errors retain recoverable form values. See [authentication](domains/authentication.md)
and [deployment](operations/deployment.md) for proxy policy and capacity tradeoffs.

Local verification and live acceptance are separate. No production data/service
or deployment was changed. TLS/proxy acceptance, SQL-log/storage review, current
dependency advisories and real-device checks remain open. Source buckets behind
the same NAT/unconfigured proxy remain shared; at source-table capacity, new
sources use the global work budget without another persisted source counter.

Security-slice verification on 2026-10-01: 206 default backend tests passed
(121 PostgreSQL-gated skips), all 122 dedicated PostgreSQL integration tests
passed, and all 197 frontend tests passed. The frontend suite was repeated after
correcting a test's loading-state render preparation. Financial concurrency
tests now reuse already authorized sessions so they test financial races rather
than competing anonymous login admission. No financial assertions were relaxed.
`make lint`, `make typecheck`, documentation checks, both Compose configuration
checks and the production frontend build passed. Existing bundle/style budget
warnings remain (543.72 kB initial bundle against 500 kB). A populated `0016`
upgrade, legacy-block reset, downgrade/re-upgrade and Alembic metadata parity
passed in disposable local PostgreSQL 15; this is not PostgreSQL 17/container
or live-route acceptance. No dependency was added.

| Area | Current behavior | Authoritative documentation |
| --- | --- | --- |
| Access | Atomic first setup, master password, revocable sessions, idle expiry, CSRF and throttling | [Authentication](domains/authentication.md) |
| Settings | Locked base currency, timezone, default account and allocation mode | [Settings](domains/settings.md) |
| Accounts and categories | Ledger-derived balances, typed category trees, historical archived references | [Accounts](domains/accounts.md), [categories](domains/categories.md) |
| Operations | Exact income, expense, transfer and adjustment; atomic edits, version conflicts, journal pagination and reviewed occurrence confirmation | [Operations](domains/operations.md) |
| Funds | Virtual allocations, targets, manual/dynamic percentages, per-account coverage and reserve | [Funds](domains/funds.md) |
| Plans | Recurring rules and one-off plans, postpone/cancel/confirm lifecycle, series shifts and compact calendar | [Scheduling](domains/scheduling.md) |
| Forecast | Read-only exact free/total projections, fund effects, risks and event explanations | [Forecasting](domains/forecasting.md) |
| Reports | Posted income/expense totals, category breakdown and source operations | [Reports](domains/reports.md) |
| Statement import | Day-by-day CSV/XLSX review, separate row editor, explicit group consent, profiles, exact posting, searchable duplicate/plan reconciliation, profile-mapped per-row source/fact dates, durable receipt provenance, period filtering and hierarchical category search | [Import/export](domains/import-export.md) |
| Portability | Schema-1 JSON and protected Hermes V1 backup, validated atomic restore | [Import/export](domains/import-export.md) |
| Languages | RU/EN interface, browser-local preference, independent fresh category-template language | [Internationalization](ui-ux/internationalization.md) |

Language selection does not change currency, financial precision, stored names,
application dates or submitted domain values. The shared [UI contract](../DESIGN.md)
retains exact two-place financial presentation and comma/dot numeric input.
README images use synthetic English/USD data, never the owner's backup.
All five README screenshots were refreshed on 2026-09-27 from the current
production frontend build and an isolated local database. Desktop and mobile
captures were visually inspected; browser checks verified English/USD content,
no horizontal document overflow and no JavaScript page errors. Capture details
are recorded in the [screenshot notes](assets/readme/README.md).

## Unreleased UI refresh

The owner authorized the whole-application redesign on 2026-09-26. The
[personal financial atlas](ui-ux/atlas-refresh.md) now defines the implemented
shell, financial hierarchy, typography, surfaces, bars, responsive layouts and
shared controls. Existing light neutral/green identity, financial calculations,
API contracts and operation workflows are preserved. This implementation is
available locally; owner visual acceptance and deployment are still pending.

Verification: 177 default backend tests passed (113 PostgreSQL-gated tests
skipped), 114 integration tests passed on isolated PostgreSQL 15, and 186
frontend tests passed. Lint, formatting, catalog checks, mypy, TypeScript and
production build passed. Build warnings remain for the initial bundle and some
component style budgets; budgets were not raised. PostgreSQL 17 acceptance was
not repeated for this presentation-only change.

Browser checks covered the nine main destinations and statement import at
390px, plus desktop layouts and the operation composer without saving. No
horizontal page overflow remained in the checked narrow layouts. First setup,
login, restore and every empty/error state were not individually captured;
shared styles apply there and existing automated scenarios remain in place.

## UI review corrections

The follow-up owner-authorized review corrections address all eleven findings:
compact mobile navigation, earlier forecast plot, explicit bar semantics, readable
empty filter scope, larger breakdown text and whole-row links, compact overview
surfaces, consistent directory actions, reduced account explanations, consistent
selected controls and a keyboard skip link. Backend and financial contracts are
unchanged. Verification: the 188-test frontend suite, lint, formatting, catalog checks,
TypeScript, mypy and production build pass. Build size warnings remain; limits
were not increased. Browser checks cover desktop and 390 px layouts, mobile
menu keyboard navigation, skip-link focus and mobile period selection. At 390 px
the collapsed navigation measures 56 px versus 373 px previously, and the plot
begins around 1135 px versus 1940 px with the populated overdue state. No
horizontal document overflow was observed on the checked routes. Backend tests
were not repeated because this follow-up changes only presentation and client UI.

## Unreleased usability hardening

The completed issue #10 usability slice centralizes dialog focus containment, safe Escape dismissal and
opener focus restoration across the existing account, category, operation, fund and scheduling
dialogs. Account deletion requires a named, consequence-aware confirmation and prevents duplicate
requests. Login adds an explicit accessible password-visibility control, while the main account,
operation, fund and scheduling submissions reveal invalid state and move focus to the first field
that needs correction without changing API or financial contracts.

## Unreleased minimum balance buffer

Application Settings now persist an exact non-negative minimum balance buffer, defaulting to
`0.0000` and included in backups. Forecast safe-to-spend uses the raw projected minimum less this
buffer without changing ledger facts, plans, virtual-fund reserves or the projected balance series.
When there is no cash gap, the forecast reports a buffer breach and draws its distinct boundary;
a cash gap remains the only displayed risk when present. The Settings form accepts comma or dot
decimal separators and the Forecast links back to that single setting. Migration `0019` is required.

Focused forecast calculation tests and backend/frontend type checks passed locally. Full
integration, backup/restore, browser and production-build acceptance remain open.

Dashboard attention and recent-operation rows, plus account history actions, now link to the exact
existing context. Operation filters and pagination, report scope, and forecast scope use validated
URL query state and restore it during browser Back/Forward navigation. Reports retain the last
successful result during a non-destructive refresh and announce that the result is updating. The
fund-history result panel and calendar-day dialog are isolated components with parent-owned data
loading and actions. RU/EN runtime copy and exact decimal behavior are preserved.

Frontend verification covers shared modal behavior, destructive confirmation, linked field errors,
password visibility, contextual navigation, report refresh retention and isolated result/dialog
components; all 219 frontend tests and all 129 PostgreSQL integration tests pass. Local browser
acceptance on desktop, 820 px and 390 px covers Accounts, Operations, Funds, Calendar, Reports and
Forecast in RU and EN, including keyboard focus/escape restoration, Back navigation, populated,
filtered-empty, loading/error behavior, canonical money formatting, long content, and absence of
document overflow. A clean primary-route pass produced no console errors. The browser pass used a
loopback mock API. GitHub issue #10 is closed after these local acceptance gates; owner visual
acceptance and production deployment remain separate release gates.

## Interaction motion

The owner-authorized [motion pass](ui-ux/motion.md) adds shared 240 ms dialog,
180 ms popover/More-menu and 120 ms press/disclosure feedback. Dashboard and
Reports bars now fill to their already-rendered values, while the Forecast line
reveals left-to-right, using the same 320 ms pointer-only chart motion. Keyboard
and history navigation remain instant; reduced motion disables chart reveals.
Loading, errors, empty results, financial values, chart coordinates and page
navigation remain static. Exits are inert, interruptible and cleaned up before
a fast reopen. No dependency was added. The original motion pass verified 193
frontend tests, lint, formatting, catalog checks, TypeScript, mypy and a
production build. This chart-motion extension verifies 224 frontend tests,
lint, formatting, catalog checks, TypeScript, documentation checks and a
production frontend build. Existing bundle/style budget warnings remain; limits
were not increased. Browser checks from the original pass confirm pointer and
keyboard menu behavior, inert modal exits and removal, account composer, native
More-menu transitions and entity-list origin. Chart motion still needs an
owner real-device feel-check. Reduced-motion and interruption paths are
unit-tested; backend suites were not repeated for this presentation-only change.

## Release verification

For `1.1.0`: 109 backend tests, 70 PostgreSQL 17 integration tests and 171 frontend
tests passed. The default backend run skipped 69 PostgreSQL-gated tests before
the dedicated integration pass. Lint, formatting, catalog checks, mypy,
TypeScript, documentation checks and production Compose build passed.
The final image started independently, returned health `ok`, reported `1.1.0`
and passed `alembic check` at head `0014_one_off_plans`. No migration was added.
The first integration attempt exhausted the Docker disk; the full rerun used a
disposable PostgreSQL data directory in tmpfs and passed.

The [real-backup acceptance record](operations/multilingual-acceptance-2026-09-09.md)
covers restored financial workflows, exact export equality and the four resolved
RU/EN findings. Calendar follow-up verified all seven columns at 1440 px and
internal-only scrolling at 390 px in both languages. Browser checks do not
constitute exhaustive Safari/VoiceOver certification. Historical test counts and
transient build failures from superseded development snapshots are omitted.

## Unreleased import presentation refinement

The statement-import screen now groups primary setup separately from disclosed
format settings, uses shared visual treatments, and presents compact completed
rows with source details below financial context. Empty selection and invalid
row states are explicit. Domain handlers, APIs, parsing, financial arithmetic,
and migration files are unchanged. See [screen direction](ui-ux/screens/imports.md).

Verification on 2026-09-11: `make setup`, `make lint`, `make typecheck`,
`make test` (123 default backend tests, 79 PostgreSQL integration tests and 178
frontend tests) and the production frontend build passed. The default backend
pass skipped 78 PostgreSQL-gated tests before the dedicated integration run.
Build budget warnings remain for the initial bundle and unrelated stylesheets.

The owner-provided JSON backup was restored through the existing setup API into
an isolated temporary local PostgreSQL 15 cluster. Native FastAPI and Angular
servers were used after development Compose image downloads did not complete;
this run does not verify the PostgreSQL 17 Compose image. In-app browser checks
covered the provided XLSX (five completed rows and one unrecognized trailing
row), format disclosure, source disclosure, empty selection, and 390 px reflow
without page overflow. A synthetic CSV exercised editable operation fields and
an exact negative account effect without posting. No production data or service
was changed, and private fixtures/screenshots are outside the repository.

## Calendar and Forecast design review — 2026-12-16

The owner requested a [comparison of Calendar and Forecast interactions](https://github.com/Gollardo/Hermes/issues/18).
The [catch-up prototype](ui-ux/screens/calendar.md) compares a compact list,
one day at a time and a separate week dialog. The owner accepted
[revised B](https://github.com/Gollardo/Hermes/issues/19) for design, including
the editor for one occurrence's date and planned amount. The separate decision
on [selection boundaries, cancellation and recovery](https://github.com/Gollardo/Hermes/issues/20) remains open.
The live application still supports a reviewed recurring amount at confirmation.
Local Chrome checks at 320, 390, 1 100 and 1 440 CSS pixels covered selection
across dates and variants, backing out, single and group cancellation, the
empty state, reset and preservation of today's items, future events and rules
during cancellation. The revised editor was checked for exact amount entry,
rescheduling, opening from the grid and simulated confirmation.
The demo has no live backend. Real devices and production are untested.

The [directory comparison](https://github.com/Gollardo/Hermes/issues/21)
is available on `codex/prototype-calendar-rules` with
`npm --prefix frontend run prototype:rules`. It compares compact rows,
frequency groups and source accounts with the same 40 synthetic rules.
Rule changes are simulated in memory and leave the sample grid alone.
Local Chrome at 320, 390, 820, 1 100 and 1 440 CSS pixels covered status
separation, switching layouts, paging, search, updating one of two similar
subscriptions and disabling and re-enabling it. The checks included touch
emulation, keyboard dismissal, exact decimal input and long descriptions.
An English mobile run covered creation, reopening a three-decimal amount
after display rounding and restoring the original fixture on reload.
Frontend type checking, lint, catalog checks, formatting and both build
configurations passed with CSS size warnings in the optimized build.
The owner accepted [A+](ui-ux/screens/calendar.md) for future implementation.
The compact list opens first. Optional frequency groups keep search and
status when toggled and restore the original list page when turned off.
Local Chrome checks also covered group counts, page restoration,
editing a subscription, an empty search and re-enabling a disabled rule.

The [forecast comparison](ui-ux/screens/forecast.md) is available on
`codex/prototype-forecast` with `npm --prefix frontend run prototype:forecast`.
The original chart and three alternatives use the same synthetic daily
forecast for all accounts in free-money mode. The owner selected
[A, by date](https://github.com/Gollardo/Hermes/issues/22#issuecomment-7781805210)
as the main interaction for future implementation. The next review covers
[shortfalls across forecast periods and accounts](https://github.com/Gollardo/Hermes/issues/23).
The longer-period trial also offers month zoom, a two-month preset and
a five-day view around the low. These additions remain proposals.
The API and release scope remain unchanged.
Local Chrome checks at 320, 390, 820, 1 100 and 1 440 CSS pixels covered
selection across views, days without payments, two expenses on one day,
the low and recovery, keyboard navigation, touch emulation and RU/EN copy.
Frontend type checking, lint, catalog checks, formatting and both builds
passed with component CSS size warnings in the optimized build.
The comparison leaves live data, forecast calculations and release milestones
unchanged. Real devices and deployment remain outside this review.

## Statement review by day — 2026-12-14

The owner selected the [day view and separate dialog](https://github.com/Gollardo/Hermes/issues/12)
for implementation. The [import screen](ui-ux/screens/imports.md) shows one
source day, the remaining work, signed amounts, bank labels and a draft total
across the chosen period. Switching days or status filters preserves the batch.
Row errors, group links and a jump to the next problem are available during review.
Only rows assigned to one pre-existing plan can merge. Changing the reviewed
members or their financial terms requires fresh consent. Identical unplanned
purchases stay separate.

Suggestions can reuse unambiguous choices within this preview. Decisions about
[using earlier imports and accepting multiple suggestions](https://github.com/Gollardo/Hermes/issues/11)
remain open. The browser keeps no new associations after reload. Posting still
requires individual choices and one explicit atomic confirmation.

Local checks used Python 3.13, Node 22 and disposable PostgreSQL 15 databases.
The default backend run passed 224 tests with 128 gated skips. All 129 database
integration tests and all 230 frontend tests passed, including 26 import tests.
Test fixes align the UTC fixture, identify the restored occurrence by ID,
return to schema head after a deliberately refused downgrade and supply the
current forecast fields. No backend runtime or migration changed.

Chrome at 1440 and 390 CSS pixels covered synthetic RU/EN reviews. A seven-day
CSV posted six rows into four operations. Three debits closed one plan at the
exact sum, one purchase closed the next day's plan and two identical unplanned
purchases stayed separate. A conflicting date, correction, replacement consent
and re-preview were exercised. An XLSX from the integration suite exercised
profile loading, period exclusion and reset, a new income, existing-fact
reconciliation, a plan at a different amount, chronological posting, balance
and source evidence readback. The production frontend build passed with style
budget warnings, including the day view. Real-device and owner-data acceptance
remain open.

## In-progress statement-import workflow refinement

On 2026-10-20 the owner approved replacing the mandatory file-level fact date
with profile-mapped, editable source dates per row and a derived import period.
Source/operation description separation is now implemented: new facts start
blank with an explicit copy action, matching still uses the source text,
plan-backed facts and merged groups use the plan description, and existing-fact
links preserve their stored description. Selecting an eligible plan also seeds
its category into the editable row review. Import review now uses the established
searchable combobox for categories, planned payments and existing facts.
Category paths remain visible as in ordinary operation entry and scheduling.
Normalized substring search covers either hierarchy level,
active roots remain selectable, active children are indented, and archived
categories remain historical-only. Plan and existing-fact candidates are
evaluated per editable row fact date with a default ±3-day window. Explained
suggestions appear first, manual eligible candidates remain searchable, and a
row can widen its own window without changing its fact date or another draft.
These decisions are documented in
[ADR 0005](decisions/0005-statement-import.md). The source-date implementation
slice maps a source-date column in saved profiles, supports the six bounded
text date/date-time formats and native XLSX dates, and defaults each preview
row's editable fact date from its source date. Missing, invalid and future
dates remain visible without a fallback; legacy profiles remain readable but
must be explicitly upgraded before review. Parser unit tests and focused
frontend component tests pass. The complete integrated default backend suite
passed with 220 tests and 122 PostgreSQL-gated skips, all 123 PostgreSQL
integration tests passed against disposable local databases, and all 202
frontend tests passed.
Lint, type checks, documentation checks and the
production frontend build also passed with the existing budget warnings.
Production and browser acceptance remain open.

Inclusive source-date filtering is implemented in browser state: it defaults to
the complete parsed period, counts excluded parsed rows, preserves hidden edits,
and shows the selected fact-date posting period with an expansion warning.
Per-row plan windows, plan-owned merged descriptions and the reconciliation
selectors are also implemented. Receipt-level source date/description
provenance is now implemented through forward migration
`0018_import_provenance`: confirmation
stores only those two narrow fields, retries and allowed operation edits do not
rewrite them, and deletion leaves the receipt intact. Operation details compose
the optional Imports-owned values through a public contract and show a distinct
RU/EN statement-evidence block; ordinary operations show no synthetic source.
Schema-1 JSON backup export and restore include the fields while older backups
default them to unknown. Chronological posting and the explicit 200-row boundary
are implemented: the server orders by reviewed fact
date and physical source row, the review shows and submits that order, oversized
batches receive period-narrowing guidance, and no automatic splitting occurs.
Atomic rollback, completed-row exclusion, journal links, unchanged retries and
changed-decision conflicts retain their existing behavior. Bulk review actions
remain out of scope.
Source-date filtering and fact-date posting ranges are distinct; the approved
UI uses bounded common date formats, a selectable two-level category tree and
source provenance in operation details without a new import-history screen.
Fact-date corrections outside the source period remain selected with a warning;
period-filter changes preserve browser-draft edits until reload. The product
decision tree for this refinement is complete; implementation and verification
continue in bounded slices.

Combined source-date, source-description, category-search and period-filter verification on
2026-10-21: 220 default backend tests passed with 122 PostgreSQL-gated skips,
all 123 PostgreSQL integration tests passed, and all 204 frontend tests passed. Lint,
catalog checks, formatting, Python and TypeScript type checking, documentation
checks and the production frontend build also passed. Existing bundle and
component-style budget warnings remain. Automated tests cover description
ownership, parent/child substring search, selectable roots, archived exclusion,
hierarchy context, keyboard behavior, recent choices, empty results, long
Russian labels, inclusive period boundaries, excluded counts, draft restoration,
expanded posting warnings and unchanged account prefix matching. Real-browser desktop and
390 px acceptance remains part of the complete import refinement.

Candidate-search verification on 2026-10-21: 220 default backend tests passed
with 125 PostgreSQL-gated skips, all 126 PostgreSQL integration tests passed,
and all 208 frontend tests passed. Lint, formatting, catalog, Python and
TypeScript type checks, documentation checks and the production frontend build
also passed; the existing frontend budget warnings remain. Automated coverage
includes authenticated per-row windows, widening, suggestion order, manual
candidates without reasons, stale plans, exact searchable amounts and preserved
row dates/drafts. Real-browser desktop and 390 px acceptance remains open.

Chronological-confirmation verification on 2026-10-21: 220 default backend
tests passed with 124 PostgreSQL-gated skips, all 125 PostgreSQL integration
tests passed, and all 206 frontend tests passed when the 25 spec files were run
sequentially with isolated local storage. Later investigation attributed the
plain parallel-run failures to unsupported Node 26 experimental web storage,
not to a demonstrated application race. Focused import
coverage passed 21 authenticated HTTP integration tests and 16 component tests.
Lint, catalog and formatting checks, Python and TypeScript type checking,
documentation checks and the production frontend build passed. Real-browser
desktop/390 px and production acceptance remain open.

Integrated multi-day import verification on 2026-10-21 includes an authenticated
literal multi-day XLSX preview-to-restore scenario alongside the existing complete CSV scenario
and aligned the candidate-search source-description limit with the parser,
receipt and backup boundary of 4,000 characters. The default backend suite
passed with 223 tests and 128 PostgreSQL-gated skips; all 129 PostgreSQL
integration tests passed against disposable databases. All 211 frontend tests
passed when the 25 spec files were run sequentially with isolated local storage.
The host is unsupported Node.js 26.10.0/npm 11.19.1 versus documented Node.js
22.22.3 within the Node 22 line and npm 10. Plain `make test-frontend` fails
broadly because Node 26's experimental global local storage masks jsdom. The
standard parallel suite passed all 212 tests across 25 files with
`NODE_OPTIONS=--no-experimental-webstorage make test-frontend`; supported Node
22 was not tested. Ruff, Python formatting, ESLint, catalogs,
Prettier, mypy, TypeScript and documentation checks passed. The production
frontend build passed with unchanged budget warnings. A fresh disposable
database upgraded through `0018_import_provenance`, and `alembic check` found no
metadata drift. A later local browser run against disposable PostgreSQL covered
the complete Russian multi-day CSV flow, including filtering, restored hidden
drafts, keyboard category search, posting-period warning, chronological and
atomic confirmation, response-gated success, journal links and source
provenance. Russian and English at 390 px and English at 1440 px had no document
overflow or console warning/error. Browser XLSX interaction, real-device/Safari
assistive technology, PostgreSQL 17 Compose, production and owner-data acceptance
remain open; no production data or service was used. See
the [acceptance evidence](operations/multiday-import-acceptance-2026-10-21.md).

## Release assumptions and technical debt

- At the latest successful audit on 2026-08-20, build-only `nanoid 3.3.17` had
  two high-severity findings for one advisory while the runtime production graph
  was clean. This is historical evidence, not a current audit result; re-audit the
  locked dependency graph before changing overrides.
- Style-budget warnings remain for `funds.css`, `forecast.css`,
  `forecast-chart.css`, shared `directory.css`, and `app.css`.
- Session lifetime, password policy, and throttle are documented defaults,
  not approved long-term policy.
- Password recovery is absent; losing the master password must not reopen normal
  setup.
- There is no remember-me or background expired-session cleanup. Absolute and
  idle cleanup occurs on next successful login, while guards reject expired
  sessions before deletion.
- Throttle is instance-wide rather than per-IP. This is reliable behind an
  unknown proxy but permits local denial of service through repeated failures.
- Currency validation checks an ISO-4217-style shape without an external
  registry. Currency-specific scale and exchange rates are undesigned; funds
  use shared scale 4.
- `NUMERIC(20,4)` is the current envelope, not an approved currency-specific
  precision/rounding policy.
- Account list performs one aggregate balance query per account; many accounts
  will require a batch read model.
- Journal responses may resolve names through per-operation queries; larger
  volumes require a batch read model.
- Fund summary and combined history use several aggregate queries and Python-
  side pagination; measured growth will require a read projection.
- The current model supports one fund per expense/transfer and allocation on one account;
  automatic income allocation is intentionally absent.
- Negative balance is forbidden for every current account type. Account-
  specific overdraft needs a separate future model and UI.
- One advisory lock intentionally serializes rare mutations of the entire
  category tree. Proven high write concurrency may require narrower locking.
- HTTPS reverse-proxy configurations and CSP have no external security audit.
- Frontend lock temporarily pins MCP SDK, `hono`, and `nanoid` through Angular
  build-tool overrides. An old pin is not automatically safe; review overrides
  with a network audit and Angular toolchain update.
- Materialization runs from Calendar or explicit API; no background worker is
  intentional. If Calendar stays closed, the new far edge of the one-year
  window appears at next run while existing overdue occurrences remain.
- Rule and occurrence responses may resolve names through individual queries;
  many daily rules will require a batch Calendar read model.
- Archiving an account or category does not disable a rule automatically.
  Confirmation returns a clear invalid-reference error; automatic lifecycle
  policy is deferred.
- Schedule timezone migration is absent. Timezone change is rejected after the
  first rule; an explicit migration flow is deferred.
- Series shifting now narrows row locks, but still counts all later occurrences
  and reads existing scheduled identities before filling the shifted horizon.
  Very large daily schedules may eventually need a dedicated aggregate or
  persisted materialization boundary; correctness must remain exact.
- Annual forecast returns every explaining event and holds shared locks on
  selected occurrences/accounts for the request. Measured growth may require a
  consistent read projection, but explanations must never be silently truncated.

## Scope boundaries

The [roadmap](roadmap.md) tracks unimplemented capabilities and deferred work.
Current exclusions include Oracle scenarios/AI, debts, budgeting, multi-currency, multi-user access and background workers.
Implemented domain documentation records narrower limits such as recurrence
ranges, account overdraft policy and one-fund-per-operation support.

## Next action

Validate migration `0017_auth_admission` against an isolated restored backup,
configure exact trusted proxy networks and check the actual protected HTTPS
route with two source addresses, owner login and sensitive backup operations.
Obtain owner deployment approval after that acceptance; this change does not
deploy or modify production data.

### Previous forecast acceptance

The 2026-09-23 free-money forecast correction now includes projected dynamic
reserve movements as well as fund allocations. This preserves total-money
transfer neutrality and excludes reserved excess from destination and combined
free money, including after all goals fill or when no active funds exist.
RU/EN forecast copy distinguishes manual remainders from dynamic reserves and
explicitly limits the available-to-spend figure to known plans. Historical
unplanned spending is not extrapolated. No migration or public API shape change
is required.

Verification: `make test` passed 177 default backend tests (113 PostgreSQL-gated
skips), all 114 dedicated PostgreSQL integration tests and 186 frontend tests.
The focused forecast suites passed 39 unit tests, six integration tests and
26 frontend tests. New regressions reproduce the missing reserve before the
fix and cover partial/full capacity, no active funds, exact decimals, existing
reservations, account scopes, total-mode neutrality, read-only queries and
forecast-to-confirmation equality. Lint, formatting, RU/EN catalog checks,
mypy, TypeScript, documentation checks and the production frontend build passed.

All 30 scope/mode/horizon combinations were reconciled against the previously
restored private backup in isolated local PostgreSQL 15. Browser acceptance
verified the corrected annual free balance and expanded explanation; the
390 px viewport had no horizontal document overflow. RU/EN copy is covered by
component tests. Private data and diagnostic artifacts remain outside Git.
This is local acceptance, not production deployment or PostgreSQL 17/container
certification. Existing build-budget warnings remain (534.53 kB initial bundle
against 500 kB, plus component stylesheets). No dependency was added.


For deployment, validate a protected backup before upgrading to `v1.1.0`, then
verify health and primary financial screens using the [release runbook](operations/release.md).
For product development, agree the bounded `2.0.0` scenario design before coding.

## Unreleased statement-import slice

The owner authorized implementation on 2026-09-10, ahead of the former roadmap
sequence. All source statuses are reviewed; the owner selects fact dates.
Migration `0015_statement_imports` adds profiles and durable receipts. No
production deployment or release publication has occurred. Raw files are not
persisted. See [ADR 0005](decisions/0005-statement-import.md) and the
[screen contract](ui-ux/screens/imports.md). Verification: 123 tests passed in the default backend run (78 PostgreSQL-gated
tests skipped there), all 79 PostgreSQL integration tests passed on a disposable
PostgreSQL 17 instance, and all 176 frontend tests passed. The focused import
suite passed again after the final authorization/downgrade assertions: 14 parser
tests and 9 integration tests. Lint, formatting, catalog checks, mypy, TypeScript,
documentation checks and production image build passed. The image returned
health `ok`, served `/imports` with HTTP 200 and passed `alembic check` at
`0015_statement_imports`. Browser acceptance exercised the provided XLSX,
all-status review, a suggested plan, explicit fact date, posting, journal link
and a 390 px layout without horizontal overflow. See the
[acceptance record](operations/statement-import-acceptance-2026-09-10.md).

Next action: owner review of a small statement against a restored backup before
any production migration. Current limitations include synchronous bounded
processing, browser-memory drafts, manual overlap reconciliation and no pending
bank reservation model. The production build warns about the initial bundle (527.64 kB against a
500 kB warning budget) and inherited stylesheet budgets. Imports reuses the
account/directory styles. No runtime infrastructure or dependency was added.

## Unreleased fund release slice

The owner authorized the complete release-to-free vertical slice on 2026-09-17.
Funds can release a position on the same account or atomically transfer it into
another account's free money without duplicating a purchase expense. Migration
`0016_fund_release` adds the event type. Same-account facts are immutable; linked
transfers support atomic deletion and reject ordinary editing. Dynamic reserve
refill, unchanged-request replay and backup/restore are supported.

Scope excludes purchase matching, purchase-level reimbursement limits, planning,
multi-fund splits and bank execution. No release publication or deployment is
implied. Verification: the complete backend suite passed 228 tests with PostgreSQL 17
integration enabled. After the final reversal safeguard and one additional
regression case, the affected Funds, Operations and release integration suites
passed all 43 tests. All 180 frontend tests passed. Ruff, formatting, frontend
lint, RU/EN catalogs, mypy, TypeScript, documentation links and `git diff --check`
passed. The migration was checked with Alembic metadata comparison, a populated
0015 upgrade/downgrade cycle, and refusal to downgrade after release facts exist.
Backup/restore and request replay after restore passed for both release forms.

The production frontend build passed with budget warnings (531.89 kB initial
bundle versus a 500 kB warning budget, plus component stylesheet warnings).
Browser acceptance on synthetic data confirmed comma input with four-place
precision, a cross-account release into free money, history linkage and a 390 px
layout without horizontal document overflow. The final desktop modal was also
visually inspected. Production Docker build could not resolve the Dockerfile
frontend image from Docker Hub before a network deadline; image verification
therefore remains open. No dependency or external infrastructure was added.

Next action: repeat the container build when registry access is available, then
review both release forms against an isolated restored owner backup before any
production migration. Retain a pre-upgrade backup for rollback.

## Unreleased confirmation dates and plan-row groups

The 2026-09-23 owner request extends confirmation with a reviewed non-future
fact date. Calendar and the existing composer default overdue payments to their
due date; the journal retains Apply today and adds date selection. API requests
without a date preserve their prior defaults. Explicit retries with a changed
date conflict instead of altering an already confirmed fact.

Statement review can explicitly merge compatible income/expense rows of one
plan into one exact operation on one selected date. Every source row retains
its receipt; group membership and reviewed fields are bound into its retry
hash. Posting, funds, plan closure and all receipts remain one transaction.
No migration, dependency or backup schema change is required. Transfers,
existing-fact merging, different dates, partial settlement and appending to
closed plans remain outside this slice. The unrelated forecast reserve defect
above remains outside this change.

Verification: full `make test` passed (153 default backend tests, 110
PostgreSQL-gated skips there, 111 PostgreSQL integration tests on an isolated
PostgreSQL 15 cluster, and 184 frontend tests). `make lint`, `make typecheck`,
documentation checks and the production frontend build passed. Existing bundle
and stylesheet budget warnings remain; the initial bundle is 533.72 kB.
A final focused journal rerun passed all 24 tests after preserving the
server-date semantics of the Apply today shortcut. Docker daemon was unavailable,
so PostgreSQL 17/container acceptance remains open.
Browser acceptance on synthetic data verified a past-dated one-off payment,
explicit merge consent, three purchases becoming one 1,050.00 RUB operation,
all three source links resolving to it, and the 390 px review without horizontal
overflow. This does not certify PostgreSQL 17/container deployment or exhaustive
browser/accessibility coverage. No production data or service was changed.

Next action: review this bounded flow against an isolated restored backup and
run production-like PostgreSQL 17/container acceptance before a release or
server deployment. Existing unrelated status notes above are preserved.
