// 一場戲：時間、地點、光線、對方的樣子、兩難的選擇。選完之後，只看得到變化的方向。
import { useEffect, useRef, useState } from 'react';
import { BRAND } from '../brand';
import { CAST } from '../cast';
import { choose, personOf, type Heart, type State } from '../engine';
import { EVENTS } from '../events';
import { Art } from './Art';
import { cluesOf, KIND_NOTE, shiftHint, STAGE_LABEL, worryKnown } from './clues';

export function Prose({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div className={'prose ' + className}>
      {text
        .split('\n')
        .filter((l) => l.trim())
        .map((l, i) => (
          <p key={i} className={/^「/.test(l) ? 'say' : /^（/.test(l) ? 'inner' : ''}>
            {l}
          </p>
        ))}
    </div>
  );
}

interface After {
  label: string;
  result: string;
  hint: string | null;
}

export function Play({ s, onChange, onRewind, onEnd, onHome }: { s: State; onChange: () => void; onRewind: (i: number) => void; onEnd: () => void; onHome: () => void }) {
  const [after, setAfter] = useState<After | null>(null);
  const [sheet, setSheet] = useState<'none' | 'people' | 'trail'>('none');
  const top = useRef<HTMLDivElement>(null);
  const pd = s.pending;

  useEffect(() => {
    top.current?.scrollIntoView({ block: 'start' });
  }, [pd?.eventId, s.choices.length, after]);

  const pick = (i: number) => {
    if (!pd) return;
    const who = personOf(s, pd.who);
    const before: Heart | undefined = who ? { ...who.heart } : undefined;
    const r = choose(s, i);
    setAfter({ label: r.label, result: r.result, hint: shiftHint(who, before) });
    onChange();
  };

  const go = () => {
    setAfter(null);
    if (!s.pending) onEnd();
  };

  const last = s.log[s.log.length - 1];
  const ev = pd ? EVENTS.find((e) => e.id === pd.eventId) : undefined;

  return (
    <div className="play" ref={top}>
      <header className="bar">
        <button className="brand-mini" onClick={onHome} aria-label="回到開頭">
          {BRAND.title}
        </button>
        <nav>
          <button onClick={() => setSheet('people')}>他們</button>
          <button onClick={() => setSheet('trail')}>足跡</button>
        </nav>
      </header>

      {after && last ? (
        <article className="scene after" key={'a' + s.choices.length}>
          <p className="stamp">{last.age} 歲 · {last.place}</p>
          <p className="chosen">{after.label}</p>
          <Prose text={after.result} />
          {after.hint && <p className="hint-line">{after.hint}</p>}
          <button className="btn primary next" onClick={go}>
            {s.pending ? (s.pending.jump === '同一天' ? '繼續' : s.pending.jump) : '這一生，走到了這裡'}
          </button>
        </article>
      ) : pd ? (
        <article className="scene" key={'s' + s.choices.length}>
          <div className="scene-art">
            <Art scene={(ev && typeof ev.scene === 'string' ? ev.scene : pd.scene) || 'night'} stamp={pd.stamp} seedKey={pd.eventId + s.seed} />
            <span className="jump">{pd.jump}</span>
          </div>
          <p className="stamp">{pd.stamp}</p>
          <h2 className="scene-title">{pd.title}</h2>
          <p className="place">
            {pd.place}
            <span> · {pd.light}</span>
          </p>
          <Prose text={pd.text} />
          {pd.look && <p className="look">{pd.look}</p>}
          {pd.fork && <p className="fork-mark">這是一個會被記很久的時刻</p>}
          <div className="choices">
            {pd.choices.map((c, i) => {
              const kind = ev?.choices[c.orig]?.kind;
              return (
                <button key={i} className="choice" onClick={() => pick(i)}>
                  <span className="choice-label">{c.label}</span>
                  {kind && <span className="choice-note">{KIND_NOTE[kind]}</span>}
                </button>
              );
            })}
          </div>
        </article>
      ) : (
        <article className="scene after">
          <button className="btn primary" onClick={onEnd}>
            看看這一生
          </button>
        </article>
      )}

      {sheet !== 'none' && (
        <div className="sheet-wrap" onClick={() => setSheet('none')}>
          <aside className="sheet" onClick={(e) => e.stopPropagation()}>
            <button className="sheet-close" onClick={() => setSheet('none')} aria-label="關閉">
              ×
            </button>
            {sheet === 'people' ? <People s={s} /> : <Trail s={s} onRewind={(i) => (setSheet('none'), setAfter(null), onRewind(i))} />}
          </aside>
        </div>
      )}
    </div>
  );
}

function People({ s }: { s: State }) {
  const met = s.people.filter((p) => p.stage !== 'none');
  return (
    <div>
      <p className="eyebrow">你遇見的人</p>
      <p className="sheet-note">你看不到{'他們'}心裡的分數，只看得到他們的樣子。</p>
      {met.length === 0 && <p className="sheet-note">還沒有。也許下一個轉角就會遇見。</p>}
      {met.map((p) => {
        const c = CAST[p.id];
        return (
          <section key={p.id} className="person">
            <h3>
              {p.name} <small>{c.job} · {STAGE_LABEL[p.stage]}</small>
            </h3>
            <p className="tagline">{c.tagline}</p>
            {p.stage !== 'gone' && p.stage !== 'ended' ? (
              <ul className="clues">
                {cluesOf(p).map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            ) : (
              <p className="clues-gone">{p.endReason ?? '你們的故事，停在了那裡。'}</p>
            )}
            <p className="worry">{worryKnown(s, p) ? '你後來才知道：' + c.worry + '。' : '有一件事，' + (p.gender === 'female' ? '她' : '他') + '還沒有告訴你。'}</p>
          </section>
        );
      })}
    </div>
  );
}

export function Trail({ s, onRewind }: { s: State; onRewind: (i: number) => void }) {
  return (
    <div>
      <p className="eyebrow">足跡</p>
      <p className="sheet-note">標著金色的是岔路口。你可以回到那裡，走另一條路。</p>
      <ol className="trail">
        {s.log.map((l) => (
          <li key={l.i} className={l.fork ? 'fork' : ''}>
            <span className="t-age">{l.age} 歲</span>
            <div>
              <b>{l.title}</b>
              {l.who && <span className="t-who"> · {l.who}</span>}
              <p>{l.choice}</p>
              {l.fork && (
                <button className="btn link small" onClick={() => onRewind(l.i)}>
                  回到這個岔路 ↺
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
