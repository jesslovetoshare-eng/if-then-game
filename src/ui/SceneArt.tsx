// 程序化場景插圖：依事件類型、時間、年紀變化的電影感畫面。全部是 SVG，不用任何外部圖片。
import { useMemo } from 'react';

type Mood = 'dawn' | 'day' | 'dusk' | 'night' | 'rain';

const SKY: Record<Mood, [string, string, string]> = {
  dawn: ['#2b3350', '#a86a6a', '#e8b28a'],
  day: ['#3a5a7a', '#86a7bd', '#d9d2c0'],
  dusk: ['#1d1d35', '#6b3a4e', '#d9774f'],
  night: ['#06070c', '#121a2e', '#25304a'],
  rain: ['#0b0f17', '#1a2230', '#2c3646'],
};

const CAT_MOOD: Record<string, Mood[]> = {
  meet: ['night', 'dusk', 'dawn'],
  spark: ['night', 'dusk'],
  daily: ['day', 'dawn', 'dusk'],
  money: ['rain', 'day', 'night'],
  family: ['dusk', 'day'],
  conflict: ['rain', 'night'],
  life: ['dawn', 'dusk', 'rain'],
  culture: ['dusk', 'night'],
  fate: ['night', 'dawn'],
  self: ['dawn', 'night', 'day'],
};

/** 依事件決定的前景 */
const MOTIF: Record<string, string> = {
  op_last_train: 'train',
  op_typhoon_noodle: 'store',
  op_bouquet: 'lights',
  op_moving_box: 'stairs',
  op_wrong_room: 'lights',
  op_last_taxi: 'road',
  title: 'titlecity',
  identity: 'city',
};
const CAT_MOTIF: Record<string, string[]> = {
  meet: ['city', 'road', 'train'],
  spark: ['window2', 'city', 'lights'],
  daily: ['window', 'city'],
  money: ['city', 'window'],
  family: ['roofs', 'window'],
  conflict: ['window', 'city'],
  life: ['sea', 'road'],
  culture: ['lights', 'roofs'],
  fate: ['fork', 'sea'],
  self: ['sea', 'mountain', 'window'],
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rnd(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function SceneArt({ seed, category, eventId, age, tall }: { seed: string; category: string; eventId?: string; age?: number; tall?: boolean }) {
  const svg = useMemo(() => draw(seed, category, eventId, age ?? 30, tall), [seed, category, eventId, age, tall]);
  return <div className={'art' + (tall ? ' tall' : '')} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}

function draw(seed: string, category: string, eventId: string | undefined, age: number, tall?: boolean): string {
  const r = rnd(hash(seed + category + (eventId ?? '')));
  const W = 400;
  const H = tall ? 520 : 220;
  const moods = CAT_MOOD[category] ?? ['night'];
  const mood: Mood = eventId === 'title' ? 'night' : eventId === 'identity' ? (['dusk', 'dawn', 'night'] as Mood[])[Math.floor(r() * 3)] : moods[Math.floor(r() * moods.length)];
  const [s0, s1, s2] = SKY[mood];
  const motifs = CAT_MOTIF[category] ?? ['city'];
  const motif = (eventId && MOTIF[eventId]) || motifs[Math.floor(r() * motifs.length)];
  // 年紀越大，畫面越暖、越淡
  const warm = Math.max(0, Math.min(1, (age - 25) / 55));
  const id = 'g' + hash(seed + (eventId ?? '')).toString(36);
  const ground = H * (eventId === 'title' ? 0.6 : 0.72);
  const P: string[] = [];
  P.push(`<defs>
<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s0}"/><stop offset=".62" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient>
<radialGradient id="${id}l" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".9"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".68" stop-color="#000" stop-opacity="0"/><stop offset=".9" stop-color="#111319" stop-opacity="1"/><stop offset="1" stop-color="#111319" stop-opacity="1"/></linearGradient>
</defs>`);
  P.push(`<rect width="${W}" height="${H}" fill="url(#${id}s)"/>`);
  P.push(`<rect width="${W}" height="${H}" fill="#c8553d" opacity="${(0.04 + warm * 0.1).toFixed(3)}"/>`);
  // 天體
  if (mood === 'night' || mood === 'rain') {
    for (let i = 0; i < (mood === 'night' ? 46 : 10); i++) {
      const x = r() * W, y = r() * ground * 0.7, o = 0.2 + r() * 0.7;
      P.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.4 + r() * 0.9).toFixed(2)}" fill="#e9e3d8" opacity="${o.toFixed(2)}" class="tw" style="animation-delay:${(r() * 4).toFixed(2)}s"/>`);
    }
    if (mood === 'night') {
      const mx = 60 + r() * 280, my = 30 + r() * 40;
      P.push(`<circle cx="${mx}" cy="${my}" r="30" fill="url(#${id}l)" opacity=".35"/><circle cx="${mx}" cy="${my}" r="11" fill="#efe6d2"/><circle cx="${mx + 5}" cy="${my - 3}" r="10" fill="${s0}" opacity="${r() > 0.5 ? 0.92 : 0}"/>`);
    }
  } else {
    const sx = 60 + r() * 280, sy = ground - 18 - r() * 50;
    P.push(`<circle cx="${sx}" cy="${sy}" r="70" fill="url(#${id}l)" opacity=".55"/><circle cx="${sx}" cy="${sy}" r="16" fill="#f6dcb0" opacity=".95"/>`);
  }
  // 遠景
  const far = mood === 'day' ? '#4b6176' : mood === 'dawn' || mood === 'dusk' ? '#3a2b3f' : '#141a28';
  const near = mood === 'day' ? '#2c3a48' : '#0d1018';
  const lit = mood === 'day' ? 0 : 0.9;
  const city = (base: number, col: string, n: number, lights: boolean) => {
    let x = -10;
    while (x < W + 10) {
      const w = 14 + r() * 30, h = base * (0.35 + r() * 0.65);
      P.push(`<rect x="${x.toFixed(1)}" y="${(ground - h).toFixed(1)}" width="${w.toFixed(1)}" height="${(h + H - ground).toFixed(1)}" fill="${col}"/>`);
      if (lights && lit)
        for (let k = 0; k < n; k++) {
          if (r() > 0.42) continue;
          const wx = x + 3 + r() * (w - 6), wy = ground - h + 4 + r() * (h - 8);
          P.push(`<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="2.4" height="3.2" fill="${r() > 0.85 ? '#c8553d' : '#f3d39a'}" opacity="${(0.5 + r() * 0.5).toFixed(2)}"/>`);
        }
      x += w + r() * 4;
    }
  };
  const hills = (y: number, amp: number, col: string) => {
    let d = `M0 ${H} L0 ${y}`;
    for (let x = 0; x <= W; x += 40) d += ` Q${x + 20} ${(y - amp * r()).toFixed(1)} ${x + 40} ${(y - amp * 0.3 * r()).toFixed(1)}`;
    P.push(`<path d="${d} L${W} ${H} Z" fill="${col}"/>`);
  };
  switch (motif) {
    case 'sea': {
      hills(ground - 8, 30, far);
      P.push(`<rect y="${ground}" width="${W}" height="${H - ground}" fill="${near}"/>`);
      for (let i = 0; i < 18; i++) {
        const y = ground + 3 + r() * (H - ground - 6), x = r() * W;
        P.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(10 + r() * 40).toFixed(1)}" height="1" fill="#f3d39a" opacity="${(0.15 + r() * 0.35).toFixed(2)}"/>`);
      }
      break;
    }
    case 'mountain':
      hills(ground - 30, 70, far);
      hills(ground + 10, 30, near);
      break;
    case 'roofs': {
      hills(ground - 20, 30, far);
      let x = -10;
      while (x < W) {
        const w = 40 + r() * 40, h = 30 + r() * 30;
        P.push(`<path d="M${x} ${ground} L${x} ${ground - h} L${x + w / 2} ${ground - h - 18} L${x + w} ${ground - h} L${x + w} ${ground} Z" fill="${near}"/>`);
        if (r() > 0.3) P.push(`<rect x="${x + w / 2 - 5}" y="${ground - h + 10}" width="10" height="12" fill="#f3c27a" opacity=".85"/>`);
        x += w + 4;
      }
      P.push(`<rect y="${ground}" width="${W}" height="${H - ground}" fill="${near}"/>`);
      break;
    }
    case 'window':
    case 'window2': {
      city(ground * 0.55, far, 8, true);
      P.push(`<path d="M0 0H${W}V${H}H0Z M60 24H${W - 60}V${H - 40}H60Z" fill="#0c0e14" fill-rule="evenodd"/>`);
      P.push(`<rect x="${W / 2 - 1.5}" y="24" width="3" height="${H - 64}" fill="#0c0e14"/><rect x="60" y="${H * 0.45}" width="${W - 120}" height="3" fill="#0c0e14"/>`);
      P.push(`<rect x="40" y="${H - 42}" width="${W - 80}" height="8" fill="#1a1d26"/>`);
      if (motif === 'window2') P.push(`<rect x="${W * 0.3}" y="${H - 62}" width="12" height="20" rx="2" fill="#2a2f3c"/><rect x="${W * 0.66}" y="${H - 60}" width="12" height="18" rx="2" fill="#2a2f3c"/><path d="M${W * 0.3 + 6} ${H - 62} C ${W * 0.45} ${H - 110}, ${W * 0.55} ${H - 110}, ${W * 0.66 + 6} ${H - 60}" stroke="#c8553d" stroke-width="1.4" fill="none" class="thread-draw"/>`);
      else P.push(`<path d="M${W - 110} ${H - 42} q6 -30 0 -44 q10 14 6 44 Z" fill="#1f3a2e"/>`);
      break;
    }
    case 'train': {
      city(ground * 0.6, far, 10, true);
      const ty = ground - 34;
      P.push(`<rect x="-4" y="${ty}" width="${W + 8}" height="40" rx="6" fill="#1b2030"/>`);
      for (let x = 10; x < W; x += 46) P.push(`<rect x="${x}" y="${ty + 8}" width="34" height="16" rx="2" fill="#f1d6a0" opacity="${(0.55 + r() * 0.4).toFixed(2)}"/>`);
      P.push(`<circle cx="${W * 0.42}" cy="${ty + 18}" r="5" fill="#1b2030"/><circle cx="${W * 0.42 + 9}" cy="${ty + 17}" r="5" fill="#1b2030"/>`);
      P.push(`<rect y="${ground + 6}" width="${W}" height="2" fill="#c8553d" opacity=".7"/><rect y="${ground + 8}" width="${W}" height="${H}" fill="${near}"/>`);
      break;
    }
    case 'store': {
      city(ground * 0.5, far, 6, false);
      P.push(`<rect y="${ground}" width="${W}" height="${H - ground}" fill="${near}"/>`);
      const sx = W * 0.3;
      P.push(`<circle cx="${sx + 80}" cy="${ground - 30}" r="90" fill="url(#${id}l)" opacity=".5"/>`);
      P.push(`<rect x="${sx}" y="${ground - 70}" width="160" height="70" fill="#1c2230"/><rect x="${sx + 8}" y="${ground - 58}" width="144" height="52" fill="#f5e7c4" opacity=".85"/><rect x="${sx}" y="${ground - 84}" width="160" height="14" fill="#c8553d"/>`);
      for (let i = 0; i < 5; i++) P.push(`<rect x="${sx + 18 + i * 26}" y="${ground - 50}" width="18" height="40" fill="#d8c79f" opacity=".7"/>`);
      break;
    }
    case 'stairs': {
      P.push(`<rect width="${W}" height="${H}" fill="#1a1612" opacity=".6"/>`);
      for (let i = 0; i < 9; i++) P.push(`<rect x="${i * 44}" y="${H - 30 - i * 18}" width="${W}" height="18" fill="${i % 2 ? '#2a231d' : '#231d18'}"/>`);
      P.push(`<circle cx="${W * 0.8}" cy="34" r="70" fill="url(#${id}l)" opacity=".55"/><rect x="${W * 0.8 - 6}" y="20" width="12" height="16" fill="#f3d39a"/>`);
      for (let i = 0; i < 6; i++) P.push(`<rect x="${(80 + r() * 220).toFixed(1)}" y="${(H - 40 - r() * 100).toFixed(1)}" width="${(8 + r() * 14).toFixed(1)}" height="${(6 + r() * 8).toFixed(1)}" fill="#d9cdb4" opacity=".7" transform="rotate(${(r() * 60 - 30).toFixed(0)})"/>`);
      break;
    }
    case 'lights': {
      city(ground * 0.7, far, 10, true);
      P.push(`<path d="M-10 ${H * 0.18} Q ${W / 2} ${H * 0.42} ${W + 10} ${H * 0.16}" stroke="#2a2a33" fill="none"/>`);
      for (let i = 0; i < 14; i++) {
        const t = i / 13, x = -10 + t * (W + 20), y = H * 0.18 + Math.sin(t * Math.PI) * H * 0.2 - t * 4;
        P.push(`<circle cx="${x.toFixed(1)}" cy="${(y + 4).toFixed(1)}" r="10" fill="url(#${id}l)" opacity=".6"/><circle cx="${x.toFixed(1)}" cy="${(y + 4).toFixed(1)}" r="2.6" fill="${i % 3 === 0 ? '#e07a5f' : '#ffe2a8'}" class="tw" style="animation-delay:${(i * 0.3).toFixed(1)}s"/>`);
      }
      P.push(`<rect y="${ground}" width="${W}" height="${H - ground}" fill="${near}"/>`);
      break;
    }
    case 'road':
    case 'fork': {
      hills(ground - 6, 24, far);
      P.push(`<rect y="${ground}" width="${W}" height="${H - ground}" fill="${near}"/>`);
      const cx = W / 2;
      if (motif === 'fork') {
        P.push(`<path d="M${cx - 30} ${H} L${cx - 4} ${ground + 18} L${cx - 70} ${ground} L${cx - 64} ${ground} L${cx} ${ground + 14} L${cx + 64} ${ground} L${cx + 70} ${ground} L${cx + 4} ${ground + 18} L${cx + 30} ${H} Z" fill="#2a2e3a"/>`);
        P.push(`<path d="M${cx} ${H} L${cx} ${ground + 16} L${cx + 67} ${ground}" stroke="#c8553d" stroke-width="1.5" fill="none" class="thread-draw"/>`);
      } else {
        P.push(`<path d="M${cx - 70} ${H} L${cx - 3} ${ground} L${cx + 3} ${ground} L${cx + 70} ${H} Z" fill="#232733"/>`);
        for (let y = ground + 6; y < H; y += 14) P.push(`<rect x="${cx - 1}" y="${y}" width="2" height="${6 + (y - ground) / 8}" fill="#e9e3d8" opacity=".5"/>`);
        P.push(`<circle cx="${cx + 110}" cy="${ground - 40}" r="40" fill="url(#${id}l)" opacity=".6"/><rect x="${cx + 108}" y="${ground - 40}" width="3" height="40" fill="#0b0d12"/>`);
      }
      break;
    }
    case 'titlecity': {
      city(ground * 0.75, far, 14, true);
      city(ground * 0.42, near, 10, true);
      P.push(`<rect y="${ground}" width="${W}" height="${H - ground}" fill="${near}"/>`);
      const ax = W * 0.18, ay = ground - ground * 0.3, bx = W * 0.8, by = ground - ground * 0.22;
      P.push(`<rect x="${ax - 3}" y="${ay - 4}" width="7" height="9" fill="#ffd9a0"/><rect x="${bx - 3}" y="${by - 4}" width="7" height="9" fill="#ffd9a0"/>`);
      P.push(`<circle cx="${ax}" cy="${ay}" r="22" fill="url(#${id}l)" opacity=".7"/><circle cx="${bx}" cy="${by}" r="22" fill="url(#${id}l)" opacity=".7"/>`);
      P.push(`<path d="M${ax} ${ay} C ${W * 0.35} ${ay - 150}, ${W * 0.62} ${by - 170}, ${bx} ${by}" stroke="#c8553d" stroke-width="1.6" fill="none" class="thread-draw"/>`);
      break;
    }
    default:
      city(ground * 0.55, far, 6, true);
      city(ground * 0.32, near, 6, true);
      P.push(`<rect y="${ground}" width="${W}" height="${H - ground}" fill="${near}"/>`);
  }
  if (mood === 'rain') for (let i = 0; i < 70; i++) {
    const x = r() * (W + 40), y = r() * H;
    P.push(`<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 6).toFixed(1)}" y2="${(y + 16).toFixed(1)}" stroke="#a9b7cf" stroke-width=".6" opacity="${(0.15 + r() * 0.3).toFixed(2)}"/>`);
  }
  P.push(`<rect width="${W}" height="${H}" fill="url(#${id}v)"/>`);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${P.join('')}</svg>`;
}

/** 人物頭像：姓氏＋依名字決定的顏色 */
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const h = hash(name);
  const hue = [12, 28, 200, 220, 160, 340, 260, 40][h % 8];
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.45, background: `linear-gradient(145deg, hsl(${hue} 32% 34%), hsl(${(hue + 30) % 360} 30% 18%))` }}>
      {name.slice(1, 2) || name.slice(0, 1)}
    </span>
  );
}
