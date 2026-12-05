const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('pages/new/provider/github'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

console.log(await ev(`(()=>{const i=document.getElementById('10b1193b');const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'npm run build && npm run seo:check');i.dispatchEvent(new Event('input',{bubbles:true}));return i.value;})()`));
console.log(await ev(`JSON.stringify([...document.querySelectorAll('input')].map(x=>({id:x.id,v:(x.value||'').slice(0,90)})).slice(-5))`));
console.log('branch:', await ev(`document.getElementById('base-ui-:r24:')?.value`));
console.log('save:', await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim()==='Save and Deploy');if(!b)return 'no button';b.click();return 'clicked';})()`));
await new Promise((r) => setTimeout(r, 8000));
console.log('url:', await ev('location.href'));
console.log('text:', (await ev('document.body.innerText') || '').slice(-1800));
ws.close();
