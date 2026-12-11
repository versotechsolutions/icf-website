import { z } from 'zod';
import { optionalText, text } from './common.js';

/** Content of each section of a conference page, as edited in the admin "Conference content" screen. */
export const sectionSchemas = {
  highlights: z.object({ items: z.array(z.object({ title: text('a title'), text: text('the text', 1000) })).max(30) }),
  programme: z.object({ intro: optionalText(5000), highlights: z.array(text('the highlight', 300)).max(50) }),
  seo: z.object({
    metaTitle: optionalText(),
    metaDescription: optionalText(500),
    metaKeywords: optionalText(500),
    ogTitle: optionalText(),
    canonicalUrl: optionalText(500),
    robots: z.enum(['index, follow', 'noindex, nofollow']).default('index, follow'),
    twitterCard: z.enum(['summary_large_image', 'summary']).default('summary_large_image'),
  }),
};
export type ContentSection = keyof typeof sectionSchemas;

export const sectionParam = z.object({
  id: z.uuid('This is not a valid id.'),
  section: z.enum(Object.keys(sectionSchemas) as ContentSection[], 'This section does not exist.'),
});

export const contentInput = z.object({
  content: z.unknown(),
  status: z.enum(['Draft', 'Published']).default('Draft'),
});
