// Minimal CDP client: node cdp.mjs '<json commands>' [match]
const commands = JSON.parse(process.argv[2]);
const match = process.argv[3] || 'dash.cloudflare.com';
const base = process.env.CDP_BASE || 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes(match));
if (!tab) { console.log('NO_TAB | ' + tabs.filter(t=>t.type==='page').map(t=>t.url.slice(0,80)).join(' ; ')); process.exit(2); }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const out = [];
for (const cmd of commands) {
  if (cmd.method === 'eval') {
    const r = await send('Runtime.evaluate', { expression: cmd.expression, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) out.push('ERR: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    else out.push(r.result?.result?.value);
  } else if (cmd.method === 'navigate') {
    await send('Page.navigate', { url: cmd.url });
    await new Promise((r) => setTimeout(r, cmd.wait || 3000));
    out.push({ navigated: cmd.url });
  } else if (cmd.method === 'wait') {
    await new Promise((r) => setTimeout(r, cmd.ms || 1000));
    out.push({ waited: cmd.ms || 1000 });
  } else out.push(await send(cmd.method, cmd.params || {}));
}
console.log(JSON.stringify(out, null, 2));
ws.close();
