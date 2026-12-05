const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('create/pages'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

console.log('buttons:', await ev(`JSON.stringify([...document.querySelectorAll('button,a')].filter(x=>/Get started|Git repository/i.test(x.innerText||'')).slice(0,10).map(x=>({tag:x.tagName,t:x.innerText.trim().slice(0,50),h:x.getAttribute('href')})))`));
console.log(await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>/Import an existing Git repository/i.test(x.parentElement?.innerText||'')&&/Get started/i.test(x.innerText));if(!b)return 'not found';b.click();return 'clicked';})()`));
await new Promise((r) => setTimeout(r, 4000));
console.log('url:', await ev('location.href'));
console.log('text:', (await ev('document.body.innerText') || '').slice(-1300));
ws.close();
