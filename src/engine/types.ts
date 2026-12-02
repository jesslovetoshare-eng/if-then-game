// ──────────────────────────────────────────────
// 《如果，那時候》核心型別
// 所有數值皆為「模擬遊戲參數」(0–100)，不是實證預測公式。
// ──────────────────────────────────────────────

export type Gender = 'female' | 'male' | 'nonbinary';
export type Pref = 'men' | 'women' | 'any';

export type ConflictStyle = 'engage' | 'avoid' | 'volatile' | 'validate';

/** 心理特質（Big Five + 依附相關 + 關係能力） */
export interface Traits {
  openness: number;
  conscientiousness: number;
  extraversion: number;
  agreeableness: number;
  neuroticism: number;
  emotionRegulation: number;
  selfEsteem: number;
  intimacyNeed: number;
  independenceNeed: number;
  trustPropensity: number;
  attachAnxiety: number;
  attachAvoidance: number;
  empathy: number;
  commitmentReadiness: number;
  conflictStyle: ConflictStyle;
}

export type MarriageView = 'want' | 'open' | 'unsure' | 'against';
export type ChildWish = 'want' | 'maybe' | 'no';

/** 生活價值觀 */
export interface Values {
  money: 'saver' | 'balanced' | 'spender';
  familyCloseness: number; // 與原生家庭的緊密程度
  marriageView: MarriageView;
  childWish: ChildWish;
  ambition: number;
  pace: 'slow' | 'steady' | 'fast';
  social: 'homebody' | 'mixed' | 'social';
  fidelityStrictness: number;
  freedomNeed: number;
  futurePlan: 'settle' | 'explore' | 'abroad';
}

/** 隱藏狀態：玩家看不到，只能從劇情線索推測 */
export interface Hidden {
  wound: null | 'betrayed' | 'abandoned' | 'controlled' | 'loss' | 'neglected';
  unresolvedEx: boolean;
  familyPressure: number;
  workStress: number;
  secretHope: string;
  recentEvent: string | null;
  controlling: boolean; // 罕見：控制型行為傾向（僅用於安全教育情節，與性別無關）
}

/** 擇偶偏好（權重 0–100） */
export interface MatePrefs {
  looksWeight: number;
  stabilityWeight: number;
  personalityPref: 'calm' | 'lively' | 'warm' | 'sharp';
  emotionalNeed: 'reassurance' | 'space' | 'growth' | 'fun';
  valuesWeight: number;
}

export type Education = 'highschool' | 'vocational' | 'bachelor' | 'master' | 'doctorate';

export interface Background {
  hometown: string;
  city: string;
  culture: 'taiwan' | 'hongkong' | 'malaysia' | 'japan' | 'korea' | 'western' | 'sea';
  education: Education;
  occupation: string;
  incomeTier: number; // 1–5
  familyStructure: 'two-parent' | 'single-parent' | 'blended' | 'grandparents' | 'large-family';
  maritalHistory: 'never' | 'divorced' | 'widowed';
  hasKids: boolean;
}

export type NpcStatus = 'single' | 'taken' | 'married' | 'gone' | 'deceased';

export interface Npc {
  id: string;
  name: string;
  gender: Gender;
  birthAge: number; // 玩家起始時該角色的年齡
  ageOffset: number; // 與玩家年齡差（npc 年齡 = 玩家年齡 + ageOffset）
  bg: Background;
  traits: Traits;
  values: Values;
  hidden: Hidden;
  prefs: MatePrefs;
  appeal: number; // 一般外在魅力（遊戲參數，僅作為吸引力的一項輸入）
  chemistry: number; // 與玩家之間無法解釋的化學反應（隨機）
  status: NpcStatus;
  goal: string; // 角色自己的人生目標
  deathAge: number;
  memories: string[]; // 角色記得與玩家之間的重要事
  introducedAs: string; // 角色的一句話簡介
  romanticCandidate: boolean;
  lens: Lens; // 這個人「怎麼解讀」別人的話：同一句話，不同人聽見不同的意思
  special?: 'childhood' | 'same_birthday' | 'parallel';
}

export interface Lens {
  id: string;
  label: string; // 只在結局揭曉
  likes: Tag[];
  dislikes: Tag[];
  likeLine: string; // {n}=名字 {t}=他／她
  dislikeLine: string;
}

export type Stage =
  | 'met'
  | 'friend'
  | 'ambiguous'
  | 'dating'
  | 'committed'
  | 'cohabiting'
  | 'married'
  | 'ended';

/** 單方主觀感受（雙方各一份） */
export interface Feel {
  crush: number; // 心動程度
  desire: number; // 性吸引力
  security: number; // 情感安全感
  trust: number; // 信任程度
  investment: number; // 投入
  commitment: number; // 承諾意願
  selfhood: number; // 自我保有程度
  drain: number; // 情緒消耗
  satisfaction: number; // 關係滿意度
  dependence: number; // 關係依賴程度
}

/** 雙方共享的關係環境 */
export interface Shared {
  valueFit: number; // 價值觀契合
  conflict: number; // 衝突累積
  repair: number; // 修復能力
  lifeCompat: number; // 生活相容性
  pressure: number; // 現實壓力
}

export interface Rel {
  npcId: string;
  stage: Stage;
  metAge: number;
  metHow: string;
  datingAge?: number;
  committedAge?: number;
  marriedAge?: number;
  endedAge?: number;
  endReason?: string;
  endedBy?: 'player' | 'npc' | 'mutual' | 'death' | 'drift';
  friendFirst: boolean;
  p: Feel; // 玩家的感受
  n: Feel; // 對方的感受
  s: Shared;
  suppressed: number; // 玩家壓抑需求的累積（隱藏）
  npcSuppressed: number;
  lastInteractionTurn: number;
  timesReunited: number;
  npcPeak?: number; // 對方曾經最心動的程度（隱藏，結局揭曉）
  peakCrush: number;
  kids: number;
  notes: string[];
}

export interface PlayerStats {
  mood: number; // 心境
  energy: number; // 情緒能量
  money: number; // 經濟狀況
  career: number; // 事業
  health: number;
  social: number; // 人際支持
  selfWorth: number; // 自我價值
}

/** 從選擇累積而成的行為傾向（非人格鑑定） */
export interface Tendencies {
  express: number;
  withdraw: number;
  accommodate: number;
  assert: number;
  honest: number;
  conceal: number;
  pursue: number;
  selfFirst: number;
  repair: number;
  escalate: number;
}

export interface PlayerSetup {
  mode: 'self' | 'random';
  gender?: Gender;
  pref?: Pref;
  startAge?: number;
  relStatus?: 'single' | 'dating' | 'divorced';
  extraversion?: number;
  security?: number; // 安全感自評（越高越不焦慮）
  marriageView?: MarriageView;
  childWish?: ChildWish;
  skipHeavy?: boolean;
  /** 身份抽籤時鎖定或自選的項目（任何模式都適用） */
  city?: string;
  occupation?: string;
}

export interface Player {
  /** 玩家的名字（舊存檔可能沒有） */
  name?: string;
  gender: Gender;
  pref: Pref;
  startAge: number;
  age: number; // 以 0.25 年為單位前進
  deathAge: number;
  appeal: number;
  bg: Background;
  traits: Traits;
  values: Values;
  prefs: MatePrefs;
  stats: PlayerStats;
  tend: Tendencies;
  kids: number;
  flags: Record<string, number>;
}

export type Tag =
  | 'express' // 主動表達好感
  | 'invite' // 主動邀約
  | 'accept' // 接受
  | 'decline' // 婉拒
  | 'distance' // 保持距離
  | 'disclose' // 坦白脆弱
  | 'conceal' // 隱瞞
  | 'assert' // 清楚表達需求
  | 'accommodate' // 讓步、配合
  | 'criticize' // 指責
  | 'stonewall' // 冷處理
  | 'repair' // 修復嘗試
  | 'apologize'
  | 'boundary' // 設立界線
  | 'jealous' // 查證、嫉妒
  | 'humor'
  | 'commit' // 推進承諾
  | 'delay' // 延後承諾
  | 'end' // 結束
  | 'stay' // 留下
  | 'self' // 優先照顧自己 / 事業
  | 'us' // 優先關係
  | 'care' // 照顧、陪伴
  | 'honest'
  | 'explore'; // 嘗試新的可能

export type Outcome = 'warm' | 'mixed' | 'cold';

export interface LogEntry {
  turn: number;
  age: number;
  eventId: string;
  title: string;
  text: string;
  choice?: string;
  result?: string;
  npcId?: string;
  major?: boolean;
  category: string;
  /** 這次選擇的行為標籤（用於「鏡子」） */
  tags?: Tag[];
  /** 精確年紀（含小數），用來顯示「三天後」這類時間轉場 */
  at?: number;
}

export interface Delayed {
  atAge: number;
  npcId?: string;
  kind: string;
  eventId?: string;
  payload?: Record<string, number>;
}

export interface WorldState {
  version: 1;
  seeds: { player: number; cast: number; fate: number };
  setup: PlayerSetup;
  turn: number;
  player: Player;
  npcs: Npc[];
  rels: Record<string, Rel>;
  log: LogEntry[];
  delayed: Delayed[];
  lastFired: Record<string, number>; // eventId -> turn
  firedCount: Record<string, number>;
  rngState: number;
  castRngState: number;
  pending: Scene | null;
  pendingRel: Rel | null; // 尚未正式建立的新關係（新相遇）
  ended: boolean;
  deathCause?: string;
  choices: number[]; // 完整選擇紀錄（可重播）
  crossroads: { choiceIndex: number; age: number; title: string; npcName?: string; turn: number }[];
  heavySkipped: number;
  /** 進行中的故事線：心動之後，連續好幾幕都和同一個人有關 */
  arc?: { npcId: string; step: number; cold: number };
  arcsDone?: number;
}

export interface SceneChoice {
  orig: number; // 事件定義中的原始索引（顯示順序會隨機打散，避免「第一個選項就是正解」）
  label: string;
  tags: Tag[];
  hint?: string;
}

export interface Scene {
  eventId: string;
  title: string;
  category: string;
  text: string;
  npcId?: string;
  choices: SceneChoice[];
  major: boolean;
  cw?: string[];
  ageLabel: string;
}
