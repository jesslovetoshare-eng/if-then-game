import { useState } from 'react';
import type { ChildWish, Gender, MarriageView, PlayerSetup, Pref } from '../engine/types';
import type { Prefs } from './storage';

type Opt<T> = { v: T | undefined; l: string }[];

function Seg<T>({ opts, value, onChange }: { opts: Opt<T>; value: T | undefined; onChange: (v: T | undefined) => void }) {
  return (
    <div className="seg">
      {opts.map((o) => (
        <button key={o.l} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)} type="button">
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function Setup({ onStart, onBack, prefs, setPrefs }: { onStart: (s: PlayerSetup, seedCode?: string) => void; onBack: () => void; prefs: Prefs; setPrefs: (p: Prefs) => void }) {
  const [mode, setMode] = useState<'self' | 'random' | null>(null);
  const [gender, setGender] = useState<Gender | undefined>();
  const [pref, setPref] = useState<Pref | undefined>();
  const [age, setAge] = useState(26);
  const [rel, setRel] = useState<PlayerSetup['relStatus']>();
  const [ext, setExt] = useState<number | undefined>();
  const [sec, setSec] = useState<number | undefined>();
  const [mv, setMv] = useState<MarriageView | undefined>();
  const [cw, setCw] = useState<ChildWish | undefined>();
  const [seedCode, setSeedCode] = useState('');
  const [showAdv, setShowAdv] = useState(false);

  const heavy = (
    <label className="toggle">
      <input type="checkbox" checked={prefs.skipHeavy} onChange={(e) => setPrefs({ ...prefs, skipHeavy: e.target.checked })} />
      略過沉重情節（控制關係、失去親人等）
    </label>
  );

  if (!mode)
    return (
      <div className="app">
        <div className="wrap">
          <button className="linkbtn" onClick={onBack}>
            ← 返回
          </button>
          <h1 className="title" style={{ fontSize: 30 }}>
            這一次，你想怎麼活？
          </h1>
          <div className="stack" style={{ marginTop: 20 }}>
            <button className="btn" onClick={() => setMode('self')}>
              <b>成為自己</b>
              <small>設定幾項關於你的事。所有問題都可以不回答。</small>
            </button>
            <button className="btn" onClick={() => setMode('random')}>
              <b>隨機人生</b>
              <small>一個全新的人，在一個全新的世界醒來。</small>
            </button>
          </div>
          <div style={{ marginTop: 24 }}>{heavy}</div>
          <p className="note" style={{ marginTop: 18 }}>
            你在遊戲中的選擇會慢慢形成一些「行為傾向」，但那只是遊戲裡的紀錄，不是人格鑑定或臨床判斷。
          </p>
        </div>
      </div>
    );

  if (mode === 'random')
    return (
      <div className="app">
        <div className="wrap">
          <button className="linkbtn" onClick={() => setMode(null)}>
            ← 返回
          </button>
          <h1 className="title" style={{ fontSize: 30 }}>
            隨機人生
          </h1>
          <p className="lede">性別、年齡、職業、家庭、個性，都交給命運。你唯一能決定的，是接下來的每一個選擇。</p>
          <div className="field" style={{ marginTop: 18 }}>
            <button className="linkbtn" onClick={() => setShowAdv(!showAdv)}>
              {showAdv ? '收起' : '輸入世界代碼（重現別人的世界）'}
            </button>
            {showAdv && <input type="text" placeholder="例如：k3j9a-1xq2p-8zz01" value={seedCode} onChange={(e) => setSeedCode(e.target.value)} style={{ marginTop: 8 }} />}
          </div>
          <div style={{ margin: '10px 0 22px' }}>{heavy}</div>
          <button className="btn primary" onClick={() => onStart({ mode: 'random' }, seedCode || undefined)}>
            出生
          </button>
        </div>
      </div>
    );

  return (
    <div className="app">
      <div className="wrap">
        <button className="linkbtn" onClick={() => setMode(null)}>
          ← 返回
        </button>
        <h1 className="title" style={{ fontSize: 30 }}>
          成為自己
        </h1>
        <p className="note">所有欄位都可以選「不回答」，遊戲會用隨機的方式補上。</p>
        <div className="field">
          <label>性別</label>
          <Seg value={gender} onChange={setGender} opts={[{ v: 'female', l: '女性' }, { v: 'male', l: '男性' }, { v: 'nonbinary', l: '非二元' }, { v: undefined, l: '不回答' }]} />
        </div>
        <div className="field">
          <label>你會被誰吸引</label>
          <Seg value={pref} onChange={setPref} opts={[{ v: 'men', l: '男性' }, { v: 'women', l: '女性' }, { v: 'any', l: '都可能' }, { v: undefined, l: '不回答' }]} />
        </div>
        <div className="field">
          <label>從幾歲開始：{age} 歲</label>
          <input type="range" min={18} max={60} value={age} onChange={(e) => setAge(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>故事開始時的狀態</label>
          <Seg value={rel} onChange={setRel} opts={[{ v: 'single', l: '單身' }, { v: 'dating', l: '有交往對象' }, { v: 'divorced', l: '離過婚' }, { v: undefined, l: '不回答' }]} />
        </div>
        <div className="field">
          <label>在人群裡，你比較</label>
          <Seg value={ext} onChange={setExt} opts={[{ v: 25, l: '安靜內向' }, { v: 50, l: '看情況' }, { v: 75, l: '外向熱絡' }, { v: undefined, l: '不回答' }]} />
        </div>
        <div className="field">
          <label>在親密關係裡，你通常</label>
          <Seg value={sec} onChange={setSec} opts={[{ v: 25, l: '容易不安' }, { v: 50, l: '普通' }, { v: 75, l: '蠻安心的' }, { v: undefined, l: '不回答' }]} />
        </div>
        <div className="field">
          <label>你對婚姻的想法</label>
          <Seg value={mv} onChange={setMv} opts={[{ v: 'want', l: '想結婚' }, { v: 'open', l: '順其自然' }, { v: 'unsure', l: '不確定' }, { v: 'against', l: '不想結婚' }, { v: undefined, l: '不回答' }]} />
        </div>
        <div className="field">
          <label>你想要孩子嗎</label>
          <Seg value={cw} onChange={setCw} opts={[{ v: 'want', l: '想要' }, { v: 'maybe', l: '也許' }, { v: 'no', l: '不想' }, { v: undefined, l: '不回答' }]} />
        </div>
        <div style={{ margin: '6px 0 22px' }}>{heavy}</div>
        <button
          className="btn primary"
          onClick={() =>
            onStart({ mode: 'self', gender, pref, startAge: age, relStatus: rel, extraversion: ext, security: sec, marriageView: mv, childWish: cw })
          }
        >
          開始
        </button>
        <p className="note" style={{ marginTop: 14 }}>這些設定只存在你的瀏覽器裡，也不會出現在分享卡上。</p>
      </div>
    </div>
  );
}
