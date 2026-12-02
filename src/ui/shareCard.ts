// 結局分享卡：只包含遊戲內虛構內容，不含玩家輸入的任何個人設定。
import type { LifeSummary } from '../engine/endings';

const W = 1080;
const H = 1350;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const ch of text) {
    if (ch === '\n') {
      lines.push(cur);
      cur = '';
      continue;
    }
    if (ctx.measureText(cur + ch).width > maxW) {
      lines.push(cur);
      cur = ch;
    } else cur += ch;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function drawShareCard(canvas: HTMLCanvasElement, s: LifeSummary, rarityText: string) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const serif = '"Noto Serif TC","Songti TC","PMingLiU",serif';
  const sans = '-apple-system,"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#171a22');
  g.addColorStop(1, '#0d0f14');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(233,227,216,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  ctx.strokeStyle = '#C8553D';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2, 200);
  ctx.bezierCurveTo(W / 2, 175, W / 2 + 40, 165, W / 2 + 70, 150);
  ctx.stroke();
  ctx.fillStyle = '#8f8c88';
  ctx.textAlign = 'center';
  ctx.font = `500 28px ${sans}`;
  ctx.fillText('如 果 ， 那 時 候', W / 2, 130);

  ctx.fillStyle = '#E9E3D8';
  ctx.font = `600 66px ${serif}`;
  let y = 270;
  for (const ln of wrap(ctx, s.title, W - 200)) {
    ctx.fillText(ln, W / 2, y);
    y += 84;
  }
  ctx.fillStyle = '#cfc8bc';
  ctx.font = `400 34px ${serif}`;
  y += 10;
  for (const ln of wrap(ctx, s.subtitle, W - 220)) {
    ctx.fillText(ln, W / 2, y);
    y += 54;
  }

  // 數據
  y += 40;
  const items = [
    [String(s.finalAge), '歲走完這一生'],
    [String(s.relationships), '段感情'],
    [String(s.crushes), '次心動'],
  ];
  const colW = (W - 200) / 3;
  items.forEach(([v, l], i) => {
    const x = 100 + colW * i + colW / 2;
    ctx.fillStyle = '#E9E3D8';
    ctx.font = `600 72px ${serif}`;
    ctx.fillText(v, x, y + 60);
    ctx.fillStyle = '#8f8c88';
    ctx.font = `400 26px ${sans}`;
    ctx.fillText(l, x, y + 104);
  });
  y += 170;

  ctx.textAlign = 'left';
  const rows: [string, string][] = [
    ['改變人生的事', s.turningPoint],
    ['最深的遺憾', s.regret],
    ['最後', s.finalState],
  ];
  for (const [k, v] of rows) {
    ctx.fillStyle = '#7C8DB0';
    ctx.font = `500 24px ${sans}`;
    ctx.fillText(k, 120, y);
    y += 42;
    ctx.fillStyle = '#E9E3D8';
    ctx.font = `400 30px ${serif}`;
    for (const ln of wrap(ctx, v, W - 240).slice(0, 2)) {
      ctx.fillText(ln, 120, y);
      y += 44;
    }
    y += 18;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#C8553D';
  ctx.fillRect(W / 2 - 40, H - 270, 80, 3);
  ctx.fillStyle = '#E9E3D8';
  ctx.font = `italic 400 36px ${serif}`;
  let qy = H - 210;
  for (const ln of wrap(ctx, `「${s.quote}」`, W - 220).slice(0, 2)) {
    ctx.fillText(ln, W / 2, qy);
    qy += 50;
  }
  ctx.fillStyle = 'rgba(143,140,136,0.9)';
  ctx.font = `400 22px ${sans}`;
  ctx.fillText(rarityText, W / 2, H - 92);
  ctx.fillText('PROJECT 001 · 虛構人生模擬', W / 2, H - 60);
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, 'image/png');
}
