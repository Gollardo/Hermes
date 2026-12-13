import { NgTemplateOutlet } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { locale, t, localizedSignal, TranslationKey } from '../../i18n/i18n';
import { DecimalInput, decimalPayload } from '../../shared/decimal-input';
import { MoneyPipe, currencySymbol, formatMoney } from '../../shared/money.pipe';
import { DateTextPipe, formatTextDate } from '../../shared/date-text.pipe';
import { apiErrorMessage } from '../../core/api-error';
import { categoryComboboxOptions } from '../../shared/category-combobox';
import { EntityCombobox, EntityOption } from '../../shared/entity-combobox';

import { ModalFocus } from '../../shared/modal-focus';
import { UiMotion } from '../../shared/ui-motion';

import {
  Candidate,
  Kind,
  Row,
  PlanGroup,
  ReviewFilter,
  groupByPlan,
  reviewDays,
  sourceTotal,
  isPending,
  suggestedPlan,
  reviewedPlans,
  missingField,
  possibleDuplicate,
} from './import-review';
interface Entity {
  id: string;
  name: string;
  archived: boolean;
  type?: string;
  parent_id?: string | null;
}
interface Mapping {
  sheet: string;
  header_row: number;
  encoding: string;
  delimiter: string;
  amount: number;
  description: number;
  source_date: number | null;
  date_format:
    | 'dmy_dot'
    | 'iso'
    | 'dmy_slash'
    | 'dmy_dot_datetime'
    | 'iso_datetime'
    | 'dmy_slash_datetime'
    | null;
  direction: number | null;
  debit: number | null;
  credit: number | null;
  currency: number | null;
  decimal_separator: string;
  expense_values: string;
  income_values: string;
}
interface Preview {
  rows: Row[];
  headers: string[];
  sheets: string[];
  facts: Candidate[];
  plans: Candidate[];
}
@Component({
  selector: 'app-imports-page',
  imports: [
    NgTemplateOutlet,
    ModalFocus,
    FormsModule,
    RouterLink,
    MoneyPipe,
    DecimalInput,
    DateTextPipe,
    EntityCombobox,
  ],
  templateUrl: './imports.html',
  styleUrls: ['./imports.css', './review.css', './review-dialog.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportsPage {
  readonly t = t;
  readonly currencySymbol = currencySymbol;
  readonly baseCurrency = signal('');
  private readonly http = inject(HttpClient);
  readonly busy = signal(false);
  readonly error = localizedSignal();
  readonly notice = localizedSignal();
  readonly funds = signal<Entity[]>([]);
  readonly accounts = signal<Entity[]>([]);
  readonly categories = signal<Entity[]>([]);
  readonly rows = signal<Row[]>([]);
  readonly headers = signal<string[]>([]);
  readonly sheets = signal<string[]>([]);
  readonly profiles = signal<{ name: string; mapping: Partial<Mapping> }[]>([]);
  readonly results = signal<{ row: number; operation_id: string }[]>([]);
  importPeriodStart = '';
  importPeriodEnd = '';
  facts: Candidate[] = [];
  plans: Candidate[] = [];
  file: { filename: string; content: string } | null = null;
  account = '';
  readonly today = (() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  })();
  window = 3;
  profileName = '';
  profile = '';
  mapping: Mapping = {
    sheet: '',
    header_row: 1,
    encoding: 'utf-8-sig',
    delimiter: '',
    amount: 7,
    description: 6,
    source_date: null,
    date_format: null,
    direction: 12,
    debit: null,
    credit: null,
    currency: 8,
    decimal_separator: '.',
    expense_values: '',
    income_values: '',
  };
  readonly columns = [
    'source_date',
    'amount',
    'description',
    'direction',
    'debit',
    'credit',
    'currency',
  ] as const;
  constructor() {
    this.http.get<Entity[]>(this.url('/accounts')).subscribe({
      next: (v) => this.accounts.set(v.filter((x) => !x.archived)),
      error: (e) => this.fail(e),
    });
    this.http.get<Entity[]>(this.url('/categories')).subscribe({
      next: (v) => this.categories.set(v.filter((x) => !x.archived)),
      error: (e) => this.fail(e),
    });
    this.http.get<Entity[]>(this.url('/funds')).subscribe({
      next: (v) => this.funds.set(v.filter((x) => !x.archived)),
      error: (e) => this.fail(e),
    });
    this.http.get<{ base_currency: string }>(this.url('/settings')).subscribe({
      next: (v) => this.baseCurrency.set(v.base_currency),
      error: (e) => this.fail(e),
    });
    this.loadProfiles();
  }
  columnLabel(column: string): string {
    return t(('imports.' + column) as TranslationKey);
  }
  categoryOptions(type: Kind): EntityOption[] {
    return categoryComboboxOptions(
      this.categories().filter((category) => category.type === type && !category.archived),
      { allCategories: this.categories() },
    );
  }
  private url(path: string): string {
    return environment.apiBaseUrl + path;
  }
  private fail(error: unknown): void {
    this.busy.set(false);
    this.error.set(() => apiErrorMessage(error, t('imports.error')));
  }
  invalidate(): void {
    this.resetReview();
    this.rows.set([]);
    this.results.set([]);
    this.importPeriodStart = '';
    this.importPeriodEnd = '';
  }
  loadProfiles(): void {
    this.http
      .get<{ name: string; mapping: Partial<Mapping> }[]>(this.url('/imports/profiles'))
      .subscribe({
        next: (v) => {
          this.profiles.set(v);
          if (!this.file && !this.profile && v.length) {
            this.mapping = { ...this.mapping, ...v[0].mapping };
          }
        },
        error: (e) => this.fail(e),
      });
  }
  useProfile(): void {
    const p = this.profiles().find((p) => p.name === this.profile);
    if (p) {
      const { source_date = null, date_format = null } = p.mapping;
      this.mapping = { ...this.mapping, ...p.mapping, source_date, date_format };
      this.inspect();
    }
  }
  saveProfile(): void {
    if (!this.profileName.trim() || !this.dateMappingReady()) {
      this.error.set(() => t('imports.dateMappingRequired'));
      return;
    }
    this.http
      .put(this.url('/imports/profiles'), { name: this.profileName, mapping: this.mapping })
      .subscribe({
        next: () => {
          this.notice.set(() => t('imports.saved'));
          this.loadProfiles();
        },
        error: (e) => this.fail(e),
      });
  }
  async upload(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.invalidate();
    this.file = null;
    this.error.set(null);
    if (file.size > 5_000_000) {
      this.error.set(() => t('imports.limit'));
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    this.file = { filename: file.name, content: btoa(binary) };
    this.mapping.sheet = '';
    this.inspect();
  }
  inspect(): void {
    this.invalidate();
    if (!this.file) return;
    this.busy.set(true);
    this.http
      .post<{ sheets: string[]; rows: string[][] }>(this.url('/imports/inspect'), {
        ...this.file,
        mapping: this.mapping,
      })
      .subscribe({
        next: (v) => {
          this.sheets.set(v.sheets);
          this.headers.set(v.rows[this.mapping.header_row - 1] ?? []);
          this.busy.set(false);
        },
        error: (e) => this.fail(e),
      });
  }
  preview(): void {
    if (!this.file || !this.account || !this.dateMappingReady()) {
      this.error.set(() =>
        !this.dateMappingReady() ? t('imports.dateMappingRequired') : t('imports.missing'),
      );
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.results.set([]);
    this.http
      .post<Preview>(this.url('/imports/preview'), {
        ...this.file,
        mapping: this.mapping,
        account_id: this.account,
        window_days: this.window,
      })
      .subscribe({
        next: (v) => {
          this.resetReview();
          this.facts = v.facts;
          this.plans = v.plans;
          const rows = v.rows.map((r) => ({
            ...r,
            statementDirection: r.type as 'income' | 'expense',
            sourceDescription: r.description,
            description: '',
            action: 'skip',
            category: this.suggestCategory(r),
            fund: '',
            fundAmount: '',
            account: this.account,
            destination: '',
            date: r.fact_date ?? '',
            plan: '',
            existing: '',
            allocate: false,
            windowDays: this.window,
          }));
          this.rows.set(rows);
          this.resetImportPeriod();
          this.busy.set(false);
        },
        error: (e) => this.fail(e),
      });
  }
  dateMappingReady(): boolean {
    if (this.mapping.source_date === null) return false;
    return !!this.file?.filename.toLowerCase().endsWith('.xlsx') || !!this.mapping.date_format;
  }
  changeFactDate(row: Row): void {
    if (row.date && row.date <= this.today) {
      row.date_error = null;
      this.refreshCandidates(row);
    }
  }
  changeCandidateWindow(row: Row): void {
    this.refreshCandidates(row);
  }
  changeAction(row: Row): void {
    if (row.existing || row.type === 'transfer' || row.plan) {
      row.type = row.statementDirection;
      row.account = this.account;
      row.destination = '';
      row.category = this.suggestCategory(row);
      row.fund = '';
      row.fundAmount = '';
    }
    row.plan = '';
    row.existing = '';
    row.allocate = false;
    row.description = '';
  }
  copySourceDescription(row: Row): void {
    row.description = row.sourceDescription;
  }
  selectPlan(row: Row): void {
    const plan =
      row.plans.find((p) => p.id === row.plan) ?? this.plans.find((p) => p.id === row.plan);
    if (!plan) return;
    row.description = plan.description;
    if (plan.category_id) row.category = plan.category_id;
  }
  selectExisting(row: Row): void {
    const fact =
      row.facts.find((p) => p.id === row.existing) ?? this.facts.find((p) => p.id === row.existing);
    if (!fact) return;
    const editing = this.draft === row;
    // Fetch the complete public journal fact, including both transfer accounts.
    if (editing) this.fetching.set(true);
    else this.busy.set(true);
    this.http
      .get<{
        type: Kind;
        occurred_on: string;
        account_id: string;
        destination_account_id: string | null;
        category_id: string | null;
        description: string | null;
        fund_id: string | null;
        fund_amount: string | null;
      }>(this.url('/operations/' + fact.id))
      .subscribe({
        next: (o) => {
          if (editing && this.draft !== row) return;
          row.type = o.type;
          row.date = o.occurred_on;
          row.account = o.account_id;
          row.destination = o.destination_account_id ?? '';
          row.category = o.category_id ?? '';
          row.description = o.description ?? '';
          row.allocate = false;
          row.fund = o.fund_id ?? '';
          row.fundAmount = o.fund_amount ?? '';
          if (editing) this.fetching.set(false);
          else this.busy.set(false);
        },
        error: (e) => {
          row.existing = '';
          if (!editing) this.fail(e);
          else if (row === this.draft) {
            this.fetching.set(false);
            this.modalError.set(() => apiErrorMessage(e, t('imports.error')));
          }
        },
      });
  }
  suggestCategory(row: Row): string {
    const candidates = [...row.facts, ...row.plans].filter((candidate) =>
      candidate.reasons?.includes('description'),
    );
    const ids = [
      ...new Set(
        candidates
          .map((c) => c.category_id)
          .filter((id) => this.categories().some((c) => c.id === id && c.type === row.type)),
      ),
    ];
    return ids.length === 1 ? (ids[0] ?? '') : '';
  }
  effects(): { name: string; amount: string }[] {
    const totals = new Map<string, bigint>();
    const add = (id: string, amount: bigint) => totals.set(id, (totals.get(id) ?? 0n) + amount);
    for (const row of this.selected()) {
      if (row.existing || !row.amount) continue;
      const [whole, fraction = ''] = row.amount.split('.');
      const units = BigInt(whole) * 10000n + BigInt(fraction.padEnd(4, '0'));
      add(row.account, row.type === 'income' ? units : -units);
      if (row.type === 'transfer') add(row.destination, units);
    }
    return [...totals].map(([id, units]) => {
      const absolute = units < 0n ? -units : units;
      return {
        name: this.accounts().find((a) => a.id === id)?.name ?? id,
        amount:
          (units < 0n ? '-' : '') +
          absolute / 10000n +
          '.' +
          (absolute % 10000n).toString().padStart(4, '0'),
      };
    });
  }
  visibleRows(): Row[] {
    return this.rows().filter(
      (row) =>
        !row.source_date ||
        ((!this.importPeriodStart || row.source_date >= this.importPeriodStart) &&
          (!this.importPeriodEnd || row.source_date <= this.importPeriodEnd)),
    );
  }
  excludedRowCount(): number {
    const visible = new Set(this.visibleRows().map((row) => row.row));
    return this.rows().filter((row) => row.source_date && !visible.has(row.row)).length;
  }
  completeImportPeriod(): { start: string; end: string } | null {
    const dates = this.sourceDates();
    return dates.length ? { start: dates[0], end: dates.at(-1)! } : null;
  }
  postingPeriod(): { start: string; end: string } | null {
    const dates = this.selected()
      .map((row) => row.date)
      .filter(Boolean)
      .sort();
    return dates.length ? { start: dates[0], end: dates.at(-1)! } : null;
  }
  hasPostingOutsideImportPeriod(): boolean {
    return this.selected().some(
      (row) =>
        !!row.date &&
        ((!!this.importPeriodStart && row.date < this.importPeriodStart) ||
          (!!this.importPeriodEnd && row.date > this.importPeriodEnd)),
    );
  }
  resetImportPeriod(): void {
    const dates = this.sourceDates();
    this.importPeriodStart = dates[0] ?? '';
    this.importPeriodEnd = dates.at(-1) ?? '';
    this.periodChanged();
  }
  selected(): Row[] {
    return this.visibleRows().filter((r) => r.action !== 'skip' && !r.imported_id);
  }
  postingOrder(): Row[] {
    return [...this.selected()].sort((left, right) =>
      left.date === right.date ? left.row - right.row : left.date.localeCompare(right.date),
    );
  }
  candidateOptions(row: Row, kind: 'plans' | 'facts'): EntityOption[] {
    return row[kind].map((candidate) => {
      const category = this.categories().find((item) => item.id === candidate.category_id)?.name;
      const reasons = this.reason(candidate);
      const amount = formatMoney(candidate.amount);
      const categoryLabel = category ?? t('imports.none');
      const localizedDate = formatTextDate(candidate.date);
      return {
        id: candidate.id,
        label: `${localizedDate} · ${candidate.description || t('imports.unnamedRow')}`,
        detail: `${amount} · ${categoryLabel} · ${reasons || t('imports.manual')}`,
        searchText: [
          candidate.date,
          localizedDate,
          candidate.description,
          candidate.amount,
          amount,
          categoryLabel,
          reasons,
        ].join(' '),
      };
    });
  }

  private refreshCandidates(row: Row): void {
    if (!row.date || row.date > this.today || !this.account || !row.amount) return;
    const editing = this.draft === row;
    if (editing) this.fetching.set(true);
    this.http
      .post<{ facts: Candidate[]; plans: Candidate[] }>(this.url('/imports/candidates'), {
        account_id: this.account,
        fact_date: row.date,
        direction: row.statementDirection,
        amount: row.amount,
        source_description: row.sourceDescription,
        window_days: row.windowDays,
      })
      .subscribe({
        next: (candidates) => {
          if (editing && this.draft !== row) return;
          if (editing) this.fetching.set(false);
          row.facts = candidates.facts;
          row.plans = candidates.plans;
          if (row.plan && !row.plans.some((candidate) => candidate.id === row.plan)) row.plan = '';
          if (row.existing && !row.facts.some((candidate) => candidate.id === row.existing)) {
            row.existing = '';
          }
          this.rows.set([...this.rows()]);
        },
        error: (error) => {
          if (!editing) this.fail(error);
          else if (this.draft === row) {
            this.fetching.set(false);
            row.plans = [];
            row.facts = [];
            row.plan = '';
            row.existing = '';
            this.modalError.set(() => apiErrorMessage(error, t('imports.error')));
          }
        },
      });
  }
  readonly motion = inject(UiMotion);
  readonly filters: ReviewFilter[] = ['all', 'pending', 'attention', 'selected'];

  readonly possibleDuplicate = possibleDuplicate;
  readonly sourceTotal = sourceTotal;
  readonly isPending = isPending;
  readonly modalError = localizedSignal();
  readonly fetching = signal(false);
  readonly consent = new Map<string, string>();
  draft: Row | null = null;
  filter: ReviewFilter = 'all';
  activeDay: string | null = null;
  cursor = 0;
  setupOpen = false;
  periodOpen = false;
  failedRow: number | null = null;

  get accountName() {
    return this.accounts().find((a) => a.id === this.account)?.name;
  }
  filterLabel(mode: ReviewFilter) {
    return t(
      (
        {
          all: 'imports.all',
          pending: 'imports.pending',
          selected: 'imports.selectedFilter',
          attention: 'imports.attention',
        } as const
      )[mode],
    );
  }
  get invalidPeriod() {
    return (
      !!this.importPeriodStart &&
      !!this.importPeriodEnd &&
      this.importPeriodStart > this.importPeriodEnd
    );
  }
  get currency() {
    return currencySymbol(this.baseCurrency());
  }

  private resetReview() {
    this.dismiss();
    this.activeDay = null;
    this.cursor = 0;
    this.filter = 'all';
    this.setupOpen = false;
    this.periodOpen = false;
    this.failedRow = null;
    this.consent.clear();
  }

  planGroups() {
    return groupByPlan(this.selected(), this.baseCurrency());
  }
  accepted(group: PlanGroup) {
    return group.compatible && this.consent.get(group.id) === group.signature;
  }
  approve(group: PlanGroup, checked: boolean) {
    if (checked && group.compatible) this.consent.set(group.id, group.signature);
    else this.consent.delete(group.id);
    if (this.failedRow === null) this.error.set(null);
  }
  periodChanged() {
    this.cursor = 0;
    this.revokeChangedGroups();
  }
  private revokeChangedGroups() {
    if (!this.consent.size) return;
    const groups = this.planGroups();
    for (const id of this.consent.keys()) {
      if (!groups.some((g) => g.id === id && this.accepted(g))) this.consent.delete(id);
    }
  }
  issue(row: Row) {
    if (row.imported_id || (row.skipped && row.action === 'skip')) return null;
    if (row.error) return 'imports.invalidRow';
    if (row.date_error) return 'imports.invalidSourceDate';
    if (row.currency && this.baseCurrency() && row.currency !== this.baseCurrency())
      return 'imports.currencyError';
    return missingField(row, this.today, this.baseCurrency());
  }
  review() {
    const scope = this.visibleRows();
    const groups = groupByPlan(scope, this.baseCurrency());
    const problems = new Set<number>();
    const groupFor = new Map<number, PlanGroup>();
    for (const group of groups) {
      for (const row of group.rows) {
        groupFor.set(row.row, group);
        if (!this.accepted(group)) problems.add(row.row);
      }
    }
    for (const row of scope) {
      if (this.issue(row) || this.failedRow === row.row) problems.add(row.row);
    }
    const view = reviewDays(scope, this.filter, this.activeDay, problems);
    const dayGroups = new Set<PlanGroup>();
    for (const row of view.day?.rows ?? []) {
      const group = groupFor.get(row.row);
      if (group) dayGroups.add(group);
    }
    const matches = reviewedPlans(scope);
    const suggestions = new Map(view.day?.rows.map((r) => [r.row, suggestedPlan(r, matches)]));
    return { ...view, groups, groupFor, dayGroups: [...dayGroups], problems, suggestions };
  }
  sourceTime(row: Row) {
    const column = this.mapping.source_date;
    if (column === null || !row.source_date) return '';
    const raw = row.raw[column]?.trim() ?? '';
    const text = raw.match(/[T ](\d{2}:\d{2})(?::\d{2})?$/);
    if (text) return text[1];
    // Excel serial dates store time as a fraction of a day. Ignore date-only cells.
    const fraction =
      this.file?.filename.toLowerCase().endsWith('.xlsx') && raw.match(/^\d+\.(\d{1,20})$/)?.[1];
    if (!fraction || !BigInt(fraction)) return '';
    const scale = 10n ** BigInt(fraction.length);
    const minutes = ((BigInt(fraction) * 86400n + scale / 2n) / scale / 60n) % 1440n;
    return String(minutes / 60n).padStart(2, '0') + ':' + String(minutes % 60n).padStart(2, '0');
  }
  weekday(date: string) {
    return new Intl.DateTimeFormat(locale(), { weekday: 'long', timeZone: 'UTC' }).format(
      new Date(date),
    );
  }
  rowLabel(row: Row, proposed?: Candidate) {
    if (row.imported_id) return t(row.imported_deleted ? 'imports.deleted' : 'imports.imported');
    if (row.skipped && row.action === 'skip') return t('imports.skipped');
    if (row.action === 'existing') return t('imports.existing') + ' · ' + row.description;
    const plan = row.plans.find((p) => p.id === row.plan);
    if (row.action === 'plan')
      return [
        t('imports.byPlan'),
        plan && formatTextDate(plan.date),
        plan?.description ?? row.description,
      ]
        .filter(Boolean)
        .join(' · ');
    const category = this.categories().find((c) => c.id === row.category);
    const parent = category?.parent_id
      ? this.categories().find((c) => c.id === category.parent_id)
      : null;
    const path = [parent?.name, category?.name].filter(Boolean).join(' → ');
    if (row.action === 'new')
      return [t('imports.new'), path, row.description].filter(Boolean).join(' · ');
    if (possibleDuplicate(row)) return t('imports.duplicateHint');

    if (proposed)
      return [
        t('imports.planHint'),
        proposed.description,
        formatTextDate(proposed.date),
        formatMoney(proposed.amount) + ' ' + this.currency,
      ].join(' · ');
    return path || t('imports.pending');
  }
  chooseDay(date: string) {
    this.activeDay = date;
    this.cursor = 0;
    this.focus('day-title');
  }
  showFilter(filter: ReviewFilter) {
    this.filter = filter;
    this.cursor = 0;
    this.focus('day-title');
  }
  focus(id: string) {
    requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (!target) return;
      if (id === 'day-title' || id.startsWith('review-')) {
        const active = document.querySelector<HTMLElement>(
          '.daily .rail button[aria-pressed=true]',
        );
        if (active?.parentElement) {
          const rail = active.parentElement;
          const offset = active.getBoundingClientRect().left - rail.getBoundingClientRect().left;
          if (offset < 0 || offset + active.offsetWidth > rail.clientWidth)
            rail.scrollLeft += offset;
        }
      }
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest' });
    });
  }
  goTo(row: Row) {
    this.activeDay = row.source_date ?? '';
    this.cursor = row.row;
    if (!this.review().day?.rows.includes(row)) this.filter = 'all';
    this.focus('review-' + row.row);
  }
  nextRow() {
    const view = this.review();
    const scoped = this.visibleRows();
    const ordered = reviewDays(scoped, 'all', null, view.problems).days.flatMap((day) => day.rows);
    const index = this.cursor
      ? ordered.findIndex((r) => r.row === this.cursor) + 1
      : ordered.findIndex((r) => (r.source_date ?? '') === view.day?.date);
    const next = [...ordered.slice(index), ...ordered.slice(0, index)].find((r) =>
      view.counts.attention ? view.problems.has(r.row) : isPending(r),
    );
    if (next) this.goTo(next);
  }
  showGroup(group: PlanGroup) {
    this.goTo(group.rows[0]);
    this.focus('merge-' + group.id);
  }
  edit(row: Row, action?: string) {
    if (this.busy()) return;
    this.modalError.set(null);
    this.draft = { ...row };
    if (!action && isPending(row) && !row.error) action = 'new';
    if (action && action !== row.action) {
      this.draft.action = action;
      this.changeAction(this.draft);
    }
  }
  dismiss() {
    this.draft = null;
    this.modalError.set(null);
    this.fetching.set(false);
  }
  quick(row: Row, action: 'skip' | 'undo' | 'new' | 'plan') {
    if (this.busy() || row.imported_id) return;
    const copy = {
      ...row,
      action: action === 'undo' ? 'skip' : action,
      skipped: action === 'skip',
    };
    this.changeAction(copy);
    if (action === 'plan') {
      const plan = suggestedPlan(row, reviewedPlans(this.visibleRows()));
      if (!plan) return this.edit(row, 'plan');
      copy.plan = plan.id;
      this.selectPlan(copy);
    }
    if (
      missingField(copy, this.today, this.baseCurrency()) ||
      (action === 'new' && possibleDuplicate(row))
    ) {
      this.draft = copy;
      this.modalError.set(null);
      return;
    }
    this.applyRow(copy);
  }
  saveDraft(row: Row) {
    if (this.fetching() || this.busy() || row.imported_id) return;
    const invalid = missingField(row, this.today, this.baseCurrency());
    if (invalid) {
      this.modalError.set(() => t(invalid));
      const selector =
        invalid === 'imports.chooseCategory'
          ? '.category-candidate input'
          : invalid === 'imports.choosePlan'
            ? '.plan-candidate input'
            : invalid === 'imports.chooseFact'
              ? '.existing-candidate input'
              : invalid === 'imports.invalidSourceDate'
                ? 'input[type=date]'
                : 'select';
      document.querySelector<HTMLElement>('.review-dialog ' + selector)?.focus();
      return;
    }
    this.dismiss();
    this.applyRow({ ...row, skipped: row.action === 'skip' });
  }
  private applyRow(row: Row) {
    if (this.failedRow === null || this.failedRow === row.row) {
      this.error.set(null);
      this.failedRow = null;
    }
    this.cursor = row.row;
    this.activeDay = row.source_date ?? '';
    this.rows.update((rows) => rows.map((r) => (r.row === row.row ? row : r)));
    this.revokeChangedGroups();
    const current = this.review().day;
    const focus = current?.rows.find((r) => r.row >= row.row) ?? current?.rows[0];
    this.focus(focus ? 'review-' + focus.row : 'review-tools');
  }
  planDescription(id: string): string {
    const member = this.rows().find((r) => r.plan === id && !r.imported_id);
    return (
      member?.plans.find((plan) => plan.id === id)?.description ??
      this.plans.find((plan) => plan.id === id)?.description ??
      ''
    );
  }
  groupRowNumbers(rows: Row[]): string {
    return rows.map((row) => row.row).join(', ');
  }
  reason(candidate: Candidate): string {
    return (candidate.reasons ?? [])
      .map((r) =>
        r === 'amount'
          ? t('imports.reasonAmount')
          : r === 'date'
            ? t('imports.reasonDate')
            : t('imports.reasonDescription'),
      )
      .join(', ');
  }
  submit(): void {
    const selected = this.postingOrder();
    if (this.busy() || !this.file || !selected.length) return;
    if (this.invalidPeriod) {
      this.error.set(() => t('imports.periodError'));
      this.focus('import-error');
      return;
    }
    if (selected.length > 200) {
      this.error.set(() => t('imports.selectionLimit'));
      this.focus('import-error');
      return;
    }
    const invalid = selected.find((r) => missingField(r, this.today, this.baseCurrency()));
    if (invalid) {
      this.error.set(() =>
        t(missingField(invalid, this.today, this.baseCurrency()) ?? 'imports.missing'),
      );
      this.goTo(invalid);
      return;
    }
    const groups = this.planGroups();
    const unresolved = groups.find((g) => !this.accepted(g));
    if (unresolved) {
      this.error.set(() => unresolved.problem || t('imports.consentNeeded'));
      this.showGroup(unresolved);
      return;
    }
    this.failedRow = null;
    this.busy.set(true);
    this.error.set(null);
    const decisions = selected.map((r) => ({
      row: r.row,
      statement_account_id: r.type === 'transfer' ? this.account : r.account,
      action: r.action,
      operation: {
        type: r.type,
        occurred_on: r.date,
        amount: r.amount,
        description: r.description,
        account_id: r.account,
        destination_account_id: r.type === 'transfer' ? r.destination : null,
        category_id: r.type === 'transfer' ? null : r.category,
        fund_id: r.type !== 'income' && r.fund ? r.fund : null,
        fund_amount: r.type === 'transfer' && r.fund ? decimalPayload(r.fundAmount) : null,
      },
      occurrence_id: r.action === 'plan' ? r.plan : null,
      occurrence_version:
        r.action === 'plan'
          ? (r.plans.find((p) => p.id === r.plan) ?? this.plans.find((p) => p.id === r.plan))
              ?.version
          : null,
      existing_id: r.existing || null,
      existing_version: r.existing
        ? (r.facts.find((p) => p.id === r.existing) ?? this.facts.find((p) => p.id === r.existing))
            ?.version
        : null,
      allocate_to_funds: r.allocate,
    }));
    this.http
      .post<{ results: { row: number; operation_id: string }[] }>(this.url('/imports/commit'), {
        ...this.file,
        mapping: this.mapping,
        decisions,
        merge_plan_rows: groups.map((g) => g.rows.map((r) => r.row)),
      })
      .subscribe({
        next: (v) => {
          this.results.set(v.results);
          this.focus('posted-results');
          this.consent.clear();
          this.filter = 'all';
          const completed = new Map(v.results.map((result) => [result.row, result.operation_id]));
          const closed = new Set(
            selected.filter((r) => completed.has(r.row) && r.plan).map((r) => r.plan),
          );
          this.plans = this.plans.filter((p) => !closed.has(p.id));
          this.rows.update((rows) =>
            rows.map((r) => {
              const operation = completed.get(r.row);
              if (operation) return { ...r, imported_id: operation };
              if (!closed.size || r.imported_id) return r;
              return {
                ...r,
                plans: r.plans.filter((p) => !closed.has(p.id)),
                plan: closed.has(r.plan) ? '' : r.plan,
              };
            }),
          );
          this.busy.set(false);
        },
        error: (e) => {
          this.fail(e);
          const failed = selected.find((r) => r.row === e.error?.detail?.row);
          if (failed) {
            this.failedRow = failed.row;
            this.goTo(failed);
          } else this.focus('import-error');
        },
      });
  }
  postedOperations() {
    const links = new Map<string, number[]>();
    for (const result of this.results()) {
      if (!links.has(result.operation_id)) links.set(result.operation_id, []);
      links.get(result.operation_id)!.push(result.row);
    }
    return [...links].map(([id, rows]) => ({ id, rows }));
  }
  private sourceDates(): string[] {
    return this.rows()
      .map((row) => row.source_date)
      .filter((date): date is string => Boolean(date))
      .sort();
  }
}
