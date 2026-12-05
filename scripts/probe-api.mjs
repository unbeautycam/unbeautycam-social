const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('github.com/unbeautycam/unbeautycam-social'));
if (!tab) throw new Error('repo tab not found');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const expression = `(async () => {
  const paths = ["/api/v3/repos/unbeautycam/unbeautycam-social", "/repos/unbeautycam/unbeautycam-social", "/api/v3/repos/unbeautycam/unbeautycam-social/contents"];
  const out = [];
  for (const p of paths) {
    try {
      const r = await fetch(p, { headers: { accept: "application/vnd.github+json" } });
      out.push(p + " => " + r.status + " " + (await r.text()).slice(0, 100));
    } catch (e) { out.push(p + " => ERR " + e.message); }
  }
  return out.join("\\n");
})()`;
const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
console.log(r.result?.result?.value || JSON.stringify(r).slice(0, 500));
ws.close();
