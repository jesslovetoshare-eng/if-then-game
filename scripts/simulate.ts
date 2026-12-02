// 自動模擬測試：執行 N 局隨機人生並檢查合理性與平衡。
// 用法：npm run sim -- [局數=1000]
import { writeFileSync, mkdirSync } from 'node:fs';
import { newGame, choose, replay, recipeOf, rewindTo } from '../src/engine/game';
import { summarize, ARCHETYPES } from '../src/engine/endings';
import { EVENTS, EVENT_MAP } from '../src/data/events/index';
import { ACTIVE } from '../src/engine/relationship';
import { Rng } from '../src/engine/rng';
import type { Tag, WorldState, PlayerSetup } from '../src/engine/types';

const N = Number(process.argv[2] ?? 1000);

type Strategy = { name: string; pick: (st: WorldState, rng: Rng) => number };
const prefer = (tags: Tag[]) => (st: WorldState, rng: Rng) => {
  const ch = st.pending!.choices;
  const idx = ch.findIndex((c) => c.tags.some((t) => tags.includes(t)));
  return idx >= 0 && rng.chance(0.85) ? idx : rng.int(0, ch.length - 1);
};
const STRATS: Strategy[] = [
  { name: 'random', pick: (st, rng) => rng.int(0, st.pending!.choices.length - 1) },
  { name: 'first', pick: () => 0 },
  { name: 'expressive', pick: prefer(['express', 'disclose', 'invite', 'commit']) },
  { name: 'accommodating', pick: prefer(['accommodate', 'stay', 'us']) },
  { name: 'avoidant', pick: prefer(['distance', 'stonewall', 'delay', 'conceal']) },
  { name: 'assertive', pick: prefer(['assert', 'boundary', 'honest', 'repair']) },
  { name: 'self-first', pick: prefer(['self', 'explore', 'end']) },
];

const issues: Record<string, string[]> = {};
const addIssue = (k: string, msg: string) => {
  (issues[k] ??= []).length < 8 && issues[k].push(msg);
  counts[k] = (counts[k] ?? 0) + 1;
};
const counts: Record<string, number> = {};

function checkRanges(st: WorldState, where: string) {
  const chk = (v: number, label: string) => {
    if (!(v >= 0 && v <= 100) || Number.isNaN(v)) addIssue('range', `${where} ${label}=${v}`);
  };
  for (const [k, v] of Object.entries(st.player.stats)) chk(v, 'stat.' + k);
  for (const r of Object.values(st.rels)) {
    for (const [k, v] of Object.entries(r.p)) chk(v, 'p.' + k);
    for (const [k, v] of Object.entries(r.n)) chk(v, 'n.' + k);
    for (const [k, v] of Object.entries(r.s)) chk(v, 's.' + k);
  }
}

interface LifeRec {
  strat: string;
  gender: string;
  archetype: string;
  turns: number;
  finalAge: number;
  rels: number;
  marriages: number;
  divorces: number;
  kids: number;
  mood: number;
  selfWorth: number;
  social: number;
  distinctEvents: number;
  partners: string[];
  npcInitiatedBreakups: number;
  playerInitiatedBreakups: number;
  breakupsByNpcGender: Record<string, number>;
  datingByNpcGender: Record<string, number>;
  choiceTagCounts: Record<string, number>;
  categoryCounts: Record<string, number>;
}

const recs: LifeRec[] = [];
const eventFires: Record<string, number> = {};
const choiceOutcome: Record<string, { n: number; mood: number; sat: number }> = {};
let determinismFail = 0;
let determinismChecked = 0;
let rewindFail = 0;
let rewindChecked = 0;
let crashes = 0;
let lastNpc: import('../src/engine/types').Npc | undefined;

const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const strat = STRATS[i % STRATS.length];
  const rng = new Rng(1000 + i);
  const setup: PlayerSetup =
    i % 3 === 0
      ? { mode: 'self', gender: rng.pick(['female', 'male', 'nonbinary'] as const), pref: rng.pick(['men', 'women', 'any'] as const), startAge: rng.int(18, 45), relStatus: rng.pick(['single', 'single', 'dating', 'divorced'] as const) }
      : { mode: 'random' };
  let st: WorldState;
  try {
    const keep = i % 20 === 5 && lastNpc ? lastNpc : undefined;
    st = newGame({ setup, seeds: { player: 11 + i * 3, cast: 22 + i * 5, fate: 33 + i * 7 }, keepNpc: keep });
    let guard = 0;
    let prevAge = st.player.age;
    let lastEvent = '';
    const fireCount: Record<string, number> = {};
    const choiceTags: Record<string, number> = {};
    const cats: Record<string, number> = {};
    const chosenKeys: string[] = [];
    while (st.pending && guard < 400) {
      const sc = st.pending;
      if (sc.choices.length === 0) addIssue('noChoices', sc.eventId);
      // 時間線檢查
      if (st.player.age < prevAge) addIssue('timeline', `age went back ${prevAge}->${st.player.age}`);
      prevAge = st.player.age;
      if (sc.eventId === lastEvent) addIssue('repeatBackToBack', sc.eventId);
      lastEvent = sc.eventId;
      fireCount[sc.eventId] = (fireCount[sc.eventId] ?? 0) + 1;
      eventFires[sc.eventId] = (eventFires[sc.eventId] ?? 0) + 1;
      cats[sc.category] = (cats[sc.category] ?? 0) + 1;
      if (sc.npcId) {
        const npc = st.npcs.find((n) => n.id === sc.npcId)!;
        if (npc.status === 'deceased' && sc.eventId !== 'partner_dies') addIssue('deadNpcEvent', `${sc.eventId} with deceased`);
        if (st.player.age + npc.ageOffset < 18) addIssue('minorNpc', `${sc.eventId} npc age ${st.player.age + npc.ageOffset}`);
        // 角色一致性
        if (sc.eventId === 'npc_proposes' && npc.values.marriageView === 'against') addIssue('consistency', 'npc against marriage proposed');
        if (sc.eventId === 'conflict_control' && !npc.hidden.controlling) addIssue('consistency', 'control event for non-controlling npc');
      }
      const k = strat.pick(st, rng);
      const tags = sc.choices[k].tags;
      for (const t of tags) choiceTags[t] = (choiceTags[t] ?? 0) + 1;
      chosenKeys.push(`${sc.eventId}#${sc.choices[k].orig}`);
      choose(st, k);
      checkRanges(st, sc.eventId);
      const act = Object.values(st.rels).filter((r) => ACTIVE.includes(r.stage));
      if (act.length > 1) addIssue('multiPartner', `${act.length} active rels after ${sc.eventId}`);
      guard++;
    }
    if (guard >= 400) addIssue('stuck', `life ${i} exceeded 400 scenes`);
    if (st.deathCause === 'stuck') addIssue('stuck', `life ${i} no eligible event at ${st.player.age}`);
    for (const [id, c] of Object.entries(fireCount)) {
      const d = EVENT_MAP[id];
      if (c > 6 && d.category !== 'meet') addIssue('overRepeat', `${id} x${c} in one life`);
    }
    const sum = summarize(st);
    lastNpc = st.npcs.find((n) => st.rels[n.id]?.datingAge !== undefined) ?? lastNpc;
    for (const key of chosenKeys) {
      const o = (choiceOutcome[key] ??= { n: 0, mood: 0, sat: 0 });
      o.n++;
      o.mood += st.player.stats.mood;
    }
    const rels = Object.values(st.rels);
    const npcG = (id: string) => st.npcs.find((n) => n.id === id)!.gender;
    const bG: Record<string, number> = {};
    const dG: Record<string, number> = {};
    for (const r of rels) {
      if (r.datingAge !== undefined) dG[npcG(r.npcId)] = (dG[npcG(r.npcId)] ?? 0) + 1;
      if (r.endedBy === 'npc') bG[npcG(r.npcId)] = (bG[npcG(r.npcId)] ?? 0) + 1;
    }
    recs.push({
      strat: strat.name,
      gender: st.player.gender,
      archetype: sum.archetypeId,
      turns: guard,
      finalAge: Math.floor(st.player.age),
      rels: sum.relationships,
      marriages: sum.marriages,
      divorces: st.player.flags.divorces ?? 0,
      kids: st.player.kids,
      mood: st.player.stats.mood,
      selfWorth: st.player.stats.selfWorth,
      social: st.player.stats.social,
      distinctEvents: Object.keys(fireCount).length,
      partners: rels.filter((r) => r.datingAge !== undefined).map((r) => r.npcId),
      npcInitiatedBreakups: rels.filter((r) => r.endedBy === 'npc').length,
      playerInitiatedBreakups: rels.filter((r) => r.endedBy === 'player').length,
      breakupsByNpcGender: bG,
      datingByNpcGender: dG,
      choiceTagCounts: choiceTags,
      categoryCounts: cats,
    });
    // 重播與回溯檢查（每 10 局抽 1 局）
    if (i % 10 === 0) {
      determinismChecked++;
      const re = replay(recipeOf(st));
      const a = JSON.stringify({ log: st.log, p: st.player, rels: st.rels });
      const b = JSON.stringify({ log: re.log, p: re.player, rels: re.rels });
      if (a !== b) {
        determinismFail++;
        addIssue('determinism', `life ${i} replay mismatch`);
      }
      if (st.crossroads.length) {
        rewindChecked++;
        const cr = st.crossroads[Math.floor(st.crossroads.length / 2)];
        const rw = rewindTo(st, cr.choiceIndex);
        if (!rw.pending || rw.pending.title !== cr.title) {
          rewindFail++;
          addIssue('rewind', `life ${i} rewind landed on ${rw.pending?.title} expected ${cr.title}`);
        }
      }
    }
  } catch (e) {
    crashes++;
    addIssue('crash', `life ${i}: ${(e as Error).stack?.split('\n').slice(0, 3).join(' | ')}`);
  }
}
const secs = (Date.now() - t0) / 1000;

// ── 匯總 ──
const by = <K extends string>(arr: LifeRec[], key: (r: LifeRec) => K) => {
  const m: Record<string, LifeRec[]> = {};
  for (const r of arr) (m[key(r)] ??= []).push(r);
  return m;
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const pct = (x: number) => (x * 100).toFixed(1) + '%';

const archDist: Record<string, number> = {};
for (const r of recs) archDist[r.archetype] = (archDist[r.archetype] ?? 0) + 1;
const archSorted = Object.entries(archDist).sort((a, b) => b[1] - a[1]);
const entropy = -archSorted.reduce((s, [, c]) => s + (c / recs.length) * Math.log2(c / recs.length), 0);

const stratRows = Object.entries(by(recs, (r) => r.strat)).map(([k, rs]) => {
  const ad: Record<string, number> = {};
  for (const r of rs) ad[r.archetype] = (ad[r.archetype] ?? 0) + 1;
  const top = Object.entries(ad).sort((a, b) => b[1] - a[1])[0];
  return {
    strategy: k,
    lives: rs.length,
    meanMood: +mean(rs.map((r) => r.mood)).toFixed(1),
    meanSelfWorth: +mean(rs.map((r) => r.selfWorth)).toFixed(1),
    meanSocial: +mean(rs.map((r) => r.social)).toFixed(1),
    meanRelationships: +mean(rs.map((r) => r.rels)).toFixed(2),
    marriedShare: +(rs.filter((r) => r.marriages > 0).length / rs.length).toFixed(3),
    divorcedShare: +(rs.filter((r) => r.divorces > 0).length / rs.length).toFixed(3),
    distinctEndings: Object.keys(ad).length,
    topEnding: `${top[0]} (${pct(top[1] / rs.length)})`,
  };
});

const genderRows = Object.entries(by(recs, (r) => r.gender)).map(([k, rs]) => ({
  playerGender: k,
  lives: rs.length,
  meanMood: +mean(rs.map((r) => r.mood)).toFixed(1),
  meanRelationships: +mean(rs.map((r) => r.rels)).toFixed(2),
  marriedShare: +(rs.filter((r) => r.marriages > 0).length / rs.length).toFixed(3),
  npcInitiatedBreakupsPerLife: +mean(rs.map((r) => r.npcInitiatedBreakups)).toFixed(2),
  playerInitiatedBreakupsPerLife: +mean(rs.map((r) => r.playerInitiatedBreakups)).toFixed(2),
}));

const npcGenderDating: Record<string, number> = {};
const npcGenderBreak: Record<string, number> = {};
for (const r of recs) {
  for (const [g, c] of Object.entries(r.datingByNpcGender)) npcGenderDating[g] = (npcGenderDating[g] ?? 0) + c;
  for (const [g, c] of Object.entries(r.breakupsByNpcGender)) npcGenderBreak[g] = (npcGenderBreak[g] ?? 0) + c;
}
const npcGenderRows = Object.keys(npcGenderDating).map((g) => ({
  npcGender: g,
  relationships: npcGenderDating[g],
  npcInitiatedBreakups: npcGenderBreak[g] ?? 0,
  breakupRate: +((npcGenderBreak[g] ?? 0) / npcGenderDating[g]).toFixed(3),
}));

// 單一選項是否永遠最有利：比較同一事件不同選項的最終心境平均
const dominance: { event: string; best: number; spread: number; n: number }[] = [];
for (const ev of EVENTS) {
  const opts = ev.choices.map((_, k) => choiceOutcome[`${ev.id}#${k}`]).filter((o) => o && o.n >= 15);
  if (opts.length < 2) continue;
  const ms = opts.map((o) => o!.mood / o!.n);
  dominance.push({ event: ev.id, best: ms.indexOf(Math.max(...ms)), spread: +(Math.max(...ms) - Math.min(...ms)).toFixed(1), n: opts.reduce((s, o) => s + o!.n, 0) });
}
dominance.sort((a, b) => b.spread - a.spread);

const neverFired = EVENTS.filter((e) => !eventFires[e.id]).map((e) => e.id);
const uniquePartnersPerLife = mean(recs.map((r) => new Set(r.partners).size));

const report = {
  generatedAt: new Date().toISOString(),
  lives: recs.length,
  attempted: N,
  crashes,
  seconds: secs,
  meanScenesPerLife: +mean(recs.map((r) => r.turns)).toFixed(1),
  meanFinalAge: +mean(recs.map((r) => r.finalAge)).toFixed(1),
  meanDistinctEventsPerLife: +mean(recs.map((r) => r.distinctEvents)).toFixed(1),
  meanRelationshipsPerLife: +mean(recs.map((r) => r.rels)).toFixed(2),
  uniquePartnersPerLife: +uniquePartnersPerLife.toFixed(2),
  livesWithNoRelationship: +(recs.filter((r) => r.rels === 0).length / recs.length).toFixed(3),
  endingDistribution: Object.fromEntries(archSorted.map(([k, c]) => [k, +(c / recs.length).toFixed(4)])),
  endingEntropyBits: +entropy.toFixed(2),
  archetypesNeverReached: ARCHETYPES.map((a) => a.id).filter((id) => !archDist[id]),
  strategies: stratRows,
  playerGender: genderRows,
  npcGender: npcGenderRows,
  topChoiceSpreads: dominance.slice(0, 12),
  eventsNeverFired: neverFired,
  eventFireCounts: eventFires,
  determinism: { checked: determinismChecked, failed: determinismFail },
  rewind: { checked: rewindChecked, failed: rewindFail },
  issueCounts: counts,
  issueSamples: issues,
};

mkdirSync('test-artifacts', { recursive: true });
writeFileSync('test-artifacts/sim_report.json', JSON.stringify(report, null, 2));
writeFileSync(
  'src/data/ending_frequency.json',
  JSON.stringify({ lives: recs.length, generatedAt: report.generatedAt, note: '依自動模擬（混合 7 種選擇策略）計算的遊戲內結局出現比例，不是真實玩家統計。', distribution: report.endingDistribution }, null, 2),
);
const { eventFireCounts: _e, issueSamples: _s, ...brief } = report;
console.log(JSON.stringify(brief, null, 2));
console.log('issue samples:', JSON.stringify(issues, null, 1).slice(0, 3000));
