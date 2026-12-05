const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('pages/new/provider/github'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

// Framework preset: click "None" dropdown, find Astro
console.log('click preset:', await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim()==='None');b?.click();return !!b;})()`));
await new Promise((r) => setTimeout(r, 1200));
console.log('astro option:', await ev(`(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(n.textContent.trim()==='Astro'){n.parentElement.click();return 'clicked '+n.parentElement.tagName;}}return 'not found';})()`));
await new Promise((r) => setTimeout(r, 1500));
console.log('inputs after preset:', await ev(`JSON.stringify([...document.querySelectorAll('input')].map((x,i)=>({i,id:x.id,v:(x.value||'').slice(0,90)})).slice(-10))`));
ws.close();
