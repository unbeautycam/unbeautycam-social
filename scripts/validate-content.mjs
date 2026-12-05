// Validate content contract: every English article has complete translations in
// all configured locales, frontmatter fields are sane, and claim boundaries hold.
import { loadConfig, listArticles } from './lib.mjs';

const site = loadConfig('site.json');
const program = loadConfig('content-program.json');
const all = listArticles();
const en = all.filter((a) => a.locale === site.defaultLocale);
const expectedLocales = [site.defaultLocale, ...program.translationLocales];

const errors = [];
const warnings = [];

const bySlug = new Map();
for (const a of all) {
  const key = a.slug;
  if (!bySlug.has(key)) bySlug.set(key, []);
  bySlug.get(key).push(a);
}

for (const [slug, versions] of bySlug) {
  const locales = versions.map((v) => v.locale).sort();
  const missing = expectedLocales.filter((l) => !locales.includes(l));
  if (missing.length && program.publishOnlyWhenAllConfiguredLocalesValidated) {
    errors.push(`${slug}: missing translations for ${missing.join(', ')}`);
  }
}

for (const a of all) {
  const p = `${a.locale}/${a.slug}`;
  if (a.data.locale !== a.locale) errors.push(`${p}: frontmatter locale "${a.data.locale}" != directory "${a.locale}"`);
  if (!a.data.title || a.data.title.length < 10) errors.push(`${p}: title missing or too short`);
  if (!a.data.description || a.data.description.length < 50 || a.data.description.length > 220) {
    errors.push(`${p}: description length ${a.data.description?.length ?? 0} out of range (50-220)`);
  }
  if (!a.data.pubDate || isNaN(Date.parse(a.data.pubDate))) errors.push(`${p}: invalid pubDate`);
  if (Date.parse(a.data.pubDate) > Date.now() + 86400000) errors.push(`${p}: pubDate is in the future`);
  if (a.data.translationOf !== a.slug) errors.push(`${p}: translationOf must equal slug`);
  if (!['informational', 'transactional', 'story'].includes(a.data.intent)) errors.push(`${p}: bad intent "${a.data.intent}"`);
  if (a.body.length < 800) warnings.push(`${p}: body under 800 chars (${a.body.length})`);
  if (/lorem ipsum/i.test(a.body) || /\bTODO\b|\bPLACEHOLDER\b|\[object Object\]/.test(a.body)) errors.push(`${p}: placeholder content detected`);
  const wordCount = a.body.split(/\s+/).length;
  if (wordCount < 300) errors.push(`${p}: body under 300 words (${wordCount})`);
}

console.log(`Validated ${all.length} files (${en.length} English originals).`);
for (const w of warnings) console.warn(`WARN  ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`ERROR ${e}`);
  console.error(`\n${errors.length} error(s). Fix before building.`);
  process.exit(1);
}
console.log('All content checks passed.');
