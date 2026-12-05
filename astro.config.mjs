import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync } from 'node:fs';

const site = JSON.parse(readFileSync(new URL('./config/site.json', import.meta.url), 'utf8'));
export default defineConfig({
  site: site.origin,
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap({
    entryLimit: 2000,
    i18n: { defaultLocale: site.defaultLocale, locales: site.locales },
  })],
});
