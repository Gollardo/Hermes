// Three disposable directories on /calendar?variant=A|B|C. A also supports &group=frequency.
import { NgTemplateOutlet } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { locale, t } from '../../i18n/i18n';
import { DateTextPipe } from '../../shared/date-text.pipe';
import { ModalFocus } from '../../shared/modal-focus';
import { MoneyPipe } from '../../shared/money.pipe';
import { PrototypeSwitcher } from '../../shared/prototype-switcher';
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
  selector: 'app-rules-prototype',
  imports: [DateTextPipe, MoneyPipe, ModalFocus, NgTemplateOutlet, PrototypeSwitcher],
  templateUrl: './rules-prototype.html',
  styleUrl: './rules-prototype.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RulesPrototype implements AfterViewInit {
  readonly rules = input.required<Row[]>();
  readonly today = input.required<string>();
  readonly currency = input.required<string>();
  readonly createRule = output<void>();
  readonly editRule = output<RecurringRule>();
  readonly changeStatus = output<RecurringRule>();
  readonly t = t;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly variants = ['A', 'B', 'C'] as const;
  readonly variant = signal(
    this.variants.find((v) => v === this.route.snapshot.queryParamMap.get('variant')) ?? 'A',
  );
  readonly byFrequency = signal(this.route.snapshot.queryParamMap.get('group') === 'frequency');
  readonly groupedList = computed(() => this.variant() === 'A' && this.byFrequency());
  private readonly preferredFrequency = signal<RecurringRule['frequency']>('monthly');
  readonly activeGroup = computed(
    () => this.groups().find((group) => group.id === this.preferredFrequency()) ?? this.groups()[0],
  );
  private flatPage = 0;
  readonly variantLabel = computed(() =>
    this.groupedList()
      ? t('rulesDemo.combined')
      : t(
          ({ A: 'rulesDemo.rows', B: 'rulesDemo.groups', C: 'rulesDemo.accounts' } as const)[
            this.variant()
          ],
        ),
  );
  readonly statuses = ['active', 'off', 'ended'] as const;
  readonly status = signal<Status>('active');
  readonly query = signal('');
  readonly currentPage = signal(0);
  readonly expanded = signal('');
  readonly account = signal('');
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
        ({ active: 'rulesDemo.active', off: 'rulesDemo.off', ended: 'rulesDemo.ended' } as const)[
          id
        ],
      ),
      items: this.matching().filter((r) => this.state(r) === id),
    })),
  );
  readonly visible = computed(() => this.buckets().find((b) => b.id === this.status())!.items);
  readonly accounts = computed(() =>
    [...new Map(this.visible().map((r) => [r.account_id, r.account_name]))].map(([id, name]) => ({
      id,
      name,
      items: this.visible().filter((r) => r.account_id === id),
    })),
  );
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
    if (this.groupedList()) return this.activeGroup()?.items ?? [];
    if (this.variant() === 'B')
      return this.groups().find((g) => g.id === this.expanded())?.items ?? [];
    if (this.variant() === 'C')
      return this.accounts().find((g) => g.id === this.account())?.items ?? [];
    return this.visible();
  });
  readonly page = computed(() =>
    Math.min(this.currentPage(), Math.max(0, Math.ceil(this.source().length / this.pageSize) - 1)),
  );
  readonly start = computed(() => this.page() * this.pageSize);
  readonly rows = computed(() => this.source().slice(this.start(), this.start() + this.pageSize));

  ngAfterViewInit() {
    this.scrollToList();
  }
  private scrollToList() {
    requestAnimationFrame(() => this.host.nativeElement.scrollIntoView({ block: 'start' }));
  }
  state(r: RecurringRule): Status {
    return !r.active ? 'off' : r.end_on && r.end_on < this.today() ? 'ended' : 'active';
  }
  day(r: Row) {
    if (r.frequency === 'monthly') return t('rulesDemo.day', { day: Number(r.start_on.slice(-2)) });
    if (r.frequency === 'yearly')
      return new Intl.DateTimeFormat(locale(), {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(r.start_on));
    return '';
  }
  step(direction: number) {
    const variant = this.variants[(this.variants.indexOf(this.variant()) + direction + 3) % 3];
    this.variant.set(variant);
    this.currentPage.set(0);
    this.flatPage = 0;
    this.openMatches();
    void this.updateUrl().then(() => this.scrollToList());
  }
  private updateUrl() {
    return this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { variant: this.variant(), group: this.groupedList() ? 'frequency' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  toggleFrequency() {
    if (!this.byFrequency()) this.flatPage = this.page();
    this.byFrequency.update((on) => !on);
    this.currentPage.set(this.byFrequency() ? 0 : this.flatPage);
    void this.updateUrl();
  }
  selectFrequency(frequency: RecurringRule['frequency']) {
    this.preferredFrequency.set(frequency);
    this.currentPage.set(0);
  }
  choose(status: Status) {
    this.status.set(status);
    this.flatPage = 0;
    this.currentPage.set(0);
    this.openMatches();
  }
  search(value: string) {
    this.query.set(value);
    this.notice.set(null);
    this.choose(this.status());
  }
  private openMatches() {
    const searching = !!this.query().trim();
    this.expanded.set(searching ? (this.groups()[0]?.id ?? '') : '');
    this.account.set(searching ? (this.accounts()[0]?.id ?? '') : '');
  }
  toggleGroup(id: string) {
    const target = this.variant() === 'B' ? this.expanded : this.account;
    target.set(target() === id ? '' : id);
    this.currentPage.set(0);
    if (target()) this.scrollToList();
  }
  turn(delta: number) {
    this.currentPage.set(this.page() + delta);
    requestAnimationFrame(() =>
      this.host.nativeElement.querySelector<HTMLElement>('.rule-row button')?.focus(),
    );
  }
  apply(r: Row) {
    this.reviewing.set(null);
    this.changeStatus.emit({ ...r, active: !r.active, version: r.version + 1 });
  }
  saved(rule: RecurringRule, created: boolean) {
    const previous = this.rules().find((r) => r.id === rule.id);
    const moved = previous && this.state(previous) !== this.state(rule);
    if (created) {
      this.query.set('');
      this.status.set(this.state(rule));
      this.expanded.set(rule.frequency);
      this.account.set(rule.account_id);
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
    this.expanded.set(r.frequency);
    this.account.set(r.account_id);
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
      row?.scrollIntoView({ block: 'center' });
    });
  }
}
