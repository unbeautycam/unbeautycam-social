// Minimal Chrome DevTools Protocol client over WebSocket (Node 22 has global WebSocket).
// Usage: node cdp.mjs '<json commands>' where commands is an array of {method, params, wait}
// Target selection: CDP_URL env (default 127.0.0.1:51430) and MATCH env to pick tab by URL substring.
const commands = JSON.parse(process.argv[2]);
const match = process.env.MATCH || 'dash.cloudflare.com';
const base = process.env.CDP_BASE || 'http://127.0.0.1:51430';

const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes(match));
if (!tab) throw new Error(`No page tab matching "${match}"`);

const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
function send(method, params = {}) {
  return new Promise((resolve) => {
    const n = ++id;
    pending.set(n, resolve);
    ws.send(JSON.stringify({ id: n, method, params }));
  });
}
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500));
  return r.result?.result?.value;
}

const out = [];
for (const cmd of commands) {
  if (cmd.method === 'eval') {
    out.push(await evaluate(cmd.expression));
  } else if (cmd.method === 'navigate') {
    await send('Page.navigate', { url: cmd.url });
    await new Promise((r) => setTimeout(r, cmd.wait || 2500));
    out.push({ navigated: cmd.url });
  } else if (cmd.method === 'wait') {
    await new Promise((r) => setTimeout(r, cmd.ms || 1000));
    out.push({ waited: cmd.ms || 1000 });
  } else {
    out.push(await send(cmd.method, cmd.params || {}));
  }
}
console.log(JSON.stringify(out, null, 2));
ws.close();
