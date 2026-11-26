/** Metadata only. Article prose is read from the preserved original HTML. */
export const deskNotes = [
  { slug: '2026-03-21-desk-notes-opens', title: 'Desk Notes Opens', date: '2026-03-21', kind: 'note',
    excerpt: 'A short opener explaining what belongs in this archive and why it lives separately from the homepage.' },
  { slug: '2026-03-21-photo-roll-template', title: 'Photo Roll Template', date: '2026-03-21', kind: 'template',
    excerpt: 'A starter format for image-led entries: a few photos, a short caption trail, and one compact reflection.' },
  { slug: '2026-03-20-short-thought-template', title: 'Short Thought Template', date: '2026-03-20', kind: 'template',
    excerpt: 'A text-first entry pattern for quick fragments, unfinished ideas, or one-day mood logs.' },
].map(note => ({ ...note, href: `/blog/${note.slug}.html`, file: `blog/${note.slug}.html` }));

export const publishedNotes = deskNotes.filter(note => note.kind !== 'template');

/** Only extracts prose from repository-owned, audited HTML, never fetched user input. */
export function noteBodyFromLegacy(html) {
  const article = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/)?.[0];
  const body = article?.match(/<p class="post-intro">[\s\S]*?(?=<div class="footer-links">)/)?.[0]?.trim();
  if (!body || /<script\b|\son\w+\s*=/i.test(body)) throw new Error('Unexpected legacy article structure; inspect the original before publishing');
  return body;
}
