import { useState } from 'react';
import { COLLECTION } from '../engine/collection';
import type { ArchivedLife } from './storage';
import { loadCollection } from './storage';

export function Compare({ initial, archive, onBack, onDelete }: { initial: string[]; archive: ArchivedLife[]; onBack: () => void; onDelete: (id: string) => void }) {
  const [sel, setSel] = useState<string[]>(() => {
    const init = initial.filter((i) => archive.some((a) => a.id === i));
    if (init.length === 1 && archive.length > 1) init.push(archive.find((a) => a.id !== init[0])!.id);
    if (!init.length) return archive.slice(0, 2).map((a) => a.id);
    return init;
  });
  const [list, setList] = useState(archive);
  const [tab, setTab] = useState<'cmp' | 'dex'>('cmp');
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s.slice(-1), id]));
  const chosen = sel.map((id) => list.find((a) => a.id === id)).filter(Boolean) as ArchivedLife[];
  const dex = loadCollection();
  const groups = [...new Set(COLLECTION.map((c) => c.group))];

  return (
    <div className="app">
      <div className="wrap">
        <button className="linkbtn" onClick={onBack}>
          ← 返回
        </button>
        <h1 className="title" style={{ fontSize: 28 }}>
          平行宇宙
        </h1>
        <div className="tabs">
          <button className={tab === 'cmp' ? 'on' : ''} onClick={() => setTab('cmp')}>
            人生比較
          </button>
          <button className={tab === 'dex' ? 'on' : ''} onClick={() => setTab('dex')}>
            人生圖鑑 {dex.length}/{COLLECTION.length}
          </button>
        </div>
        {tab === 'dex' ? (
          groups.map((g) => (
            <div key={g}>
              <div className="section-t">{g}</div>
              <div className="dex">
                {COLLECTION.filter((c) => c.group === g).map((c) =>
                  dex.includes(c.id) ? (
                    <div key={c.id}>
                      <b>{c.title}</b>
                    </div>
                  ) : (
                    <div key={c.id} className="locked">
                      ？？？
                      <br />
                      {c.hint}
                    </div>
                  ),
                )}
              </div>
            </div>
          ))
        ) : (
          <>
            {list.length === 0 && <p className="note">還沒有完成的人生。</p>}
            {chosen.length === 2 && (
              <div className="cmp">
                {chosen.map((a) => (
                  <div className="col" key={a.id}>
                    <h4>{a.summary.title}</h4>
                    <div>{a.summary.finalAge} 歲・{a.summary.relationships} 段感情・{a.summary.marriages} 次婚姻</div>
                    <div className="note" style={{ margin: '6px 0' }}>
                      {a.summary.finalState}
                    </div>
                    <div>
                      <b>關鍵選擇</b>：{a.summary.keyChoice}
                    </div>
                    <div>
                      <b>遺憾</b>：{a.summary.regret}
                    </div>
                    <div style={{ marginTop: 6 }}>
                      <b>重要的人</b>
                      {a.summary.people.slice(0, 3).map((p) => (
                        <div key={p.name} className="note">
                          {p.name}・{p.role}
                          {p.years ? `・${p.years} 年` : ''}
                        </div>
                      ))}
                    </div>
                    <div style={{ marginTop: 6 }}>
                      <b>岔路</b>
                      {a.log
                        .filter((l) => l.major)
                        .slice(0, 6)
                        .map((l, i) => (
                          <div key={i} className="note">
                            {l.age} 歲 {l.title} → {l.choice}
                          </div>
                        ))}
                    </div>
                    {a.recipe.seeds && chosen[0].recipe.seeds.player === chosen[1].recipe.seeds.player && chosen[0].recipe.seeds.cast === chosen[1].recipe.seeds.cast && <div className="note">（同一個世界）</div>}
                  </div>
                ))}
              </div>
            )}
            <div className="section-t">選擇兩段人生比較</div>
            <div className="stack">
              {list.map((a) => (
                <div key={a.id} style={{ display: 'flex', gap: 8 }}>
                  <button className="btn" style={{ borderColor: sel.includes(a.id) ? 'var(--thread)' : undefined }} onClick={() => toggle(a.id)}>
                    {a.label}
                    <small>{new Date(a.finishedAt).toLocaleString('zh-TW')}</small>
                  </button>
                  <button
                    className="iconbtn"
                    onClick={() => {
                      onDelete(a.id);
                      setList(list.filter((x) => x.id !== a.id));
                      setSel(sel.filter((x) => x !== a.id));
                    }}
                    aria-label="刪除這段人生"
                  >
                    刪除
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
