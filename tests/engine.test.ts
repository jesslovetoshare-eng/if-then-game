import { describe, expect, it } from 'vitest';
import { choose, newGame, recipeOf, replay, rewindTo } from '../src/engine/game';
import { summarize, parseSeedCode, seedCode } from '../src/engine/endings';
import { Rng } from '../src/engine/rng';
import { EVENTS } from '../src/data/events/index';
import research from '../research_sources.json';

function playOut(seed: number) {
  const st = newGame({ setup: { mode: 'random' }, seeds: { player: seed, cast: seed + 1, fate: seed + 2 } });
  const rng = new Rng(seed);
  while (st.pending) choose(st, rng.int(0, st.pending.choices.length - 1));
  return st;
}

describe('engine', () => {
  it('同一組種子與選擇紀錄會重現完全相同的人生', () => {
    const a = playOut(42);
    const b = replay(recipeOf(a));
    expect(JSON.stringify(b.log)).toBe(JSON.stringify(a.log));
    expect(summarize(b).title).toBe(summarize(a).title);
  });
  it('回到岔路後，落在同一個事件', () => {
    const a = playOut(7);
    const cr = a.crossroads[0];
    if (!cr) return;
    const r = rewindTo(a, cr.choiceIndex);
    expect(r.pending?.title).toBe(cr.title);
  });
  it('所有數值保持在 0–100', () => {
    for (let s = 1; s < 25; s++) {
      const st = playOut(s * 13);
      for (const v of Object.values(st.player.stats)) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(100);
      for (const r of Object.values(st.rels)) for (const f of [r.p, r.n, r.s]) for (const v of Object.values(f)) expect(v >= 0 && v <= 100).toBe(true);
    }
  });
  it('人生會走到結局，且年齡合理', () => {
    const st = playOut(99);
    expect(st.ended).toBe(true);
    expect(st.player.age).toBeGreaterThanOrEqual(st.player.startAge + 25);
  });
  it('世界代碼可以往返解析', () => {
    const st = newGame({ setup: { mode: 'random' } });
    expect(parseSeedCode(seedCode(st))).toEqual(st.seeds);
  });
  it('事件資料庫至少 60 個，且引用的研究都存在於 research_sources.json', () => {
    expect(EVENTS.length).toBeGreaterThanOrEqual(60);
    const ids = new Set((research as { sources: { id: string }[] }).sources.map((s) => s.id));
    for (const e of EVENTS) for (const r of e.research ?? []) expect(ids.has(r), `${e.id} → ${r}`).toBe(true);
  });
});
