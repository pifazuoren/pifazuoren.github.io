import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { MacintoshHardware } from './components/MacintoshHardware';
import { FinderDesktop } from './finder/FinderDesktop';
import { hardware } from './hardware/geometry';
import type { MacintoshView } from './hardware/geometry';
import { useReadingProgress } from './hooks/useReadingProgress';

const legacyWindows = new Map([['blog', 'notes'], ['interests', 'about']]);
const entryParams = new URLSearchParams(window.location.search);
const initialOpen = entryParams.get('open')
  ?.split(',').map(key => key.trim().toLowerCase()).map(key => legacyWindows.get(key) ?? key) ?? [];
const opensDocument = (initialOpen.includes('photography') && entryParams.has('roll'))
  || (initialOpen.includes('notes') && entryParams.has('note'));
const screenCenter = (hardware.raster.y + hardware.raster.height / 2) / hardware.viewBox.width;
const closeUpCenter = 0.52;

function ReturnIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>;
}

export default function App() {
  const [view, setView] = useState<MacintoshView>(opensDocument ? 'focus' : 'overview');
  const viewport = useRef<HTMLElement>(null);
  const control = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const machine = useRef<HTMLDivElement>(null);
  const previousFrame = useRef<DOMRect | null>(null);
  const captureReadingProgress = useReadingProgress(stage, view);

  function changeView(next: MacintoshView) {
    if (next === view) return;
    captureReadingProgress();
    previousFrame.current = next !== 'focus' && view !== 'focus'
      ? machine.current?.getBoundingClientRect() ?? null : null;
    setView(next);
  }

  useLayoutEffect(() => {
    const shell = machine.current;
    const from = previousFrame.current;
    previousFrame.current = null;
    const port = viewport.current;
    if (!shell || !port) return;
    if (view === 'close-up') {
      // Start on the CRT each time; leave the full height of the cabinet available to scroll.
      const frame = shell.getBoundingClientRect();
      port.scrollTop += frame.top - port.getBoundingClientRect().top
        + frame.width * screenCenter - port.clientHeight * closeUpCenter;
    } else {
      port.scrollTop = 0;
    }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!from || motion.matches) return;
    // Lay out the crisp final CRT first, then move the entire assembly from its last visible frame.
    const to = shell.getBoundingClientRect();
    const animation = shell.animate([
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width})` },
      { transform: 'none' },
    ], { duration: 540, delay: view === 'close-up' ? 100 : 0, easing: 'cubic-bezier(.35, 0, .18, 1)', fill: 'backwards' });
    const stop = () => animation.cancel();
    motion.addEventListener('change', stop);
    window.addEventListener('resize', stop);
    return () => {
      stop();
      motion.removeEventListener('change', stop);
      window.removeEventListener('resize', stop);
    };
  }, [view]);

  function returnToMachine() {
    changeView('overview');
    control.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && view !== 'overview') {
        event.preventDefault();
        returnToMachine();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const focused = view === 'focus';
  const closeUp = view === 'close-up';
  return <main ref={viewport} className={`homepage${focused ? ' focus-mode' : closeUp ? ' close-up' : ''}`} aria-label="孙翌的 Macintosh 个人主页"
    tabIndex={closeUp ? 0 : undefined}
    style={{ '--screen-center': screenCenter, '--close-up-center': `${closeUpCenter * 100}svh` } as CSSProperties}>
    <div className="machine-stage" ref={stage}>
      <button className="screen-control" ref={control} type="button"
        aria-label={focused ? '返回机身' : '放大屏幕'} title={focused ? '返回机身 · Esc' : '放大屏幕'}
        aria-pressed={focused} onClick={() => focused ? returnToMachine() : changeView('focus')}>
        {focused ? <ReturnIcon/> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5M4 4l6 6m10-6-6 6M4 20l6-6m10 6-6-6"/></svg>}
        <span className="screen-control-label" aria-hidden="true">{focused ? '返回机身 · Esc' : '放大屏幕'}</span>
      </button>
      {closeUp && <button className="screen-control camera-return" type="button" aria-label="返回机身" title="返回机身 · Esc" onClick={returnToMachine}><ReturnIcon/><span className="screen-control-label" aria-hidden="true">返回机身 · Esc</span></button>}
      <MacintoshHardware ref={machine} view={view}>
        <FinderDesktop viewKey={view} initialOpen={initialOpen} onOpenDisk={() => { if (view === 'overview') changeView('close-up'); }}/>
      </MacintoshHardware>
    </div>
  </main>;
}
