const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('dash.cloudflare.com'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const expression = `(async () => {
  const urls = [
    'https://dash.cloudflare.com/api/v4/accounts/3210d85ed91bae4b4624f7bc54a306b3/zones',
    'https://dash.cloudflare.com/api/v4/zones',
    'https://dash.cloudflare.com/api/v4/accounts/3210d85ed91bae4b4624f7bc54a306b3/workers/subdomain'
  ];
  const out = [];
  for (const u of urls) {
    try { const r = await fetch(u, { headers: { accept: 'application/json' } }); out.push(u.split('/').slice(-2).join('/') + ' => ' + r.status + ' ' + (await r.text()).slice(0, 250)); }
    catch (e) { out.push(u + ' ERR ' + e.message); }
  }
  return out.join('\\n');
})()`;
const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
console.log(r.result?.result?.value || JSON.stringify(r).slice(0, 800));
ws.close();
