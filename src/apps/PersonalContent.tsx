import { contentTitles, siteContent } from '../content/siteContent';
import type { ContentId } from '../content/siteContent';
import { PixelIcon } from '../finder/PixelIcon';
import './content.css';

type Props = { id: ContentId; onOpen: (id: ContentId) => void };

export function PersonalContent({ id, onOpen }: Props) {
  if (id === 'about') {
    return (
      <article className="personal-content personal-content--about">
        <img className="personal-content__portrait" {...siteContent.portrait} decoding="async" />
        <h2 lang="zh-Hans">{siteContent.name}</h2>
        {siteContent.about.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        <button className="personal-content__button" type="button" onClick={() => onOpen('interests')}>
          Interests…
        </button>
      </article>
    );
  }

  if (id === 'research' || id === 'interests') {
    return (
      <article className="personal-content">
        <p>{siteContent[id]}</p>
      </article>
    );
  }

  if (id === 'projects') {
    return (
      <section className="personal-content personal-content--empty" aria-label="Projects folder">
        <p className="personal-content__count">0 items</p>
        <PixelIcon kind="folder" />
        <p>This folder is empty.</p>
      </section>
    );
  }

  if (id === 'photography') {
    return (
      <article className="personal-content">
        <p className="personal-content__count">0 photos</p>
        <p>{siteContent.interests}</p>
        <button className="personal-content__button" type="button" onClick={() => onOpen('notes')}>
          Desk Notes…
        </button>
      </article>
    );
  }

  if (id === 'contact') {
    return (
      <section className="personal-content" aria-label="Contact details">
        <dl className="personal-content__contacts">
          <dt>GitHub</dt>
          <dd><a href={siteContent.github} target="_blank" rel="noopener noreferrer">github.com/pifazuoren</a></dd>
          <dt>Email</dt>
          <dd><a href={`mailto:${siteContent.email}`}>{siteContent.email}</a></dd>
        </dl>
        <div className="personal-content__rule" />
        <p className="personal-content__small">QR Contact</p>
        <div className="personal-content__actions">
          <button className="personal-content__button" type="button" onClick={() => onOpen('wechat')}>WeChat…</button>
          <button className="personal-content__button" type="button" onClick={() => onOpen('rednote')}>Rednote…</button>
        </div>
      </section>
    );
  }

  if (id === 'wechat' || id === 'rednote') {
    const qr = siteContent.qr[id];
    return (
      <section className="personal-content personal-content--qr" aria-label={`${contentTitles[id]} QR contact`}>
        <p lang="zh-Hans">披发左衽</p>
        <a className="personal-content__qr-link" href={qr.src} target="_blank" rel="noopener noreferrer" aria-label={`Open full-size ${contentTitles[id]} QR code`}>
          <img {...qr} decoding="async" />
        </a>
        <p><a href={qr.src} target="_blank" rel="noopener noreferrer">Open full-size image</a></p>
      </section>
    );
  }

  return (
    <section className="personal-content" aria-label="Desk Notes archive">
      <p className="personal-content__count">3 entries</p>
      <ol className="personal-content__notes">
        {siteContent.notes.map((note) => (
          <li key={note.href}>
            <a href={note.href} target="_blank" rel="noopener noreferrer">{note.title}</a>
            <p className="personal-content__small"><time dateTime={note.date}>{note.date}</time> · {note.kind}</p>
            <p>{note.excerpt}</p>
          </li>
        ))}
      </ol>
      <p><a href={siteContent.archive} target="_blank" rel="noopener noreferrer">Open archive</a></p>
      <p className="personal-content__small">
        Inspired by the calm archive rhythm of{' '}
        <a href={siteContent.archiveReference} target="_blank" rel="noopener noreferrer">this reference</a>.
      </p>
    </section>
  );
}
