// 相遇事件：多種管道，每一次相遇都可能什麼都不是，也可能是一切的開始。
import type { ChoiceDef, Ctx, EventDef } from '../../engine/eventTypes';
import { setStage, stat } from '../../engine/actions';
import { O, takenHint, who } from './helpers';

const approach = (label: string, warm: string, mixed: string, cold: string): ChoiceDef => ({
  label,
  tags: ['invite'],
  run: (c, r) => {
    if (r?.outcome === 'warm' && c.rel.n.crush > 45 && c.rel.p.crush > 35) setStage(c, 'ambiguous');
    return O(r, warm, mixed, cold);
  },
});
const asFriend = (label: string, text: string): ChoiceDef => ({
  label,
  tags: ['humor'],
  run: (c) => {
    c.rel.friendFirst = true;
    c.rel.stage = 'friend';
    c.rel.p.trust += 5;
    c.rel.n.trust += 5;
    stat(c, { social: 3 });
    return text;
  },
});
const pass = (label: string, text: string): ChoiceDef => ({
  label,
  tags: ['distance'],
  run: (c) => {
    c.rel.p.crush = Math.max(0, c.rel.p.crush - 10);
    return text;
  },
});

const M = (
  id: string,
  title: string,
  text: (c: Ctx) => string,
  choices: ChoiceDef[],
  extra: Partial<EventDef> = {},
): EventDef => ({
  id,
  category: 'meet',
  title,
  target: 'new',
  rarity: 'common',
  cooldown: 4,
  research: ['rosenfeld2019', 'joel2017'],
  text: (c) => `${text(c)}\n\n${who(c)}${takenHint(c) ? '\n' + takenHint(c) : ''}`,
  choices,
  ...extra,
  weight: (c) => {
    const base = extra.weight === undefined ? 1 : typeof extra.weight === 'function' ? extra.weight(c) : extra.weight;
    return base * lifestyle(c, id);
  },
});

/** 雙向的社交世界：你怎麼生活，決定你會在哪裡遇見誰 */
function lifestyle(c: Ctx, id: string): number {
  const t = c.p.traits;
  const v = c.p.values;
  const soc = v.social === 'social' ? 1.5 : v.social === 'homebody' ? 0.6 : 1;
  switch (id) {
    case 'meet_party':
    case 'meet_wedding':
      return soc * (0.6 + t.extraversion / 100);
    case 'meet_app':
      return (c.p.age < 45 ? 1.2 : 0.6) * (1.3 - t.extraversion / 200);
    case 'meet_work':
      return 0.6 + c.p.stats.career / 100;
    case 'meet_class':
    case 'meet_club':
    case 'meet_online':
      return 0.5 + t.openness / 90;
    case 'meet_travel':
    case 'meet_flight':
      return (0.4 + t.openness / 120) * (0.6 + c.p.stats.money / 120) * (v.futurePlan !== 'settle' ? 1.3 : 0.8);
    case 'meet_intro':
      return 0.4 + v.familyCloseness / 90;
    case 'meet_neighbor':
      return v.social === 'homebody' ? 1.4 : 1;
    default:
      return 1;
  }
}

export const MEET_EVENTS: EventDef[] = [
  M(
    'meet_party',
    '朋友的聚會',
    (c) => `朋友家的小聚會，你負責帶甜點，結果${c.name}也帶了一模一樣的那家。你們在廚房面面相覷。`,
    [
      approach('笑著說「看來我們品味一樣」，順勢聊下去', '你們聊到聚會結束，交換了聯絡方式。', '聊得還行，但很快就被別人打斷了。', `${'對方'}客氣地笑了笑，轉身去找朋友。`),
      asFriend('拉著對方一起吐槽主人的選歌', '你們成了那種會互相轉傳迷因的朋友。'),
      pass('點個頭，把甜點擺好', '那晚你很早就回家了。'),
    ],
    { ages: [18, 70] },
  ),
  M(
    'meet_app',
    '配對成功',
    (c) => `交友軟體跳出通知：你和${c.name}配對成功了。對方的自介只有一句話，和一張在山上拍的照片。`,
    [
      approach('主動傳第一句訊息，問那座山在哪裡', '對方回得很快，而且回了一大段。', '對方隔了兩天才回，但有回。', '訊息停在「已傳送」。'),
      { label: '等對方先開口', tags: ['distance'], run: (c) => (c.rel.n.crush > 55 ? `兩天後，${c.name}傳來：「你也喜歡爬山嗎？」` : '配對在列表裡慢慢沉下去。') },
      pass('其實有點累了，關掉 App', '你把 App 移到手機的最後一頁。'),
    ],
    { ages: [18, 65], weight: (c) => (c.p.age < 45 ? 1.3 : 0.7), research: ['rosenfeld2019', 'finkel2012'] },
  ),
  M(
    'meet_work',
    '新的合作對象',
    (c) => `新專案的對接窗口換人了。第一次開會，${c.name}準備的資料比你還完整，會後還問你要不要一起去吃午餐。`,
    [
      approach('答應，順便聊聊工作以外的事', '午餐吃了兩個小時，你們都假裝沒注意到。', '聊得愉快，但話題一直繞回工作。', `${'對方'}整頓飯都在回訊息。`),
      asFriend('答應，但保持同事之間的分寸', '你們成了很好的工作夥伴，偶爾互相 cover。'),
      pass('說還有事，下次吧', '下次一直沒有來。'),
    ],
    { ages: [20, 65] },
  ),
  M(
    'meet_class',
    '週末的課',
    (c) => `你報名了一堂週末的陶藝課。隔壁座位的${c.name}捏壞了第三個杯子，自己先笑了出來。`,
    [
      approach('教對方你剛學會的那招', '下課後你們一起走到捷運站，才發現住得不遠。', '對方說謝謝，然後專心捏自己的杯子。', '對方似乎比較想自己摸索。'),
      asFriend('約好每週一起當課堂上最差的兩個人', '你們成了課堂搭檔，一起做出很多歪掉的杯子。'),
      pass('專心捏自己的', '你做出了一個還不錯的碗。'),
    ],
    { ages: [18, 80] },
  ),
  M(
    'meet_club',
    '社團新人',
    (c) => `登山社這次多了一位新人${c.name}。下山時大家都累了，只有你們兩個還在討論剛剛看到的那隻鳥是什麼。`,
    [
      approach('提議下次一起去賞鳥', '對方眼睛一亮：「好啊，下週六？」', '對方說好啊，但沒有約時間。', '對方說最近比較忙。'),
      asFriend('拉對方加入社團的群組', '你們成了每次活動都會一起走在最後面的兩個人。'),
      pass('跟大家一起下山', '那隻鳥的名字，你後來自己查到了。'),
    ],
    { ages: [18, 75] },
  ),
  M(
    'meet_travel',
    '旅途中的人',
    (c) => `一個人去旅行的第三天，青旅的公共廚房裡，${c.name}問你借鹽。你們發現彼此都從台灣來，而且明天要去同一個地方。`,
    [
      approach('提議明天一起走', '那是你這趟旅行最好的一天。', '一起走了半天，然後各自去想去的地方。', '對方說想一個人走走。'),
      asFriend('交換 IG，說回台灣再聚', '回台灣後，你們真的聚了。'),
      pass('借了鹽，道了晚安', '旅行的意義，有時候就是一個人。'),
    ],
    { ages: [18, 70], rarity: 'uncommon' },
  ),
  M(
    'meet_wedding',
    '婚禮的同桌',
    (c) => `朋友的婚禮，你被安排在「其他」那一桌。${c.name}坐在你旁邊，新人放影片時，你們同時在同一個地方笑出聲。`,
    [
      approach('問對方是新郎還是新娘那邊的朋友', '你們一路聊到送客，還一起搶到了捧花旁邊的那盤小點心。', '聊得還可以，散場就散了。', '對方一直在看手機。'),
      asFriend('約好下次誰結婚都要坐同一桌', '後來你們真的又同桌了兩次。'),
      pass('專心吃菜', '佛跳牆很好喝。'),
    ],
    { ages: [22, 60] },
  ),
  M(
    'meet_neighbor',
    '同一棟樓',
    (c) => `電梯又壞了。你和住在樓上的${c.name}一起爬了十一層樓，喘到第七層時，對方說：「我們是不是該認識一下？」`,
    [
      approach('笑著說：「那至少先交換外送優惠碼。」', '那之後，你們常常在樓梯間「剛好」遇到。', '偶爾在信箱前會點頭打招呼。', '對方很快就搬走了。'),
      asFriend('約好以後颱風天互相照應', '你們成了真的會互借醬油的鄰居。'),
      pass('喘著氣笑一笑', '電梯修好之後，你們就沒再遇到了。'),
    ],
    { ages: [20, 85] },
  ),
  M(
    'meet_intro',
    '被安排的見面',
    (c) => `家裡長輩熱心安排了一次「吃個飯就好」。對面坐著的${c.name}看起來跟你一樣尷尬。`,
    [
      approach('乾脆坦白：「我也是被叫來的。」然後認真聊', '尷尬散去之後，你發現對方其實很有趣。', '你們禮貌地吃完了飯。', '對方顯然只是來應付的。'),
      asFriend('跟對方結盟，一起應付長輩', '你們成了互相掩護的「戰友」。'),
      pass('吃完飯就禮貌告辭', '回家後，長輩問你覺得怎麼樣。你說：「還好。」'),
    ],
    { ages: [25, 55], research: ['tw_moi_marriage'] },
  ),
  M(
    'meet_online',
    '線上讀書會',
    (c) => `每月一次的線上讀書會，${c.name}總是最後一個發言，而且總能說出你心裡想說、卻沒說出口的話。這次會後，對方私訊你：「你上次說的那段，我想了一整個禮拜。」`,
    [
      approach('提議下次見面聊', '見面後，你們發現彼此比文字裡更好笑。', '見面有點尷尬，文字裡的你們比較自在。', '對方說還是線上聊比較好。'),
      asFriend('開始每週互傳書單', '你們成了彼此最懂的書友。'),
      pass('回個「謝謝」', '下次讀書會，你們都準時上線，也都沒再私訊。'),
    ],
    { ages: [18, 80] },
  ),
  M(
    'meet_flight',
    '錯過的班機',
    (c) => `班機延誤，然後取消。機場櫃台前排隊改票的人群裡，${c.name}就排在你後面，手上拿著跟你同一個目的地的登機證。航空公司安排你們住同一間過境飯店。`,
    [
      approach('提議一起去吃宵夜', '那一晚你們聊了很多從沒跟人說過的事。', '吃完宵夜各自回房間。', '對方累了，想早點休息。'),
      asFriend('一起抱怨航空公司，交換聯絡方式', '你們有了一個只有彼此懂的笑話。'),
      pass('戴上耳機休息', '隔天的班機上，你們坐在不同排。'),
    ],
    { rarity: 'rare', ages: [20, 75], category: 'fate' },
  ),
  M(
    'meet_late',
    '晚來的相遇',
    (c) => `社區大學的書法班裡，${c.name}的字寫得很好，卻總是說自己寫得不好。下課時下起了雨，你們撐著同一把傘走到公車站。`,
    [
      approach('問對方下週要不要一起去喝茶', '對方笑了：「好久沒有人約我喝茶了。」', '對方說好，但語氣有些猶豫。', '對方說家裡還有人要照顧。'),
      asFriend('約好每週一起練字', '你們成了彼此生活裡固定的那一格。'),
      pass('在公車站道別', '雨停了。'),
    ],
    { ages: [55, 95], weight: 1.2 },
  ),
  M(
    'meet_dog',
    '狗公園',
    (c) => `你家的狗衝向一隻陌生的柴犬，主人${c.name}追過來，你們兩個人在草地上一邊道歉一邊笑。`,
    [
      approach('問對方明天同一時間會不會再來', '隔天你提早到了，對方也是。', '隔天對方沒出現，但後天出現了。', '之後再也沒看到那隻柴犬。'),
      asFriend('約好讓兩隻狗當朋友', '兩隻狗成了好朋友，你們也是。'),
      pass('牽好狗繩，各自離開', '你的狗回頭看了好幾次。'),
    ],
    { ages: [22, 80], when: (c) => (c.p.flags.pet ?? 0) > 0, weight: 1.5 },
  ),
];
