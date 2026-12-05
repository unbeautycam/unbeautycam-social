const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('dash.cloudflare.com'));
if (!tab) throw new Error('Cloudflare tab not found');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
const nav = async (url) => { await send('Page.navigate', { url }); await new Promise((r) => setTimeout(r, 3000)); };

await nav('https://dash.cloudflare.com/3210d85ed91bae4b4624f7bc54a306b3/domain-overview');
console.log('url:', await ev('location.href'));
console.log('text:', (await ev('document.body.innerText') || '').slice(0, 1800));
ws.close();
