// Disposable extension of the April fixture. No extra API horizon or live schedule.
import { t } from '../../i18n/i18n';
import {
  addDecimal,
  subtractDecimal,
  compareDecimal,
  ForecastDataset,
  ForecastEvent,
} from './forecast-view-model';

export function extendExample(april: ForecastDataset, months: number): ForecastDataset {
  if (months === 1) return april;
  const iso = (month: number, day: number) =>
    new Date(Date.UTC(2026, month - 1, day)).toISOString().slice(0, 10);
  const through = iso(4 + months, 1);
  const points = april.points.slice();
  const rent = points[7].events;
  const regular = points[9].events;
  const salary = points[10].events;
  const schedule = new Map<string, ForecastEvent[]>();
  for (let month = 5; month < 4 + months; month++) {
    schedule.set(iso(month, 8), rent);
    schedule.set(iso(month, 10), [...regular]);
    schedule.set(iso(month, 11), salary);
  }
  const extras: [number, number, string, string][] = [
    [5, 15, t('explore.tickets'), '5500.00'],
    [5, 21, t('explore.groceries'), '3500.00'],
    [5, 26, t('explore.utilities'), '4000.00'],
    [6, 14, t('explore.groceries'), '3000.00'],
    [6, 19, t('explore.travel'), '2000.00'],
    [6, 28, t('explore.dentist'), '5000.00'],
    [7, 17, t('explore.groceries'), '2500.00'],
    [7, 23, t('explore.utilities'), '3000.00'],
    [7, 29, t('explore.travel'), '1500.00'],
    [8, 10, t('explore.insurance'), '3500.00'],
    [8, 18, t('explore.groceries'), '3000.00'],
    [8, 25, t('explore.travel'), '2000.00'],
    [9, 16, t('explore.utilities'), '3500.00'],
    [9, 22, t('explore.groceries'), '4000.00'],
    [9, 28, t('explore.travel'), '1500.00'],
  ];
  for (const [month, day, description, amount] of extras) {
    const on = iso(month, day);
    const item = { ...regular[0], description, amount, effect: '-' + amount };
    schedule.set(on, [...(schedule.get(on) ?? []), item]);
  }
  let balance = april.ending_balance;
  let income = april.expected_income;
  let expense = april.expected_expense;
  let minimum = april.minimum_balance;
  let minimumOn = april.minimum_on;
  for (let day = 2; iso(5, day) <= through; day++) {
    const on = iso(5, day);
    const events = (schedule.get(on) ?? []).map((item, i) => ({
      ...item,
      occurrence_id: on + '-' + i,
      due_on: on,
    }));
    const opening_balance = balance;
    for (const item of events) {
      balance = addDecimal(balance, item.effect);
      if (item.type === 'income') income = addDecimal(income, item.amount);
      else expense = addDecimal(expense, item.amount);
    }
    if (compareDecimal(balance, minimum) < 0) {
      minimum = balance;
      minimumOn = on;
    }
    points.push({
      on,
      period_from: on,
      opening_balance,
      closing_balance: balance,
      change: subtractDecimal(balance, opening_balance),
      events,
    });
  }
  // The two-month exercise uses the first two months of the quarter. Only the demo owns this slice.
  return {
    ...april,
    horizon: months === 6 ? 'half_year' : 'quarter',
    through_on: through,
    expected_income: income,
    expected_expense: expense,
    ending_balance: balance,
    minimum_balance: minimum,
    minimum_on: minimumOn,
    points,
  };
}
