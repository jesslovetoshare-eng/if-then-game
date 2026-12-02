// 結局：不打分數。告訴你這一生的樣子、對方記得的版本，還有你可以回去的岔路。
import { useEffect, useRef, useState } from 'react';
import { BRAND } from '../brand';
import { endingOf, ENDING_ORDER, keyPeople, patternOf, povOf, summaryOf } from '../endings';
import { ageOf, type State } from '../engine';
import { Prose } from './Play';
import { markEnding, seenEndings } from './store';

export function Ending({ s, onRewind, onParallel, onNew }: { s: State; onRewind: (i: number) => void; onParallel: () => void; onNew: () => void }) {
  const e = endingOf(s);
  const [seen, setSeen] = useState<string[]>(seenEndings());
  const [card, setCard] = useState<string | null>(null);
  const marked = useRef(false);
  useEffect(() => {
    if (marked.current) return;
    marked.current = true;
    markEnding(e.id);
    setSeen(seenEndings());
    window.scrollTo(0, 0);
  }, [e.id]);

  const forks = s.log.filter((l) => l.fork);
  const people = keyPeople(s);
  const endAge = Math.floor(ageOf(s));

  return (
    <div className={'ending tone-' + e.tone}>
      <header className="ending-head">
        <p className="eyebrow">
          {s.me.name} · {s.me.startAge} 歲到 {endAge} 歲
        </p>
        <h1 className="ending-title">{e.title}</h1>
        <p className="ending-line">{e.line}</p>
      </header>

      <section className="block">
        <h2>這一生</h2>
        <Prose text={summaryOf(s)} />
      </section>

      <section className="block">
        <h2>你一再重複的樣子</h2>
        <p className="pattern">{patternOf(s)}</p>
      </section>

      {people.map((p) => {
        const pov = povOf(s, p);
        return pov ? (
          <section className="block pov" key={p.id}>
            <h2>{p.name}的版本</h2>
            <Prose text={pov} />
          </section>
        ) : null;
      })}

      {forks.length > 0 && (
        <section className="block">
          <h2>如果，那時候……</h2>
          <p className="sheet-note">回到其中一個岔路口，之前的一切都會一樣，只有那一刻起，由你重新決定。</p>
          <ul className="forks">
            {forks.map((l) => (
              <li key={l.i}>
                <button onClick={() => onRewind(l.i)}>
                  <span className="t-age">{l.age} 歲</span>
                  <span>
                    <b>{l.title}</b>
                    <small>你那時候選了：{l.choice}</small>
                  </span>
                  <span className="arrow">↺</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="block actions">
        <button className="btn primary" onClick={onParallel}>
          同一個開頭，再活一次
        </button>
        <button className="btn ghost" onClick={onNew}>
          換一段全新的人生
        </button>
        <button className="btn link" onClick={() => setCard(drawCard(s, e.title, e.line))}>
          做一張分享卡
        </button>
        {card && (
          <div className="card-out">
            <img src={card} alt="分享卡" />
            <a className="btn ghost" href={card} download={`如果那時候-${e.title}.png`}>
              下載圖片
            </a>
          </div>
        )}
        <p className="eyebrow center">
          已看過 {seen.length} / {ENDING_ORDER.length} 種結局
        </p>
      </section>
    </div>
  );
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > max) {
      ctx.fillText(line, x, y);
      y += lh;
      line = ch;
    } else line += ch;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lh;
}

/** 分享卡：只放結局與年紀，不放任何個資 */
export function drawCard(s: State, title: string, line: string): string {
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#FBF5EE';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#C9A96E';
  g.lineWidth = 3;
  g.strokeRect(60, 60, W - 120, H - 120);
  const serif = '"Noto Serif TC","Songti TC","PMingLiU",serif';
  g.fillStyle = '#7A2633';
  g.font = `500 34px ${serif}`;
  g.textAlign = 'center';
  g.fillText(BRAND.title, W / 2, 190);
  g.fillStyle = '#3B2A20';
  g.font = `600 120px ${serif}`;
  g.fillText(title, W / 2, 470);
  g.fillStyle = '#C9A96E';
  g.fillRect(W / 2 - 60, 530, 120, 3);
  g.fillStyle = '#3B2A20';
  g.font = `400 44px ${serif}`;
  let y = wrap(g, line, W / 2, 640, 780, 72);
  g.font = `400 34px ${serif}`;
  g.fillStyle = '#7A2633';
  const met = s.people.filter((p) => p.stage !== 'none').length;
  y = Math.max(y + 60, 880);
  g.fillText(`從 ${s.me.startAge} 歲到 ${Math.floor(ageOf(s))} 歲，遇見了 ${met} 個重要的人`, W / 2, y);
  g.fillText(`做了 ${s.log.length} 個選擇，其中 ${s.log.filter((l) => l.fork).length} 個是岔路口`, W / 2, y + 60);
  g.fillStyle = '#3B2A20';
  g.font = `400 30px ${serif}`;
  g.fillText('如果那時候，你說了另一句話呢？', W / 2, H - 200);
  g.fillStyle = '#C9A96E';
  g.font = `500 24px ${serif}`;
  g.fillText(BRAND.studio, W / 2, H - 120);
  return c.toDataURL('image/png');
}
