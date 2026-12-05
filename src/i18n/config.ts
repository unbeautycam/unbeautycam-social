import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const site = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../config/site.json', import.meta.url)), 'utf8')
) as {
  origin: string;
  siteName: string;
  defaultLocale: string;
  locales: Record<string, string>;
  publisherName: string;
  brandName: string;
};

export const facts = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../config/facts.json', import.meta.url)), 'utf8')
) as {
  product: { name: string; description: string; ctaUrl: string };
};

export const localeCodes = Object.keys(site.locales);
export const otherLocales = localeCodes.filter((l) => l !== site.defaultLocale);

export function localePath(locale: string, path = ''): string {
  const p = path ? `/${path.replace(/^\/+|\/+$/g, '')}/` : '/';
  return locale === site.defaultLocale ? p : `/${locale}${p}`;
}

export function articleUrl(locale: string, slug: string): string {
  return localePath(locale, `blog/${slug}`);
}
