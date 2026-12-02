import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Photo, RenderableRoll } from './catalog';
import { imageUrl, loadCatalog } from './catalog';
import { FilmViewer } from './FilmViewer';
import { FilmShareLink } from './FilmShareLink';
import { syncFilmAddress } from './filmLinks';
import { archiveNumber, compactPeriodLabel, photoLabel } from './presentation';
import { filmStockCovers, getFilmStockCover } from './stockCovers';
import './film.css';

type Props = { open: boolean; viewKey: string };
type ViewerSession = {
  rollId: string; photoId: string; originPhotoId: string; originScrollTop: number | null; viewKey: string;
};

function FolderIcon() {
  return <svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true" fill="none" shapeRendering="crispEdges">
    <path d="M1 4h8l2 2h10v11H1ZM2 4V1h6l3 3" fill="white" stroke="currentColor" strokeWidth="1.5" />
  </svg>;
}

function NoteIcon() {
  return <svg width="12" height="15" viewBox="0 0 12 15" aria-hidden="true" fill="none" shapeRendering="crispEdges">
    <path d="M1 1h7l3 3v10H1ZM8 1v4h3M3 7h6M3 9h6M3 11h5" stroke="currentColor" />
  </svg>;
}

function StockCover({ stock }: { stock?: string }) {
  const cover = getFilmStockCover(stock);
  return cover ? <img className="film-stock-cover" data-testid="film-stock-cover" data-stock={cover.stock}
    src={cover.src} alt={cover.alt} loading="lazy" decoding="async" draggable={false} />
    : <svg className="film-stock-cover film-stock-cover--generic" data-testid="film-stock-cover-generic" width="42" height="34" viewBox="0 0 42 34" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M3 3h36v28H3Z" fill="white" stroke="currentColor" strokeWidth="2" />
      <path d="M3 12h36M8 18h26M8 23h18" stroke="currentColor" strokeWidth="2" />
    </svg>;
}

function EmptyArchive() {
  return <div className="film-empty" data-testid="film-empty">
    <svg className="film-empty__drawing" width="96" height="68" viewBox="0 0 136 94" fill="none" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M29 37V18h78v19M39 18V8h58v10M35 25h66M35 31h66" stroke="currentColor" strokeWidth="2" />
      <path d="M20 38h96l10 18v30H10V56Z" fill="white" stroke="currentColor" strokeWidth="2" />
      <path d="M11 56h114M20 38l8 18M116 38l-8 18M51 66h34v11H51Z" stroke="currentColor" strokeWidth="2" />
      <path d="M59 71h18M3 89h130" stroke="currentColor" strokeWidth="2" />
    </svg>
    <h3>No rolls archived yet.</h3>
  </div>;
}

function RollDetails({ roll }: { roll: RenderableRoll }) {
  const facts = [
    ['Places', roll.places?.join(' / ')], ['Camera', roll.camera], ['Lens', roll.lens],
    ['Box ISO', roll.film?.boxIso?.toString()], ['Exposure index', roll.film?.exposureIndex?.toString()],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));
  return <>
    {roll.note?.trim() && <section className="film-note" data-testid="film-notes" aria-label="Roll notes">
      <h3><NoteIcon />Notes</h3><p>{roll.note}</p>
    </section>}
    {facts.length > 0 && <dl className="film-roll-facts">
      {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>}
  </>;
}

function Thumbnail({ photo }: { photo: Photo }) {
  const [failed, setFailed] = useState(false);
  return failed ? <span className="film-thumbnail-error">Preview unavailable</span>
    : <img className="film-thumbnail" src={imageUrl(photo.monochromeThumbnail.path)}
      width={photo.monochromeThumbnail.width} height={photo.monochromeThumbnail.height}
      alt={photo.alt} loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)} />;
}

const stockId = (stock: string) => stock.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function FilmArchive({ open, viewKey }: Props) {
  const root = useRef<HTMLElement>(null);
  const detail = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLElement>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const returnButton = useRef<HTMLButtonElement>(null);
  const originTrigger = useRef<HTMLButtonElement | null>(null);
  const scrollByRoll = useRef(new Map<string, number>());
  const pendingScroll = useRef<number | null>(null);
  const pendingFocus = useRef<'detail' | 'list' | null>(null);
  const rollButtons = useRef(new Map<string, HTMLButtonElement>());
  const stockButtons = useRef(new Map<string, HTMLButtonElement>());
  const restoreFrame = useRef<number | undefined>(undefined);
  const initialized = useRef(false);
  const liveView = useRef(viewKey);
  useLayoutEffect(() => { liveView.current = viewKey; }, [viewKey]);
  const [rolls, setRolls] = useState<RenderableRoll[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [rollId, setRollId] = useState<string | null>(null);
  const [selectedStock, setSelectedStock] = useState(filmStockCovers[0]?.stock);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [linkNotice, setLinkNotice] = useState('');
  const [viewer, setViewer] = useState<ViewerSession | null>(null);
  const [compact, setCompact] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [density, setDensity] = useState<'large' | 'compact'>('large');
  const [columns, setColumns] = useState(4);
  const currentRoll = rolls.find(roll => roll.id === rollId);
  const viewerRoll = viewer && rolls.find(roll => roll.id === viewer.rollId);
  const activeViewer = open && viewer?.viewKey === viewKey && viewerRoll
    && viewerRoll.photos.some(photo => photo.id === viewer.photoId) ? viewer : null;

  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const measure = () => {
      setCompact(node.clientWidth < 330 || (window.innerWidth < 700 && node.getBoundingClientRect().width < 440));
      const preferredColumns = density === 'large' ? 4 : 6;
      const scale = Number.parseFloat(getComputedStyle(node).getPropertyValue('--finder-scale')) || 1;
      const width = (sheet.current?.clientWidth ?? 0) * scale;
      // Keep the miniature desktop recognizable; enlarged views use their actual screen space.
      setColumns(viewKey === 'overview' || !width ? preferredColumns
        : Math.max(1, Math.min(preferredColumns, Math.floor(width / (density === 'large' ? 88 : 56)))));
    };
    let frame = 0;
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    observer.observe(node);
    if (sheet.current) observer.observe(sheet.current);
    const screen = node.closest('.crt-raster');
    if (screen) observer.observe(screen);
    schedule();
    window.addEventListener('resize', schedule);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('resize', schedule); };
  }, [viewKey, currentRoll?.id, density]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setStatus('loading');
    loadCatalog().then(catalog => {
      if (cancelled) return;
      const params = new URLSearchParams(window.location.search);
      const linkedRoll = !initialized.current && catalog.rolls.find(roll => roll.id === params.get('roll'));
      if (!initialized.current) {
        setDirectoryOpen(catalog.rolls.length === 0 && filmStockCovers.length > 0);
        const photo = linkedRoll && linkedRoll.photos.find(item => item.id === params.get('photo'));
        if (params.has('roll') && !linkedRoll) setLinkNotice('This shared roll is unavailable.');
        else if (params.has('photo') && !photo) setLinkNotice('This shared scan is unavailable.');
        if (linkedRoll && photo) {
          setSelectedPhotoId(photo.id);
          setViewer({ rollId: linkedRoll.id, photoId: photo.id, originPhotoId: photo.id, originScrollTop: null, viewKey: liveView.current });
        }
        initialized.current = true;
      }
      setRolls(catalog.rolls);
      setRollId(previous => {
        if (linkedRoll) return linkedRoll.id;
        if (catalog.rolls.some(roll => roll.id === previous)) return previous;
        if (previous) { pendingScroll.current = 0; pendingFocus.current = 'detail'; }
        return catalog.rolls[0]?.id ?? null;
      });
      setStatus('ready');
    }).catch(() => { if (!cancelled) setStatus('error'); });
    return () => { cancelled = true; };
  }, [loadAttempt, open]);

  useEffect(() => {
    if (!open || status === 'ready') syncFilmAddress(open, rollId, activeViewer?.photoId);
  }, [open, status, rollId, activeViewer?.photoId]);

  useEffect(() => {
    if (!open) setLinkNotice('');
    if (!open || (viewer && viewer.viewKey !== viewKey)) setViewer(null);
  }, [open, viewKey, viewer]);

  useEffect(() => {
    if (viewer && (!viewerRoll || !viewerRoll.photos.some(photo => photo.id === viewer.photoId))) setViewer(null);
  }, [viewer, viewerRoll]);

  useLayoutEffect(() => {
    if (detail.current && pendingScroll.current !== null) detail.current.scrollTop = pendingScroll.current;
    pendingScroll.current = null;
    if (pendingFocus.current) {
      const target = pendingFocus.current === 'detail' ? detailHeading.current ?? detail.current
        : (rollId ? rollButtons.current.get(rollId) : stockButtons.current.get(selectedStock ?? '')) ?? list.current;
      target?.focus({ preventScroll: true });
      pendingFocus.current = null;
    }
  }, [rollId, selectedStock, directoryOpen]);

  useEffect(() => () => {
    if (restoreFrame.current !== undefined) cancelAnimationFrame(restoreFrame.current);
  }, []);

  function openRoll(roll: RenderableRoll) {
    setLinkNotice('');
    if (rollId && !detail.current?.hidden) scrollByRoll.current.set(rollId, detail.current?.scrollTop ?? 0);
    pendingScroll.current = scrollByRoll.current.get(roll.id) ?? 0;
    pendingFocus.current = 'detail';
    setRollId(roll.id);
    setDirectoryOpen(false);
    setSelectedPhotoId(null);
    if (roll.id === rollId && !directoryOpen) {
      pendingFocus.current = null;
      pendingScroll.current = null;
      detailHeading.current?.focus({ preventScroll: true });
    }
  }

  function allRolls() {
    if (compact && !directoryOpen) {
      if (rollId) scrollByRoll.current.set(rollId, detail.current?.scrollTop ?? 0);
      pendingFocus.current = 'list';
      setDirectoryOpen(true);
    } else if (compact) {
      pendingScroll.current = rollId ? scrollByRoll.current.get(rollId) ?? 0 : 0;
      pendingFocus.current = 'detail';
      setDirectoryOpen(false);
    } else {
      const target = rollId ? rollButtons.current.get(rollId) : stockButtons.current.get(selectedStock ?? '');
      target?.focus({ preventScroll: true });
    }
  }

  function openPhoto(roll: RenderableRoll, photo: Photo, trigger: HTMLButtonElement) {
    setLinkNotice('');
    if (restoreFrame.current !== undefined) cancelAnimationFrame(restoreFrame.current);
    const originScrollTop = detail.current?.scrollTop ?? 0;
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
      const host = detail.current;
      if (!host || host.closest('[hidden]')) return;
      let trigger = originTrigger.current;
      if (session.originScrollTop === null) {
        // A shared link has no originating click. Reveal its own frame in the index.
        trigger = host.querySelector<HTMLButtonElement>(`[data-film-photo="${CSS.escape(session.originPhotoId)}"]`);
        trigger?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else {
        host.scrollTop = session.originScrollTop;
      }
      (trigger?.isConnected ? trigger : detailHeading.current ?? returnButton.current ?? root.current)?.focus({ preventScroll: true });
    });
  }

  const loadError = status === 'error' && <div className="film-status" data-testid="film-catalog-error" role="alert">
    <h3>{currentRoll ? 'This roll could not be refreshed.' : 'The archive could not be opened.'}</h3>
    <button className="film-button" onClick={() => setLoadAttempt(attempt => attempt + 1)}>Retry archive</button>
  </div>;
  const rollMeta = currentRoll && [currentRoll.film?.stock,
    currentRoll.film?.exposures ? `${currentRoll.film.exposures} exp` : undefined,
    compactPeriodLabel(currentRoll), currentRoll.labDate ? `冲扫 ${currentRoll.labDate}` : undefined].filter(Boolean).join(' · ');
  const hasRolls = rolls.length > 0;
  const hasDirectory = hasRolls || filmStockCovers.length > 0;
  const showingDirectory = directoryOpen && hasDirectory;
  const photoCount = <span className="film-toolbar__count" data-testid="film-photo-count">{currentRoll?.photos.length ?? 0} {currentRoll?.photos.length === 1 ? 'photo' : 'photos'}</span>;

  return <section className={`film-archive${compact ? ' is-compact' : ''}${showingDirectory ? ' is-directory-open' : ''}`}
    data-testid="film-archive" data-view={viewKey} ref={root} tabIndex={-1} aria-label="Film Archive">
    <header className="film-toolbar">
      <button type="button" className="film-directory-toggle" ref={returnButton} aria-label={hasRolls ? 'All rolls' : 'Film stocks'}
        aria-expanded={compact ? showingDirectory : true} disabled={!hasDirectory} onClick={allRolls}><FolderIcon /><span>{hasRolls ? 'All rolls' : 'Film stocks'}</span></button>
      <strong className="film-toolbar__title">{hasRolls ? `Film archive (${rolls.length} ${rolls.length === 1 ? 'roll' : 'rolls'})` : 'Film packaging'}</strong>
      {currentRoll && !(compact && showingDirectory) && <div className="film-sheet-controls" role="group" aria-label="Contact sheet density">
        <button type="button" aria-label="Large thumbnails" aria-pressed={density === 'large'} onClick={() => setDensity('large')}>Large</button>
        <button type="button" aria-label="Compact thumbnails" aria-pressed={density === 'compact'} onClick={() => setDensity('compact')}>Compact</button>
      </div>}
      {currentRoll && compact && !showingDirectory ? <FilmShareLink key={currentRoll.id} roll={currentRoll.id}>{photoCount}</FilmShareLink> : photoCount}
    </header>
    <div className="film-layout">
      <nav className="film-roll-list film-scroll" data-testid="film-roll-list" aria-label={hasRolls ? 'Film rolls' : 'Film stocks'}
        ref={list} data-reading-pane tabIndex={-1} hidden={compact && !showingDirectory}>
        {hasRolls ? rolls.map(roll => <button key={roll.id} type="button" className={`film-roll${roll.id === rollId ? ' is-selected' : ''}`}
          ref={element => { if (element) rollButtons.current.set(roll.id, element); else rollButtons.current.delete(roll.id); }}
          data-testid={`film-roll-${roll.id}`} aria-label={`Open roll: ${roll.title}`} aria-pressed={roll.id === rollId} onClick={() => openRoll(roll)}>
          <StockCover stock={roll.film?.stock} />
          <span className="film-roll__copy"><strong>{archiveNumber(roll)}{' '}<span className="film-roll__title">{roll.title}</span></strong>
            <span>{[roll.film?.stock, `${roll.photos.length} 张`].filter(Boolean).join(' · ')}</span>
          </span>
        </button>) : filmStockCovers.map(cover => <button key={cover.stock} type="button"
          ref={element => { if (element) stockButtons.current.set(cover.stock, element); else stockButtons.current.delete(cover.stock); }}
          className={`film-roll film-stock${cover.stock === selectedStock ? ' is-selected' : ''}`} data-testid={`film-stock-${stockId(cover.stock)}`}
          aria-label={`Select film stock: ${cover.stock}`} aria-pressed={cover.stock === selectedStock} onClick={() => {
            pendingScroll.current = 0; pendingFocus.current = 'detail'; setSelectedStock(cover.stock); setDirectoryOpen(false);
            if (cover.stock === selectedStock && !directoryOpen) {
              pendingScroll.current = null; pendingFocus.current = null;
              if (detail.current) detail.current.scrollTop = 0;
              detailHeading.current?.focus({ preventScroll: true });
            }
          }}><StockCover stock={cover.stock} /><span className="film-roll__copy"><strong>{cover.stock}</strong></span></button>)}
      </nav>
      <article className="film-roll-detail film-scroll" data-testid="film-roll-detail" data-reading-pane ref={detail} tabIndex={0}
        aria-label="Roll details" hidden={compact && showingDirectory}>
        <header className="film-detail-heading">
          {currentRoll && !compact && <FilmShareLink key={currentRoll.id} roll={currentRoll.id} />}
          <h2 ref={detailHeading} tabIndex={-1}>{currentRoll ? [archiveNumber(currentRoll), currentRoll.title].filter(Boolean).join(' ') : selectedStock ?? 'Film Archive'}</h2>
          {currentRoll && <p>{rollMeta}{currentRoll.provenance === 'demo-illustration' && <span className="film-demo-notice" aria-label="Demo illustrations — not personal photographs">{rollMeta ? ' · ' : ''}Demo illustrations</span>}</p>}
        </header>
        {loadError}
        {linkNotice && <p className="film-status" role="status">{linkNotice}</p>}
        {currentRoll ? <>
          <div className={`film-contact-sheet film-contact-sheet--${density}`} data-testid="film-contact-sheet" data-density={density}
            data-columns={columns} ref={sheet} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {currentRoll.photos.map((photo, index) => <button key={photo.id} type="button"
              className={`film-photo${selectedPhotoId === photo.id ? ' is-selected' : ''}`}
              data-film-photo={photo.id} data-testid={`film-photo-${photo.id}`} aria-label={`View ${photoLabel(photo, index)}`}
              onClick={event => { event.stopPropagation(); openPhoto(currentRoll, photo, event.currentTarget); }}>
              <span className="film-photo__image"><Thumbnail photo={photo} /></span>
              <span className="film-photo__label" title={photo.frameNo ? undefined : photo.scanNo ? photoLabel(photo, index) : `Frame number not recorded · Photo ${index + 1}`}>
                {photo.frameNo ?? (photo.scanNo ? `S${photo.scanNo}` : '—')}
              </span>
            </button>)}
          </div>
          <RollDetails roll={currentRoll} />
        </> : status === 'loading' ? <p className="film-status" role="status">Opening the archive…</p>
          : status === 'ready' ? <EmptyArchive /> : null}
      </article>
    </div>
    {activeViewer && viewerRoll && <FilmViewer roll={viewerRoll} photoId={activeViewer.photoId}
      originPhotoId={activeViewer.originPhotoId} onClose={closeViewer}
      onPhotoChange={photoId => setViewer(session => session ? { ...session, photoId } : null)} />}
  </section>;
}
