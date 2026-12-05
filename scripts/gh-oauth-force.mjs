const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('login/oauth/authorize'));
if (!tab) { console.log('no auth tab'); process.exit(0); }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

// Remove disabled and submit the form via requestSubmit
const r = await ev(`(()=>{
  const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim()==='Authorize');
  if(!b) return 'no button';
  b.removeAttribute('disabled');
  const f=b.form;
  if(!f) return 'no form';
  f.requestSubmit(b);
  return 'submitted';
})()`);
console.log(r);
await new Promise((res) => setTimeout(res, 6000));
console.log('url:', await ev('location.href'));
console.log('body:', (await ev('document.body.innerText') || '').slice(0, 500));
ws.close();
