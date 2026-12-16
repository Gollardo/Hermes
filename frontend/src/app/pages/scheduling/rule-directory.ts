import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { locale, t } from '../../i18n/i18n';
import { DateTextPipe } from '../../shared/date-text.pipe';
import { ModalFocus } from '../../shared/modal-focus';
import { MoneyPipe } from '../../shared/money.pipe';
import type { RecurringRule } from './scheduling';

type Row = RecurringRule & {
  title: string;
  cadence: string;
  kind: string;
  offset: string;
  overdueDates: string[];
};
type Status = 'active' | 'off' | 'ended';

@Component({
  selector: 'app-rule-directory',
  imports: [DateTextPipe, MoneyPipe, ModalFocus, NgTemplateOutlet],
  templateUrl: './rule-directory.html',
  styleUrl: './rule-directory.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RuleDirectory {
  readonly rules = input<Row[]>([]);
  readonly today = input.required<string>();
  readonly currency = input.required<string>();
  readonly createRule = output<void>();
  readonly editRule = output<RecurringRule>();
  readonly changeStatus = output<RecurringRule>();
  readonly t = t;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly byFrequency = signal(false);
  readonly saving = input.required<boolean>();
  private readonly preferredFrequency = signal<RecurringRule['frequency']>('monthly');
  readonly activeGroup = computed(
    () => this.groups().find((group) => group.id === this.preferredFrequency()) ?? this.groups()[0],
  );
  private flatPage = 0;
  readonly statuses = ['active', 'off', 'ended'] as const;
  readonly status = signal<Status>('active');
  readonly query = signal('');
  readonly currentPage = signal(0);
  readonly pageSize = 6;
  readonly reviewing = signal<Row | null>(null);
  readonly notice = signal<string | null>(null);
  readonly matching = computed(() => {
    const terms = this.query().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return this.rules().filter((r) => {
      const text = [
        r.title,
        r.account_name,
        r.destination_account_name,
        r.category_name,
        r.cadence,
        r.kind,
      ]
        .join(' ')
        .toLocaleLowerCase();
      return terms.every((term) => text.includes(term));
    });
  });
  readonly buckets = computed(() =>
    this.statuses.map((id) => ({
      id,
      label: t(
        ({ active: 'ruleList.active', off: 'ruleList.off', ended: 'ruleList.ended' } as const)[id],
      ),
      items: this.matching().filter((r) => this.state(r) === id),
    })),
  );
  readonly visible = computed(() => this.buckets().find((b) => b.id === this.status())!.items);
  readonly groups = computed(() =>
    (['monthly', 'weekly', 'daily', 'yearly'] as const)
      .map((id) => ({
        id,
        name: t(
          (
            {
              monthly: 'scheduling.monthly',
              weekly: 'scheduling.weekly',
              daily: 'scheduling.daily',
              yearly: 'scheduling.yearly',
            } as const
          )[id],
        ),
        items: this.visible().filter((r) => r.frequency === id),
      }))
      .filter((g) => g.items.length),
  );
  readonly source = computed(() => {
    if (this.byFrequency()) return this.activeGroup()?.items ?? [];
    return this.visible();
  });
  readonly page = computed(() =>
    Math.min(this.currentPage(), Math.max(0, Math.ceil(this.source().length / this.pageSize) - 1)),
  );
  readonly start = computed(() => this.page() * this.pageSize);
  readonly rows = computed(() => this.source().slice(this.start(), this.start() + this.pageSize));

  state(r: RecurringRule): Status {
    return !r.active ? 'off' : r.end_on && r.end_on < this.today() ? 'ended' : 'active';
  }
  day(r: Row) {
    if (r.frequency === 'monthly') return t('ruleList.day', { day: Number(r.start_on.slice(-2)) });
    if (r.frequency === 'yearly')
      return new Intl.DateTimeFormat(locale(), {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(r.start_on));
    return '';
  }
  toggleFrequency() {
    if (!this.byFrequency()) this.flatPage = this.page();
    this.byFrequency.update((on) => !on);
    this.currentPage.set(this.byFrequency() ? 0 : this.flatPage);
  }
  selectFrequency(frequency: RecurringRule['frequency']) {
    this.preferredFrequency.set(frequency);
    this.currentPage.set(0);
  }
  choose(status: Status) {
    this.status.set(status);
    this.flatPage = 0;
    this.currentPage.set(0);
  }
  search(value: string) {
    this.query.set(value);
    this.notice.set(null);
    this.choose(this.status());
  }
  turn(delta: number) {
    this.currentPage.set(this.page() + delta);
    requestAnimationFrame(() =>
      this.host.nativeElement.querySelector<HTMLElement>('.rule-row button')?.focus(),
    );
  }
  apply(r: Row) {
    this.reviewing.set(null);
    this.changeStatus.emit(r);
  }
  saved(rule: RecurringRule, created: boolean) {
    const previous = this.rules().find((r) => r.id === rule.id);
    const moved = previous && this.state(previous) !== this.state(rule);
    if (created) {
      this.query.set('');
      this.status.set(this.state(rule));
      this.flatPage = 0;
      this.selectFrequency(rule.frequency);
    }
    this.notice.set(rule.id);
    requestAnimationFrame(() => {
      const row = this.host.nativeElement.querySelector<HTMLElement>(
        '[data-rule="' + rule.id + '"] .edit',
      );
      if (created || moved || !row)
        this.host.nativeElement.querySelector<HTMLElement>('.notice')?.focus();
      else row.focus({ preventScroll: true });
    });
  }
  readonly updated = computed(() => this.rules().find((r) => r.id === this.notice()));
  reveal(r: Row) {
    if (!this.matching().some((item) => item.id === r.id)) this.query.set('');
    this.status.set(this.state(r));
    this.preferredFrequency.set(r.frequency);
    this.flatPage = Math.floor(
      this.visible().findIndex((item) => item.id === r.id) / this.pageSize,
    );
    this.currentPage.set(
      Math.floor(this.source().findIndex((item) => item.id === r.id) / this.pageSize),
    );
    this.notice.set(null);
    requestAnimationFrame(() => {
      const row = this.host.nativeElement.querySelector<HTMLElement>(
        '[data-rule="' + r.id + '"] .edit',
      );
      row?.focus();
      row?.scrollIntoView?.({ block: 'center' });
    });
  }
}
