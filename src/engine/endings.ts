// 結局原型與人生摘要。沒有「成功／失敗」，只有不同的人生形狀。
import { EVENT_MAP } from '../data/events/index';
import type { Npc, Rel, WorldState } from './types';

export interface LifeSummary {
  archetypeId: string;
  title: string;
  subtitle: string;
  quote: string;
  finalAge: number;
  importantPeople: number;
  crushes: number;
  relationships: number;
  marriages: number;
  kids: number;
  keyChoice: string;
  regret: string;
  turningPoint: string;
  finalState: string;
  people: { name: string; role: string; years: number; how: string; end?: string }[];
  tendencies: string[];
  seedCode: string;
}

const yearsOf = (st: WorldState, r: Rel) => {
  if (r.datingAge === undefined) return 0;
  const end = r.endedAge ?? Math.floor(st.player.age);
  return Math.max(0, end - r.datingAge);
};

function significance(st: WorldState, r: Rel) {
  return r.peakCrush * 0.6 + r.p.investment * 0.4 + yearsOf(st, r) * 4 + (r.marriedAge !== undefined ? 20 : 0);
}

interface Facts {
  st: WorldState;
  rels: Rel[];
  dated: Rel[];
  current?: Rel;
  currentNpc?: Npc;
  most?: Rel;
  mostNpc?: Npc;
  marriages: number;
  divorces: number;
  widowed: boolean;
  longest?: Rel;
  lateLove: boolean;
  mood: number;
  social: number;
  selfWorth: number;
}

function facts(st: WorldState): Facts {
  const rels = Object.values(st.rels);
  const dated = rels.filter((r) => r.datingAge !== undefined || r.notes.includes('counted'));
  const current = rels.find((r) => ['dating', 'committed', 'cohabiting', 'married'].includes(r.stage));
  const byId = (id: string) => st.npcs.find((n) => n.id === id);
  const most = [...rels].sort((a, b) => significance(st, b) - significance(st, a))[0];
  const longest = [...dated].sort((a, b) => yearsOf(st, b) - yearsOf(st, a))[0];
  return {
    st,
    rels,
    dated,
    current,
    currentNpc: current ? byId(current.npcId) : undefined,
    most,
    mostNpc: most ? byId(most.npcId) : undefined,
    marriages: st.player.flags.marriages ?? 0,
    divorces: st.player.flags.divorces ?? 0,
    widowed: !!st.player.flags.widowed,
    longest,
    lateLove: dated.some((r) => (r.datingAge ?? 0) >= 58),
    mood: st.player.stats.mood,
    social: st.player.stats.social,
    selfWorth: st.player.stats.selfWorth,
  };
}

interface Archetype {
  id: string;
  title: string;
  subtitle: (f: Facts) => string;
  quotes: string[];
  score: (f: Facts) => number;
}

const n = (f: Facts, r?: Rel) => (r ? f.st.npcs.find((x) => x.id === r.npcId)?.name ?? '那個人' : '那個人');

export const ARCHETYPES: Archetype[] = [
  {
    id: 'one_love',
    title: '一生只愛過一個人',
    subtitle: (f) => `從遇見${n(f, f.longest)}的那天起，你的人生就有了另一個人的形狀。`,
    quotes: ['有些人用一輩子找答案，你很早就遇見了。', '愛不是一次的心動，而是幾萬次的選擇。'],
    score: (f) => (f.dated.length === 1 && f.longest && yearsOf(f.st, f.longest) >= 20 ? 7.5 : 0),
  },
  {
    id: 'second_peace',
    title: '在第二次婚姻中找到平靜',
    subtitle: (f) => `第一次，你學會了什麼是失去。第二次，和${n(f, f.current)}，你學會了什麼是安穩。`,
    quotes: ['第二次，不是因為比較不怕，而是終於知道自己要什麼。', '平靜不是沒有風浪，是知道有人會一起划船。'],
    score: (f) => (f.marriages >= 2 && f.current?.stage === 'married' ? 9 : 0),
  },
  {
    id: 'lost_dearest',
    title: '最愛的人沒有陪你走到最後',
    subtitle: (f) => `${n(f, f.most)}是你這一生最深的名字。只是後來的路，你一個人走。`,
    quotes: ['最愛的人不一定陪你到最後，但會陪你到很遠很遠。', '有些人離開了，卻從來沒有真正離開。'],
    score: (f) => (f.most && f.most.stage === 'ended' && f.most.peakCrush > 60 && f.most !== f.current ? (f.most.endedBy === 'death' ? (Math.floor(f.st.player.age) - (f.most.endedAge ?? 0) >= 8 ? 8.5 : 7) : 6.8) : 0),
  },
  {
    id: 'chose_self',
    title: '愛過很多人，最後選擇自己',
    subtitle: () => '你曾經把心交給很多人。最後，你把它交還給自己。',
    quotes: ['最長的一段關係，是你和你自己。', '你沒有輸給愛情，你只是終於贏回了自己。'],
    score: (f) => (f.dated.length >= 3 && !f.current && f.selfWorth > 50 ? 8 : 0),
  },
  {
    id: 'friends_to_lovers',
    title: '從朋友慢慢成為伴侶',
    subtitle: (f) => `你和${n(f, f.current ?? f.longest)}先是朋友，然後是一輩子的朋友。`,
    quotes: ['最好的愛情，有一部分是友情。', '不是一見鍾情，是日久見心。'],
    score: (f) => {
      const r = f.current ?? f.longest;
      return r && r.friendFirst && yearsOf(f.st, r) >= 8 ? 8.5 : 0;
    },
  },
  {
    id: 'loved_but_parted',
    title: '相愛卻走向不同的人生',
    subtitle: (f) => {
      const r = f.rels.find((x) => x.notes.includes('lovedButParted'));
      return `你和${n(f, r)}沒有不愛，只是想要的人生不一樣。`;
    },
    quotes: ['有些愛，是放手讓對方成為自己。', '我們沒有走錯路，只是走了不同的路。'],
    score: (f) => (f.rels.some((x) => x.notes.includes('lovedButParted')) ? 7.5 : 0),
  },
  {
    id: 'late_love',
    title: '晚年重新遇見愛情',
    subtitle: (f) => `${(f.dated.find((r) => (r.datingAge ?? 0) >= 58)?.datingAge ?? 60)}歲那年，你又心動了一次。`,
    quotes: ['心動沒有年齡限制，只有勇氣的期限。', '最晚的花，也是花。'],
    score: (f) => (f.lateLove ? ((f.most?.datingAge ?? 0) >= 58 ? 9 : 6.2) : 0),
  },
  {
    id: 'ordinary_deep',
    title: '一段平凡而深刻的婚姻',
    subtitle: (f) => `你和${n(f, f.current ?? f.longest)}的故事沒有什麼戲劇性，只有幾萬頓一起吃的晚餐。`,
    quotes: ['平凡的日子，是最不平凡的承諾。', '沒有轟轟烈烈，只有細水長流。'],
    score: (f) => {
      const r = f.current ?? f.longest;
      return r && r.marriedAge !== undefined && yearsOf(f.st, r) >= 15 && r.p.satisfaction > 50 && f.marriages === 1 ? 7.8 : 0;
    },
  },
  {
    id: 'storm_together',
    title: '風雨裡的同伴',
    subtitle: (f) => `生病、失業、失去……你和${n(f, f.current ?? f.most)}一起撐過了很多場暴風雨。`,
    quotes: ['愛不是晴天的約定，是雨天的雨傘。', '一起熬過的夜，比一起看過的煙火更亮。'],
    score: (f) => (f.st.player.flags.weatheredStorm && (f.current || f.widowed) ? 8.2 : 0),
  },
  {
    id: 'full_unmarried',
    title: '沒有結婚，但擁有充實的一生',
    subtitle: () => '你沒有走進婚姻，但走進了很多人的生命，也走進了自己的。',
    quotes: ['人生的完整，不需要另一半來證明。', '你的人生不是等待被填滿的空格。'],
    score: (f) => (f.marriages === 0 && f.social + f.mood > 100 ? 7.2 : 0),
  },
  {
    id: 'long_partner',
    title: '不需要一張紙的承諾',
    subtitle: (f) => `你和${n(f, f.current ?? f.longest)}一起生活了很多年，從來不覺得需要結婚來證明什麼。`,
    quotes: ['承諾不在紙上，在每一天的醒來。', '我們沒有婚禮，但有一輩子。'],
    score: (f) => {
      const r = f.current ?? f.longest;
      return r && r.marriedAge === undefined && yearsOf(f.st, r) >= 12 ? 8 : 0;
    },
  },
  {
    id: 'missed_one',
    title: '錯過的那個人',
    subtitle: (f) => {
      const r = f.rels.find((x) => x.notes.includes('unsaid'));
      return `你一直記得${n(f, r)}。那句話，你始終沒有說出口。`;
    },
    quotes: ['最遠的距離，是一句沒說出口的話。', '如果，那時候……'],
    score: (f) => (f.rels.some((x) => x.notes.includes('unsaid')) ? 6.5 : 0),
  },
  {
    id: 'reunited',
    title: '繞了一圈，又回到你身邊',
    subtitle: (f) => `你和${n(f, f.rels.find((x) => x.notes.includes('reunited')))}分開過，然後在對的時候，又找到了彼此。`,
    quotes: ['有些人，要先走散，才會懂得怎麼一起走。', '不是重來，是長大後的再一次。'],
    score: (f) => (f.rels.some((x) => x.notes.includes('reunited') && x.stage !== 'ended') ? 8.8 : 0),
  },
  {
    id: 'quiet_solitude',
    title: '一個人的安靜',
    subtitle: () => '你的一生大部分時間是一個人。有時孤單，有時自在，最後你學會了陪伴自己。',
    quotes: ['孤獨不是缺了什麼，是你終於聽見了自己。', '一個人的晚餐，也可以很溫暖。'],
    score: (f) => (f.dated.length <= 1 && !f.current ? 5.5 : 0),
  },
  {
    id: 'many_chapters',
    title: '很多個章節的人生',
    subtitle: (f) => `你愛過${f.dated.length}個人，每一段都教會你一件事。`,
    quotes: ['每一段愛都不是浪費，是讓你成為現在的你。', '人生不是一本書，是一整個書架。'],
    score: (f) => (f.dated.length >= 3 && f.current ? 7 + Math.min(1.5, (f.dated.length - 3) * 0.5) : f.dated.length >= 4 ? 6.5 : 0),
  },
  {
    id: 'left_to_breathe',
    title: '離開，是為了好好呼吸',
    subtitle: () => '你曾經在一段讓你越來越小的關係裡。後來你離開了，世界重新變得很大。',
    quotes: ['離開不是失敗，是你終於選擇了自己。', '愛不應該讓你越來越小。'],
    score: (f) => (f.st.player.flags.leftControl ? 9.5 : 0),
  },
  {
    id: 'steady_companion',
    title: '有人陪著老去',
    subtitle: (f) => `走到最後，${n(f, f.current)}還在你身邊。`,
    quotes: ['最浪漫的事，是一起慢慢變老。', '我們老了，但還是我們。'],
    score: (f) => (f.current && yearsOf(f.st, f.current) >= 10 ? 6 : 0),
  },
];

function hashPick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

const TEND_LABEL: Record<string, string> = {
  express: '習慣說出心裡的感受',
  withdraw: '在衝突中傾向退後一步',
  accommodate: '常常先照顧別人的需要',
  assert: '能清楚說出自己的需求',
  honest: '重視坦白',
  conceal: '有時選擇把事情放在心裡',
  pursue: '在關係裡習慣主動',
  selfFirst: '重視自己的空間與方向',
  repair: '吵架後會主動修復',
  escalate: '情緒來時容易說重話',
};

export function summarize(st: WorldState): LifeSummary {
  const f = facts(st);
  const scored = ARCHETYPES.map((a) => ({ a, s: a.score(f) })).sort((x, y) => y.s - x.s);
  const best = scored[0].s > 0 ? scored[0].a : ARCHETYPES.find((a) => a.id === 'quiet_solitude')!;
  const seed = st.seeds.fate ^ st.choices.length;

  const majors = st.log.filter((l) => l.major);
  const keyEntry =
    majors.find((l) => f.most && l.npcId === f.most.npcId && /說出口|求婚|對方先說|重新開始|要不要住|不同的未來|還要繼續/.test(l.title)) ??
    majors.find((l) => f.most && l.npcId === f.most.npcId) ??
    majors[majors.length - 1];
  const keyChoice = keyEntry ? `${keyEntry.age} 歲，「${keyEntry.title}」：你選擇了「${keyEntry.choice}」` : '你讓人生順著它自己的節奏走';

  let regret = '回頭看，沒有什麼讓你特別後悔的事。';
  const unsaid = f.rels.find((r) => r.notes.includes('unsaid'));
  const unfinished = f.rels.find((r) => r.notes.includes('unfinished'));
  const parted = f.rels.find((r) => r.notes.includes('lovedButParted'));
  if (unsaid) regret = `沒有對${n(f, unsaid)}說出那句話。`;
  else if (unfinished) regret = `沒有和${n(f, unfinished)}好好說再見。`;
  else if (parted) regret = `和${n(f, parted)}，相愛卻沒能走同一條路。`;
  else if (st.player.flags.roadNotTaken) regret = '那封婉拒了的信，你一直留著。';
  else if (st.player.flags.affair) regret = '那個越過界線的夜晚。';
  else if ((st.player.flags.breakups ?? 0) >= 3) regret = '有幾次，也許可以更早一點看清自己要什麼。';

  const turning =
    [...st.log].reverse().find((l) => {
      const d = EVENT_MAP[l.eventId];
      return d && (d.rarity === 'rare' || (d.rarity === 'major' && l.category !== 'meet')) && ['life', 'money', 'fate', 'culture'].includes(l.category);
    }) ?? majors[0];
  const turningPoint = turning ? `${turning.age} 歲的「${turning.title}」` : '沒有哪一件大事，是很多小事慢慢改變了你';

  const finalAge = Math.floor(st.player.age);
  let finalState: string;
  if (f.current && f.currentNpc) finalState = `${finalAge} 歲，${f.currentNpc.name}在你身邊${st.player.kids ? `，孩子們偶爾回家` : ''}。`;
  else if (f.widowed) finalState = `${finalAge} 歲，你帶著對${n(f, f.rels.find((r) => r.endedBy === 'death'))}的思念，${f.social > 50 ? '身邊有很多朋友' : '安靜地過日子'}。`;
  else finalState = `${finalAge} 歲，一個人${f.social > 55 ? '，但朋友很多，生活很滿' : f.mood > 55 ? '，過得自在' : '，日子安靜'}。`;

  const people = [...f.rels]
    .filter((r) => r.peakCrush > 45 || r.datingAge !== undefined || r.friendFirst)
    .sort((a, b) => significance(st, b) - significance(st, a))
    .slice(0, 6)
    .map((r) => {
      const npc = st.npcs.find((x) => x.id === r.npcId)!;
      const role = r.marriedAge !== undefined ? '伴侶（結過婚）' : r.datingAge !== undefined ? '交往過' : r.friendFirst ? '朋友' : r.peakCrush > 60 ? '心動過' : '曾經靠近';
      return { name: npc.name, role, years: yearsOf(st, r), how: r.metHow, end: r.endReason };
    });

  const tendEntries = Object.entries(st.player.tend).filter(([, v]) => v >= 3).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const tendencies = tendEntries.map(([k]) => TEND_LABEL[k]);

  return {
    archetypeId: best.id,
    title: best.title,
    subtitle: best.subtitle(f),
    quote: hashPick(best.quotes, seed),
    finalAge,
    importantPeople: people.length,
    crushes: f.rels.filter((r) => r.peakCrush > 60).length,
    relationships: f.dated.length,
    marriages: f.marriages,
    kids: st.player.kids,
    keyChoice,
    regret,
    turningPoint,
    finalState,
    people,
    tendencies,
    seedCode: seedCode(st),
  };
}

export function seedCode(st: WorldState): string {
  const s = st.seeds;
  return [s.player, s.cast, s.fate].map((x) => x.toString(36)).join('-');
}

export function parseSeedCode(code: string): { player: number; cast: number; fate: number } | null {
  const parts = code.trim().split('-');
  if (parts.length !== 3) return null;
  const nums = parts.map((p) => parseInt(p, 36));
  if (nums.some((x) => !Number.isFinite(x))) return null;
  return { player: nums[0] >>> 0, cast: nums[1] >>> 0, fate: nums[2] >>> 0 };
}
