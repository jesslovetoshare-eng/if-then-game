// 場景插圖：品牌色的線條插畫，依地點與時間變化。全部是 SVG，不用外部圖片。
import { useMemo } from 'react';

type Tod = 'night' | 'dawn' | 'day' | 'dusk';

export function todOf(stamp: string): Tod {
  if (/深夜|凌晨|夜|晚上|十一點/.test(stamp)) return 'night';
  if (/清晨|早上|上午/.test(stamp)) return 'dawn';
  if (/黃昏|傍晚|下班|晚餐/.test(stamp)) return 'dusk';
  return 'day';
}

const SKY: Record<Tod, [string, string]> = {
  night: ['#22160f', '#3B2A20'],
  dawn: ['#f3e3d6', '#e9c9bf'],
  day: ['#FBF5EE', '#f1e6d6'],
  dusk: ['#e9cfa8', '#b9707a'],
};

function rnd(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 每種場景的前景線稿（座標系 400 × 240） */
function motif(scene: string, ink: string, glow: string, r: () => number) {
  const L = { stroke: ink, strokeWidth: 1.4, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const win = (x: number, y: number, w: number, h: number, lit = true) => (
    <g key={`${x}-${y}`}>
      {lit && <rect x={x} y={y} width={w} height={h} fill={glow} opacity={0.55} />}
      <rect x={x} y={y} width={w} height={h} {...L} />
    </g>
  );
  const two = (x: number, y = 200) => (
    <g {...L}>
      <circle cx={x} cy={y - 52} r={7} />
      <path d={`M${x} ${y - 45} L${x} ${y - 14} M${x} ${y - 14} L${x - 6} ${y} M${x} ${y - 14} L${x + 6} ${y} M${x} ${y - 38} L${x + 9} ${y - 24}`} />
      <circle cx={x + 26} cy={y - 50} r={7} />
      <path d={`M${x + 26} ${y - 43} L${x + 26} ${y - 14} M${x + 26} ${y - 14} L${x + 20} ${y} M${x + 26} ${y - 14} L${x + 32} ${y} M${x + 26} ${y - 36} L${x + 17} ${y - 24}`} />
    </g>
  );
  switch (scene) {
    case 'platform':
    case 'train':
      return (
        <g>
          <path d="M0 196 L400 196 M0 204 L400 204" {...L} />
          <rect x={30} y={96} width={300} height={86} rx={10} {...L} />
          {[50, 110, 170, 230].map((x) => win(x, 112, 44, 30))}
          <path d="M282 112 L282 182 M310 112 L310 182" {...L} />
          <path d="M340 40 L340 196 M330 40 L370 40" {...L} />
          <circle cx={360} cy={56} r={8} fill={glow} opacity={0.8} />
          {two(355, 196)}
        </g>
      );
    case 'store':
      return (
        <g>
          <rect x={80} y={70} width={240} height={130} {...L} />
          <rect x={80} y={70} width={240} height={22} fill={glow} opacity={0.5} />
          {win(96, 104, 98, 80)}
          {win(206, 104, 98, 80)}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
            <path key={i} d={`M${20 + i * 40 + r() * 10} ${20 + r() * 30} l-6 18`} stroke={ink} strokeWidth={0.8} opacity={0.5} />
          ))}
          <path d="M0 200 L400 200" {...L} />
          {two(330, 200)}
        </g>
      );
    case 'cafe':
      return (
        <g>
          <path d="M0 200 L400 200" {...L} />
          <path d="M120 40 L120 70 M280 40 L280 70" {...L} />
          <path d="M106 70 L134 70 L128 82 L112 82 Z M266 70 L294 70 L288 82 L272 82 Z" {...L} fill={glow} fillOpacity={0.7} />
          <rect x={140} y={150} width={120} height={6} {...L} />
          <path d="M160 156 L160 200 M240 156 L240 200" {...L} />
          <path d="M178 140 h18 v10 h-18 z M204 140 h18 v10 h-18 z" {...L} />
          <path d="M187 132 q4 -6 0 -12 M213 132 q4 -6 0 -12" {...L} opacity={0.6} />
        </g>
      );
    case 'wedding':
      return (
        <g>
          {Array.from({ length: 14 }, (_, i) => (
            <circle key={i} cx={20 + i * 28} cy={40 + Math.sin(i) * 10} r={3} fill={glow} />
          ))}
          <path d="M10 40 Q200 70 390 40" {...L} />
          <rect x={150} y={130} width={100} height={70} {...L} />
          <rect x={164} y={104} width={72} height={26} {...L} />
          <rect x={178} y={86} width={44} height={18} {...L} />
          <path d="M0 200 L400 200" {...L} />
          {two(60, 200)}
        </g>
      );
    case 'studio':
      return (
        <g>
          <path d="M0 200 L400 200" {...L} />
          <path d="M150 200 L190 60 L230 200 M170 130 L210 130" {...L} />
          <rect x={155} y={56} width={70} height={84} {...L} fill={glow} fillOpacity={0.25} />
          <path d="M240 200 L240 120 L300 120 L300 200" {...L} />
          {win(40, 40, 70, 90, true)}
          <path d="M75 40 L75 130 M40 85 L110 85" {...L} />
        </g>
      );
    case 'hospital':
      return (
        <g>
          <path d="M0 200 L400 200" {...L} />
          <rect x={60} y={40} width={200} height={160} {...L} />
          {[0, 1, 2].map((rr) => [0, 1, 2, 3].map((c) => win(76 + c * 46, 56 + rr * 40, 30, 24, r() > 0.4)))}
          <path d="M300 40 v24 M288 52 h24" stroke={glow} strokeWidth={4} />
          <rect x={290} y={170} width={80} height={6} {...L} />
          <path d="M296 176 v24 M364 176 v24" {...L} />
          <circle cx={330} cy={150} r={7} {...L} />
          <path d="M330 157 L330 170" {...L} />
        </g>
      );
    case 'rooftop':
      return (
        <g>
          {Array.from({ length: 30 }, (_, i) => (
            <circle key={i} cx={r() * 400} cy={r() * 90} r={r() * 1.4 + 0.3} fill={glow} />
          ))}
          <path d="M0 150 L60 150 L60 120 L100 120 L100 140 L150 140 L150 100 L190 100 L190 150 L400 150" {...L} opacity={0.6} />
          <path d="M0 200 L400 200 M0 176 L400 176" {...L} />
          {Array.from({ length: 21 }, (_, i) => (
            <path key={i} d={`M${i * 20} 176 L${i * 20} 200`} {...L} />
          ))}
          {two(250, 176)}
        </g>
      );
    case 'kitchen':
    case 'home':
    case 'room':
      return (
        <g>
          <path d="M0 200 L400 200" {...L} />
          {win(250, 40, 100, 100, true)}
          <path d="M300 40 L300 140 M250 90 L350 90" {...L} />
          <path d="M60 200 L60 150 L200 150 L200 200 M60 150 L80 120 L180 120 L200 150" {...L} />
          <path d="M130 60 L130 92" {...L} />
          <path d="M116 92 L144 92 L136 106 L124 106 Z" {...L} fill={glow} fillOpacity={0.8} />
          {scene === 'kitchen' && <path d="M220 200 L220 160 L240 160 L240 200 M216 150 q14 -14 28 0" {...L} />}
        </g>
      );
    case 'balcony':
    case 'window':
      return (
        <g>
          <rect x={70} y={20} width={260} height={180} {...L} />
          <path d="M200 20 L200 200 M70 110 L330 110" {...L} />
          {Array.from({ length: 24 }, (_, i) => (
            <circle key={i} cx={80 + r() * 240} cy={30 + r() * 160} r={r() * 2 + 0.6} fill={glow} opacity={0.8} />
          ))}
          <path d="M0 214 L400 214" {...L} />
          {scene === 'balcony' && Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${70 + i * 20} 200 L${70 + i * 20} 230`} {...L} />)}
        </g>
      );
    case 'office':
      return (
        <g>
          <path d="M0 200 L400 200" {...L} />
          {[0, 1, 2, 3, 4].map((c) => win(30 + c * 72, 30, 56, 110, c % 2 === 0))}
          <rect x={120} y={160} width={160} height={6} {...L} />
          <rect x={170} y={130} width={60} height={30} {...L} fill={glow} fillOpacity={0.4} />
        </g>
      );
    case 'street':
      return (
        <g>
          <path d="M0 200 L400 200" {...L} />
          <path d="M300 200 L300 60 Q300 40 320 40 L340 40" {...L} />
          <path d="M330 40 L350 40 L346 50 L334 50 Z" {...L} />
          <path d="M290 200 L340 56 L370 200 Z" fill={glow} opacity={0.18} />
          <path d="M0 140 L40 140 L40 90 L90 90 L90 130 L140 130 L140 70 L180 70 L180 140 L230 140 L230 100 L260 100 L260 200" {...L} opacity={0.6} />
          {two(200, 200)}
        </g>
      );
    default:
      return (
        <g>
          {Array.from({ length: 40 }, (_, i) => (
            <circle key={i} cx={r() * 400} cy={r() * 140} r={r() * 1.6 + 0.3} fill={glow} />
          ))}
          <path d="M0 170 Q100 150 200 170 T400 170" {...L} />
          <path d="M0 200 L400 200" {...L} />
          <circle cx={310} cy={60} r={18} fill={glow} opacity={0.85} />
        </g>
      );
  }
}

export function Art({ scene, stamp, seedKey }: { scene: string; stamp: string; seedKey: string }) {
  const tod = todOf(stamp);
  const id = useMemo(() => 'g' + hash(seedKey).toString(36), [seedKey]);
  const [a, b] = SKY[tod];
  const dark = tod === 'night' || tod === 'dusk';
  const ink = dark ? '#f3e7d8' : '#3B2A20';
  const glow = tod === 'night' ? '#C9A96E' : tod === 'dusk' ? '#FBF5EE' : '#C9A96E';
  const content = useMemo(() => motif(scene, ink, glow, rnd(hash(seedKey))), [scene, ink, glow, seedKey]);
  return (
    <svg className="art" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" role="img" aria-label="場景插圖">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
        <radialGradient id={id + 'v'} cx="0.5" cy="0.45" r="0.75">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={dark ? 0.45 : 0.12} />
        </radialGradient>
      </defs>
      <rect width="400" height="240" fill={`url(#${id})`} />
      <g className="art-fg">{content}</g>
      <rect width="400" height="240" fill={`url(#${id}v)`} />
    </svg>
  );
}
