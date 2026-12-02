// 多維度關係狀態與角色反應系統
// 理論靈感：Rusbult 投資模型、Gottman 衝突/修復研究、Sternberg 愛情三角、依附理論。
// 所有係數皆為遊戲平衡參數，非研究中的實際效果量。

import { Rng, clamp } from './rng';
import type { Feel, Npc, Outcome, Player, Rel, Shared, Stage, Tag, WorldState } from './types';

export const STAGE_LABEL: Record<Stage, string> = {
  met: '剛認識',
  friend: '朋友',
  ambiguous: '曖昧',
  dating: '交往初期',
  committed: '穩定交往',
  cohabiting: '同居',
  married: '婚姻',
  ended: '已結束',
};

export const ACTIVE: Stage[] = ['dating', 'committed', 'cohabiting', 'married'];
export const BUDDING: Stage[] = ['met', 'friend', 'ambiguous'];

export const npcAge = (p: Player, n: Npc) => Math.floor(p.age + n.ageOffset);

const emptyFeel = (): Feel => ({
  crush: 0,
  desire: 0,
  security: 30,
  trust: 35,
  investment: 5,
  commitment: 5,
  selfhood: 70,
  drain: 10,
  satisfaction: 50,
  dependence: 5,
});

/** 價值觀契合（遊戲參數） */
export function valueFit(a: { values: Npc['values'] }, b: { values: Npc['values'] }): number {
  const va = a.values,
    vb = b.values;
  let s = 70;
  const mvRank = { want: 0, open: 1, unsure: 2, against: 3 } as const;
  s -= Math.abs(mvRank[va.marriageView] - mvRank[vb.marriageView]) * 7;
  const cw = { want: 0, maybe: 1, no: 2 } as const;
  const cd = Math.abs(cw[va.childWish] - cw[vb.childWish]);
  s -= cd === 2 ? 22 : cd * 6;
  if (va.money !== vb.money) s -= va.money === 'balanced' || vb.money === 'balanced' ? 4 : 12;
  if (va.futurePlan !== vb.futurePlan) s -= 7;
  s -= Math.abs(va.familyCloseness - vb.familyCloseness) * 0.12;
  s -= Math.abs(va.fidelityStrictness - vb.fidelityStrictness) * 0.15;
  s -= Math.abs(va.ambition - vb.ambition) * 0.08;
  return clamp(Math.round(s + 15), 5, 98);
}

export function lifeCompat(a: { values: Npc['values']; traits: Npc['traits'] }, b: { values: Npc['values']; traits: Npc['traits'] }): number {
  let s = 75;
  const pace = { slow: 0, steady: 1, fast: 2 } as const;
  s -= Math.abs(pace[a.values.pace] - pace[b.values.pace]) * 8;
  const soc = { homebody: 0, mixed: 1, social: 2 } as const;
  s -= Math.abs(soc[a.values.social] - soc[b.values.social]) * 8;
  s -= Math.abs(a.traits.conscientiousness - b.traits.conscientiousness) * 0.2;
  s -= Math.abs(a.values.freedomNeed - b.values.freedomNeed) * 0.12;
  return clamp(Math.round(s + 8), 5, 98);
}

/** 對方對玩家的初始吸引力：外在偏好 × 個性偏好 × 無法解釋的化學反應 */
function initialAttraction(rng: Rng, judge: Npc | Player, target: Npc | Player, chemistry: number) {
  const looks = target.appeal * (judge.prefs.looksWeight / 100);
  const pp = judge.prefs.personalityPref;
  const tt = target.traits;
  const persona =
    pp === 'calm' ? tt.emotionRegulation : pp === 'lively' ? tt.extraversion : pp === 'warm' ? (tt.agreeableness + tt.empathy) / 2 : tt.openness;
  const stability = target.bg.incomeTier * 15 * (judge.prefs.stabilityWeight / 100) + tt.conscientiousness * 0.2 * (judge.prefs.stabilityWeight / 100);
  const crush = clamp(Math.round(chemistry * 0.45 + persona * 0.25 + looks * 0.25 + stability * 0.1 + rng.normal(0, 12) + 5));
  const desire = clamp(Math.round(chemistry * 0.55 + target.appeal * 0.3 + rng.normal(0, 12) - 8));
  return { crush, desire };
}

export function newRel(st: WorldState, rng: Rng, npc: Npc, metHow: string, friendFirst = false): Rel {
  const p = st.player;
  const pf = emptyFeel();
  const nf = emptyFeel();
  const a1 = initialAttraction(rng, p, npc, npc.chemistry);
  const a2 = initialAttraction(rng, npc, p, clamp(npc.chemistry + rng.normal(0, 15)));
  Object.assign(pf, a1);
  Object.assign(nf, a2);
  pf.trust = clamp(p.traits.trustPropensity * 0.6 + 10);
  nf.trust = clamp(npc.traits.trustPropensity * 0.6 + 10);
  pf.selfhood = clamp(p.traits.selfEsteem * 0.5 + 40);
  nf.selfhood = clamp(npc.traits.selfEsteem * 0.5 + 40);
  const shared: Shared = {
    valueFit: valueFit(p, npc),
    conflict: 5,
    repair: clamp(Math.round((p.traits.emotionRegulation + npc.traits.emotionRegulation + p.traits.empathy + npc.traits.empathy) / 4)),
    lifeCompat: lifeCompat(p, npc),
    pressure: 15,
  };
  return {
    npcId: npc.id,
    stage: friendFirst ? 'friend' : 'met',
    metAge: Math.floor(p.age),
    metHow,
    friendFirst,
    p: pf,
    n: nf,
    s: shared,
    suppressed: 0,
    npcSuppressed: 0,
    lastInteractionTurn: st.turn,
    timesReunited: 0,
    peakCrush: pf.crush,
    kids: 0,
    notes: [],
  };
}

type D = Partial<Record<keyof Feel, number>>;
type SD = Partial<Record<keyof Shared, number>>;
interface Eff {
  p?: D;
  n?: D;
  s?: SD;
  sup?: number;
}

export function applyFeel(f: Feel, d: D | undefined, mult = 1) {
  if (!d) return;
  for (const k of Object.keys(d) as (keyof Feel)[]) f[k] = clamp(f[k] + (d[k] ?? 0) * mult);
}
export function applyShared(s: Shared, d: SD | undefined, mult = 1) {
  if (!d) return;
  for (const k of Object.keys(d) as (keyof Shared)[]) s[k] = clamp(s[k] + (d[k] ?? 0) * mult);
}

const early = (r: Rel) => BUDDING.includes(r.stage);

/** 對方如何「接收」玩家的某種行為。回傳 -1 ~ 1 左右的接收分數 */
export function reception(tag: Tag, npc: Npc, rel: Rel, rng: Rng): number {
  const T = npc.traits;
  const n = rel.n;
  const s = rel.s;
  const noise = rng.normal(0, 0.22);
  const e = early(rel);
  switch (tag) {
    case 'express':
      return (n.crush - 45) / 40 + T.attachAnxiety * 0.004 - T.attachAvoidance * (e ? 0.006 : 0.002) - (npc.status !== 'single' && e ? 0.6 : 0) + noise;
    case 'invite':
      return (n.crush - 38) / 45 + T.extraversion * 0.003 - (npc.status !== 'single' && e ? 0.4 : 0) + noise;
    case 'disclose':
      return T.empathy * 0.008 - 0.3 + n.trust * 0.003 - (e && T.attachAvoidance > 60 ? 0.35 : 0) + noise;
    case 'assert':
      return T.agreeableness * 0.005 + T.emotionRegulation * 0.005 - 0.45 + (n.satisfaction - 50) / 120 + (s.repair - 50) / 150 + noise;
    case 'accommodate':
      return 0.3 + T.agreeableness * -0.001 + noise * 0.5;
    case 'criticize':
      return -0.45 + (T.conflictStyle === 'volatile' ? 0.35 : 0) - T.neuroticism * 0.003 + (s.repair - 50) / 200 + noise;
    case 'stonewall':
      return (T.conflictStyle === 'avoid' ? 0.15 : -0.25) - T.attachAnxiety * 0.006 + noise;
    case 'repair':
    case 'apologize':
      return (n.satisfaction - 40) / 60 + T.agreeableness * 0.003 + s.repair * 0.004 - s.conflict * 0.005 - 0.1 + noise;
    case 'boundary':
      return T.agreeableness * 0.004 + T.empathy * 0.004 - 0.35 - (T.attachAnxiety > 70 ? 0.2 : 0) + noise;
    case 'jealous':
      return -0.35 + T.attachAnxiety * 0.004 - T.independenceNeed * 0.005 - npc.values.freedomNeed * 0.002 + noise;
    case 'humor':
      return T.extraversion * 0.004 + T.openness * 0.003 - 0.3 - (s.conflict > 60 ? 0.35 : 0) + noise;
    case 'commit':
      return (n.commitment - 45) / 40 + T.commitmentReadiness * 0.006 - 0.35 - npc.values.freedomNeed * 0.003 + noise;
    case 'delay':
      return -T.attachAnxiety * 0.006 + T.independenceNeed * 0.004 + (100 - T.commitmentReadiness) * 0.003 - 0.15 + noise;
    case 'care':
      return T.intimacyNeed * 0.006 - T.attachAvoidance * 0.003 - 0.05 + noise;
    case 'distance':
      return T.attachAvoidance * 0.006 + T.independenceNeed * 0.003 - T.attachAnxiety * 0.006 - 0.2 + noise;
    case 'decline':
      return -(n.crush - 30) / 60 + noise;
    case 'honest':
      return 0.1 + T.trustPropensity * 0.003 + noise;
    case 'conceal':
      return 0.1 + noise * 0.5;
    case 'self':
      return T.independenceNeed * 0.006 - T.intimacyNeed * 0.004 + npc.values.ambition * 0.003 - 0.2 + noise;
    case 'us':
      return T.intimacyNeed * 0.006 - T.independenceNeed * 0.003 - 0.05 + noise;
    case 'explore':
      return T.openness * 0.006 - 0.3 + noise;
    default:
      return 0.05 + noise;
  }
}

/** 各種行為在不同接收結果下的影響（短期） */
const EFFECTS: Partial<Record<Tag, Record<Outcome, Eff>>> = {
  express: {
    warm: { n: { crush: 8, security: 6 }, p: { crush: 4, investment: 5 } },
    mixed: { n: { crush: 2, drain: 3 }, p: { investment: 4, drain: 2 } },
    cold: { n: { crush: -6, drain: 6 }, p: { selfhood: -3, drain: 6, investment: 3 } },
  },
  invite: {
    warm: { n: { crush: 6, trust: 3 }, p: { crush: 3, investment: 3 } },
    mixed: { n: { crush: 1 }, p: { investment: 2 } },
    cold: { n: { crush: -3 }, p: { drain: 4 } },
  },
  accept: {
    warm: { n: { crush: 4, security: 3 }, p: { crush: 2 } },
    mixed: { n: { crush: 1 } },
    cold: { p: { drain: 2 } },
  },
  decline: {
    warm: { n: { trust: 2 }, p: { selfhood: 3 } },
    mixed: { n: { crush: -4 }, p: { selfhood: 2 } },
    cold: { n: { crush: -8, security: -5 }, p: { selfhood: 2 } },
  },
  disclose: {
    warm: { n: { trust: 8, security: 5, crush: 3 }, p: { trust: 6, security: 6, investment: 4 }, s: { repair: 3 } },
    mixed: { n: { trust: 3 }, p: { trust: 2, investment: 3 } },
    cold: { n: { drain: 5 }, p: { security: -6, drain: 6, trust: -4 } },
  },
  conceal: {
    warm: { p: { drain: 2 }, sup: 2 },
    mixed: { p: { drain: 3 }, n: { trust: -1 }, sup: 3 },
    cold: { p: { drain: 4 }, n: { trust: -3 }, sup: 3 },
  },
  assert: {
    warm: { p: { selfhood: 6, security: 5, satisfaction: 4 }, n: { trust: 4, security: 2 }, s: { repair: 4, conflict: -5 } },
    mixed: { p: { selfhood: 5, drain: 2 }, n: { drain: 4 }, s: { conflict: 3 } },
    cold: { p: { selfhood: 4, drain: 5, security: -3 }, n: { satisfaction: -4, drain: 5 }, s: { conflict: 8 } },
  },
  accommodate: {
    warm: { n: { satisfaction: 5, security: 3 }, p: { selfhood: -5, drain: 3 }, s: { conflict: -3 }, sup: 8 },
    mixed: { n: { satisfaction: 3 }, p: { selfhood: -5, drain: 4 }, sup: 8 },
    cold: { n: { satisfaction: 1 }, p: { selfhood: -6, drain: 6 }, sup: 10 },
  },
  criticize: {
    warm: { s: { conflict: 2 }, n: { drain: 3 }, p: { drain: -2 } },
    mixed: { s: { conflict: 8, repair: -2 }, n: { satisfaction: -5, drain: 6, security: -3 } },
    cold: { s: { conflict: 14, repair: -5 }, n: { satisfaction: -9, drain: 10, security: -6, trust: -3 }, p: { drain: 4 } },
  },
  stonewall: {
    warm: { s: { conflict: -2 }, p: { drain: 2 }, sup: 6 },
    mixed: { s: { conflict: 3, repair: -3 }, n: { security: -4, drain: 4 }, sup: 6 },
    cold: { s: { conflict: 8, repair: -6 }, n: { security: -9, drain: 9, satisfaction: -5 }, sup: 6 },
  },
  repair: {
    warm: { s: { conflict: -12, repair: 6 }, n: { security: 6, satisfaction: 5 }, p: { security: 4, satisfaction: 4 } },
    mixed: { s: { conflict: -5, repair: 3 }, n: { security: 2 } },
    cold: { s: { conflict: -1 }, p: { drain: 4 } },
  },
  apologize: {
    warm: { s: { conflict: -10, repair: 5 }, n: { trust: 4, security: 5 } },
    mixed: { s: { conflict: -4 }, n: { trust: 1 } },
    cold: { s: { conflict: -1 }, p: { drain: 3, selfhood: -2 } },
  },
  boundary: {
    warm: { p: { selfhood: 8, security: 4 }, n: { trust: 5 }, s: { repair: 3 } },
    mixed: { p: { selfhood: 7 }, n: { drain: 4 }, s: { conflict: 3 } },
    cold: { p: { selfhood: 6, drain: 3 }, n: { satisfaction: -5, drain: 6 }, s: { conflict: 7 } },
  },
  jealous: {
    warm: { n: { security: 3 }, p: { drain: 3 } },
    mixed: { n: { trust: -4, drain: 5 }, p: { drain: 5 }, s: { conflict: 5 } },
    cold: { n: { trust: -8, drain: 8, satisfaction: -6 }, p: { drain: 6 }, s: { conflict: 10 } },
  },
  humor: {
    warm: { n: { crush: 4, satisfaction: 4 }, p: { satisfaction: 3 }, s: { conflict: -4 } },
    mixed: { n: { crush: 1 } },
    cold: { n: { drain: 4, security: -3 }, s: { conflict: 4 } },
  },
  commit: {
    warm: { n: { commitment: 10, security: 8, investment: 6 }, p: { commitment: 8, investment: 8, security: 5 } },
    mixed: { n: { commitment: 3, drain: 3 }, p: { investment: 5, drain: 3 } },
    cold: { n: { drain: 6, satisfaction: -3 }, p: { security: -6, drain: 6, investment: 4 } },
  },
  delay: {
    warm: { n: { security: 2 }, p: { selfhood: 3 } },
    mixed: { n: { security: -4, drain: 3 }, p: { selfhood: 3 } },
    cold: { n: { security: -9, drain: 6, commitment: -5 }, s: { conflict: 6 } },
  },
  care: {
    warm: { n: { security: 7, trust: 5, satisfaction: 5, crush: 2 }, p: { investment: 5, dependence: 2 } },
    mixed: { n: { security: 3 }, p: { investment: 4 } },
    cold: { n: { drain: 2 }, p: { investment: 4, drain: 3 } },
  },
  distance: {
    warm: { n: { selfhood: 4, satisfaction: 2 }, p: { selfhood: 4 } },
    mixed: { n: { security: -3, crush: -2 }, p: { selfhood: 4 } },
    cold: { n: { security: -8, crush: -4, drain: 5 }, p: { selfhood: 3 }, s: { conflict: 3 } },
  },
  honest: {
    warm: { n: { trust: 7, security: 3 }, p: { trust: 3, drain: -3 } },
    mixed: { n: { trust: 3, drain: 3 }, p: { drain: -2 } },
    cold: { n: { trust: 1, drain: 6, satisfaction: -4 }, s: { conflict: 6 }, p: { drain: -2 } },
  },
  self: {
    warm: { p: { selfhood: 6 }, n: { trust: 2 } },
    mixed: { p: { selfhood: 5 }, n: { security: -3, satisfaction: -2 } },
    cold: { p: { selfhood: 4 }, n: { security: -6, satisfaction: -5, drain: 4 }, s: { conflict: 5 } },
  },
  us: {
    warm: { n: { satisfaction: 5, security: 5, investment: 3 }, p: { investment: 6, dependence: 3 } },
    mixed: { n: { satisfaction: 2 }, p: { investment: 5, selfhood: -2 } },
    cold: { n: { drain: 3 }, p: { investment: 5, selfhood: -3, drain: 3 } },
  },
  explore: {
    warm: { n: { crush: 4, satisfaction: 3 }, p: { crush: 3 } },
    mixed: { n: { crush: 1 } },
    cold: { n: { drain: 3 } },
  },
};

const TEND: Partial<Record<Tag, keyof Player['tend']>> = {
  express: 'express',
  invite: 'pursue',
  disclose: 'express',
  conceal: 'conceal',
  assert: 'assert',
  boundary: 'assert',
  accommodate: 'accommodate',
  stonewall: 'withdraw',
  distance: 'withdraw',
  criticize: 'escalate',
  jealous: 'escalate',
  repair: 'repair',
  apologize: 'repair',
  honest: 'honest',
  self: 'selfFirst',
  commit: 'pursue',
};

export interface ReactResult {
  outcome: Outcome;
  score: number;
  lens: 'like' | 'dislike' | null;
}

/** 角色的解讀濾鏡 + 共同記憶：話語的蝴蝶效應 */
function interpret(tag: Tag, npc: Npc, rel: Rel): number {
  let m = 0;
  if (npc.lens.likes.includes(tag)) m += 0.3;
  if (npc.lens.dislikes.includes(tag)) m -= 0.35;
  const has = (k: string) => rel.notes.includes(k);
  if (has('mem:rejected') && (tag === 'express' || tag === 'invite')) m -= 0.2;
  if (has('mem:stayed') && (tag === 'repair' || tag === 'apologize' || tag === 'assert')) m += 0.25;
  if (has('mem:betrayed') && (tag === 'express' || tag === 'honest' || tag === 'commit')) m -= 0.25;
  if (has('mem:waited') && tag === 'commit') m += 0.2;
  return m;
}

/** 同一個行為在不同對象、不同階段造成不同結果 */
export function react(st: WorldState, rng: Rng, npc: Npc, rel: Rel, tags: Tag[]): ReactResult {
  let total = 0;
  let count = 0;
  let lens: ReactResult['lens'] = null;
  for (const tag of tags) {
    const it = interpret(tag, npc, rel);
    if (it >= 0.3) lens = 'like';
    else if (it <= -0.35 && lens !== 'like') lens = 'dislike';
    const sc = reception(tag, npc, rel, rng) + it;
    total += sc;
    count++;
  }
  const score = count ? total / count : 0;
  const outcome: Outcome = score > 0.22 ? 'warm' : score < -0.2 ? 'cold' : 'mixed';
  const mult = early(rel) ? 1 : 0.85;
  for (const tag of tags) {
    const e = EFFECTS[tag]?.[outcome];
    if (e) {
      applyFeel(rel.p, e.p, mult);
      applyFeel(rel.n, e.n, mult);
      applyShared(rel.s, e.s, mult);
      if (e.sup) rel.suppressed += e.sup;
    }
    const tk = TEND[tag];
    if (tk) st.player.tend[tk] += 1;
  }
  rel.lastInteractionTurn = st.turn;
  rel.peakCrush = Math.max(rel.peakCrush, rel.p.crush);
  rel.npcPeak = Math.max(rel.npcPeak ?? 0, rel.n.crush);
  return { outcome, score, lens };
}

/** 玩家自身行為傾向（不針對特定角色時） */
export function noteTags(st: WorldState, tags: Tag[]) {
  for (const tag of tags) {
    const tk = TEND[tag];
    if (tk) st.player.tend[tk] += 1;
  }
}

/** 替代選項品質（Rusbult）：對方身邊其他可能性 */
export function npcAlternatives(npc: Npc): number {
  return clamp(npc.appeal * 0.4 + npc.traits.extraversion * 0.25 + npc.values.freedomNeed * 0.2 + 5);
}

/** 時間流逝對關係的影響（每 dt 年） */
export function tickRel(st: WorldState, rng: Rng, npc: Npc, rel: Rel, dt: number) {
  if (rel.stage === 'ended') {
    // 對前任的感覺慢慢淡去
    rel.p.crush = clamp(rel.p.crush - 6 * dt);
    rel.n.crush = clamp(rel.n.crush - 6 * dt);
    rel.s.conflict = clamp(rel.s.conflict - 10 * dt);
    return;
  }
  const active = ACTIVE.includes(rel.stage);
  const P = st.player;
  const idleTurns = st.turn - rel.lastInteractionTurn;

  // 現實壓力：經濟、工作、家庭
  const pressureTarget = clamp(
    (100 - P.stats.money) * 0.25 + npc.hidden.workStress * 0.2 + npc.hidden.familyPressure * 0.15 + (100 - P.stats.health) * 0.15 + (rel.kids > 0 ? 12 : 0),
  );
  rel.s.pressure = clamp(rel.s.pressure + (pressureTarget - rel.s.pressure) * Math.min(1, 0.5 * dt));

  if (!active) {
    // 未交往：沒有互動就慢慢淡掉；持續互動、信任夠，感情可能慢慢長出來（熟悉效應）
    if (idleTurns > 3) {
      rel.p.crush = clamp(rel.p.crush - 6 * dt);
      rel.n.crush = clamp(rel.n.crush - 6 * dt);
    } else {
      const grow = (f: Feel, compat: number) => clamp(f.crush + ((f.trust - 40) * 0.12 + (compat - 50) * 0.08) * dt);
      rel.p.crush = grow(rel.p, rel.s.valueFit);
      rel.n.crush = grow(rel.n, rel.s.valueFit);
    }
    return;
  }

  for (const [f, who] of [
    [rel.p, P],
    [rel.n, npc],
  ] as const) {
    // 激情隨時間自然消退，親密與信任需要經營
    const years = (P.age - (rel.datingAge ?? P.age)) || 0;
    const passionFloor = 25 + who.traits.openness * 0.1;
    if (years > 1.5) f.crush = clamp(f.crush - (f.crush > passionFloor ? 4 : 0.5) * dt);
    if (years > 2) f.desire = clamp(f.desire - (f.desire > passionFloor ? 3 : 0.5) * dt);
    const calm = rel.s.conflict < 40 && rel.s.repair > 45;
    f.security = clamp(f.security + (calm ? 3 : rel.s.conflict > 65 ? -4 : -0.5) * dt);
    f.trust = clamp(f.trust + (calm ? 2 : 0) * dt);
    f.investment = clamp(f.investment + 4 * dt);
    f.dependence = clamp(f.dependence + (f.investment > 50 ? 2 : 1) * dt);
    f.drain = clamp(f.drain + (rel.s.conflict * 0.05 + rel.s.pressure * 0.03 - 4) * dt);
  }
  // 長期壓抑：短期和平，長期疲憊（延遲 + 累積效果）
  if (rel.suppressed > 20) {
    rel.p.drain = clamp(rel.p.drain + rel.suppressed * 0.08 * dt);
    rel.p.selfhood = clamp(rel.p.selfhood - rel.suppressed * 0.04 * dt);
    rel.suppressed = Math.max(0, rel.suppressed - 3 * dt);
  }
  // 衝突：價值觀差距與壓力推高，修復能力拉低
  const conflictPush = (100 - rel.s.valueFit) * 0.06 + (100 - rel.s.lifeCompat) * 0.05 + rel.s.pressure * 0.06 - rel.s.repair * 0.1;
  rel.s.conflict = clamp(rel.s.conflict + (conflictPush + rng.normal(0, 2)) * dt);

  for (const [f, who, isP] of [
    [rel.p, P, true],
    [rel.n, npc, false],
  ] as const) {
    const target = clamp(
      f.security * 0.22 + f.trust * 0.15 + f.crush * 0.15 + rel.s.valueFit * 0.15 + rel.s.lifeCompat * 0.1 + f.selfhood * 0.1 + 25 - rel.s.conflict * 0.25 - f.drain * 0.2 - rel.s.pressure * 0.06,
    );
    f.satisfaction = clamp(f.satisfaction + (target - f.satisfaction) * Math.min(1, 0.6 * dt));
    const alt = isP ? playerAlternatives(st) : npcAlternatives(npc);
    const cTarget = clamp(f.satisfaction * 0.5 + f.investment * 0.3 + (100 - alt) * 0.2 + who.traits.commitmentReadiness * 0.1 - 5);
    f.commitment = clamp(f.commitment + (cTarget - f.commitment) * Math.min(1, 0.5 * dt));
  }
}

export function playerAlternatives(st: WorldState): number {
  let best = 0;
  for (const r of Object.values(st.rels)) {
    if (BUDDING.includes(r.stage)) best = Math.max(best, r.p.crush);
  }
  return clamp(best * 0.6 + st.player.stats.social * 0.2 + st.player.appeal * 0.2);
}

/** 對方是否想跟玩家在一起（角色自主決策） */
export function npcWantsPlayer(npc: Npc, rel: Rel, rng: Rng, playerAge: number): number {
  const n = rel.n;
  let s = n.crush * 0.45 + n.desire * 0.15 + n.trust * 0.15 + n.security * 0.1 + rel.s.valueFit * 0.1 + npc.traits.commitmentReadiness * 0.1;
  if (npc.status !== 'single') s -= 45;
  if (npc.hidden.unresolvedEx) s -= 8;
  if (npc.traits.attachAvoidance > 70) s -= 6;
  const npcA = playerAge + npc.ageOffset;
  if (npcA > 60) s -= 4;
  return s + rng.normal(0, 8);
}

export function feelLabel(v: number): string {
  if (v >= 80) return '非常高';
  if (v >= 62) return '偏高';
  if (v >= 40) return '中等';
  if (v >= 22) return '偏低';
  return '很低';
}

/** 隱藏數值：只透過文字線索呈現 */
export function npcClue(npc: Npc, rel: Rel): string {
  const n = rel.n;
  const pr = npc.gender === 'female' ? '她' : '他';
  if (rel.stage === 'ended') return n.crush > 40 ? `偶爾還會看到${pr}按讚你的動態。` : `你們已經很久沒有聯絡。`;
  if (n.drain > 65) return `${pr}最近回訊息越來越慢，語氣有點累。`;
  if (n.security < 30 && ACTIVE.includes(rel.stage)) return `${pr}最近常問你在哪裡、跟誰在一起。`;
  if (n.crush > 70 && BUDDING.includes(rel.stage)) return `${pr}好像總能找到理由跟你多聊幾句。`;
  if (n.satisfaction > 70 && ACTIVE.includes(rel.stage)) return `${pr}最近常在無聊的小事上對你笑。`;
  if (n.crush < 25 && BUDDING.includes(rel.stage)) return `${pr}對你很有禮貌，但也只有禮貌。`;
  if (rel.s.conflict > 60) return `你們之間有些話，好像誰都不想先說。`;
  if (n.trust > 70) return `${pr}開始會跟你說一些沒跟別人說過的事。`;
  return `${pr}的心思，你還讀不太出來。`;
}
