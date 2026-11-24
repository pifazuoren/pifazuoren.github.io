export const DESKTOP_WIDTH = 512;
export const DESKTOP_HEIGHT = 342;
export const MENU_HEIGHT = 20;

export type WindowFrame = { id: string; x: number; y: number; width: number; height: number; open: boolean };
export type WindowState = { frames: Record<string, WindowFrame>; order: string[] };
export type WindowAction =
  | { type: 'open'; id: string }
  | { type: 'activate'; id: string }
  | { type: 'close'; id: string }
  | { type: 'move'; id: string; x: number; y: number }
  | { type: 'clean-up' };

export function clampFrame(frame: WindowFrame): WindowFrame {
  return { ...frame,
    x: Math.round(Math.max(0, Math.min(DESKTOP_WIDTH - frame.width, frame.x))),
    y: Math.round(Math.max(MENU_HEIGHT, Math.min(DESKTOP_HEIGHT - frame.height, frame.y))),
  };
}

function newFrame(id: string, offset: number): WindowFrame {
  if (id === 'photography') {
    return { id, x: 20, y: 43, width: 472, height: 282, open: true };
  }
  const small = id === 'trash';
  const image = id === 'wechat' || id === 'rednote';
  const width = small ? 270 : image ? 302 : id === 'macintosh' ? 382 : 420;
  const height = small ? 158 : image ? 286 : id === 'macintosh' ? 244 : 254;
  return clampFrame({ id, width, height, x: small ? 110 : image ? 102 : 36 + offset * 14,
    y: small ? 84 : image ? 36 : 46 + offset * 12, open: true });
}

export function windowReducer(state: WindowState, action: WindowAction): WindowState {
  if (action.type === 'open') {
    const frame = state.frames[action.id] ?? newFrame(action.id, state.order.length % 5);
    return { frames: { ...state.frames, [action.id]: { ...frame, open: true } },
      order: [...state.order.filter(id => id !== action.id), action.id] };
  }
  if (action.type === 'activate') {
    if (!state.frames[action.id]?.open || state.order.at(-1) === action.id) return state;
    return { ...state, order: [...state.order.filter(id => id !== action.id), action.id] };
  }
  if (action.type === 'close') {
    if (!state.frames[action.id]) return state;
    return { frames: { ...state.frames, [action.id]: { ...state.frames[action.id], open: false } },
      order: state.order.filter(id => id !== action.id) };
  }
  if (action.type === 'move') {
    const frame = state.frames[action.id];
    if (!frame) return state;
    return { ...state, frames: { ...state.frames, [action.id]: clampFrame({ ...frame, x: action.x, y: action.y }) } };
  }
  const frames = { ...state.frames };
  state.order.forEach((id, index) => { frames[id] = clampFrame({ ...frames[id], x: 24 + index * 18, y: 36 + index * 18 }); });
  return { ...state, frames };
}

export function initialWindowState(ids: string[]): WindowState {
  return ids.reduce<WindowState>((state, id) => windowReducer(state, { type: 'open', id }), { frames: {}, order: [] });
}
