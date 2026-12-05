const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('dash.cloudflare.com'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
const out = await ev(`(()=>{
  const all=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && /From Git repository/i.test(e.textContent||''));
  return JSON.stringify(all.map(e=>({tag:e.tagName,cls:String(e.className).slice(0,60),parent:e.parentElement?.tagName,html:e.parentElement?.outerHTML.slice(0,400)})));
})()`);
console.log(out);
ws.close();
