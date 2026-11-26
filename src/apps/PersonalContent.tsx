import { contentTitles, siteContent } from '../content/siteContent';
import type { ContentId } from '../content/siteContent';
import { DeskNotes } from './DeskNotes';
import './content.css';
import './reading.css';

type Props = { id: Exclude<ContentId, 'photography'>; onOpen: (id: ContentId) => void };

export function PersonalContent({ id, onOpen }: Props) {
  if (id === 'about') {
    return (
      <article className="personal-content personal-content--about">
        <img className="personal-content__portrait" {...siteContent.portrait} decoding="async" />
        <h2 lang="zh-Hans">{siteContent.name}</h2>
        {siteContent.about.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        <p>{siteContent.interests}</p>
      </article>
    );
  }

  if (id === 'research') {
    return (
      <article className="personal-content">
        <section className="personal-content__section">
          <h2>Questions</h2>
          <ul>{siteContent.researchQuestions.map(question => <li key={question}>{question}</li>)}</ul>
        </section>
        <section className="personal-content__section">
          <h2>Current work</h2>
          <p>{siteContent.research}</p>
        </section>
        <section className="personal-content__section">
          <h2>Public records</h2>
          <p><a href={siteContent.github} target="_blank" rel="noopener noreferrer">GitHub profile ↗</a></p>
        </section>
      </article>
    );
  }

  if (id === 'projects') {
    return (
      <section className="personal-content" aria-label="Projects folder">
        <p className="personal-content__count">{siteContent.projects.length} project</p>
        {siteContent.projects.map(project => <article className="personal-content__project" key={project.href}>
          <p className="personal-content__eyebrow">{project.kind}</p>
          <h2>{project.title}</h2>
          <p>{project.description}</p>
          <p>{project.approach}</p>
          <h3>Working today</h3>
          <ul>{project.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
          <div className="personal-content__project-images">
            {project.images.map(({ caption, ...image }) => <figure key={image.src}>
              <a href={image.src} target="_blank" rel="noopener noreferrer"><img {...image} loading="lazy" decoding="async" /></a>
              <figcaption>{caption}</figcaption>
            </figure>)}
          </div>
          <p><a href={project.href} target="_blank" rel="noopener noreferrer">Project source on GitHub ↗</a> · <a href="/review.html" target="_blank" rel="noopener noreferrer">Hardware references ↗</a></p>
        </article>)}
      </section>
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

  return <DeskNotes />;
}
