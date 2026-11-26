import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { deskNotes, publishedNotes, noteBodyFromLegacy } from '../src/content/deskNotes.mjs';

const escape = value => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const readingRoutePaths = new Set(['/blog.html', '/legacy/blog.html', ...deskNotes.flatMap(note => [note.href, `/legacy${note.href}`])]);
export const isReadingRoute = pathname => readingRoutePaths.has(pathname);

function page(title, description, canonical, content, footer = '') {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)} · Desk Notes</title>
  <meta name="description" content="${escape(description)}">
  <meta property="og:title" content="${escape(title)} · Desk Notes">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:image" content="https://pifazuoren.github.io/share/macintosh-film-archive.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="canonical" href="https://pifazuoren.github.io${canonical}">
  <link rel="stylesheet" href="/reading.css">
</head>
<body class="reading-page">
  <a class="reading-page__skip" href="#content">Skip to content</a>
  <div class="reading-page__shell">
    <nav class="reading-page__nav" aria-label="Reading navigation">
      <a href="/">Home</a><a href="/blog.html">Desk Notes</a>
    </nav>
    <main id="content">${content}</main>
    <footer class="reading-page__footer">${footer}</footer>
  </div>
</body>
</html>
`;
}

export async function readingRoutes(root) {
  const routes = new Map();
  for (const note of deskNotes) {
    const original = await readFile(join(root, 'public/legacy', note.file), 'utf8');
    const body = noteBodyFromLegacy(original);
    const html = page(note.title, note.excerpt, note.href, `<article class="note-document" aria-labelledby="note-title">
      <header class="note-document__heading"><p class="reading-page__meta"><time datetime="${note.date}">${note.date}</time> · ${note.kind === 'template' ? 'Writing template' : 'Note'}</p><h1 id="note-title">${escape(note.title)}</h1></header>
      <div class="note-document__prose">${body}</div>
    </article>`, note.kind === 'template' ? '<p><a href="/blog.html">Back to Desk Notes</a></p>'
      : `<p><a href="/?open=notes&amp;note=${note.slug}">Read in Macintosh</a></p>`);
    routes.set(note.href, html);
    routes.set(`/legacy${note.href}`, html);
  }
  const archive = page('Desk Notes', 'Short daily fragments and personal notes.', '/blog.html', `<article class="note-document">
    <header class="note-document__heading"><p class="reading-page__meta">${publishedNotes.length} ${publishedNotes.length === 1 ? 'entry' : 'entries'}</p><h1>Desk Notes</h1></header>
    <p>A running archive for small daily entries, loose observations, and photo-led notes.</p>
    <ol class="reading-archive">${publishedNotes.map(note => `<li><h2><a href="${note.href}">${escape(note.title)}</a></h2><p class="reading-page__meta"><time datetime="${note.date}">${note.date}</time></p><p>${escape(note.excerpt)}</p></li>`).join('\n')}</ol>
  </article>`, '<p>Inspired by the calm archive rhythm of <a href="https://aritang.github.io/archives/" target="_blank" rel="noopener noreferrer">this reference</a>.</p>');
  routes.set('/blog.html', archive);
  routes.set('/legacy/blog.html', archive);
  return routes;
}

export async function writeReadingPages(root, output) {
  for (const [route, html] of await readingRoutes(root)) {
    const file = join(root, output, route.slice(1));
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html);
  }
  await writeFile(join(root, output, 'reading.css'), await readFile(join(root, 'src/apps/reading.css')));
}

/** Development serves the same static documents as the production build. */
export function readingPagesPlugin(root) {
  return {
    name: 'desk-notes-reading-pages',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const { pathname, searchParams } = new URL(request.url ?? '/', 'http://localhost');
        // DeskNotes imports these same source files as Vite modules.
        if (searchParams.has('import') || searchParams.has('raw') || searchParams.has('url')) return next();
        if (!isReadingRoute(pathname) && pathname !== '/reading.css') return next();
        try {
          const body = pathname === '/reading.css' ? await readFile(join(root, 'src/apps/reading.css'), 'utf8') : (await readingRoutes(root)).get(pathname);
          response.setHeader('Content-Type', pathname.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8');
          response.end(body);
        } catch (error) { next(error); }
      });
    },
  };
}
