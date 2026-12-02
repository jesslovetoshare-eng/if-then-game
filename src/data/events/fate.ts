// 命運伏筆與隱藏人物：很多年前的一個點頭，可能在很多年後變成一個故事。
import type { Ctx, EventDef } from '../../engine/eventTypes';
import { flag, stat } from '../../engine/actions';
import { O } from './helpers';

const yearsSince = (c: Ctx) => Math.max(1, Math.floor(c.p.age - c.rel.metAge));
const firstWords = (c: Ctx) => (c.npc.memories.find((m) => m.startsWith('first:')) ?? 'first:').slice(6);

export const FATE_EVENTS: EventDef[] = [
  {
    id: 'fate_echo',
    category: 'fate',
    title: '很多年後',
    target: 'known',
    rarity: 'rare',
    forcedOnly: true,
    weight: 0,
    cooldown: 6,
    research: ['elder1974'],
    when: (c) => c.npc.status !== 'deceased' && c.rel.datingAge === undefined,
    text: (c) => {
      const fw = firstWords(c);
      const remembered = c.npc.lens.likes.some((t) => ['humor', 'invite', 'care', 'disclose'].includes(t)) || c.rel.n.crush > 40;
      return `${yearsSince(c)}年後，在一間你第一次去的${c.rng.pick(['咖啡店', '診所候診室', '書店', '火車站月台'])}，有人叫了你的名字。是${c.name}。\n\n「你可能不記得了，」${c.ta}說，「${c.rel.metAge}歲那年，在${c.rel.metHow}。」${fw ? `\n\n你當時的選擇是：「${fw}」。` : ''}${remembered ? `\n${c.name}說，那天的你，${c.ta}一直記得。` : `\n${c.name}笑著說，其實${c.ta}也差點忘了。`}`;
    },
    choices: [
      {
        label: '坐下來，好好聊聊這些年',
        tags: ['invite', 'disclose'],
        run: (c, r) => {
          flag(c, 'fateEcho');
          c.rel.notes.push('echo');
          if (!c.partner && c.npc.status === 'single' && r?.outcome !== 'cold') {
            c.rel.stage = 'ambiguous';
            c.rel.p.crush += 18;
            c.rel.n.crush += 18;
            c.rel.lastInteractionTurn = c.st.turn;
            return O(r, `你們聊到店家打烊。走出門時，${c.name}說：「早知道那天就多聊幾句。」`, '你們交換了這些年的故事。原來那天之後，彼此的人生都轉了好幾個彎。', '聊得很客氣。有些緣分，就只到這裡。');
          }
          c.rel.stage = 'friend';
          stat(c, { social: 5 });
          return `你們各自說了這些年的事。${c.partner ? '你們都有了自己的生活。' : ''}道別時，你覺得人生真的很奇妙。`;
        },
      },
      { label: '笑著寒暄幾句，然後道別', tags: ['distance'], run: (c) => { flag(c, 'fateEcho'); c.rel.notes.push('echo'); return '你們揮了揮手。有些人，在你人生裡只出現兩次，兩次都剛好。'; } },
    ],
  },
  {
    id: 'meet_childhood',
    category: 'fate',
    title: '巷口的冰淇淋車',
    target: 'known',
    rarity: 'rare',
    forcedOnly: true,
    weight: 0,
    cooldown: 0,
    when: (c) => c.npc.status !== 'deceased',
    text: (c) => `回老家${c.npc.bg.hometown}過節，你在市場聽到一聲：「欸！是你嗎？」\n\n是${c.name}。小時候住你家對面，你們每天下午一起在巷口等冰淇淋車。後來${c.ta}家搬走了，一句再見都沒說。\n\n${c.npcAge}歲的${c.name}，現在是${c.npc.bg.occupation}。笑起來的樣子，跟七歲時一模一樣。`,
    choices: [
      { label: '「你欠我一支冰淇淋。」', tags: ['humor', 'invite'], run: (c, r) => { flag(c, 'hiddenChildhood'); c.rel.friendFirst = true; c.rel.n.trust += 15; c.rel.p.trust += 15; if (!c.partner && r?.outcome !== 'cold') { c.rel.stage = 'ambiguous'; c.rel.p.crush += 10; c.rel.n.crush += 12; } else c.rel.stage = 'friend'; return `${c.name}大笑，真的去買了兩支。你們坐在當年那個巷口，吃得滿手都是。`; } },
      { label: (c: Ctx) => `問${c.ta}當年為什麼突然搬走`, tags: ['disclose'], run: (c) => { flag(c, 'hiddenChildhood'); c.rel.stage = 'friend'; c.rel.friendFirst = true; c.rel.n.trust += 20; return `${c.name}安靜了一下：「家裡出了點事。我其實一直想跟你說再見。」`; } },
      { label: '寒暄幾句，交換聯絡方式', tags: ['distance'], run: (c) => { flag(c, 'hiddenChildhood'); c.rel.stage = 'met'; return '你們加了彼此的帳號。那天晚上，你翻出一張很舊的照片。'; } },
    ],
  },
  {
    id: 'meet_same_birthday',
    category: 'fate',
    title: '同一天',
    target: 'known',
    rarity: 'rare',
    forcedOnly: true,
    weight: 0,
    cooldown: 0,
    when: (c) => c.npc.status !== 'deceased',
    text: (c) => `生日那天，你一個人去吃一間很久沒去的店。店員端來一塊招待的蛋糕，說：「今天剛好也有另一位客人生日。」\n\n隔壁桌的${c.name}舉起手上的蛋糕，對你笑了笑。你們同年、同月、同一天出生。`,
    choices: [
      { label: '舉起蛋糕，說：「生日快樂，陌生人。」', tags: ['humor', 'invite'], run: (c, r) => { flag(c, 'hiddenBirthday'); if (!c.partner && r?.outcome === 'warm') { c.rel.stage = 'ambiguous'; c.rel.p.crush += 10; c.rel.n.crush += 10; } return O(r, '你們併桌了。那天晚上，你們比對了彼此人生裡的每一個「同一年」。', '你們聊了幾句，交換了聯絡方式，約好明年生日再來。', '對方禮貌地笑了笑，繼續看書。'); } },
      { label: '點頭致意，享受自己的生日', tags: ['self'], run: (c) => { flag(c, 'hiddenBirthday'); stat(c, { selfWorth: 2 }); return '你們各自吃完蛋糕。離開時，你們在門口互看了一眼，都笑了。'; } },
    ],
  },
];
