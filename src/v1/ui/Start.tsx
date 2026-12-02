// 開場：一鍵隨機，或用一句話寫出自己的開局
import { useState } from 'react';
import { BRAND } from '../brand';
import { ENDING_ORDER, ENDINGS } from '../endings';
import type { Gender, Pref, Rhythm, Setup, State } from '../engine';
import { Art } from './Art';
import { livesLived, loadSave, seenEndings } from './store';

type Status = 'single' | 'afterBreakup';
const G: [Gender, string][] = [
  ['female', '女生'],
  ['male', '男生'],
  ['nonbinary', '不想被定義的人'],
];
const P: [Pref, string][] = [
  ['men', '男生'],
  ['women', '女生'],
  ['any', '喜歡的人'],
];
const S: [Status, string][] = [
  ['single', '單身好一陣子了'],
  ['afterBreakup', '剛結束一段感情'],
];
const R: [Rhythm, string][] = [
  ['office', '朝九晚五'],
  ['night', '日夜顛倒'],
  ['free', '自由接案'],
];

function Cycle<T>({ opts, v, set }: { opts: [T, string][]; v: T; set: (v: T) => void }) {
  const i = opts.findIndex((o) => o[0] === v);
  return (
    <button className="word" onClick={() => set(opts[(i + 1) % opts.length][0])}>
      {opts[i][1]}
    </button>
  );
}

export function Start({ onStart, onContinue }: { onStart: (setup: Setup) => void; onContinue: () => void }) {
  const [custom, setCustom] = useState(false);
  const [age, setAge] = useState(26);
  const [gender, setGender] = useState<Gender>('female');
  const [pref, setPref] = useState<Pref>('men');
  const [status, setStatus] = useState<Status>('single');
  const [rhythm, setRhythm] = useState<Rhythm>('office');
  const save = loadSave();
  const seen = seenEndings();
  const lives = livesLived();

  return (
    <div className="start">
      <div className="start-art">
        <Art scene="platform" stamp="深夜" seedKey="title" />
      </div>
      <div className="start-body">
        <p className="eyebrow">{BRAND.studio}</p>
        <h1 className="title">{BRAND.title}</h1>
        <p className="lede">{BRAND.tagline}</p>
        <p className="lede soft">你會遇見四個人。每一個人都有自己的人生、自己說不出口的事。<br />你說的每一句話，他們都會記得，有些會在很多年後，才回到你身上。</p>

        {!custom ? (
          <div className="start-actions">
            <button className="btn primary" onClick={() => onStart({ mode: 'random' })}>
              隨機抽一段人生
            </button>
            <button className="btn ghost" onClick={() => setCustom(true)}>
              我想自己寫開頭
            </button>
            {save && (
              <button className="btn link" onClick={onContinue}>
                繼續上一段人生 →
              </button>
            )}
          </div>
        ) : (
          <div className="sentence">
            <p>
              我今年
              <span className="age">
                <button className="step" aria-label="小一歲" onClick={() => setAge(Math.max(22, age - 1))}>
                  −
                </button>
                <b>{age}</b>
                <button className="step" aria-label="大一歲" onClick={() => setAge(Math.min(35, age + 1))}>
                  ＋
                </button>
              </span>
              歲，是一個 <Cycle opts={G} v={gender} set={setGender} />，
            </p>
            <p>
              會心動的對象是 <Cycle opts={P} v={pref} set={setPref} />。
            </p>
            <p>
              現在的我 <Cycle opts={S} v={status} set={setStatus} />，
            </p>
            <p>
              過著 <Cycle opts={R} v={rhythm} set={setRhythm} /> 的生活。
            </p>
            <p className="hint">點底線的字可以換。</p>
            <div className="start-actions">
              <button className="btn primary" onClick={() => onStart({ mode: 'custom', age, gender, pref, status, rhythm })}>
                就從這裡開始
              </button>
              <button className="btn link" onClick={() => setCustom(false)}>
                ← 還是交給命運
              </button>
            </div>
          </div>
        )}

        {lives > 0 && (
          <div className="collection">
            <p className="eyebrow">你已經活過 {lives} 次 · 看過 {seen.length} / {ENDING_ORDER.length} 種結局</p>
            <div className="dots">
              {ENDING_ORDER.map((id) => (
                <span key={id} className={seen.includes(id) ? 'dot on' : 'dot'} title={seen.includes(id) ? ENDINGS[id].title : '還沒走到的人生'}>
                  {seen.includes(id) ? ENDINGS[id].title : '？'}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const GL: Record<Gender, string> = { female: '女生', male: '男生', nonbinary: '不想被定義的人' };
const RL: Record<Rhythm, string> = { office: '朝九晚五', night: '日夜顛倒', free: '自由接案' };

/** 身份卡：你是誰 */
export function Who({ s, onGo }: { s: State; onGo: () => void }) {
  const m = s.me;
  return (
    <div className="who">
      <p className="eyebrow">這一次，你是</p>
      <h2 className="who-name">{m.name}</h2>
      <p className="who-line">
        {m.startAge} 歲 · {GL[m.gender]} · 住在{m.city}
        <br />
        {m.job}，{RL[m.rhythm]}
      </p>
      <p className="who-text">{s.flags.afterBreakup ? '上一段感情結束的時候，你以為自己不會再那麼喜歡一個人了。' : '你單身好一陣子了。不是沒有人，只是一直沒有遇到，讓你想多停一下的人。'}</p>
      <p className="who-text soft">接下來的幾十年，會有人走進來，也會有人走掉。沒有標準答案，只有你的選擇。</p>
      <button className="btn primary" onClick={onGo}>
        走進這一生
      </button>
    </div>
  );
}
