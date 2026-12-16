// Disposable, loopback-only host for the synthetic review. Never proxy to Hermes.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const directory = process.argv.includes('--rules');
const root = join(
  import.meta.dirname,
  directory ? 'dist/rules-prototype/browser' : 'dist/calendar-prototype/browser',
);
const port = Number(process.env.PORT ?? (directory ? 4322 : 4321));
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.html': 'text/html',
};
// Every request returns the same fixture. Cancellations live in the current tab.
const accounts = ['Основная карта', 'Семейная карта'].map((name, i) => ({
  id: String(i),
  name,
  archived: false,
}));
const date = (day) => '2026-12-' + String(day).padStart(2, '0');
const schedules = [
  ['Обед', '550.00', 0, [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], 'daily'],
  ['Метро', '140.00', 0, [8, 10, 14, 17, 21, 22, 24], 'weekly'],
  ['Домашний интернет', '890.00', 1, [9], 'monthly'],
  ['Электричество', '2350.65', 1, [11], 'monthly'],
  ['Продукты на неделю', '4500.00', 1, [12, 19, 26], 'weekly'],
  ['Ремонт велосипеда', '1800.00', 0, [13], null],
  ['Мобильная связь', '630.00', 0, [15], 'monthly'],
  ['Зарплата', '85000.00', 0, [18], 'monthly'],
  ['Страхование квартиры', '7900.00', 1, [24], null],
];
const rules = [];
const events = [];
for (const [description, amount, account, days, frequency] of schedules) {
  const id = 'rule-' + rules.length;
  const base = {
    description,
    amount,
    account_id: String(account),
    account_name: accounts[account].name,
    type: description === 'Зарплата' ? 'income' : 'expense',
    version: 1,
    shift_future_on_postpone: false,
    allocate_to_funds: false,
    series_shift_days: 0,
  };
  if (frequency)
    rules.push({
      ...base,
      id,
      active: true,
      frequency,
      start_on: date(days[0]),
      interval: 1,
      weekdays: description === 'Метро' ? [1, 2, 4] : [6],
      end_on: frequency === 'daily' ? date(18) : null,
    });
  for (const day of days) {
    const moved = day === 11 && description === 'Электричество';
    events.push({
      ...base,
      id: 'item-' + events.length,
      due_on: date(day),
      scheduled_on: date(moved ? 7 : day),
      status: moved ? 'postponed' : 'pending',
      manually_modified: moved,
      overdue: day < 15,
      rule_id: frequency ? id : null,
      source_kind: frequency ? 'recurring' : 'one_off',
    });
  }
}
events.sort((a, b) => a.due_on.localeCompare(b.due_on));
function occurrences(params) {
  const items = events.filter(
    (item) =>
      (!params.has('due_from') || item.due_on >= params.get('due_from')) &&
      (!params.has('due_to') || item.due_on <= params.get('due_to')) &&
      (!params.has('type') || item.type === params.get('type')) &&
      (!params.has('account_id') || item.account_id === params.get('account_id')),
  );
  const size = Number(params.get('page_size'));
  return { items: items.slice(0, size), total: items.length, page: 1, page_size: size };
}
const categories = [];
if (directory) {
  const { addSampleRules } = await import('./rules-prototype.mjs');
  addSampleRules({ accounts, rules, categories });
}
const mocks = {
  '/setup/status': { initialized: true },
  '/auth/session': {
    authenticated: true,
    expires_at: '2099-01-01T00:00:00Z',
    idle_timeout_seconds: 86400,
  },
  '/auth/activity': {},
  '/settings': { base_currency: 'RUB' },
  '/accounts': accounts,
  '/funds': [],
  '/categories': categories,
  '/scheduling/rules': rules,
  '/scheduling/materialize': { horizon_from: date(15), horizon_to: '2027-12-15' },
};
createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const path = url.pathname;
  res.setHeader('Cache-Control', 'no-store');
  if (path.startsWith('/api/v1/')) {
    const data =
      path === '/api/v1/scheduling/occurrences'
        ? occurrences(url.searchParams)
        : mocks[path.slice(7)];
    res.writeHead(data ? 200 : 404, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(data ?? {}));
  }
  if (path === '/calendar' && /^[ABC]$/.test(url.searchParams.get('variant'))) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // Keep the real application frame for scale. Other pages do not belong to this demo.
    return res.end(
      readFileSync(join(root, 'index.html'), 'utf8').replace(
        '</head>',
        `
      <meta name="hermes-calendar-demo" content="${directory ? 'rules' : 'synthetic'}"><style>.app-sidebar :is(a,button){pointer-events:none}.app-sidebar .logout-action{display:none}</style>
      <script>document.addEventListener('focusin', e=>{if(e.target.closest('.app-sidebar'))e.target.blur()});
      new MutationObserver((_,observer)=>{const s=document.querySelector('.app-sidebar');if(s){s.inert=true;observer.disconnect()}}).observe(document.documentElement,{subtree:true,childList:true})</script>
      </head>`,
      ),
    );
  }
  if (/^\/[\w.-]+$/.test(path) && types[extname(path)]) {
    try {
      const file = readFileSync(join(root, path));
      res.setHeader('Content-Type', types[extname(path)]);
      return res.end(file);
    } catch {
      res.writeHead(404);
      return res.end();
    }
  }
  res.writeHead(302, { Location: '/calendar?variant=A' });
  res.end();
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/calendar?variant=A'));
