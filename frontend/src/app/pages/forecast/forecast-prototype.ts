// Three disposable ways to inspect one forecast at /forecast?variant=A|B|C.
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { extendExample } from './forecast-prototype-period';
import { environment } from '../../../environments/environment';
import { locale, t } from '../../i18n/i18n';
import { formatMoney } from '../../shared/money.pipe';
import { PrototypeSwitcher } from '../../shared/prototype-switcher';
import {
  buildForecastViewModel,
  compareDecimal,
  subtractDecimal,
  ForecastDataset,
  ForecastPoint,
} from './forecast-view-model';

const variants = ['A', 'B', 'C'] as const;
@Component({
  selector: 'app-forecast-prototype',
  imports: [PrototypeSwitcher],
  templateUrl: './forecast-prototype.html',
  host: { '(document:keydown.escape)': 'returnToChart()' },
  styleUrls: [
    './forecast-prototype-period.css',
    './forecast-prototype.css',
    './forecast-prototype-plots.css',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForecastPrototype {
  readonly t = t;
  readonly durations = [1, 2, 3, 6];
  readonly months = computed(
    () => this.durations.find((m) => String(m) === this.query().get('months')) ?? 1,
  );
  readonly long = computed(() => this.months() > 1);
  height(value: string) {
    return (
      Number((BigInt(value.replace('.', '')) * 10000n) / (this.long() ? 6500000n : 5500000n)) / 100
    );
  }
  readonly zoom = signal<number | null>(null);
  readonly origin = signal<{ day: number; zoom: number | null; previous: number | null } | null>(
    null,
  );
  readonly screen = computed(() => (this.origin() ? 'C' : this.variant()));
  readonly router = inject(Router);
  readonly route = inject(ActivatedRoute);
  readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  readonly variant = computed(() => variants.find((v) => v === this.query().get('variant')) ?? 'A');
  readonly label = computed(() =>
    this.variant() === 'A' && (this.long() || this.origin())
      ? t('explore.aPlus')
      : t(({ A: 'explore.dates', B: 'explore.flow', C: 'explore.low' } as const)[this.variant()]),
  );
  readonly april = toSignal(
    inject(HttpClient).get<ForecastDataset>(
      environment.apiBaseUrl + '/forecast?horizon=month&balance_mode=free',
    ),
  );
  readonly model = computed(() => {
    const base = this.april();
    return base ? buildForecastViewModel(extendExample(base, this.months())) : null;
  });
  readonly days = computed(() => this.model()?.dataset.points ?? []);
  readonly events = computed(() => this.days().filter((p) => p.events.length));
  readonly low = computed(() => this.model()?.minimumPointIndex ?? 0);
  readonly firstVariant = this.variant();
  readonly chosen = signal<number | null>(null);
  readonly day = computed(
    () =>
      this.chosen() ??
      (this.firstVariant === 'C' ? this.low() : this.days().findIndex((p) => p.events.length)),
  );
  readonly previous = signal<number | null>(null);
  readonly preview = signal<number | null>(null);
  readonly shown = computed(() => this.preview() ?? this.day());
  readonly current = computed(() => this.days()[this.shown()]);
  readonly nextEvent = computed(() =>
    this.days().findIndex((p, i) => i > this.shown() && p.events.length > 0),
  );
  readonly ticks = computed(() =>
    this.long() ? ['60000.00', '40000.00', '20000.00'] : ['50000.00', '30000.00', '10000.00'],
  );
  readonly calendar = computed(() => {
    const full = new Intl.DateTimeFormat(locale(), {
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    });
    const short = new Intl.DateTimeFormat(locale(), {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
    const month = new Intl.DateTimeFormat(locale(), { month: 'long', timeZone: 'UTC' });
    const compact = new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' });
    return this.days().map((p, i) => {
      const d = new Date(p.on + 'T00:00:00Z');
      return {
        i,
        day: d.getUTCDate(),
        month: d.getUTCMonth() - 3,
        name: month.format(d),
        inDate:
          full.formatToParts(d).find((part) => part.type === 'month')?.value ?? month.format(d),
        compact: compact.format(d).replace(/\.$/, ''),
        date: full.format(d),
        short: short.format(d).replace(/\.$/, ''),
      };
    });
  });
  readonly starts = computed(() => this.calendar().filter((d) => d.day === 1));
  readonly shownMonth = computed(() => this.calendar()[this.shown()].month);
  readonly monthDays = computed(() => this.calendar().filter((d) => d.month === this.shownMonth()));
  readonly bounds = computed(() => {
    const zoom = this.zoom();
    const last = this.days().length - 1;
    if (zoom === null) return { start: 0, end: last };
    return {
      start: this.starts()[zoom].i,
      end: zoom === this.months() - 1 ? last : this.starts()[zoom + 1].i - 1,
    };
  });
  readonly visible = computed(() =>
    this.calendar().slice(this.bounds().start, this.bounds().end + 1),
  );
  readonly marks = computed(() => {
    const { start, end } = this.bounds();
    if (this.zoom() === null && this.months() === 6) return this.starts().map((d) => d.i);
    const count = this.zoom() === null && this.months() === 2 ? 4 : 6;
    return Array.from(
      { length: count + 1 },
      (_, i) => start + Math.round((i * (end - start)) / count),
    );
  });
  readonly lowCost = computed(() =>
    subtractDecimal(
      this.days()[this.low() - 2].opening_balance,
      this.days()[this.low()].closing_balance,
    ),
  );
  readonly descriptions = computed(() => this.days().map((_, i) => this.description(i)));
  readonly curve = computed(() =>
    this.visible()
      .map(
        ({ i }, j) =>
          (j ? 'H' + this.x(i) + 'V' : 'M0 ') + (100 - this.height(this.days()[i].closing_balance)),
      )
      .join(' '),
  );
  readonly sequence = computed(() => {
    const groups: { start: number; end: number; point: ForecastPoint }[] = [];
    const active = this.calendar()[this.day()].month;
    this.days().forEach((point, i) => {
      if (this.long() && this.calendar()[i].month !== active) return;
      const last = groups.at(-1);
      if (!point.events.length && last && !last.point.events.length) last.end = i;
      else groups.push({ start: i, end: i, point });
    });
    return groups;
  });
  // Keep the five days around the low in view until the user selects a day outside them.
  readonly windowStart = computed(() =>
    Math.max(
      0,
      Math.min(
        this.days().length - 5,
        Math.min(this.day(), Math.max(this.day() - 4, this.low() - 3)),
      ),
    ),
  );
  readonly nearby = computed(() => this.days().slice(this.windowStart(), this.windowStart() + 5));

  x(i: number) {
    const { start, end } = this.bounds();
    return ((i - start) * 100) / (end - start);
  }
  cash(value: string, signed = false) {
    return (
      (signed && compareDecimal(value, '0') > 0 ? '+' : '') +
      formatMoney(value).replace('-', '−').replaceAll(' ', '\u00a0') +
      '\u00a0₽'
    );
  }
  date(i: number, short = false) {
    return short ? this.calendar()[i].short : this.calendar()[i].date;
  }
  setMonths(months: number) {
    if (months === this.months()) return;
    this.zoom.set(null);
    this.origin.set(null);
    this.previous.set(null);
    this.preview.set(null);
    if (this.day() > (this.starts()[months]?.i ?? Infinity)) this.chosen.set(null);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { months },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  selectNumber(day: number) {
    const month = this.calendar()[this.day()].month;
    this.select(this.starts()[month].i + day - 1);
  }
  selectMonth(month: number) {
    const oldDay = this.calendar()[this.day()].day;
    const options = this.calendar().filter((d) => d.month === month);
    this.select(options[Math.min(oldDay, options.length) - 1].i);
  }
  magnify(month: number | null) {
    this.preview.set(null);
    this.zoom.set(month);
    const { start, end } = this.bounds();
    if (this.day() >= start && this.day() <= end) return;
    const low = this.visible().reduce((a, b) =>
      compareDecimal(this.days()[b.i].closing_balance, this.days()[a.i].closing_balance) < 0
        ? b
        : a,
    );
    this.select(low.i);
  }
  inspectLow() {
    this.origin.set({ day: this.day(), zoom: this.zoom(), previous: this.previous() });
    this.zoom.set(null);
    this.select(this.low());
    this.revealChart();
  }
  returnToChart() {
    const from = this.origin();
    if (!from) return;
    this.preview.set(null);
    this.chosen.set(from.day);
    this.zoom.set(from.zoom);
    this.previous.set(from.previous);
    this.origin.set(null);
    this.revealChart();
  }
  revealChart() {
    const panel = document.querySelector('app-forecast-prototype .workspace');
    if (panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'start' });
  }
  span(from: number, to: number) {
    return from === to ? this.date(from) : this.date(from, true) + ' – ' + this.date(to, true);
  }
  caption(p: ForecastPoint) {
    return p.events.map((e) => e.description).join(' · ') || t('explore.quiet');
  }
  description(i: number) {
    const p = this.days()[i];
    return t('explore.point', {
      date: this.date(i),
      close: this.cash(p.closing_balance),
      change: this.cash(p.change, true),
      count: p.events.length,
    });
  }
  select(i: number) {
    this.preview.set(null);
    if (i === this.day() || !this.days()[i]) return;
    if (this.origin() && (i < this.low() - 3 || i > this.low() + 1)) {
      this.origin.set(null);
    }
    if (this.zoom() !== null && (i < this.bounds().start || i > this.bounds().end))
      this.zoom.set(Math.min(this.calendar()[i].month, this.months() - 1));
    this.previous.set(this.day());
    this.chosen.set(i);
  }
  chartKey(e: KeyboardEvent) {
    const i = (
      {
        ArrowLeft: this.day() - 1,
        ArrowRight: this.day() + 1,
        Home: this.bounds().start,
        End: this.bounds().end,
      } as Record<string, number>
    )[e.key];
    if (i === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const { start, end } = this.bounds();
    this.select(Math.min(end, Math.max(start, i)));
    const el = e.currentTarget as HTMLElement;
    el.querySelectorAll('button')[this.day() - start].focus({ preventScroll: true });
  }
  step(direction: number) {
    this.preview.set(null);
    this.origin.set(null);
    this.revealChart();
    const variant =
      variants[(variants.indexOf(this.variant()) + direction + variants.length) % variants.length];
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { variant },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
