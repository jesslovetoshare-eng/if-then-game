// 《如果，那時候》垂直切片引擎
// 一段人生 = f(種子, 開局設定, 每一次的選擇)。同樣的輸入一定得到同樣的人生，所以可以回到岔路、也可以平行重玩。
import { Rng } from '../engine/rng';
import { CAST, castFor, type CastDef } from './cast';
import { EVENTS, type EventDef } from './events';

export type Gender = 'female' | 'male' | 'nonbinary';
export type Pref = 'women' | 'men' | 'any';
export type Rhythm = 'office' | 'night' | 'free';
export type Stage = 'none' | 'met' | 'close' | 'together' | 'living' | 'married' | 'ended' | 'gone';

export interface Setup {
  mode: 'random' | 'custom';
  age?: number;
  gender?: Gender;
  pref?: Pref;
  status?: 'single' | 'afterBreakup';
  rhythm?: Rhythm;
}

/** 對方心裡的狀態。玩家看不到數字，只看得到線索。 */
export interface Heart {
  spark: number; // 心動與吸引
  trust: number; // 信任與安全感
  fit: number; // 價值與生活契合
  strain: number; // 情緒消耗與壓力
  invest: number; // 對方的投入
}

export interface Person {
  id: string;
  name: string;
  gender: Gender;
  age: number; // 相對於玩家開局時
  stage: Stage;
  heart: Heart;
  /** 玩家這邊的感覺（同樣只透過文字呈現） */
  mine: number;
  peakSpark: number;
  sinceMonth: number; // 進入目前階段的時間
  metMonth?: number;
  togetherMonth?: number;
  endedMonth?: number;
  endedBy?: 'me' | 'them' | 'both' | 'life';
  endReason?: string;
  memory: string[]; // 對方記得的事
  confessed?: boolean;
}

export interface Me {
  name: string;
  gender: Gender;
  pref: Pref;
  startAge: number;
  rhythm: Rhythm;
  job: string;
  city: string;
  self: number; // 自我感：有沒有在關係裡弄丟自己
  swallowed: number; // 吞下去的話（累積，會在之後爆發）
  spoken: number; // 說出口的次數
  lies: number;
}

export interface LogItem {
  i: number; // 第幾個選擇（可回溯）
  month: number;
  age: number;
  eventId: string;
  title: string;
  place: string;
  who?: string;
  text: string;
  look?: string;
  choice: string;
  result: string;
  fork: boolean;
  kind?: 'say' | 'swallow' | 'leave' | 'stay' | 'self';
}

export interface Pending {
  eventId: string;
  who?: string;
  title: string;
  stamp: string; // 26 歲・十一月・深夜
  jump: string; // 三週後
  place: string;
  light: string; // 氛圍
  scene: string; // 插圖類型
  text: string;
  look?: string;
  choices: { label: string; orig: number }[];
  fork: boolean;
}

export interface Later {
  at: number; // month
  eventId: string;
  who?: string;
}

export interface State {
  v: 1;
  seed: number;
  setup: Setup;
  me: Me;
  people: Person[];
  month: number;
  rng: number;
  done: Record<string, number>; // eventId -> 次數
  doneAt: Record<string, number>; // eventId -> month
  later: Later[];
  flags: Record<string, number>;
  log: LogItem[];
  choices: number[];
  pending: Pending | null;
  ended: boolean;
  ending?: string;
  lastJump: number;
}

export interface Ctx {
  s: State;
  rng: Rng;
  p: Person; // 事件的對象（沒有對象時為 null 物件）
  c: CastDef;
  me: Me;
}

export const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
export const ageOf = (s: State) => s.me.startAge + s.month / 12;
export const personOf = (s: State, id?: string) => s.people.find((x) => x.id === id);
export const partner = (s: State) => s.people.find((x) => x.stage === 'together' || x.stage === 'living' || x.stage === 'married');
export const isTogether = (p?: Person) => !!p && (p.stage === 'together' || p.stage === 'living' || p.stage === 'married');

const JOBS: Record<Rhythm, string[]> = {
  office: ['銀行行員', '行銷企劃', '工程師', '會計', '公務員'],
  night: ['廣告剪接師', '急診室藥師', '電台製作人', '餐廳廚師'],
  free: ['接案設計師', '自由譯者', '攝影助理', '小提琴老師'],
};
const SURN = ['林', '陳', '黃', '張', '李', '王', '吳', '劉', '蔡', '楊', '許', '鄭', '謝', '郭', '洪', '曾'];
const GIVEN = ['以晴', '書維', '亦安', '品睿', '若寧', '承恩', '語彤', '冠宇', '子芸', '柏均', '思妤', '宥廷'];
const CITIES = ['台北', '台中', '高雄', '台南', '新竹'];

export function newLife(setup: Setup, seed = (Math.random() * 2 ** 32) >>> 0): State {
  const r = new Rng(seed);
  const custom = setup.mode === 'custom';
  const gender: Gender = (custom && setup.gender) || r.weighted(['female', 'male', 'nonbinary'] as const, (g) => (g === 'nonbinary' ? 6 : 47))!;
  const pref: Pref = (custom && setup.pref) || (gender === 'female' ? (r.chance(0.88) ? 'men' : r.pick(['women', 'any'] as const)) : gender === 'male' ? (r.chance(0.88) ? 'women' : r.pick(['men', 'any'] as const)) : 'any');
  const startAge = (custom && setup.age) || r.int(23, 31);
  const rhythm: Rhythm = (custom && setup.rhythm) || r.pick(['office', 'night', 'free'] as const);
  const me: Me = {
    name: r.pick(SURN) + r.pick(GIVEN),
    gender,
    pref,
    startAge,
    rhythm,
    job: r.pick(JOBS[rhythm]),
    city: r.pick(CITIES),
    self: 60,
    swallowed: 0,
    spoken: 0,
    lies: 0,
  };
  const people: Person[] = castFor(pref, r).map(({ def, g }) => ({
    id: def.id,
    name: def.name,
    gender: g,
    age: startAge + def.ageGap + r.int(-1, 1),
    stage: 'none',
    heart: { spark: def.base.spark + r.int(-6, 6), trust: def.base.trust, fit: def.base.fit + r.int(-8, 8), strain: 10, invest: 30 },
    mine: 30,
    peakSpark: 0,
    sinceMonth: 0,
    memory: [],
  }));
  const s: State = {
    v: 1,
    seed,
    setup,
    me,
    people,
    month: 0,
    rng: r.state,
    done: {},
    doneAt: {},
    later: [],
    flags: setup.status === 'afterBreakup' || (!custom && r.chance(0.3)) ? { afterBreakup: 1 } : {},
    log: [],
    choices: [],
    pending: null,
    ended: false,
    lastJump: 0,
  };
  s.flags.startMonth = r.int(0, 11);
  s.rng = r.state;
  s.pending = next(s);
  return s;
}

const MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
const NUM = ['零', '一', '兩', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];

export function jumpLabel(m: number): string {
  if (m <= 0) return '同一天';
  if (m < 0.3) return '幾天後';
  if (m < 0.75) return '兩週後';
  if (m < 1.5) return '一個月後';
  if (m < 12) return `${NUM[Math.round(m)]}個月後`;
  const y = Math.round(m / 12);
  return y <= 10 ? `${NUM[y]}年後` : `${y} 年後`;
}

export function makeCtx(s: State, rng: Rng, who?: string): Ctx {
  const p = personOf(s, who) ?? s.people[0];
  return { s, rng, p, c: CAST[p.id], me: s.me };
}

/** 對方的稱呼代換：{n} 名字、{ta} 他／她、{me} 玩家名字 */
export function fill(text: string, x: Ctx): string {
  const ta = x.p.gender === 'female' ? '她' : '他';
  return text.split('{n}').join(x.p.name).split('{ta}').join(ta).split('{me}').join(x.me.name);
}

function eligible(s: State, e: EventDef, rng: Rng): Ctx[] {
  if (e.once !== false && s.done[e.id]) return [];
  if (e.forced) return [];
  if (e.cooldown && s.doneAt[e.id] !== undefined && s.month - s.doneAt[e.id] < e.cooldown) return [];
  const targets: (string | undefined)[] =
    e.who === 'none' ? [undefined] : e.who === 'partner' ? [partner(s)?.id].filter(Boolean) : e.who === 'any' ? s.people.map((p) => p.id) : [e.who];
  const out: Ctx[] = [];
  for (const t of targets) {
    if (e.who !== 'none' && !t) continue;
    const x = makeCtx(s, rng, t);
    if (e.when && !e.when(x)) continue;
    out.push(x);
  }
  return out;
}

/** 選下一個場景：先處理到期的延遲事件，再從最高優先層裡隨機挑 */
function next(s: State): Pending | null {
  if (s.ended) return null;
  const rng = new Rng(s.rng);
  let pick: { e: EventDef; x: Ctx } | null = null;
  // 1. 延遲／連鎖事件
  s.later.sort((a, b) => a.at - b.at);
  for (const l of [...s.later]) {
    const e = EVENTS.find((x) => x.id === l.eventId);
    s.later.splice(s.later.indexOf(l), 1);
    if (!e) continue;
    const x = makeCtx(s, rng, l.who);
    if (e.when && !e.when(x)) continue;
    const gap = Math.max(0, l.at - s.month);
    if (gap > 0) advance(s, rng, gap);
    pick = { e, x };
    s.lastJump = gap;
    break;
  }
  // 2. 一般事件
  if (!pick) {
    const pool: { e: EventDef; x: Ctx; w: number }[] = [];
    let best = -Infinity;
    for (const e of EVENTS) for (const x of eligible(s, e, rng)) {
      const pr = typeof e.prio === 'function' ? e.prio(x) : e.prio;
      if (pr < best) continue;
      if (pr > best) {
        best = pr;
        pool.length = 0;
      }
      pool.push({ e, x, w: typeof e.weight === 'function' ? e.weight(x) : e.weight ?? 1 });
    }
    const ch = rng.weighted(pool, (p) => p.w);
    if (!ch) {
      s.ended = true;
      s.rng = rng.state;
      return null;
    }
    const gap = typeof ch.e.gap === 'function' ? ch.e.gap(ch.x) : ch.e.gap ?? 1;
    advance(s, rng, gap);
    // 時間流動中，對方可能已經改變狀態
    if (ch.e.when && !ch.e.when(makeCtx(s, rng, ch.x.p.id))) {
      s.rng = rng.state;
      return next(s);
    }
    pick = { e: ch.e, x: makeCtx(s, rng, ch.e.who === 'none' ? undefined : ch.x.p.id) };
    s.lastJump = gap;
  }
  const { e, x } = pick;
  const age = Math.floor(ageOf(s));
  const mon = MONTHS[((s.flags.startMonth ?? 2) + Math.floor(s.month)) % 12];
  const choices = e.choices.map((c, i) => ({ c, i })).filter(({ c }) => !c.when || c.when(x));
  const shuffled = new Rng((s.seed ^ Math.imul(s.choices.length + 7, 2654435761)) >>> 0).shuffle(choices.map((y) => ({ label: fill(typeof y.c.label === 'function' ? y.c.label(x) : y.c.label, x), orig: y.i })));
  s.rng = rng.state;
  const place = typeof e.place === 'function' ? e.place(x) : e.place;
  return {
    eventId: e.id,
    who: e.who === 'none' ? undefined : x.p.id,
    title: fill(e.title, x),
    stamp: `${age} 歲・${mon}・${e.time ?? '傍晚'}`,
    jump: s.log.length === 0 ? '故事從這裡開始' : jumpLabel(s.lastJump),
    place: fill(place, x),
    light: fill(e.light, x),
    scene: e.scene,
    text: fill(e.text(x), x),
    look: e.look ? fill(e.look(x), x) : undefined,
    choices: shuffled,
    fork: !!e.fork,
  };
}

/** 時間流逝：每個角色都有自己的生活 */
function advance(s: State, rng: Rng, months: number) {
  const steps = Math.max(1, Math.ceil(months));
  const per = months / steps;
  for (let k = 0; k < steps; k++) {
    s.month = Math.round((s.month + per) * 100) / 100;
    for (const p of s.people) life(s, rng, p, per);
  }
}

function life(s: State, rng: Rng, p: Person, dt: number) {
  const h = p.heart;
  const since = s.month - p.sinceMonth;
  if (p.stage === 'none' || p.stage === 'gone' || p.stage === 'ended') {
    // 還沒相遇、或已經離開的人，也在過自己的人生
    if (p.stage === 'none' && rng.chance(0.004 * dt)) p.stage = 'gone';
    return;
  }
  if (p.stage === 'met' || p.stage === 'close') {
    h.spark = clamp(h.spark - 0.3 * dt);
    if (p.stage === 'close' && !p.confessed) {
      const has = s.later.some((l) => l.who === p.id);
      // 等太久，對方會自己決定：說出口，或是走向別人
      if (!has && since > 6 && h.spark >= 46 && !s.done[`confess_them_${p.id}`]) s.later.push({ at: s.month + 1, eventId: 'they_confess', who: p.id });
      else if (!has && since > 9 && h.spark < 46) s.later.push({ at: s.month + 1, eventId: 'they_move_on', who: p.id });
    }
    return;
  }
  if (isTogether(p)) {
    // 吞下去的話會慢慢變成消耗；熱度會自然退去，但信任可以累積
    // 長期關係會趨於穩定：熱度退到「熟悉」，消耗取決於吞下去多少、合不合、信不信任
    const sparkTarget = 22 + h.trust * 0.25;
    const strainTarget = clamp(18 + s.me.swallowed * 9 + (h.fit < 45 ? 14 : 0) - (h.trust - 50) * 0.4);
    h.spark = clamp(h.spark + (sparkTarget - h.spark) * Math.min(1, 0.03 * dt));
    h.strain = clamp(h.strain + (strainTarget - h.strain) * Math.min(1, 0.05 * dt));
    if (s.me.swallowed >= 3 && !s.done.blowup && !s.later.some((l) => l.eventId === 'blowup')) s.later.push({ at: s.month + 2 + rng.int(0, 3), eventId: 'blowup', who: p.id });
    if (h.strain > 70 && h.trust < 45 && !s.later.some((l) => l.eventId === 'they_end')) s.later.push({ at: s.month + 1, eventId: 'they_end', who: p.id });
  }
}

export interface Fx {
  spark?: number;
  trust?: number;
  fit?: number;
  strain?: number;
  invest?: number;
  mine?: number;
  self?: number;
}

export function fx(x: Ctx, d: Fx) {
  const h = x.p.heart;
  for (const k of ['spark', 'trust', 'fit', 'strain', 'invest'] as const) if (d[k]) h[k] = clamp(h[k] + d[k]!);
  if (d.mine) x.p.mine = clamp(x.p.mine + d.mine);
  if (d.self) x.me.self = clamp(x.me.self + d.self);
  x.p.peakSpark = Math.max(x.p.peakSpark, h.spark);
}
export function stage(x: Ctx, st: Stage) {
  if (x.p.stage === st) return;
  x.p.stage = st;
  x.p.sinceMonth = x.s.month;
  if (st === 'met' && x.p.metMonth === undefined) x.p.metMonth = x.s.month;
  if (st === 'together' && x.p.togetherMonth === undefined) x.p.togetherMonth = x.s.month;
  if (st === 'ended' || st === 'gone') x.p.endedMonth = x.s.month;
}
export function end(x: Ctx, by: Person['endedBy'], reason: string) {
  stage(x, 'ended');
  x.p.endedBy = by;
  x.p.endReason = reason;
}
export function schedule(x: Ctx, months: number, eventId: string, who: string | undefined = x.p.id) {
  x.s.later.push({ at: x.s.month + months, eventId, who });
}

/** 對方的反應：同一句話，不同的人、不同的時機，結果不一樣 */
export function react(x: Ctx, base: number, likes: string[] = []): 'warm' | 'mixed' | 'cold' {
  const lens = x.c.lens;
  let v = base + (x.p.heart.trust - 50) / 120 + (x.p.heart.spark - 50) / 140 - x.p.heart.strain / 260;
  for (const l of likes) {
    if (lens.likes.includes(l)) v += 0.35;
    if (lens.dislikes.includes(l)) v -= 0.45;
  }
  v += x.rng.normal(0, 0.28);
  return v > 0.25 ? 'warm' : v < -0.2 ? 'cold' : 'mixed';
}

export function choose(s: State, idx: number): { result: string; label: string } {
  const pd = s.pending;
  if (!pd) throw new Error('no scene');
  const e = EVENTS.find((x) => x.id === pd.eventId)!;
  const rng = new Rng(s.rng);
  const x = makeCtx(s, rng, pd.who);
  const shown = pd.choices[idx];
  const c = e.choices[shown.orig];
  s.choices.push(idx);
  const raw = c.run(x);
  const result = fill(raw, x);
  if (c.kind === 'say') s.me.spoken++;
  if (c.kind === 'swallow') s.me.swallowed++;
  if (c.kind === 'self') s.me.self = clamp(s.me.self + 4);
  if (pd.who && c.memo) x.p.memory.push(fill(c.memo, x));
  s.log.push({
    i: s.choices.length - 1,
    month: s.month,
    age: Math.floor(ageOf(s)),
    eventId: e.id,
    title: pd.title,
    place: pd.place,
    who: pd.who ? x.p.name : undefined,
    text: pd.text,
    look: pd.look,
    choice: shown.label,
    result,
    fork: pd.fork,
    kind: c.kind,
  });
  s.done[e.id] = (s.done[e.id] ?? 0) + 1;
  s.doneAt[e.id] = s.month;
  if (e.id === 'they_confess' && pd.who) s.done[`confess_them_${pd.who}`] = 1;
  s.rng = rng.state;
  if (e.final) s.ended = true;
  s.pending = s.ended ? null : next(s);
  return { result, label: shown.label };
}

export interface Recipe {
  seed: number;
  setup: Setup;
  choices: number[];
}
export const recipeOf = (s: State): Recipe => ({ seed: s.seed, setup: s.setup, choices: [...s.choices] });
export function replay(r: Recipe, upto = r.choices.length): State {
  const s = newLife(r.setup, r.seed);
  for (let i = 0; i < upto && s.pending; i++) choose(s, r.choices[i]);
  return s;
}
