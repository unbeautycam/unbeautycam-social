const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('github.com/unbeautycam/unbeautycam-social'));
if (!tab) throw new Error('repo tab not found');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send('Page.navigate', { url: 'https://github.com/unbeautycam/unbeautycam-social/upload' });
await new Promise((r) => setTimeout(r, 3000));
console.log('url:', await ev('location.href'));
console.log('text:', (await ev('document.body.innerText') || '').slice(0, 1000));
console.log('inputs:', await ev(`JSON.stringify([...document.querySelectorAll('input')].map((x,i)=>({i,type:x.type,id:x.id,name:x.name,webkitdirectory:x.webkitdirectory,multiple:x.multiple})))`));
ws.close();
