// 事件可呼叫的狀態變更工具（關係推進、結束、延遲效果等）
import { clamp } from './rng';
import { ACTIVE, BUDDING, applyFeel, npcWantsPlayer } from './relationship';
import type { Ctx } from './eventTypes';
import type { PlayerStats, Rel, Stage, WorldState } from './types';

export function stat(c: Ctx | WorldState, d: Partial<PlayerStats>) {
  const st = 'st' in c ? c.st : c;
  const s = st.player.stats;
  for (const k of Object.keys(d) as (keyof PlayerStats)[]) s[k] = clamp(s[k] + (d[k] ?? 0));
}

export function currentPartner(st: WorldState): Rel | undefined {
  return Object.values(st.rels).find((r) => ACTIVE.includes(r.stage));
}

export function setStage(c: Ctx, stage: Stage) {
  const r = c.rel;
  // 一次只有一段正式關係：若已有其他伴侶，最多停在曖昧
  if (ACTIVE.includes(stage) && Object.values(c.st.rels).some((o) => o !== r && ACTIVE.includes(o.stage))) {
    r.stage = 'ambiguous';
    return;
  }
  const age = Math.floor(c.p.age);
  if (stage === 'dating' && !r.datingAge) r.datingAge = age;
  if (stage === 'committed' && !r.committedAge) r.committedAge = age;
  if (stage === 'married') {
    r.marriedAge = age;
    c.p.flags.marriages = (c.p.flags.marriages ?? 0) + 1;
    c.npc.status = 'married';
  }
  if (ACTIVE.includes(stage)) {
    c.npc.status = stage === 'married' ? 'married' : 'taken';
    if (!c.p.flags.relCount || !r.notes.includes('counted')) {
      if (!r.notes.includes('counted')) {
        r.notes.push('counted');
        c.p.flags.relCount = (c.p.flags.relCount ?? 0) + 1;
      }
    }
    // 開始交往時，其他曖昧對象自然冷卻
    for (const o of Object.values(c.st.rels)) {
      if (o !== r && BUDDING.includes(o.stage)) {
        o.p.crush = clamp(o.p.crush - 15);
      }
    }
  }
  r.stage = stage;
}

export function endRel(c: Ctx, by: Rel['endedBy'], reason: string) {
  const r = c.rel;
  const wasActive = ACTIVE.includes(r.stage);
  const wasMarried = r.stage === 'married';
  r.stage = 'ended';
  r.endedAge = Math.floor(c.p.age);
  r.endReason = reason;
  r.endedBy = by;
  if (c.npc.status !== 'deceased' && c.npc.status !== 'gone') c.npc.status = 'single';
  if (wasMarried && by !== 'death') c.p.flags.divorces = (c.p.flags.divorces ?? 0) + 1;
  if (wasActive) {
    c.p.flags.breakups = (c.p.flags.breakups ?? 0) + (by === 'death' ? 0 : 1);
    // 分手的短期衝擊，與投入程度相關
    const hurt = r.p.investment * 0.25 + r.p.dependence * 0.2;
    c.p.stats.mood = clamp(c.p.stats.mood - hurt);
    c.p.stats.selfWorth = clamp(c.p.stats.selfWorth - (by === 'npc' ? 8 : 2));
    c.p.flags.lastBreakupAge = c.p.age;
    // 延遲效果：一段時間後的恢復
    later(c.st, c.p.age + 1, 'recover', r.npcId);
  }
  r.p.dependence = 0;
  r.n.dependence = 0;
}

export function later(st: WorldState, atAge: number, kind: string, npcId?: string, eventId?: string, payload?: Record<string, number>) {
  st.delayed.push({ atAge, kind, npcId, eventId, payload });
}

/** 排定一個必然發生的後續事件 */
export function force(st: WorldState, eventId: string, npcId: string | undefined, inYears = 0) {
  later(st, st.player.age + inYears, 'force', npcId, eventId);
}

export function note(c: Ctx, memory: string) {
  c.npc.memories.push(memory);
  if (c.npc.memories.length > 12) c.npc.memories.shift();
}

export function feel(c: Ctx, who: 'p' | 'n', d: Parameters<typeof applyFeel>[1]) {
  applyFeel(c.rel[who], d);
}

export function flag(c: Ctx, k: string, v = 1) {
  c.p.flags[k] = (c.p.flags[k] ?? 0) + v;
}

export const isActive = (r: Rel) => ACTIVE.includes(r.stage);

/** 對方是否想跟玩家在一起（角色自主決策，含隨機） */
export function wantsPlayer(c: Ctx): number {
  return npcWantsPlayer(c.npc, c.rel, c.rng, c.p.age);
}

/** 故事線：開始和一個人的連續故事 */
export const ARC_STEPS = ['arc_again', 'arc_night', 'arc_world', 'arc_wound', 'arc_almost', 'arc_misread', 'arc_friends', 'arc_promise', 'arc_test', 'arc_fork'];

export function canStartArc(c: Ctx): boolean {
  const st = c.st;
  if (st.arc || (st.arcsDone ?? 0) >= 3) return false;
  if (c.p.age >= 72 || c.npcAge < 18) return false;
  if (c.rel.notes.includes('arc') || c.rel.stage === 'ended') return false;
  if (c.npc.status !== 'single') return false;
  if (Object.values(st.rels).some((o) => o !== c.rel && ACTIVE.includes(o.stage))) return false;
  return true;
}

export function startArc(c: Ctx, inYears = 0.03) {
  if (!canStartArc(c)) return false;
  c.st.arc = { npcId: c.npc.id, step: 0, cold: 0 };
  c.rel.notes.push('arc');
  if (c.rel.stage === 'met') c.rel.stage = 'ambiguous';
  force(c.st, ARC_STEPS[0], c.npc.id, inYears);
  return true;
}

/** 故事線往下一幕；冷掉太多次就走向「慢慢變少的訊息」 */
export function nextArc(c: Ctx, cold: boolean, gap?: number) {
  const a = c.st.arc;
  if (!a || a.npcId !== c.npc.id) return;
  if (cold) a.cold++;
  if (c.rel.stage === 'ended') return endArc(c.st);
  a.step++;
  if (a.cold >= (a.step > 4 ? 3 : 2) || c.rel.n.crush < 18) {
    force(c.st, 'arc_fade', c.npc.id, gap ?? 0.15);
    return;
  }
  if (a.step >= ARC_STEPS.length) return endArc(c.st);
  const g = gap ?? (a.step <= 4 ? 0.02 + c.rng.next() * 0.05 : 0.08 + c.rng.next() * 0.15);
  force(c.st, ARC_STEPS[a.step], c.npc.id, g);
}

export function endArc(st: WorldState) {
  if (!st.arc) return;
  const r = st.rels[st.arc.npcId];
  if (r && !r.notes.includes('arcDone')) r.notes.push('arcDone');
  st.arc = undefined;
  st.arcsDone = (st.arcsDone ?? 0) + 1;
}
