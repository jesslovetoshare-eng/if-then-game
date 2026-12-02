import type { Rng } from './rng';
import type { ReactResult } from './relationship';
import type { Npc, Player, Rel, Tag, WorldState } from './types';

export type Category =
  | 'meet' // 相遇
  | 'spark' // 曖昧
  | 'daily' // 日常生活
  | 'money' // 金錢與工作
  | 'family' // 家庭與婚姻
  | 'conflict' // 親密與衝突
  | 'life' // 人生變故
  | 'culture' // 文化與社會
  | 'fate' // 意外與命運
  | 'self'; // 自我與單身生活

export const CATEGORY_LABEL: Record<Category, string> = {
  meet: '相遇',
  spark: '曖昧',
  daily: '日常',
  money: '金錢與工作',
  family: '家庭與婚姻',
  conflict: '親密與衝突',
  life: '人生變故',
  culture: '文化與社會',
  fate: '意外與命運',
  self: '自己',
};

export type Target = 'none' | 'new' | 'interest' | 'partner' | 'ex' | 'known';
export type Rarity = 'common' | 'uncommon' | 'major' | 'rare';

export interface Ctx {
  st: WorldState;
  rng: Rng;
  p: Player;
  npc: Npc; // target === 'none' 時為空殼，不應使用
  rel: Rel;
  name: string;
  ta: string; // 他／她
  age: number;
  npcAge: number;
  /** 目前伴侶（若有） */
  partner?: { npc: Npc; rel: Rel };
}

export interface ChoiceDef {
  label: string | ((c: Ctx) => string);
  tags: Tag[];
  hint?: string;
  when?: (c: Ctx) => boolean;
  /** 自訂效果與結果文字。r 為角色反應（target 為 none 時為 null） */
  run?: (c: Ctx, r: ReactResult | null) => string | void;
}

export interface EventDef {
  id: string;
  category: Category;
  title: string;
  ages?: [number, number];
  target: Target;
  rarity: Rarity;
  weight: number | ((c: Ctx) => number);
  cooldown: number; // 以回合計
  once?: boolean;
  major?: boolean; // 人生岔路：可回溯
  cw?: string[]; // 內容提醒
  heavy?: boolean; // 可被「略過沉重情節」排除
  research?: string[]; // research_sources.json 中的 id
  when?: (c: Ctx) => boolean;
  text: (c: Ctx) => string;
  choices: ChoiceDef[];
  followUps?: string[];
  forcedOnly?: boolean; // 只能由其他事件或角色決策觸發
  /** 開場事件：只會在人生的第一個時刻出現 */
  opening?: boolean;
}
