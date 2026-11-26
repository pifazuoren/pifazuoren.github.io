import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import Lightbox from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import type { ControllerRef, SlideImage } from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import type { RenderableRoll } from './catalog';
import { imageUrl } from './catalog';
import { FilmShareLink } from './FilmShareLink';
import { formatDate, photoLabel } from './presentation';

type Props = {
  roll: RenderableRoll;
  photoId: string;
  originPhotoId: string;
  onPhotoChange: (id: string) => void;
  onClose: () => void;
};

// YARL owns navigation, zoom, inert siblings, and the single body scroll lock.
// This boundary only contains events within the modal and returns focus via the archive.
function containKeyboard(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key === 'Escape') event.preventDefault();
  if (event.key === 'Tab') {
    const focusable = [...event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
    )].filter(element => !element.closest('[inert]') && element.getClientRects().length > 0);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && (document.activeElement === first || !focusable.includes(document.activeElement as HTMLElement))) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }
  event.stopPropagation();
}

export function FilmViewer({ roll, photoId, originPhotoId, onPhotoChange, onClose }: Props) {
  const [retryByPhoto, setRetryByPhoto] = useState<Record<string, number>>({});
  const [zoom, setZoom] = useState(1);
  const controller = useRef<ControllerRef>(null);
  const notes = useRef<HTMLDivElement>(null);
  const restoreNotesFocus = useRef(false);
  const index = roll.photos.findIndex(photo => photo.id === photoId);
  const photo = roll.photos[index];
  const slides = useMemo<SlideImage[]>(() => roll.photos.map(item => {
    const attempt = Object.hasOwn(retryByPhoto, item.id) ? retryByPhoto[item.id] : 0;
    const url = (path: string) => imageUrl(path) + (attempt ? `?retry=${attempt}` : '');
    return {
      src: url(item.display.path), alt: item.alt, width: item.display.width, height: item.display.height,
      srcSet: item.responsive.map(variant => ({ src: url(variant.path), width: variant.width, height: variant.height })),
    };
  }), [roll.photos, retryByPhoto]);

  useLayoutEffect(() => {
    if (notes.current) notes.current.scrollTop = 0;
    if (restoreNotesFocus.current) {
      if (notes.current) notes.current.focus({ preventScroll: true });
      else controller.current?.focus();
      restoreNotesFocus.current = false;
    }
  }, [photoId]);

  if (!photo) return null;
  const frame = photoLabel(photo, index);
  const date = formatDate(photo.shotAt);
  const hasDescription = Boolean(photo.title?.trim() || photo.caption?.trim() || date || roll.provenance === 'demo-illustration');
  return <Lightbox open close={onClose} slides={slides} index={index} plugins={[Zoom]}
    toolbar={{ buttons: [<FilmShareLink key={photoId} roll={roll.id} photo={photoId} />, 'zoom', 'close'] }}
    carousel={{ finite: true, preload: 1, imageFit: 'contain', padding: 16 }}
    controller={{ ref: controller, closeOnEscape: true, closeOnBackdropClick: false, closeOnPullDown: false, closeOnPullUp: false }}
    animation={{ fade: 0, swipe: 220, navigation: 220 }}
    zoom={{ maxZoomPixelRatio: 1, scrollToZoom: true }}
    labels={{ Lightbox: 'Film viewer', Previous: 'Previous photo', Next: 'Next photo', Close: 'Close viewer' }}
    portal={{ root: document.body, container: {
      className: `film-viewer${hasDescription ? '' : ' film-viewer--minimal'}`,
      ...{ 'data-testid': 'film-viewer', 'data-photo-id': photoId, 'data-origin-photo-id': originPhotoId, 'data-zoom': zoom },
      onFocus: event => event.stopPropagation(),
      onKeyDown: containKeyboard,
      onKeyDownCapture: event => {
        const target = event.target as HTMLElement;
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-', '='].includes(event.key)
          && target.closest('input, textarea, [contenteditable="true"]')) event.stopPropagation();
      },
      onPointerDown: event => event.stopPropagation(),
      onPointerMove: event => event.stopPropagation(),
      onPointerUp: event => event.stopPropagation(),
      onClick: event => event.stopPropagation(),
      onDoubleClick: event => event.stopPropagation(),
      onWheel: event => event.stopPropagation(),
    } }}
    on={{ view: ({ index: nextIndex }) => {
      const next = roll.photos[nextIndex];
      if (next && next.id !== photoId) {
        restoreNotesFocus.current = Boolean(notes.current?.contains(document.activeElement));
        onPhotoChange(next.id);
      }
    }, zoom: ({ zoom: nextZoom }) => setZoom(nextZoom) }}
    render={{
      controls: () => <>
        <header className="film-viewer__heading"><span>Film Archive</span><strong title={roll.title}>{roll.title}</strong></header>
        <div className="film-viewer__footer">
          <div className="film-viewer__position" aria-live="polite" aria-atomic="true">
            <strong>{frame}</strong><span>{index + 1} / {roll.photos.length}</span>
          </div>
          {/* Replacing the scroll node also discards the previous photo's native scroll momentum. */}
          {hasDescription && <div key={photo.id} className="film-viewer__notes" ref={notes} role="region" tabIndex={0} aria-label="Photo information"
            onPointerDown={event => event.stopPropagation()} onPointerMove={event => event.stopPropagation()}
            onPointerUp={event => event.stopPropagation()}
            onWheelCapture={event => event.stopPropagation()}
            onKeyDown={event => {
              if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) event.stopPropagation();
            }}>
            {roll.provenance === 'demo-illustration' && <p className="film-viewer__demo">Demo illustration — not a personal photograph</p>}
            {(photo.title || date) && <p className="film-viewer__title">{photo.title && <strong>{photo.title}</strong>}{date && <span>{date}</span>}</p>}
            {photo.caption && <p>{photo.caption}</p>}
          </div>}
        </div>
      </>,
      iconError: () => <div className="film-viewer__error" role="alert"
        onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}>
        <p>This photo could not be loaded.</p>
        <div><button type="button" onClick={() => {
          controller.current?.focus();
          setRetryByPhoto(attempts => ({ ...attempts, [photo.id]: (Object.hasOwn(attempts, photo.id) ? attempts[photo.id] : 0) + 1 }));
        }}>Retry photo</button>
          <button type="button" onClick={onClose}>Return to index</button></div>
      </div>,
    }} />;
}
