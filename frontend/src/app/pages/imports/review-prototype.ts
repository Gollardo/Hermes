// Throwaway prototype: three layouts for recognizing purchases at /imports?variant=A, B or C.
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { t, TranslationKey } from '../../i18n/i18n';
import { formatMoney } from '../../shared/money.pipe';
import { formatTextDate } from '../../shared/date-text.pipe';
import { ModalFocus } from '../../shared/modal-focus';
import { UiMotion } from '../../shared/ui-motion';
import { PrototypeSwitcher } from '../../shared/prototype-switcher';

type Key = Extract<TranslationKey, `demo.${string}`> extends `demo.${infer K}` ? K : never;
type Choice = 'todo' | 'new' | 'plan' | 'skip' | 'existing' | 'history';
type Filter = 'all' | 'todo' | 'issue' | 'ready';
interface Row {
  id: number;
  day: number;
  time: string;
  bank: string;
  cents: bigint;
  category: Key;
  target?: Key;
  estimate?: bigint;
  match?: boolean;
  action: Choice;
  date: string;
  memo: string;
}
const iso = (day: number) => (day ? '2026-12-' + String(day).padStart(2, '0') : '');

function sampleWeek() {
  const rows: Row[] = [];
  function item(
    day: number,
    time: string,
    bank: string,
    cents: bigint,
    category: Key,
    extra: Partial<Row> = {},
  ) {
    rows.push({
      id: rows.length + 2,
      day,
      time,
      bank,
      cents,
      category,
      action: 'todo',
      date: iso(day),
      memo: '',
      ...extra,
    });
  }
  const coffee = { target: 'coffee', estimate: 40000n } as const;
  const cafe = 'IP KRYLOV A A / POS 0421';
  const metro = 'CITY PASS · METRO';
  const market = 'MARKET 207 / KASSA 03';
  item(7, '08:14', cafe, -16000n, 'coffee', coffee);
  item(7, '09:01', metro, -6900n, 'transport', { action: 'history' });
  item(7, '12:32', 'BISTRO 16 · CENTRAL', -59000n, 'lunch', { action: 'new' });
  item(7, '13:48', cafe, -16000n, 'coffee', coffee);
  item(7, '16:19', cafe, -16000n, 'coffee', coffee);
  item(7, '19:42', market, -214535n, 'food', { action: 'new' });
  item(8, '08:07', cafe, -35000n, 'coffee', coffee);
  item(8, '09:12', 'RENT · HOUSE 14', -5600000n, 'rent', { target: 'rent', estimate: 5600000n });
  item(8, '14:58', 'ONLINE*STORE / REFUND', 129900n, 'refund');
  item(8, '18:32', 'TRANSPORT SERVICES / CITY PASS TERMINAL 0000000000573832', -6900n, 'transport');
  item(8, '22:14', 'DELIVERY 78', -188000n, 'food', { date: iso(7), action: 'new' });
  item(9, '08:52', metro, -6900n, 'transport');
  item(9, '09:06', cafe, -21000n, 'coffee', coffee);
  item(9, '12:27', 'BISTRO 16 · CENTRAL', -47500n, 'lunch', { match: true });
  item(9, '17:51', 'BOOKS / CENTRAL HALL', -128000n, 'shop');
  item(9, '20:02', market, -121940n, 'food', { action: 'skip' });
  item(10, '08:22', cafe, -18000n, 'coffee', coffee);
  item(10, '09:00', 'TRANSFER / INCOMING', 12500050n, 'income', { action: 'history' });
  item(10, '12:09', 'PARKING SERVICE', -15000n, 'transport');
  item(10, '14:33', 'KITCHEN 08', -85000n, 'lunch');
  item(10, '18:37', market, -74500n, 'food', { action: 'new' });
  item(11, '08:01', 'VEND 5230', -12000n, 'coffee');
  item(11, '11:42', 'VEND 5230', -12000n, 'coffee');
  item(11, '13:19', 'VEND 5230', -12000n, 'coffee');
  item(11, '17:58', 'RETAIL *APTEKA 164', -231480n, 'other');
  item(11, '20:09', 'CINEMA 02', -140000n, 'other');
  item(12, '10:37', 'FLORIST / TERMINAL 12', -349000n, 'shop');
  item(12, '11:03', cafe, -31000n, 'coffee', coffee);
  item(12, '14:00', 'HOME GOODS ONLINE', -500090n, 'home');
  item(12, '16:12', 'BAKERY / POS 121', -42000n, 'food');
  item(12, '17:46', 'CITY TAXI', -73800n, 'transport');
  item(13, '09:50', 'BAKERY / POS 121', -52900n, 'food');
  item(13, '11:10', cafe, -24000n, 'coffee', coffee);
  item(13, '12:06', 'GARDEN CENTER', -757075n, 'home');
  item(13, '14:50', 'CITY PASS · BUS', -6900n, 'transport');
  item(13, '18:04', market, -231030n, 'food');
  item(0, '—', 'PAY*TERMINAL 892', -24800n, 'other');
  return rows;
}

@Component({
  selector: 'app-review-prototype',
  host: { '(window:resize)': 'compact.set(isCompact())' },
  imports: [FormsModule, NgTemplateOutlet, PrototypeSwitcher, ModalFocus],
  templateUrl: './review-prototype.html',
  styleUrls: ['./review-prototype.css', './review-prototype-dialog.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewPrototype {
  private router = inject(Router);
  readonly motion = inject(UiMotion);
  readonly t = t;
  draft: Row | null = null;
  attempted = false;
  edit(r: Row) {
    this.draft = { ...r };
    this.attempted = false;
  }
  saveDraft(r: Row) {
    if (this.invalid(r)) {
      this.attempted = true;
      this.focus('date-' + r.id);
      return;
    }
    const original = this.rows.find((row) => row.id === r.id)!;
    Object.assign(original, r);
    this.draft = null;
    this.decide(original, r.action);
  }
  isCompact = () => window.innerWidth < 1040;
  compact = signal(this.isCompact());
  variant = new URLSearchParams(location.search).get('variant') as 'A' | 'B' | 'C';
  rows = sampleWeek();
  dates = [7, 8, 9, 10, 11, 12, 13];
  categories: Key[] = ['coffee', 'food', 'lunch', 'transport', 'home', 'rent', 'shop', 'other'];
  filters: Filter[] = ['all', 'todo', 'issue', 'ready'];
  filter: Filter = 'all';
  first = 7;
  last = 13;
  showPeriod = false;
  collapsed = new Set<number>();
  currentDay = 7;
  active = 2;
  editor = 0;
  cursor = 0;
  iso = iso;
  textDate = formatTextDate;
  l = (key: Key) => t(('demo.' + key) as TranslationKey);
  date = (day: number) => (day ? formatTextDate(iso(day)).replace(' 2026', '') : this.l('noDate'));
  weekday = (day: number, short = false) =>
    day ? this.l(short ? 'weekdays' : 'days').split(' ')[day - 7] : '';
  money(cents: bigint, signed = true) {
    const value = cents < 0n ? -cents : cents;
    const sign = cents < 0n ? '−' : signed && cents > 0n ? '+' : '';
    return (
      sign + formatMoney(String(value / 100n) + '.' + String(value % 100n).padStart(2, '0')) + ' ₽'
    );
  }
  total = (list: Row[]) => this.money(list.reduce((sum, r) => sum + r.cents, 0n));
  scoped = (r: Row) => !r.day || (r.day >= this.first && r.day <= this.last);
  invalid = (r: Row) => r.action !== 'skip' && (!r.date || r.date > iso(13));
  ready = (r: Row) => !this.invalid(r) && ['new', 'existing', 'plan'].includes(r.action);
  pending = (r: Row) => r.action === 'todo' || this.invalid(r);
  byFilter(r: Row, f: Filter) {
    return (
      f === 'all' ||
      (f === 'issue' ? this.invalid(r) : f === 'todo' ? this.pending(r) : this.ready(r))
    );
  }
  get scope() {
    return this.rows.filter(this.scoped);
  }
  get visible() {
    return this.scope.filter((r) => this.byFilter(r, this.filter) || r.id === this.editor);
  }
  get selected() {
    return this.scope.filter(this.ready);
  }
  get excluded() {
    return this.rows.filter((r) => !this.scoped(r));
  }
  get days() {
    return [...new Set(this.visible.map((r) => r.day))];
  }
  get day() {
    return this.days.includes(this.currentDay) ? this.currentDay : this.days[0];
  }
  get current() {
    return this.visible.find((r) => r.id === this.active) ?? this.visible[0];
  }
  get effect() {
    return this.total(this.selected.filter((r) => r.action !== 'existing'));
  }
  get waiting() {
    return this.scope.filter(this.pending);
  }
  count = (f: Filter) => this.scope.filter((r) => this.byFilter(r, f)).length;
  list = (day: number) => this.visible.filter((r) => r.day === day);
  left = (day: number) => this.scope.filter((r) => r.day === day && this.pending(r)).length;
  reason(r: Row) {
    if (this.invalid(r)) return this.l('issue');
    if (r.action === 'history') return this.l('history');
    if (r.action === 'skip') return this.l('skipped');
    if (r.action === 'existing') return this.l('journal');
    if (r.action === 'plan') return this.l('plan') + ' · ' + this.l(r.target!);
    if (r.action === 'new') return this.l('new') + ' · ' + (r.memo || this.l(r.category));
    if (r.match) return this.l('probable');
    return r.target
      ? this.l('target') +
          ' ' +
          this.date(r.day) +
          ' · ' +
          this.l(r.target) +
          ' ' +
          this.money(r.estimate!, false)
      : this.l(r.category);
  }
  partners(r: Row) {
    return r.action === 'plan'
      ? this.selected.filter((x) => x.target === r.target && x.day === r.day && x.action === 'plan')
      : [];
  }
  show(f: Filter) {
    this.filter = f;
    this.editor = 0;
    this.collapsed.clear();
    this.cursor = 0;
  }
  period() {
    this.editor = 0;
    this.collapsed.clear();
    this.cursor = 0;
  }
  fold(day: number) {
    if (this.collapsed.has(day)) this.collapsed.delete(day);
    else this.collapsed.add(day);
  }
  toggleDays() {
    this.collapsed = this.days.every((d) => this.collapsed.has(d)) ? new Set() : new Set(this.days);
  }
  selectDay(day: number) {
    this.currentDay = day;
    this.editor = 0;
    this.active = this.list(day)[0]?.id ?? 0;
    this.cursor = 0;
    this.focus('day-title');
  }
  focus(id: string) {
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: 'nearest' });
    });
  }
  open(r: Row) {
    this.active = this.cursor = r.id;
    this.currentDay = r.day;
    if (this.variant === 'B') return this.edit(r);
    if (this.variant === 'C' && !this.compact()) {
      this.editor = r.id;
      this.focus('editor-' + r.id);
      return;
    }
    this.editor = this.editor === r.id ? 0 : r.id;
    if (this.editor) this.focus((this.invalid(r) ? 'date-' : 'editor-') + r.id);
  }
  close(r: Row) {
    this.editor = 0;
    this.focus('row-' + r.id);
  }
  decide(r: Row, action: Choice) {
    if (this.draft === r) {
      r.action = action;
      return;
    }
    this.cursor = r.id;
    this.active = r.id;
    this.currentDay = r.day;
    r.action = action;
    this.editor = 0;
    if (this.filter !== 'all' && !this.byFilter(r, this.filter)) {
      const next = this.visible.find((x) => x.id > r.id) ?? this.visible[0];
      if (next) {
        this.active = next.id;
        this.currentDay = next.day;
        this.collapsed.delete(next.day);
      }
      this.focus(next ? 'row-' + next.id : 'filters');
    } else this.focus('row-' + r.id);
  }
  next() {
    const anchor = this.cursor || (this.variant === 'B' ? this.list(this.day)[0]?.id - 1 : 0);
    const r = this.waiting.find((x) => x.id > anchor) ?? this.waiting[0];
    if (!r) return;
    if (!this.byFilter(r, this.filter)) this.filter = 'all';
    this.active = this.cursor = r.id;
    this.currentDay = r.day;
    this.collapsed.delete(r.day);
    if (this.variant === 'B' && this.invalid(r)) {
      this.edit(r);
      return;
    }
    this.editor = this.invalid(r) ? r.id : 0;
    this.focus((this.invalid(r) ? 'date-' : 'row-') + r.id);
  }
  switchLayout(step: number) {
    const order = ['A', 'B', 'C'] as const;
    this.variant = order[(order.indexOf(this.variant) + step + 3) % 3];
    this.editor = 0;
    if (this.current) this.collapsed.delete(this.current.day);
    void this.router
      .navigate([], {
        queryParams: { variant: this.variant },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      })
      .then(() => {
        if (this.current && this.current.id !== this.visible[0]?.id)
          this.focus('row-' + this.current.id);
      });
  }
}
