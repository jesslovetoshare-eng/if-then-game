import type { Ctx } from '../../engine/eventTypes';
import type { ReactResult } from '../../engine/relationship';
import { ACTIVE, BUDDING } from '../../engine/relationship';
import { EDU_LABEL } from '../../engine/character';

export const O = (r: ReactResult | null, warm: string, mixed: string, cold: string) =>
  !r ? mixed : r.outcome === 'warm' ? warm : r.outcome === 'cold' ? cold : mixed;

export const who = (c: Ctx) => {
  const n = c.npc;
  const hist = n.bg.maritalHistory === 'divorced' ? '，離過一次婚' : n.bg.maritalHistory === 'widowed' ? '，曾經失去過伴侶' : '';
  const kids = n.bg.hasKids ? '，有孩子' : '';
  return `${c.npcAge} 歲的${n.name}，${n.bg.occupation}${hist}${kids}。${n.introducedAs}。`;
};

export const takenHint = (c: Ctx) =>
  c.npc.status === 'taken' ? `聊天中${c.ta}提到週末要和另一半去看展。` : c.npc.status === 'married' ? `${c.ta}手上戴著婚戒。` : '';

export const hasPartner = (c: Ctx) => !!c.partner;
export const single = (c: Ctx) => !c.partner;
export const stageIs = (c: Ctx, ...s: string[]) => s.includes(c.rel.stage);
export const budding = (c: Ctx) => BUDDING.includes(c.rel.stage);
export const active = (c: Ctx) => ACTIVE.includes(c.rel.stage);
export const yearsTogether = (c: Ctx) => c.p.age - (c.rel.datingAge ?? c.p.age);
export const eduLabel = (c: Ctx) => EDU_LABEL[c.npc.bg.education];
export const pName = (c: Ctx) => (c.partner ? c.partner.npc.name : '');
export const P = (c: Ctx) => (c.npc.gender === 'female' ? '她' : '他');
