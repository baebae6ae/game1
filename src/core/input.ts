export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'atk' | 'blink' | 'special' | 'ult';
export const keys: Partial<Record<Action, boolean>> = {};
const buf: Partial<Record<Action, number>> = {};
export function press(a: Action) { if (!keys[a]) buf[a] = performance.now(); keys[a] = true; }
export function release(a: Action) { keys[a] = false; }
export function releaseAll() { for (const k in keys) keys[k as Action] = false; }
/** Consume a buffered press if it happened within `win` ms. */
export function take(a: Action, win = 180) { const t = buf[a]; if (t && performance.now() - t < win) { buf[a] = 0; return true; } return false; }
export const KEYMAP: Record<string, Action | 'c1' | 'c2' | 'c3'> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyK: 'jump', Space: 'jump', KeyJ: 'atk', KeyL: 'blink', ShiftLeft: 'blink', ShiftRight: 'blink', KeyU: 'special', KeyI: 'ult',
  Digit1: 'c1', Digit2: 'c2', Digit3: 'c3',
};
