// 玩家身份的文字描寫：用獨立的亂數流產生，不影響世界的重現。
import { Rng } from './rng';
import { GOALS, INTROS_BY_TRAIT } from '../data/pools';
import type { WorldState } from './types';

const FAMILY: Record<string, string[]> = {
  'two-parent': ['爸媽感情普通，吵了三十年，也沒分開。', '家裡每天晚上七點準時開飯，誰缺席都要報備。'],
  'single-parent': ['媽媽一個人把你養大，你很早就學會看大人的臉色。', '爸爸一個人把你帶大，他做的菜永遠太鹹。'],
  blended: ['你有一個沒有血緣、但會幫你出頭的哥哥。', '十二歲那年，家裡多了一個新的爸爸，和一隻新的狗。'],
  grandparents: ['你是阿嬤帶大的，到現在講台語還是比較自在。', '小時候爸媽在外地工作，你跟著阿公在菜市場長大。'],
  'large-family': ['家裡五個兄弟姊妹，你是最容易被忘記的那一個。', '過年時家裡要擺三桌，你永遠坐在小孩那桌。'],
};

const QUIRKS = [
  '手機裡有一封寫了三年、從來沒寄出的訊息。',
  '只要下雨，就會想起某個人。',
  '從來沒有對誰說過「我愛你」。',
  '習慣在別人開口前，先說「沒關係」。',
  '每次分手後都會去剪頭髮。',
  '房間抽屜裡收著一張別人的電影票根。',
  '最怕的不是吵架，是對方突然安靜。',
  '總覺得自己是「比較喜歡對方」的那一個。',
  '會把喜歡的人傳來的語音訊息聽很多遍。',
  '一直相信，人一生中會遇到一個「對的時間」。',
  '比起被愛，更怕的是讓別人失望。',
  '在人群中很會笑，回家後常常一句話也不想說。',
];

export interface Identity {
  name: string;
  headline: string;
  family: string;
  self: string;
  love: string;
  wish: string;
  secret: string;
  status: string;
}

export function identityOf(st: WorldState): Identity {
  const P = st.player;
  const r = new Rng((st.seeds.player ^ 0x2545f491) >>> 0);
  const t = P.traits;
  const pool: string[] = [];
  if (t.extraversion > 60) pool.push(...INTROS_BY_TRAIT.extravert);
  if (t.extraversion < 40) pool.push(...INTROS_BY_TRAIT.introvert);
  if (t.openness > 60) pool.push(...INTROS_BY_TRAIT.open);
  if (t.conscientiousness > 62) pool.push(...INTROS_BY_TRAIT.conscientious);
  if (t.agreeableness > 62 || t.empathy > 62) pool.push(...INTROS_BY_TRAIT.warm);
  if (pool.length < 2) pool.push(...INTROS_BY_TRAIT.sharp);
  const love =
    t.attachAnxiety > 62
      ? r.pick(['喜歡上一個人時，會反覆看對方的上線時間。', '很容易把一句「嗯」想成一百種意思。'])
      : t.attachAvoidance > 62
        ? r.pick(['有人靠得太近時，會下意識找理由離開。', '很少開口說需要誰，連自己都不太確定需不需要。'])
        : t.intimacyNeed > 65
          ? r.pick(['愛一個人的時候，會整個人都掉進去。', '喜歡每天睡前都有一個人可以說晚安。'])
          : r.pick(['喜歡就說，不喜歡也會說。', '相信好的關係，不用一直猜。']);
  const partner = Object.values(st.rels).find((x) => x.stage === 'committed' || x.stage === 'dating');
  const pn = partner ? st.npcs.find((n) => n.id === partner.npcId)?.name : undefined;
  const status = pn
    ? `現在和${pn}在一起。`
    : P.bg.maritalHistory === 'divorced'
      ? '離過一次婚。現在一個人。'
      : r.pick(['單身。上一段感情，已經是很久以前的事。', '單身。朋友說你太挑，你覺得只是還沒遇到。', '單身。最近開始覺得，一個人吃飯有點安靜。']);
  return {
    name: P.name ?? '你',
    headline: `${Math.floor(P.age)} 歲・${P.bg.city}・${P.bg.occupation}`,
    family: r.pick(FAMILY[P.bg.familyStructure] ?? FAMILY['two-parent']),
    self: `${r.pick(pool)}。`,
    love,
    wish: `${r.pick(GOALS)}。`,
    secret: r.pick(QUIRKS),
    status,
  };
}
