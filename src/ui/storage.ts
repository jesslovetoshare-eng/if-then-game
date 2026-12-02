// localStorage 存檔。只存在玩家自己的瀏覽器，不上傳任何伺服器。
import type { LifeRecipe } from '../engine/game';
import type { LifeSummary } from '../engine/endings';
import type { LogEntry, Npc, WorldState } from '../engine/types';

const KEY_CURRENT = 'project001.ifthen.current.v1';
const KEY_ARCHIVE = 'project001.ifthen.archive.v1';
const KEY_PREFS = 'project001.ifthen.prefs.v1';

export interface ArchivedLife {
  id: string;
  finishedAt: number;
  summary: LifeSummary;
  recipe: LifeRecipe;
  log: Pick<LogEntry, 'age' | 'title' | 'choice' | 'major' | 'category'>[];
  people: Npc[]; // 供「保留伴侶」模式使用
  label: string;
  parentId?: string;
}

function safeGet<T>(k: string): T | null {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function safeSet(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* 空間不足時忽略 */
  }
}

export const loadCurrent = () => safeGet<{ state: WorldState; keepNpc?: Npc; parentId?: string }>(KEY_CURRENT);
export const saveCurrent = (state: WorldState, keepNpc?: Npc, parentId?: string) => safeSet(KEY_CURRENT, { state, keepNpc, parentId });
export const clearCurrent = () => {
  try {
    localStorage.removeItem(KEY_CURRENT);
  } catch {
    /* ignore */
  }
};

export const loadArchive = () => safeGet<ArchivedLife[]>(KEY_ARCHIVE) ?? [];
export function archiveLife(a: ArchivedLife) {
  const all = loadArchive().filter((x) => x.id !== a.id);
  all.unshift(a);
  safeSet(KEY_ARCHIVE, all.slice(0, 20));
}
export function deleteArchived(id: string) {
  safeSet(
    KEY_ARCHIVE,
    loadArchive().filter((x) => x.id !== id),
  );
}

export interface Prefs {
  skipHeavy: boolean;
  textSize: 'm' | 'l';
}
export const loadPrefs = (): Prefs => ({ skipHeavy: false, textSize: 'm', ...(safeGet<Prefs>(KEY_PREFS) ?? {}) });
export const savePrefs = (p: Prefs) => safeSet(KEY_PREFS, p);

const KEY_DEX = 'project001.ifthen.collection.v1';
export const loadCollection = (): string[] => safeGet<string[]>(KEY_DEX) ?? [];
/** 合併新解鎖項目，回傳這次「第一次」解鎖的 id */
export function mergeCollection(ids: string[]): string[] {
  const have = new Set(loadCollection());
  const fresh = ids.filter((i) => !have.has(i));
  fresh.forEach((i) => have.add(i));
  safeSet(KEY_DEX, [...have]);
  return fresh;
}

// 鏡子：每一世留下的行為模式（只存模式代號與名字）
const KEY_MIRROR = 'project001.ifthen.mirror.v1';
export interface MirrorLife {
  at: number;
  name?: string;
  keys: string[];
  headline?: string;
}
export const loadMirror = (): MirrorLife[] => safeGet<MirrorLife[]>(KEY_MIRROR) ?? [];
export function saveMirror(m: MirrorLife) {
  safeSet(KEY_MIRROR, [m, ...loadMirror()].slice(0, 40));
}
