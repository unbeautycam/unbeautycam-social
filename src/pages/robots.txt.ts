import type { APIRoute } from 'astro';
import { site } from '../i18n/config';

export const GET: APIRoute = () =>
  new Response(
    `User-agent: *
Allow: /

Sitemap: ${site.origin}/sitemap-index.xml
`,
    { headers: { 'Content-Type': 'text/plain' } }
  );
