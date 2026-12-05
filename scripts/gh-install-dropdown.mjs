const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('installations/new/permissions'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

console.log(await ev(`(()=>{const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=walker.nextNode()){if(/Select repositories/i.test(n.textContent)){const el=n.parentElement;el.click();return 'clicked '+el.tagName+' '+String(el.className).slice(0,60);}}return 'not found';})()`));
await new Promise((r) => setTimeout(r, 2000));
console.log('text:', (await ev('document.body.innerText') || '').slice(-900));
console.log('checks:', await ev(`JSON.stringify([...document.querySelectorAll('input[type=checkbox]')].slice(0,20).map(x=>({id:x.id,v:x.value,c:x.checked})))`));
ws.close();
