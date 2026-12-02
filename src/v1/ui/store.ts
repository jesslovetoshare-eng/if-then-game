// 本機存檔：只存「種子 + 開局 + 選擇」，不存任何個資。
import type { Recipe } from '../engine';

const SAVE = 'ifthen.v1.save';
const SEEN = 'ifthen.v1.endings';
const LIVES = 'ifthen.v1.lives';

function get<T>(k: string, d: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : d;
  } catch {
    return d;
  }
}
function set(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* 無痕模式等情況：存不了就算了 */
  }
}

export const loadSave = () => get<Recipe | null>(SAVE, null);
export const writeSave = (r: Recipe | null) => (r ? set(SAVE, r) : localStorage.removeItem(SAVE));
export const seenEndings = () => get<string[]>(SEEN, []);
export function markEnding(id: string) {
  const s = new Set(seenEndings());
  s.add(id);
  set(SEEN, [...s]);
  set(LIVES, livesLived() + 1);
}
export const livesLived = () => get<number>(LIVES, 0);
