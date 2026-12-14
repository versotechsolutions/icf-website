import { useEffect } from 'react';
import { site } from '@/data/site';
import type { ConferenceSeo } from '@/types';

/** Sets document title and meta description per route (SEO-ready; SSR/prerender can reuse the same values). */
export function usePageMeta(title: string, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${site.name} (${site.shortName})` : `${site.name} (${site.shortName})`;
    if (description) {
      let tag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (!tag) {
        tag = document.createElement('meta');
        tag.name = 'description';
        document.head.appendChild(tag);
      }
      tag.content = description;
    }
  }, [title, description]);
}

type HeadTag = { tag: 'meta' | 'link'; key: string; keyValue: string; attr: 'content' | 'href'; value: string | null };

/** Sets one <meta> or <link> tag, and returns how to put back what was there before. */
function setHeadTag({ tag, key, keyValue, attr, value }: HeadTag) {
  const selector = `${tag}[${key}="${keyValue}"]`;
  const existing = document.head.querySelector(selector);
  const before = existing?.getAttribute(attr) ?? null;
  const el = existing ?? document.head.appendChild(document.createElement(tag));
  el.setAttribute(key, keyValue);
  if (value) el.setAttribute(attr, value);
  else if (!existing) el.remove();
  return () => {
    const now = document.head.querySelector(selector);
    if (before === null) now?.remove();
    else now?.setAttribute(attr, before);
  };
}

/** SEO tags published for a conference page in ICF Admin (keywords, Open Graph title, canonical address, robots, Twitter card). */
export function useSeoTags(seo: ConferenceSeo | undefined) {
  useEffect(() => {
    if (!seo) return;
    const restore = [
      setHeadTag({ tag: 'meta', key: 'name', keyValue: 'keywords', attr: 'content', value: seo.metaKeywords }),
      setHeadTag({ tag: 'meta', key: 'property', keyValue: 'og:title', attr: 'content', value: seo.ogTitle }),
      setHeadTag({ tag: 'meta', key: 'name', keyValue: 'robots', attr: 'content', value: seo.robots }),
      setHeadTag({ tag: 'meta', key: 'name', keyValue: 'twitter:card', attr: 'content', value: seo.twitterCard }),
      setHeadTag({ tag: 'link', key: 'rel', keyValue: 'canonical', attr: 'href', value: seo.canonicalUrl }),
    ];
    // Leaving the page puts the site-wide tags back.
    return () => restore.forEach((undo) => undo());
  }, [seo]);
}
