// 事件：每一幕都是一個具體的時刻。選項是真的人會說的話，沒有標準答案。
import { clamp, end, fx, isTogether, partner, personOf, react, schedule, stage, type Ctx, type Fx, type Stage } from './engine';

type Out = [string, Fx?, Stage?];
type O3 = { warm: Out; mixed: Out; cold: Out };
type Kind = 'say' | 'swallow' | 'leave' | 'stay' | 'self';

export interface ChoiceDef {
  label: string | ((x: Ctx) => string);
  when?: (x: Ctx) => boolean;
  kind?: Kind;
  memo?: string;
  run: (x: Ctx) => string;
}
export interface EventDef {
  id: string;
  title: string;
  who: string; // 角色 id、'partner'、'any'、'none'
  prio: number | ((x: Ctx) => number);
  weight?: number | ((x: Ctx) => number);
  gap?: number | ((x: Ctx) => number); // 這一幕之前經過的月數
  once?: boolean;
  forced?: boolean;
  cooldown?: number;
  when?: (x: Ctx) => boolean;
  place: string | ((x: Ctx) => string);
  light: string;
  scene: string;
  time?: string;
  text: (x: Ctx) => string;
  look?: (x: Ctx) => string;
  fork?: boolean;
  final?: boolean;
  choices: ChoiceDef[];
}

/** 一個選項：依對方的濾鏡與當下狀態，得到溫暖／普通／冷淡三種結果 */
function C(label: ChoiceDef['label'], likes: string[], base: number, o: O3, opt: { kind?: Kind; memo?: string; after?: (x: Ctx, r: keyof O3) => void } = {}): ChoiceDef {
  return {
    label,
    kind: opt.kind,
    memo: opt.memo,
    run: (x) => {
      const r = react(x, base, likes);
      const [text, d, st] = o[r];
      if (d) fx(x, d);
      if (st) stage(x, st);
      opt.after?.(x, r);
      return text;
    },
  };
}

const since = (x: Ctx) => x.s.month - x.p.sinceMonth;
const togetherFor = (x: Ctx) => x.s.month - (x.p.togetherMonth ?? x.s.month);
const single = (x: Ctx) => !partner(x.s);
const noneClose = (x: Ctx) => !x.s.people.some((p) => p.stage === 'close') && single(x);
const by = <T,>(x: Ctx, m: Record<string, T>) => m[x.p.id];

// ───────────────────────── 相遇 ─────────────────────────
const meetPrio = (x: Ctx) => (x.s.log.length === 0 ? 100 : 60);
const meetWhen = (x: Ctx) => x.p.stage === 'none' && !x.s.done.years_later && (x.s.log.length === 0 || (noneClose(x) && x.s.month >= 2));

const MEET: EventDef[] = [
  {
    id: 'meet_mu',
    title: '雨後的月台',
    who: 'mu',
    prio: meetPrio,
    when: meetWhen,
    gap: (x) => (x.s.log.length ? 3 : 0),
    place: '雨後的捷運月台',
    light: '月台的燈把積水照成一片碎金',
    scene: 'platform',
    time: '深夜',
    text: () =>
      `末班車誤點十二分鐘。剛下過雨，月台上的積水還在晃。\n一陣風把一疊紙吹散了，有一張貼在你的鞋邊。你撿起來，是一張畫。畫的就是這個月台，連那盞壞掉、一直在閃的燈都畫進去了。\n{n}蹲在黃線邊，伸手去搆卡在軌道旁的最後一張，動作很急，又很小心，像怕被誰看見。\n「那張不用撿了。」{ta}說，沒有抬頭，「反正也沒人要。」`,
    look: () => '{ta}的帽T濕了一半，指節上沾著洗不掉的墨水。',
    choices: [
      C('「這張畫的是那盞壞掉的燈吧？我每天等車都在看它。」', ['specific', 'respect'], 0.15, {
        warm: ['{n}終於抬起頭看你。\n「……你也注意到了？」\n車來了。{ta}把那張畫塞進你手裡：「送你。反正它本來就是你的燈。」\n那天晚上，你把它夾進一本書裡。後來那本書，你一直沒有還給圖書館。', { spark: 14, trust: 8 }, 'close'],
        mixed: ['{n}愣了一下，嘴角動了動：「嗯。」\n車來了，{ta}坐到離你最遠的那一節。下車前，你看見{ta}低頭在本子上又畫了什麼。', { spark: 6 }, 'met'],
        cold: ['「你看錯了。」{n}把畫收進背包，拉上拉鍊。\n那盞燈閃了兩下，又亮了。', { spark: 2 }, 'met'],
      }, { memo: '你注意到了那盞壞掉的燈' }),
      C('什麼都不問，把散落的畫一張張撿起來，疊好遞過去', ['respect', 'space'], 0.1, {
        warm: ['{n}接過去的時候，指尖碰到你的手，很冰。\n「謝謝。」停了一下，又說：「你沒有偷看吧？」\n「看了一張。」\n「……那就算了。」{ta}笑了，很淡，像是很久沒有笑過。', { spark: 10, trust: 10 }, 'close'],
        mixed: ['「謝謝。」{n}把畫收好，點點頭，戴上耳機。\n你們在同一站下車，往相反的方向走。', { spark: 5, trust: 4 }, 'met'],
        cold: ['{n}一把接過，好像被看見了什麼不該被看見的東西。\n「我自己來就好。」', { spark: 1 }, 'met'],
      }),
      C('「畫得這麼好，丟了多可惜。要不要我幫你拍下來，傳到網路上？」', ['push', 'pity'], 0, {
        warm: ['{n}看了你一眼：「你很熱心。」\n聽不出來是稱讚還是諷刺。但車門關上之前，{ta}還是報了一個帳號給你。', { spark: 6 }, 'met'],
        mixed: ['「不用。」{n}說，「我不想被很多人看見。」\n車門關上前，你聽見{ta}很小聲地補了一句：「但謝謝。」', { spark: 2 }, 'met'],
        cold: ['「不要碰。」{n}的聲音冷下來，把畫抽了回去。\n整節車廂好像都安靜了。', { spark: -4 }, 'met'],
      }),
    ],
  },
  {
    id: 'meet_an',
    title: '十一點的超商',
    who: 'an',
    prio: meetPrio,
    when: meetWhen,
    gap: (x) => (x.s.log.length ? 3 : 0),
    place: '加班後的超商座位區',
    light: '冷白的日光燈，微波爐叮了一聲',
    scene: 'store',
    time: '晚上十一點',
    text: () =>
      `加班到十一點，你在超商等便當微波。\n座位區角落，{n}還穿著上班的襯衫，正在講電話。聲音很穩：「好，我知道。我會處理，你不要擔心。」\n掛掉電話之後，{ta}盯著桌上的關東煮很久。\n然後，很安靜地，掉了一滴眼淚。\n{ta}抬起頭，剛好對上你的眼睛。`,
    look: () => '{ta}立刻把表情收好，快得像是練習過很多次。',
    choices: [
      C('拿一包面紙放在{ta}桌上，什麼都沒問，回到自己的位子', ['care', 'steady', 'space'], 0.15, {
        warm: ['五分鐘後，{n}走到你桌邊，放下一瓶熱豆漿。\n「回禮。」{ta}說，「……剛剛很丟臉吧。」\n「不會。我上個月在這裡哭過兩次。」\n{ta}笑了出來。那天，你們坐到店員開始拖地。', { spark: 10, trust: 12 }, 'close'],
        mixed: ['{n}對你點點頭，用了你的面紙。\n走之前經過你身邊，很小聲地說：「謝謝。」', { spark: 5, trust: 6 }, 'met'],
        cold: ['{n}看著那包面紙，好像有點困擾，最後沒有拿。\n你覺得自己可能做錯了什麼。', {}, 'met'],
      }),
      C('走過去：「你還好嗎？要不要聊一下？」', ['care', 'push'], 0.05, {
        warm: ['{n}愣了一下，然後說：「其實不太好。」\n你們聊了四十分鐘。{ta}說的話不多，但每一句，都像是憋了很久。', { spark: 8, trust: 6 }, 'close'],
        mixed: ['「我沒事，謝謝。」{n}笑得很標準。\n標準得讓你有點心疼。', { spark: 3 }, 'met'],
        cold: ['「我沒事。」{ta}拿起包包就走了，關東煮還剩一半。', { spark: -3 }, 'met'],
      }),
      C('假裝沒看到，低頭滑手機，給{ta}一點空間', ['space'], 0.05, {
        warm: ['離開的時候，{n}在自動門前回頭看了你一眼。\n那一眼裡，好像有一點感謝。', { spark: 5, trust: 4 }, 'met'],
        mixed: ['{ta}很快收拾好，離開了。\n你們之間隔著兩張桌子，和一整個不認識的夜晚。', {}, 'met'],
        cold: ['{ta}很快收拾好，離開了。\n你們之間隔著兩張桌子，和一整個不認識的夜晚。', {}, 'met'],
      }),
    ],
  },
  {
    id: 'meet_chuan',
    title: '打烊之後',
    who: 'chuan',
    prio: meetPrio,
    when: meetWhen,
    gap: (x) => (x.s.log.length ? 3 : 0),
    place: '打烊後的巷口咖啡店',
    light: '只剩吧台上一盞黃燈，豆子的香味還沒散',
    scene: 'cafe',
    time: '晚上',
    text: () =>
      `你把手機忘在咖啡店。回去的時候，鐵門已經拉下一半。\n你敲了敲。{n}彎腰從門縫裡看你，手上還拿著一支溫度計。\n「手機？」{ta}說，「進來吧。剛好，幫我喝一杯失敗作。」\n{ta}把一杯顏色很怪的咖啡推到你面前，雙手抱胸，等著看你的表情。`,
    look: () => '{ta}笑起來很隨便，眼睛卻一直在仔細看你。',
    choices: [
      C('喝一口，老實說：「好酸。酸到我想起我前任。」', ['honest', 'humor'], 0.15, {
        warm: ['{n}笑到要扶著吧台。\n「那這杯就叫『前任』。」{ta}在菜單板上寫下這兩個字，「你要負責。以後每次來都要喝。」', { spark: 14, trust: 6 }, 'close'],
        mixed: ['{n}挑了挑眉：「誠實。我喜歡誠實的客人。」\n你拿了手機。走到巷口回頭看，那盞黃燈還亮著。', { spark: 6 }, 'met'],
        cold: ['「嗯，那你可能不懂。」{ta}聳聳肩，把杯子收走了。', { spark: 0 }, 'met'],
      }),
      C('喝完，客氣地說：「還不錯啊。」', ['vague'], 0, {
        warm: ['「騙人。」{n}說，「你喝第一口的時候皺眉了。」\n可是{ta}在笑。', { spark: 5 }, 'met'],
        mixed: ['「是喔。」{n}看起來有點失望，好像期待的不是這個答案。', { spark: 1 }, 'met'],
        cold: ['「好喔。」{ta}把燈關了一半。你知道該走了。', { spark: -3 }, 'met'],
      }),
      C('「我不太敢喝欸……可以只拿手機就好嗎？」', ['space'], 0.05, {
        warm: ['「可以啊。」{n}把手機遞給你，「下次再來，我做一杯成功的給你。」', { spark: 6 }, 'met'],
        mixed: ['「膽小鬼。」{ta}笑著，自己把那杯喝掉了，然後皺起整張臉。', { spark: 3 }, 'met'],
        cold: ['{n}點點頭，替你把門拉開。', {}, 'met'],
      }),
    ],
  },
  {
    id: 'meet_ning',
    title: '散場的婚禮',
    who: 'ning',
    prio: meetPrio,
    when: meetWhen,
    gap: (x) => (x.s.log.length ? 3 : 0),
    place: '朋友婚禮散場後的餐廳門口',
    light: '彩帶掉了一地，樂團正在收音箱',
    scene: 'wedding',
    time: '晚上',
    text: () =>
      `婚禮散場了，大家都在門口等車。\n{n}是最後一個走出來的。收紅包、搬禮物、安撫哭花妝的新娘媽媽，一整晚沒有坐下來過。\n走下台階的時候，{ta}的鞋底整片掀了開來。\n{ta}看著那隻鞋，安靜了兩秒，然後笑出來：「好喔。很符合我的人生。」`,
    look: () => '{ta}的襯衫袖子捲到手肘，累得眼睛都有點紅了，卻很亮，像終於可以下班了。',
    choices: [
      C('「你一整晚都沒吃到東西吧？附近有間麵店開到很晚。」', ['care', 'specific'], 0.15, {
        warm: ['{n}看著你，好像不太習慣被誰注意到。\n「……你怎麼知道？」\n「因為我也沒吃。」\n你們一個赤腳、一個拎著斷掉的鞋跟，走進了那間麵店。', { spark: 12, trust: 10 }, 'close'],
        mixed: ['「謝謝。我等一下還要去醫院。」{n}說，「下次吧。」\n{ta}說「下次」的時候，看起來是真的想要有下次。', { spark: 6, trust: 4 }, 'met'],
        cold: ['「不用了，我習慣了。」{ta}笑著揮揮手。', {}, 'met'],
      }),
      C('「也太慘了吧哈哈哈，要不要我幫你拍下來？」', ['joke'], 0, {
        warm: ['{n}笑到蹲下來：「拍！拍醜一點！」\n那張照片，後來成了朋友群組裡的傳說。', { spark: 6 }, 'met'],
        mixed: ['{n}笑了笑，但沒有讓你拍。', { spark: 1 }, 'met'],
        cold: ['{n}的笑容停了一下：「……也沒有那麼好笑啦。」', { spark: -4 }, 'met'],
      }),
      C('蹲下來，幫{ta}把斷掉的鞋跟撿起來', ['care', 'steady'], 0.1, {
        warm: ['「你人很好。」{n}說。\n「你也是。我看你忙了一整晚。」\n{ta}愣住了，好像很久沒有人這樣跟{ta}說過。', { spark: 10, trust: 10 }, 'close'],
        mixed: ['{n}說了聲謝謝，把鞋跟收進包包裡：「留著當紀念。」', { spark: 5, trust: 5 }, 'met'],
        cold: ['「沒關係，我自己來。」{ta}已經先蹲下去撿了。', {}, 'met'],
      }),
    ],
  },
  {
    id: 'meet_again',
    title: '又遇見了',
    who: 'any',
    prio: 62,
    once: false,
    cooldown: 4,
    gap: 2,
    when: (x) => x.p.stage === 'met' && noneClose(x) && since(x) >= 1 && !x.s.done[`again_${x.p.id}`] && !x.s.done.years_later,
    place: (x) => by(x, { mu: '你常去的那間圖書館', an: '公司樓下的捷運站出口', chuan: '巷口咖啡店', ning: '朋友家的火鍋聚會' }),
    light: '很普通的一天，光線剛好',
    scene: 'street',
    time: '週末',
    text: (x) =>
      by(x, {
        mu: '你在圖書館的畫冊區，又遇見了{n}。{ta}抱著一本很厚的畫冊，看見你，愣了一下。\n「月台那個。」{ta}說，像是在確認。',
        an: '你在捷運站出口，又遇見了{n}。{ta}換了一件襯衫，表情比那天晚上輕鬆。\n「超商那個。」{ta}先笑了，「我欠你一包面紙。」',
        chuan: '你又走進那間咖啡店。{n}抬頭，看見是你，從吧台後面拿出一個杯子：「今天有成功的。要不要試？」',
        ning: '朋友家的火鍋聚會，你又遇見了{n}。{ta}正在幫每個人撈料，自己的碗還是空的。',
      })!,
    choices: [
      C('主動說：「下次要不要一起吃個飯？只有我們兩個。」', ['honest', 'care', 'steady'], 0.1, {
        warm: ['「好啊。」{n}說得很快，快得好像早就在等你問。', { spark: 10, trust: 6 }, 'close'],
        mixed: ['「最近有點忙……下個月？」\n你們約了下個月。你在行事曆上畫了一個很小的記號。', { spark: 5 }, 'close'],
        cold: ['「最近真的很忙，抱歉。」{n}說。\n你笑著說沒關係。', { spark: -2 }],
      }, { kind: 'say', after: (x) => void (x.s.done[`again_${x.p.id}`] = 1) }),
      C('聊了幾句，等{ta}開口約你', ['space'], 0, {
        warm: ['聊到一半，{n}突然說：「你這個週末有空嗎？」\n你假裝想了一下。其實不用想。', { spark: 8 }, 'close'],
        mixed: ['你們聊了很久。最後誰都沒有開口約。\n走的時候，你們都說了「再見」，好像都很相信會再見。', { spark: 3 }],
        cold: ['你們客氣地聊了幾句，就各自去忙了。', { spark: -2 }],
      }, { kind: 'swallow', after: (x) => void (x.s.done[`again_${x.p.id}`] = 1) }),
    ],
  },
];

// ───────────────────────── 靠近 ─────────────────────────
const closeWhen = (id: string, prev?: string) => (x: Ctx) => x.p.id === id && x.p.stage === 'close' && (!prev || !!x.s.done[prev]);

const CLOSE: EventDef[] = [
  {
    id: 'mu_studio',
    title: '翻過去的那張畫',
    who: 'mu',
    prio: 80,
    gap: 1,
    when: closeWhen('mu'),
    place: '頂樓加蓋的畫室',
    light: '一盞夾燈，牆上貼滿沒有賣出去的畫',
    scene: 'studio',
    time: '週六下午',
    text: () =>
      `{n}第一次讓你進{ta}的畫室。頂樓加蓋，鐵皮屋頂，夏天應該很熱。牆上、地上，全是畫。\n「別誇我。」{ta}一邊收拾一邊說，「每個來的人都說很厲害，然後問我怎麼不去找個正職。」\n你看見角落有一張畫，被翻過去，面對著牆。`,
    look: () => '{ta}不動聲色地站到你和那張畫之間。',
    choices: [
      C('指著牆上一張畫，說出你喜歡它的具體原因', ['specific', 'respect'], 0.15, {
        warm: ['你說完，{n}沉默了很久。\n「那張是我阿嬤的廚房。」{ta}說，「你是第一個看出來那個光是早上的。」\n那天你走的時候，{ta}送你到樓梯口，比平常多站了一下。', { spark: 10, trust: 10 }],
        mixed: ['「嗯。」{n}說。但耳朵紅了。', { spark: 4, trust: 3 }],
        cold: ['「你不用勉強說好話。」{ta}說。\n你有點委屈，因為你是認真的。', { trust: -2 }],
      }, { memo: '你看懂了阿嬤廚房那張畫' }),
      C('「那張翻過去的是什麼？」', ['push'], 0.05, {
        warm: ['{n}猶豫了很久，把畫翻過來。\n一個男人的背影，站在一間拉下鐵門的店前面。\n「我爸。」{ta}只說了這兩個字，又把畫翻了回去。', { spark: 6, trust: 8 }],
        mixed: ['「沒什麼。」{ta}把畫往牆邊推得更進去一點。', { trust: -1 }],
        cold: ['「那不關你的事。」{ta}說完，自己好像也嚇到了。', { trust: -6 }],
      }, { after: (x, r) => void (r === 'warm' && (x.s.flags.mu_dad = 1)) }),
      C('「你接案的收入……夠生活嗎？」', ['money', 'push'], -0.05, {
        warm: ['{n}笑了：「你問得好直接。不太夠，但還撐得住。」', { trust: 2 }],
        mixed: ['「還可以。」{ta}的語氣冷了一度。', { trust: -3 }],
        cold: ['「你跟我爸媽一樣。」{n}轉過身去洗筆，水聲開得很大。', { trust: -8, spark: -4 }],
      }),
    ],
  },
  {
    id: 'mu_silent',
    title: '三天沒有回音',
    who: 'mu',
    prio: 80,
    gap: 1.5,
    when: closeWhen('mu', 'mu_studio'),
    place: '你的租屋處',
    light: '手機螢幕的光，和一直沒有變化的「已讀」',
    scene: 'room',
    time: '深夜',
    text: () =>
      `{n}三天沒有回你訊息了。\n最後一則是你傳的：「週末要不要去看那個展？」\n已讀。然後就沒有然後了。\n你打開對話框，又關掉。打開，又關掉。\n你不知道，這三天{ta}在哪裡，在扛什麼。`,
    choices: [
      C('傳一則：「不用回我。我只是想讓你知道，我在。」', ['space', 'respect'], 0.15, {
        warm: ['第四天凌晨，{n}回了：「謝謝你沒有問。」\n過了一分鐘，又一則：「家裡有點事。等我處理好，再跟你說。」\n你看著「等我」兩個字，很久都睡不著。', { spark: 12, trust: 14 }],
        mixed: ['{n}沒有回。\n但兩天後，{ta}傳來一張畫：一扇亮著燈的窗。沒有任何文字。', { spark: 4, trust: 6 }],
        cold: ['訊息一直是已讀。', { spark: -2 }],
      }, { kind: 'say' }),
      C('連傳好幾則：「你還好嗎？」「怎麼了？」「我是不是做錯什麼？」', ['push'], -0.05, {
        warm: ['{n}回：「沒事，不是你的問題。」\n然後是一個很久沒用過的貼圖。', { spark: 3 }],
        mixed: ['{n}回：「最近比較忙。」\n四個字，像一扇關上的門。', { trust: -4 }],
        cold: ['{n}把你的對話設成了靜音。\n你不知道，但你感覺得到。', { spark: -8, trust: -8 }],
      }),
      C('也不傳了。如果{ta}不在乎，你也不要先在乎', [], -0.1, {
        warm: ['一週後，{n}傳來：「抱歉。」\n你回：「沒事。」\n其實有事。', { spark: 1 }],
        mixed: ['你們都在等對方先開口。誰都沒有。', { spark: -6 }],
        cold: ['後來，你們就很少聊了。', { spark: -10 }],
      }, { kind: 'swallow' }),
    ],
  },
  {
    id: 'an_home',
    title: '樣品屋',
    who: 'an',
    prio: 80,
    gap: 1,
    when: closeWhen('an'),
    place: '週日下午的家具店',
    light: '樣品屋暖白色的燈，假窗外是假的晴天',
    scene: 'home',
    time: '週日午後',
    text: () =>
      `你陪{n}去家具店買一個書架。\n經過一間樣品屋，{ta}突然停下來，在那張假的床上坐了很久。\n「我很喜歡這種地方。」{ta}說，「每一間都是一個假的家。好像走進來，就可以假裝自己的人生已經定下來了。」\n旁邊一對情侶在吵要買哪一種沙發。{n}看著他們，表情很複雜。`,
    look: () => '{ta}的手指一直摸著床單的邊，好像那是什麼很珍貴的東西。',
    choices: [
      C('在{ta}旁邊坐下：「那我們來假裝住在這裡十分鐘。」', ['steady', 'patience'], 0.15, {
        warm: ['你們假裝吵晚餐要吃什麼，假裝誰忘了倒垃圾。\n十分鐘到了，{n}沒有站起來。\n「再五分鐘。」{ta}說，聲音很小。', { spark: 12, trust: 8 }],
        mixed: ['{n}笑了：「你很奇怪。」\n但還是陪你演了兩分鐘。', { spark: 5 }],
        cold: ['{n}站起來：「走吧，書架在二樓。」\n好像剛剛那句話沒有說過。', {}],
      }),
      C('「以後你會有一個真的家的。」', ['promise'], 0.05, {
        warm: ['{n}看著你：「你怎麼知道？」\n「我就是知道。」\n{ta}沒有說話，伸手拍了拍你的頭。', { spark: 6 }],
        mixed: ['{n}笑了一下：「大家都這樣說。」', { strain: 4 }],
        cold: ['「不要說你不能保證的事。」{n}說得很輕，卻很重。', { trust: -6 }],
      }),
      C('「我餓了，去吃肉丸吧。」', ['space'], 0, {
        warm: ['{n}笑出來：「好，我請你。」\n那天的肉丸很普通。你卻記了很久。', { spark: 4 }],
        mixed: ['{n}站起來，跟在你後面。\n你沒有回頭，不知道{ta}有沒有回頭看那張床。', {}],
        cold: ['「好。」{ta}說。\n那一刻，好像有什麼被你錯過了。', { spark: -4 }],
      }),
    ],
  },
  {
    id: 'an_parents',
    title: '十五歲那年',
    who: 'an',
    prio: 80,
    gap: 1.5,
    when: closeWhen('an', 'an_home'),
    place: '送{ta}回家的捷運車廂',
    light: '車窗映著你們兩個人的臉',
    scene: 'train',
    time: '晚上',
    text: () =>
      `捷運上，{n}突然說起{ta}的爸媽。\n「他們在我十五歲那年離婚。離婚前那幾年，家裡很安靜。不是和平的那種安靜，是兩個人都不想再說話的那種。」\n{ta}看著車窗：「所以我很怕。怕自己走進一段關係，走著走著，就變成他們。」\n下一站，是{ta}要下車的地方。`,
    choices: [
      C('「我們不會變成那樣的。」', ['promise'], 0.05, {
        warm: ['{n}看著你，眼睛有點濕：「你說的喔。」\n門開了。{ta}沒有下車，多坐了一站。', { spark: 6, trust: 4 }],
        mixed: ['{n}笑了笑：「嗯。」\n但你看得出來，{ta}並沒有被說服。', { strain: 4 }],
        cold: ['「你又不知道。」{n}說。\n門開了。{ta}下了車，沒有回頭。', { trust: -6 }],
      }, { memo: '你說過我們不會變成那樣' }),
      C('「你不用現在就想那麼遠。我們先好好過今天。」', ['patience', 'steady'], 0.15, {
        warm: ['{n}很慢、很慢地點頭。\n然後把頭靠在你肩膀上。坐過了兩站，誰都沒有說。', { spark: 8, trust: 12 }],
        mixed: ['「今天嗎。」{n}重複了一次，好像在試這兩個字的重量。', { trust: 5 }],
        cold: ['「說得很簡單。」{ta}說。', {}],
      }),
      C('也說起你自己家裡的事', ['care', 'steady'], 0.1, {
        warm: ['你說完，{n}握住了你的手。\n「原來大家的家，都不是樣品屋。」', { spark: 6, trust: 10 }],
        mixed: ['{n}認真聽著。下車前說：「謝謝你也跟我說。」', { trust: 4 }],
        cold: ['{n}點點頭，好像有點累了。', {}],
      }, { kind: 'say' }),
    ],
  },
  {
    id: 'chuan_roof',
    title: '頂樓',
    who: 'chuan',
    prio: 80,
    gap: 1,
    when: closeWhen('chuan'),
    place: '{n}家公寓的頂樓',
    light: '城市的光，像一整片忘了關的電視',
    scene: 'rooftop',
    time: '凌晨一點',
    text: () =>
      `{n}帶你爬上{ta}家頂樓，說這裡是全市最好看的地方。\n你們坐在水塔旁邊，看著底下的車一台一台開過去。\n「跟你說一件事。」{ta}說，「我很討厭被問『你在哪』。」\n{ta}笑了一下，好像在開玩笑，可是沒有看你。\n「以前有人一天問我十幾次。久了，我連下樓買個飲料都要報備。」`,
    look: () => '{ta}一直在轉手上那個打火機，始終沒有點。',
    choices: [
      C('「好，我不問。但你要記得回來。」', ['space', 'honest'], 0.15, {
        warm: ['{n}轉過頭看你，看了很久。\n「……你這個人，」{ta}說，「很危險。」\n「哪裡危險？」\n「會讓人想回來。」', { spark: 12, trust: 12 }],
        mixed: ['{n}點了點頭：「記得了。」', { spark: 5, trust: 5 }],
        cold: ['「嗯。」{ta}站起來，說風太大了。', {}],
      }, { memo: '你說過不會問我在哪' }),
      C('「那如果我想你了呢？也不能問嗎？」', ['honest', 'humor'], 0.1, {
        warm: ['{n}笑了：「想我，可以說『我想你』。不用問我在哪。」', { spark: 10, trust: 4 }],
        mixed: ['{n}想了想：「那你就說。」', { spark: 4 }],
        cold: ['{n}沒有回答，只是又轉了一下打火機。', { trust: -4 }],
      }, { kind: 'say' }),
      C('開玩笑：「那我在你手機裝個定位好了。」', ['control', 'jealous'], 0, {
        warm: ['{n}笑了，但笑得有點勉強。', { spark: 2 }],
        mixed: ['{n}的笑停了一秒：「……這個不好笑。」', { spark: -6, trust: -6 }],
        cold: ['{n}站起來，把打火機收進口袋：「我送你下樓。」\n那天之後，{ta}有一個禮拜沒有約你。', { spark: -12, trust: -12 }],
      }),
    ],
  },
  {
    id: 'chuan_ex',
    title: '窗邊的那個人',
    who: 'chuan',
    prio: 80,
    gap: 1.5,
    when: closeWhen('chuan', 'chuan_roof'),
    place: '午後的巷口咖啡店',
    light: '陽光切過窗邊那張桌子',
    scene: 'cafe',
    time: '下午',
    text: () =>
      `你去店裡找{n}。窗邊坐著一個人，已經坐了三個小時。\n{n}在吧台後面，一次都沒有往那裡看。可是{ta}今天打翻了兩杯牛奶。\n那個人走的時候，在桌上留了一張紙條。{n}把它揉成一團丟進垃圾桶，又撿了回來。`,
    choices: [
      C('直接問：「那是誰？」', ['honest'], 0.1, {
        warm: ['{n}沉默了一下：「以前的人。就是每天問我在哪的那個。」\n「謝謝你直接問我，」{ta}說，「而不是自己猜。」', { trust: 12, spark: 6 }],
        mixed: ['「以前的朋友。」{n}說。\n你知道{ta}沒有說謊，只是沒有說完。', { trust: 3 }],
        cold: ['「沒有誰。」{ta}擦著吧台，同一個地方擦了很多次。', { trust: -3 }],
      }, { kind: 'say' }),
      C('假裝沒看到，點一杯「前任」', ['humor', 'space'], 0.05, {
        warm: ['{n}笑出來：「你這個人。」\n然後在你的杯子旁邊放了一塊蛋糕，不收錢。', { spark: 6 }],
        mixed: ['你喝完了那杯很酸的咖啡。你們都沒有提。', {}],
        cold: ['{n}很安靜。那張紙條，一直在{ta}的圍裙口袋裡。', { spark: -3 }],
      }, { kind: 'swallow' }),
      C('晚上傳一段很長的訊息，說你其實很在意', ['honest'], 0.05, {
        warm: ['{n}直接打電話來：「你在意喔？」\n「在意。」\n電話那頭安靜了很久。「……我也在意你。」', { trust: 10, spark: 10 }],
        mixed: ['{n}回：「不用在意。已經結束很久了。」', { trust: 3 }],
        cold: ['「你不要想太多。」{n}說。\n這句話讓你想得更多。', { trust: -6 }],
      }, { kind: 'say' }),
    ],
  },
  {
    id: 'ning_dawn',
    title: '大夜班之後',
    who: 'ning',
    prio: 80,
    gap: 1,
    when: closeWhen('ning'),
    place: '急診室門口',
    light: '早上七點，天剛亮，救護車的燈還在轉',
    scene: 'hospital',
    time: '清晨',
    text: () =>
      `{n}下大夜班。你拎著兩杯豆漿，在急診室門口等。\n{ta}走出來的時候，口罩還沒拿下來，眼睛紅紅的。\n「今天走了一個阿伯。」{ta}說，聲音很平，「他太太一直跟我說謝謝。我做了什麼值得被謝謝的？」\n{ta}接過豆漿，沒有喝，就這樣捧著取暖。`,
    choices: [
      C('什麼都不說，陪{ta}坐在路邊，等{ta}喝完', ['steady', 'care'], 0.15, {
        warm: ['你們坐在路邊。{n}喝了半杯，突然哭了。\n哭完，{ta}吸了吸鼻子：「好了。我可以回家睡覺了。」\n「謝謝你等我。」', { spark: 10, trust: 12 }],
        mixed: ['{n}慢慢把豆漿喝完：「謝謝。我回去睡了。」\n{ta}說「謝謝」的語氣，跟那個阿伯的太太很像。', { trust: 6 }],
        cold: ['「我想自己走一走。」{n}說。', {}],
      }),
      C('「你太拼了，要不要請幾天假？」', ['push', 'self'], 0, {
        warm: ['「請假誰來顧？」{n}笑了，「但謝謝你這樣說。」', { spark: 3 }],
        mixed: ['「大家都很拼啊。」{ta}說，好像沒有聽見你。', {}],
        cold: ['「你不懂。」{n}說，「我不是想聽建議。」', { trust: -6 }],
      }),
      C('講一個很蠢的笑話，想讓{ta}笑', ['joke'], 0.02, {
        warm: ['{n}愣了一下，然後笑到嗆到。「你好爛。」{ta}說，可是一直在笑。', { spark: 6 }],
        mixed: ['{n}很禮貌地笑了一下。', {}],
        cold: ['「……我現在笑不出來。」', { spark: -6 }],
      }),
    ],
  },
  {
    id: 'ning_mother',
    title: '七樓',
    who: 'ning',
    prio: 80,
    gap: 1.5,
    when: closeWhen('ning', 'ning_dawn'),
    place: '醫院七樓的走廊',
    light: '日光燈很白，空氣裡有消毒水的味道',
    scene: 'hospital',
    time: '晚上',
    text: () =>
      `{n}第一次跟你說，{ta}媽媽住在這間醫院的七樓，已經三個月了。\n「我上班在一樓，下班就上七樓。」{ta}笑著說，「很方便吧。」\n「我哥在國外，爸爸很早就走了。所以，就是我。」\n{ta}說「就是我」的時候，語氣像在說今天天氣很好。`,
    look: () => '{ta}的手機桌布，是一張排得密密麻麻的輪班表。',
    choices: [
      C('「下次，我陪你上七樓。」', ['care', 'steady'], 0.15, {
        warm: ['{n}看著你，很久沒有說話。\n「你不用這樣。」\n「我知道。我想。」\n{ta}低下頭，肩膀抖了一下。', { trust: 14, spark: 8 }],
        mixed: ['「謝謝，不用啦。」{n}說。\n但那天晚上，{ta}傳了一張媽媽在病床上比讚的照片給你。', { trust: 6 }],
        cold: ['「真的不用。」{ta}說，「這是我的事。」', {}],
      }, { memo: '你說過要陪我上七樓', kind: 'say' }),
      C('「那你呢？誰來照顧你？」', ['care', 'specific'], 0.12, {
        warm: ['{n}愣住了。好像這個問題，從來沒有人問過。\n「……我不知道。」{ta}說，「應該是我自己吧。」\n「那以後，多一個人。」', { trust: 10, spark: 10 }],
        mixed: ['「我很好啊。」{n}說得很快，快得像反射動作。', { trust: 4 }],
        cold: ['「不要這樣問。」{ta}說，「我會撐不住。」', { strain: 4 }],
      }, { kind: 'say' }),
      C('「你也要為自己活一點啊。」', ['self'], 0, {
        warm: ['{n}笑了：「說得好像很簡單。」', { spark: 2 }],
        mixed: ['{n}沒有回答。', {}],
        cold: ['「你是說，我媽是我的負擔嗎？」{n}的聲音變了。', { spark: -6, trust: -6 }],
      }),
    ],
  },
];

// ───────────────────────── 說出口 ─────────────────────────
const CONFESS_SET: Record<string, string> = {
  mu: '畫室的燈關了，只剩窗外的路燈。{n}在收拾畫具，背對著你。\n「你今天……」{ta}說，沒有轉過來，「要不要待晚一點？」',
  an: '送{n}到家樓下。{ta}拿出鑰匙，又放回包包裡。\n「我們這樣，」{ta}說，「算什麼？」\n問完，{ta}好像就後悔了。',
  chuan: '鐵門拉下一半，店裡只剩你們兩個人。{n}在洗最後一個杯子。\n「欸。」{ta}說，「我不喜歡猜。你也不喜歡吧？」',
  ning: '凌晨的醫院長椅。{n}剛從七樓下來，靠在你身上，眼睛閉著。\n「如果我睡著了，你就叫醒我。」{ta}說，「我怕我會習慣，有人在旁邊。」',
};
const YES: Record<string, string> = {
  mu: '{n}放下畫筆，轉過來，看了你很久。\n「我很麻煩喔。」{ta}說，「我什麼事都不跟人說。」\n「那我們慢慢來。」\n{ta}走過來，把額頭靠在你的肩膀上。顏料的味道，很好聞。',
  an: '{n}深吸了一口氣，好像要跳進很冷的水裡。\n「好。」{ta}說，「但你要答應我，如果有一天不喜歡了，要直接跟我說。」\n「我答應你。」\n{ta}終於把鑰匙插進門裡，又回頭，抱了你一下。',
  chuan: '{n}把杯子放下，擦了擦手。\n「好啊。」{ta}說，像是在答應一起去吃宵夜。\n可是走過來牽你的時候，{ta}的手在抖。',
  ning: '{n}沒有睜開眼睛。\n「好。」{ta}說，「那你就不要走。」\n你們在長椅上坐到天亮，看著護理站的燈一盞一盞換班。',
};
const NO: Record<string, string> = {
  mu: '{n}沉默了很久。「我現在……沒辦法讓任何人走進來。」\n「不是你的問題。」{ta}說。\n你知道這句話是真的。也知道它一點用都沒有。',
  an: '{n}的眼睛紅了：「對不起。我好像……還沒準備好。」\n「我怕我會毀掉它。」\n門關上了。你站在樓下，看著那一層的燈亮起來。',
  chuan: '{n}笑了一下，笑得有點抱歉：「我很喜歡現在這樣。我怕一變成『在一起』，我就會想逃。」\n你點點頭，說你懂。其實你不太懂。',
  ning: '{n}坐直了身體：「我現在沒有辦法。我媽……我連自己都顧不好。」\n「對不起。」{ta}說，「你值得一個有時間的人。」',
};

const CONFESS: EventDef[] = [
  {
    id: 'confess',
    title: '說出口之前',
    who: 'any',
    prio: 82,
    once: false,
    gap: 1,
    fork: true,
    when: (x) => x.p.stage === 'close' && !x.p.confessed && single(x) && !!x.s.done[by(x, { mu: 'mu_silent', an: 'an_parents', chuan: 'chuan_ex', ning: 'ning_mother' })!] && !x.s.done[`confess_${x.p.id}`],
    place: (x) => by(x, { mu: '關了燈的畫室', an: '{n}家樓下', chuan: '打烊後的咖啡店', ning: '凌晨的醫院長椅' })!,
    light: '這是那種，一輩子都會記得的時刻',
    scene: 'night',
    time: '夜裡',
    text: (x) => CONFESS_SET[x.p.id] + '\n\n你知道，這一刻說什麼，都會被記很久。',
    choices: [
      {
        label: '「我喜歡你。我想試試看，跟你一起。」',
        kind: 'say',
        run: (x) => {
          x.s.done[`confess_${x.p.id}`] = 1;
          x.p.confessed = true;
          const h = x.p.heart;
          const chance = (h.spark * 0.6 + h.trust * 0.4 - 30) / 50;
          if (x.rng.chance(clamp(chance, 0.08, 0.92) as number)) {
            stage(x, 'together');
            fx(x, { spark: 8, trust: 8, invest: 15 });
            return YES[x.p.id];
          }
          stage(x, 'met');
          fx(x, { spark: -8 });
          x.s.flags[`rejected_${x.p.id}`] = 1;
          return NO[x.p.id];
        },
      },
      {
        label: '「你覺得呢？」把問題交回給{ta}',
        run: (x) => {
          x.s.done[`confess_${x.p.id}`] = 1;
          const r = react(x, 0.05, ['vague']);
          if (r === 'warm') {
            x.p.confessed = true;
            stage(x, 'together');
            fx(x, { spark: 4, invest: 10 });
            return '{n}瞪了你一眼：「你很狡猾。」\n然後還是先說了：「我喜歡你啦。可以了吧。」\n你笑了。{ta}也笑了。';
          }
          fx(x, { spark: -4, trust: -2 });
          // 沒說破的話，還留著一點餘溫：{ta}可能會自己再來一次
          if (x.p.heart.spark >= 40 && !x.s.done[`confess_them_${x.p.id}`]) schedule(x, 3 + x.rng.int(0, 2), 'they_confess');
          return r === 'mixed' ? '{n}看著你，等了一下。\n「……我也不知道。」{ta}說。\n你們都在等對方先說。那天晚上，誰都沒有說。' : '「我覺得你不想說。」{n}說完，就安靜了。';
        },
      },
      {
        label: '「我們現在這樣，很好啊。」',
        kind: 'swallow',
        run: (x) => {
          x.s.done[`confess_${x.p.id}`] = 1;
          x.s.flags[`unsaid_${x.p.id}`] = 1;
          fx(x, { spark: -5 });
          if (x.p.heart.spark >= 50 && x.rng.chance(0.6)) schedule(x, 5 + x.rng.int(0, 3), 'they_confess');
          return '{n}點點頭，笑得很用力：「對啊。很好。」\n回家的路上，你一直在想，剛剛那句話，到底是說給誰聽的。';
        },
      },
    ],
  },
  {
    id: 'they_confess',
    title: '{ta}先說了',
    who: 'any',
    prio: 0,
    forced: true,
    when: (x) => x.p.stage === 'close' && single(x),
    place: '你家樓下的路燈',
    light: '風很大，{ta}的頭髮一直被吹亂',
    scene: 'street',
    time: '晚上',
    text: () => '{n}約你出來，說有話要說。\n「我想了很久。」{ta}說，「我不想再等你開口了。」\n「我喜歡你。」\n{ta}說完，手插在口袋裡，在發抖。',
    choices: [
      { label: '「我也是。早就是了。」', kind: 'say', run: (x) => (x.p.confessed = true, stage(x, 'together'), fx(x, { spark: 10, trust: 10, invest: 15 }), '{n}整個人鬆了下來，蹲在地上，把臉埋進手裡。\n「嚇死我了。」{ta}說，「我還以為你會說不要。」') },
      { label: '「可以……讓我想一想嗎？」', run: (x) => (fx(x, { spark: -6 }), schedule(x, 2, 'they_move_on'), '「好。」{n}說，「我等你。」\n可是你們都知道，等待是有期限的。') },
      { label: '「對不起。我一直把你當很重要的朋友。」', kind: 'leave', run: (x) => (stage(x, 'met'), fx(x, { spark: -15 }), x.s.flags[`declined_${x.p.id}`] = 1, '{n}點點頭，笑了一下：「好。至少我說了。」\n{ta}走得很快。你站在路燈下，覺得自己好像拒絕了某個版本的人生。') },
    ],
  },
  {
    id: 'they_move_on',
    title: '{ta}有了別人',
    who: 'any',
    prio: 0,
    forced: true,
    when: (x) => x.p.stage === 'close' && !isTogether(x.p),
    place: '手機螢幕上的限時動態',
    light: '你滑過去，又滑回來',
    scene: 'room',
    time: '深夜',
    text: () => '你在{n}的限時動態裡，看見一隻不是{ta}的手。\n兩杯飲料，一張你沒去過的桌子。\n後來你才知道，那個人在{ta}最需要的時候，先開了口。',
    choices: [
      { label: '傳一句：「看起來很幸福。真心的。」', kind: 'leave', run: (x) => (stage(x, 'gone'), x.p.endReason = '錯過了', x.s.flags.missed = 1, '{n}回了一個笑臉，和一句「謝謝你」。\n你看著那三個字，突然很想知道，如果那時候你先說了，現在會不會不一樣。') },
      { label: '打了一段很長的話，最後全部刪掉', kind: 'swallow', run: (x) => (stage(x, 'gone'), x.p.endReason = '錯過了', x.s.flags.missed = 1, x.s.flags[`unsaid_${x.p.id}`] = 1, '你刪得很慢，一個字一個字。\n最後剩下一個「我」，你看了很久，也刪掉了。') },
      { label: '「其實我一直想跟你說……」傳出去了', kind: 'say', run: (x) => (stage(x, 'gone'), x.p.endReason = '錯過了', x.s.flags.missed = 1, x.p.memory.push('你最後還是說了'), '過了一個小時，{n}回：「我知道。我等過你。」\n「謝謝你最後還是說了。」\n你把手機蓋在床上，很久都沒有翻過來。') },
    ],
  },
];

// ───────────────────────── 在一起之後 ─────────────────────────
const RHYTHM: Record<string, string> = {
  mu: '{n}習慣趕稿到天亮，中午才醒。你出門上班的時候，{ta}剛睡著。',
  an: '{n}每天加班到十點，回家只想安靜地洗澡、滑手機、睡覺。',
  chuan: '{n}的店週末最忙，你只有週末有空。你們已經三個禮拜沒有一起吃過一頓晚餐。',
  ning: '{n}輪三班，這週大夜，下週小夜。你們的行事曆，像兩張對不起來的拼圖。',
};
const TOGETHER: EventDef[] = [
  {
    id: 't_sink',
    title: '水槽裡的碗',
    who: 'partner',
    prio: 70,
    gap: 3,
    when: (x) => togetherFor(x) >= 2,
    place: '你們常待的那間小套房',
    light: '廚房的燈有點暗，水龍頭在滴水',
    scene: 'kitchen',
    time: '下班後',
    text: () => '在一起的第四個月。\n你下班回到家，水槽裡又堆了三天的碗。{n}在沙發上，戴著耳機。\n這是這個月的第四次。\n你站在水槽前面，水開了，又關掉。',
    choices: [
      C('「我們可以談一下家事怎麼分嗎？我有點累了。」', ['honest', 'steady'], 0.08, {
        warm: ['{n}拿下耳機，看了看水槽，又看了看你。\n「對不起，我真的沒注意到。」{ta}說，「我們排一個表？你不要再一個人默默做了。」', { trust: 8, fit: 6 }],
        mixed: ['「好啊。」{n}說。第二天碗洗了。第三天，又開始堆。', { fit: 2 }],
        cold: ['「你不能好好講嗎？」{n}皺眉，「我今天也很累。」', { strain: 6 }],
      }, { kind: 'say' }),
      C('自己洗掉，什麼都不說', [], 0.1, {
        warm: ['「你人真好。」{n}從背後抱住你。\n你笑了一下。那一刻你覺得沒關係。\n下一次，你也覺得沒關係。', { spark: 2 }],
        mixed: ['你洗完碗，擦乾手，坐到{n}旁邊。{ta}沒有發現任何事。', {}],
        cold: ['你洗完碗，擦乾手，坐到{n}旁邊。{ta}沒有發現任何事。', {}],
      }, { kind: 'swallow' }),
      C('把碗留在那裡，也戴上耳機', [], -0.1, {
        warm: ['過了一個小時，你聽見水聲。{n}在洗碗，還哼著歌。\n你不知道這算贏還是輸。', {}],
        mixed: ['碗在水槽裡待了一個禮拜。你們誰都沒有提。', { strain: 6 }],
        cold: ['碗在水槽裡待了一個禮拜。你們誰都沒有提。', { strain: 8, trust: -4 }],
      }),
    ],
  },
  {
    id: 't_rhythm',
    title: '兩種時差',
    who: 'partner',
    prio: 70,
    gap: 3,
    when: (x) => togetherFor(x) >= 5,
    place: '凌晨的客廳',
    light: '只有冰箱的燈和手機的光',
    scene: 'room',
    time: '凌晨',
    text: (x) => `${RHYTHM[x.p.id]}\n你們在同一個屋簷下，卻常常像在兩個時區。\n今天是你們的紀念日。你等到凌晨一點，{n}傳訊息：「抱歉，今天走不開。」`,
    choices: [
      C('「我們每週固定留一個晚上給彼此，好嗎？不管多忙。」', ['steady', 'honest'], 0.08, {
        warm: ['{n}隔天帶著一個蛋糕回家，上面插著一根歪掉的蠟燭。\n「星期三。」{ta}說，「以後星期三是我們的。」', { trust: 8, fit: 8 }],
        mixed: ['你們約好了星期三。第一個月守住了。第二個月，取消了兩次。', { fit: 3 }],
        cold: ['「我盡量。」{n}說。你知道「盡量」的意思。', { strain: 4 }],
      }, { kind: 'say' }),
      C('調整自己的作息配合{ta}', [], 0.05, {
        warm: ['你開始熬夜等{ta}。{n}很開心，每天都抱著你說謝謝。\n你的黑眼圈越來越重。', { spark: 4, fit: 2 }, undefined],
        mixed: ['你開始熬夜等{ta}。有時候等到了，有時候沒有。', {}],
        cold: ['你開始熬夜等{ta}。{n}說：「你不用這樣啦。」語氣裡有一點壓力。', { strain: 4 }],
      }, { kind: 'swallow', after: (x) => fx(x, { self: -6 }) }),
      C('各過各的，反正大家都有自己的生活', ['space'], 0, {
        warm: ['你開始一個人去看電影、一個人吃宵夜。\n意外地，你過得不錯。{n}也是。', { fit: 2 }],
        mixed: ['你們有各自的生活了。重疊的部分，越來越少。', { spark: -6 }],
        cold: ['有一天你發現，你已經想不起來，上一次跟{n}好好說話是什麼時候。', { spark: -10, strain: 4 }],
      }, { kind: 'self' }),
    ],
  },
  {
    id: 't_family',
    title: '見家長',
    who: 'partner',
    prio: 70,
    gap: 3,
    when: (x) => togetherFor(x) >= 7,
    place: '你爸媽家的餐桌',
    light: '電視開著，沒有人在看',
    scene: 'home',
    time: '週日晚餐',
    text: (x) =>
      `你第一次帶{n}回家吃飯。\n媽媽很熱情，夾了一整碗菜給{ta}。然後，在大家都安靜下來的時候，她問：\n${by(x, { mu: '「畫畫……能養家嗎？」', an: '「你們銀行，穩定嗎？以後打算在哪裡買房子？」', chuan: '「開咖啡店很辛苦喔，賺得到錢嗎？」', ning: '「護理師很好，很會照顧人。以後我們老了也有人照顧。」' })}\n{n}的筷子停了一下。`,
    choices: [
      C('當場替{ta}說話：「媽，{ta}做的事很重要。」', ['respect', 'specific'], 0.1, {
        warm: ['飯桌安靜了兩秒。媽媽笑了笑，換了話題。\n回家的路上，{n}一直牽著你的手，牽得很緊。', { trust: 12, spark: 4 }],
        mixed: ['媽媽說「我又沒說什麼」。氣氛有點僵。\n回家路上，{n}說：「謝謝你。不過你不用為我跟你媽吵。」', { trust: 6 }],
        cold: ['媽媽的臉沉下來。那頓飯剩下的時間，沒有人再說話。\n{n}說：「是不是我讓你為難了？」', { strain: 6, trust: 2 }],
      }, { kind: 'say' }),
      C('笑著打圓場，換一個話題', [], 0.02, {
        warm: ['{n}也跟著笑了，很配合地聊起別的事。\n只是那天晚上，{ta}比平常安靜。', {}],
        mixed: ['飯吃完了。{n}一路上都在看窗外。', { trust: -4 }],
        cold: ['回家路上，{n}說：「你剛剛為什麼不講話？」\n你說：「那是我媽啊。」\n{ta}沒有再說什麼。', { trust: -8, strain: 6 }],
      }, { kind: 'swallow' }),
      C('事後私下問{ta}：「剛剛那句話，你還好嗎？」', ['care', 'specific'], 0.08, {
        warm: ['{n}愣了一下，然後說：「其實有點難過。謝謝你有發現。」\n{ta}把頭靠在車窗上，很久，才說：「你媽很愛你。我知道的。」', { trust: 10 }],
        mixed: ['「我沒事啦。」{n}說。可是{ta}握著你的手，握了整趟車程。', { trust: 4 }],
        cold: ['「現在問有什麼用？」{n}說。', { strain: 4 }],
      }),
    ],
  },
  {
    id: 'mu_debt',
    title: '借據',
    who: 'mu',
    prio: 72,
    gap: 3,
    when: (x) => isTogether(x.p) && togetherFor(x) >= 9,
    place: '畫室的鐵門外',
    light: '樓梯間的燈壞了，只有手機的光',
    scene: 'studio',
    time: '晚上',
    text: (x) =>
      `你去畫室找{n}，在門口聽見{ta}在講電話。\n「我說了我會還。每個月都在還。不要再去找我媽了。」\n你推開門。{ta}掛掉電話，看見你，整個人僵住。\n桌上攤著一張借據。上面的數字，比你一年的薪水還多。\n${x.s.flags.mu_dad ? '你想起那張翻過去的畫。那個站在鐵門前的背影。' : '你突然明白了，那三天沒有回音的原因。'}`,
    look: () => '{ta}把借據翻過去，跟那張畫一樣。',
    choices: [
      C('「我可以先借你一些。我們一起想辦法。」', ['money', 'pity'], 0.05, {
        warm: ['{n}看著你，很久很久。\n「我不要你的錢。」{ta}說，「但是……謝謝你說『我們』。」', { trust: 6, spark: 2 }],
        mixed: ['「不用。」{n}說，「這是我家的事。」\n{ta}的聲音很穩，穩得像一道牆。', { strain: 6 }],
        cold: ['「我就是怕這樣。」{n}的聲音在抖，「我就是不想變成你的負擔，才一直不說的。」', { trust: -8, strain: 10 }],
      }),
      C('「我不會插手。但我想知道發生了什麼。」', ['respect', 'specific', 'space'], 0.15, {
        warm: ['{n}在地板上坐下來，背靠著牆。\n那天晚上，{ta}把爸爸的店、那筆債、這十年，全部說了出來。\n說完，{ta}像是很累，又像是很輕。「我第一次跟人說完整。」', { trust: 16, spark: 6 }],
        mixed: ['{n}說了一些，留了一些。\n你知道那些留下來的，需要更久的時間。', { trust: 6 }],
        cold: ['「你知道了又能怎樣？」{n}說，「拜託你，就當沒看到。」', { strain: 6 }],
      }, { kind: 'say' }),
      C('「你為什麼要瞞我？我們不是在一起嗎？」', ['push'], -0.05, {
        warm: ['{n}低下頭：「對不起。我怕你會走。」\n你們抱在一起，很久都沒有說話。', { trust: 4 }],
        mixed: ['「因為我知道你會這樣問。」{n}說。', { trust: -6, strain: 6 }],
        cold: ['「你看，」{n}笑了，笑得很難看，「這就是我不說的原因。」', { trust: -12, strain: 12 }],
      }, { kind: 'say' }),
    ],
  },
  {
    id: 'an_offer',
    title: '新加坡',
    who: 'an',
    prio: 72,
    gap: 3,
    when: (x) => isTogether(x.p) && togetherFor(x) >= 9,
    place: '你們常去的那間拉麵店',
    light: '湯的熱氣讓眼鏡起霧',
    scene: 'store',
    time: '晚上',
    text: () =>
      `{n}把筷子放下：「公司問我要不要外派新加坡，兩年。」\n「我還沒答應。」{ta}很快地說，「我想先問你。」\n{ta}的眼睛很亮。你很少看見{ta}這樣。\n可是，{ta}的手在桌子底下，一直在摳指甲。`,
    choices: [
      C('「去吧。兩年而已，我們可以的。」', ['steady', 'patience'], 0.1, {
        warm: ['{n}的眼淚掉進湯裡。\n「你知道嗎，」{ta}說，「我以為你會叫我不要去。我連要怎麼放棄都想好了。」', { trust: 12, fit: 4 }, undefined],
        mixed: ['「真的嗎？」{n}問了三次。你說了三次真的。\n第四次，你自己也不太確定了。', { trust: 4, strain: 4 }],
        cold: ['「你答應得好快。」{n}說，「你是不是……覺得我走了也沒關係？」', { trust: -6, strain: 6 }],
      }, { after: (x) => (x.s.flags.distance = 1) }),
      C('「那我跟你去。我的工作，我再想辦法。」', ['promise'], 0.05, {
        warm: ['{n}愣住了：「你確定？」\n你點頭。{ta}抱住你，抱得很緊。\n只是你自己知道，你辭職信寫了三次才送出去。', { spark: 8, invest: 10 }],
        mixed: ['{n}看著你，表情很複雜：「我不想要你為了我放棄什麼。我會很有壓力。」', { strain: 8 }],
        cold: ['「不要。」{n}說，「你這樣，我會覺得我欠你一輩子。」', { strain: 12, trust: -4 }],
      }, { kind: 'swallow', after: (x) => fx(x, { self: -12 }) }),
      C('「你一定要去嗎？」', ['push'], -0.02, {
        warm: ['{n}看著你，慢慢地點頭：「我想去。但我更想知道，你真正的想法。」\n那天晚上，你們第一次好好吵了一架，也好好地說完了。', { trust: 6 }],
        mixed: ['「……我不知道。」{n}說，眼睛裡的光暗了一點。', { spark: -6 }],
        cold: ['{n}低下頭：「好，我不去。」\n那兩年，{ta}常常在半夜看著新加坡的天氣預報。', { strain: 14, spark: -8 }],
      }, { kind: 'say' }),
    ],
  },
  {
    id: 'chuan_trip',
    title: '三個月',
    who: 'chuan',
    prio: 72,
    gap: 3,
    when: (x) => isTogether(x.p) && togetherFor(x) >= 9,
    place: '咖啡店打烊後的吧台',
    light: '{n}在擦一台很舊的磨豆機',
    scene: 'cafe',
    time: '深夜',
    text: () =>
      `「我想去越南的咖啡園待三個月。」{n}說，眼睛沒有離開磨豆機，「學烘豆。一個人。」\n「店先收起來。等我回來，再開一間真正屬於我的。」\n{ta}終於抬頭看你，好像在等一個判決。`,
    choices: [
      C('「去吧。回來的時候，第一杯給我。」', ['space', 'honest'], 0.15, {
        warm: ['{n}放下抹布，從吧台後面繞出來，抱住你。\n「你知道嗎，」{ta}在你耳邊說，「你是第一個沒有問我『那我們呢』的人。」', { trust: 14, spark: 8 }],
        mixed: ['「真的？」{n}笑了，「那我每天傳一張照片給你。不是報備，是我想傳。」', { trust: 8 }],
        cold: ['「……你好像一點都不會捨不得。」{n}說。你不知道該怎麼回答。', { spark: -4 }],
      }),
      C('「可以每天跟我報個平安嗎？我會擔心。」', ['control'], 0, {
        warm: ['{n}想了一下：「我每天傳一張照片給你。但不要問我在哪，好嗎？」', { trust: 2 }],
        mixed: ['「……好。」{n}說。可是那個「好」，說得很慢。', { trust: -6, strain: 6 }],
        cold: ['{n}的表情變了：「你跟以前那個人，說了一模一樣的話。」', { trust: -14, strain: 10 }],
      }),
      C('「那我們呢？三個月，你有想過我嗎？」', ['honest'], 0.05, {
        warm: ['「有。」{n}說，「我就是想了很久，才敢跟你說。」\n「等我回來，我想跟你一起開那間店。」', { trust: 8, invest: 10 }],
        mixed: ['{n}沉默了：「我有想過。只是……我也需要想我自己。」', { strain: 4 }],
        cold: ['「你看，」{n}說，「我就知道會變成這樣。」', { strain: 10, spark: -6 }],
      }, { kind: 'say' }),
    ],
  },
  {
    id: 'ning_home',
    title: '回花蓮',
    who: 'ning',
    prio: 72,
    gap: 3,
    when: (x) => isTogether(x.p) && togetherFor(x) >= 9,
    place: '{n}的房間，地上有一個打開的行李箱',
    light: '窗簾沒拉，外面在下雨',
    scene: 'room',
    time: '晚上',
    text: () =>
      `{n}的媽媽出院了，但醫生說，接下來需要人長期照顧。\n「我決定回花蓮。」{n}說，一邊把衣服摺進行李箱，「醫院那邊我已經遞辭呈了。」\n「你不用跟我回去。」{ta}說得很快，好像怕說慢了就會說不出口，「你的人生在這裡。」`,
    look: () => '{ta}摺同一件衣服，摺了三次。',
    choices: [
      C('「我跟你回去。」', ['care', 'steady'], 0.1, {
        warm: ['{n}停下來，看著你，眼淚一直掉。\n「你會後悔的。」\n「也許。」你說，「但我不想後悔沒有去。」', { trust: 14, spark: 6, invest: 10 }],
        mixed: ['{n}抱住你：「謝謝。可是你要答應我，如果你不快樂，就要說。」', { trust: 8 }],
        cold: ['「不要。」{n}說，「我已經在照顧一個人了。我沒有辦法再擔心你在那裡不快樂。」', { strain: 8 }],
      }, { after: (x) => fx(x, { self: -10 }) }),
      C('「我們遠距。每個週末，我去找你。」', ['steady', 'specific'], 0.08, {
        warm: ['{n}笑了，第一次在這件事上笑出來：「每個週末喔？火車票很貴喔。」\n「那我們一起存。」', { trust: 10, fit: 4 }],
        mixed: ['「好。」{n}說。你們都知道，遠距是一個很溫柔的詞，也是一個很難的詞。', { trust: 4, strain: 4 }],
        cold: ['「你會累的。」{n}說，「我不想看你累。」', { strain: 6 }],
      }, { after: (x) => (x.s.flags.distance = 1) }),
      C('「你可以先為自己想一次嗎？就一次。」', ['self', 'push'], 0, {
        warm: ['{n}坐在行李箱旁邊，很久沒有說話。\n「我不知道怎麼為自己想。」{ta}說，「你可以教我嗎？」', { trust: 8 }],
        mixed: ['「那是我媽。」{n}說。只有這四個字。', { strain: 6 }],
        cold: ['「你不懂。」{n}說，「你從來不用選。」', { trust: -10, strain: 10 }],
      }, { kind: 'say' }),
    ],
  },
  {
    id: 't_move_in',
    title: '一把鑰匙',
    who: 'partner',
    prio: 71,
    gap: 4,
    fork: true,
    when: (x) => x.p.stage === 'together' && togetherFor(x) >= 14,
    place: '{n}的書桌前',
    light: '窗外有人在練鋼琴，一直彈錯同一個音',
    scene: 'home',
    time: '星期天下午',
    text: (x) =>
      x.p.heart.strain < 45
        ? '{n}把一把鑰匙放在桌上，推到你面前。\n「我的租約下個月到期。」{ta}說，「我在想……我們要不要一起住？」\n樓上的鋼琴又彈錯了。你們都笑了，然後安靜下來，等你回答。'
        : '{n}坐在你對面，很久都沒有說話。桌上那杯咖啡，已經冷了。\n「我們好像……卡住了。」{ta}說，「我不知道是我們累了，還是我們本來就不一樣。」\n樓上的鋼琴，一直彈錯同一個音。',
    choices: [
      {
        label: (x) => (x.p.heart.strain < 45 ? '拿起鑰匙：「好。」' : '「我不想放棄。我們再試一次，好好試。」'),
        kind: 'stay',
        run: (x) => {
          const ok = x.p.heart.strain < 45;
          stage(x, 'living');
          fx(x, ok ? { trust: 6, invest: 10, spark: 4 } : { strain: -12, trust: 4 });
          return ok ? '搬家那天，你們吵了三次架，笑了大概三十次。\n第一個晚上，{n}在你旁邊睡著了。\n原來「家」，是另一個人在黑暗裡的呼吸聲。' : '你們決定再試一次。\n你們開始每週散步一次，不帶手機。有幾次，你們走著走著，就笑了。';
        },
      },
      {
        label: '「我很喜歡現在這樣。可以……再等等嗎？」',
        run: (x) => {
          fx(x, { strain: 6, spark: -4 });
          return x.p.heart.strain < 50 ? '{n}把鑰匙收起來：「好，我等你。」\n{ta}說得很輕鬆。你希望那是真的輕鬆。' : '{n}看著你很久：「我好像，一直都在等你。」';
        },
      },
      {
        label: '「我覺得……我們想要的，可能不一樣。」',
        kind: 'leave',
        run: (x) => {
          end(x, 'me', '想要的生活不一樣');
          return '{n}沒有哭。{ta}只是點點頭。\n「我知道。其實，我也知道。」\n那是你們最後一次，坐在同一張桌子的兩邊。';
        },
      },
    ],
  },
  {
    id: 't_marry',
    title: '要不要結婚',
    who: 'partner',
    prio: 70,
    gap: 10,
    fork: true,
    when: (x) => x.p.stage === 'living' && x.s.month - x.p.sinceMonth >= 14,
    place: '你們家的陽台',
    light: '晾著的衣服在風裡晃',
    scene: 'balcony',
    time: '傍晚',
    text: (x) =>
      `同住的第二年。\n${by(x, { mu: '{n}在陽台抽完一根菸，突然說：「我以前覺得，像我這樣的人，不應該結婚。」\n「現在呢？」\n「現在……我想問你。」', an: '{n}在陽台收衣服，收到一半停下來：「我媽說，她再婚的那天，覺得自己終於不害怕了。」\n「我也想不害怕。」{ta}轉過來，「你呢？你想結婚嗎？」', chuan: '{n}靠在陽台的欄杆上：「我一直覺得，結婚就是兩個人互相交出鑰匙。」\n{ta}晃了晃手上的鑰匙圈，上面有你家的。「我好像，已經交出去了。」', ning: '{n}在陽台上講完電話，是花蓮的阿姨。\n「她問我，什麼時候要結婚。」{ta}笑著說，又安靜下來，「我想要一個家，很久了。你知道的。」' })}`,
    choices: [
      { label: '「我們結婚吧。」', kind: 'say', run: (x) => (stage(x, 'married'), fx(x, { trust: 8, invest: 12, spark: 4 }), '那天晚上，你們用兩個啤酒拉環當戒指。\n後來買了真的，但那兩個拉環，一直放在抽屜裡最裡面。') },
      { label: '「我很愛你。但我不確定，我需要一張紙。」', kind: 'self', run: (x) => { const ok = x.p.heart.trust > 60; fx(x, ok ? { trust: 2 } : { strain: 10, spark: -4 }); return ok ? '{n}想了很久，然後笑了：「好。那我們就這樣，一直在一起。」\n你們沒有結婚。但每年的這一天，你們都會去吃同一間餐廳。' : '{n}點點頭，沒有說話。\n那天晚上，你聽見{ta}在浴室裡，水開了很久。'; } },
      { label: '「再給我一點時間，好嗎？」', kind: 'swallow', run: (x) => (fx(x, { strain: 10 }), '「好。」{n}說。\n這是{ta}第二次說「好」了。你沒有注意到，{ta}這次沒有看你。') },
    ],
  },
  {
    id: 'blowup',
    title: '那天，你終於說了',
    who: 'partner',
    prio: 0,
    forced: true,
    when: (x) => isTogether(x.p),
    place: '超市的冷凍櫃前',
    light: '冷氣很強，廣播在放一首過時的情歌',
    scene: 'store',
    time: '週末',
    text: () =>
      '其實只是一件很小的事。\n{n}又買錯了牌子的牛奶。你提醒過三次。\n你站在冷凍櫃前面，突然覺得好累。\n那些你洗掉的碗、你配合的作息、你吞下去的那些「沒關係」，好像一次全部湧了上來。',
    choices: [
      C('把這幾個月真正的需要，一次說清楚', ['honest', 'steady', 'specific'], 0, {
        warm: ['你說了很久。{n}一直聽著，沒有打斷。\n說完，{ta}說：「對不起。我以為你都沒關係。」\n「我也以為。」你說。\n那是你們在一起以來，最難、也最近的一次。', { trust: 10, strain: -20 }],
        mixed: ['你說完了。{n}很安靜：「你為什麼不早點說？」\n你們都很難過。但至少，話說出來了。', { trust: 2, strain: -10 }],
        cold: ['「所以這些都是我的錯？」{n}的聲音提高了。\n冷凍櫃前，你們兩個都說了很多不該說的話。', { trust: -8, strain: 6 }],
      }, { kind: 'say', after: (x) => void (x.me.swallowed = 0) }),
      C('「算了。是我太敏感。」', [], 0, {
        warm: ['{n}鬆了一口氣，牽起你的手：「下次我記得。」\n你笑了一下。你很擅長笑一下。', { strain: 6 }],
        mixed: ['你把牛奶放進推車。回家的路上，誰都沒有說話。', { strain: 12 }],
        cold: ['你把牛奶放進推車。回家的路上，誰都沒有說話。', { strain: 14, spark: -4 }],
      }, { kind: 'swallow' }),
      C('把購物籃放下，一個人走出超市', [], -0.1, {
        warm: ['{n}追出來，在停車場抱住你：「不管是什麼，跟我說。」', { trust: 4, strain: -4 }],
        mixed: ['{n}沒有追出來。你在超市外面站了二十分鐘，最後又走了回去。', { strain: 8, trust: -4 }],
        cold: ['那天晚上，你們睡在床的兩邊，中間像隔了一條河。', { strain: 14, trust: -10 }],
      }, { kind: 'self', after: (x) => void (x.me.swallowed = Math.max(0, x.me.swallowed - 2)) }),
    ],
  },
  {
    id: 'they_end',
    title: '我們談談',
    who: 'partner',
    prio: 0,
    forced: true,
    fork: true,
    when: (x) => isTogether(x.p),
    place: '你們家的餐桌',
    light: '燈很亮，亮得什麼都藏不住',
    scene: 'kitchen',
    time: '晚上',
    text: (x) =>
      `{n}把手機關掉，放在桌上，螢幕朝下。\n「我們談談。」\n${by(x, { mu: '「我很累。我一直在想，是不是我不夠好，才會讓你這麼辛苦。」', an: '「我發現我又開始害怕了。我們越來越像我爸媽，安靜得很可怕。」', chuan: '「我覺得我快喘不過氣了。不是你的錯。是我們。」', ning: '「我好像一直在照顧所有人。包括你。可是，誰來照顧我？」' })}\n{ta}說完，很久都沒有抬頭。`,
    choices: [
      {
        label: '「我不想失去你。告訴我，我可以怎麼做。」',
        kind: 'say',
        run: (x) => {
          const h = x.p.heart;
          if (h.trust > 38 && x.rng.chance(0.55)) {
            fx(x, { strain: -22, trust: 6 });
            return '{n}抬起頭，眼睛紅紅的。\n「那我們都試試看。」{ta}說，「不要再假裝沒事了。」\n那天晚上，你們說了很多年來都沒說過的話。';
          }
          end(x, 'them', '對方先走累了');
          return '{n}搖搖頭：「你很好。只是我已經沒有力氣了。」\n{ta}收拾東西花了三天。最後一天，{ta}把鑰匙放在鞋櫃上，沒有說再見。';
        },
      },
      { label: '「好。我們都辛苦了。」', kind: 'leave', run: (x) => (end(x, 'both', '兩個人都走累了'), '你們沒有吵架。你們一起把東西分好，一起把貓的玩具裝進箱子。\n最後一次擁抱的時候，{n}說：「謝謝你。真的。」') },
      { label: '「要不要……先分開一陣子？」', run: (x) => (end(x, 'both', '說好先分開一陣子'), x.s.flags[`pause_${x.p.id}`] = 1, '{n}點點頭。「一陣子是多久？」\n你答不出來。\n後來你才知道，有些「一陣子」，會變成一輩子。有些不會。') },
    ],
  },
  {
    id: 't_other',
    title: '另一個人',
    who: 'partner',
    prio: 69,
    gap: 6,
    when: (x) => isTogether(x.p) && togetherFor(x) >= 20 && x.s.people.some((p) => p.stage === 'none'),
    place: '公司的跨部門聚餐',
    light: '熱炒店的燈泡很黃，大家都喝了一點',
    scene: 'street',
    time: '晚上',
    text: (x) => {
      const o = x.s.people.find((p) => p.stage === 'none')!;
      return `聚餐上，你旁邊坐的是${o.name}。\n你們聊得很好。好到你有一點心虛。\n散場的時候，${o.name}拿出手機：「加個 LINE 吧？下次再聊。」\n你口袋裡的手機震了一下。是{n}：「到家了嗎？」`;
    },
    choices: [
      { label: '笑著說：「我女朋友／男朋友在等我。」然後回{n}：「快到了。」', kind: 'stay', run: (x) => (fx(x, { trust: 4 }), x.me.self = clamp(x.me.self + 2), '你走到捷運站，突然很想{n}。\n你傳：「想你。」{ta}秒回：「我也是。快回家。」') },
      { label: '加了 LINE，回{n}：「在跟同事聊天，晚點到。」', kind: 'swallow', run: (x) => { x.me.lies++; const o = x.s.people.find((p) => p.stage === 'none')!; o.stage = 'met'; o.metMonth = x.s.month; o.sinceMonth = x.s.month; schedule(x, 4, 'secret_found'); return '那天晚上，你和' + o.name + '聊到一點。\n你什麼都沒做。可是你把對話設成了隱藏。'; } },
      { label: '回家後跟{n}說：「今天遇到一個人，聊得很來。我想跟你說。」', kind: 'say', run: (x) => { const r = react(x, 0.05, ['honest']); fx(x, r === 'cold' ? { strain: 6 } : { trust: 10 }); return r === 'cold' ? '{n}沉默了很久：「你跟我說這個，是想要我怎樣？」' : '{n}看著你，笑了：「謝謝你跟我說。」\n「你知道嗎，」{ta}說，「這樣反而讓我很安心。」'; } },
    ],
  },
  {
    id: 'secret_found',
    title: '被設成隱藏的對話',
    who: 'partner',
    prio: 0,
    forced: true,
    when: (x) => isTogether(x.p),
    place: '你們的臥室',
    light: '床頭燈只開了一邊',
    scene: 'room',
    time: '深夜',
    text: () => '{n}拿著你的手機，坐在床邊。\n「它跳通知了。」{ta}說，「我不是故意要看的。」\n螢幕上，是那個被你設成隱藏的對話。',
    choices: [
      C('全部說清楚：「我什麼都沒做。但我不該藏。」', ['honest'], -0.05, {
        warm: ['{n}聽完，沉默了很久。\n「我相信你什麼都沒做。」{ta}說，「但我需要一點時間，重新相信你會跟我說。」', { trust: -10, strain: 10 }],
        mixed: ['「我知道了。」{n}把手機放回床頭，背對著你躺下。\n那一夜很長。', { trust: -16, strain: 14 }],
        cold: ['「藏起來，就是有什麼。」{n}說，「你自己知道的。」', { trust: -24, strain: 20 }],
      }, { kind: 'say' }),
      C('「只是同事。你想太多了。」', [], -0.15, {
        warm: ['{n}看著你，好像想從你臉上找到什麼。最後說：「好。」\n但{ta}開始會在你洗澡的時候，看你的手機有沒有亮。', { trust: -14, strain: 12 }],
        mixed: ['「那為什麼要隱藏？」\n你答不出來。', { trust: -20, strain: 16 }],
        cold: ['「你連騙我都不想好好騙。」{n}說。', { trust: -28, strain: 22 }],
      }),
    ],
  },
  {
    id: 't_seventh',
    title: '第七年',
    who: 'partner',
    prio: 68,
    gap: 30,
    when: (x) => isTogether(x.p) && togetherFor(x) >= 40,
    place: '你們家的客廳',
    light: '電視在播你們都看過的老電影',
    scene: 'home',
    time: '週五晚上',
    text: () => '在一起的第七年。\n週五晚上，你們各自滑著手機，電視在播一部你們都看過的電影。\n你突然想不起來，上一次心跳加速，是什麼時候。\n{n}在旁邊打了一個呵欠，把腳伸到你的腿上。很自然，自然得像呼吸。',
    choices: [
      C('關掉電視：「我們下個月，去一個沒去過的地方。只有我們。」', ['steady', 'honest', 'specific'], 0.1, {
        warm: ['你們去了一個海邊小鎮。第二天下雨，哪裡都去不了，就在民宿裡聊了一整天。\n你發現，{ta}還有很多你不知道的事。', { spark: 14, trust: 4 }],
        mixed: ['你們去了。很好，但跟想像中不太一樣。回來之後，日子還是日子。', { spark: 5 }],
        cold: ['「最近好忙，明年吧。」{n}說。', { spark: -2 }],
      }, { kind: 'say' }),
      C('什麼都不做。把手放在{ta}的腳上', [], 0.15, {
        warm: ['{n}沒有抬頭，只是用腳趾碰了碰你的手。\n你突然覺得，也許這就是了。不是心跳，是心安。', { trust: 6 }],
        mixed: ['電影演完了，你們各自去睡。\n明天也會是這樣。你不知道這是幸福，還是習慣。', { spark: -4 }],
        cold: ['電影演完了，你們各自去睡。\n明天也會是這樣。你不知道這是幸福，還是習慣。', { spark: -6 }],
      }, { kind: 'stay' }),
      C('「我們是不是……只剩下習慣了？」', ['honest'], -0.05, {
        warm: ['{n}放下手機，認真地看著你：「我也想過這件事。」\n那天晚上，你們聊到凌晨三點，像剛認識的時候一樣。', { spark: 10, trust: 6 }],
        mixed: ['{n}愣了一下：「你怎麼突然這樣說？」\n那句話，在你們之間掛了好幾天。', { strain: 8 }],
        cold: ['「你想說什麼？」{n}坐直了身體，「你想走就直說。」', { strain: 14, trust: -6 }],
      }, { kind: 'say' }),
    ],
  },
];

// ───────────────────────── 一個人的時候 ─────────────────────────
const SOLO: EventDef[] = [
  {
    id: 'after_end',
    title: '分開之後的第一個週末',
    who: 'any',
    prio: 75,
    once: false,
    gap: 1,
    when: (x) => (x.p.stage === 'ended' || (x.p.stage === 'gone' && x.p.endReason === '錯過了')) && x.s.month - x.p.sinceMonth < 2 && !x.s.done[`after_${x.p.id}`],
    place: '你的房間',
    light: '週六早上，陽光照到床的一半',
    scene: 'room',
    time: '週六早上',
    text: (x) => (x.p.stage === 'gone' ? '週末醒來，你第一個動作還是打開手機。\n沒有{n}的訊息。本來就不會有。\n你躺在床上，看著天花板，第一次認真想：我是不是，一直在等一個不會來的時刻？' : '分開之後的第一個週末。\n你醒來，習慣性地往旁邊伸手。床的那一邊是冷的。\n浴室裡還有{n}的牙刷。你看著它，不知道該拿它怎麼辦。'),
    choices: [
      { label: (x) => (x.p.stage === 'gone' ? '出門，去一個你一直想去、卻總在等人一起去的地方' : '把{ta}留下的東西收進一個紙箱，貼上膠帶'), kind: 'self', run: (x) => ((x.s.done[`after_${x.p.id}`] = 1), (x.me.self = clamp(x.me.self + 8)), x.p.stage === 'gone' ? '你一個人去了。比想像中好，也比想像中安靜。\n回程的公車上，你發現自己在笑。' : '膠帶撕下來的聲音很大。\n你把紙箱推進衣櫃最裡面。牙刷，你留到了最後才丟。') },
      { label: '傳一則訊息給{ta}，打完，又刪掉', kind: 'swallow', run: (x) => ((x.s.done[`after_${x.p.id}`] = 1), '你打了：「你過得好嗎？」\n刪掉。\n打了：「我有時候還是會想起你。」\n刪掉。\n最後，你什麼都沒傳。') },
      { label: '打給一個很久沒聯絡的老朋友', kind: 'say', run: (x) => ((x.s.done[`after_${x.p.id}`] = 1), (x.me.self = clamp(x.me.self + 5)), '「喂？」\n你說：「我分手了。」或是「我錯過了一個人。」你自己也不太確定是哪一個。\n朋友說：「你在哪？我過去。」') },
    ],
  },
  {
    id: 'my_chance',
    title: '你的機會',
    who: 'none',
    prio: 41,
    gap: 4,
    when: (x) => x.s.month >= 4 && !x.s.done.years_later,
    place: '主管的辦公室',
    light: '百葉窗把陽光切成一條一條',
    scene: 'office',
    time: '下午',
    text: (x) => {
      const pt = partner(x.s);
      return `主管把門關上：「台中那邊缺一個人帶團隊。我第一個想到你。」\n這是你等了很久的機會。也意味著，接下來兩年，你幾乎沒有自己的時間。${pt ? `\n你想到${pt.name}。你們已經很久沒有好好吃一頓晚餐了。` : '\n你想到你的房間，你的週末，那些一個人也過得很好的日子。'}`;
    },
    choices: [
      { label: '「我去。」', kind: 'self', run: (x) => { x.me.self = clamp(x.me.self + 8); const pt = partner(x.s); if (pt) { pt.heart.strain = clamp(pt.heart.strain + 12); pt.heart.spark = clamp(pt.heart.spark - 6); } return pt ? `你答應了。\n回家告訴${pt.name}的時候，${pt.gender === 'female' ? '她' : '他'}說：「恭喜你。」\n那兩年，你們最常說的話是「晚安」和「下週再說」。` : '你答應了。\n那兩年很累，但你第一次覺得，自己的人生是自己在開。'; } },
      { label: '「讓我回去想一想，跟家人商量。」', kind: 'say', run: (x) => { const pt = partner(x.s); if (pt) { pt.heart.trust = clamp(pt.heart.trust + 8); pt.heart.fit = clamp(pt.heart.fit + 4); } return pt ? `你回家跟${pt.name}說了。\n${pt.gender === 'female' ? '她' : '他'}想了很久：「你想去的話，就去。我們一起想辦法。」\n被問的感覺，比答案本身更重要。` : '你跟爸媽吃了一頓飯。媽媽說：「你自己想清楚就好。」\n你最後還是去了，但這一次，是想清楚才去的。'; } },
      { label: '「謝謝，但我想留在原本的位子。」', kind: 'stay', run: (x) => { const pt = partner(x.s); if (pt) pt.heart.spark = clamp(pt.heart.spark + 4); x.me.self = clamp(x.me.self - 4); return '機會給了別人。\n偶爾，你會在公司群組看到他升遷的消息。你不後悔，只是偶爾會想。'; } },
    ],
  },
  {
    id: 'solo_sunday',
    title: '一個人的星期天',
    who: 'none',
    prio: 40,
    gap: 6,
    when: (x) => single(x) && x.s.month >= 3 && !x.s.done.years_later,
    place: '巷子裡的早午餐店',
    light: '靠窗的位子，陽光剛好',
    scene: 'street',
    time: '星期天上午',
    text: () => '星期天，你一個人去吃早午餐。\n隔壁桌是一對情侶，在為了要不要分一份鬆餅小聲吵架。\n你點了一整份，全部自己吃。\n手機很安靜。你突然不確定，這種安靜，是自由，還是寂寞。',
    choices: [
      { label: '拍一張鬆餅，傳到很久沒說話的朋友群組', kind: 'say', run: (x) => ((x.me.self = clamp(x.me.self + 4)), '群組突然熱鬧起來：「哪一家？」「下次揪！」「你終於出門了！」\n你笑了。原來有人一直在。') },
      { label: '打開交友軟體，滑了十分鐘', run: (x) => ((x.s.flags.apps = 1), '你滑了十分鐘，配對了兩個人。\n其中一個問你：「你週末都在幹嘛？」\n你想了很久，不知道該怎麼介紹現在的自己。') },
      { label: '什麼都不做，把這份安靜吃完', kind: 'self', run: (x) => ((x.me.self = clamp(x.me.self + 8)), '你慢慢吃完。\n走出店門的時候，你發現自己已經很久沒有，這麼完整地屬於自己了。') },
    ],
  },
  {
    id: 'ordinary_year',
    title: '平凡的一年',
    who: 'none',
    prio: 5,
    once: false,
    gap: 12,
    when: (x) => !x.s.done.years_later,
    place: '日曆上，沒有被圈起來的那些日子',
    light: '季節換了，又換回來',
    scene: 'window',
    time: '這一年',
    text: (x) => (partner(x.s) ? '這一年，沒有什麼大事。\n你們吵過兩次架，看過一次煙火，一起感冒了一個禮拜。\n平凡得，像是會一直這樣下去。' : '這一年，沒有什麼大事。\n你換了一盆植物，學會做一道菜，去了兩次海邊。\n平凡得，像是會一直這樣下去。'),
    choices: [
      { label: '平凡，也很好', kind: 'stay', run: () => '日子往前走。你也是。' },
      { label: '總覺得，好像少了什麼', run: (x) => ((x.me.self = clamp(x.me.self - 2)), '你說不出來少了什麼。\n也許，是一句一直沒有說出口的話。') },
    ],
  },
];

// ───────────────────────── 很多年後 ─────────────────────────
/** 跳到很多年後：還懸著的關係，在這些年裡各自有了答案 */
function settle(x: Ctx) {
  x.s.later = [];
  for (const p of x.s.people) if (p.stage === 'close' || p.stage === 'met') p.stage = 'gone';
}

const LATE: EventDef[] = [
  {
    id: 'years_later',
    title: '很多年後',
    who: 'none',
    prio: (x) => (x.s.log.length >= 20 ? 95 : 30),
    gap: (x) => Math.max(24, (x.me.startAge < 40 ? 58 : x.me.startAge + 18) * 12 - (x.me.startAge * 12 + x.s.month)),
    when: (x) => x.s.month >= 40 || x.s.log.length >= 20,
    place: '你的家',
    light: '黃昏，屋子裡的光是金色的',
    scene: 'window',
    time: '黃昏',
    text: (x) => {
      const pt = partner(x.s);
      if (pt) return `很多年過去了。\n${pt.name}的頭髮白了一些。你們還是會為了牛奶的牌子拌嘴，只是吵完，會一起笑。\n你在整理舊照片，翻到一張：那是${pt.metMonth !== undefined ? '你們剛認識的時候' : '很久以前'}。照片裡的兩個人，什麼都還不知道。`;
      return `很多年過去了。\n你住在一間有陽台的房子裡，種了一些不太需要照顧的植物。\n你在整理舊照片，翻到很多張臉。有些人，你已經想不起名字了。有些人，你一直記得。`;
    },
    choices: [
      { label: '「我很慶幸，事情是這樣走過來的。」', kind: 'stay', run: (x) => (settle(x), (x.s.flags.tone = 1), '你把照片收好。\n窗外的光，慢慢暗了下來。') },
      { label: '「如果那時候……」', kind: 'swallow', run: (x) => (settle(x), (x.s.flags.tone = 2), '你沒有把這句話說完。\n有些「如果」，只適合留在照片後面。') },
      { label: '「我還在學。學怎麼愛人，也學怎麼愛自己。」', kind: 'self', run: (x) => (settle(x), (x.s.flags.tone = 3), (x.me.self = clamp(x.me.self + 6)), '你把照片一張一張放回盒子裡。\n不是告別，是收好。') },
    ],
  },
  {
    id: 'reunion',
    title: '重逢',
    who: 'any',
    prio: 28,
    gap: 2,
    fork: true,
    when: (x) => !!x.s.done.years_later && (x.p.stage === 'ended' || x.p.stage === 'gone') && x.p.peakSpark >= 50 && !partner(x.s) && !x.s.done.reunion,
    place: (x) => by(x, { mu: '{n}的個展開幕', an: '那條你們以前常搭的捷運線，月台上', chuan: '那間咖啡店，招牌換了，燈還是黃的', ning: '花蓮的海邊步道' })!,
    light: '很多年後的光，比記憶裡的柔一點',
    scene: 'street',
    time: '午後',
    text: (x) =>
      `${by(x, { mu: '你在報紙上看到{n}的名字。一個小小的個展。\n你去了。最後一面牆上，掛著一張畫：一個雨後的月台，一盞壞掉的燈。\n畫的標題是《如果那時候》。', an: '月台上，你看見一個熟悉的背影。{n}在等車，手上提著一袋菜。\n{ta}轉過頭，看見你，手上的袋子差點掉了。', chuan: '你又走進那條巷子。咖啡店還在，招牌換了。\n吧台後面的人抬起頭。是{n}。頭髮白了一些，眼睛還是那樣，仔細地看著你。', ning: '你一個人來花蓮旅行。海邊步道上，一個人推著輪椅迎面走來。\n是{n}。輪椅上的老太太睡著了。{ta}看見你，愣住，然後笑了。' })}\n\n這麼多年了。你有很多話想說，也好像一句都不用說了。`,
    choices: [
      { label: '走過去：「好久不見。你……過得好嗎？」', kind: 'say', run: (x) => {
        const both = x.p.heart.trust > 30 || x.s.flags[`pause_${x.p.id}`] || x.s.flags[`unsaid_${x.p.id}`];
        if (both && x.rng.chance(0.55)) {
          x.p.stage = 'together';
          x.p.sinceMonth = x.s.month;
          x.s.flags.reunited = 1;
          return '{n}看著你，很久。\n「不太好，也不太壞。」{ta}說，「你呢？」\n你們從下午聊到晚上。走的時候，{ta}說：「明天，還可以見面嗎？」\n這一次，你沒有讓「下次」變成「再也沒有」。';
        }
        return '「很好。」{n}笑著說，「你也是吧？」\n你們聊了十分鐘。說了很多年的事，避開了很多年前的事。\n道別的時候，你們都很真心地說：「保重。」';
      } },
      { label: '遠遠看著，沒有走過去', kind: 'swallow', run: () => '你站在原地，看了很久。\n然後轉身走了。\n有些人，在心裡留一個位置就好。不一定要再走進去。' },
      { label: '留下一張紙條：「謝謝你，那時候。」', kind: 'leave', run: (x) => (x.p.memory.push('你留了一張紙條說謝謝'), '你沒有署名。\n但你知道，{ta}一定認得你的字。') },
    ],
  },
  {
    id: 'final',
    title: '某個下午',
    who: 'none',
    prio: 20,
    gap: 6,
    final: true,
    when: (x) => !!x.s.done.years_later,
    place: '你的陽台',
    light: '香檳色的夕陽，風很輕',
    scene: 'balcony',
    time: '黃昏',
    text: (x) => {
      const pt = partner(x.s);
      return pt
        ? `一個很普通的下午。\n${pt.name}在陽台上打瞌睡，手上的書滑到了地上。\n你把書撿起來，看了一眼${pt.gender === 'female' ? '她' : '他'}停下來的那一頁，上面有一行被畫了線的字。`
        : '一個很普通的下午。\n你坐在陽台上，泡了一壺茶，杯子只拿了一個。\n樓下的小孩在學騎腳踏車，摔倒了，又爬起來。';
    },
    choices: [
      { label: '輕輕說一聲：「謝謝你。」', kind: 'say', run: (x) => ((x.s.flags.last = 1), '風把那句話吹走了。\n沒關係。有些話，說出口就好了。') },
      { label: '什麼都不說，就這樣坐著', kind: 'stay', run: (x) => ((x.s.flags.last = 2), '天慢慢暗了。\n你突然覺得，這一生，好像也就是這樣一個下午。') },
      { label: '在心裡對很久以前的自己說一句話', kind: 'self', run: (x) => ((x.s.flags.last = 3), '「沒關係。」你對那個人說，「你已經很努力了。」') },
    ],
  },
];

export const EVENTS: EventDef[] = [...MEET, ...CLOSE, ...CONFESS, ...TOGETHER, ...SOLO, ...LATE];

// 方便其他模組使用
export { personOf };
