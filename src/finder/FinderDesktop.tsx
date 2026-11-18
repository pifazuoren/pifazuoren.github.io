import { useEffect, useId, useReducer, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { PersonalContent } from '../apps/PersonalContent';
import { contentItems, contentTitles } from '../content/siteContent';
import type { ContentId } from '../content/siteContent';
import { PixelIcon } from './PixelIcon';
import { DESKTOP_WIDTH, initialWindowState, windowReducer } from './windowState';
import type { WindowFrame } from './windowState';
import './finder.css';

const menuNames = ['Apple', 'File', 'Edit', 'View', 'Special'] as const;
type MenuName = typeof menuNames[number];
type MenuEntry = { label: string; action?: () => void; checked?: boolean; shortcut?: string; divider?: boolean };
type Drag = { id: string; pointerId: number; grabX: number; grabY: number };
const extraTitles: Record<string, string> = { macintosh: 'Macintosh', trash: 'Trash', help: 'Using this Macintosh' };
const isContent = (id: string): id is ContentId => Object.hasOwn(contentTitles, id);
const validId = (id: string) => isContent(id) || Object.hasOwn(extraTitles, id);
const titleFor = (id: string) => isContent(id) ? contentTitles[id] : extraTitles[id] ?? id;

/** A single persistent 512×342 DOM desktop. The hardware/focus host owns scaling. */
export function FinderDesktop({ initialOpen = [], onOpenDisk }: { initialOpen?: string[]; onOpenDisk?: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const menuBar = useRef<HTMLDivElement>(null);
  const menuPanel = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const pointerKind = useRef('mouse');
  const focusRequest = useRef<number | null>(null);
  const [windows, dispatch] = useReducer(windowReducer, initialOpen.filter(validId), initialWindowState);
  const [selected, setSelected] = useState<string | null>(null);
  const [menu, setMenu] = useState<MenuName | null>(null);
  const [view, setView] = useState<'icons' | 'list'>('icons');
  const [announcement, setAnnouncement] = useState('');
  const [touch, setTouch] = useState(false);
  const menuId = `finder-menu-${useId().replaceAll(':', '')}`;
  const activeId = windows.order.at(-1);

  useEffect(() => {
    const outside = (event: globalThis.PointerEvent) => {
      if (!menuBar.current?.contains(event.target as Node)) setMenu(null);
    };
    document.addEventListener('pointerdown', outside);
    return () => { document.removeEventListener('pointerdown', outside); if (focusRequest.current !== null) cancelAnimationFrame(focusRequest.current); };
  }, []);

  function scheduleFocus(id: string | undefined) {
    if (focusRequest.current !== null) cancelAnimationFrame(focusRequest.current);
    focusRequest.current = requestAnimationFrame(() => {
      focusRequest.current = null;
      const target = id ? root.current?.querySelector<HTMLButtonElement>(`[data-testid="titlebar-${id}"]`) : null;
      const visible = target?.offsetParent !== null ? target : null;
      (visible ?? root.current?.querySelector<HTMLButtonElement>('[data-testid="icon-macintosh"]'))?.focus({ preventScroll: true });
    });
  }

  function openWindow(id: string) {
    if (!validId(id)) return;
    dispatch({ type: 'open', id });
    if (id === 'macintosh') onOpenDisk?.();
    setMenu(null);
    setAnnouncement(`${titleFor(id)} opened`);
    scheduleFocus(id);
  }

  function closeWindow(id: string) {
    dispatch({ type: 'close', id });
    setMenu(null);
    setAnnouncement(`${titleFor(id)} closed`);
    scheduleFocus(windows.order.filter(windowId => windowId !== id).at(-1));
  }

  const entries: Record<MenuName, MenuEntry[]> = {
    Apple: [
      { label: 'About Me…', action: () => openWindow('about') },
      { label: 'How to use…', action: () => openWindow('help'), divider: true },
    ],
    File: [
      { label: 'Open', action: selected ? () => openWindow(selected) : undefined, shortcut: '↵' },
      { label: 'Close', action: activeId ? () => closeWindow(activeId) : undefined },
      { label: 'New Folder', divider: true },
      { label: 'Duplicate' },
      { label: 'Eject' },
    ],
    Edit: [
      { label: 'Undo' }, { label: 'Cut', divider: true }, { label: 'Copy' }, { label: 'Paste' }, { label: 'Select All', divider: true },
    ],
    View: [
      { label: 'by Icon', action: activeId === 'macintosh' ? () => setView('icons') : undefined, checked: view === 'icons' },
      { label: 'by Name', action: activeId === 'macintosh' ? () => setView('list') : undefined, checked: view === 'list' },
      { label: 'by Date' }, { label: 'by Size' },
    ],
    Special: [
      { label: 'Clean Up' },
      { label: 'Empty Trash' }, { label: 'Restart', divider: true }, { label: 'Shut Down' },
    ],
  };

  function focusMenuEntry(last = false) {
    requestAnimationFrame(() => {
      const buttons = menuPanel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
      const target = last ? buttons?.[buttons.length - 1] : buttons?.[0];
      target?.focus();
    });
  }

  function switchMenu(direction: number, from: MenuName) {
    const next = menuNames[(menuNames.indexOf(from) + direction + menuNames.length) % menuNames.length];
    setMenu(next);
    menuBar.current?.querySelector<HTMLButtonElement>(`[data-menu="${next}"]`)?.focus();
    focusMenuEntry();
  }

  function menuKey(event: KeyboardEvent, name: MenuName, inPanel = false) {
    if (event.key === 'Escape' && menu) {
      event.preventDefault(); event.stopPropagation(); setMenu(null);
      menuBar.current?.querySelector<HTMLButtonElement>(`[data-menu="${name}"]`)?.focus();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); switchMenu(event.key === 'ArrowLeft' ? -1 : 1, name);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      if (!inPanel) { setMenu(name); focusMenuEntry(event.key === 'ArrowUp' || event.key === 'End'); return; }
      const buttons = [...(menuPanel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    } else if (event.key === 'Tab') setMenu(null);
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>, frame: WindowFrame) {
    if (event.button !== 0) return;
    dispatch({ type: 'activate', id: frame.id });
    setMenu(null);
    const desktop = root.current!.getBoundingClientRect();
    const scale = desktop.width / DESKTOP_WIDTH;
    drag.current = {
      id: frame.id, pointerId: event.pointerId,
      grabX: (event.clientX - desktop.left) / scale - frame.x,
      grabY: (event.clientY - desktop.top) / scale - frame.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
    event.preventDefault();
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const desktop = root.current!.getBoundingClientRect();
    const scale = desktop.width / DESKTOP_WIDTH;
    dispatch({ type: 'move', id: current.id,
      x: (event.clientX - desktop.left) / scale - current.grabX,
      y: (event.clientY - desktop.top) / scale - current.grabY });
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function titleKey(event: KeyboardEvent<HTMLButtonElement>, frame: WindowFrame) {
    const steps: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault(); event.stopPropagation();
    const distance = event.shiftKey ? 20 : 4;
    dispatch({ type: 'move', id: frame.id, x: frame.x + step[0] * distance, y: frame.y + step[1] * distance });
  }

  function desktopKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && drag.current) {
      const { id, pointerId } = drag.current;
      const title = root.current?.querySelector<HTMLElement>(`[data-testid="titlebar-${id}"]`);
      if (title?.hasPointerCapture(pointerId)) title.releasePointerCapture(pointerId);
      drag.current = null;
    }
    if (event.key === 'Escape' && menu) {
      event.preventDefault(); event.stopPropagation(); setMenu(null);
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'w' && activeId) {
      event.preventDefault(); closeWindow(activeId);
    }
  }

  function icon(id: string, kind: 'disk' | 'trash' | 'folder' | 'document', location: 'desktop' | 'folder') {
    const label = titleFor(id);
    const quickOpen = id === 'macintosh' && Boolean(onOpenDisk);
    return <button key={id} type="button" className={`finder-icon finder-icon--${location}${selected === id ? ' is-selected' : ''}`}
      data-testid={`icon-${id}`} aria-label={label} aria-pressed={selected === id}
      title={quickOpen ? 'Macintosh · 单击或 Enter 打开' : `${label} · 双击或 Enter 打开；触屏轻点打开`}
      onPointerDown={event => { pointerKind.current = event.pointerType; if (event.pointerType === 'touch') setTouch(true); }}
      onClick={event => { event.stopPropagation(); setSelected(id); setMenu(null); if ((quickOpen && event.detail < 2) || pointerKind.current === 'touch') openWindow(id); }}
      onDoubleClick={event => { event.preventDefault(); event.stopPropagation(); if (!quickOpen) openWindow(id); }}
      onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); openWindow(id); } }}>
      <span className="finder-icon-picture"><PixelIcon kind={kind} size={32}/></span><span className="finder-icon-label">{label}</span>
    </button>;
  }

  return <div className="finder-desktop" data-testid="finder-desktop" ref={root} onKeyDown={desktopKey}
    aria-label="System 1 风格个人主页桌面" onPointerDown={event => { if (event.target === event.currentTarget) { setSelected(null); setMenu(null); } }}>
    <div className="finder-menu-bar" role="menubar" aria-label="Finder menus" ref={menuBar}>
      {menuNames.map(name => <div className={`finder-menu-anchor finder-menu-anchor--${name.toLowerCase()}`} key={name}>
        <button type="button" role="menuitem" data-menu={name} aria-label={name} aria-haspopup="menu"
          aria-expanded={menu === name} aria-controls={menu === name ? menuId : undefined}
          className={`finder-menu-trigger${menu === name ? ' is-open' : ''}`}
          onClick={() => setMenu(menu === name ? null : name)} onKeyDown={event => menuKey(event, name)}
          onPointerEnter={() => { if (menu) setMenu(name); }}>
          {name === 'Apple' ? <PixelIcon kind="apple" size={15}/> : name}
        </button>
        {menu === name && <div className="finder-menu-panel" id={menuId} role="menu" aria-label={`${name} menu`} ref={menuPanel}
          onKeyDown={event => menuKey(event, name, true)}>
          {entries[name].map(entry => <button key={entry.label} type="button" role={entry.checked === undefined ? 'menuitem' : 'menuitemradio'}
            aria-checked={entry.checked} disabled={!entry.action} className={`finder-menu-entry${entry.divider ? ' has-divider' : ''}`}
            onClick={() => { entry.action?.(); setMenu(null); }}>
            <span className="finder-menu-check" aria-hidden="true">{entry.checked ? '✓' : ''}</span>
            <span>{entry.label}</span><span className="finder-menu-shortcut" aria-hidden="true">{entry.shortcut}</span>
          </button>)}
        </div>}
      </div>)}
      <span className="finder-active-name" title={activeId ? titleFor(activeId) : 'Finder'}>{activeId ? titleFor(activeId) : 'Finder'}</span>
    </div>
    <div className="finder-desktop-icons" onPointerDown={event => { if (event.target === event.currentTarget) { setSelected(null); setMenu(null); } }}>
      <div className="finder-disk-position">{icon('macintosh', 'disk', 'desktop')}</div>
      <div className="finder-trash-position">{icon('trash', 'trash', 'desktop')}</div>
    </div>
    {Object.values(windows.frames).map(frame => {
      const active = activeId === frame.id;
      const title = titleFor(frame.id);
      return <section key={frame.id} className={`finder-window${active ? ' is-active' : ''}`}
        role="dialog" aria-label={title} aria-modal="false" hidden={!frame.open} aria-hidden={!frame.open}
        data-window-id={frame.id} data-testid={`window-${frame.id}`} data-active={active}
        style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height, zIndex: 10 + windows.order.indexOf(frame.id) }}
        onPointerDown={() => { dispatch({ type: 'activate', id: frame.id }); setMenu(null); }}
        onFocus={() => dispatch({ type: 'activate', id: frame.id })}>
        <div className="finder-window-titlebar">
          <button type="button" className="finder-window-close" aria-label={`Close ${title}`} data-testid={`close-${frame.id}`}
            onPointerDown={event => event.stopPropagation()} onClick={() => closeWindow(frame.id)}><span aria-hidden="true"/></button>
          <button type="button" className="finder-window-drag" aria-label={`Move ${title} window`} data-testid={`titlebar-${frame.id}`}
            title="拖动标题栏；聚焦后方向键移动，Shift 加速" onPointerDown={event => startDrag(event, frame)}
            onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={() => { drag.current = null; }}
            onKeyDown={event => titleKey(event, frame)}><span>{title}</span></button>
        </div>
        {frame.id === 'macintosh' && <div className="finder-window-info"><span>{contentItems.length} items</span><span>400K disk</span><span>{touch ? '轻点打开' : '双击打开 · Enter'}</span></div>}
        <div className="finder-window-content" data-testid={`content-${frame.id}`} tabIndex={0}>
          {frame.id === 'macintosh' ? <div className={`finder-folder-items finder-folder-items--${view}`}>
            {(view === 'list' ? [...contentItems].sort((a, b) => a.title.localeCompare(b.title)) : contentItems)
              .map(item => icon(item.id, item.kind, 'folder'))}
          </div> : frame.id === 'trash' ? <div className="finder-empty"><PixelIcon kind="trash" size={32}/><p>The Trash is empty.</p><p>原站资料只读保留。</p></div>
          : frame.id === 'help' ? <div className="finder-help"><h2>Welcome to Macintosh.</h2><p>打开右上角 Macintosh 软盘，浏览孙翌的个人资料。</p>
            <dl><dt>鼠标</dt><dd>{onOpenDisk && '单击 Macintosh 软盘，机身会拉近。'}双击文件图标打开，拖动标题栏移动窗口，点左上角小方框关闭。</dd>
              <dt>触屏</dt><dd>轻点图标即可打开。可在机身外放大屏幕后阅读与操作。</dd>
              <dt>键盘</dt><dd>Tab 切换控件，Enter 打开图标。标题栏聚焦后使用方向键移动窗口。菜单支持方向键，Esc 收起菜单。</dd></dl>
            <p>这是以 1984 System 1 为视觉参考的新网页。灰色菜单项当前不可用。</p></div>
          : isContent(frame.id) ? <PersonalContent id={frame.id} onOpen={openWindow}/> : null}
        </div>
      </section>;
    })}
    <div className="finder-announcement" role="status" aria-live="polite">{announcement}</div>
  </div>;
}
