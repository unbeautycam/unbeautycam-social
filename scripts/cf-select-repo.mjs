const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('workers-and-pages/create/workers'));
if (!tab) { console.log('no tab'); process.exit(0); }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

console.log('controls:', await ev(`JSON.stringify([...document.querySelectorAll('button,[role=button],a')].filter(x=>/unbeautycam-social|Next|Select/i.test(x.innerText||'')).slice(0,15).map(x=>({tag:x.tagName,t:x.innerText.trim().slice(0,50),cls:String(x.className).slice(0,60)})))`));
// click repo item
console.log('click repo:', await ev(`(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(n.textContent.trim()==='unbeautycam-social'){n.parentElement.click();return 'clicked '+n.parentElement.tagName;}}return 'none';})()`));
await new Promise((r) => setTimeout(r, 1500));
// click Next
console.log('next:', await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim()==='Next');if(!b)return 'no next';b.click();return 'clicked next disabled='+b.disabled;})()`));
await new Promise((r) => setTimeout(r, 4000));
console.log('url:', await ev('location.href'));
console.log('text:', (await ev('document.body.innerText') || '').slice(-1500));
ws.close();
