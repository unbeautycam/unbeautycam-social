import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const articleSchema = z.object({
  title: z.string().min(10),
  description: z.string().min(50).max(200),
  pubDate: z.coerce.date(),
  updatedDate: z.coerce.date().optional(),
  locale: z.string(),
  translationOf: z.string(),
  keyword: z.string(),
  intent: z.enum(['informational', 'transactional', 'story']),
});

const articles = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/articles' }),
  schema: articleSchema,
});

const localizedArticles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/l10n/articles' }),
  schema: articleSchema,
});

export const collections = { articles, localizedArticles };
