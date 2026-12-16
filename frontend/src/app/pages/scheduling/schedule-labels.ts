import { plural } from '../../i18n/i18n';
export function signedDays(days: number): string {
  const absolute = Math.abs(days);
  const text = plural(absolute, {
    one: 'common.daysOne',
    few: 'common.daysFew',
    many: 'common.daysMany',
    other: 'common.daysOther',
  });
  return `${days > 0 ? '+' : days < 0 ? '-' : ''}${text}`;
}
