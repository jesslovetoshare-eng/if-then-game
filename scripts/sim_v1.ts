// 垂直切片的自動模擬：檢查卡死、數值範圍、時間線、結局分佈與必勝選項。
import { newLife, choose, replay, recipeOf, ageOf, type State } from '../src/v1/engine';
import { endingOf } from '../src/v1/endings';
import { EVENTS } from '../src/v1/events';
import { writeFileSync, mkdirSync } from 'node:fs';

const N = Number(process.argv[2] ?? 1000);
const strategies: Record<string, (s: State) => number> = {
  random: (s) => Math.floor(Math.random() * s.pending!.choices.length),
  first: () => 0,
  sayer: (s) => pickBy(s, /說|問|告訴|「我喜歡|一起|陪你/),
  swallower: (s) => pickBy(s, /什麼都不|假裝|自己洗|算了|等|笑著|也不傳/),
};
function pickBy(s: State, re: RegExp) {
  const i = s.pending!.choices.findIndex((c) => re.test(c.label));
  return i >= 0 ? i : Math.floor(Math.random() * s.pending!.choices.length);
}
const endings: Record<string, number> = {};
const byStrat: Record<string, Record<string, number>> = {};
const fired: Record<string, number> = {};
let scenes = 0, crashes = 0, outOfRange = 0, timeBack = 0, stuck = 0, maxScenes = 0, minScenes = 999;
const bad: string[] = [];
for (let k = 0; k < N; k++) {
  const strat = Object.keys(strategies)[k % 4];
  try {
    const s = newLife({ mode: 'random' });
    let lastM = -1, steps = 0;
    while (s.pending && steps < 80) {
      const t = s.pending.text + s.pending.choices.map((c) => c.label).join('');
      if (/\{n\}|\{ta\}|\{me\}|undefined|NaN/.test(t)) bad.push(s.pending.eventId + ': ' + t.slice(0, 80));
      choose(s, strategies[strat](s));
      steps++;
      if (s.month < lastM) timeBack++;
      lastM = s.month;
      for (const p of s.people) for (const v of Object.values(p.heart)) if (v < 0 || v > 100 || Number.isNaN(v)) outOfRange++;
    }
    if (s.pending) stuck++;
    for (const l of s.log) fired[l.eventId] = (fired[l.eventId] ?? 0) + 1;
    scenes += s.log.length;
    maxScenes = Math.max(maxScenes, s.log.length);
    minScenes = Math.min(minScenes, s.log.length);
    const e = endingOf(s).id;
    endings[e] = (endings[e] ?? 0) + 1;
    (byStrat[strat] ??= {})[e] = (byStrat[strat][e] ?? 0) + 1;
    if (k % 10 === 0) {
      const r = replay(recipeOf(s));
      if (JSON.stringify(r.log.map((l) => l.result)) !== JSON.stringify(s.log.map((l) => l.result))) bad.push('determinism ' + k);
      if (s.log.length > 4) {
        const half = replay(recipeOf(s), 3);
        if (half.log.length !== 3) bad.push('rewind ' + k);
      }
    }
    if (k === 0) console.log('sample age end', Math.floor(ageOf(s)));
  } catch (e) {
    crashes++;
    bad.push('crash: ' + (e as Error).stack?.split('\n').slice(0, 3).join(' | '));
  }
}
const never = EVENTS.map((e) => e.id).filter((id) => !fired[id]);
const report = { lives: N, crashes, stuck, outOfRange, timeBack, meanScenes: +(scenes / N).toFixed(1), minScenes, maxScenes, endings, byStrat, never, fired, issues: bad.slice(0, 15), issueCount: bad.length };
mkdirSync('test-artifacts', { recursive: true });
writeFileSync('test-artifacts/sim_v1.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ...report, fired: undefined }, null, 1));
