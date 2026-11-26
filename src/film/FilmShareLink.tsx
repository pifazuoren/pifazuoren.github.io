import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { filmShareUrl } from './filmLinks';
import './filmShare.css';

export function FilmShareLink({ roll, photo, children }: { roll: string; photo?: string; children?: ReactNode }) {
  const href = filmShareUrl(roll, photo);
  const label = photo ? 'Copy photo link' : 'Copy roll link';
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return <a className="film-share" href={href} aria-label={label} title={label}
    onClick={async event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      try {
        await navigator.clipboard.writeText(href);
        setCopied(true);
      } catch {
        window.prompt('复制这个链接', href);
      }
    }}>
    {children}
    <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d={copied ? 'm2 8 4 4 8-9' : 'm6 10 4-4 M6.5 5.5 9 3a3 3 0 0 1 4 4l-2.5 2.5 M9.5 10.5 7 13a3 3 0 0 1-4-4l2.5-2.5'} />
    </svg>
    <span role="status" className="film-share__status">{copied ? 'Link copied' : ''}</span>
  </a>;
}
