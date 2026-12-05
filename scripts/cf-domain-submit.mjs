const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('pages/view/unbeautycam-social/domains'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

console.log(await ev(`(()=>{const i=document.querySelector('input[id^="base-ui-"]:not([id$="-hidden-input"])');if(!i)return 'no input';const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'social.unbeautycam.com');i.dispatchEvent(new Event('input',{bubbles:true}));return i.value;})()`));
await new Promise((r) => setTimeout(r, 800));
console.log('continue:', await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim()==='Continue');if(!b)return 'no button';b.click();return 'clicked disabled='+b.disabled;})()`));
await new Promise((r) => setTimeout(r, 4000));
console.log('text:', (await ev('document.body.innerText') || '').slice(-1600));
ws.close();
