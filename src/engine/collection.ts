// 人生收藏圖鑑：跨越多次人生逐步解鎖。稀有度來自真實的遊戲機率，不是刻意設計的抽卡。
import { ARCHETYPES } from './endings';
import type { WorldState } from './types';

export interface Collectible {
  id: string;
  group: '特殊相遇' | '罕見時刻' | '關係經歷' | '隱藏人物' | '人生轉折' | '結局';
  title: string;
  hint: string; // 未解鎖時顯示
  test: (st: WorldState, archetypeId: string) => boolean;
}

const fired = (id: string) => (st: WorldState) => (st.firedCount[id] ?? 0) > 0;
const flag = (k: string) => (st: WorldState) => (st.player.flags[k] ?? 0) > 0;
const anyRel = (f: (r: WorldState['rels'][string]) => boolean) => (st: WorldState) => Object.values(st.rels).some(f);

export const COLLECTION: Collectible[] = [
  { id: 'm_party', group: '特殊相遇', title: '同一家甜點', hint: '在朋友家的廚房', test: fired('meet_party') },
  { id: 'm_app', group: '特殊相遇', title: '山上的照片', hint: '螢幕上的一次配對', test: fired('meet_app') },
  { id: 'm_class', group: '特殊相遇', title: '歪掉的杯子', hint: '週末的課堂', test: fired('meet_class') },
  { id: 'm_travel', group: '特殊相遇', title: '借一點鹽', hint: '異鄉的公共廚房', test: fired('meet_travel') },
  { id: 'm_wedding', group: '特殊相遇', title: '「其他」那一桌', hint: '別人的婚禮', test: fired('meet_wedding') },
  { id: 'm_neighbor', group: '特殊相遇', title: '十一層樓', hint: '電梯壞掉的那天', test: fired('meet_neighbor') },
  { id: 'm_flight', group: '特殊相遇', title: '取消的班機', hint: '機場的長隊伍', test: fired('meet_flight') },
  { id: 'm_late', group: '特殊相遇', title: '同一把傘', hint: '很晚才來的相遇', test: fired('meet_late') },
  { id: 'm_dog', group: '特殊相遇', title: '柴犬與草地', hint: '需要先有一隻狗', test: fired('meet_dog') },
  { id: 'r_pandemic', group: '罕見時刻', title: '關在家裡的那一年', hint: '一場改變世界的事', test: fired('life_pandemic') },
  { id: 'r_crash', group: '罕見時刻', title: '景氣寒冬', hint: '數字腰斬的時候', test: fired('money_market_crash') },
  { id: 'r_letter', group: '罕見時刻', title: '一封意外的信', hint: '多年前隨手投的申請', test: fired('fate_opportunity') },
  { id: 'r_echo', group: '罕見時刻', title: '很多年後', hint: '一個你以為不重要的相遇', test: flag('fateEcho') },
  { id: 'r_reunion', group: '罕見時刻', title: '人群裡的背影', hint: '多年後的重逢', test: fired('fate_reunion') },
  { id: 'r_taken', group: '罕見時刻', title: '不是時候的告白', hint: '當你已經有了某個人', test: fired('npc_confesses_while_taken') },
  { id: 'e_first', group: '關係經歷', title: '第一次在一起', hint: '說出口，或被告白', test: anyRel((r) => r.datingAge !== undefined) },
  { id: 'e_confessed', group: '關係經歷', title: '對方先說了', hint: '有人鼓起勇氣', test: fired('npc_confesses') },
  { id: 'e_rejected', group: '關係經歷', title: '那晚的路特別長', hint: '不是每次告白都有回應', test: anyRel((r) => r.notes.includes('rejected_by_npc')) },
  { id: 'e_cohabit', group: '關係經歷', title: '紙箱中間的鹹酥雞', hint: '住在一起', test: anyRel((r) => r.stage === 'cohabiting' || r.marriedAge !== undefined) },
  { id: 'e_married', group: '關係經歷', title: '說「我願意」', hint: '走進婚姻', test: (st) => (st.player.flags.marriages ?? 0) > 0 },
  { id: 'e_divorce', group: '關係經歷', title: '分成兩份', hint: '婚姻的結束', test: (st) => (st.player.flags.divorces ?? 0) > 0 },
  { id: 'e_unmarried', group: '關係經歷', title: '不需要一張紙', hint: '相愛但選擇不結婚', test: flag('chosenUnmarried') },
  { id: 'e_reunited', group: '關係經歷', title: '再試一次', hint: '回到某個人身邊', test: flag('reunited') },
  { id: 'e_parted', group: '關係經歷', title: '別的時候，別的地方', hint: '相愛卻走向不同的路', test: anyRel((r) => r.notes.includes('lovedButParted')) },
  { id: 'e_storm', group: '關係經歷', title: '雨天的雨傘', hint: '一起撐過病痛', test: flag('weatheredStorm') },
  { id: 'e_left', group: '關係經歷', title: '世界重新變大', hint: '離開讓你變小的關係', test: flag('leftControl') },
  { id: 'e_late', group: '關係經歷', title: '牽手過馬路', hint: '晚年的心動', test: flag('lateLove') },
  { id: 'e_pet', group: '關係經歷', title: '缺角', hint: '一起養一隻', test: flag('pet') },
  { id: 'h_child', group: '隱藏人物', title: '巷口的冰淇淋車', hint: '不是每個世界都有這個人', test: flag('hiddenChildhood') },
  { id: 'h_bday', group: '隱藏人物', title: '同年同月同日', hint: '某一年的生日', test: flag('hiddenBirthday') },
  { id: 'h_parallel', group: '隱藏人物', title: '另一個宇宙的那個人', hint: '帶著某人進入新的人生', test: fired('meet_again_parallel') },
  { id: 't_jobloss', group: '人生轉折', title: '被裁掉的那天', hint: '工作突然沒了', test: fired('money_job_loss') },
  { id: 't_abroad', group: '人生轉折', title: '去很遠的地方工作', hint: '一次外派', test: flag('abroad') },
  { id: 't_moved', group: '人生轉折', title: '陌生的街道', hint: '換一座城市', test: flag('moved') },
  { id: 't_therapy', group: '人生轉折', title: '房間變亮了一點', hint: '和自己談談', test: flag('therapy') },
  { id: 't_adventure', group: '人生轉折', title: '小島上的一年', hint: '抓住一個機會', test: flag('bigAdventure') },
  { id: 't_kids', group: '人生轉折', title: '很會哭的小人', hint: '成為父母', test: (st) => st.player.kids > 0 },
  ...ARCHETYPES.map((a) => ({ id: 'end_' + a.id, group: '結局' as const, title: a.title, hint: '一種人生的形狀', test: (_: WorldState, arch: string) => arch === a.id })),
];

export function unlockedBy(st: WorldState, archetypeId: string): string[] {
  return COLLECTION.filter((c) => {
    try {
      return c.test(st, archetypeId);
    } catch {
      return false;
    }
  }).map((c) => c.id);
}
