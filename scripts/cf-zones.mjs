const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('dash.cloudflare.com'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const expression = `(async () => {
  const r = await fetch('/api/v4/accounts/3210d85ed91bae4b4624f7bc54a306b3/zones', { headers: { accept: 'application/json' } });
  const body = await r.json();
  return JSON.stringify({ status: r.status, zones: (body.result || []).map(z => ({ name: z.name, id: z.id, status: z.status })), errors: body.errors });
})()`;
const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
console.log(r.result?.result?.value || JSON.stringify(r).slice(0, 800));
ws.close();
