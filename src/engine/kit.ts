// 每個人的故事：傷口、習慣、喜歡的東西、口頭禪、夢想。隨著關係加深慢慢揭露。
// 由世界種子與角色 id 決定，不改變任何既有的亂數流。
import { Rng, hashString } from './rng';
import type { Npc, WorldState } from './types';

export interface Wound {
  reveal: string; // 對方親口說出的那段話（{ta} 會被替換）
  misread: string; // 這個傷口在關係中被碰到的情境
  why: string; // 簡短的關鍵詞
}
export interface Love {
  thing: string;
  place: string;
  line: string;
  doing: string;
}
export interface Kit {
  wound: Wound;
  habit: string;
  love: Love;
  phrase: string;
  dream: string;
  friend: string;
  test: 'abroad' | 'ex' | 'family';
}

const WOUNDS: Wound[] = [
  { why: '等人', reveal: '「我爸在我十歲那年說要去買菸，就沒有回來了。」{ta}笑了一下，「所以我很討厭等人。很好笑吧，都這麼大了。」', misread: '那天你遲到了四十分鐘，手機又剛好沒電。{ta}一個人在餐廳門口站了很久。' },
  { why: '「沒事」', reveal: '「我上一個對象，跟我最好的朋友在一起了。我是最後一個知道的。」{ta}把杯子轉了一圈，「從那之後，我很怕聽到『沒事』這兩個字。」', misread: '{ta}問你怎麼了，你說「沒事」。可是你明明有事，{ta}看得出來。' },
  { why: '半夜的電話', reveal: '「我媽生病第五年了。每次手機在半夜響，我都會先怕一下。」{ta}停了很久，「我很少跟人說這個。說了，好像在討拍。」', misread: '{ta}臨時取消了你們期待很久的旅行，只傳了一句「家裡有事」。你忍不住回了一句「又來了」。' },
  { why: '被比較', reveal: '「我哥是醫生，我姊在國外念博士。過年的時候，我是『那個還在想辦法的』。」{ta}說得很輕鬆，手指卻一直在摳杯子上的標籤。', misread: '你隨口說了一句：「你其實可以更有野心一點啊。」{ta}的笑容停在臉上。' },
  { why: '舞台', reveal: '「我以前是要當舞者的。二十歲那年膝蓋受傷，就再也跳不回去了。」{ta}看著窗外，「我現在連看表演都不太敢。」', misread: '你興沖沖地買了兩張舞蹈表演的票，想給{ta}一個驚喜。' },
  { why: '被照顧', reveal: '「我十六歲就自己搬出來住了。」{ta}聳聳肩，「我很會照顧自己。但是被照顧……我真的不知道該怎麼辦。」', misread: '{ta}發燒到三十九度，卻一個字都沒跟你說。你是從{ta}朋友那裡知道的。' },
  { why: '改天', reveal: '「大學時我最好的朋友出車禍走了。那天我們本來約好要見面，是我說我累了，改天吧。」{ta}沒有看你，「所以我很怕聽到『改天』。」', misread: '{ta}約你出去，你累了一整週，隨口回：「改天吧。」' },
  { why: '吵架', reveal: '「我爸媽吵了二十年，都沒有離婚。」{ta}說，「我常常在想，愛到最後，是不是都會變成那樣。」', misread: '你們為了一件很小的事吵起來。你的聲音大了一點，{ta}突然整個人僵住了。' },
];
const HABITS = ['緊張的時候會一直摸耳垂', '說重要的話之前，會先停一秒', '走路時總是不動聲色地走在靠車道的那一邊', '會把吸管的包裝紙折成小星星', '開心的時候會小聲哼歌，自己都沒發現', '每次道別，走幾步都會回頭看一次'];
const LOVES: Love[] = [
  { thing: '老電影', place: '一間只剩三排座位的老戲院', line: '「黑白片的好處是，你會更認真看一個人的臉。」', doing: '看一部很老的黑白片' },
  { thing: '海', place: '半夜的海邊，只有浪的聲音', line: '「我心情不好的時候，就來這裡把話講給海聽。海不會回嘴。」', doing: '一個人在海邊散步' },
  { thing: '做麵包', place: '{ta}家的小廚房，烤箱的燈是暖黃色的', line: '「麵團很誠實。你對它不耐煩，它就不發給你看。」', doing: '揉明天要烤的麵團' },
  { thing: '底片相機', place: '一條快要被拆掉的老街，{ta}拿著一台很舊的底片相機', line: '「底片要等洗出來才知道拍得怎樣。我喜歡那種不知道。」', doing: '整理剛洗出來的底片' },
  { thing: '看日出', place: '凌晨四點的山頂，雲海還沒散', line: '「每天都有日出。但是一起看的人，不一定每天都有。」', doing: '查明天山上的天氣' },
  { thing: '二手書', place: '巷子裡的二手書店，書一直堆到天花板', line: '「我喜歡看前一個主人在書上畫的線，好像在偷看一個陌生人的心事。」', doing: '讀一本二手書，上面有別人畫的線' },
];
const PHRASES = ['「沒差啦。」', '「我想一下。」', '「真的假的？」', '「欸，你知道嗎——」', '「好啦好啦。」'];
const DREAMS = ['開一間只有八個座位的小店', '去冰島看一次極光', '把阿公的老房子修好，搬進去住', '寫一本可能沒有人會讀的小說', '有一個可以種番茄的陽台'];
const FRIENDS = ['阿凱', '小魚', '阿哲', '佩佩', '大頭', '阿妹'];

export function kitOf(st: WorldState, npc: Npc): Kit {
  const r = new Rng((hashString(npc.id + ':' + npc.name) ^ st.seeds.cast) >>> 0);
  return {
    wound: r.pick(WOUNDS),
    habit: r.pick(HABITS),
    love: r.pick(LOVES),
    phrase: r.pick(PHRASES),
    dream: r.pick(DREAMS),
    friend: r.pick(FRIENDS),
    test: r.pick(['abroad', 'ex', 'family'] as const),
  };
}

/** 人物頁顯示：你已經知道的事 */
export function knownAbout(st: WorldState, npc: Npc): string[] {
  const rel = st.rels[npc.id];
  if (!rel) return [];
  const k = kitOf(st, npc);
  const out: string[] = [];
  const has = (x: string) => rel.notes.includes(x);
  if (has('kit:habit')) out.push(`${k.habit}`);
  if (has('kit:love')) out.push(`喜歡${k.love.thing}`);
  if (has('kit:wound')) out.push(`心裡有一件關於「${k.wound.why}」的事`);
  if (has('kit:dream')) out.push(`想${k.dream}`);
  return out;
}
