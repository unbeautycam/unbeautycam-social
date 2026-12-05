const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('installations/new/permissions'));
if (!tab) { console.log('no tab'); process.exit(0); }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
console.log(await ev(`(()=>{const b=document.querySelector('[aria-label="Dismiss error"]');return b ? (b.parentElement?.innerText || 'no text') : 'no error element';})()`));
console.log('select button html:', await ev(`(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(/Select repositories/i.test(n.textContent)){return n.parentElement.parentElement.outerHTML.slice(0,800);}}return 'none';})()`));
ws.close();
