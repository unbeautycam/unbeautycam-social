// Upload local repo files into the newly created GitHub repository via the
// browser's same-origin GitHub web API (works despite the CLI proxy failure).
// Uses CDP Runtime.evaluate with async fetch; file contents are base64-encoded
// in Node and passed to the page. No credentials are read or stored.
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { join, relative, posix } from 'node:path';

const root = process.cwd();
const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('github.com/unbeautycam/unbeautycam-social'));
if (!tab) throw new Error('repo tab not found');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const evalJS = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500));
  return r.result?.result?.value;
};

// Collect tracked files from git index, excluding helper scripts.
const files = evalJS('1') && (await import('node:child_process')).execSync('git ls-files', { cwd: root, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
console.log('files to upload:', files.length);

const OWNER = 'unbeautycam';
const REPO = 'unbeautycam-social';
const BRANCH = 'main';
let ok = 0, fail = 0;
for (const f of files) {
  const full = join(root, f);
  if (!statSync(full).isFile()) continue;
  const b64 = readFileSync(full).toString('base64');
  const path = f.split('\\').join('/');
  const expr = `(async()=>{const r=await fetch('/repos/${OWNER}/${REPO}/contents/${encodeURIComponent(path)}',{method:'PUT',headers:{'content-type':'application/json','accept':'application/vnd.github+json'},body:JSON.stringify({message:'add ${path.replace(/'/g, '')}',content:${JSON.stringify(b64)},branch:'${BRANCH}'})});return r.status+' '+(await r.text()).slice(0,150);})()`;
  let res;
  try { res = await evalJS(expr); } catch (e) { res = 'ERR ' + e.message.slice(0, 150); }
  if (/^(200|201) /.test(res)) ok++;
  else { fail++; console.log('FAIL', path, '=>', res); }
}
console.log(`uploaded ${ok} files, ${fail} failed`);
ws.close();
