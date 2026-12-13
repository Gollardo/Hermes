import { t, TranslationKey } from '../../i18n/i18n';

export type Kind = 'income' | 'expense' | 'transfer';
export interface Candidate {
  id: string;
  version: number;
  type: Kind;
  direction: string;
  amount: string;
  date: string;
  description: string;
  category_id: string | null;
  account_id?: string;
  destination_account_id?: string | null;
  allocate_to_funds?: boolean;
  reasons?: string[];
}
export interface Row {
  row: number;
  raw: string[];
  error: string | null;
  date_error: string | null;
  source_date: string | null;
  fact_date: string | null;
  imported_id: string | null;
  imported_deleted: boolean;
  type: Kind;
  statementDirection: 'income' | 'expense';
  amount: string;
  description: string;
  sourceDescription: string;
  currency: string;
  facts: Candidate[];
  plans: Candidate[];
  action: string;
  skipped?: boolean;
  category: string;
  account: string;
  destination: string;
  date: string;
  plan: string;
  existing: string;
  allocate: boolean;
  fund: string;
  fundAmount: string;
  windowDays: number;
}

export type ReviewFilter = 'all' | 'pending' | 'attention' | 'selected';

export interface PlanGroup {
  id: string;
  rows: Row[];
  total: string;
  compatible: boolean;
  problem: string;
  signature: string;
}

export function isPending(row: Row) {
  return !row.imported_id && row.action === 'skip' && !row.skipped;
}

export function possibleDuplicate(row: Row) {
  return row.facts.some((f) => f.reasons?.includes('amount'));
}

// A draft association is local to this preview and account. A plan for a
// different day must be independently eligible, even if its label matches.
function merchant(row: Row) {
  return JSON.stringify([
    row.account,
    row.statementDirection,
    row.sourceDescription.trim().toLowerCase(),
  ]);
}
function planKey(plan: Candidate) {
  return JSON.stringify([plan.description, plan.category_id]);
}
export function reviewedPlans(rows: Row[]) {
  const matches = new Map<string, string | null>();
  for (const row of rows) {
    if (row.action !== 'plan' || row.imported_id || row.existing || !row.sourceDescription.trim())
      continue;
    const plan = row.plans.find((p) => p.id === row.plan);
    if (!plan?.description || plan.date !== row.date || plan.type !== row.statementDirection)
      continue;
    const key = merchant(row);
    const value = planKey(plan);
    matches.set(key, matches.has(key) && matches.get(key) !== value ? null : value);
  }
  return matches;
}

export function suggestedPlan(row: Row, reviewed: Map<string, string | null>) {
  if (!isPending(row) || row.error || row.date_error || !row.date || possibleDuplicate(row))
    return undefined;
  const previous = reviewed.get(merchant(row));
  if (previous === null) return undefined;
  const matches = row.plans.filter(
    (p) =>
      p.date === row.date &&
      p.type === row.statementDirection &&
      p.description &&
      (previous !== undefined ? planKey(p) === previous : p.reasons?.includes('description')),
  );
  return matches.length === 1 ? matches[0] : undefined;
}

export function missingField(row: Row, today: string, base: string): TranslationKey | null {
  if (row.action === 'skip') return null;
  if (row.error) return 'imports.invalidRow';
  if (row.date_error || !row.date || row.date > today) return 'imports.invalidSourceDate';
  if (row.currency && base && row.currency !== base) return 'imports.currencyError';
  if (row.type !== 'transfer' && row.statementDirection !== row.type)
    return 'imports.mismatchError';
  if (row.action === 'plan' && !row.plan) return 'imports.choosePlan';
  if (row.action === 'existing' && !row.existing) return 'imports.chooseFact';
  if (
    !row.account ||
    (row.type === 'transfer' && (!row.destination || row.destination === row.account))
  )
    return 'imports.chooseAccount';
  if (row.type !== 'transfer' && !row.category) return 'imports.chooseCategory';
  return null;
}

function units(amount: string) {
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole) * 10000n + BigInt(fraction.padEnd(4, '0'));
}

function exact(value: bigint) {
  const n = value < 0n ? -value : value;
  return (value < 0n ? '-' : '') + n / 10000n + '.' + String(n % 10000n).padStart(4, '0');
}

export function sourceTotal(rows: Row[], base: string) {
  if (rows.some((r) => r.error || !r.amount || (r.currency && r.currency !== base))) return null;
  return exact(
    rows.reduce(
      (sum, r) => sum + (r.statementDirection === 'income' ? 1n : -1n) * units(r.amount),
      0n,
    ),
  );
}

function groupProblem(rows: Row[], base: string, total: bigint) {
  const first = rows[0];
  if (rows.some((r) => r.type === 'transfer' || r.allocate || r.existing))
    return t('imports.groupUnsupported');
  if (rows.some((r) => r.error || r.date_error || !r.date)) return t('imports.invalidRow');
  if (rows.some((r) => r.currency && r.currency !== base)) return t('imports.currencyError');
  if (total >= 10n ** 20n) return t('imports.groupLimit');
  const version = (r: Row) => r.plans.find((p) => p.id === first.plan)?.version;
  if (rows.some((r) => version(r) !== version(first))) return t('imports.conflictError');
  const differences: string[] = [];
  if (rows.some((r) => r.date !== first.date)) differences.push(t('imports.date'));
  if (rows.some((r) => r.type !== first.type)) differences.push(t('imports.type'));
  if (rows.some((r) => r.account !== first.account)) differences.push(t('imports.account'));
  if (rows.some((r) => r.category !== first.category)) differences.push(t('imports.category'));
  if (rows.some((r) => r.fund !== first.fund)) differences.push(t('imports.fund'));
  return differences.length ? t('imports.groupDiff', { fields: differences.join(', ') }) : '';
}

export function groupByPlan(rows: Row[], base: string): PlanGroup[] {
  const byId = new Map<string, Row[]>();
  for (const row of rows) {
    if (row.action !== 'plan' || !row.plan || row.imported_id) continue;
    if (!byId.has(row.plan)) byId.set(row.plan, []);
    byId.get(row.plan)!.push(row);
  }
  const groups: PlanGroup[] = [];
  for (const [id, members] of byId) {
    if (members.length < 2) continue;
    const total = members.reduce((sum, r) => sum + units(r.amount || '0'), 0n);
    const problem = groupProblem(members, base, total);
    const signature = JSON.stringify(
      members.map((r) => [
        r.row,
        r.date,
        r.amount,
        r.type,
        r.account,
        r.category,
        r.fund,
        r.plans.find((p) => p.id === id)?.version,
      ]),
    );
    groups.push({
      id,
      rows: members,
      total: exact(total),
      compatible: !problem,
      problem,
      signature,
    });
  }
  return groups;
}

interface Day {
  date: string;
  pending: number;
  rows: Row[];
}

// Navigation and status are display-only. The caller supplies the entire
// source period, including pending and undated rows, for batch validation.
export function reviewDays(
  scope: Row[],
  filter: ReviewFilter,
  active: string | null,
  problems: Set<number>,
) {
  const byDate = new Map<string, Day>();
  const counts = { all: scope.length, pending: 0, attention: 0, selected: 0 };
  for (const row of scope) {
    const date = row.source_date ?? '';
    const day = byDate.get(date) ?? { date, pending: 0, rows: [] as Row[] };
    byDate.set(date, day);
    const pending = isPending(row);
    const attention = problems.has(row.row);
    const selected = !row.imported_id && row.action !== 'skip';
    if (pending) {
      counts.pending++;
      day.pending++;
    }
    if (selected) counts.selected++;
    if (attention) counts.attention++;
    if (filter === 'all' || { pending, attention, selected }[filter]) day.rows.push(row);
  }
  const days = [...byDate.values()]
    .filter((d) => d.rows.length)
    .sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'));
  return { counts, days, day: days.find((d) => d.date === active) ?? days[0] };
}
