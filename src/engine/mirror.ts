// 鏡子：不評分、不說教。只把你在相似處境下一再做出的反應，用你自己的那幾個瞬間映照回來。
import type { LogEntry, Tag, WorldState } from './types';

export type Situation = 'cold' | 'say' | 'fight' | 'meOrUs' | 'first';
export type Response = 'reach' | 'retreat' | 'yield' | 'self' | 'fire' | 'deflect';

const SIT_IDS: Record<Exclude<Situation, 'first'>, string[]> = {
  cold: ['arc_fade', 'arc_wound', 'spark_no_reply', 'spark_texting', 'conflict_cold_war', 'interest_taken', 'npc_breakup', 'npc_wants_divorce', 'spark_rejected_later', 'daily_small_bid', 'daily_anniversary'],
  say: ['arc_again', 'arc_night', 'arc_almost', 'arc_fork', 'spark_confess', 'spark_define', 'spark_bad_timing', 'spark_friend_deepen', 'define_relationship', 'interest_moves_abroad', 'spark_distance', 'family_propose', 'npc_confesses', 'npc_proposes', 'fate_echo', 'meet_again_parallel', 'spark_first_date'],
  fight: ['arc_misread', 'arc_friends', 'conflict_big_fight', 'conflict_jealousy', 'conflict_desire', 'conflict_phone', 'conflict_values_clash', 'conflict_repair_ritual', 'secret_found', 'daily_chores', 'daily_sleep', 'money_income_gap', 'family_in_laws', 'family_opposition', 'conflict_control'],
  meOrUs: ['arc_test', 'arc_promise', 'money_promotion_abroad', 'money_startup', 'daily_alone', 'family_children', 'family_elder_care', 'money_house', 'family_cohabit', 'work_burnout', 'player_doubt', 'conflict_temptation', 'family_remarry'],
};

export function situationOf(eventId: string, category: string): Situation | null {
  for (const k of Object.keys(SIT_IDS) as (keyof typeof SIT_IDS)[]) if (SIT_IDS[k].includes(eventId)) return k;
  if (category === 'meet') return 'first';
  return null;
}

const TAG_RESP: Partial<Record<Tag, Response>> = {
  criticize: 'fire', jealous: 'fire',
  accommodate: 'yield',
  distance: 'retreat', stonewall: 'retreat', conceal: 'retreat', decline: 'retreat', delay: 'retreat', end: 'retreat',
  self: 'self', boundary: 'self', explore: 'self',
  humor: 'deflect',
  express: 'reach', invite: 'reach', disclose: 'reach', assert: 'reach', honest: 'reach', repair: 'reach', apologize: 'reach', commit: 'reach', care: 'reach', us: 'reach', accept: 'reach', stay: 'reach',
};

export function responseOf(tags: Tag[] | undefined): Response | null {
  if (!tags) return null;
  for (const t of tags) if (TAG_RESP[t]) return TAG_RESP[t]!;
  return null;
}

export const SIT_TEXT: Record<Situation, string> = {
  cold: '對方安靜下來的時候',
  say: '心意走到嘴邊的時候',
  fight: '兩個人起衝突的時候',
  meOrUs: '你的人生和你們的人生撞在一起的時候',
  first: '面對一個剛認識的人',
};
export const RESP_TEXT: Record<Response, string> = {
  reach: '你往前走了一步',
  retreat: '你先退了一步',
  yield: '你把自己想要的吞了回去',
  self: '你選了自己',
  fire: '你先舉起了刀',
  deflect: '你用一個玩笑帶過',
};
const REFLECT: Record<Response, string> = {
  reach: '你一次一次把自己交出去。有時候換來擁抱，有時候換來沉默。但你從沒假裝不在乎。',
  retreat: '退開，讓你不必先受傷。只是有些人，也一直在原地等你走過去。',
  yield: '你很會讓一段關係不起風浪。只是在那段關係裡，常常找不到你自己。',
  self: '你沒有把自己弄丟。代價是，有些路只能一個人走。',
  fire: '你用刺保護最柔軟的地方。被刺到的，常常是最想靠近你的那個人。',
  deflect: '笑聲讓沉重的時刻過得比較快，也讓一些該被聽見的話，沒有被說完。',
};
const BREAK: Record<Response, string> = {
  reach: '你沒有往前',
  retreat: '你沒有退',
  yield: '你沒有讓',
  self: '你沒有只顧自己',
  fire: '你放下了刀',
  deflect: '你沒有笑著帶過',
};

export interface Moment {
  /** 在 log 與 choices 中的位置，可用來回到那一刻 */
  index: number;
  age: number;
  title: string;
  choice: string;
  who?: string;
}
export interface Pattern {
  key: string; // `${situation}:${response}`
  sit: Situation;
  resp: Response;
  count: number;
  total: number;
  headline: string;
  moments: Moment[];
  broke?: Moment;
  reflect: string;
}
export interface MirrorReport {
  patterns: Pattern[];
  said: number;
  unsaid: number;
  keys: string[];
  closing: string;
}

function tally(st: WorldState) {
  const by = new Map<Situation, { e: LogEntry; r: Response }[]>();
  for (const e of st.log) {
    const s = situationOf(e.eventId, e.category);
    const r = responseOf(e.tags);
    if (!s || !r) continue;
    if (!by.has(s)) by.set(s, []);
    by.get(s)!.push({ e, r });
  }
  return by;
}

const momentOf = (st: WorldState, e: LogEntry): Moment => ({
  index: st.log.indexOf(e),
  age: e.age,
  title: e.title,
  choice: (e.choice ?? '').replace(/^「(.*)」$/, '$1'),
  who: e.npcId ? st.npcs.find((n) => n.id === e.npcId)?.name : undefined,
});

export function mirrorOf(st: WorldState): MirrorReport {
  const by = tally(st);
  const patterns: Pattern[] = [];
  for (const [sit, list] of by) {
    if (list.length < 3) continue;
    const counts = new Map<Response, number>();
    for (const x of list) counts.set(x.r, (counts.get(x.r) ?? 0) + 1);
    const [resp, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (count < 3 || count / list.length < 0.5) continue;
    const hits = list.filter((x) => x.r === resp).map((x) => momentOf(st, x.e));
    const brk = list.find((x) => x.r !== resp && (resp !== 'reach' ? x.r === 'reach' : x.r === 'retreat' || x.r === 'yield'));
    patterns.push({
      key: `${sit}:${resp}`,
      sit,
      resp,
      count,
      total: list.length,
      headline: `${SIT_TEXT[sit]}，${RESP_TEXT[resp]}。`,
      moments: [hits[0], hits[Math.floor(hits.length / 2)], hits[hits.length - 1]].filter((m, i, a) => a.indexOf(m) === i),
      broke: brk ? momentOf(st, brk.e) : undefined,
      reflect: REFLECT[resp],
    });
  }
  // 「說出口的時刻」優先，其次是次數
  const weight = (p: Pattern) => p.count / p.total + (p.sit === 'first' ? -0.5 : 0) + p.count * 0.05;
  patterns.sort((a, b) => weight(b) - weight(a));
  let said = 0;
  let unsaid = 0;
  for (const s of ['cold', 'say', 'fight'] as Situation[])
    for (const x of by.get(s) ?? []) {
      if (x.r === 'reach') said++;
      else if (x.r === 'retreat' || x.r === 'yield' || x.r === 'deflect') unsaid++;
    }
  const deep = patterns.filter((p) => p.sit !== 'first');
  const top = (deep.length ? deep : patterns).slice(0, 2);
  const closing = deep.length
    ? deep[0].reflect
    : said > unsaid
      ? '你這一生說出口的話，比留在心裡的多。'
      : unsaid > said
        ? '有很多話，你到最後都留給了自己。'
        : '你沒有固定的樣子。每一次，你都在重新決定要成為誰。';
  return { patterns: top, said, unsaid, keys: patterns.map((p) => p.key), closing };
}

/** 遊戲中的輕聲映照：同一種處境、同一種反應，第三次出現時說一句 */
export function mirrorEcho(st: WorldState): { text: string; key: string } | null {
  const last = st.log[st.log.length - 1];
  if (!last) return null;
  const sit = situationOf(last.eventId, last.category);
  const resp = responseOf(last.tags);
  if (!sit || !resp || sit === 'first') return null;
  const key = `mirror:${sit}:${resp}`;
  if (st.player.flags[key] || (st.player.flags.mirrorEchoes ?? 0) >= 2) return null;
  let n = 0;
  for (const e of st.log) if (situationOf(e.eventId, e.category) === sit && responseOf(e.tags) === resp) n++;
  if (n < 3) return null;
  st.player.flags[key] = 1;
  st.player.flags.mirrorEchoes = (st.player.flags.mirrorEchoes ?? 0) + 1;
  return { text: `這是第三次了。${SIT_TEXT[sit]}，${RESP_TEXT[resp]}。`, key: `${sit}:${resp}` };
}

/** 跨局：同樣的模式，在前幾世也出現過嗎 */
export function acrossLives(keys: string[], history: { name?: string; keys: string[] }[]): { line: string; key: string }[] {
  const out: { line: string; key: string }[] = [];
  for (const k of keys.slice(0, 2)) {
    const prev = history.filter((h) => h.keys.includes(k));
    if (!prev.length) continue;
    const [sit, resp] = k.split(':') as [Situation, Response];
    const last = prev[0].name;
    if (sit === 'first') continue;
    out.push({ key: k, line: `這是你第 ${prev.length + 1} 次活成這樣：${SIT_TEXT[sit]}，${RESP_TEXT[resp]}。${last ? `上一次，你叫${last}。` : ''}` });
  }
  // 打破了前世的模式
  const recent = history[0];
  if (recent)
    for (const k of recent.keys.slice(0, 2)) {
      if (keys.includes(k)) continue;
      const [sit, resp] = k.split(':') as [Situation, Response];
      if (sit === 'first') continue;
      out.push({ key: k, line: `上一世的${recent.name ?? '你'}，在${SIT_TEXT[sit].replace('的時候', '時')}總是${RESP_TEXT[resp].replace('你', '')}。這一次，${BREAK[resp]}。` });
      break;
    }
  return out;
}
