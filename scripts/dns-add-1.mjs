const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('/dns/records'));
if (!tab) { console.log('no dns tab'); process.exit(2); }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300));
  return r.result?.result?.value;
};

const setVal = (input, value) => `(()=>{const i=${input};const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,${JSON.stringify(value)});i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));return i.value;})()`;

// 1. Type field: click and select CNAME
console.log('type click:', await ev(`(()=>{const i=[...document.querySelectorAll('input')].find(x=>x.value==='A'&&x.type==='text');i?.click();return !!i;})()`));
await new Promise((r) => setTimeout(r, 800));
console.log('options:', await ev(`JSON.stringify([...document.querySelectorAll('[role=option], li')].filter(x=>/^CNAME$/i.test((x.innerText||'').trim())).slice(0,5).map(x=>({tag:x.tagName,t:x.innerText.trim()})))`));
console.log('select CNAME:', await ev(`(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(n.textContent.trim()==='CNAME'){const p=n.parentElement;p.click();return 'clicked '+p.tagName;}}return 'not found';})()`));
await new Promise((r) => setTimeout(r, 800));

// 2. Fill name and target via the visible text inputs in the form area
console.log('inputs now:', await ev(`JSON.stringify([...document.querySelectorAll('input[type=text]')].map((x,i)=>({i,p:x.placeholder,v:x.value})))`));
ws.close();
