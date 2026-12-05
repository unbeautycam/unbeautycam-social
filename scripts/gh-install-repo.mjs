const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('installations/new/permissions'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

console.log(await ev(`(()=>{const i=document.querySelector('input[placeholder="Search for a repository"]');const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'unbeautycam-social');i.dispatchEvent(new Event('input',{bubbles:true}));return i.value;})()`));
await new Promise((r) => setTimeout(r, 2500));
console.log('options:', await ev(`JSON.stringify([...document.querySelectorAll('label, [role=option]')].filter(x=>/unbeautycam-social/.test(x.innerText||'')).slice(0,10).map(x=>({tag:x.tagName,t:x.innerText.trim().slice(0,70),html:x.outerHTML.slice(0,300)})))`));
console.log('checkboxes:', await ev(`JSON.stringify([...document.querySelectorAll('input[type=checkbox]')].map(x=>({id:x.id,v:x.value,c:x.checked})))`));
ws.close();
