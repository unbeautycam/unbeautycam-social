// Generate new original English articles from the keywords queue, then translate
// them into every configured locale. Durable attempt persistence: a receipt is
// written to reports/ BEFORE any paid provider call; a failed or uncertain run
// must be inspected via its receipt and re-run with the SAME request id, never
// blindly retried under a new id.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  root, loadConfig, slugify, buildMarkdown, listArticles,
  reportsDir, readReceipt, writeReceipt,
} from './lib.mjs';

const program = loadConfig('content-program.json');
const site = loadConfig('site.json');
const facts = loadConfig('facts.json');

if (!program.enabled) {
  console.log('content-program.json: enabled=false, nothing to do.');
  process.exit(0);
}
for (const key of ['topicPolicy', 'readerAudience', 'provider', 'model']) {
  if (!program[key]) throw new Error(`content-program.json missing required value: ${key}`);
}
if (!Number.isInteger(program.maxArticlesPerRun) || program.maxArticlesPerRun < 1) {
  throw new Error('maxArticlesPerRun must be a positive integer');
}

const apiKey = process.env[program.apiKeyEnv];
if (!apiKey) {
  throw new Error(`Missing ${program.apiKeyEnv}. Set it in .env / repository secrets before generating.`);
}
const baseUrl = (process.env[program.apiBaseUrlEnv] || 'https://api.openai.com/v1').replace(/\/+$/, '');

// ---- Request identity and daily cap --------------------------------------
const requestId = process.env[program.requestIdEnv] || `gen-${new Date().toISOString().slice(0, 10)}-${Date.now()}`;
const existing = readReceipt(requestId);
if (existing && existing.status === 'completed') {
  console.log(`Request ${requestId} already completed. Not replaying. See reports/${requestId}.json`);
  process.exit(0);
}
if (existing && existing.status !== 'completed') {
  console.log(`Resuming interrupted request ${requestId}; articles already written will be skipped.`);
}

// ---- Pick topics ----------------------------------------------------------
const queue = loadConfig('keywords-queue.json');
const enSlugs = new Set(listArticles(site.defaultLocale).map((a) => a.slug));
const todo = queue.topics.filter((t) => t.status === 'queued');
if (todo.length === 0) {
  console.log('Keywords queue is empty. Add topics to config/keywords-queue.json.');
  process.exit(0);
}
const batch = todo.slice(0, program.maxArticlesPerRun);

const receipt = existing || {
  requestId,
  startedAt: new Date().toISOString(),
  model: program.model,
  provider: program.provider,
  baseUrl,
  status: 'calling_provider',
  topics: batch.map((t) => t.id),
  articles: [],
  errors: [],
};
// Persist BEFORE the first paid call.
writeReceipt(requestId, receipt);

async function chat(system, user, { temperature = 0.8, maxTokens = 2600 } = {}) {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: program.model,
      temperature,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Provider HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = await res.json();
  const text = json.choices?.[0]?.message?.content;
  if (!text) throw new Error('Provider returned empty content');
  return text.trim();
}

const claims = facts.verifiedClaims.map((c) => `- ${c}`).join('\n');
const boundaries = (facts.claimBoundaries || []).map((c) => `- ${c}`).join('\n');

const enSystem = `You are a staff writer for the UnbeautyCam blog (${program.siteOrigin}).
Topic policy: ${program.topicPolicy}
Audience: ${program.readerAudience}
Product: ${facts.product.name} - ${facts.product.description}
Verified claims you may use:
${claims}
Hard rules:
${boundaries}
- Write like a human columnist, not a content farm. Concrete details, specific numbers only when widely known, no filler.
- 600-900 words, Markdown body only (no title heading, no frontmatter).
- Use ## section headings, short paragraphs, and a natural, slightly opinionated voice.
- Never name real influencers or real people; fictional examples only.
- End with one short paragraph that naturally invites the reader to try ${facts.product.name} (do not invent prices, ratings, or store links).
- Do not include any links.`;

const localeNames = { es: 'Spanish (Spain-neutral)', pt: 'Portuguese (PT/BR neutral)', fr: 'French', de: 'German', it: 'Italian', nl: 'Dutch' };

function splitMeta(text) {
  // Expect: first line "TITLE: ...", second line "DESCRIPTION: ...", then body.
  const m = text.match(/^TITLE:\s*(.+)\r?\nDESCRIPTION:\s*(.+)\r?\n+([\s\S]+)$/);
  if (!m) throw new Error('Model output did not match TITLE/DESCRIPTION contract');
  return { title: m[1].trim(), description: m[2].trim(), body: m[3].trim() };
}

let generated = 0;
for (const topic of batch) {
  const slug = slugify(topic.title);
  if (enSlugs.has(slug)) {
    console.log(`skip (exists): ${slug}`);
    continue;
  }
  const pubDate = new Date().toISOString().slice(0, 10);
  try {
    console.log(`generating EN: ${slug}`);
    const enRaw = await chat(
      enSystem,
      `Write the article for this assignment.\nWorking title: ${topic.title}\nTarget keyword: ${topic.keyword}\nAngle: ${topic.angle}\nSearch intent: ${topic.intent}\n\nOutput contract:\nLine 1: TITLE: <final English title, 40-65 chars>\nLine 2: DESCRIPTION: <meta description, 120-160 chars, includes the target keyword naturally>\nThen a blank line, then the Markdown body.`
    );
    const en = splitMeta(enRaw);
    if (en.description.length < 50 || en.description.length > 200) {
      throw new Error(`description length ${en.description.length} out of range`);
    }

    mkdirSync(join(root, site.contentRoot), { recursive: true });
    writeFileSync(
      join(root, site.contentRoot, `${slug}.md`),
      buildMarkdown({ title: en.title, description: en.description, pubDate, locale: 'en', translationOf: slug, keyword: topic.keyword, intent: topic.intent }, en.body)
    );

    for (const loc of program.translationLocales) {
      console.log(`  translating ${loc}: ${slug}`);
      const trRaw = await chat(
        `You are a professional translator and localizer for the UnbeautyCam blog. Translate into ${localeNames[loc] || loc}. Keep Markdown structure and ## headings. Sound native, not machine-translated. Keep the product name "UnbeautyCam" untranslated. Output the same TITLE:/DESCRIPTION:/body contract as the input, translated.`,
        enRaw,
        { temperature: 0.3 }
      );
      const tr = splitMeta(trRaw);
      if (tr.description.length < 50 || tr.description.length > 220) {
        throw new Error(`${loc} description length ${tr.description.length} out of range`);
      }
      const dir = join(root, site.localizedContentRoot, loc);
      mkdirSync(dir, { recursive: true });
      writeFileSync(
        join(dir, `${slug}.md`),
        buildMarkdown({ title: tr.title, description: tr.description, pubDate, locale: loc, translationOf: slug, keyword: topic.keyword, intent: topic.intent }, tr.body)
      );
    }

    topic.status = 'used';
    topic.usedAt = new Date().toISOString();
    topic.slug = slug;
    receipt.articles.push({ topicId: topic.id, slug, locales: ['en', ...program.translationLocales] });
    generated += 1;
    writeReceipt(requestId, receipt);
    writeFileSync(join(root, program.queueFile.replace(/^config\//, 'config/')), JSON.stringify(queue, null, 2));
  } catch (err) {
    receipt.errors.push({ topicId: topic.id, slug, message: String(err), at: new Date().toISOString() });
    receipt.status = 'failed_or_unknown';
    writeReceipt(requestId, receipt);
    console.error(`FAILED ${slug}: ${err.message}`);
    console.error(`Receipt preserved at reports/${requestId}.json. Inspect it; re-run with the SAME ${program.requestIdEnv}=${requestId} to resume. Do not start a new id blindly.`);
    process.exit(1);
  }
}

receipt.status = 'completed';
receipt.completedAt = new Date().toISOString();
writeReceipt(requestId, receipt);
console.log(`Done. ${generated} article(s) x ${1 + program.translationLocales.length} locales. Receipt: reports/${requestId}.json`);
