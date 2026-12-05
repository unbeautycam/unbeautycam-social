// Upload repository files to GitHub through the browser's upload UI.
// GitHub's file input is multiple; files are grouped by directory so that
// each batch preserves its path via the UI's relative-path handling.
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const base = 'http://127.0.0.1:51430';
const tabs = await (await fetch(`${base}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page' && t.url.includes('github.com/unbeautycam/unbeautycam-social/upload'));
if (!tab) throw new Error('upload tab not found');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

// Get git-tracked files with NUL separation (handles non-ASCII names).
const raw = execSync('git ls-files -z', { encoding: 'buffer' }).toString('utf8');
const tracked = raw.split('\0').filter(Boolean);
const files = tracked.filter((f) => !f.startsWith('scripts/'));
console.log('will upload', files.length, 'files');

// GitHub upload UI: when selecting files from nested folders via file input,
// browser provides only basename. We therefore use drag-and-drop with a
// DataTransfer built from fetch() of a local upload endpoint? Not available.
// Instead: use DOM.setFileInputFiles with absolute paths; Chrome sends the
// relative path from the common ancestor if all files share a directory.
// We upload directory-by-directory, root first, then nested folders.
const rootDir = process.cwd();
const groups = new Map();
for (const f of files) {
  const dir = f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '';
  if (!groups.has(dir)) groups.set(dir, []);
  groups.get(dir).push(f);
}
console.log('directories:', [...groups.keys()].join(', '));

await send('DOM.enable');
const { root } = await send('DOM.getDocument');

for (const [dir, list] of groups) {
  // Reload upload page for each directory to reset the staged files.
  await send('Page.navigate', { url: 'https://github.com/unbeautycam/unbeautycam-social/upload' });
  await new Promise((r) => setTimeout(r, 2500));
  const doc = (await send('DOM.getDocument')).root;
  const node = await send('DOM.querySelector', { nodeId: doc.nodeId, selector: '#upload-manifest-files-input' });
  if (!node.nodeId) { console.log('input missing for', dir); continue; }
  const paths = list.map((f) => `${rootDir}/${f}`);
  await send('DOM.setFileInputFiles', { files: paths, nodeId: node.nodeId });
  await new Promise((r) => setTimeout(r, 3000));
  const staged = await ev(`document.body.innerText.match(/(\\d+) files?/)?.[1] || '?'`);
  console.log('dir', dir || '(root)', 'files', list.length, 'staged', staged);
  // Commit
  await ev(`(()=>{const i=document.getElementById('commit-summary-input');i.value='add ${dir||"root"} files';i.dispatchEvent(new Event('input',{bubbles:true}));return i.value;})()`);
  const buttons = await ev(`JSON.stringify([...document.querySelectorAll('button')].map((b,i)=>({i,t:b.innerText.trim()})).filter(x=>/Commit changes/.test(x.t)))`);
  console.log('commit buttons', buttons);
  await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim()==='Commit changes');b?.click();return !!b;})()`);
  await new Promise((r) => setTimeout(r, 4000));
  console.log('after commit url:', await ev('location.href'));
}
ws.close();
