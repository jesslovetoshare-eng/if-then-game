// 四位主要角色。他們不是工具人：各有自己的生活、說不出口的顧慮，也有自己的主動權。
import type { Rng } from '../engine/rng';
import type { Gender, Pref } from './engine';

export interface CastDef {
  id: string;
  name: string;
  job: string;
  ageGap: number;
  /** 一句話的第一印象 */
  tagline: string;
  /** 互動傾向（給設計與「對方的版本」用） */
  style: string;
  /** 隱藏的顧慮：玩家要靠相處才會知道 */
  worry: string;
  base: { spark: number; trust: number; fit: number };
  lens: { likes: string[]; dislikes: string[] };
}

export const CAST: Record<string, CastDef> = {
  mu: {
    id: 'mu',
    name: '許暮',
    job: '插畫家',
    ageGap: 1,
    tagline: '話不多，畫很多。什麼事都習慣自己扛。',
    style: '高自尊、迴避求助，用沉默保護自己',
    worry: '家裡欠了一筆債，怕自己成為任何人的負擔',
    base: { spark: 38, trust: 34, fit: 50 },
    lens: { likes: ['respect', 'space', 'specific'], dislikes: ['pity', 'push', 'money'] },
  },
  an: {
    id: 'an',
    name: '程予安',
    job: '銀行理專',
    ageGap: 0,
    tagline: '很會照顧場面，回家後常常一句話也不想說。',
    style: '渴望穩定，卻對承諾焦慮；越靠近越想逃',
    worry: '父母在十五歲那年離婚，怕自己也會變成那樣',
    base: { spark: 40, trust: 40, fit: 56 },
    lens: { likes: ['steady', 'patience', 'care'], dislikes: ['push', 'promise', 'vague'] },
  },
  chuan: {
    id: 'chuan',
    name: '林見川',
    job: '巷口咖啡店店主',
    ageGap: 2,
    tagline: '看起來什麼都無所謂，其實界線畫得比誰都清楚。',
    style: '隨性、重自由；被管會立刻退開',
    worry: '上一段關係被控制得喘不過氣，到現在還怕被問「你在哪」',
    base: { spark: 46, trust: 36, fit: 44 },
    lens: { likes: ['honest', 'humor', 'space'], dislikes: ['control', 'jealous', 'vague'] },
  },
  ning: {
    id: 'ning',
    name: '周以寧',
    job: '急診護理師',
    ageGap: -1,
    tagline: '對誰都很好，唯獨忘了對自己好。',
    style: '溫暖可靠、很早就想成家，總把別人放在自己前面',
    worry: '媽媽生病多年，自己一個人在照顧，沒有時間活自己的人生',
    base: { spark: 36, trust: 46, fit: 58 },
    lens: { likes: ['care', 'steady', 'specific'], dislikes: ['joke', 'vague', 'self'] },
  },
};

/** 依玩家的心動對象決定四位角色的性別 */
export function castFor(pref: Pref, r: Rng): { def: CastDef; g: Gender }[] {
  const ids = ['mu', 'an', 'chuan', 'ning'];
  const gs: Gender[] = pref === 'women' ? ['female', 'female', 'female', 'female'] : pref === 'men' ? ['male', 'male', 'male', 'male'] : r.shuffle(['female', 'female', 'male', 'male'] as Gender[]);
  return ids.map((id, i) => ({ def: CAST[id], g: gs[i] }));
}
