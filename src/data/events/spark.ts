// 曖昧：不確定性、時機、主動與被動。玩家無法保證對方會喜歡自己。
import type { Ctx, EventDef } from '../../engine/eventTypes';
import type { ReactResult } from '../../engine/relationship';
import { force, later, note, setStage, stat, wantsPlayer } from '../../engine/actions';
import { O, single, P } from './helpers';

const afterDate = (c: Ctx, r: ReactResult | null): void => {
  c.rel.notes.push('dated');
  if (r?.outcome === 'warm' && c.rel.stage !== 'ambiguous' && c.rel.p.crush > 38 && c.rel.n.crush > 38) c.rel.stage = 'ambiguous';
};

const briefEnd = (c: Ctx, look: string): string => {
  const r = c.rel;
  const len = c.rng.int(1, 3);
  r.datingAge = Math.max(r.metAge, Math.floor(c.p.age) - len);
  r.stage = 'ended';
  r.endedAge = Math.floor(c.p.age);
  r.endedBy = c.rng.chance(0.5) ? 'npc' : 'mutual';
  r.endReason = c.rng.pick(['慢慢走散', '想要的生活不一樣', '時機不對', '其中一個人先不愛了']);
  r.p.crush = 25;
  r.n.crush = 20;
  r.peakCrush = Math.max(r.peakCrush, 60);
  r.npcPeak = Math.max(r.npcPeak ?? 0, 55);
  if (!r.notes.includes('counted')) {
    r.notes.push('counted', 'brief');
    c.p.flags.relCount = (c.p.flags.relCount ?? 0) + 1;
  }
  return look;
};

export const SPARK_EVENTS: EventDef[] = [
  {
    id: 'spark_brief_chapter',
    category: 'spark',
    title: '短短的一章',
    target: 'new',
    rarity: 'common',
    weight: (c) => (!c.partner && c.p.age < 55 && c.st.turn >= 4 && !c.st.arc ? 0.25 : 0),
    cooldown: 6,
    research: ['karney1995', 'rosenfeld2019'],
    text: (c) =>
      `${c.rng.int(1, 3)}年的時間，像翻書一樣過去了。那段日子裡，你和${c.name}在一起過。

${c.npcAge}歲的${c.name}，${c.npc.bg.occupation}。${c.npc.introducedAs}。你們${c.rng.pick(['一起養死過一盆仙人掌', '去過一次很糟的露營', '在每個週五晚上吃同一家拉麵', '吵過一次很大的架，然後笑著和好'])}。後來，你們${c.rng.pick(['在一個很普通的晚上說了再見', '沒有誰對不起誰，只是慢慢走散了', '因為一些現在想起來很小的事分開'])}。`,
    choices: [
      { label: '那是一段好的回憶', tags: ['care'], run: (c) => briefEnd(c, '你偶爾還會想起那家拉麵店。想起的時候，是笑著的。') },
      { label: '還是有一點遺憾', tags: ['disclose'], run: (c) => { c.rel.notes.push('unfinished'); return briefEnd(c, '有些話，你到最後都沒有說。'); } },
      { label: '它讓你更知道自己要什麼', tags: ['self'], run: (c) => { c.p.stats.selfWorth = Math.min(100, c.p.stats.selfWorth + 4); return briefEnd(c, '你在筆記本裡寫下：下一次，我想要的是……'); } },
    ],
  },
  {
    id: 'spark_texting',
    category: 'spark',
    title: '訊息的節奏',
    target: 'interest',
    rarity: 'common',
    weight: (c) => (c.rel.p.crush > 30 ? 1.4 : 0.1),
    cooldown: 12,
    research: ['hazan1987', 'fraley2000'],
    text: (c) =>
      c.npc.traits.attachAvoidance > 60
        ? `${c.name}回訊息總是隔很久，但每次回的都很長、很認真。你盯著對話框，不知道該不該再傳一則。`
        : c.npc.traits.attachAnxiety > 60
          ? `${c.name}幾乎秒回，偶爾你晚一點回，就會收到一個「？」。`
          : [
              `你和${c.name}最近每天都會聊幾句，從早餐吃什麼聊到人生為什麼這麼難。`,
              `${c.name}開始會傳路上看到的東西給你：一隻胖貓、一片奇怪的雲、一家快倒的老店。`,
              `你發現自己會在睡前等${c.name}那句「晚安」，等不到就有點睡不著。`,
            ][c.st.turn % 3],
    choices: [
      { label: '照自己的步調回，不刻意', tags: ['honest'] },
      { label: '配合對方的節奏', tags: ['accommodate'] },
      { label: '直接約出來見面，比打字清楚', tags: ['invite'], run: (c, r) => { if (r?.outcome === 'warm' && c.rel.stage !== 'ambiguous' && c.rel.n.crush > 45) setStage(c, 'ambiguous'); return O(r, `${c.name}說：「我也正想約你。」`, `${c.name}說好啊，再看看時間。`, `${c.name}說最近有點忙。`); } },
      { label: '先冷一冷，看對方會不會主動', tags: ['distance'], run: (c, r) => O(r, `三天後，${c.name}主動傳來一張晚霞的照片。`, '對話停了一陣子，後來又慢慢接上。', '對話框就這樣停在你的最後一句。') },
    ],
  },
  {
    id: 'spark_no_reply',
    category: 'spark',
    title: '已讀不回',
    target: 'interest',
    rarity: 'common',
    weight: (c) => (c.rel.p.crush > 40 ? 1 : 0.05),
    cooldown: 12,
    research: ['fraley2000'],
    text: (c) => `你傳了一段有點用心的訊息給${c.name}。顯示已讀，已經兩天了。`,
    choices: [
      { label: '再傳一則：「沒事，想到你而已」', tags: ['express'] },
      { label: '問清楚：「是不是我說錯什麼？」', tags: ['disclose'], run: (c, r) => O(r, `${c.name}回：「沒有啦，我只是最近很亂，謝謝你問。」然後說了很多。`, `${c.name}說：「沒有啊，只是忙。」`, `${c.name}說：「你想太多了。」`) },
      { label: '不追了，去過自己的生活', tags: ['self'], run: (c, r) => { stat(c, { selfWorth: 2 }); return O(r, `一週後，${c.name}傳來：「抱歉這麼晚回，週末有空嗎？」`, '你去運動、見朋友，偶爾還是會點開對話框看一下。', '你們就這樣慢慢斷了聯絡。'); } },
    ],
  },
  {
    id: 'spark_first_date',
    category: 'spark',
    title: '第一次單獨見面',
    target: 'interest',
    rarity: 'common',
    weight: (c) => (c.rel.p.crush + c.rel.n.crush > 60 ? 2.2 : 0.25),
    cooldown: 14,
    when: (c) => !c.rel.notes.includes('dated'),
    research: ['joel2017', 'eastwick2014'],
    text: (c) =>
      [
        `你和${c.name}終於約了一次只有兩個人的晚餐。餐廳有點吵，${c.ta}點了你沒想到的菜。中間有幾秒的沉默。`,
        `你和${c.name}第一次單獨去看電影。散場後，你們站在騎樓下等雨停，誰都沒有先說要走。`,
        `${c.name}約你去河堤騎腳踏車。中途停下來買飲料時，${c.ta}突然問：「你小時候想當什麼？」`,
        `你們約在一間很小的居酒屋。${c.name}喝了一口酒，臉就紅了，然後開始講一個講不完的故事。`,
      ][c.st.turn % 4],
    choices: [
      { label: '分享一件你很少跟人說的小事', tags: ['disclose'], run: (c, r) => afterDate(c, r) },
      { label: '用玩笑化解沉默', tags: ['humor'], run: (c, r) => afterDate(c, r) },
      { label: '多問問對方，認真聽', tags: ['care'], run: (c, r) => afterDate(c, r) },
      { label: '直接說：「我很喜歡跟你相處。」', tags: ['express'], run: (c, r) => afterDate(c, r) },
    ],
    followUps: ['spark_confess', 'spark_define'],
  },
  {
    id: 'spark_confess',
    category: 'spark',
    title: '要不要說出口',
    target: 'interest',
    rarity: 'major',
    major: true,
    weight: (c) => (c.rel.p.crush > 42 ? 2.6 : 0),
    cooldown: 10,
    when: (c) => single(c),
    research: ['joel2017', 'sternberg1986'],
    text: (c) => `送${c.name}回家的路上，你想了很久的那句話已經到嘴邊了。${c.ta}好像也在等什麼。或者沒有，你不確定。`,
    choices: [
      {
        label: '說出口：「我喜歡你。」',
        tags: ['express'],
        run: (c) => {
          const w = wantsPlayer(c);
          note(c, '你先說了喜歡');
          if (w > 42) {
            setStage(c, 'dating');
            stat(c, { mood: 12 });
            return `${c.name}愣了一下，然後笑了：「我還以為要等很久。」你們在一起了。`;
          }
          if (w > 32) {
            c.rel.stage = 'ambiguous';
            later(c.st, c.p.age + 0.5, 'relN', c.npc.id, undefined, { crush: 6 });
            return `${c.name}說：「我很高興你說了。可是我需要一點時間。」`;
          }
          c.rel.p.selfhood -= 3;
          c.rel.stage = 'friend';
          c.rel.notes.push('rejected_by_npc');
          stat(c, { mood: -8 });
          return `${c.name}很溫柔地說：「謝謝你。可是我對你不是那種感覺。」那晚的路好像特別長。`;
        },
      },
      { label: '先不說，再多相處一陣子', tags: ['delay'], run: (c, r) => { if (c.rel.n.crush > 55 && c.p.age - (c.p.flags.lastForce_npc_confesses ?? -99) >= 5) { c.p.flags.lastForce_npc_confesses = c.p.age; force(c.st, 'npc_confesses', c.npc.id, 0.5); } return O(r, '你們在路口道別，空氣裡有一點捨不得。', '你們聊著無關緊要的話，走完了那段路。', `${c.name}好像有點失望，但你不確定。`); } },
      { label: '開玩笑帶過，保持朋友的安全距離', tags: ['distance'], run: (c) => { c.rel.stage = 'friend'; return '你說了個笑話，你們都笑了。那句話，你吞了回去。'; } },
    ],
  },
  {
    id: 'npc_confesses',
    category: 'spark',
    title: '對方先說了',
    target: 'interest',
    rarity: 'major',
    major: true,
    forcedOnly: true,
    weight: 0,
    cooldown: 8,
    when: (c) => !c.partner && c.npc.status === 'single' && c.rel.stage !== 'ended' && !['dating', 'committed', 'cohabiting', 'married'].includes(c.rel.stage),
    research: ['hazan1987'],
    text: (c) =>
      [
        `${c.name}約你出來，看起來很緊張，手指一直轉著杯子。「我想了很久……我想跟你在一起。你呢？」`,
        `深夜十二點，${c.name}傳來一段很長的訊息，最後一句是：「如果你也有一點點這樣的感覺，可以告訴我嗎？」`,
        `散步到巷口時，${c.name}突然停下來：「我不想再假裝我們只是朋友了。」`,
        `${c.name}把一張手寫的卡片塞進你的包包，叫你回家再看。卡片上只有一句話：「我喜歡你，很久了。」`,
      ][c.st.turn % 4],
    choices: [
      { label: '說好', tags: ['accept'], run: (c) => { setStage(c, 'dating'); stat(c, { mood: 10 }); note(c, '對方先告白，你答應了'); return `${c.name}整個人鬆了下來，笑得像個孩子。`; } },
      { label: '誠實說自己還不確定，需要時間', tags: ['honest', 'delay'], run: (c, r) => { c.rel.stage = 'ambiguous'; c.rel.notes.push('mem:waited'); return O(r, `${c.name}點點頭：「好，我等你，但不會等太久喔。」`, `${c.name}說「好」，但眼神暗了一點。`, `${c.name}說：「那我懂了。」之後就很少主動找你。`); } },
      { label: '溫柔地拒絕', tags: ['decline'], run: (c) => { c.rel.stage = 'friend'; c.rel.n.crush -= 15; c.rel.notes.push('mem:rejected'); note(c, '你拒絕了對方'); return `${c.name}說沒關係，還好有說出來。你知道這段關係不會再跟以前一樣了。`; } },
    ],
  },
  {
    id: 'npc_confesses_while_taken',
    category: 'spark',
    title: '不是時候的告白',
    target: 'interest',
    rarity: 'rare',
    forcedOnly: true,
    weight: 0,
    cooldown: 15,
    major: true,
    when: (c) => !!c.partner && c.rel.stage !== 'ended',
    research: ['rusbult1980', 'le2003'],
    text: (c) => `${c.name}知道你有伴侶。可是那天晚上，${c.ta}還是說了：「我只是不想以後後悔沒說。」`,
    choices: [
      { label: '說清楚：你現在有在乎的人', tags: ['honest', 'boundary'], run: (c) => { c.rel.stage = 'friend'; c.rel.n.crush -= 20; return `${c.name}說：「我知道。謝謝你沒有讓我更混亂。」`; } },
      { label: '什麼都沒說，但也沒有拒絕', tags: ['conceal'], run: (c) => { c.rel.stage = 'ambiguous'; c.rel.p.crush += 8; c.p.flags.temptation = (c.p.flags.temptation ?? 0) + 1; if (c.partner) later(c.st, c.p.age + 0.5, 'concealRisk', c.partner.npc.id); return '你們都知道，有一條線被模糊了。'; } },
      { label: '開始認真想：現在的關係是不是你要的', tags: ['explore'], run: (c) => { c.rel.stage = 'ambiguous'; if (c.partner) { c.partner.rel.p.commitment -= 10; force(c.st, 'player_doubt', c.partner.npc.id, 0.25); } return '那晚你失眠了。'; } },
    ],
  },
  {
    id: 'spark_define',
    category: 'spark',
    title: '我們現在算什麼',
    target: 'interest',
    rarity: 'common',
    weight: (c) => (c.rel.stage === 'ambiguous' && c.rel.p.crush > 38 ? 2 : 0),
    cooldown: 6,
    when: (c) => single(c),
    research: ['stanley2006'],
    text: (c) => `你們已經一起看過三次電影、吃過無數次宵夜。朋友問你：「所以你和${c.name}到底是什麼關係？」你答不出來。`,
    choices: [
      { label: (c) => `直接問${c.name}`, tags: ['commit'], run: (c) => { const w = wantsPlayer(c); if (w > 40) { setStage(c, 'dating'); return `${c.name}說：「我以為我們已經是了。」你們在一起了。`; } if (w > 30) return `${c.name}說：「我很喜歡現在這樣，可以先不要定義嗎？」`; c.rel.stage = 'friend'; return `${c.name}沉默了一下：「我覺得我們當朋友比較好。」`; } },
      { label: '享受現在，不急著定義', tags: ['delay'] },
      { label: '這種不確定讓你累了，慢慢退開', tags: ['distance', 'self'], run: (c) => { c.rel.p.crush -= 15; return '你減少了見面的次數。奇怪的是，你沒有想像中那麼難過。'; } },
    ],
  },
  {
    id: 'spark_multiple',
    category: 'spark',
    title: '不只一個人',
    target: 'interest',
    rarity: 'uncommon',
    weight: (c) => (Object.values(c.st.rels).filter((r) => ['met', 'friend', 'ambiguous'].includes(r.stage) && r.p.crush > 35).length >= 2 ? 1.6 : 0),
    cooldown: 16,
    research: ['schwartz2004', 'finkel2012'],
    text: (c) => `你同時在跟好幾個人聊天。${c.name}是其中一個。今晚兩個人都約你，你只能去一個。`,
    choices: [
      { label: (c) => `去見${c.name}`, tags: ['invite'], run: (c, r) => { for (const o of Object.values(c.st.rels)) if (o !== c.rel && ['met', 'friend', 'ambiguous'].includes(o.stage)) o.n.crush -= 6; return O(r, `${c.name}很開心你來了。`, '晚餐還不錯，但你一直在想另一個人。', '整晚你都覺得自己選錯了。'); } },
      { label: (c) => `婉拒${c.name}，去見另一個`, tags: ['decline'] },
      { label: '兩個都不去，你需要想清楚自己要什麼', tags: ['self'], run: (c) => { stat(c, { selfWorth: 3 }); return '你一個人去吃了碗麵，想了很久。'; } },
    ],
  },
  {
    id: 'spark_their_ex',
    category: 'spark',
    title: '前任的影子',
    target: 'interest',
    rarity: 'uncommon',
    weight: (c) => (c.npc.hidden.unresolvedEx && c.rel.p.crush > 35 ? 2 : 0.15),
    cooldown: 12,
    research: ['spielmann2013'],
    text: (c) => `跟${c.name}吃飯時，${c.ta}的手機亮了，螢幕上是一個名字。${c.ta}看了一眼，沒接，但接下來整頓飯都有點心不在焉。`,
    choices: [
      { label: '問：「是很重要的人嗎？」', tags: ['disclose'], run: (c, r) => { c.npc.hidden.unresolvedEx = r?.outcome === 'warm' ? false : c.npc.hidden.unresolvedEx; return O(r, `${c.name}說了關於前任的事，說完後${P(c)}看起來輕鬆很多：「謝謝你沒有生氣。」`, `${c.name}說：「以前的人。」然後就不說了。`, `${c.name}說：「這跟你沒關係。」`); } },
      { label: '假裝沒看到', tags: ['conceal'] },
      { label: '明確說：你需要知道自己在跟一個準備好的人相處', tags: ['assert', 'boundary'] },
    ],
  },
  {
    id: 'spark_distance',
    category: 'spark',
    title: '對方要去外地',
    target: 'interest',
    rarity: 'uncommon',
    weight: (c) => (c.rel.p.crush + c.rel.n.crush > 80 ? 0.8 : 0.1),
    cooldown: 20,
    when: (c) => !c.partner,
    research: ['jiang2013'],
    text: (c) => `${c.name}說，公司要調${P(c)}去另一個城市，至少兩年。「我還沒決定。」${c.ta}看著你，好像在等你說些什麼。`,
    choices: [
      { label: '說：「我們可以試試遠距離。」', tags: ['commit'], run: (c, r) => { if (r?.outcome !== 'cold') { setStage(c, 'dating'); c.rel.s.pressure += 15; c.rel.s.lifeCompat -= 10; return `${c.name}抱住了你。你們開始了一段靠視訊維繫的感情。`; } return `${c.name}說：「我不想讓你為我等。」`; } },
      { label: '說：「去吧，這是你的人生。」', tags: ['self'], run: (c) => { c.rel.n.crush -= 5; c.npc.status = 'gone'; return `${c.name}去了。你們偶爾還會傳訊息，但越來越少。`; } },
      { label: '請對方留下來', tags: ['us', 'express'], run: (c, r) => O(r, `${c.name}留下來了。你不確定這是不是對${P(c)}最好的決定。`, `${c.name}說會考慮。最後還是去了。`, `${c.name}說：「你不能這樣要求我。」`) },
    ],
  },
  {
    id: 'spark_friend_deepen',
    category: 'spark',
    title: '朋友之間',
    target: 'interest',
    rarity: 'common',
    weight: (c) => (c.rel.stage === 'friend' && c.rel.p.trust > 35 ? 1 : 0),
    cooldown: 12,
    research: ['sternberg1986'],
    text: (c) => `${c.name}來你家幫忙組家具，組到一半停電了。你們坐在地板上，用手機的光吃著泡麵，聊起小時候的事。`,
    choices: [
      { label: '說一件你很少提起的家裡的事', tags: ['disclose'], run: (c, r) => { if (r?.outcome === 'warm' && c.rel.n.crush + c.rel.p.crush > 70) c.rel.stage = 'ambiguous'; c.rel.p.crush += 3; return O(r, `${c.name}安靜地聽完，然後說：「你辛苦了。」你忽然有點想哭。`, `${c.name}拍拍你的肩。`, `${c.name}不太知道該怎麼接話。`); } },
      { label: '講鬼故事嚇對方', tags: ['humor'] },
      { label: '珍惜這份友情，不多想', tags: ['distance'] },
    ],
  },
  {
    id: 'interest_taken',
    category: 'spark',
    title: '對方有了別人',
    target: 'interest',
    rarity: 'uncommon',
    forcedOnly: true,
    weight: 0,
    cooldown: 0,
    research: ['eastwick2014'],
    text: (c) => `你在動態上看到${c.name}和一個你不認識的人的合照。配文是一顆愛心。`,
    choices: [
      { label: '真心按個讚', tags: ['self'], run: (c) => { c.rel.p.crush -= 20; c.rel.stage = 'friend'; stat(c, { selfWorth: 2 }); return '有一點刺痛，但你知道那不是你的。'; } },
      { label: '傳訊息問問近況', tags: ['express'], run: (c) => { c.rel.p.crush -= 10; c.rel.stage = 'friend'; return `${c.name}回得很開心，聊了很多新對象的事。你一邊回「真好」，一邊關掉了螢幕。`; } },
      { label: '默默取消追蹤', tags: ['distance'], run: (c) => { c.rel.p.crush -= 25; c.rel.stage = 'met'; return '眼不見，心比較不會亂。'; } },
    ],
  },
  {
    id: 'interest_moves_abroad',
    category: 'fate',
    title: '去很遠的地方',
    target: 'interest',
    rarity: 'uncommon',
    forcedOnly: true,
    weight: 0,
    cooldown: 0,
    major: true,
    text: (c) => `${c.name}拿到了國外的工作。「下個月就走了。」${c.ta}說這句話的時候，沒有看你。`,
    choices: [
      { label: '在離開前說出你的感覺', tags: ['express'], run: (c) => { c.npc.status = 'gone'; if (c.rel.n.crush > 55) { later(c.st, c.p.age + c.rng.int(3, 8), 'force', c.npc.id, 'fate_reunion'); return `${c.name}紅了眼睛：「你為什麼現在才說。」${c.ta}還是走了，但你們約好要再見。`; } return `${c.name}抱了你一下：「謝謝你。」然後${c.ta}走了。`; } },
      { label: '幫對方辦一場歡送會', tags: ['care'], run: (c) => { c.npc.status = 'gone'; return '歡送會很熱鬧。散場時，你們在門口多站了一會兒。'; } },
      { label: '什麼都不說', tags: ['distance'], run: (c) => { c.npc.status = 'gone'; c.p.flags.unsaid = (c.p.flags.unsaid ?? 0) + 1; c.rel.notes.push('unsaid'); return '機場那天你沒有去。很多年後，你偶爾還會想起那個沒說出口的句子。'; } },
    ],
  },
  {
    id: 'meet_again_parallel',
    category: 'fate',
    title: '似曾相識',
    target: 'known',
    rarity: 'rare',
    forcedOnly: true,
    weight: 0,
    cooldown: 0,
    text: (c) => `在另一個宇宙裡，你認識過這個人。在這裡，${c.name}只是剛好坐在你旁邊，看著同一本書的同一頁。`,
    choices: [
      { label: '這一次，主動開口', tags: ['invite', 'express'], run: (c, r) => { if (r?.outcome !== 'cold') c.rel.stage = 'ambiguous'; return O(r, `${c.name}抬起頭笑了，好像也覺得在哪裡見過你。`, `${c.name}禮貌地回應。這個宇宙裡的${P(c)}，還不認識你。`, `${c.name}只是點點頭。原來就算是同一個人，也不一定會再愛上一次。`); } },
      { label: '這一次，先當朋友', tags: ['humor'], run: (c) => { c.rel.stage = 'friend'; c.rel.friendFirst = true; return '你決定慢慢來。'; } },
      { label: '讓這個宇宙的你們錯過', tags: ['distance'], run: () => '你闔上書，走出了咖啡店。' },
    ],
  },
  {
    id: 'spark_rejected_later',
    category: 'spark',
    title: '被拒絕之後',
    target: 'interest',
    rarity: 'uncommon',
    weight: (c) => (c.rel.notes.includes('rejected_by_npc') || (c.rel.stage === 'friend' && c.rel.p.crush > 50 && c.rel.n.crush < 35) ? 1 : 0),
    cooldown: 15,
    when: (c) => !c.partner,
    research: ['baumeister1993'],
    text: (c) => `你還是常常想到${c.name}。${c.ta}對你很好，但那種好，跟你想要的不一樣。`,
    choices: [
      { label: '拉開距離，讓自己放下', tags: ['self', 'distance'], run: (c) => { c.rel.p.crush -= 25; stat(c, { selfWorth: 3 }); return '剛開始很難。後來有一天，你發現自己一整天都沒有想起對方。'; } },
      { label: '繼續當朋友，也繼續喜歡', tags: ['accommodate'], run: (c) => { c.rel.p.drain += 8; return '你們還是常見面。你學會了在笑的時候，不讓對方看到你在等什麼。'; } },
      { label: '再試一次', tags: ['express'], run: (c) => { const w = wantsPlayer(c); if (w > 42) { setStage(c, 'dating'); return `${c.name}這次沒有拒絕：「我後來想了很多。」`; } c.rel.p.crush -= 15; return `${c.name}很抱歉地搖頭。這次你終於聽懂了。`; } },
    ],
  },
  {
    id: 'spark_bad_timing',
    category: 'spark',
    title: '時機',
    target: 'interest',
    rarity: 'uncommon',
    weight: (c) => (c.rel.n.crush > 40 && c.npc.hidden.workStress > 65 ? 1.2 : 0.2),
    when: (c) => !c.partner,
    cooldown: 12,
    research: ['agnew2019'],
    text: (c) => `${c.name}最近工作很不順，家裡也有事。你想表達關心，也想表達喜歡，但不確定現在是不是對的時候。`,
    choices: [
      { label: '陪伴就好，什麼都不要求', tags: ['care'] },
      { label: '還是告訴對方你的心意', tags: ['express'], run: (c, r) => O(r, `${c.name}說：「在這種時候聽到這句話，真好。」`, `${c.name}說：「謝謝你，但我現在沒有力氣想這些。」`, `${c.name}好像覺得壓力更大了。`) },
      { label: '先退一步，等對方好一點再說', tags: ['delay'] },
    ],
  },
];

