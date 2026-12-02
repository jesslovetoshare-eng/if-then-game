// 隱藏數值 → 文字線索。玩家永遠看不到數字，只看得到對方的樣子。
import { CAST } from '../cast';
import type { Heart, Person, State } from '../engine';

const ta = (p: Person) => (p.gender === 'female' ? '她' : '他');

export const STAGE_LABEL: Record<Person['stage'], string> = {
  none: '還沒遇見',
  met: '認識了',
  close: '越來越靠近',
  together: '在一起',
  living: '住在一起',
  married: '結婚了',
  ended: '分開了',
  gone: '走散了',
};

/** 看得見的那一面：每個維度一句話，只有夠明顯的才說 */
export function cluesOf(p: Person): string[] {
  const h = p.heart;
  const t = ta(p);
  const out: string[] = [];
  if (h.spark >= 65) out.push(`${t}看你的時候，會忘記移開眼睛。`);
  else if (h.spark >= 48) out.push(`${t}會記得你隨口說過的小事。`);
  else if (h.spark <= 25) out.push(`${t}回訊息的速度，慢了下來。`);
  if (h.trust >= 65) out.push(`${t}在你面前，可以安心地累。`);
  else if (h.trust >= 50) out.push(`${t}開始跟你說一些，不跟別人說的事。`);
  else if (h.trust <= 30) out.push(`有些話，${t}說到一半就停了。`);
  if (h.strain >= 60) out.push(`${t}最近常常一個人待著，說是想靜一靜。`);
  else if (h.strain >= 42) out.push(`你們之間，有一些不太敢碰的話題。`);
  if (h.fit <= 38) out.push(`你們想要的生活，好像不太一樣。`);
  else if (h.fit >= 66) out.push(`你們的步調，常常不用說就對上了。`);
  if (h.invest >= 60) out.push(`${t}把你放進了${t}以後的計畫裡。`);
  if (!out.length) out.push(`${t}還是一個，你想多認識一點的人。`);
  return out.slice(0, 3);
}

/** 對方藏起來的心事：要夠信任，或走過那段故事，才會知道 */
export function worryKnown(s: State, p: Person): boolean {
  const arc: Record<string, string[]> = { mu: ['mu_silent', 'mu_debt'], an: ['an_parents'], chuan: ['chuan_ex'], ning: ['ning_mother'] };
  return p.heart.trust >= 62 || (arc[p.id] ?? []).some((e) => s.done[e]);
}

export const castLine = (p: Person) => CAST[p.id];

/** 選擇之後的一句暗示：只描述變化的方向 */
export function shiftHint(p: Person | undefined, before: Heart | undefined): string | null {
  if (!p || !before) return null;
  const h = p.heart;
  const d = (k: keyof Heart) => h[k] - before[k];
  const t = ta(p);
  const cands: [number, string][] = [
    [d('trust'), d('trust') > 0 ? `${t}好像，更放心了一點。` : `${t}心裡有一扇門，輕輕關上了。`],
    [d('spark'), d('spark') > 0 ? `${t}的眼神，停在你身上久了一點。` : `空氣裡有什麼，冷了一度。`],
    [d('strain'), d('strain') > 0 ? `有些什麼，被${t}默默收了起來。` : `${t}的肩膀，鬆了下來。`],
    [d('fit'), d('fit') > 0 ? `你們好像，更懂彼此的步調了。` : `你們想要的東西，又分岔了一點。`],
  ];
  cands.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
  return Math.abs(cands[0][0]) >= 4 ? cands[0][1] : null;
}

/** 選項的潛台詞 */
export const KIND_NOTE: Record<string, string> = {
  say: '把心裡的話說出口',
  swallow: '把話留在心裡',
  leave: '轉身',
  stay: '留下來',
  self: '先照顧自己',
};
