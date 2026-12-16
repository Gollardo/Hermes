// Three disposable backlog reviews on the existing /calendar?variant=A|B|C route.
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
import { ActivatedRoute, Router } from '@angular/router';
import { locale, t } from '../../i18n/i18n';
import { ModalFocus } from '../../shared/modal-focus';
import { MoneyPipe } from '../../shared/money.pipe';
import { PrototypeSwitcher } from '../../shared/prototype-switcher';
import type { ScheduledOccurrence as Item } from './calendar-day-dialog';

@Component({
  selector: 'app-catchup-prototype',
  imports: [
    DecimalInput,
    DateTextPipe,
    ReactiveFormsModule,
    MoneyPipe,
    ModalFocus,
    NgTemplateOutlet,
    PrototypeSwitcher,
  ],
  templateUrl: './catchup-prototype.html',
  styleUrls: [
    './catchup-prototype.css',
    './catchup-prototype-dialog.css',
    './catchup-prototype-editor.css',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatchupPrototype {
  readonly items = input.required<Item[]>();
  readonly cancelledCount = input.required<number>();
  readonly cancelled = output<string[]>();
  readonly showToday = output<void>();
  readonly todayIso = input.required<string>();
  readonly changed = output<Item>();
  readonly editor = signal<Item | null>(null);
  readonly amount = new FormControl('', { nonNullable: true });
  readonly due = signal('');
  readonly factDate = signal('');
  readonly paid = signal(false);
  readonly attempted = signal(false);
  readonly result = signal<{ item: Item; date: string } | null>(null);
  readonly nextDate = computed(() => {
    const next = new Date(this.todayIso());
    next.setUTCDate(next.getUTCDate() + 1);
    return next.toISOString().slice(0, 10);
  });

  edit(item: Item, move = false) {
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
    const oneOff = item.source_kind === 'one_off';
    const revised: Item = {
      ...item,
      amount,
      due_on: moved ? date : item.due_on,
      scheduled_on: moved && oneOff ? date : item.scheduled_on,
      status: this.paid() ? 'confirmed' : moved ? (oneOff ? 'pending' : 'postponed') : item.status,
      manually_modified: true,
      overdue: !this.paid() && date < this.todayIso(),
      ...(this.paid() ? { demoFactDate: date } : {}),
    };
    this.selected.update((ids) => ids.filter((id) => id !== item.id));
    if (revised.overdue) this.focusDate.set(date);
    this.changed.emit(revised);
    this.result.set({ item: revised, date });
    this.editor.set(null);
  }

  readonly t = t;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly directoryDemo = !!document.querySelector(
    'meta[name="hermes-calendar-demo"][content="rules"]',
  );
  readonly variants = ['A', 'B', 'C'] as const;
  readonly variant = signal(
    this.directoryDemo
      ? 'B'
      : (this.variants.find((key) => key === this.route.snapshot.queryParamMap.get('variant')) ??
          'A'),
  );
  readonly label = computed(() =>
    t(({ A: 'demo.list', B: 'demo.days', C: 'demo.week' } as const)[this.variant()]),
  );
  readonly today = computed(() => this.items().filter((item) => !item.overdue));
  readonly past = computed(() => this.items().filter((item) => item.overdue));
  readonly selected = signal<string[]>([]);
  readonly picked = computed(() => this.past().filter((item) => this.selected().includes(item.id)));
  readonly days = computed(() =>
    [...new Set(this.past().map((item) => item.due_on))].map((iso) => ({
      iso,
      rows: this.past().filter((item) => item.due_on === iso),
    })),
  );
  readonly groups = computed(() => {
    const groups = new Map<string, Item[]>();
    for (const item of this.past()) {
      const key = [
        item.rule_id ?? item.id,
        item.amount,
        item.status === 'postponed' ? item.id : '',
      ].join('/');
      const group = groups.get(key) ?? [];
      group.push(item);
      groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => b.length - a.length);
  });
  readonly focusDate = signal('');
  readonly day = computed(
    () => this.days().find((day) => day.iso === this.focusDate()) ?? this.days()[0],
  );
  readonly collapsed = signal(false);
  readonly weekOpen = signal(false);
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

  switchView(direction: number) {
    const variant = this.variants[(this.variants.indexOf(this.variant()) + direction + 3) % 3];
    this.variant.set(variant);
    this.collapsed.set(false);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { variant },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  count(items: Item[]) {
    return items.filter((row) => this.selected().includes(row.id)).length;
  }
  toggle(items: Item[]) {
    const ids = new Set(this.selected());
    const all = this.count(items) === items.length;
    for (const item of items) {
      if (all) ids.delete(item.id);
      else ids.add(item.id);
    }
    this.selected.set([...ids]);
  }
  inspect(items: Item[]) {
    this.review.set(items);
    if (this.weekOpen())
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('.final .secondary')?.focus(),
      );
  }
  back() {
    if (this.review().length) {
      this.review.set([]);
      if (this.weekOpen())
        requestAnimationFrame(() =>
          document.querySelector<HTMLElement>('.week-body .inspect')?.focus(),
        );
    } else this.weekOpen.set(false);
  }
  apply() {
    this.result.set(null);
    const ids = this.review().map((item) => item.id);
    const remaining = this.past().filter((row) => !ids.includes(row.id));
    const current = this.day()?.iso;
    this.focusDate.set(remaining.find((row) => row.due_on >= current)?.due_on ?? '');
    this.selected.update((values) => values.filter((id) => !ids.includes(id)));
    this.cancelled.emit(ids);
    this.review.set([]);
    this.weekOpen.set(false);
    requestAnimationFrame(() =>
      document.getElementById('catchup-result')?.focus({ preventScroll: true }),
    );
  }
}
