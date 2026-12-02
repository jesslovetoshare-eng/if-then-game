// 遊戲主引擎：世界狀態、時間軸、事件觸發、角色自主行為、回溯。
// 狀態 = f(seeds, setup, 選擇紀錄)。任何人生都可由這三者完整重播。

import { Rng, clamp, randomSeed } from './rng';
import { genBackground, genName, genNpc, genPrefs, genTraits, genValues, sampleDeathAge, pron } from './character';
import { clamp as clampV } from './rng';
import { ACTIVE, BUDDING, newRel, npcAge, react, noteTags, tickRel } from './relationship';
import { endArc, endRel, force, later, startArc } from './actions';
import { povShort } from './pov';
import { mirrorEcho } from './mirror';
import type { Ctx, EventDef } from './eventTypes';
import type { Gender, Npc, Player, PlayerSetup, Rel, Scene, WorldState } from './types';
import { EVENTS, EVENT_MAP } from '../data/events/index';
import { DEFAULT_LINES } from '../data/lines';
import { OCCUPATIONS } from '../data/pools';

export interface Seeds {
  player: number;
  cast: number;
  fate: number;
}

export interface NewGameOptions {
  setup: PlayerSetup;
  seeds?: Partial<Seeds>;
  keepNpc?: Npc; // 「保留伴侶」模式：把上一段人生中的某人放進新世界
}

const CAST_SIZE = 48;

function pickNpcGender(rng: Rng, pref: Player['pref']): Gender {
  const g: Gender = pref === 'men' ? 'male' : pref === 'women' ? 'female' : rng.chance(0.5) ? 'female' : 'male';
  return rng.chance(0.04) ? 'nonbinary' : g;
}

export function newGame(opts: NewGameOptions): WorldState {
  const seeds: Seeds = {
    player: opts.seeds?.player ?? randomSeed(),
    cast: opts.seeds?.cast ?? randomSeed(),
    fate: opts.seeds?.fate ?? randomSeed(),
  };
  const setup = opts.setup;
  const pr = new Rng(seeds.player);
  const self = setup.mode === 'self';
  const gender: Gender = setup.gender || pr.weighted(['female', 'male', 'nonbinary'] as const, (g) => (g === 'nonbinary' ? 4 : 48))!;
  const pref = setup.pref || (pr.chance(0.88) ? (gender === 'male' ? 'women' : gender === 'female' ? 'men' : 'any') : pr.pick(['men', 'women', 'any'] as const));
  // 開局年紀涵蓋各人生階段：青春、而立、中年、熟齡
  const startAge =
    setup.startAge ||
    (() => {
      const band = pr.weighted([[18, 25], [26, 35], [36, 50], [51, 65]] as const, (b) => ({ 18: 34, 26: 36, 36: 20, 51: 10 })[b[0]])!;
      return pr.int(band[0], band[1]);
    })();
  const sec = self ? setup.security : undefined;
  const traits = genTraits(pr, {
    extraversion: self ? setup.extraversion : undefined,
    attachAnxiety: sec !== undefined ? clamp(100 - sec + pr.normal(0, 8)) : undefined,
  });
  const values = genValues(pr, startAge, {
    marriageView: self ? setup.marriageView : undefined,
    childWish: self ? setup.childWish : undefined,
  });
  const bg = genBackground(pr, startAge);
  if (setup.city) bg.city = setup.city;
  if (setup.occupation && setup.occupation !== bg.occupation) {
    const o = OCCUPATIONS.find((x) => x.name === setup.occupation);
    bg.occupation = setup.occupation;
    if (o) bg.incomeTier = Math.max(o.tier[0], Math.min(o.tier[1], bg.incomeTier));
  }
  if (setup.relStatus === 'divorced') bg.maritalHistory = 'divorced';
  const player: Player = {
    // 名字用獨立的亂數流產生，不影響既有世界代碼的重現
    name: genName(new Rng((seeds.player ^ 0x5bd1e995) >>> 0)),
    gender,
    pref,
    startAge,
    age: startAge,
    deathAge: Math.max(startAge + 25, sampleDeathAge(pr)),
    appeal: Math.round(pr.normal(55, 15, 10, 95)),
    bg,
    traits,
    values,
    prefs: genPrefs(pr),
    stats: {
      mood: 55,
      energy: 60,
      money: clamp(bg.incomeTier * 15 + pr.normal(0, 10)),
      career: clamp(30 + (startAge - 20) * 2 + pr.normal(0, 10)),
      health: clamp(pr.normal(78, 8)),
      social: clamp(traits.extraversion * 0.5 + 25 + pr.normal(0, 10)),
      selfWorth: clamp(traits.selfEsteem),
    },
    tend: { express: 0, withdraw: 0, accommodate: 0, assert: 0, honest: 0, conceal: 0, pursue: 0, selfFirst: 0, repair: 0, escalate: 0 },
    kids: bg.hasKids ? 1 : 0,
    flags: {},
  };

  const cr = new Rng(seeds.cast);
  const npcs: Npc[] = [];
  for (let i = 0; i < CAST_SIZE; i++) {
    const romantic = i % 4 !== 3; // 每 4 位中有 1 位主要是朋友角色
    const g = romantic ? pickNpcGender(cr, pref) : cr.pick(['female', 'male'] as const);
    const n = genNpc(cr, `n${i}`, startAge, g, romantic);
    // 讓後段登場的角色年齡分佈較廣（晚年也能遇見人）
    if (i >= 30) {
      const shift = cr.int(10, 35);
      n.ageOffset += shift;
      n.ageOffset -= shift; // 年齡差維持；登場時間由事件決定
    }
    npcs.push(n);
  }
  // 隱藏人物：不是每個世界都有
  const hiddenRoll = cr.next();
  if (hiddenRoll < 0.22) {
    const h = genNpc(cr, 'h_child', startAge, pickNpcGender(cr, pref), true);
    h.special = 'childhood';
    h.ageOffset = cr.int(-1, 1);
    h.bg.hometown = bg.hometown;
    h.introducedAs = '你小時候的鄰居，總是跟你一起在巷口等冰淇淋車';
    npcs.push(h);
  } else if (hiddenRoll < 0.36) {
    const h = genNpc(cr, 'h_bday', startAge, pickNpcGender(cr, pref), true);
    h.special = 'same_birthday';
    h.ageOffset = 0;
    h.introducedAs = '跟你同年同月同日生';
    npcs.push(h);
  }
  for (const h of npcs) if (h.special) h.ageOffset = Math.max(h.ageOffset, 18 - startAge);
  if (opts.keepNpc) {
    const k: Npc = JSON.parse(JSON.stringify(opts.keepNpc));
    k.id = 'keep';
    k.special = 'parallel';
    k.status = 'single';
    k.memories = [];
    k.ageOffset = Math.max(18 - startAge, Math.max(-8, Math.min(8, k.ageOffset)));
    npcs.unshift(k);
  }

  const st: WorldState = {
    version: 1,
    seeds,
    setup,
    turn: 0,
    player,
    npcs,
    rels: {},
    log: [],
    delayed: [],
    lastFired: {},
    firedCount: {},
    rngState: new Rng(seeds.fate).state,
    castRngState: cr.state,
    pending: null,
    pendingRel: null,
    ended: false,
    choices: [],
    crossroads: [],
    heavySkipped: 0,
  };

  const fr = rngOf(st);
  if (setup.relStatus === 'dating') {
    const npc = firstAvailable(st, fr, true)!;
    const rel = newRel(st, fr, npc, '在故事開始之前');
    rel.stage = 'committed';
    rel.datingAge = startAge - 1;
    rel.committedAge = startAge;
    rel.p.crush = clamp(rel.p.crush + 30);
    rel.n.crush = clamp(rel.n.crush + 30);
    for (const f of [rel.p, rel.n]) {
      f.investment = 35;
      f.commitment = 40;
      f.security = 50;
      f.trust = 55;
    }
    rel.notes.push('counted');
    player.flags.relCount = 1;
    npc.status = 'taken';
    st.rels[npc.id] = rel;
  }
  if (setup.relStatus === 'divorced' || bg.maritalHistory === 'divorced') {
    const npc = firstAvailable(st, fr, true, true)!;
    const rel = newRel(st, fr, npc, '很多年前');
    rel.stage = 'ended';
    rel.datingAge = startAge - 8;
    rel.marriedAge = startAge - 6;
    rel.endedAge = startAge - 1;
    rel.endReason = '在故事開始前離婚';
    rel.endedBy = 'mutual';
    rel.notes.push('counted', 'prior');
    player.flags.relCount = (player.flags.relCount ?? 0) + 1;
    player.flags.marriages = 1;
    player.flags.divorces = 1;
    st.rels[npc.id] = rel;
  }
  if (opts.keepNpc) force(st, 'meet_again_parallel', 'keep', 0.25);
  const hc = npcs.find((n) => n.special === 'childhood');
  if (hc) force(st, 'meet_childhood', hc.id, fr.int(4, 22));
  const hb = npcs.find((n) => n.special === 'same_birthday');
  if (hb) force(st, 'meet_same_birthday', hb.id, fr.int(3, 30));
  saveRng(st, fr);
  st.pending = nextScene(st);
  return st;
}

function rngOf(st: WorldState): Rng {
  const r = new Rng(1);
  r.state = st.rngState;
  return r;
}
function saveRng(st: WorldState, r: Rng) {
  st.rngState = r.state;
}

function firstAvailable(st: WorldState, rng: Rng, romantic: boolean, any = false): Npc | undefined {
  const age = st.player.age;
  const cands = st.npcs.filter(
    (n) =>
      !st.rels[n.id] &&
      n.romanticCandidate === romantic &&
      !n.special &&
      n.status !== 'deceased' &&
      n.status !== 'gone' &&
      age + n.ageOffset >= 18 &&
      age + n.ageOffset < n.deathAge &&
      (any || Math.abs(n.ageOffset) <= 12),
  );
  if (!cands.length) return undefined;
  // 社交圈的同質性：教育、城市、生活型態相近的人，比較容易出現在你的生活裡（但不是絕對）
  const P = st.player;
  const eduRank = { highschool: 0, vocational: 1, bachelor: 2, master: 3, doctorate: 4 } as const;
  const window = cands.slice(0, 8);
  return rng.weighted(window, (n) => {
    let w = 1;
    w *= 1.4 - Math.abs(eduRank[n.bg.education] - eduRank[P.bg.education]) * 0.18;
    if (n.bg.city === P.bg.city) w *= 1.4;
    if (n.values.social === P.values.social) w *= 1.2;
    w *= Math.max(0.3, 1.2 - Math.abs(n.ageOffset) * 0.06);
    return Math.max(0.05, w);
  });
}

/** 名單用完時，世界持續生成新的人 */
function ensureCast(st: WorldState) {
  const unmet = st.npcs.filter((n) => !st.rels[n.id] && n.romanticCandidate && n.status !== 'deceased' && n.status !== 'gone').length;
  if (unmet >= 6) return;
  const cr = new Rng(1);
  cr.state = st.castRngState;
  for (let i = 0; i < 12; i++) {
    const id = `n${st.npcs.length}`;
    const n = genNpc(cr, id, Math.floor(st.player.age), pickNpcGender(cr, st.player.pref), true);
    n.ageOffset = Math.round(n.ageOffset);
    n.deathAge = Math.max(n.deathAge, Math.floor(st.player.age + n.ageOffset) + 3);
    // 中年後遇見的人，更可能有過婚姻或孩子
    if (st.player.age > 40) {
      n.bg.maritalHistory = cr.chance(0.4) ? 'divorced' : cr.chance(0.15) ? 'widowed' : 'never';
      n.bg.hasKids = n.bg.maritalHistory !== 'never' && cr.chance(0.6);
    }
    st.npcs.push(n);
  }
  st.castRngState = cr.state;
}

export function makeCtx(st: WorldState, rng: Rng, npc?: Npc, rel?: Rel): Ctx {
  const partnerRel = Object.values(st.rels).find((r) => ACTIVE.includes(r.stage));
  const partnerNpc = partnerRel ? st.npcs.find((n) => n.id === partnerRel.npcId) : undefined;
  const dummyNpc = npc ?? (st.npcs[0] as Npc);
  return {
    st,
    rng,
    p: st.player,
    npc: dummyNpc,
    rel: rel ?? (undefined as unknown as Rel),
    name: npc?.name ?? '',
    ta: npc ? pron(npc.gender) : '他',
    age: Math.floor(st.player.age),
    npcAge: npc ? npcAge(st.player, npc) : 0,
    partner: partnerRel && partnerNpc ? { npc: partnerNpc, rel: partnerRel } : undefined,
  };
}

function eventWeight(def: EventDef, c: Ctx): number {
  const w = typeof def.weight === 'function' ? def.weight(c) : def.weight;
  return w;
}

function situationMult(def: EventDef, st: WorldState): number {
  const hasPartner = Object.values(st.rels).some((r) => ACTIVE.includes(r.stage));
  const budding = Object.values(st.rels).filter((r) => BUDDING.includes(r.stage) && r.p.crush + r.n.crush > 80).length;
  const age = st.player.age;
  let m = 1;
  if (def.category === 'meet') m *= hasPartner ? 0.15 : budding ? 0.8 : 2.6;
  if (def.category === 'meet' && age > 60) m *= 0.6;
  if (def.category === 'spark') m *= budding ? 1.6 : 0.8;
  if (['daily', 'conflict', 'family'].includes(def.category)) m *= hasPartner ? 1.6 : 0.8;
  // 戲劇密度控制：避免八點檔
  const recent = st.log.slice(-6);
  const dramatic = recent.filter((l) => {
    const d = EVENT_MAP[l.eventId];
    return d && (d.rarity === 'rare' || d.rarity === 'major');
  }).length;
  if (def.rarity === 'rare') m *= dramatic >= 1 ? 0.15 : 1;
  if (def.rarity === 'major') m *= dramatic >= 2 ? 0.3 : 1;
  return m;
}

const RARITY_W = { common: 1, uncommon: 0.6, major: 0.45, rare: 0.12 };

/** 找出事件可用的目標角色並建立情境 */
function resolveTargets(st: WorldState, rng: Rng, def: EventDef): Ctx[] {
  const out: Ctx[] = [];
  const npcById = (id: string) => st.npcs.find((n) => n.id === id)!;
  const present = (n: Npc) => n.status !== 'deceased' && n.status !== 'gone';
  switch (def.target) {
    case 'none':
      out.push(makeCtx(st, rng));
      break;
    case 'new': {
      ensureCast(st);
      const n = firstAvailable(st, rng, true, st.player.age > 45);
      if (n) {
        const tmp = newRel(st, new Rng(rng.state ^ 0x55), n, '');
        out.push(makeCtx(st, rng, n, tmp));
      }
      break;
    }
    case 'interest':
      for (const r of Object.values(st.rels)) {
        const n = npcById(r.npcId);
        if (BUDDING.includes(r.stage) && present(n) && st.player.age + n.ageOffset >= 18) out.push(makeCtx(st, rng, n, r));
      }
      break;
    case 'partner':
      for (const r of Object.values(st.rels)) {
        const n = npcById(r.npcId);
        if (ACTIVE.includes(r.stage) && n.status !== 'deceased') out.push(makeCtx(st, rng, n, r));
      }
      break;
    case 'ex':
      for (const r of Object.values(st.rels)) {
        const n = npcById(r.npcId);
        if (r.stage === 'ended' && n.status !== 'deceased' && r.endedBy !== 'death') out.push(makeCtx(st, rng, n, r));
      }
      break;
    case 'known':
      for (const r of Object.values(st.rels)) {
        const n = npcById(r.npcId);
        if (present(n)) out.push(makeCtx(st, rng, n, r));
      }
      break;
  }
  return out;
}

function eligible(st: WorldState, def: EventDef, c: Ctx): boolean {
  const age = st.player.age;
  if (def.ages && (age < def.ages[0] || age > def.ages[1])) return false;
  if (def.once && st.firedCount[def.id]) return false;
  const last = st.lastFired[def.id];
  if (last !== undefined && st.turn - last < def.cooldown) return false;
  if (def.heavy && st.setup.skipHeavy) return false;
  if (def.when && !def.when(c)) return false;
  return true;
}

function fill(text: string): string {
  return text;
}

function sceneFrom(st: WorldState, def: EventDef, c: Ctx): Scene {
  const choices = def.choices.filter((ch) => !ch.when || ch.when(c));
  const sc: Scene = {
    eventId: def.id,
    title: def.title,
    category: def.category,
    text: fill(def.text(c)),
    npcId: def.target === 'none' ? undefined : c.npc.id,
    choices: new Rng((st.seeds.fate ^ Math.imul(st.turn + 1, 2654435761)) >>> 0).shuffle(
      choices.map((ch, i) => ({ orig: i, label: typeof ch.label === 'function' ? ch.label(c) : ch.label, tags: ch.tags, hint: ch.hint })),
    ),
    major: !!def.major,
    cw: def.cw,
    ageLabel: `${Math.floor(st.player.age)} 歲`,
  };
  return sc;
}

function pickNext(st: WorldState, rng: Rng): { def: EventDef; c: Ctx } | null {
  // 1. 必然事件（延遲效果、角色主動決策）
  const due = st.delayed.filter((d) => d.kind === 'force' && d.atAge <= st.player.age + 1e-6);
  const lastId = st.log.length ? st.log[st.log.length - 1].eventId : '';
  for (const d of due) {
    if (d.eventId === lastId) {
      d.atAge = st.player.age + 0.5; // 避免同一事件連續出現
      continue;
    }
    const def = EVENT_MAP[d.eventId!];
    const lf = def ? st.lastFired[def.id] : undefined;
    if (def && def.cooldown > 0 && lf !== undefined && st.turn - lf < def.cooldown) {
      d.atAge = st.player.age + 0.75; // 同類事件太密集：延後
      continue;
    }
    st.delayed.splice(st.delayed.indexOf(d), 1);
    if (!def) continue;
    if (def.heavy && st.setup.skipHeavy) {
      st.heavySkipped++;
      continue;
    }
    let c: Ctx;
    if (d.npcId) {
      const n = st.npcs.find((x) => x.id === d.npcId);
      if (!n) continue;
      if (n.status === 'deceased' && def.id !== 'partner_dies') continue;
      if (st.player.age + n.ageOffset < 18) {
        d.atAge = st.player.age + 1; // 等對方成年
        st.delayed.push(d);
        continue;
      }
      let r = st.rels[n.id];
      if (!r) {
        r = newRel(st, rng, n, '');
      }
      c = makeCtx(st, rng, n, r);
    } else c = makeCtx(st, rng);
    if (def.when && !def.when(c)) {
      if (def.id.startsWith('arc_') && st.arc?.npcId === d.npcId) endArc(st);
      continue;
    }
    return { def, c };
  }
  // 2. 加權隨機
  const pool: { def: EventDef; c: Ctx; w: number }[] = [];
  // 開場：人生的第一個時刻，直接把玩家丟進一個有對象、有選擇的瞬間
  const wantOpening = st.turn === 0 && st.log.length === 0;
  for (const pass of wantOpening ? [true, false] : [false]) {
  for (const def of EVENTS) {
    if (def.forcedOnly) continue;
    if (!!def.opening !== pass) continue;
    const mult = situationMult(def, st) * RARITY_W[def.rarity];
    if (mult <= 0) continue;
    for (const c of resolveTargets(st, rng, def)) {
      if (!eligible(st, def, c)) continue;
      const w = eventWeight(def, c) * mult;
      if (w > 0) pool.push({ def, c, w });
    }
  }
  if (pool.length) break;
  }
  const chosen = rng.weighted(pool, (x) => x.w);
  return chosen ? { def: chosen.def, c: chosen.c } : null;
}


export function nextScene(st: WorldState): Scene | null {
  const rng = rngOf(st);
  let picked = pickNext(st, rng);
  let guard = 0;
  while (!picked && guard++ < 5) {
    advanceTime(st, rng, 0.5);
    if (st.ended) {
      saveRng(st, rng);
      return null;
    }
    picked = pickNext(st, rng);
  }
  saveRng(st, rng);
  if (!picked) {
    st.ended = true;
    st.deathCause = st.deathCause ?? 'stuck';
    return null;
  }
  st.pendingRel = picked.def.target !== 'none' && !st.rels[picked.c.npc.id] ? picked.c.rel : null;
  return sceneFrom(st, picked.def, picked.c);
}

function rebuildCtx(st: WorldState, rng: Rng): { def: EventDef; c: Ctx } {
  const sc = st.pending!;
  const def = EVENT_MAP[sc.eventId];
  if (sc.npcId) {
    const n = st.npcs.find((x) => x.id === sc.npcId)!;
    const r = st.rels[n.id] ?? st.pendingRel!;
    return { def, c: makeCtx(st, rng, n, r) };
  }
  return { def, c: makeCtx(st, rng) };
}

export interface ChoiceResult {
  result: string;
  choiceLabel: string;
  /** 這次觸發了鏡子的映照 */
  mirror?: { text: string; key: string };
}

const MEET_HOW: Record<string, string> = {};

export function choose(st: WorldState, index: number): ChoiceResult {
  if (!st.pending) throw new Error('no pending scene');
  const rng = rngOf(st);
  const { def, c } = rebuildCtx(st, rng);
  c.rng = rng;
  const avail = def.choices.filter((ch) => !ch.when || ch.when(c));
  const shown = st.pending.choices[index];
  const ch = shown ? avail[shown.orig] : undefined;
  if (!ch) throw new Error('invalid choice ' + index);
  st.choices.push(index);
  if (def.major) {
    st.crossroads.push({
      choiceIndex: st.choices.length - 1,
      age: Math.floor(st.player.age),
      title: def.title,
      npcName: def.target === 'none' ? undefined : c.npc.name,
      turn: st.turn,
    });
  }
  // 新認識的人在選擇後才正式進入人生
  if (def.target !== 'none' && !st.rels[c.npc.id]) {
    c.rel.metHow = c.rel.metHow || MEET_HOW[def.id] || def.title;
    st.rels[c.npc.id] = c.rel;
  }
  st.pendingRel = null;
  const stageBefore = def.target !== 'none' ? c.rel.stage : undefined;
  let r = null;
  if (def.target !== 'none' && ch.tags.length) r = react(st, rng, c.npc, c.rel, ch.tags);
  else noteTags(st, ch.tags);
  let result = ch.run ? ch.run(c, r) : undefined;
  // 故事線：心動了，就把鏡頭留在這個人身上一陣子
  if (!st.arc && def.target !== 'none' && r && r.outcome !== 'cold' && !def.id.startsWith('arc_')) {
    const sum = c.rel.p.crush + c.rel.n.crush;
    if ((c.rel.stage === 'ambiguous' || c.rel.stage === 'met') && sum >= 85) startArc(c, 0.04);
  }
  if (!result) {
    const outcome = r?.outcome ?? 'mixed';
    const lines = DEFAULT_LINES[outcome];
    result = def.target === 'none' ? '日子繼續往前走。' : rng.pick(lines).split('{n}').join(c.name).split('{t}').join(c.ta);
  }
  const label = typeof ch.label === 'function' ? ch.label(c) : ch.label;
  // 話語的蝴蝶效應：角色用自己的濾鏡解讀你的話
  if (r?.lens && def.target !== 'none' && c.rel.stage !== 'ended' && rng.chance(0.7)) {
    const line = (r.lens === 'like' ? c.npc.lens.likeLine : c.npc.lens.dislikeLine).split('{n}').join(c.name).split('{t}').join(c.ta);
    result += `\n\n〔${line}〕`;
  }
  // 關係在這一刻結束：揭曉一句對方的心事
  if (def.target !== 'none' && c.rel.stage === 'ended' && stageBefore !== 'ended' && c.rel.endedBy !== 'death') {
    const pv = povShort(st, c.npc, c.rel);
    if (pv) result += `\n\n〔${pv}〕`;
  }
  // 命運伏筆：早期看似無關緊要的相遇，可能在很多年後回來
  if (def.category === 'meet' && def.target === 'new') {
    c.npc.memories.push(`first:${label}`);
    if ((st.player.flags.echoPlanted ?? 0) < 2 && rng.chance(0.15)) {
      st.player.flags.echoPlanted = (st.player.flags.echoPlanted ?? 0) + 1;
      later(st, st.player.age + rng.int(6, 24), 'force', c.npc.id, 'fate_echo');
    }
  }
  st.log.push({
    turn: st.turn,
    age: Math.floor(st.player.age),
    eventId: def.id,
    title: def.title,
    text: st.pending.text,
    choice: label,
    result,
    npcId: def.target === 'none' ? undefined : c.npc.id,
    major: def.major,
    category: def.category,
    tags: ch.tags,
    at: st.player.age,
  });
  // 鏡子：同樣的處境、同樣的反應，第三次時輕聲映照
  const echo = mirrorEcho(st);
  if (echo) st.log[st.log.length - 1].result = `${result}\n\n${echo.text}`;
  normalize(st);
  st.lastFired[def.id] = st.turn;
  st.firedCount[def.id] = (st.firedCount[def.id] ?? 0) + 1;
  st.turn++;
  // 時間流逝
  const dt = pacing(st, rng);
  advanceTime(st, rng, dt);
  saveRng(st, rng);
  st.pending = st.ended ? null : nextScene(st);
  if (!st.pending) st.ended = true;
  return { result, choiceLabel: label, mirror: echo ?? undefined };
}

/** 事件可能直接加減數值，統一夾回 0–100 */
function normalize(st: WorldState) {
  const fix = (o: Record<string, number>) => {
    for (const k of Object.keys(o)) o[k] = clamp(Number.isFinite(o[k]) ? o[k] : 50);
  };
  fix(st.player.stats as unknown as Record<string, number>);
  for (const r of Object.values(st.rels)) {
    fix(r.p as unknown as Record<string, number>);
    fix(r.n as unknown as Record<string, number>);
    fix(r.s as unknown as Record<string, number>);
    r.suppressed = Math.max(0, r.suppressed);
    r.npcPeak = clampV(Math.max(r.npcPeak ?? 0, r.n.crush));
  }
}

/** 同一個角色的同一種主動行為，間隔至少 years 年 */
function forcedRecently(rel: Rel, id: string, age: number, years: number): boolean {
  const key = `f:${id}:`;
  const last = rel.notes.filter((n) => n.startsWith(key)).map((n) => Number(n.slice(key.length)));
  return last.some((a) => age - a < years);
}
function forceOnce(st: WorldState, rel: Rel, id: string, npcId: string, years: number, inYears = 0, maxTimes = 3): boolean {
  if (forcedRecently(rel, id, st.player.age, years)) return false;
  if (rel.notes.filter((n) => n.startsWith(`f:${id}:`)).length >= maxTimes) return false;
  // 全域節流：同一種角色主動事件，世界中兩年內最多一次
  const gk = `lastForce_${id}`;
  if (st.player.age - (st.player.flags[gk] ?? -99) < (id === 'npc_confesses' ? 5 : 2)) return false;
  st.player.flags[gk] = st.player.age;
  rel.notes.push(`f:${id}:${st.player.age}`);
  force(st, id, npcId, inYears);
  return true;
}

/** 敘事節奏：熱戀期以週月計，平淡期以年計 */
function pacing(st: WorldState, rng: Rng): number {
  const age = st.player.age;
  if (st.arc) {
    const dues = st.delayed.filter((d) => d.kind === 'force' && d.npcId === st.arc!.npcId).map((d) => d.atAge);
    if (dues.length) return Math.max(0.02, Math.ceil((Math.min(...dues) - age) * 100 + 1e-6) / 100);
  }
  const rels = Object.values(st.rels);
  const hot = rels.some((r) => (BUDDING.includes(r.stage) && r.p.crush + r.n.crush > 100) || (r.stage === 'dating' && age - (r.datingAge ?? age) < 1));
  if (st.delayed.some((d) => d.kind === 'force' && d.atAge <= age + 0.25)) return 0.25;
  if (hot) return rng.pick([0.5, 0.75, 1]);
  if (st.turn <= 3) return rng.pick([0.5, 1]); // 開場節奏要快
  if (age < 40) return rng.pick([1.5, 2, 2.5]);
  if (age < 60) return rng.pick([2, 3, 4]);
  return rng.pick([3, 4, 5]);
}

function advanceTime(st: WorldState, rng: Rng, years: number) {
  if (years < 0.25) {
    tick(st, rng, Math.max(0.01, Math.ceil(years * 100 - 1e-6) / 100));
    return;
  }
  const steps = Math.max(1, Math.round(years / 0.25));
  for (let i = 0; i < steps; i++) {
    tick(st, rng, 0.25);
    if (st.ended) return;
    if (st.delayed.some((d) => d.kind === 'force' && d.atAge <= st.player.age)) return;
  }
}

function tick(st: WorldState, rng: Rng, dt: number) {
  const P = st.player;
  const prevYear = Math.floor(P.age);
  P.age = Math.round((P.age + dt) * 100) / 100;
  const newYear = Math.floor(P.age) !== prevYear;

  // 玩家身心狀態
  const partner = Object.values(st.rels).find((r) => ACTIVE.includes(r.stage));
  const relSat = partner ? partner.p.satisfaction : 50;
  const relDrain = partner ? partner.p.drain : 0;
  const moodTarget = clamp(
    35 + P.stats.social * 0.18 + P.stats.health * 0.12 + P.stats.selfWorth * 0.15 + (partner ? (relSat - 50) * 0.35 - relDrain * 0.15 : 0) + (P.stats.money - 50) * 0.08,
  );
  P.stats.mood = clamp(P.stats.mood + (moodTarget - P.stats.mood) * 0.25);
  if (P.age > 50) P.stats.health = clamp(P.stats.health - (P.age > 70 ? 1.2 : 0.5) * dt * 4 * 0.25 - rng.next() * 0.3);
  if (P.age < 60) {
    P.stats.career = clamp(P.stats.career + rng.normal(0.4, 0.6));
    P.stats.money = clamp(P.stats.money + (P.stats.career - 50) * 0.01 + rng.normal(0.1, 0.5));
  } else {
    P.stats.money = clamp(P.stats.money - 0.15);
  }
  P.stats.energy = clamp(P.stats.energy + (60 - P.stats.energy) * 0.2 - relDrain * 0.03);
  P.stats.selfWorth = clamp(P.stats.selfWorth + (P.traits.selfEsteem - P.stats.selfWorth) * 0.03 + (partner ? (partner.p.selfhood - 55) * 0.01 : 0.05));
  P.stats.social = clamp(P.stats.social + (P.traits.extraversion * 0.4 + 30 - P.stats.social) * 0.02);

  // 關係
  for (const r of Object.values(st.rels)) {
    const n = st.npcs.find((x) => x.id === r.npcId)!;
    tickRel(st, rng, n, r, dt);
    r.npcPeak = Math.max(r.npcPeak ?? 0, r.n.crush);
  }

  // 角色自主行為（每年一次）
  if (newYear) npcAutonomy(st, rng);

  // 延遲效果
  for (const d of [...st.delayed]) {
    if (d.kind === 'force' || d.atAge > P.age) continue;
    st.delayed.splice(st.delayed.indexOf(d), 1);
    applyDelayed(st, rng, d);
  }

  if (P.age >= P.deathAge) {
    st.ended = true;
    st.deathCause = 'natural';
  }
}

function applyDelayed(st: WorldState, rng: Rng, d: WorldState['delayed'][number]) {
  const P = st.player;
  switch (d.kind) {
    case 'recover':
      P.stats.mood = clamp(P.stats.mood + 10);
      P.stats.selfWorth = clamp(P.stats.selfWorth + 5);
      break;
    case 'stat':
      for (const [k, v] of Object.entries(d.payload ?? {})) {
        const key = k as keyof typeof P.stats;
        if (key in P.stats) P.stats[key] = clamp(P.stats[key] + v);
      }
      break;
    case 'relShared': {
      const r = d.npcId ? st.rels[d.npcId] : undefined;
      if (r) for (const [k, v] of Object.entries(d.payload ?? {})) (r.s as unknown as Record<string, number>)[k] = clamp((r.s as unknown as Record<string, number>)[k] + v);
      break;
    }
    case 'relP':
    case 'relN': {
      const r = d.npcId ? st.rels[d.npcId] : undefined;
      if (r) {
        const f = d.kind === 'relP' ? r.p : r.n;
        for (const [k, v] of Object.entries(d.payload ?? {})) (f as unknown as Record<string, number>)[k] = clamp((f as unknown as Record<string, number>)[k] + v);
      }
      break;
    }
    case 'concealRisk': {
      // 隱瞞的事情，有機率在之後被發現
      const r = d.npcId ? st.rels[d.npcId] : undefined;
      if (r && ACTIVE.includes(r.stage) && rng.chance(0.45)) force(st, 'secret_found', d.npcId);
      break;
    }
  }
  void rng;
}

/** 其他角色有自己的人生：交往、分手、搬走、主動靠近或離開玩家 */
function npcAutonomy(st: WorldState, rng: Rng) {
  const P = st.player;
  const pending = new Set(st.delayed.filter((d) => d.kind === 'force').map((d) => d.npcId));
  for (const n of st.npcs) {
    if (n.status === 'deceased') continue;
    const a = P.age + n.ageOffset;
    const rel = st.rels[n.id];
    if (a >= n.deathAge) {
      if (rel && ACTIVE.includes(rel.stage)) {
        if (!pending.has(n.id)) force(st, 'partner_dies', n.id);
        continue;
      }
      n.status = 'deceased';
      if (rel && rel.stage !== 'ended') {
        rel.stage = 'ended';
        rel.endedAge = Math.floor(P.age);
        rel.endReason = '對方離開了人世';
        rel.endedBy = 'death';
      }
      continue;
    }
    if (st.arc?.npcId === n.id) continue; // 故事線進行中：由故事本身決定走向
    if (rel && ACTIVE.includes(rel.stage)) {
      if (pending.has(n.id)) continue;
      const nf = rel.n;
      const years = P.age - (rel.datingAge ?? P.age);
      // 對方主動提出分手（投資模型：滿意度低 + 投入低 + 有替代選項）
      const leaveScore = (40 - nf.commitment) * 0.04 + (rel.s.conflict - 60) * 0.02 + (nf.drain - 60) * 0.02 + (40 - nf.satisfaction) * 0.03;
      if (leaveScore > 0.3 && rng.chance(Math.min(0.75, leaveScore * 0.5))) {
        force(st, rel.stage === 'married' ? 'npc_wants_divorce' : 'npc_breakup', n.id);
        continue;
      }
      // 磨合期評估：交往一段時間後，對方會重新評估這段關係（每段關係兩次）
      const evalScore = nf.crush * 0.25 + nf.satisfaction * 0.3 + rel.s.valueFit * 0.2 + rel.s.lifeCompat * 0.15 + nf.commitment * 0.1 - rel.s.conflict * 0.15 + rng.normal(0, 9);
      if (rel.stage === 'dating' && years > 0.5 && !rel.notes.includes('eval1')) {
        rel.notes.push('eval1');
        if (evalScore < 50) {
          force(st, 'npc_breakup', n.id);
          continue;
        }
      }
      if (years > 3 && !rel.notes.includes('eval2') && rel.stage !== 'married') {
        rel.notes.push('eval2');
        if (evalScore < 46) {
          force(st, 'npc_breakup', n.id);
          continue;
        }
      }
      // 對方主動推進承諾
      if (rel.stage === 'dating' && years > 0.6 && nf.commitment > 45 && rng.chance(0.35) && forceOnce(st, rel, 'define_relationship', n.id, 2)) {
        continue;
      }
      if ((rel.stage === 'committed' || rel.stage === 'cohabiting') && years > 2 && nf.commitment > 60 && n.values.marriageView !== 'against' && rng.chance(n.values.marriageView === 'want' ? 0.5 : 0.2) && forceOnce(st, rel, 'npc_proposes', n.id, 4)) {
        continue;
      }
      continue;
    }
    if (rel && BUDDING.includes(rel.stage)) {
      // 曖昧中的對方，可能主動告白、也可能被別人追走
      if (n.status === 'single' && rel.n.crush > 52 && rng.chance(0.3 + n.traits.extraversion * 0.004) && !pending.has(n.id)) {
        const taken = Object.values(st.rels).some((r) => ACTIVE.includes(r.stage));
        if (!taken && forceOnce(st, rel, 'npc_confesses', n.id, 3, 0.25)) continue;
        if (taken && rng.chance(0.4) && forceOnce(st, rel, 'npc_confesses_while_taken', n.id, 6, 0.25)) continue;
      }
      if (n.status === 'single' && rng.chance(0.14)) {
        n.status = 'taken';
        if (rel.p.crush > 45 && st.player.age - (st.player.flags.lastTakenNews ?? -99) > 5) {
          st.player.flags.lastTakenNews = st.player.age;
          force(st, 'interest_taken', n.id, 0.25);
        }
        continue;
      }
    }
    // 一般生活變化
    if (n.status === 'single' && rng.chance(0.12)) n.status = 'taken';
    else if (n.status === 'taken' && rng.chance(0.1)) n.status = 'single';
    else if (n.status === 'married' && (!rel || rel.stage === 'ended') && rng.chance(0.025)) n.status = 'single';
    if (n.status !== 'gone' && n.values.futurePlan === 'abroad' && a < 45 && rng.chance(0.04)) {
      if (rel && BUDDING.includes(rel.stage) && rel.p.crush > 40) force(st, 'interest_moves_abroad', n.id);
      else n.status = 'gone';
    } else if (n.status === 'gone' && rng.chance(0.08)) n.status = 'single';
  }
}

// ── 回溯與平行宇宙 ──────────────────────────────

export interface LifeRecipe {
  setup: PlayerSetup;
  seeds: Seeds;
  choices: number[];
  keepNpc?: Npc;
}

export function recipeOf(st: WorldState, keepNpc?: Npc): LifeRecipe {
  return { setup: st.setup, seeds: st.seeds, choices: [...st.choices], keepNpc };
}

/** 依選擇紀錄重播一段人生（決定性） */
export function replay(recipe: LifeRecipe, upTo = recipe.choices.length): WorldState {
  const st = newGame({ setup: recipe.setup, seeds: recipe.seeds, keepNpc: recipe.keepNpc });
  for (let i = 0; i < upTo && st.pending; i++) {
    const idx = recipe.choices[i];
    const max = st.pending.choices.length - 1;
    choose(st, Math.min(idx, max));
  }
  return st;
}

/** 回到某個岔路口：重播到該選擇之前 */
export function rewindTo(st: WorldState, choiceIndex: number, keepNpc?: Npc): WorldState {
  return replay(recipeOf(st, keepNpc), choiceIndex);
}

export function npcOf(st: WorldState, id?: string): Npc | undefined {
  return id ? st.npcs.find((n) => n.id === id) : undefined;
}

export { endRel, later };
