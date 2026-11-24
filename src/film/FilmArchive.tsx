import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Photo, RenderableRoll } from './catalog';
import { imageUrl, loadCatalog } from './catalog';
import { FilmViewer } from './FilmViewer';
import { periodLabel, photoLabel } from './presentation';
import './film.css';

type Props = { open: boolean; viewKey: string };
type ViewerSession = {
  rollId: string;
  photoId: string;
  originPhotoId: string;
  originScrollTop: number;
  viewKey: string;
};

function DiskIcon({ cover }: { cover?: Photo }) {
  return <svg viewBox="0 0 40 44" width="40" height="44" aria-hidden="true" shapeRendering="crispEdges">
    <path d="M3 1h30l6 6v36H1V3h2Z" fill="white" stroke="currentColor" strokeWidth="2" />
    <path d="M9 2h22v14H9Z" fill="white" stroke="currentColor" strokeWidth="2" />
    <path d="M23 3h5v10h-5Z" fill="currentColor" />
    <path d="M7 24h26v18H7Z" fill="white" stroke="currentColor" strokeWidth="2" />
    {cover ? <image href={imageUrl(cover.monochromeThumbnail.path)} x="8" y="25" width="24" height="16" preserveAspectRatio="xMidYMid meet" />
      : <path d="M11 29h18M11 34h13" fill="none" stroke="currentColor" strokeWidth="2" />}
  </svg>;
}

function EmptyArchive() {
  return <div className="film-empty" data-testid="film-empty">
    <svg className="film-empty__drawing" width="136" height="94" viewBox="0 0 136 94" fill="none" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M29 37V18h78v19M39 18V8h58v10M35 25h66M35 31h66" stroke="currentColor" strokeWidth="2" />
      <path d="M20 38h96l10 18v30H10V56Z" fill="white" stroke="currentColor" strokeWidth="2" />
      <path d="M11 56h114M20 38l8 18M116 38l-8 18M51 66h34v11H51Z" stroke="currentColor" strokeWidth="2" />
      <path d="M59 71h18M3 89h130" stroke="currentColor" strokeWidth="2" />
    </svg>
    <h3>No rolls archived yet.</h3>
  </div>;
}

function RollDetails({ roll }: { roll: RenderableRoll }) {
  const period = periodLabel(roll);
  const facts = [
    ['Dates', period], ['Places', roll.places?.join(' / ')],
    ['Camera', roll.camera], ['Lens', roll.lens], ['Film', roll.film?.stock],
    ['Box ISO', roll.film?.boxIso?.toString()], ['Exposure index', roll.film?.exposureIndex?.toString()],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));
  return <>
    {facts.length > 0 && <dl className="film-roll-facts">
      {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>}
    {roll.note && (roll.note.length > 320
      ? <details className="film-note"><summary>Roll notes</summary><p>{roll.note}</p></details>
      : <div className="film-note"><p>{roll.note}</p></div>)}
  </>;
}

function Thumbnail({ photo }: { photo: Photo }) {
  const [failed, setFailed] = useState(false);
  return failed
    ? <span className="film-thumbnail-error">Preview unavailable<br /><span>Open to view photo</span></span>
    : <img className="film-thumbnail" src={imageUrl(photo.monochromeThumbnail.path)}
      width={photo.monochromeThumbnail.width} height={photo.monochromeThumbnail.height}
      alt={photo.alt} loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)} />;
}

export function FilmArchive({ open, viewKey }: Props) {
  const root = useRef<HTMLElement>(null);
  const returnButton = useRef<HTMLButtonElement>(null);
  const originTrigger = useRef<HTMLButtonElement | null>(null);
  const scrollByRoll = useRef(new Map<string, number>());
  const catalogScroll = useRef(0);
  const pendingScroll = useRef<number | null>(null);
  const pendingFocus = useRef<{ kind: 'index' } | { kind: 'catalog'; rollId: string } | null>(null);
  const rollButtons = useRef(new Map<string, HTMLButtonElement>());
  const restoreFrame = useRef<number | undefined>(undefined);
  const [rolls, setRolls] = useState<RenderableRoll[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [rollId, setRollId] = useState<string | null>(null);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [viewer, setViewer] = useState<ViewerSession | null>(null);
  const currentRoll = rolls.find(roll => roll.id === rollId);
  const viewerRoll = viewer && rolls.find(roll => roll.id === viewer.rollId);
  const activeViewer = open && viewer?.viewKey === viewKey && viewerRoll
    && viewerRoll.photos.some(photo => photo.id === viewer.photoId) ? viewer : null;
  const getScrollHost = () => root.current?.closest<HTMLElement>('.finder-window-content');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setStatus('loading');
    loadCatalog().then(catalog => {
      if (cancelled) return;
      setRolls(catalog.rolls);
      setStatus('ready');
    }).catch(() => { if (!cancelled) setStatus('error'); });
    return () => { cancelled = true; };
  }, [loadAttempt, open]);

  useEffect(() => {
    if (!open || (viewer && viewer.viewKey !== viewKey)) setViewer(null);
  }, [open, viewKey, viewer]);

  useEffect(() => {
    if (status !== 'ready') return;
    if (rollId && !currentRoll) {
      pendingScroll.current = catalogScroll.current;
      pendingFocus.current = { kind: 'catalog', rollId };
      setRollId(null);
      setSelectedPhotoId(null);
    }
    if (viewer && (!viewerRoll || !viewerRoll.photos.some(photo => photo.id === viewer.photoId))) {
      setViewer(null);
    }
  }, [status, rollId, currentRoll, viewer, viewerRoll]);

  useLayoutEffect(() => {
    const host = getScrollHost();
    if (host && pendingScroll.current !== null) host.scrollTop = pendingScroll.current;
    pendingScroll.current = null;
    const focus = pendingFocus.current;
    if (focus) {
      const target = focus.kind === 'index' ? returnButton.current
        : rollButtons.current.get(focus.rollId) ?? root.current?.querySelector<HTMLButtonElement>('button') ?? root.current;
      target?.focus({ preventScroll: true });
      pendingFocus.current = null;
    }
  }, [rollId]);

  useEffect(() => () => {
    if (restoreFrame.current !== undefined) cancelAnimationFrame(restoreFrame.current);
  }, []);

  function openRoll(roll: RenderableRoll) {
    catalogScroll.current = getScrollHost()?.scrollTop ?? 0;
    pendingScroll.current = scrollByRoll.current.get(roll.id) ?? 0;
    pendingFocus.current = { kind: 'index' };
    setRollId(roll.id);
    setSelectedPhotoId(null);
  }

  function allRolls() {
    if (rollId) scrollByRoll.current.set(rollId, getScrollHost()?.scrollTop ?? 0);
    pendingScroll.current = catalogScroll.current;
    if (rollId) pendingFocus.current = { kind: 'catalog', rollId };
    setViewer(null);
    setRollId(null);
    setSelectedPhotoId(null);
  }

  function openPhoto(roll: RenderableRoll, photo: Photo, trigger: HTMLButtonElement) {
    if (restoreFrame.current !== undefined) cancelAnimationFrame(restoreFrame.current);
    const originScrollTop = getScrollHost()?.scrollTop ?? 0;
    originTrigger.current = trigger;
    scrollByRoll.current.set(roll.id, originScrollTop);
    setSelectedPhotoId(photo.id);
    setViewer({ rollId: roll.id, photoId: photo.id, originPhotoId: photo.id, originScrollTop, viewKey });
  }

  function closeViewer() {
    const session = viewer;
    setViewer(null);
    if (!session || !open || session.viewKey !== viewKey) return;
    restoreFrame.current = requestAnimationFrame(() => {
      const host = getScrollHost();
      if (!host || host.closest('[hidden]')) return;
      host.scrollTop = session.originScrollTop;
      const trigger = originTrigger.current;
      const fallback = returnButton.current ?? root.current?.querySelector<HTMLButtonElement>('button') ?? root.current;
      (trigger?.isConnected ? trigger : fallback)?.focus({ preventScroll: true });
    });
  }

  const loadError = status === 'error' && <div className="film-status" data-testid="film-catalog-error" role="alert">
    <h3>{currentRoll ? 'This roll could not be refreshed.' : 'The archive could not be opened.'}</h3>
    <button className="film-button" onClick={() => setLoadAttempt(attempt => attempt + 1)}>Retry archive</button>
  </div>;

  return <section className="film-archive" data-testid="film-archive" ref={root} tabIndex={-1} aria-label="Film Archive">
    {currentRoll ? <>
      <header className="film-index-toolbar">
        <button className="film-button" ref={returnButton} aria-label="All rolls" onClick={allRolls}>← All rolls</button>
        <h2>{currentRoll.title}</h2>
        <span>{currentRoll.photos.length} {currentRoll.photos.length === 1 ? 'photo' : 'photos'}</span>
      </header>
      <p className="film-roll-stamp">{currentRoll.id}{currentRoll.provenance === 'demo-illustration'
        && <span aria-label="Demo illustrations — not personal photographs"> · Demo illustrations</span>}</p>
      {loadError}
      <div className="film-contact-sheet" data-testid="film-contact-sheet">
        {currentRoll.photos.map((photo, index) => <button key={photo.id} type="button"
          className={`film-photo${selectedPhotoId === photo.id ? ' is-selected' : ''}`}
          data-testid={`film-photo-${photo.id}`} aria-label={`View ${photoLabel(photo, index)}`}
          onClick={event => { event.stopPropagation(); openPhoto(currentRoll, photo, event.currentTarget); }}>
          <span className="film-photo__image"><Thumbnail photo={photo} /></span>
          <span className="film-photo__label">{photoLabel(photo, index)}</span>
        </button>)}
      </div>
      <div className="film-roll-details"><RollDetails roll={currentRoll} /></div>
    </> : <>
      <header className="film-heading film-heading--catalog">
        <h2>Film Archive</h2>
      </header>
      {status === 'loading' ? <p className="film-status" role="status">Opening the archive…</p>
        : status === 'error' ? loadError
          : rolls.length === 0 ? <EmptyArchive />
            : <>
              {rolls.some(roll => roll.provenance === 'demo-illustration') && <p className="film-demo-notice">Demo illustrations — not personal photographs</p>}
              <div className="film-roll-catalog">
                {rolls.map(roll => <button key={roll.id} className="film-roll" type="button"
                  ref={element => { if (element) rollButtons.current.set(roll.id, element); else rollButtons.current.delete(roll.id); }}
                  data-testid={`film-roll-${roll.id}`} aria-label={`Open roll: ${roll.title}`}
                  onClick={() => openRoll(roll)}>
                  <DiskIcon cover={roll.photos.find(photo => photo.id === roll.coverPhotoId) ?? roll.photos[0]} />
                  <span className="film-roll__copy"><strong>{roll.title}</strong><span className="film-roll__id">{roll.id}</span>
                    {periodLabel(roll) && <span>{periodLabel(roll)}</span>}
                    {roll.film?.stock && <span>{roll.film.stock}</span>}
                    <span>{roll.photos.length} {roll.photos.length === 1 ? 'photo' : 'photos'}</span>
                  </span>
                </button>)}
              </div>
            </>}
    </>}
    {activeViewer && viewerRoll && <FilmViewer roll={viewerRoll} photoId={activeViewer.photoId}
      originPhotoId={activeViewer.originPhotoId} onClose={closeViewer}
      onPhotoChange={photoId => setViewer(session => session ? { ...session, photoId } : null)} />}
  </section>;
}
