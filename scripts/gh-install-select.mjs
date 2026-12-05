const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('installations/new/permissions'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

// select "Only select repositories" radio
console.log('radios:', await ev(`JSON.stringify([...document.querySelectorAll('input[type=radio]')].map((r,i)=>({i,v:r.value,c:r.checked,id:r.id})))`));
const sel = await ev(`(()=>{const r=[...document.querySelectorAll('input[type=radio]')].find(x=>/only/i.test(x.value+x.id));if(!r)return 'no radio';r.click();return 'selected '+r.value;})()`);
console.log(sel);
await new Promise((r) => setTimeout(r, 1500));
console.log('text:', (await ev('document.body.innerText') || '').slice(200, 800));
console.log('inputs:', await ev(`JSON.stringify([...document.querySelectorAll('input')].filter(x=>x.type==='text'||x.type==='search').map(x=>({p:x.placeholder,id:x.id})))`));
ws.close();
