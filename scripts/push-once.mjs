// Read the freshly-created GitHub token from the browser page and push once.
// The token is never printed and never written to disk or git config.
import { spawnSync } from 'node:child_process';

const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('github.com/settings/tokens'));
if (!tab) throw new Error('token page not found');

const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
const send = (method, params = {}) => new Promise((resolve) => {
  const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params }));
});
const r = await send('Runtime.evaluate', {
  expression: 'document.body.innerText.match(/ghp_[A-Za-z0-9]{30,}/)?.[0] || null',
  returnByValue: true,
});
const token = r.result?.result?.value;
ws.close();
if (!token) throw new Error('token not present on page');

const cwd = process.cwd();
const url = `https://x-access-token:${token}@github.com/unbeautycam/unbeautycam-social.git`;
const push = spawnSync('git', ['push', url, 'main:main'], { cwd, encoding: 'utf8' });
console.log('push exit:', push.status);
console.log((push.stdout || '').slice(-1500));
console.log((push.stderr || '').slice(-1500).replace(/ghp_[A-Za-z0-9]+/g, '[REDACTED]'));

const remote = spawnSync('git', ['remote', 'add', 'origin', 'https://github.com/unbeautycam/unbeautycam-social.git'], { cwd, encoding: 'utf8' });
console.log('remote set:', remote.status === 0 ? 'ok' : (remote.stderr || '').trim());
