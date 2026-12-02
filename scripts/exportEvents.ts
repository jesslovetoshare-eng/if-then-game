// 匯出事件資料庫目錄（data/events_catalog.json）。事件本體以 TypeScript 撰寫（含條件函式），此檔為可閱讀的結構化目錄。
import { writeFileSync, mkdirSync } from 'node:fs';
import { EVENTS } from '../src/data/events/index';
import { makeCtx, newGame } from '../src/engine/game';
import { Rng } from '../src/engine/rng';

const st = newGame({ setup: { mode: 'random' }, seeds: { player: 1, cast: 2, fate: 3 } });
const probe = makeCtx(st, new Rng(1));
const cat = EVENTS.map((e) => ({
  event_id: e.id,
  category: e.category,
  title: e.title,
  applicable_life_stage: e.ages ? `${e.ages[0]}–${e.ages[1]} 歲` : '不限',
  prerequisites: e.when ? '動態條件（見原始碼 when）' : '無',
  character_conditions: { new: '尚未認識的人', interest: '曖昧／朋友階段的對象', partner: '目前伴侶', ex: '前任', known: '任何認識的人', none: '不涉及特定角色' }[e.target],
  trigger_probability: typeof e.weight === 'number' ? { base_weight: e.weight } : '依情境計算（見原始碼 weight）',
  forced_only: !!e.forcedOnly,
  choices: e.choices.map((c) => ({ label: typeof c.label === 'string' ? c.label : '（依情境生成）', tags: c.tags, custom_effects: !!c.run })),
  immediate_effects: '依選項標籤 × 角色解讀濾鏡 × 關係階段計算（engine/relationship.ts）',
  delayed_effects: e.choices.some((c) => c.run && /later\(|force\(/.test(c.run.toString())) ? '有（延遲效果或後續事件）' : '透過累積參數（壓抑、衝突、投入）',
  follow_up_events: e.followUps ?? [],
  cooldown_turns: e.cooldown,
  once: !!e.once,
  major_crossroad: !!e.major,
  rarity: e.rarity,
  research_reference: e.research ?? [],
  content_safety_flags: e.cw ?? [],
  skippable_heavy: !!e.heavy,
}));
void probe;
mkdirSync('data', { recursive: true });
writeFileSync('data/events_catalog.json', JSON.stringify({ count: cat.length, events: cat }, null, 2));
const byCat: Record<string, number> = {};
for (const e of cat) byCat[e.category] = (byCat[e.category] ?? 0) + 1;
console.log(cat.length, byCat, 'forcedOnly', cat.filter((e) => e.forced_only).length);
