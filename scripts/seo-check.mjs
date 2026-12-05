// Post-build SEO verification: sitemap, robots, canonical, hreflang completeness.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const site = loadConfig('site.json');
const localeCount = Object.keys(site.locales).length;

const errors = [];

if (!existsSync(dist)) {
  console.error('dist/ not found. Run npm run build first.');
  process.exit(1);
}

for (const f of ['sitemap-index.xml', 'robots.txt']) {
  if (!existsSync(join(dist, f))) errors.push(`dist/${f} missing`);
}
if (existsSync(join(dist, 'robots.txt'))) {
  const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
  if (!robots.includes(`Sitemap: ${site.origin}/sitemap-index.xml`)) errors.push('robots.txt sitemap line wrong');
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (name === 'index.html') yield p;
  }
}

let pages = 0;
let articlePages = 0;
for (const file of walk(dist)) {
  pages++;
  const html = readFileSync(file, 'utf8');
  const rel = file.slice(dist.length).replace(/\\/g, '/');
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/);
  if (!canonical) errors.push(`${rel}: missing canonical`);
  else if (!canonical[1].startsWith(site.origin)) errors.push(`${rel}: canonical not on ${site.origin}: ${canonical[1]}`);
  if (/<title>\s*<\/title>/.test(html) || !/<title>.+?<\/title>/.test(html)) errors.push(`${rel}: missing/empty <title>`);
  if (!/<meta name="description" content=".+?"/.test(html)) errors.push(`${rel}: missing meta description`);
  if (/localhost|127\.0\.0\.1/.test(html)) errors.push(`${rel}: localhost reference found`);

  if (rel.includes('/blog/')) {
    articlePages++;
    const hreflangs = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)"/g)].map((m) => m[1]);
    if (hreflangs.length !== localeCount + 1) {
      errors.push(`${rel}: expected ${localeCount + 1} hreflang links (incl x-default), got ${hreflangs.length}`);
    }
    if (!hreflangs.includes('x-default')) errors.push(`${rel}: missing x-default hreflang`);
    for (const h of hreflangs.filter((h) => h !== 'x-default')) {
      if (!Object.values(site.locales).includes(h)) errors.push(`${rel}: unknown hreflang "${h}"`);
    }
  }
}

console.log(`Checked ${pages} pages (${articlePages} article pages).`);
if (errors.length) {
  for (const e of errors.slice(0, 50)) console.error(`ERROR ${e}`);
  console.error(`\n${errors.length} SEO error(s).`);
  process.exit(1);
}
console.log('SEO checks passed.');
