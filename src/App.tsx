import { useCallback, useEffect, useRef, useState } from 'react';
import { MacintoshHardware } from './components/MacintoshHardware';
import { FinderDesktop } from './finder/FinderDesktop';
import { useReadingProgress } from './hooks/useReadingProgress';

const initialOpen = new URLSearchParams(window.location.search).get('open')
  ?.split(',').map(key => key.trim().toLowerCase()).map(key => key === 'blog' ? 'notes' : key) ?? [];

export default function App() {
  const [focused, setFocused] = useState(false);
  const control = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const captureReadingProgress = useReadingProgress(stage, focused);
  const changeFocus = useCallback((next: boolean) => {
    captureReadingProgress();
    setFocused(next);
  }, [captureReadingProgress]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && focused) {
        changeFocus(false);
        control.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focused, changeFocus]);

  return <main className={`homepage${focused ? ' focus-mode' : ''}`} aria-label="孙翌的 Macintosh 个人主页">
    <div className="machine-stage" ref={stage}>
      <button className="screen-control" ref={control} type="button"
        aria-label={focused ? '返回机身' : '放大屏幕'} title={focused ? '返回机身 · Esc' : '放大屏幕'}
        aria-pressed={focused} onClick={() => changeFocus(!focused)}>
        {focused ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5M4 4l6 6m10-6-6 6M4 20l6-6m10 6-6-6"/></svg>}
      </button>
      <MacintoshHardware focused={focused}>
        <FinderDesktop initialOpen={initialOpen}/>
      </MacintoshHardware>
    </div>
  </main>;
}
