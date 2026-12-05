const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('/dns/records'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
const set = (name, value) => `(()=>{const i=document.querySelector('[data-testid="dns-record-form"] input[name="${name}"]');if(!i)return 'no input';const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,${JSON.stringify(value)});i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));return i.value;})()`;

console.log('name:', await ev(set('name', 'social')));
await new Promise((r) => setTimeout(r, 500));
console.log('all text inputs:', await ev(`JSON.stringify([...document.querySelectorAll('[data-testid="dns-record-form"] input[type=text]')].map(x=>({name:x.name,p:x.placeholder,v:x.value,outer:x.outerHTML.slice(0,180)})))`));
ws.close();
