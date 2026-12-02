// 結局：沒有標準答案。在一起、分開、錯過、選擇自己，都是一個完整的人生。
import { isTogether, partner, type Person, type State } from './engine';
import { CAST } from './cast';

export interface Ending {
  id: string;
  title: string;
  line: string; // 最後一句話
  tone: 'rose' | 'gold' | 'cocoa';
}

export const ENDINGS: Record<string, Ending> = {
  old_together: { id: 'old_together', title: '一起變老', line: '不是每天都心動。是每天，都還選擇彼此。', tone: 'rose' },
  calm: { id: 'calm', title: '平淡安穩', line: '沒有轟轟烈烈。但每個晚上，都有人等你回家。', tone: 'gold' },
  stuck: { id: 'stuck', title: '還在一起', line: '你們沒有分開。只是有些話，一直留在了餐桌的兩邊。', tone: 'cocoa' },
  reunited: { id: 'reunited', title: '重逢', line: '繞了很遠的路，原來是為了在對的時候，再遇見一次。', tone: 'rose' },
  let_go: { id: 'let_go', title: '愛過，但放手', line: '那不是失敗。那是兩個人，都很認真地愛過。', tone: 'gold' },
  missed: { id: 'missed', title: '錯過', line: '最遺憾的不是被拒絕，是那句話，一直沒有機會被聽見。', tone: 'cocoa' },
  chose_self: { id: 'chose_self', title: '選擇自己', line: '你沒有輸。你只是終於把自己，放回了自己的人生裡。', tone: 'gold' },
  whole: { id: 'whole', title: '一個人，也很完整', line: '沒有人陪的日子，你也把它過成了自己的樣子。', tone: 'gold' },
};

export const ENDING_ORDER = Object.keys(ENDINGS);

export function endingOf(s: State): Ending {
  const pt = partner(s);
  if (s.flags.reunited && pt) return ENDINGS.reunited;
  if (pt) {
    const h = pt.heart;
    if (h.strain >= 58) return ENDINGS.stuck;
    if (h.trust >= 60 && h.spark >= 30) return ENDINGS.old_together;
    return ENDINGS.calm;
  }
  const loved = s.people.filter((p) => p.togetherMonth !== undefined);
  const missed = s.people.filter((p) => p.togetherMonth === undefined && (p.endReason === '錯過了' || s.flags[`unsaid_${p.id}`]) && p.peakSpark >= 45);
  const leftDraining = loved.some((p) => p.endedBy === 'me' && p.heart.strain >= 45);
  if (leftDraining || (loved.length && s.me.self >= 75)) return ENDINGS.chose_self;
  if (loved.some((p) => p.peakSpark >= 55)) return ENDINGS.let_go;
  if (missed.length) return ENDINGS.missed;
  return ENDINGS.whole;
}

/** 生命中最重要的那個人（用於摘要與「對方的版本」） */
export function keyPeople(s: State): Person[] {
  return s.people
    .filter((p) => p.stage !== 'none')
    .sort((a, b) => (isTogether(b) ? 100 : 0) + (b.togetherMonth !== undefined ? 40 : 0) + b.peakSpark - ((isTogether(a) ? 100 : 0) + (a.togetherMonth !== undefined ? 40 : 0) + a.peakSpark))
    .slice(0, 2);
}

const YR = (m: number) => Math.max(1, Math.round(m / 12));

export function summaryOf(s: State): string {
  const pt = partner(s);
  const lines: string[] = [];
  const met = s.people.filter((p) => p.stage !== 'none');
  lines.push(`這一生，你遇見了 ${met.length} 個重要的人。`);
  const togethers = s.people.filter((p) => p.togetherMonth !== undefined);
  if (togethers.length) lines.push(`你和 ${togethers.map((p) => p.name).join('、')} 在一起過。`);
  if (pt) lines.push(`最後陪在你身邊的，是${pt.name}。你們一起走了 ${YR(s.month - (pt.togetherMonth ?? s.month))} 年。`);
  else lines.push('最後，你一個人生活。');
  const said = s.me.spoken;
  const held = s.log.filter((l) => l.kind === 'swallow').length;
  lines.push(said === held ? `說出口的話和留在心裡的話，剛好一樣多（各 ${said} 次）。` : said > held ? `你說出口的話（${said} 次），比留在心裡的（${held} 次）多。` : `你留在心裡的話（${held} 次），比說出口的（${said} 次）多。`);
  return lines.join('\n');
}

/** 你一再重複的樣子：不評分，只是映照 */
export function patternOf(s: State): string {
  const k = (kind: string) => s.log.filter((l) => l.kind === kind).length;
  const sw = k('swallow');
  const say = k('say');
  const self = k('self');
  const leave = k('leave');
  if (sw >= 3 && sw > say) return '在關鍵的時候，你常常選擇把話吞回去。你很會讓一段關係不起風浪，只是在那段關係裡，常常找不到你自己。';
  if (say >= 4 && say >= sw * 2) return '你一次又一次把心裡的話說出口。有時候換來擁抱，有時候換來沉默。但你從來沒有假裝不在乎。';
  if (self >= 3) return '每到岔路口，你總會先問自己想要什麼。你沒有把自己弄丟，代價是，有些路你只能一個人走。';
  if (leave >= 2 && !partner(s)) return '你不怕結束。你知道什麼時候該放手，只是每一次放手，都比你表現出來的更痛。';
  return '你沒有固定的樣子。每一次，你都在重新決定要成為誰。';
}

/** 對方的版本：同一段關係，另一個人的記憶 */
export function povOf(s: State, p: Person): string {
  const ta = p.gender === 'female' ? '她' : '他';
  const mem = p.memory[p.memory.length - 1];
  const memLine = mem ? `我一直記得，${mem.replace(/^你/, '你')}。` : '';
  const together = isTogether(p);
  const was = p.togetherMonth !== undefined;
  const T: Record<string, [string, string, string]> = {
    mu: [
      `我是一個什麼都不說的人。你知道的。\n${memLine}\n有很多個晚上，我在畫室裡想，像我這樣的人，憑什麼讓別人等。後來我發現，你沒有在等。你只是在。\n這是我這輩子，畫不出來的東西。`,
      `我們分開以後，我把那張翻過去的畫，翻了過來。\n${memLine}\n我不是不愛你。我是怕，我的人生太重，會壓到你。現在想起來，也許我應該讓你自己決定，要不要一起扛。`,
      `那天在月台，我其實有看見你。\n${memLine}\n我很想問你要不要一起等車，但我什麼都沒有說。我以為，像我這樣的人，不說比較好。`,
    ],
    an: [
      `我一直很怕，怕我們會變成我爸媽。\n${memLine}\n可是我們沒有。我們會吵架，會冷戰，但總有一個人，會先開口。\n我後來才知道，安全感不是不會吵架，是吵完了，你還在。`,
      `分開的那天，我在樣品屋裡坐了很久。\n${memLine}\n我很想跟你說，不是你不好。是我太害怕，怕到在它壞掉之前，就先把它放下。`,
      `那天在超商，你給我的那包面紙，我一直沒有用完。\n${memLine}\n如果那時候我再勇敢一點，也許我們會有一個真的家。不是樣品屋。`,
    ],
    chuan: [
      `我很討厭被問在哪裡。\n${memLine}\n可是跟你在一起之後，我開始會主動告訴你。不是因為你問，是因為我想讓你知道。\n原來自由，不是一個人。是有一個人，讓你可以放心地走遠，也知道路怎麼回來。`,
      `我們分開以後，我還是每天開店。\n${memLine}\n菜單上那杯「前任」，我一直沒有拿掉。客人問為什麼叫這個名字，我說，因為它很酸，但很誠實。`,
      `你知道嗎，那天你走了以後，我把店裡的燈多開了一個小時。\n${memLine}\n我不喜歡猜。可是那段時間，我一直在猜你。`,
    ],
    ning: [
      `我照顧過很多人，很少被人照顧。\n${memLine}\n你是第一個問我「那你呢」的人。我那時候不知道怎麼回答。現在我知道了。\n答案是你。`,
      `分開的時候，我很怕你恨我。\n${memLine}\n我那時候，連自己都快撐不住了。我很抱歉，沒有留一點力氣給你。也謝謝你，沒有要我留。`,
      `婚禮那天，我其實很希望你再多問我一句。\n${memLine}\n可是我太習慣說「沒關係，我自己來」。我把你，也自己來掉了。`,
    ],
  };
  const v = T[p.id];
  if (!v) return '';
  const text = together || (was && s.flags.reunited) ? v[0] : was ? v[1] : v[2];
  return text.split('\n').filter((l) => l.trim()).join('\n').replace(/\{ta\}/g, ta);
}

export const castOf = (id: string) => CAST[id];
