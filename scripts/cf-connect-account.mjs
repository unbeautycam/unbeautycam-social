const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('workers-and-pages/create'));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

const r = await ev(`(()=>{
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  let n;
  while(n=walker.nextNode()){
    if(/Connect GitHub account/i.test(n.textContent)){
      const el=n.parentElement;
      el.click();
      return 'clicked '+el.tagName;
    }
  }
  return 'not found';
})()`);
console.log(r);
await new Promise((res) => setTimeout(res, 4000));
const tabs2 = await (await fetch(`${base}/json/list`)).json();
console.log('tabs:', tabs2.filter(t=>t.type==='page').map(t=>({title:t.title.slice(0,50),url:t.url.slice(0,120)})));
ws.close();
