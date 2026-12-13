// Disposable, loopback-only host for the synthetic review. Never proxy to Hermes.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const root = join(import.meta.dirname, 'dist/review-prototype/browser');
const port = Number(process.env.PORT ?? 4317);
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.html': 'text/html',
};
const mocks = {
  '/setup/status': { initialized: true },
  '/auth/session': {
    authenticated: true,
    expires_at: '2099-01-01T00:00:00Z',
    idle_timeout_seconds: 86400,
  },
  '/auth/activity': {},
  '/settings': { base_currency: 'RUB' },
  '/accounts': [],
  '/funds': [],
  '/categories': [],
  '/imports/profiles': [],
};
createServer((req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname;
  res.setHeader('Cache-Control', 'no-store');
  if (path.startsWith('/api/v1/')) {
    const data = mocks[path.slice(7)];
    res.writeHead(data ? 200 : 404, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(data ?? {}));
  }
  if (path === '/imports' && req.url.includes('variant=')) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // Keep the real application frame for scale. Other pages do not belong to this demo.
    return res.end(
      readFileSync(join(root, 'index.html'), 'utf8').replace(
        '</head>',
        `
      <style>.app-sidebar :is(a,button){pointer-events:none}.app-sidebar .logout-action{display:none}</style>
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
  res.writeHead(302, { Location: '/imports?variant=A' });
  res.end();
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/imports?variant=A'));
