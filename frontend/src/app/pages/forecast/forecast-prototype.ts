// Three disposable ways to inspect one forecast at /forecast?variant=A|B|C.
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { locale, t } from '../../i18n/i18n';
import { formatMoney } from '../../shared/money.pipe';
import { PrototypeSwitcher } from '../../shared/prototype-switcher';
import {
  buildForecastViewModel,
  compareDecimal,
  ForecastDataset,
  ForecastPoint,
} from './forecast-view-model';

const variants = ['A', 'B', 'C'] as const;
// Exact integer ratio before conversion to screen coordinates. This fixture has two decimal places.
function height(value: string) {
  return Number((BigInt(value.replace('.', '')) * 10000n) / 5500000n) / 100;
}

@Component({
  selector: 'app-forecast-prototype',
  imports: [PrototypeSwitcher],
  templateUrl: './forecast-prototype.html',
  styleUrls: ['./forecast-prototype.css', './forecast-prototype-plots.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForecastPrototype {
  readonly t = t;
  readonly height = height;
  readonly router = inject(Router);
  readonly route = inject(ActivatedRoute);
  readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  readonly variant = computed(() => variants.find((v) => v === this.query().get('variant')) ?? 'A');
  readonly label = computed(() =>
    t(({ A: 'explore.dates', B: 'explore.flow', C: 'explore.low' } as const)[this.variant()]),
  );
  readonly model = toSignal(
    inject(HttpClient)
      .get<ForecastDataset>(environment.apiBaseUrl + '/forecast?horizon=month&balance_mode=free')
      .pipe(map(buildForecastViewModel)),
  );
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
  readonly ticks = ['50000.00', '30000.00', '10000.00'];
  readonly marks = [0, 5, 10, 15, 20, 25, 30];
  readonly curve = computed(() =>
    this.days()
      .map((p, i) => (i ? 'H' + this.x(i) + 'V' : 'M0 ') + (100 - height(p.closing_balance)))
      .join(' '),
  );
  readonly sequence = computed(() => {
    const groups: { start: number; end: number; point: ForecastPoint }[] = [];
    this.days().forEach((point, i) => {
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
    return (i * 100) / (this.days().length - 1);
  }
  cash(value: string, signed = false) {
    return (
      (signed && compareDecimal(value, '0') > 0 ? '+' : '') +
      formatMoney(value).replace('-', '−').replaceAll(' ', '\u00a0') +
      '\u00a0₽'
    );
  }
  date(i: number, short = false) {
    return new Date(this.days()[i].on + 'T00:00:00Z')
      .toLocaleDateString(locale(), {
        day: 'numeric',
        month: short ? 'short' : 'long',
        timeZone: 'UTC',
      })
      .replace(/\.$/, '');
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
    this.previous.set(this.day());
    this.chosen.set(i);
  }
  chartKey(e: KeyboardEvent) {
    const i = (
      {
        ArrowLeft: this.day() - 1,
        ArrowRight: this.day() + 1,
        Home: 0,
        End: this.days().length - 1,
      } as Record<string, number>
    )[e.key];
    if (i === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    this.select(i);
    const el = e.currentTarget as HTMLElement;
    el.querySelectorAll('button')[this.day()].focus({ preventScroll: true });
  }
  step(direction: number) {
    this.preview.set(null);
    const panel = document.querySelector('app-forecast-prototype .workspace');
    if (panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'start' });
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
