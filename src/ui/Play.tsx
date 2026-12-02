import { useEffect, useRef, useState } from 'react';
import type { ChoiceResult } from '../engine/game';
import { CATEGORY_LABEL, type Category } from '../engine/eventTypes';
import { ACTIVE, STAGE_LABEL, npcClue } from '../engine/relationship';
import { EDU_LABEL } from '../engine/character';
import { knownAbout } from '../engine/kit';
import type { WorldState } from '../engine/types';
import { loadMirror, type Prefs } from './storage';
import type { Scene } from '../engine/types';
import { Avatar, SceneArt } from './SceneArt';

const NUM = ['零', '一', '兩', '三', '四', '五', '六', '七', '八', '九', '十'];
const yearsLabel = (d: number) => (d < 1 ? '' : d <= 10 ? `${NUM[d]}年後` : `${d} 年後`);
/** 細緻的時間轉場：幾天後、兩週後、三個月後、兩年後 */
function jumpLabel(prev: number, now: number): string {
  const d = now - prev;
  if (d < 0.015) return '';
  if (d < 0.035) return '幾天後';
  if (d < 0.07) return '兩週後';
  if (d < 0.12) return '一個月後';
  if (d < 0.92) {
    const m = Math.round(d * 12);
    return `${m <= 10 ? NUM[m] : m}個月後`;
  }
  return yearsLabel(Math.max(1, Math.round(d)));
}
/** 分層顯示：敘事、對白、內心獨白 */
export function Prose({ text, className }: { text: string; className?: string }) {
  const lines = text.split('\n');
  return (
    <div className={className}>
      {lines.map((l, i) => {
        if (!l.trim()) return <div className="gap" key={i} />;
        const t = l.trim();
        if (/^（.*）$/.test(t)) return <p className="inner" key={i}>{t.slice(1, -1)}</p>;
        if (/^〔.*〕$/.test(t)) return <p className="aside" key={i}>{t.slice(1, -1)}</p>;
        if (/^「/.test(t) || /^[^。，「]{1,8}：「/.test(t)) return <p className="say" key={i}>{t}</p>;
        return <p key={i}>{t}</p>;
      })}
    </div>
  );
}

type Sheet = null | 'people' | 'path' | 'menu';

const feelWord = (v: number, words: [string, string, string, string]) => (v >= 70 ? words[0] : v >= 50 ? words[1] : v >= 30 ? words[2] : words[3]);

export function Play({
  st,
  prefs,
  setPrefs,
  onChoose,
  onEnd,
  onRewind,
  onExit,
}: {
  st: WorldState;
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  onChoose: (i: number) => ChoiceResult | null;
  onEnd: () => void;
  onRewind: (choiceIndex: number) => void;
  onExit: () => void;
}) {
  const [, force] = useState(0);
  const [res, setRes] = useState<ChoiceResult | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [cwOpen, setCwOpen] = useState(false);
  const [confirmRewind, setConfirmRewind] = useState<number | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const sc = st.pending;

  useEffect(() => setCwOpen(false), [sc?.eventId, st.turn]);

  const [shown, setShown] = useState<{ sc: Scene; prevAge: number | null; age: number } | null>(null);
  const pick = (i: number) => {
    if (sc) setShown({ sc, prevAge: prevAt(), age: st.player.age });
    const r = onChoose(i);
    setRes(r);
    force((x) => x + 1);
  };
  const next = () => {
    setRes(null);
    if (st.ended || !st.pending) onEnd();
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const lastLog = st.log[st.log.length - 1];
  function prevAt() {
    const l = st.log[st.log.length - 1];
    return l ? l.at ?? l.age : null;
  }
  const head = (scene: Scene, prevAge: number | null, age: number) => {
    const n = scene.npcId ? st.npcs.find((x) => x.id === scene.npcId) : undefined;
    const rel = n ? st.rels[n.id] : undefined;
    const jump = prevAge === null ? '故事從這裡開始' : jumpLabel(prevAge, age);
    return (
      <>
        <SceneArt seed={`${st.seeds.fate}-${scene.eventId}-${Math.floor(age)}`} category={scene.category} eventId={scene.eventId} age={age} />
        <div className="scenehead">
          {jump && <div className="jump">{jump}</div>}
          <span className="cat">{CATEGORY_LABEL[scene.category as Category]}</span>
          {scene.major && <span className="major">人生岔路</span>}
          <h2>{scene.title}</h2>
          {n && (
            <div className="who">
              <Avatar name={n.name} size={34} />
              <div>
                <b>{n.name}</b>
                <span>{rel ? STAGE_LABEL[rel.stage] : '第一次見面'}</span>
              </div>
            </div>
          )}
        </div>
      </>
    );
  };
  const progress = Math.min(100, ((st.player.age - st.player.startAge) / Math.max(1, 85 - st.player.startAge)) * 100);
  const showing = res ? lastLog : null;

  return (
    <div className="app" ref={topRef}>
      <div className="topbar">
        <div className="age">{showing ? `${showing.age} 歲` : sc?.ageLabel ?? ''}</div>
        <div className="bar" aria-hidden="true">
          <i style={{ width: `${progress}%` }} />
        </div>
        <button className="iconbtn" onClick={() => setSheet('people')}>
          人
        </button>
        <button className="iconbtn" onClick={() => setSheet('path')}>
          足跡
        </button>
        <button className="iconbtn" onClick={() => setSheet('menu')} aria-label="選單">
          ⋯
        </button>
      </div>
      <div className="wrap">
        {showing ? (
          <div className="scene" key={'r' + st.turn}>
            {shown ? head(shown.sc, shown.prevAge, shown.age) : <h2>{showing.title}</h2>}
            <Prose className="narr" text={showing.text} />
            <div className="result">
              <div className="you">你選擇了：{res!.choiceLabel}</div>
              <Prose text={res!.result} />
            </div>
            {res!.mirror && <MirrorLine m={res!.mirror} />}
            <div style={{ marginTop: 22 }}>
              <button className="btn primary" onClick={next}>
                {st.ended || !st.pending ? '走到人生的盡頭' : '繼續'}
              </button>
            </div>
          </div>
        ) : sc ? (
          <div className="scene" key={'s' + st.turn}>
            {head(sc, prevAt(), st.player.age)}
            {sc.cw && !cwOpen ? (
              <div className="cw">
                <b>內容提醒：</b>這段情節涉及「{sc.cw.join('、')}」。
                <div className="stack" style={{ marginTop: 12 }}>
                  <button className="btn" onClick={() => setCwOpen(true)}>
                    繼續閱讀
                  </button>
                  <button
                    className="btn ghost"
                    onClick={() => {
                      const safe = sc.choices.findIndex((c) => c.tags.some((t) => ['self', 'disclose', 'boundary', 'care'].includes(t)));
                      pick(safe >= 0 ? safe : 0);
                    }}
                  >
                    略過（以照顧自己的方式帶過）
                  </button>
                </div>
              </div>
            ) : (
              <>
                <Prose className="narr" text={sc.text} />
                <div className="choices stack">
                  {sc.choices.map((c, i) => (
                    <button key={i} className="btn" onClick={() => pick(i)}>
                      {c.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="scene">
            <h2>這一生，走到了這裡。</h2>
            <button className="btn primary" onClick={onEnd}>
              回顧這一生
            </button>
          </div>
        )}
      </div>

      {sheet && <div className="sheet-backdrop" onClick={() => setSheet(null)} />}
      {sheet === 'people' && <PeopleSheet st={st} />}
      {sheet === 'path' && (
        <div className="sheet" role="dialog" aria-label="人生足跡">
          <h3>人生足跡</h3>
          {confirmRewind !== null && (
            <div className="cw">
              回到這個岔路口，之後發生的一切都會消失，世界會在相同的條件下重新展開。確定嗎？
              <div className="stack" style={{ marginTop: 10 }}>
                <button
                  className="btn primary"
                  onClick={() => {
                    const ci = confirmRewind;
                    setConfirmRewind(null);
                    setSheet(null);
                    setRes(null);
                    onRewind(ci);
                  }}
                >
                  回到那一天
                </button>
                <button className="btn ghost" onClick={() => setConfirmRewind(null)}>
                  取消
                </button>
              </div>
            </div>
          )}
          <div className="tl">
            {[...st.log].reverse().map((l, i) => {
              const idx = st.log.length - 1 - i;
              const cr = st.crossroads.find((c) => c.turn === l.turn);
              return (
                <div key={idx} className={'it' + (l.major ? ' mj' : '')}>
                  <div className="a">{l.age} 歲・{CATEGORY_LABEL[l.category as Category]}</div>
                  <div>{l.title}</div>
                  <div className="c">→ {l.choice}</div>
                  {cr && (
                    <button className="linkbtn" onClick={() => setConfirmRewind(cr.choiceIndex)}>
                      回到這個岔路
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {sheet === 'menu' && (
        <div className="sheet" role="dialog" aria-label="選單">
          <h3>選單</h3>
          <div className="stack">
            <label className="toggle">
              <input type="checkbox" checked={prefs.textSize === 'l'} onChange={(e) => setPrefs({ ...prefs, textSize: e.target.checked ? 'l' : 'm' })} />
              放大文字
            </label>
            <p className="note">世界代碼：{[st.seeds.player, st.seeds.cast, st.seeds.fate].map((x) => x.toString(36)).join('-')}（輸入同一組代碼，可以在同一個世界重新出生）</p>
            <button className="btn" onClick={onExit}>
              暫停，回到首頁
              <small>進度會自動保存在這台裝置</small>
            </button>
            <button className="btn ghost" onClick={() => setSheet(null)}>
              關閉
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PeopleSheet({ st }: { st: WorldState }) {
  const [tab, setTab] = useState<'people' | 'me'>('people');
  const P = st.player;
  const rels = Object.values(st.rels).sort((a, b) => (ACTIVE.includes(b.stage) ? 1 : 0) - (ACTIVE.includes(a.stage) ? 1 : 0) || b.lastInteractionTurn - a.lastInteractionTurn);
  return (
    <div className="sheet" role="dialog" aria-label="人物">
      <div className="tabs">
        <button className={tab === 'people' ? 'on' : ''} onClick={() => setTab('people')}>
          生命中的人
        </button>
        <button className={tab === 'me' ? 'on' : ''} onClick={() => setTab('me')}>
          你
        </button>
      </div>
      {tab === 'people' ? (
        rels.length === 0 ? (
          <p className="note">你還沒有遇見什麼特別的人。</p>
        ) : (
          rels.map((r) => {
            const n = st.npcs.find((x) => x.id === r.npcId)!;
            const close = r.p.trust > 55 || ACTIVE.includes(r.stage) || r.stage === 'ended';
            return (
              <div className="person" key={r.npcId}>
                <span className="nm">{n.name}</span>
                <span className="st">{n.status === 'deceased' ? '已離世' : STAGE_LABEL[r.stage]}</span>
                <div className="meta">
                  {Math.floor(P.age + n.ageOffset)} 歲・{n.bg.occupation}
                  {close && `・${EDU_LABEL[n.bg.education]}・${n.bg.hometown}人`}
                  {close && n.bg.maritalHistory !== 'never' && `・${n.bg.maritalHistory === 'divorced' ? '離過婚' : '曾失去伴侶'}`}
                  {close && n.bg.hasKids && '・有孩子'}
                  <br />
                  相遇：{r.metAge} 歲，{r.metHow}
                  {r.endReason && <>・{r.endReason}</>}
                </div>
                <div className="clue">{npcClue(n, r)}</div>
                {knownAbout(st, n).length > 0 && <div className="known">你知道的事：{knownAbout(st, n).join("・")}</div>}
                {r.stage !== 'ended' && (
                  <div className="meta">
                    你對{n.gender === 'female' ? '她' : '他'}：{feelWord(r.p.crush, ['很心動', '有好感', '淡淡的', '沒什麼感覺'])}・{feelWord(r.p.security, ['很安心', '還算安心', '有點不安', '很不安'])}
                    {ACTIVE.includes(r.stage) && <>・{feelWord(r.p.drain, ['很累', '有點累', '還好', '輕鬆'])}</>}
                  </div>
                )}
                {close && r.p.trust > 65 && <div className="meta">你知道的一件事：{n.goal}。</div>}
              </div>
            );
          })
        )
      ) : (
        <div>
          <div className="person">
            <div className="meta">
              {P.bg.occupation}・{EDU_LABEL[P.bg.education]}・住在{P.bg.city}
              {P.kids > 0 && `・${P.kids} 個孩子`}
            </div>
            <div className="clue">
              {feelWord(P.stats.mood, ['日子過得很好。', '日子還不錯。', '最近有點低落。', '最近很辛苦。'])}
              {feelWord(P.stats.energy, ['精力充沛，', '還有力氣，', '有點疲憊，', '累到快撐不住，'])}
              {feelWord(P.stats.social, ['身邊有很多人。', '有幾個說得上話的朋友。', '朋友不多。', '常常覺得一個人。'])}
              {feelWord(P.stats.money, ['手頭寬裕。', '經濟穩定。', '手頭有點緊。', '為錢煩惱。'])}
            </div>
          </div>
          <p className="note">你的選擇會慢慢累積成一些傾向，結局時會告訴你。這些只是遊戲裡的紀錄，不是人格鑑定。</p>
        </div>
      )}
    </div>
  );
}

function MirrorLine({ m }: { m: { text: string; key: string } }) {
  const prev = loadMirror().filter((h) => h.keys.includes(m.key));
  return (
    <div className="mirrorline">
      <span className="mk">鏡子</span>
      {m.text}
      {prev.length > 0 && <div className="mprev">{prev[0].name ? `上一世的${prev[0].name}，也是這樣。` : '上一世的你，也是這樣。'}</div>}
    </div>
  );
}
