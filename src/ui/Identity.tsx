// 身份揭曉：像拉霸一樣抽出這一生的你。每一項都可以鎖定或自己選，再抽時保留。
import { useEffect, useState } from 'react';
import { identityOf } from '../engine/identity';
import type { Gender, Pref, WorldState } from '../engine/types';
import { CITIES_TW, GIVEN_A, GIVEN_B, OCCUPATIONS, SURNAMES } from '../data/pools';
import { SceneArt } from './SceneArt';

export type LockKey = 'startAge' | 'gender' | 'pref' | 'city' | 'occupation';
export type Locks = { startAge?: number; gender?: Gender; pref?: Pref; city?: string; occupation?: string };

const G_LABEL: Record<Gender, string> = { female: '女', male: '男', nonbinary: '非二元' };
const P_LABEL: Record<Pref, string> = { men: '男生', women: '女生', any: '都可能' };
const AGES = Array.from({ length: 53 }, (_, i) => 18 + i);
const JOBS = OCCUPATIONS.map((o) => o.name);
const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const rp = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

function Slot({ value, pool, delay, spinKey, still }: { value: string; pool: () => string; delay: number; spinKey: number; still?: boolean }) {
  const [shown, setShown] = useState(value);
  const [spinning, setSpinning] = useState(false);
  useEffect(() => {
    if (still || reduced) {
      setShown(value);
      return;
    }
    let iv: number | undefined;
    let n = 0;
    setShown(pool());
    setSpinning(true);
    const t = window.setTimeout(() => {
      iv = window.setInterval(() => {
        n++;
        if (n > 12) {
          window.clearInterval(iv);
          setShown(value);
          setSpinning(false);
        } else setShown(pool());
      }, 55 + n * 6);
    }, delay);
    return () => {
      window.clearTimeout(t);
      if (iv) window.clearInterval(iv);
    };
  }, [spinKey, value]);
  return <span className={'slot' + (spinning ? ' spin' : ' landed')}>{shown}</span>;
}

export function Identity({
  st,
  rolls,
  locks,
  onToggleLock,
  onSet,
  onAccept,
  onReroll,
  onCustom,
}: {
  st: WorldState;
  rolls: number;
  locks: Locks;
  onToggleLock?: (k: LockKey) => void;
  onSet?: (k: LockKey, v: string | number) => void;
  onAccept: () => void;
  onReroll?: () => void;
  onCustom?: () => void;
}) {
  const id = identityOf(st);
  const P = st.player;
  const spinKey = st.seeds.player;
  const slots: { k: LockKey; label: string; value: string; pool: () => string; options: { v: string | number; l: string }[] }[] = [
    { k: 'startAge', label: '年紀', value: `${Math.floor(P.startAge)} 歲`, pool: () => `${rp(AGES)} 歲`, options: AGES.map((a) => ({ v: a, l: `${a} 歲` })) },
    { k: 'gender', label: '性別', value: G_LABEL[P.gender], pool: () => rp(Object.values(G_LABEL)), options: (Object.keys(G_LABEL) as Gender[]).map((g) => ({ v: g, l: G_LABEL[g] })) },
    { k: 'pref', label: '心動', value: P_LABEL[P.pref], pool: () => rp(Object.values(P_LABEL)), options: (Object.keys(P_LABEL) as Pref[]).map((g) => ({ v: g, l: P_LABEL[g] })) },
    { k: 'city', label: '城市', value: P.bg.city, pool: () => rp(CITIES_TW), options: CITIES_TW.map((c) => ({ v: c, l: c })) },
    { k: 'occupation', label: '職業', value: P.bg.occupation, pool: () => rp(JOBS), options: JOBS.map((j) => ({ v: j, l: j })) },
  ];
  const rows: [string, string][] = [
    ['家', id.family],
    ['個性', id.self],
    ['愛情裡的你', id.love],
    ['現在', id.status],
    ['心裡想要的', id.wish],
    ['沒跟別人說過的', id.secret],
  ];
  const base = reduced ? 0 : 1.9;
  return (
    <div className="app idscreen">
      <SceneArt seed={'id' + st.seeds.player} category="self" eventId="identity" age={P.age} />
      <div className="wrap">
        <div className="kicker">{rolls > 1 ? `第 ${rolls} 次抽籤` : '命運替你抽了一個人生'}</div>
        <h1 className="idname">
          <Slot value={id.name} pool={() => rp(SURNAMES) + rp(GIVEN_A) + rp(GIVEN_B)} delay={0} spinKey={spinKey} />
        </h1>
        <div className="slots">
          {slots.map((s, i) => {
            const locked = locks[s.k] !== undefined;
            return (
              <div className={'slotrow' + (locked ? ' locked' : '')} key={s.k}>
                <span className="sl">{s.label}</span>
                <Slot value={s.value} pool={s.pool} delay={250 + i * 260} spinKey={spinKey} still={locked} />
                {onSet && (
                  <select
                    className="pick"
                    aria-label={`自己選${s.label}`}
                    value=""
                    onChange={(e) => {
                      if (e.target.value === '-1') return onToggleLock?.(s.k);
                      const o = s.options[Number(e.target.value)];
                      if (o) onSet(s.k, o.v);
                    }}
                  >
                    <option value="">自選</option>
                    {locked && <option value="-1">交給命運（隨機）</option>}
                    {s.options.map((o, j) => (
                      <option key={j} value={j}>
                        {o.l}
                      </option>
                    ))}
                  </select>
                )}
                {onToggleLock && (
                  <button className={'lock' + (locked ? ' on' : '')} onClick={() => onToggleLock(s.k)} aria-pressed={locked}>
                    {locked ? '已鎖定' : '鎖定'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className="idrows">
          {rows.map(([k, v], i) => (
            <div className="reveal" style={{ animationDelay: `${base + i * 0.18}s` }} key={k}>
              <b>{k}</b>
              {v}
            </div>
          ))}
        </div>
        <div className="stack reveal idcta" style={{ animationDelay: `${base + 0.4}s` }}>
          <button className="btn primary" onClick={onAccept}>
            活這一生
          </button>
          {onReroll && (
            <button className="btn ghost" onClick={onReroll}>
              再抽一次{Object.keys(locks).length ? `（保留 ${Object.keys(locks).length} 項鎖定）` : ''}
            </button>
          )}
          {onCustom && (
            <button className="linkbtn" style={{ display: 'block', margin: '6px auto 0' }} onClick={onCustom}>
              更多設定（性向、感情狀態、個性）
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
