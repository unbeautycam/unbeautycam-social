// Write dist/.well-known/deployment.json after every build so the live site
// can be verified against the exact commit that produced it.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { loadConfig } from './lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const deployment = loadConfig('deployment.json');

let commit = null;
try {
  commit = execSync('git rev-parse HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
} catch {
  commit = null; // not a git repo yet (local pre-repo stage)
}

const dir = join(root, 'dist', '.well-known');
mkdirSync(dir, { recursive: true });
const marker = {
  projectName: deployment.projectName,
  origin: deployment.origin,
  commit,
  builtAt: new Date().toISOString(),
  node: process.version,
};
writeFileSync(join(dir, 'deployment.json'), JSON.stringify(marker, null, 2));
console.log(`deployment marker written: commit=${commit ?? '(none, pre-git)'} builtAt=${marker.builtAt}`);
