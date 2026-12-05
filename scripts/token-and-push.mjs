// Create a fresh GitHub token with repo+workflow scopes via the logged-in browser,
// capture it in-memory from the one-time display page, and push the repository.
// Nothing sensitive is printed or written to disk.
import { spawnSync } from 'node:child_process';

const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('github.com/'));
if (!tab) throw new Error('GitHub tab not found');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const evalJS = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
const nav = async (url) => { await send('Page.navigate', { url }); await new Promise((r) => setTimeout(r, 2500)); };
const clickText = async (text) => evalJS(`(()=>{const b=[...document.querySelectorAll('button,input[type=submit]')].find(x=>new RegExp(${JSON.stringify(text)},'i').test((x.innerText||x.value||'')));if(!b)return false;b.click();return true;})()`);

// 1. Open token creation page
await nav('https://github.com/settings/tokens/new');
await evalJS(`(()=>{const d=document.getElementById('oauth_access_description');if(!d)return false;const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(d,'site deploy 2026-12');d.dispatchEvent(new Event('input',{bubbles:true}));for(const v of ['public_repo','workflow']){const c=[...document.querySelectorAll('input[type=checkbox]')].find(x=>x.value===v);if(c&&!c.checked)c.click();}return true;})()`);
const clicked = await clickText('Generate token');
if (!clicked) throw new Error('generate button not found');
await new Promise((r) => setTimeout(r, 3000));
const token = await evalJS(`document.body.innerText.match(/ghp_[A-Za-z0-9]{30,}/)?.[0] || null`);
ws.close();
if (!token) throw new Error('token not captured');

// 2. Push with in-memory token
const url = `https://x-access-token:${token}@github.com/unbeautycam/unbeautycam-social.git`;
const push = spawnSync('git', ['push', url, 'main:main'], { cwd: process.cwd(), encoding: 'utf8' });
console.log('push exit:', push.status);
console.log((push.stdout || '').slice(-1200));
console.log((push.stderr || '').slice(-1200).replace(/ghp_[A-Za-z0-9]+/g, '[REDACTED]'));
