// Disposable loopback host. The baseline and all three alternatives read this same synthetic month.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const root = join(import.meta.dirname, 'dist/forecast-prototype/browser');
const port = Number(process.env.PORT ?? 4323);
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.html': 'text/html',
};
const accounts = [{ id: 'demo', name: 'Основная карта', archived: false }];
const date = (day) => (day === 31 ? '2026-05-01' : '2026-04-' + String(day).padStart(2, '0'));
const payments = [
  [8, 'Аренда квартиры', -26000n],
  [10, 'Продукты', -4500n],
  [10, 'Мобильная связь', -1500n],
  [11, 'Зарплата', 40000n],
];
const money = (rubles) => rubles.toString() + '.00';
let balance = 42000n;
const points = Array.from({ length: 31 }, (_, i) => {
  const on = date(i + 1);
  const items = payments.filter(([day]) => day === i + 1);
  const opening_balance = money(balance);
  const change = items.reduce((sum, [, , value]) => sum + value, 0n);
  balance += change;
  const events = items.map(([, description, value], j) => ({
    occurrence_id: on + '-' + j,
    due_on: on,
    type: value > 0n ? 'income' : 'expense',
    status: 'pending',
    description,
    account_name: accounts[0].name,
    destination_account_name: null,
    amount: money(value > 0n ? value : -value),
    effect: money(value),
  }));
  return {
    period_from: on,
    on,
    opening_balance,
    change: money(change),
    closing_balance: money(balance),
    events,
  };
});
const period = { horizon: 'month', granularity: 'day', from_on: date(1), through_on: date(31) };
const mocks = {
  '/setup/status': { initialized: true },
  '/auth/session': {
    authenticated: true,
    expires_at: '2099-01-01T00:00:00Z',
    idle_timeout_seconds: 86400,
  },
  '/auth/activity': {},
  '/settings': { base_currency: 'RUB', minimum_balance_buffer: money(7000n) },
  '/accounts': accounts,
  '/scheduling/materialize': { horizon_from: date(1), horizon_to: '2027-04-01' },
  '/forecast': {
    ...period,
    balance_mode: 'free',
    scope: 'all',
    account_id: null,
    account_name: null,
    starting_balance: points[0].opening_balance,
    ending_balance: money(balance),
    minimum_balance: points[9].closing_balance,
    minimum_on: date(10),
    minimum_balance_buffer: money(7000n),
    buffer_breach_on: null,
    first_negative_on: null,
    first_negative_balance: null,
    expected_income: money(40000n),
    expected_expense: money(32000n),
    overdue_excluded_count: 0,
    points,
  },
  '/forecast/funds': {
    ...period,
    allocation_mode: 'manual',
    planned_transfer_total: '0',
    planned_allocation_total: '0',
    unallocated_total: '0',
    starting_reserve: '0',
    ending_reserve: '0',
    blocked_allocation_count: 0,
    allocation_events: [],
    series: [],
  },
};
createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const path = url.pathname;
  res.setHeader('Cache-Control', 'no-store');
  if (path.startsWith('/api/v1/')) {
    const data = mocks[path.slice(7)];
    res.writeHead(data ? 200 : 404, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(data ?? {}));
  }
  const variant = url.searchParams.get('variant');
  if (path === '/forecast' && ['A', 'B', 'C', 'original'].includes(variant)) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // Keep the application frame and current chart for comparison. Lock the scope to the fixture.
    return res.end(
      readFileSync(join(root, 'index.html'), 'utf8').replace(
        '</head>',
        `
      <meta name="hermes-forecast-demo" content="${variant === 'original' ? 'original' : 'variants'}">
      <style>
        .app-sidebar .logout-action,.forecast-page a{display:none!important}
        @media(max-width:62rem),(max-height:54rem){
          html:has(app-forecast-prototype){overflow:hidden}
          body:has(app-forecast-prototype){height:calc(100dvh - 64px - max(9px, env(safe-area-inset-bottom)));overflow-y:auto;border-bottom:1px solid var(--line)}
        }
      </style>
      <script>new MutationObserver(()=>{for(const element of document.querySelectorAll('.app-sidebar,.forecast-controls'))element.inert=true}).observe(document.documentElement,{subtree:true,childList:true})</script>
      </head>`,
      ),
    );
  }
  if (/^\/[\w.-]+$/.test(path) && types[extname(path)]) {
    try {
      const data = readFileSync(join(root, path));
      res.setHeader('Content-Type', types[extname(path)]);
      return res.end(data);
    } catch {
      res.writeHead(404);
      return res.end();
    }
  }
  res.writeHead(302, { Location: '/forecast?variant=A' });
  res.end();
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/forecast?variant=A'));
