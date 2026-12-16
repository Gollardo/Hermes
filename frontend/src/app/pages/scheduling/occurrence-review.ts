import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DecimalInput, moneyExpressionPayload } from '../../shared/decimal-input';
import { DateTextPipe } from '../../shared/date-text.pipe';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from '../../core/api-error';
import { environment } from '../../../environments/environment';
import { localizedSignal } from '../../i18n/i18n';
import { signedDays } from './schedule-labels';
import type { RecurringRule } from './scheduling';
interface ActionResult {
  series_shift_applied?: boolean;
  shift_days: number;
  shifted_occurrences: number;
  preserved_occurrences: number;
}

import { locale, t } from '../../i18n/i18n';
import { ModalFocus } from '../../shared/modal-focus';
import { MoneyPipe } from '../../shared/money.pipe';

import type { ScheduledOccurrence as Item } from './calendar-day-dialog';

@Component({
  selector: 'app-occurrence-review',
  imports: [
    DecimalInput,
    DateTextPipe,
    ReactiveFormsModule,
    MoneyPipe,
    ModalFocus,
    NgTemplateOutlet,
  ],
  templateUrl: './occurrence-review.html',
  styleUrls: [
    './occurrence-review.css',
    './occurrence-review-dialog.css',
    './occurrence-review-editor.css',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OccurrenceReview {
  readonly items = input.required<Item[]>();
  readonly refresh = output<boolean>();
  readonly currency = input.required<string>();
  readonly rules = input.required<RecurringRule[]>();
  readonly details = output<Item>();
  readonly loading = input.required<boolean>();
  private readonly http = inject(HttpClient);
  readonly busy = signal(false);
  readonly error = localizedSignal();
  readonly notice = localizedSignal();
  readonly todayIso = input.required<string>();

  readonly editor = signal<Item | null>(null);
  readonly amount = new FormControl('', { nonNullable: true });
  readonly due = signal('');
  readonly factDate = signal('');
  readonly paid = signal(false);
  readonly attempted = signal(false);

  readonly nextDate = computed(() => {
    const next = new Date(this.todayIso());
    next.setUTCDate(next.getUTCDate() + 1);
    return next.toISOString().slice(0, 10);
  });

  edit(item: Item, move = false) {
    this.error.set(null);
    this.paid.set(false);
    this.due.set(item.due_on);
    this.factDate.set(item.due_on < this.todayIso() ? item.due_on : this.todayIso());
    this.amount.reset(item.amount);
    this.attempted.set(false);
    this.editor.set(item);
    requestAnimationFrame(() => {
      if (move) document.getElementById('plan-date')?.focus();
      else {
        const input = document.getElementById('plan-amount') as HTMLInputElement | null;
        input?.focus();
        input?.select();
      }
    });
  }

  validAmount() {
    const value = moneyExpressionPayload(this.amount.value);
    return value && !value.startsWith('-') && /[1-9]/.test(value) ? value : null;
  }

  save(item: Item) {
    const amount = this.validAmount();
    const date = this.paid() ? this.factDate() : this.due();
    this.attempted.set(true);
    if (!amount || !date || (this.paid() && date > this.todayIso())) {
      document.getElementById(!amount ? 'plan-amount' : 'plan-date')?.focus();
      return;
    }
    const moved = !this.paid() && date !== item.due_on;
    const rule = this.ruleFor(item);
    if (!this.paid() && !moved && this.sameAmount(item)) return;
    const payload = this.paid()
      ? { version: item.version, amount, occurred_on: date }
      : {
          version: item.version,
          due_on: date,
          ...(!this.sameAmount(item) ? { amount } : {}),
          ...(moved && rule?.shift_future_on_postpone ? { rule_version: rule.version } : {}),
        };
    this.submit([item], this.paid() ? 'confirm' : 'postpone', payload, date);
  }
  sameAmount(item: Item) {
    const amount = this.validAmount();
    return (
      !!amount && /^0(?:[.]0+)?$/.test(moneyExpressionPayload(amount + '-' + item.amount) ?? '')
    );
  }
  ruleFor(item: Item) {
    return this.rules().find((r) => r.id === item.rule_id);
  }
  shiftHint(item: Item) {
    if (!this.ruleFor(item)?.shift_future_on_postpone || !this.due() || this.due() === item.due_on)
      return null;
    const shift = (Date.parse(this.due()) - Date.parse(item.due_on)) / 86400000;
    return t('scheduling.theCurrentDateAndFollowingUntouchedEvents', { p0: signedDays(shift) });
  }
  title(item: Item) {
    return (
      item.description?.trim() ||
      item.category_name ||
      t(
        (
          {
            expense: 'operation-create-menu.expense',
            income: 'operation-create-menu.income',
            transfer: 'operation-create-menu.transfer',
          } as const
        )[item.type],
      )
    );
  }
  account(item: Item) {
    return item.destination_account_name
      ? item.account_name + ' → ' + item.destination_account_name
      : item.account_name;
  }
  readonly t = t;
  readonly today = computed(() => this.items().filter((item) => item.due_on === this.todayIso()));
  readonly past = computed(() => this.items().filter((item) => item.overdue));
  readonly selected = signal(new Map<string, number>());
  readonly picked = computed(() => this.past().filter((item) => this.chosen(item)));
  chosen(item: Item) {
    return this.selected().get(item.id) === item.version;
  }
  readonly days = computed(() => {
    const groups = new Map<string, Item[]>();
    for (const item of this.past()) {
      const rows = groups.get(item.due_on) ?? [];
      rows.push(item);
      groups.set(item.due_on, rows);
    }
    return Array.from(groups, ([iso, rows]) => ({ iso, rows })).sort((a, b) =>
      a.iso.localeCompare(b.iso),
    );
  });
  readonly focusDate = signal('');
  readonly day = computed(
    () => this.days().find((day) => day.iso === this.focusDate()) ?? this.days()[0],
  );
  readonly collapsed = signal(false);

  readonly review = signal<Item[]>([]);
  readonly range = computed(() => {
    const first = this.days()[0]?.iso;
    const last = this.days().at(-1)?.iso;
    return first && last
      ? new Intl.DateTimeFormat(locale(), {
          day: 'numeric',
          month: 'long',
          timeZone: 'UTC',
        }).formatRange(new Date(first), new Date(last))
      : '';
  });

  date(iso: string, mode: 'date' | 'weekday' | 'short' = 'date') {
    const parts: Intl.DateTimeFormatOptions =
      mode === 'weekday'
        ? { weekday: 'short' }
        : mode === 'short'
          ? { day: 'numeric', month: 'short' }
          : { day: 'numeric', month: 'long' };
    return new Intl.DateTimeFormat(locale(), { ...parts, timeZone: 'UTC' }).format(new Date(iso));
  }

  count(items: Item[]) {
    return items.filter((item) => this.chosen(item)).length;
  }
  toggle(items: Item[]) {
    const selected = new Map(this.picked().map((item) => [item.id, item.version]));
    const all = this.count(items) === items.length;
    for (const item of items) {
      if (all) selected.delete(item.id);
      else selected.set(item.id, item.version);
    }
    this.selected.set(selected);
  }
  clear() {
    this.selected.set(new Map());
  }
  inspect(items: Item[]) {
    if (this.busy() || this.loading() || !items.length) return;
    this.error.set(null);
    this.editor.set(null);
    this.review.set(items);
  }
  back() {
    if (this.busy()) return;
    this.editor.set(null);
    this.review.set([]);
    this.error.set(null);
  }
  apply() {
    const items = this.review();
    if (!items.length || items.length > 5000) return;
    if (items.length === 1 && !items[0].overdue) {
      this.submit(items, 'cancel', { version: items[0].version });
    } else {
      this.submit(items, 'cancel-overdue', {
        items: items.map(({ id, version }) => ({ id, version })),
      });
    }
  }
  private submit(
    items: Item[],
    action: 'confirm' | 'postpone' | 'cancel' | 'cancel-overdue',
    body: object,
    date?: string,
  ) {
    if (this.busy() || this.loading()) return;
    const item = items[0];
    const path = action === 'cancel-overdue' ? action : item.id + '/' + action;
    this.busy.set(true);
    this.notice.set(null);
    this.error.set(null);
    this.http
      .post<ActionResult | null>(environment.apiBaseUrl + '/scheduling/occurrences/' + path, body)
      .subscribe({
        next: (result) => {
          this.busy.set(false);
          const remaining = new Map(this.selected());
          for (const row of items) remaining.delete(row.id);
          this.selected.set(remaining);
          this.back();
          if (action === 'postpone' && date && date < this.todayIso()) this.focusDate.set(date);
          this.notice.set(() =>
            result?.series_shift_applied
              ? t('scheduling.seriesShiftedByP0FollowingEventsUpdated', {
                  p0: signedDays(result.shift_days),
                  p1: result.shifted_occurrences,
                  p2: result.preserved_occurrences,
                })
              : action === 'postpone'
                ? t('review.saved') + ' · ' + this.title(item)
                : action === 'confirm'
                  ? t('review.recorded') + ' · ' + this.title(item)
                  : t('review.cancelled', { n: items.length }),
          );
          this.refresh.emit(action === 'postpone');
        },
        error: (error: HttpErrorResponse) => {
          this.busy.set(false);
          if (
            (error.status === 409 &&
              (action === 'cancel-overdue' ||
                error.error?.detail?.code === 'scheduling_conflict')) ||
            error.status === 404 ||
            !error.status
          ) {
            this.back();
            this.clear();
            this.notice.set(() => t(error.status ? 'review.changed' : 'review.unknown'));
            this.refresh.emit(true);
            return;
          }
          this.error.set(() =>
            apiErrorMessage(
              error,
              t(
                action === 'postpone'
                  ? 'scheduling.couldNotPostponeThePlannedOperation'
                  : action === 'confirm'
                    ? 'scheduling.couldNotConfirmThePlannedOperation'
                    : 'scheduling.couldNotCancelThePlannedOperation',
              ),
            ),
          );
        },
      });
  }
}
