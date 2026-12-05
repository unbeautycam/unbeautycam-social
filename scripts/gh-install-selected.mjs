const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('installations/new/permissions'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

console.log(await ev(`(()=>{const r=document.getElementById('install_target_selected');r.click();return 'selected';})()`));
await new Promise((r) => setTimeout(r, 2000));
console.log('text:', (await ev('document.body.innerText') || '').slice(0, 900));
console.log('inputs:', await ev(`JSON.stringify([...document.querySelectorAll('input')].map(x=>({type:x.type,id:x.id,p:x.placeholder,value:x.value,c:x.checked})).slice(0,30))`));
ws.close();
