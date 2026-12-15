// Three disposable backlog reviews on the existing /calendar?variant=A|B|C route.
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
  imports: [MoneyPipe, ModalFocus, NgTemplateOutlet, PrototypeSwitcher],
  templateUrl: './catchup-prototype.html',
  styleUrls: ['./catchup-prototype.css', './catchup-prototype-dialog.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatchupPrototype {
  readonly items = input.required<Item[]>();
  readonly cancelledCount = input.required<number>();
  readonly cancelled = output<string[]>();
  readonly showToday = output<void>();
  readonly t = t;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly variants = ['A', 'B', 'C'] as const;
  readonly variant = signal(
    this.variants.find((key) => key === this.route.snapshot.queryParamMap.get('variant')) ?? 'A',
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
      const key = item.rule_id ?? item.id;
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
