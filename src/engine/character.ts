// 程序化角色生成引擎
// 原則：性別、收入、年齡、婚姻經歷「不」作為人格特質的輸入。
// 人格與價值觀彼此僅有溫和相關，以產生大量不同、非善惡二分的人物。

import { Rng, clamp } from './rng';
import type { Background, ConflictStyle, Education, Gender, Hidden, Lens, MatePrefs, Npc, Traits, Values } from './types';
import { CITIES_TW, GIVEN_A, GIVEN_B, GOALS, INTROS_BY_TRAIT, OCCUPATIONS, SECRET_HOPES, SURNAMES } from '../data/pools';

const t = (rng: Rng, mean = 50, sd = 18) => Math.round(rng.normal(mean, sd, 2, 98));

export function genTraits(rng: Rng, overrides: Partial<Traits> = {}): Traits {
  const neuroticism = overrides.neuroticism ?? t(rng);
  const agreeableness = t(rng);
  const extraversion = overrides.extraversion ?? t(rng);
  const emotionRegulation = clamp(Math.round(75 - neuroticism * 0.5 + rng.normal(0, 15)), 2, 98);
  const attachAnxiety = overrides.attachAnxiety ?? clamp(Math.round(neuroticism * 0.45 + rng.normal(28, 16)), 2, 98);
  const intimacyNeed = t(rng, 55);
  const attachAvoidance = clamp(Math.round((100 - intimacyNeed) * 0.35 + (100 - agreeableness) * 0.15 + rng.normal(25, 16)), 2, 98);
  const styles: ConflictStyle[] = ['engage', 'avoid', 'volatile', 'validate'];
  const conflictStyle =
    attachAvoidance > 65 && rng.chance(0.6)
      ? 'avoid'
      : neuroticism > 65 && rng.chance(0.5)
        ? 'volatile'
        : rng.pick(styles);
  return {
    openness: t(rng),
    conscientiousness: t(rng),
    extraversion,
    agreeableness,
    neuroticism,
    emotionRegulation,
    selfEsteem: overrides.selfEsteem ?? clamp(Math.round(100 - neuroticism * 0.4 + rng.normal(-10, 15)), 5, 95),
    intimacyNeed,
    independenceNeed: t(rng),
    trustPropensity: clamp(Math.round(agreeableness * 0.3 + rng.normal(35, 15)), 2, 98),
    attachAnxiety,
    attachAvoidance: overrides.attachAvoidance ?? attachAvoidance,
    empathy: clamp(Math.round(agreeableness * 0.4 + rng.normal(30, 15)), 2, 98),
    commitmentReadiness: t(rng),
    conflictStyle,
    ...Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined)),
  } as Traits;
}

export function genValues(rng: Rng, age: number, overrides: Partial<Values> = {}): Values {
  const mv = rng.weighted(
    ['want', 'open', 'unsure', 'against'] as const,
    (x) => ({ want: 35, open: 30, unsure: 22, against: 13 })[x],
  )!;
  const cw = rng.weighted(['want', 'maybe', 'no'] as const, (x) => ({ want: age > 42 ? 10 : 35, maybe: 35, no: 30 })[x])!;
  return {
    money: rng.pick(['saver', 'balanced', 'balanced', 'spender'] as const),
    familyCloseness: t(rng, 55),
    marriageView: mv,
    childWish: cw,
    ambition: t(rng),
    pace: rng.pick(['slow', 'steady', 'fast'] as const),
    social: rng.pick(['homebody', 'mixed', 'social'] as const),
    fidelityStrictness: t(rng, 70, 18),
    freedomNeed: t(rng),
    futurePlan: rng.weighted(['settle', 'explore', 'abroad'] as const, (x) => ({ settle: 50, explore: 35, abroad: 15 })[x])!,
    ...Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined)),
  } as Values;
}

export function genBackground(rng: Rng, age: number): Background {
  const edu: Education = rng.weighted(
    ['highschool', 'vocational', 'bachelor', 'master', 'doctorate'] as const,
    (e) => ({ highschool: 14, vocational: 16, bachelor: 48, master: 18, doctorate: 4 })[e],
  )!;
  const fitting = OCCUPATIONS.filter((o) => o.edu.includes(edu));
  const occ = rng.pick(fitting.length ? fitting : OCCUPATIONS);
  const city = rng.weighted(CITIES_TW, (c) => (c === '台北' || c === '新北' ? 3 : c === '台中' || c === '高雄' ? 2 : 1))!;
  const culture = rng.weighted(
    ['taiwan', 'hongkong', 'malaysia', 'japan', 'korea', 'western', 'sea'] as const,
    (c) => (c === 'taiwan' ? 86 : 2.3),
  )!;
  const divorced = age > 32 && rng.chance(Math.min(0.35, (age - 30) * 0.015));
  const widowed = !divorced && age > 55 && rng.chance(0.15);
  return {
    hometown: rng.pick(CITIES_TW),
    city,
    culture,
    education: edu,
    occupation: occ.name,
    incomeTier: rng.int(occ.tier[0], occ.tier[1]),
    familyStructure: rng.weighted(
      ['two-parent', 'single-parent', 'blended', 'grandparents', 'large-family'] as const,
      (f) => ({ 'two-parent': 62, 'single-parent': 15, blended: 8, grandparents: 7, 'large-family': 8 })[f],
    )!,
    maritalHistory: divorced ? 'divorced' : widowed ? 'widowed' : 'never',
    hasKids: (divorced || widowed) && rng.chance(0.55),
  };
}

export function genHidden(rng: Rng): Hidden {
  return {
    wound: rng.chance(0.45) ? rng.pick(['betrayed', 'abandoned', 'controlled', 'loss', 'neglected'] as const) : null,
    unresolvedEx: rng.chance(0.25),
    familyPressure: t(rng, 45, 22),
    workStress: t(rng, 50, 20),
    secretHope: rng.pick(SECRET_HOPES),
    recentEvent: null,
    controlling: rng.chance(0.05),
  };
}

export function genPrefs(rng: Rng): MatePrefs {
  return {
    looksWeight: t(rng, 45),
    stabilityWeight: t(rng, 50),
    personalityPref: rng.pick(['calm', 'lively', 'warm', 'sharp'] as const),
    emotionalNeed: rng.pick(['reassurance', 'space', 'growth', 'fun'] as const),
    valuesWeight: t(rng, 55),
  };
}

export function genName(rng: Rng): string {
  const a = rng.pick(GIVEN_A);
  let b = rng.pick(GIVEN_B);
  if (b === a) b = rng.pick(GIVEN_B);
  return rng.pick(SURNAMES) + a + b;
}

export function introFor(rng: Rng, tr: Traits): string {
  const pool: string[] = [];
  if (tr.extraversion > 60) pool.push(...INTROS_BY_TRAIT.extravert);
  if (tr.extraversion < 40) pool.push(...INTROS_BY_TRAIT.introvert);
  if (tr.openness > 60) pool.push(...INTROS_BY_TRAIT.open);
  if (tr.conscientiousness > 62) pool.push(...INTROS_BY_TRAIT.conscientious);
  if (tr.agreeableness > 62 || tr.empathy > 62) pool.push(...INTROS_BY_TRAIT.warm);
  if (tr.agreeableness < 40) pool.push(...INTROS_BY_TRAIT.sharp);
  if (!pool.length) pool.push('第一眼看不太出是什麼樣的人', '有種說不上來的安定感');
  return rng.pick(pool);
}

export function sampleDeathAge(rng: Rng): number {
  // 遊戲參數：平均約 82 歲，非真實壽命預測
  return Math.round(rng.normal(82, 8, 58, 99));
}

export const LENSES: Lens[] = [
  { id: 'words', label: '說出口才算數', likes: ['express', 'disclose', 'honest'], dislikes: ['conceal', 'stonewall'], likeLine: '對{n}來說，說出口的話才算數。', dislikeLine: '{n}最受不了的，是什麼都放在心裡不說。' },
  { id: 'acts', label: '行動勝過言語', likes: ['care', 'us', 'apologize'], dislikes: ['express', 'delay'], likeLine: '{n}不太相信漂亮話，但記得你做過的每一件小事。', dislikeLine: '{n}心想：說得好聽，然後呢？' },
  { id: 'space', label: '需要呼吸的空間', likes: ['distance', 'self', 'boundary'], dislikes: ['jealous', 'commit'], likeLine: '{n}鬆了一口氣，好像終於可以呼吸。', dislikeLine: '{n}覺得有什麼東西正在收緊。' },
  { id: 'abandon', label: '害怕被丟下', likes: ['commit', 'care', 'us'], dislikes: ['distance', 'delay', 'stonewall', 'self'], likeLine: '那一刻，{n}心裡某個一直懸著的東西，落了地。', dislikeLine: '{n}把這件事記得比你以為的久很多。' },
  { id: 'free', label: '討厭被管', likes: ['boundary', 'explore', 'humor'], dislikes: ['jealous', 'criticize', 'assert'], likeLine: '{n}喜歡你不把{t}當成需要被看管的人。', dislikeLine: '在{n}耳裡，那聽起來像是命令。' },
  { id: 'light', label: '用幽默撐住世界', likes: ['humor', 'explore', 'invite'], dislikes: ['criticize', 'disclose'], likeLine: '{n}笑得很大聲，那是{t}最安心的時候。', dislikeLine: '太沉重的話，讓{n}不知道該把自己放在哪裡。' },
  { id: 'vow', label: '把承諾看得很重', likes: ['commit', 'honest', 'stay'], dislikes: ['delay', 'explore', 'conceal'], likeLine: '{n}把你說的話，當成真的。', dislikeLine: '{n}默默在心裡把你往後放了一格。' },
  { id: 'direct', label: '直來直往', likes: ['assert', 'honest', 'boundary'], dislikes: ['accommodate', 'conceal', 'humor'], likeLine: '{n}反而尊重你的直接。', dislikeLine: '{n}看得出你在讓步，那讓{t}更不舒服。' },
];

export function pickLens(rng: Rng, tr: Traits): Lens {
  return rng.weighted(LENSES, (l) => {
    switch (l.id) {
      case 'abandon':
        return 4 + tr.attachAnxiety * 0.12;
      case 'space':
        return 4 + tr.attachAvoidance * 0.1 + tr.independenceNeed * 0.04;
      case 'words':
        return 6 + tr.intimacyNeed * 0.05;
      case 'acts':
        return 6 + tr.conscientiousness * 0.05;
      case 'free':
        return 3 + tr.independenceNeed * 0.06;
      case 'light':
        return 3 + tr.extraversion * 0.06;
      case 'vow':
        return 3 + tr.commitmentReadiness * 0.06;
      case 'direct':
        return 3 + (100 - tr.agreeableness) * 0.06;
      default:
        return 5;
    }
  })!;
}

export function genNpc(rng: Rng, id: string, playerAge: number, gender: Gender, romantic: boolean): Npc {
  // 年齡差：多數相近，少數差距大
  const spread = rng.chance(0.8) ? rng.normal(0, 4) : rng.normal(0, 10);
  const age = Math.round(clamp(playerAge + spread, 18, 95));
  const traits = genTraits(rng);
  const bg = genBackground(rng, age);
  return {
    id,
    name: genName(rng),
    gender,
    birthAge: age,
    ageOffset: age - playerAge,
    bg,
    traits,
    values: genValues(rng, age),
    hidden: genHidden(rng),
    prefs: genPrefs(rng),
    appeal: t(rng, 55, 16),
    chemistry: t(rng, 50, 22),
    status: rng.chance(age > 35 ? 0.35 : 0.15) ? 'taken' : 'single',
    goal: rng.pick(GOALS),
    deathAge: sampleDeathAge(rng),
    memories: [],
    introducedAs: introFor(rng, traits),
    romanticCandidate: romantic,
    lens: pickLens(rng, traits),
  };
}

export const EDU_LABEL: Record<Education, string> = {
  highschool: '高中',
  vocational: '專科／技職',
  bachelor: '大學',
  master: '碩士',
  doctorate: '博士',
};

export const GENDER_LABEL: Record<Gender, string> = { female: '女性', male: '男性', nonbinary: '非二元' };

export const pron = (g: Gender) => (g === 'female' ? '她' : g === 'male' ? '他' : '他');
