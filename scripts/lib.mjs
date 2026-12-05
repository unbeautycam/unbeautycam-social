import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export function loadConfig(name) {
  return JSON.parse(readFileSync(join(root, 'config', name), 'utf8'));
}

export function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

// Minimal frontmatter parser for the strict format this project writes.
// Format: lines of `key: value` between --- fences. Values may be single/double quoted.
export function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) throw new Error('Missing frontmatter fences');
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    data[kv[1]] = v;
  }
  return { data, body: m[2].trim() };
}

export function escapeYamlString(s) {
  return `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export function buildMarkdown({ title, description, pubDate, locale, translationOf, keyword, intent }, body) {
  return `---
title: ${escapeYamlString(title)}
description: ${escapeYamlString(description)}
pubDate: ${pubDate}
locale: ${locale}
translationOf: ${escapeYamlString(translationOf)}
keyword: ${escapeYamlString(keyword)}
intent: ${intent}
---

${body.trim()}
`;
}

export function listArticles(locale = null) {
  const site = loadConfig('site.json');
  const out = [];
  const enDir = join(root, site.contentRoot);
  if (existsSync(enDir)) {
    for (const f of readdirSync(enDir).filter((f) => f.endsWith('.md'))) {
      const raw = readFileSync(join(enDir, f), 'utf8');
      const { data, body } = parseFrontmatter(raw);
      out.push({ locale: site.defaultLocale, slug: f.replace(/\.md$/, ''), path: join(enDir, f), data, body });
    }
  }
  const l10nDir = join(root, site.localizedContentRoot);
  if (existsSync(l10nDir)) {
    for (const loc of readdirSync(l10nDir)) {
      const dir = join(l10nDir, loc);
      for (const f of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
        const raw = readFileSync(join(dir, f), 'utf8');
        const { data, body } = parseFrontmatter(raw);
        out.push({ locale: loc, slug: f.replace(/\.md$/, ''), path: join(dir, f), data, body });
      }
    }
  }
  return locale ? out.filter((a) => a.locale === locale) : out;
}

export function reportsDir() {
  const d = join(root, 'reports');
  mkdirSync(d, { recursive: true });
  return d;
}

export function readReceipt(requestId) {
  const p = join(reportsDir(), `${requestId}.json`);
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
}

export function writeReceipt(requestId, receipt) {
  writeFileSync(join(reportsDir(), `${requestId}.json`), JSON.stringify(receipt, null, 2));
}
