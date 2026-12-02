// 故事線：心動之後，連續好幾幕都和同一個人有關。
// 每一幕都帶出對方的一層（習慣、喜歡的東西、傷口、夢想），也會回扣你之前說過的話。
import type { Ctx, EventDef } from '../../engine/eventTypes';
import type { Outcome, Tag } from '../../engine/types';
import { endArc, endRel, force, nextArc, setStage, stat } from '../../engine/actions';
import { kitOf, type Kit } from '../../engine/kit';

type F = (c: Ctx, k: Kit) => string;
interface AC {
  label: string | F;
  tags: Tag[];
  warm: F;
  mixed: F;
  cold: F;
  /** 回傳 true 表示自己處理了故事線的下一步 */
  after?: (c: Ctx, o: Outcome, k: Kit) => boolean | void;
}

const T = (c: Ctx, s: string) => s.split('{ta}').join(c.ta);
const firstWords = (c: Ctx) => {
  const m = c.npc.memories.find((x) => x.startsWith('first:'));
  return m ? m.slice(6).replace(/^「|」$/g, '') : '';
};
const mark = (c: Ctx, ...keys: string[]) => {
  for (const key of keys) if (!c.rel.notes.includes(key)) c.rel.notes.push(key);
};

function beat(id: string, title: string, category: EventDef['category'], text: F, choices: AC[], extra: Partial<EventDef> = {}): EventDef {
  return {
    id,
    category,
    title,
    target: 'interest',
    rarity: 'common',
    weight: 0,
    cooldown: 0,
    forcedOnly: true,
    research: ['joel2017', 'gottman1999'],
    when: (c) => c.rel.stage !== 'ended' && c.npc.status !== 'deceased',
    text: (c) => T(c, text(c, kitOf(c.st, c.npc))),
    choices: choices.map((ch) => ({
      label: (c: Ctx) => T(c, typeof ch.label === 'function' ? ch.label(c, kitOf(c.st, c.npc)) : ch.label),
      tags: ch.tags,
      run: (c, r) => {
        const k = kitOf(c.st, c.npc);
        const o: Outcome = r?.outcome ?? 'mixed';
        const out = T(c, (o === 'warm' ? ch.warm : o === 'cold' ? ch.cold : ch.mixed)(c, k));
        const handled = ch.after?.(c, o, k);
        if (!handled) nextArc(c, o === 'cold' || ch.tags.includes('distance') || ch.tags.includes('stonewall'));
        return out;
      },
    })),
    ...extra,
  };
}

export const ARC_EVENTS: EventDef[] = [
  beat(
    'arc_again',
    '第二則訊息',
    'spark',
    (c, k) => {
      const fw = firstWords(c);
      return `${c.rng.pick(['三天', '四天', '一個禮拜'])}後，${c.name}傳來訊息。\n「欸，我是${c.rel.metHow ? `${c.rel.metHow}那個` : '那天那個'}${c.name}。」\n${fw ? `「你那天說『${fw}』，我後來想到好幾次，一直在笑。」` : '「不知道你還記不記得我。」'}\n\n你看著對話框上方的「輸入中……」出現、消失、又出現。\n（原來${'{ta}'}也會刪掉重打。）`;
    },
    [
      { label: '「我也記得。那……要不要再見一次？」', tags: ['invite'], warm: (c) => `「好啊。」秒回。\n然後又一則：「其實我本來就想問，被你搶先了。」\n你們約在下週五。你把那天的行事曆空了出來，空得很明顯。`, mixed: (c) => `過了一個小時，${c.name}才回：「最近有點忙，下週可以嗎？」\n你們約了下週。你說服自己，一個小時不算久。`, cold: (c) => `已讀。兩天後才回：「最近比較忙，再說喔。」\n「再說」這兩個字，你看了很久。` },
      { label: '回一張很蠢的貼圖，然後問{ta}平常都在幹嘛', tags: ['humor'], after: (c) => void mark(c, 'kit:love'), warm: (c, k) => `你們從貼圖聊到宵夜，從宵夜聊到人生最丟臉的事。\n${c.name}說自己最近迷上了${k.love.thing}。\n凌晨兩點，${'{ta}'}說：「完了，我明天七點要起床。」\n但沒有說晚安。`, mixed: (c, k) => `你們聊了一會兒。${c.name}說自己週末大多在${k.love.doing}。\n「很無聊吧。」${'{ta}'}說。你說不會。你是認真的。`, cold: (c) => `${c.name}回了一個「哈」。\n然後就沒有然後了。` },
      { label: '「哈哈，那天真的很好笑。」然後就沒有再傳', tags: ['distance'], warm: (c) => `過了兩天，${c.name}又傳來：「所以……你都不主動的嗎？」\n你笑出聲來。`, mixed: (c) => `對話停在你這裡。\n過了幾天，你點開過一次，又關掉。`, cold: (c) => `對話停在你這裡。\n你告訴自己，如果是對的人，會再遇見的。` },
    ],
  ),
  beat(
    'arc_night',
    '凌晨一點零七分',
    'spark',
    (c, k) =>
      `凌晨一點零七分，你的手機亮了。\n${c.name}：「睡了嗎？」\n${c.name}：「沒事。只是剛剛在${k.love.doing}，突然想到你。」\n\n你們聊到三點。${c.name}說起${k.love.thing}：${k.love.line}\n${'{ta}'}打字的時候，很常用 ${k.phrase} 開頭。你發現自己已經能在腦中聽見${'{ta}'}說這句話的語氣。\n（原來一個人打字的樣子，也可以讓人心跳。）`,
    [
      { label: '說一件你從來沒跟別人說過的小事', tags: ['disclose'], after: (c) => void mark(c, 'kit:love'), warm: (c) => `${c.name}停了很久才回：「謝謝你告訴我這個。」\n然後：「我也有一件。等見面的時候，我再跟你說。」\n那天你睡得很晚，醒來的時候是笑著的。`, mixed: (c) => `${c.name}回：「抱抱。」然後說要睡了。\n你不確定那兩個字有多少重量，翻來覆去想了很久。`, cold: (c) => `${c.name}回：「喔……」\n然後：「我先睡囉。」\n你盯著那個「喔」，有點後悔。` },
      { label: '傳一首歌給{ta}：「這首很像今天晚上。」', tags: ['express'], after: (c) => void mark(c, 'kit:love'), warm: (c) => `十分鐘後：「我聽了三遍。」\n「你怎麼知道我現在需要這首。」\n後來那首歌，你們都沒辦法隨便聽了。`, mixed: (c) => `「好聽欸。」然後是一張貓的貼圖。\n你把那張貓看了很多次，想從裡面讀出什麼。`, cold: (c) => `已讀。\n早上才回：「昨天睡著了，抱歉。」` },
      { label: '「很晚了，早點睡吧。」', tags: ['care'], after: (c) => void mark(c, 'kit:love'), warm: (c) => `「你好像我媽。」${c.name}說。\n過了一下又傳：「但是我喜歡。晚安。」\n後面跟著一個你沒看過的表情符號。`, mixed: (c) => `「好，晚安。」\n很乾淨的兩個字。你反而有點睡不著。`, cold: (c) => `「喔，好。」\n你好像把一扇剛打開的門，輕輕帶上了。` },
    ],
  ),
  beat(
    'arc_world',
    '你不知道的角落',
    'spark',
    (c, k) =>
      `週末，${c.name}帶你去${k.love.place}。\n「我很少帶人來這裡。」${'{ta}'}說。\n\n你看著${'{ta}'}說話的樣子，發現${'{ta}'}${k.habit}。\n你不知道這件事為什麼讓你心裡軟了一下。\n（你突然很想知道，${'{ta}'}的生活裡，還有多少你不知道的角落。）`,
    [
      { label: '認真地問：「為什麼是這裡？」', tags: ['care'], after: (c) => void mark(c, 'kit:habit', 'kit:love'), warm: (c) => `${c.name}想了很久。\n「因為在這裡，我不用當一個很好的人。」\n那天你們待到很晚。走的時候，${'{ta}'}的手背輕輕碰了一下你的手背，沒有移開。`, mixed: (c) => `「沒為什麼，就喜歡。」${c.name}笑著帶過。\n但你覺得，${'{ta}'}其實有答案，只是還沒準備好給你。`, cold: (c) => `${c.name}聳聳肩：「就……還好啦。」\n好像有一點後悔帶你來。` },
      { label: '拉著{ta}做一件很傻的事', tags: ['humor'], after: (c) => void mark(c, 'kit:habit', 'kit:love'), warm: (c) => `你們笑到被旁邊的人瞪。\n${c.name}喘著氣說：「我第一次在這裡笑這麼大聲。」\n「這裡以後會記得你喔。」`, mixed: (c) => `${c.name}陪你鬧了一下，然後安靜下來。\n你發現，${'{ta}'}來這裡，其實是為了安靜。`, cold: (c) => `${c.name}有點尷尬：「這裡……比較適合安靜一點。」\n你們剩下的時間，都沒什麼話。` },
      { label: '拿出手機，想拍下這一刻', tags: ['express'], after: (c) => void mark(c, 'kit:habit', 'kit:love'), warm: (c) => `${c.name}搶過你的手機，反過來拍了一張你們兩個。\n照片有點糊，${'{ta}'}的眼睛閉著一半。\n你後來把它設成了鎖定畫面，又因為害羞換掉，又換回來。`, mixed: (c) => `${c.name}很配合地比了一個手勢。\n照片很好看。只是好像少了一點什麼。`, cold: (c) => `「可以不要拍嗎？」${c.name}說，「這裡是我自己的地方。」\n你把手機收回口袋，覺得自己太急了。` },
    ],
  ),
  beat(
    'arc_wound',
    '沒說完的那件事',
    'spark',
    (c, k) =>
      `那天晚上，你們坐在${'{ta}'}家樓下的便利商店門口。${c.name}喝了一點酒，話變得比較少。\n然後，${'{ta}'}突然開口：\n\n${k.wound.reveal}\n\n空氣安靜了下來。冰箱的馬達嗡嗡地響。\n（你知道，接下來你說的每一個字，${'{ta}'}都會記很久。）`,
    [
      { label: '什麼都不說，只是坐近一點，讓{ta}知道你在', tags: ['care'], after: (c) => void mark(c, 'kit:wound'), warm: (c) => `${c.name}的頭，慢慢靠到你的肩膀上。\n過了很久很久，${'{ta}'}說：「謝謝你沒有急著安慰我。」\n那是你第一次，知道沉默也可以是一句話。`, mixed: (c) => `${c.name}吸了吸鼻子：「哎呀，我講這個幹嘛。」\n然後換了話題。你們都假裝剛剛那幾分鐘沒有發生。`, cold: (c) => `${c.name}突然站起來：「我好像喝太多了。我先上去了。」\n你一個人坐了很久，不知道自己哪裡做錯了。` },
      { label: '也說出你心裡的一個傷口', tags: ['disclose'], after: (c) => void mark(c, 'kit:wound'), warm: (c) => `你說完的時候，${c.name}握住了你的手。\n「原來你也是。」\n那個晚上，你們好像交換了一個什麼。一個不能還回去的東西。`, mixed: (c) => `${c.name}認真聽完，點點頭：「我們都不容易。」\n你不確定${'{ta}'}是聽進去了，還是只是累了。`, cold: (c) => `${c.name}聽著聽著，表情有點複雜。\n「我只是……想說我的事而已。」` },
      { label: '「都過去了啦，往前看！」', tags: ['humor'], after: (c) => void mark(c, 'kit:wound'), warm: (c) => `${c.name}愣了一下，然後笑了：「你這個人真的很樂觀欸。」\n笑著笑著，眼眶有點紅。`, mixed: (c) => `${c.name}笑了笑：「嗯，對啊。」\n之後，${'{ta}'}再也沒有提起這件事。`, cold: (c) => `${c.name}沉默了一下：「嗯。」\n你覺得有一扇門，在你面前輕輕關上了。` },
    ],
  ),
  beat(
    'arc_almost',
    '雨傘底下',
    'spark',
    (c, k) =>
      `你們認識快兩個月了。\n送${c.name}回家的路上，下起了小雨。你們擠在同一把傘下，走得很慢，慢得有點刻意。\n到了${'{ta}'}家門口，${'{ta}'}沒有馬上進去。\n${'{ta}'}${k.habit.replace(/^會/, '')}，然後說：\n「欸。我們現在這樣……算什麼？」\n\n雨打在傘上的聲音很大。\n（你知道，這是那種一輩子都會記得的時刻。）`,
    [
      {
        label: '「我喜歡你。不是朋友的那種。」',
        tags: ['express', 'commit'],
        warm: (c) => `${c.name}沒有說話。\n${'{ta}'}往前一步，傘掉在地上，你們都沒有去撿。\n那天晚上，你全身濕透地走回家，一路上都在笑。`,
        mixed: (c) => `${c.name}笑了，眼睛紅紅的：「讓我想一下，好不好？我不想再搞砸了。」\n一週後，${'{ta}'}傳來一則很長的訊息，最後一句是：「好。我們試試看。」`,
        cold: (c) => `${c.name}低下頭：「對不起。我好像……還沒準備好。」\n門關上了。雨一直下。`,
        after: (c, o) => {
          if (o === 'cold') return false;
          setStage(c, 'dating');
          return false;
        },
      },
      {
        label: '「你覺得呢？」把問題丟回去',
        tags: ['delay'],
        warm: (c) => `${c.name}瞪了你一眼：「你很狡猾欸。」\n然後抓住你的衣領，把你拉進傘的正中間。`,
        mixed: (c) => `「我覺得……我們可以慢慢來。」\n${c.name}說完就進門了。你站在雨裡，不知道這算是答案，還是還沒有答案。`,
        cold: (c) => `「我覺得你不知道。」\n${c.name}轉身進門了。`,
        after: (c, o) => {
          if (o === 'warm') setStage(c, 'dating');
          if (o === 'mixed') c.st.arc && (c.st.arc.cold = Math.max(c.st.arc.cold, 1));
          return false;
        },
      },
      {
        label: '「我們是很好的朋友啊。」',
        tags: ['distance'],
        warm: (c) => `${c.name}點點頭，笑得很用力：「對啊。」\n門關上之後，你在雨裡站了很久。\n你說了一句自己都不相信的話。`,
        mixed: (c) => `${c.name}點點頭，笑得很用力：「對啊。」\n門關上之後，你在雨裡站了很久。`,
        cold: (c) => `${c.name}的表情很平靜：「嗯，我知道了。」\n門關上的聲音很輕。輕到你後來想起來，都覺得好像有點痛。`,
        after: (c) => {
          c.rel.stage = 'friend';
          c.rel.friendFirst = true;
          mark(c, 'unsaid');
          endArc(c.st);
          return true;
        },
      },
    ],
    { major: true },
  ),
  beat(
    'arc_misread',
    '「沒關係」',
    'conflict',
    (c, k) =>
      `在一起的第三個月。\n${k.wound.misread}\n\n晚上，${c.name}的訊息來了，只有三個字：「沒關係。」\n可是你知道，${'{ta}'}說「沒關係」的時候，最有關係。\n你想起那天晚上在便利商店門口，${'{ta}'}說過的、關於「${k.wound.why}」的那件事。\n（有些傷口，會在你最想不到的時候被碰到。）`,
    [
      { label: '馬上去找{ta}，當面說：「對不起。我知道這對你很重要。」', tags: ['repair', 'apologize'], warm: (c) => `${c.name}開門的時候，眼睛是腫的。\n你什麼都還沒說，${'{ta}'}就抱住了你。\n「你記得。」${'{ta}'}說，「你記得我說過的話。」`, mixed: (c) => `${c.name}讓你進門，聽你說完。\n「我知道你不是故意的。」${'{ta}'}說，「只是我需要一點時間。」`, cold: (c) => `${c.name}沒有開門。\n門的另一邊傳來：「我今天不想見任何人。」` },
      { label: '傳一段很長的訊息，把發生的事解釋清楚', tags: ['honest'], warm: (c) => `${c.name}回：「我看了三遍。」\n然後打了電話過來。你們講到天亮，講了很多以前沒講過的事。`, mixed: (c) => `${c.name}回：「我知道了。」\n你讀不出那四個字的語氣。`, cold: (c) => `「你每次都有理由。」\n你看著這句話，想回，又不知道能回什麼。` },
      { label: '覺得自己沒做錯什麼，等{ta}自己冷靜', tags: ['stonewall'], warm: (c) => `兩天後，${c.name}自己傳來：「是我反應太大了。」\n你鬆了一口氣。只是好像有什麼，沒有被說開。`, mixed: (c) => `你們冷了三天，然後若無其事地恢復了。\n誰都沒有再提那件事。`, cold: (c) => `一個禮拜過去了。\n你們的對話框，停在那句「沒關係」。` },
    ],
  ),
  beat(
    'arc_friends',
    '熱炒店',
    'daily',
    (c, k) =>
      `${c.name}第一次帶你去見${'{ta}'}的朋友。\n熱炒店很吵，大家都對你很好。只有一個叫${k.friend}的，一直用一種打量的眼神看你。\n中途${c.name}去上廁所，${k.friend}突然湊過來，壓低聲音：\n「${'{ta}'}上一次這麼開心，是很久以前的事了。你不要讓${'{ta}'}失望喔。」\n（你不確定這是一個祝福，還是一個警告。）`,
    [
      { label: '認真地說：「我會好好對{ta}的。」', tags: ['commit'], warm: (c, k) => `${k.friend}看了你很久，然後舉起杯子：「乾。」\n回家的路上，${c.name}說：「${k.friend}說你不錯。${k.friend}從來不說任何人不錯。」`, mixed: (c, k) => `${k.friend}笑了笑：「大家一開始都這麼說。」\n這句話在你腦袋裡待了很久。`, cold: (c, k) => `${k.friend}聳聳肩，回到自己的位子。\n那晚剩下的時間，你都有點不自在。` },
      { label: '開玩笑：「那你要幫我多說點好話啊。」', tags: ['humor'], warm: (c, k) => `${k.friend}大笑：「你很上道。」\n整晚都在幫你夾菜，還偷偷告訴你${c.name}小時候的糗事。`, mixed: (c, k) => `${k.friend}笑了一下，沒有接話。`, cold: (c, k) => `${k.friend}的表情冷了下來：「我不是在開玩笑。」` },
      { label: '回家後把這件事告訴{ta}，問{ta}以前發生過什麼', tags: ['honest'], warm: (c) => `${c.name}沉默了一下，跟你說了很多以前的事。\n「謝謝你直接問我，」${'{ta}'}說，「而不是自己在心裡亂猜。」`, mixed: (c, k) => `「${k.friend}就是愛操心。」${c.name}說。\n但沒有多解釋。`, cold: (c, k) => `「${k.friend}跟你說這個幹嘛？」${c.name}有點不高興。\n你好像碰到了一個不該碰的地方。` },
    ],
  ),
  beat(
    'arc_promise',
    '星期天下午',
    'daily',
    (c, k) =>
      `一個很普通的星期天下午。你們躺在沙發上，什麼都沒做。\n${c.name}突然說：「欸，你知道我最想做什麼嗎？」\n「我想${k.dream}。」\n「很蠢吧。」${'{ta}'}說，${k.habit}。\n（你突然發現，${'{ta}'}在等你的回答，比${'{ta}'}表現出來的更認真。）`,
    [
      { label: '「不蠢。到時候我陪你。」', tags: ['us'], after: (c) => void mark(c, 'kit:dream'), warm: (c) => `${c.name}轉過來看你：「你說的喔。」\n你們勾了手指，像兩個小學生。\n那根手指，你後來想起過很多次。`, mixed: (c) => `「你每次都這樣說。」${c.name}笑著。\n但還是把頭靠到你身上。`, cold: (c) => `${c.name}笑了一下：「說說而已啦。」\n然後起身去倒水。` },
      { label: '「那我們現在就開始存錢！」拿出手機開了一個帳本', tags: ['invite'], after: (c) => void mark(c, 'kit:dream'), warm: (c) => `${c.name}笑到從沙發上滾下去。\n然後在帳本上寫了第一筆：「100 元。${c.st.player.name ?? '你'}的第一筆夢想基金。」`, mixed: (c) => `${c.name}看著帳本，有點不知道該怎麼反應：「你好認真喔。」`, cold: (c) => `「你不用這樣啦。」${c.name}說，「我只是隨口說說。」` },
      { label: '「先把現在的日子過好吧。」', tags: ['distance'], after: (c) => void mark(c, 'kit:dream'), warm: (c) => `「也是。」${c.name}說，拉著你去買晚餐。\n那個夢想，就這樣被放回了口袋裡。`, mixed: (c) => `「嗯。」\n${c.name}把那個夢想收了回去，像收起一張摺好的地圖。`, cold: (c) => `${c.name}沉默了很久。\n「你好像從來不問我，我想要什麼。」` },
    ],
  ),
  beat(
    'arc_test',
    '考驗',
    'conflict',
    (c, k) =>
      k.test === 'abroad'
        ? `${c.name}拿到了一個${c.rng.pick(['東京', '新加坡', '柏林', '墨爾本'])}的工作機會，兩年。\n「我還沒答應。」${'{ta}'}說，「我想先問你。」\n${'{ta}'}的眼睛很亮，那是你很少看到的亮。\n（你知道，${'{ta}'}想去。你也知道，你不想${'{ta}'}走。）`
        : k.test === 'ex'
          ? `${c.name}的手機在桌上亮了一下。你不是故意要看的。\n是${'{ta}'}的前任：「我最近常常想起你。可以見一面嗎？」\n${c.name}從廚房走出來，看見你的表情，停住了。\n（你們之間，第一次出現了第三個人的名字。）`
          : `${c.name}的家人希望${'{ta}'}回老家，接手家裡的事。\n「我爸身體不好。」${'{ta}'}說，「可是我在這裡的一切……還有你。」\n${'{ta}'}說到「你」的時候，聲音小了一點。\n（這不是誰對誰錯的問題。這才是最難的地方。）`,
    [
      { label: '把你真正的感覺說出來，就算會讓{ta}為難', tags: ['assert', 'disclose'], warm: (c) => `你們吵了一架，又抱在一起哭了一場。\n最後${c.name}說：「我們一起想辦法。」\n那是你們第一次，把「我」說成「我們」。`, mixed: (c) => `你說完了。${c.name}沉默了很久。\n「我知道了。讓我想想。」`, cold: (c) => `「你這樣講，」${c.name}說，「我更不知道該怎麼辦了。」` },
      { label: '說「你決定就好」，把自己的想法吞回去', tags: ['accommodate'], warm: (c) => `${c.name}看著你：「你真的這樣想嗎？」\n你點頭。${'{ta}'}好像鬆了一口氣，又好像有一點失望。`, mixed: (c) => `「好。」${c.name}說。事情就這樣決定了。\n只是你心裡有一個角落，一直沒有被問過。`, cold: (c) => `「你每次都說隨便。」${c.name}的聲音很累，「我有時候覺得，我是一個人在談這段感情。」` },
      { label: '先保護自己，假裝沒那麼在乎', tags: ['distance'], warm: (c) => `${c.name}看穿了你：「你明明很在意。」\n然後抱住你，抱得很緊。`, mixed: (c) => `「喔。」${c.name}說。\n那天之後，你們之間好像多了一層很薄的玻璃。`, cold: (c) => `${c.name}看著你，好像第一次不認識你。\n「原來你沒那麼在乎。」` },
    ],
  ),
  beat(
    'arc_fork',
    '一把鑰匙',
    'family',
    (c, k) =>
      c.rel.n.satisfaction >= 45
        ? `在一起快一年了。\n${c.name}把一把鑰匙放在桌上，推到你面前。\n「我的租約下個月到期。」${'{ta}'}${k.habit.replace(/^會/, '')}，「我在想……要不要，我們一起住？」\n\n樓上有人在練鋼琴，一直彈錯同一個音。\n（一年前，你們還只是${c.rel.metHow ? `「${c.rel.metHow}」裡的` : ''}兩個陌生人。）`
        : `在一起快一年了。\n${c.name}坐在你對面，很久沒有說話。桌上那杯咖啡已經冷了。\n「我們好像……卡住了。」${'{ta}'}說，「我不知道是我們累了，還是我們本來就不一樣。」\n\n樓上有人在練鋼琴，一直彈錯同一個音。\n（你想起那把傘，那場雨。那好像是很久以前的事了。）`,
    [
      {
        label: (c) => (c.rel.n.satisfaction >= 45 ? '拿起鑰匙：「好。」' : '「我不想放棄。我們再試一次。」'),
        tags: ['commit', 'stay'],
        warm: (c) => `搬家那天，你們吵了三次架，笑了大概三十次。\n第一個晚上，${c.name}在你旁邊睡著了。\n（原來「家」，是另一個人在黑暗裡的呼吸聲。）`,
        mixed: (c) => `你們決定繼續走下去。\n有些事比想像中難，有些事比想像中好。大部分的日子，介於兩者之間。`,
        cold: (c) => `你們決定繼續。\n只是你偶爾會在半夜醒來，看著天花板，想這樣到底對不對。`,
        after: (c, o) => {
          setStage(c, c.rel.n.satisfaction >= 45 && o !== 'cold' ? 'cohabiting' : 'committed');
          stat(c, { mood: o === 'cold' ? -2 : 5 });
          endArc(c.st);
          return true;
        },
      },
      {
        label: '「我很喜歡現在這樣。可以……再等等嗎？」',
        tags: ['delay'],
        warm: (c) => `${c.name}把鑰匙收起來：「好，我等你。」\n${'{ta}'}說得很輕鬆。你希望那是真的輕鬆。`,
        mixed: (c) => `${c.name}點點頭，把鑰匙放回包包裡。\n那個包包，後來好像比較重了一點。`,
        cold: (c) => `${c.name}看著那把鑰匙很久。\n「我好像一直都在等你。」`,
        after: (c) => {
          setStage(c, 'committed');
          endArc(c.st);
          return true;
        },
      },
      {
        label: '「我覺得……我們想要的，可能不一樣。」',
        tags: ['end', 'honest'],
        warm: (c, k) => `${c.name}沒有哭。\n${'{ta}'}只是點點頭，${k.habit.replace(/^會/, '')}。「我知道。其實我也知道。」\n那是你們最後一次，坐在同一張桌子的兩邊。`,
        mixed: (c) => `${c.name}看著窗外很久：「你說得對。」\n你們把各自的東西收進紙箱。收到一半，你們都停下來，笑了一下，又繼續收。`,
        cold: (c) => `「你早就想說了，對不對？」\n${c.name}的聲音在發抖。你沒有回答。那就是回答。`,
        after: (c) => {
          endRel(c, 'player', '想要的生活不一樣');
          endArc(c.st);
          return true;
        },
      },
    ],
    { major: true },
  ),
  beat(
    'arc_fade',
    '慢慢變少的訊息',
    'spark',
    (c, k) =>
      `後來的訊息，慢慢變少了。\n從每天，到每週。從「晚安」，到「最近好嗎」。\n某個晚上，你滑到你們的對話。最後一則是${c.name}傳的：「${c.rng.pick(['下次再約喔！', '哈哈好', '晚安', '你也保重'])}」\n${'{ta}'}的頭像換了，是一張${k.love.thing}的照片。\n（沒有吵架，沒有誰對不起誰。只是有一天你發現，你們已經不在彼此的生活裡了。）`,
    [
      {
        label: '傳一則訊息：「最近好嗎？我常常想起你。」',
        tags: ['express'],
        warm: (c) => `${c.name}秒回：「我也是。我以為你不想理我了。」\n你們約了見面。走進咖啡店的時候，${'{ta}'}已經在了，站起來的動作有點太快。`,
        mixed: (c) => `${c.name}回：「還不錯！你呢？」\n你們聊了幾句，客客氣氣的，像兩個很久沒見的老同學。`,
        cold: (c) => `訊息一直顯示「已送達」。\n一直，一直。`,
        after: (c, o) => {
          if (o === 'warm' && c.st.arc) {
            c.st.arc.cold = 0;
            c.rel.n.crush = Math.min(100, c.rel.n.crush + 15);
            const step = c.st.arc.step;
            c.st.arc.step = Math.max(0, step - 1);
            nextArc(c, false, 0.1);
            return true;
          }
          return fade(c);
        },
      },
      { label: '把對話封存起來，不刪', tags: ['distance'], warm: () => `你沒有刪掉。\n你只是把它移到最下面，跟其他不會再更新的對話放在一起。`, mixed: () => `你沒有刪掉。\n你只是把它移到最下面，跟其他不會再更新的對話放在一起。`, cold: () => `你沒有刪掉。\n你只是把它移到最下面，跟其他不會再更新的對話放在一起。`, after: (c) => fade(c) },
      { label: '刪掉對話，往前走', tags: ['self'], warm: () => `按下刪除的那一秒，手指有點抖。\n然後你去洗了一個很久很久的澡。`, mixed: () => `按下刪除的那一秒，手指有點抖。\n然後你去洗了一個很久很久的澡。`, cold: () => `按下刪除的那一秒，手指有點抖。\n然後你去洗了一個很久很久的澡。`, after: (c) => fade(c) },
    ],
  ),
];

function fade(c: Ctx): true {
  if (c.rel.stage !== 'ended') {
    if (['dating', 'committed', 'cohabiting', 'married'].includes(c.rel.stage)) endRel(c, 'mutual', '慢慢走散');
    else {
      c.rel.stage = 'ended';
      c.rel.endedAge = Math.floor(c.p.age);
      c.rel.endReason = '慢慢走散';
      c.rel.endedBy = 'mutual';
    }
  }
  endArc(c.st);
  return true;
}

void force;
