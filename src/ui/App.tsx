import { useEffect, useMemo, useRef, useState } from 'react';
import { choose, newGame, recipeOf, rewindTo, replay } from '../engine/game';
import { parseSeedCode, summarize, type LifeSummary } from '../engine/endings';
import { randomSeed } from '../engine/rng';
import type { Npc, PlayerSetup, WorldState } from '../engine/types';
import { archiveLife, clearCurrent, deleteArchived, loadArchive, loadCurrent, loadPrefs, saveCurrent, savePrefs, type ArchivedLife, type Prefs } from './storage';
import { Setup } from './Setup';
import { Play } from './Play';
import { Ending } from './Ending';
import { Compare } from './Compare';

type Screen = 'title' | 'setup' | 'play' | 'ending' | 'compare';

export default function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [st, setSt] = useState<WorldState | null>(null);
  const [keepNpc, setKeepNpc] = useState<Npc | undefined>();
  const [parentId, setParentId] = useState<string | undefined>();
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [saved, setSaved] = useState(() => loadCurrent());
  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    document.body.classList.toggle('text-l', prefs.textSize === 'l');
    savePrefs(prefs);
  }, [prefs]);

  const start = (setup: PlayerSetup, seeds?: Partial<WorldState['seeds']>, keep?: Npc, parent?: string) => {
    const s = newGame({ setup: { ...setup, skipHeavy: prefs.skipHeavy }, seeds, keepNpc: keep });
    setKeepNpc(keep);
    setParentId(parent);
    setSt(s);
    saveCurrent(s, keep, parent);
    setScreen('play');
    window.scrollTo(0, 0);
  };

  const onChoose = (i: number) => {
    if (!st) return null;
    const r = choose(st, i);
    saveCurrent(st, keepNpc, parentId);
    return r;
  };

  const finish = () => {
    setScreen('ending');
    clearCurrent();
    setSaved(null);
    window.scrollTo(0, 0);
  };

  const rewind = (choiceIndex: number) => {
    if (!st) return;
    const s = rewindTo(st, choiceIndex, keepNpc);
    setSt(s);
    saveCurrent(s, keepNpc, parentId);
    setScreen('play');
    window.scrollTo(0, 0);
  };

  const summary: LifeSummary | null = useMemo(() => (st && st.ended ? summarize(st) : null), [st, screen]);

  if (screen === 'setup')
    return (
      <Setup
        prefs={prefs}
        setPrefs={setPrefs}
        onBack={() => setScreen('title')}
        onStart={(setup, seedCode) => {
          const seeds = seedCode ? parseSeedCode(seedCode) ?? undefined : undefined;
          start(setup, seeds);
        }}
      />
    );

  if (screen === 'play' && st)
    return (
      <Play
        st={st}
        prefs={prefs}
        setPrefs={setPrefs}
        onChoose={onChoose}
        onEnd={finish}
        onRewind={rewind}
        onExit={() => {
          setSaved(loadCurrent());
          setScreen('title');
        }}
      />
    );

  if (screen === 'ending' && st && summary)
    return (
      <Ending
        st={st}
        summary={summary}
        parentId={parentId}
        onArchive={(a: ArchivedLife) => archiveLife(a)}
        onReplay={(mode, arg) => {
          const seeds = st.seeds;
          if (mode === 'same-self') start(st.setup, { player: seeds.player, cast: randomSeed(), fate: randomSeed() }, undefined, arg as string);
          else if (mode === 'keep-partner') start(st.setup, { player: seeds.player, cast: randomSeed(), fate: randomSeed() }, arg as Npc, undefined);
          else if (mode === 'crossroad') rewind(arg as number);
          else if (mode === 'random') start({ mode: 'random' });
          else if (mode === 'same-world') {
            const s = replay(recipeOf(st, keepNpc), 0);
            setSt(s);
            setScreen('play');
          }
        }}
        onCompare={(id) => {
          setCompareIds([id]);
          setScreen('compare');
        }}
        onHome={() => setScreen('title')}
      />
    );

  if (screen === 'compare')
    return (
      <Compare
        initial={compareIds}
        archive={loadArchive()}
        onDelete={(id) => deleteArchived(id)}
        onBack={() => setScreen(st && st.ended ? 'ending' : 'title')}
      />
    );

  // 標題畫面
  const archive = loadArchive();
  return (
    <div className="app">
      <div className="hero">
        <div className="brand">Jess Innovation Lab · PROJECT 001</div>
        <ForkMark />
        <h1 className="title">如果，那時候</h1>
        <p className="lede">
          如果你遇見不同的人，
          <br />
          做出不同的選擇，說出不同的話，
          <br />
          你會走進怎樣的愛情人生？
        </p>
        <div className="stack" style={{ marginTop: 28 }}>
          {saved?.state && !saved.state.ended && (
            <button
              className="btn primary"
              onClick={() => {
                setSt(saved.state);
                setKeepNpc(saved.keepNpc);
                setParentId(saved.parentId);
                setScreen('play');
              }}
            >
              繼續上一段人生
              <small>{Math.floor(saved.state.player.age)} 歲・已經歷 {saved.state.log.length} 個時刻</small>
            </button>
          )}
          <button className={saved?.state && !saved.state.ended ? 'btn' : 'btn primary'} onClick={() => setScreen('setup')}>
            開始一段人生
            <small>成為自己，或隨機活一次</small>
          </button>
          {archive.length > 0 && (
            <button className="btn" onClick={() => setScreen('compare')}>
              平行宇宙的紀錄
              <small>已保存 {archive.length} 段人生，可以並排比較</small>
            </button>
          )}
        </div>
        <p className="note" style={{ marginTop: 28 }}>
          這是一款虛構的人生模擬遊戲，不是心理測驗、真實未來預測或伴侶適配鑑定。遊戲中的所有數值都是模擬參數。進度只存在你自己的瀏覽器裡。
        </p>
      </div>
    </div>
  );
}

function ForkMark() {
  return (
    <svg className="fork" viewBox="0 0 120 80" aria-hidden="true">
      <path d="M60 78V48C60 32 40 22 22 4" className="road" />
      <path d="M60 48C60 32 80 22 98 4" className="thread" />
    </svg>
  );
}

export function useOnce(fn: () => void) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    fn();
  }, []);
}
