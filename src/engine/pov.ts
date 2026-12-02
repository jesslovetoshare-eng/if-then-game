// 伴侶視角揭曉：依虛構角色的人格、記憶、感受與事件紀錄，生成「對方版本」的故事。
// 這是虛構角色的敘事，不是對真實伴侶內心的推測。
import type { Npc, Rel, WorldState } from './types';
import { pron } from './character';

const pick = <T,>(arr: T[], seed: number) => arr[Math.abs(seed) % arr.length];

const WOUND: Record<string, string> = {
  betrayed: '我以前被很信任的人騙過，所以我總是比別人慢一點才敢相信',
  abandoned: '小時候有人一聲不響就走了，所以我很怕被留下',
  controlled: '我曾經在一段讓我喘不過氣的關係裡，所以我對「被管」特別敏感',
  loss: '我失去過很重要的人，所以我知道什麼都可能突然沒有',
  neglected: '我在一個沒什麼人會問我「你還好嗎」的家長大',
};

/** 關係結束當下的一兩句：對方那晚在想什麼 */
export function povShort(st: WorldState, npc: Npc, rel: Rel): string {
  const t = pron(npc.gender);
  const seed = st.seeds.fate ^ st.turn;
  if (rel.endedBy === 'death') return '';
  const n = rel.n;
  const lines: string[] = [];
  if (rel.endedBy === 'player') {
    if (n.commitment > 55) lines.push(`${npc.name}那晚沒有睡。${t}一直以為，你們會走得更久。`, `${npc.name}後來跟朋友說：「我沒有發現，原來你已經那麼累了。」`);
    else lines.push(`${npc.name}哭了一下，然後發現自己其實鬆了一口氣。`, `${npc.name}心裡有個地方很痛，也有個地方終於安靜了。`);
  } else if (rel.endedBy === 'npc') {
    if (n.drain > 55) lines.push(`${npc.name}說出口之前，已經在心裡練習了好幾個月。`, `對${npc.name}來說，離開不是因為不愛了，而是因為太累了。`);
    else if (rel.s.valueFit < 50) lines.push(`${npc.name}很清楚，你們想要的未來不在同一個方向。`);
    else lines.push(`${npc.name}自己也說不清楚。只是有一天醒來，那種感覺不見了。`);
  } else lines.push(`${npc.name}把你們的合照留著，只是不再拿出來看。`);
  return pick(lines, seed);
}

/** 結局時的長版：同一段關係，對方的版本 */
export function povStory(st: WorldState, npc: Npc, rel: Rel): string {
  const t = pron(npc.gender);
  const seed = (st.seeds.fate ^ npc.id.length * 7919) >>> 0;
  const out: string[] = [];
  const firstCrush = rel.npcPeak ?? rel.n.crush;
  // 初見
  out.push(
    firstCrush > 60
      ? pick([`第一次見到你，是在${rel.metHow}。我其實那天就記住你了，只是沒說。`, `${rel.metHow}那天，我回家後一直想著你說的某一句話。`], seed)
      : firstCrush > 35
        ? `我們是在${rel.metHow}認識的。一開始，我沒有特別在意你。是後來才慢慢不一樣的。`
        : `老實說，${rel.metHow}那天的你，我幾乎沒有印象。`,
  );
  // 解讀濾鏡（揭曉角色怎麼聽話）
  out.push(`我是一個${npc.lens.label}的人。${lensConfession(npc.lens.id)}`);
  // 共同記憶
  const mem = npc.memories.filter((m) => !m.startsWith('first:')).slice(-2);
  if (mem.length) out.push(`我一直記得：${mem.join('；')}。`);
  if (rel.notes.includes('mem:stayed')) out.push('你在我最狼狽的時候沒有走。那件事，我一輩子都欠你。');
  if (rel.notes.includes('mem:betrayed')) out.push('後來我試著原諒，但有些夜裡我還是會醒來，想起那支手機的螢幕。');
  if (rel.notes.includes('mem:rejected')) out.push('你拒絕我的那天，我假裝沒事，回家後把那首歌刪掉了。');
  // 隱藏的心事
  if (npc.hidden.wound) out.push(`我沒有跟你說過，${WOUND[npc.hidden.wound]}。`);
  out.push(`還有，我一直${npc.hidden.secretHope.replace(/^希望/, '希望')}。`);
  // 感受落差
  if (rel.datingAge !== undefined) {
    const gap = rel.p.satisfaction - rel.n.satisfaction;
    if (gap > 15) out.push('你可能覺得那幾年我們很好。對我來說，有很多時候我覺得自己在演一個你喜歡的人。');
    else if (gap < -15) out.push('我知道你有時候不快樂。但對我來說，那是我人生裡最安穩的幾年。');
    else if (rel.n.drain > 60) out.push('我們都很努力，也都很累。');
    else out.push('那些很普通的晚上，是我最常想起的。');
  } else if ((rel.npcPeak ?? 0) > 60) {
    out.push(`你不知道的是，有一段時間，我很喜歡你。我等過你開口。`);
  }
  // 結尾
  if (rel.endedBy === 'death') out.push(`（${npc.name}先走了。這是${t}留在日記裡的話。）`);
  else if (rel.stage === 'ended') out.push(rel.endReason ? `我們最後因為「${rel.endReason}」分開。如果重來一次，我不知道會不會不一樣。` : '後來我們就慢慢沒了聯絡。');
  else out.push('現在你就在隔壁房間。我沒打算把這些話說出口，反正你大概都知道。');
  return out.join('\n');
}

function lensConfession(id: string): string {
  switch (id) {
    case 'words':
      return '沒說出口的話，對我來說就等於不存在。';
    case 'acts':
      return '你說了什麼我不太記得，但你做過的事我都記得。';
    case 'space':
      return '靠得太近的時候，我會想逃，不是因為不愛。';
    case 'abandon':
      return '你晚回的每一則訊息，我都會想很久。';
    case 'free':
      return '只要感覺被管，我就會本能地把自己關起來。';
    case 'light':
      return '我用笑話撐住很多我不知道怎麼面對的事。';
    case 'vow':
      return '你隨口說的「以後」，我都當真了。';
    case 'direct':
      return '我寧願你直接跟我吵，也不要你忍。';
    default:
      return '';
  }
}
