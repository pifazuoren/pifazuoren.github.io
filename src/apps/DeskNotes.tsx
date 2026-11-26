import { useLayoutEffect, useRef, useState } from 'react';
import { noteDocuments } from '../content/noteDocuments';

export function DeskNotes() {
  const [slug, setSlug] = useState<string | null>(() => {
    const requested = new URLSearchParams(window.location.search).get('note');
    return noteDocuments.some(note => note.slug === requested) ? requested : null;
  });
  const host = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const listLinks = useRef(new Map<string, HTMLAnchorElement>());
  const listPosition = useRef(0);
  const lastOpened = useRef<string | null>(null);
  const navigating = useRef(false);
  const note = noteDocuments.find(item => item.slug === slug);

  useLayoutEffect(() => {
    if (!navigating.current) return;
    const pane = host.current?.closest<HTMLElement>('.finder-window-content');
    if (note) {
      if (pane) pane.scrollTop = 0;
      heading.current?.focus({ preventScroll: true });
    } else {
      if (lastOpened.current) listLinks.current.get(lastOpened.current)?.focus({ preventScroll: true });
      if (pane) pane.scrollTop = listPosition.current;
    }
    navigating.current = false;
  }, [note]);

  return <section ref={host} className="personal-content personal-content--notes" aria-label="Desk Notes archive">
    {note ? <>
      <nav className="personal-content__reading-nav" aria-label="Note navigation">
        <button type="button" className="personal-content__button" onClick={() => { navigating.current = true; setSlug(null); }}>← Desk Notes</button>
        <a href={note.href} target="_blank" rel="noopener noreferrer">Open reading page ↗</a>
      </nav>
      <article className="note-document" aria-labelledby="desk-note-title">
        <header className="note-document__heading">
          <p className="personal-content__eyebrow"><time dateTime={note.date}>{note.date}</time> · Note</p>
          <h2 id="desk-note-title" ref={heading} tabIndex={-1}>{note.title}</h2>
        </header>
        <div className="note-document__prose" dangerouslySetInnerHTML={{ __html: note.body }} />
      </article>
    </> : <>
      <p className="personal-content__count">{noteDocuments.length} {noteDocuments.length === 1 ? 'entry' : 'entries'}</p>
      <ol className="personal-content__notes">
        {noteDocuments.map(item => <li key={item.slug}>
          <a href={item.href} ref={element => { if (element) listLinks.current.set(item.slug, element); else listLinks.current.delete(item.slug); }}
            onClick={event => {
              if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              listPosition.current = host.current?.closest<HTMLElement>('.finder-window-content')?.scrollTop ?? 0;
              lastOpened.current = item.slug; navigating.current = true; setSlug(item.slug);
            }}>{item.title}</a>
          <p className="personal-content__eyebrow"><time dateTime={item.date}>{item.date}</time> · Note</p>
          <p>{item.excerpt}</p>
        </li>)}
      </ol>
      <p className="personal-content__small"><a href="/blog.html" target="_blank" rel="noopener noreferrer">Open reading archive ↗</a></p>
    </>}
  </section>;
}
