// 沒有選擇的那條路：回到真實的岔路口，選另一個選項，讓命運（隨機）替你走完剩下的人生。
// 這只是無數平行宇宙中的一個，不代表那條路比較好或比較壞。
import { choose, replay, recipeOf } from './game';
import { summarize } from './endings';
import { Rng } from './rng';
import type { Npc, WorldState } from './types';

export interface RoadNotTaken {
  age: number;
  title: string;
  npcName?: string;
  chose: string;
  alt: string;
  altTitle: string;
  altFinal: string;
  altPartner?: string;
}

export function roadsNotTaken(st: WorldState, keepNpc?: Npc, max = 3): RoadNotTaken[] {
  const recipe = recipeOf(st, keepNpc);
  const picks = [...st.crossroads].sort((a, b) => (b.npcName ? 1 : 0) - (a.npcName ? 1 : 0)).slice(0, 6);
  // 分散在人生不同階段
  const chosen: typeof picks = [];
  for (const cr of picks.sort((a, b) => a.age - b.age)) {
    if (chosen.length >= max) break;
    if (chosen.some((x) => Math.abs(x.age - cr.age) < 4)) continue;
    chosen.push(cr);
  }
  const out: RoadNotTaken[] = [];
  for (const cr of chosen) {
    try {
      const alt = replay(recipe, cr.choiceIndex);
      if (!alt.pending) continue;
      const origIdx = st.choices[cr.choiceIndex];
      const opts = alt.pending.choices;
      if (opts.length < 2) continue;
      const chose = opts[origIdx]?.label ?? '';
      const altIdx = (origIdx + 1) % opts.length;
      const altLabel = opts[altIdx].label;
      choose(alt, altIdx);
      const rng = new Rng((st.seeds.fate ^ (cr.choiceIndex * 2654435761)) >>> 0);
      let guard = 0;
      while (alt.pending && guard++ < 300) choose(alt, rng.int(0, alt.pending.choices.length - 1));
      const sum = summarize(alt);
      const partnerRel = Object.values(alt.rels).sort((a, b) => (b.p.investment + b.peakCrush) - (a.p.investment + a.peakCrush))[0];
      const partnerNpc = partnerRel?.datingAge !== undefined ? alt.npcs.find((n) => n.id === partnerRel.npcId) : undefined;
      out.push({ age: cr.age, title: cr.title, npcName: cr.npcName, chose, alt: altLabel, altTitle: sum.title, altFinal: sum.finalState, altPartner: partnerNpc?.name });
    } catch {
      /* 平行宇宙生成失敗時略過 */
    }
  }
  return out;
}

/** 你不知道的事：曾經喜歡你、但你們從未在一起的人 */
export function secretAdmirers(st: WorldState): { name: string; metHow: string; age: number }[] {
  return Object.values(st.rels)
    .filter((r) => r.datingAge === undefined && (r.npcPeak ?? 0) > 62)
    .sort((a, b) => (b.npcPeak ?? 0) - (a.npcPeak ?? 0))
    .slice(0, 2)
    .map((r) => {
      const n = st.npcs.find((x) => x.id === r.npcId)!;
      return { name: n.name, metHow: r.metHow, age: r.metAge };
    });
}
