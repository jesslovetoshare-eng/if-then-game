import { useEffect, useMemo, useRef, useState } from 'react';
import type { LifeSummary } from '../engine/endings';
import { roadsNotTaken, secretAdmirers, type RoadNotTaken } from '../engine/counterfactual';
import { povStory } from '../engine/pov';
import { COLLECTION, unlockedBy } from '../engine/collection';
import type { Npc, WorldState } from '../engine/types';
import { drawShareCard, downloadCanvas } from './shareCard';
import { loadCollection, loadMirror, mergeCollection, saveMirror, type ArchivedLife } from './storage';
import { acrossLives, mirrorOf } from '../engine/mirror';
import { SceneArt } from './SceneArt';
import freq from '../data/ending_frequency.json';

type ReplayMode = 'same-self' | 'keep-partner' | 'crossroad' | 'random' | 'same-world';

export function Ending({
  st,
  summary: s,
  parentId,
  onArchive,
  onReplay,
  onCompare,
  onHome,
}: {
  st: WorldState;
  summary: LifeSummary;
  parentId?: string;
  onArchive: (a: ArchivedLife) => void;
  onReplay: (mode: ReplayMode, arg?: unknown) => void;
  onCompare: (id: string) => void;
  onHome: () => void;
}) {
  const id = useMemo(() => `${s.seedCode}:${st.choices.length}:${st.choices.slice(-6).join('')}`, [s, st]);
  const [fresh, setFresh] = useState<string[]>([]);
  const [roads, setRoads] = useState<RoadNotTaken[] | null>(null);
  const [cardUrl, setCardUrl] = useState('');
  const [showCross, setShowCross] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const archived = useRef(false);

  const dist = (freq as { lives: number; distribution: Record<string, number> }).distribution;
  const p = dist?.[s.archetypeId];
  const rarityText = p !== undefined && (freq as { lives: number }).lives > 0 ? `遊戲內機率：在 ${(freq as { lives: number }).lives.toLocaleString()} 局自動模擬中約 ${(p * 100).toFixed(1)}% 走到這裡` : '一種很少見的人生形狀（遊戲內模擬中未曾出現）';

  const significant = useMemo(() => {
    return Object.values(st.rels)
      .filter((r) => r.datingAge !== undefined || (r.npcPeak ?? 0) > 60)
      .sort((a, b) => b.peakCrush + b.p.investment - (a.peakCrush + a.p.investment))
      .slice(0, 2)
      .map((r) => ({ npc: st.npcs.find((n) => n.id === r.npcId)!, rel: r }));
  }, [st]);
  const admirers = useMemo(() => secretAdmirers(st), [st]);
  const mirror = useMemo(() => mirrorOf(st), [st]);
  const [past] = useState(() => loadMirror());
  const across = useMemo(() => acrossLives(mirror.keys, past), [mirror, past]);

  useEffect(() => {
    if (archived.current) return;
    archived.current = true;
    saveMirror({ at: Date.now(), name: st.player.name, keys: mirror.keys, headline: mirror.patterns[0]?.headline });
    const unlocked = unlockedBy(st, s.archetypeId);
    setFresh(mergeCollection(unlocked));
    onArchive({
      id,
      finishedAt: Date.now(),
      summary: s,
      recipe: { setup: st.setup, seeds: st.seeds, choices: st.choices },
      log: st.log.map((l) => ({ age: l.age, title: l.title, choice: l.choice, major: l.major, category: l.category })),
      people: significant.map((x) => x.npc),
      label: `${s.title}（${s.finalAge} 歲）`,
      parentId,
    });
    // 平行宇宙推演放到下一個 tick，避免卡住畫面
    const t = setTimeout(() => setRoads(roadsNotTaken(st)), 60);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;
    drawShareCard(canvasRef.current, s, rarityText);
    setCardUrl(canvasRef.current.toDataURL('image/png'));
  }, [s, rarityText]);

  const dex = loadCollection();

  return (
    <div className="app">
      <SceneArt seed={`end-${s.seedCode}`} category="fate" eventId="ending" age={s.finalAge} />
      <div className="wrap endwrap">
        <div className="ending-hero">
          <div className="k">{s.finalAge} 歲・這一生的形狀</div>
          <h1>{s.title}</h1>
          <div className="sub">{s.subtitle}</div>
        </div>
        <div className="mirror">
          <div className="mt">鏡子</div>
          <p className="note" style={{ marginTop: 0 }}>不是評分，也不是人格鑑定。只是把你在相似時刻做過的選擇，放在一起看。</p>
          {mirror.patterns.length === 0 && <p className="mh">這一生，你沒有固定的樣子。每一次，你都重新決定要成為誰。</p>}
          {mirror.patterns.map((p) => (
            <div className="pat" key={p.key}>
              <p className="mh">{p.headline}</p>
              <ul>
                {p.moments.map((m, i) => (
                  <li key={i}>
                    <span>{m.age} 歲・{m.title}{m.who ? `・${m.who}` : ''}</span>
                    「{m.choice}」
                  </li>
                ))}
              </ul>
              <p className="cnt">{p.total} 次相似的時刻裡，有 {p.count} 次是這樣。</p>
              {p.sit !== 'first' && (
                <button className="btn rewindbtn" onClick={() => onReplay('crossroad', p.moments[p.moments.length - 1].index)}>
                  回到 {p.moments[p.moments.length - 1].age} 歲那一刻，換一句話
                  <small>同一個世界、同一個人。只有你說的話不一樣。</small>
                </button>
              )}
              {p.broke && (
                <p className="brk">
                  但在 {p.broke.age} 歲那年，在「{p.broke.title}」，你選了不一樣的路：「{p.broke.choice}」
                </p>
              )}
            </div>
          ))}
          {mirror.said + mirror.unsaid > 0 && (
            <div className="scale" aria-label="說出口與留在心裡">
              <i style={{ width: `${(mirror.said / (mirror.said + mirror.unsaid)) * 100}%` }} />
              <div className="sl">
                <span>說出口 {mirror.said}</span>
                <span>留在心裡 {mirror.unsaid}</span>
              </div>
            </div>
          )}
          {across.map((a) => (
            <p className="across" key={a.key}>
              {a.line}
            </p>
          ))}
          <p className="closing">{mirror.closing}</p>
        </div>
        <div className="quote">「{s.quote}」</div>
        <div className="stats">
          <div>
            <b>{s.importantPeople}</b>
            <span>重要的人</span>
          </div>
          <div>
            <b>{s.crushes}</b>
            <span>次心動</span>
          </div>
          <div>
            <b>{s.relationships}</b>
            <span>段感情</span>
          </div>
        </div>
        <div className="kv">
          <div>
            <b>最重要的選擇</b>
            {s.keyChoice}
          </div>
          <div>
            <b>改變人生的事</b>
            {s.turningPoint}
          </div>
          <div>
            <b>最深的遺憾</b>
            {s.regret}
          </div>
          <div>
            <b>最後</b>
            {s.finalState}
          </div>
          {s.tendencies.length > 0 && (
            <div>
              <b>這一生，你傾向於</b>
              {s.tendencies.join('；')}。<span className="note">（遊戲內的選擇紀錄，不是人格鑑定）</span>
            </div>
          )}
        </div>

        {significant.length > 0 && (
          <>
            <div className="section-t">對方的版本</div>
            <p className="note">同一段關係，可能有兩種記憶。以下是虛構角色依其個性與經歷寫下的故事。</p>
            {significant.map(({ npc, rel }) => (
              <div className="pov" key={npc.id}>
                <div className="who">{npc.name}</div>
                {povStory(st, npc, rel)}
              </div>
            ))}
          </>
        )}

        {admirers.length > 0 && (
          <>
            <div className="section-t">你不知道的事</div>
            <div className="kv">
              {admirers.map((a) => (
                <div key={a.name}>
                  <b>{a.age} 歲・{a.metHow}</b>
                  {a.name}曾經很喜歡你。你們沒有在一起，你也一直不知道。
                </div>
              ))}
            </div>
          </>
        )}

        <div className="section-t">沒有選擇的那條路</div>
        {roads === null ? (
          <p className="note">正在推演平行宇宙……</p>
        ) : roads.length === 0 ? (
          <p className="note">這一生沒有留下明顯的岔路。</p>
        ) : (
          <div className="kv">
            {roads.map((r, i) => (
              <div key={i}>
                <b>
                  {r.age} 歲・{r.title}
                  {r.npcName ? `（${r.npcName}）` : ''}
                </b>
                你選了「{r.chose}」。在另一個宇宙裡，你選了「{r.alt}」——那一生走向了「{r.altTitle}」。{r.altPartner ? `陪在身邊最久的是${r.altPartner}。` : ''}
              </div>
            ))}
          </div>
        )}
        <p className="note">平行宇宙中，岔路之後的選擇由命運隨機代替。它只是無數可能之一，不代表那條路比較好，或比較壞。</p>

        <div className="section-t">分享卡</div>
        <canvas ref={canvasRef} style={{ display: 'none' }} />
        {cardUrl && <img className="cardprev" src={cardUrl} alt={`結局分享卡：${s.title}`} />}
        <div className="stack" style={{ marginTop: 10 }}>
          <button className="btn primary" onClick={() => canvasRef.current && downloadCanvas(canvasRef.current, `如果那時候-${s.title}.png`)}>
            下載分享卡
          </button>
        </div>
        <p className="note">分享卡只包含這段虛構人生的內容，不含你在設定中輸入的任何資料。</p>

        <div className="section-t">人生圖鑑</div>
        <p className="note">
          已收集 {dex.length} / {COLLECTION.length}
          {fresh.length > 0 && `・這一生新解鎖 ${fresh.length} 項`}
        </p>
        <div className="dex">
          {COLLECTION.filter((c) => fresh.includes(c.id)).map((c) => (
            <div key={c.id}>
              <i>{c.group}</i>
              <b>
                {c.title}
                <span className="new-unlock">新</span>
              </b>
            </div>
          ))}
          {COLLECTION.filter((c) => !dex.includes(c.id))
            .slice(0, 4)
            .map((c) => (
              <div key={c.id} className="locked">
                <i>{c.group}</i>
                ？？？<br />
                {c.hint}
              </div>
            ))}
        </div>

        <div className="section-t">再活一次</div>
        <div className="stack">
          <button className="btn" onClick={() => onReplay('same-self', id)}>
            保留自己，重新遇見不同的人
            <small>同一個你，一個全新的世界</small>
          </button>
          {significant[0] && (
            <button className="btn" onClick={() => onReplay('keep-partner', significant[0].npc as Npc)}>
              帶著{significant[0].npc.name}，進入另一個人生
              <small>{significant[0].npc.name}會在新的世界裡出現，但這一次，故事可能完全不同</small>
            </button>
          )}
          {st.crossroads.length > 0 && (
            <button className="btn" onClick={() => setShowCross(!showCross)}>
              回到某個人生岔路
              <small>在完全相同的世界條件下，做出不同的選擇</small>
            </button>
          )}
          {showCross && (
            <div className="tl">
              {st.crossroads.map((c) => (
                <div className="it mj" key={c.choiceIndex}>
                  <div className="a">{c.age} 歲</div>
                  <button className="linkbtn" onClick={() => onReplay('crossroad', c.choiceIndex)}>
                    {c.title}
                    {c.npcName ? `（${c.npcName}）` : ''}
                  </button>
                </div>
              ))}
            </div>
          )}
          <button className="btn" onClick={() => onReplay('random')}>
            完全隨機，開始另一段人生
          </button>
          <button className="btn" onClick={() => onCompare(id)}>
            比較平行宇宙
            <small>把這一生和其他人生並排看</small>
          </button>
          <button className="btn ghost" onClick={onHome}>
            回到首頁
          </button>
        </div>
        <p className="footer">
          世界代碼 {s.seedCode}
          <br />
          《如果，那時候》是虛構的人生模擬。所有數值都是遊戲參數，不是真實未來的預測、心理診斷或伴侶適配鑑定。
        </p>
      </div>
    </div>
  );
}
