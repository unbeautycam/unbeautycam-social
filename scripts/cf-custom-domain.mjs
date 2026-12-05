const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('pages/view/unbeautycam-social'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

console.log('click custom domains:', await ev(`(()=>{const a=[...document.querySelectorAll('a,button')].find(x=>/Custom domains/i.test(x.innerText||''));if(!a)return 'not found';a.click();return 'clicked '+a.tagName;})()`));
await new Promise((r) => setTimeout(r, 4000));
console.log('url:', await ev('location.href'));
console.log('text:', (await ev('document.body.innerText') || '').slice(-1600));
console.log('inputs:', await ev(`JSON.stringify([...document.querySelectorAll('input')].map(x=>({p:x.placeholder,id:x.id,v:(x.value||'').slice(0,40)})))`));
ws.close();
