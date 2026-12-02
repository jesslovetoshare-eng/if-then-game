import { useEffect, useMemo, useRef, useState } from 'react';
import { choose, newGame, recipeOf, rewindTo, replay } from '../engine/game';
import { parseSeedCode, summarize, type LifeSummary } from '../engine/endings';
import { randomSeed } from '../engine/rng';
import type { Npc, PlayerSetup, WorldState } from '../engine/types';
import { loadMirror } from './storage';
import { archiveLife, clearCurrent, deleteArchived, loadArchive, loadCurrent, loadPrefs, saveCurrent, savePrefs, type ArchivedLife, type Prefs } from './storage';
import { Setup } from './Setup';
import { Play } from './Play';
import { Ending } from './Ending';
import { Compare } from './Compare';
import { Identity, type LockKey, type Locks } from './Identity';
import { SceneArt } from './SceneArt';

type Screen = 'title' | 'setup' | 'identity' | 'play' | 'ending' | 'compare';

export default function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [st, setSt] = useState<WorldState | null>(null);
  const [keepNpc, setKeepNpc] = useState<Npc | undefined>();
  const [parentId, setParentId] = useState<string | undefined>();
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [saved, setSaved] = useState(() => loadCurrent());
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [rolls, setRolls] = useState(0);
  const [locks, setLocks] = useState<Locks>({});

  useEffect(() => {
    document.body.classList.toggle('text-l', prefs.textSize === 'l');
    savePrefs(prefs);
  }, [prefs]);

  const start = (setup: PlayerSetup, seeds?: Partial<WorldState['seeds']>, keep?: Npc, parent?: string, sameRoll = false) => {
    const s = newGame({ setup: { ...setup, skipHeavy: prefs.skipHeavy }, seeds, keepNpc: keep });
    setKeepNpc(keep);
    setParentId(parent);
    setSt(s);
    saveCurrent(s, keep, parent);
    if (!sameRoll) setRolls((x) => x + 1);
    setScreen('identity');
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

  if (screen === 'identity' && st)
    return (
      <Identity
        st={st}
        rolls={rolls}
        onAccept={() => {
          setScreen('play');
          window.scrollTo(0, 0);
        }}
        locks={locks}
        onToggleLock={
          keepNpc
            ? undefined
            : (k: LockKey) => {
                const n = { ...locks };
                if (n[k] !== undefined) delete n[k];
                else {
                  const P = st.player;
                  if (k === 'startAge') n.startAge = Math.floor(P.startAge);
                  if (k === 'gender') n.gender = P.gender;
                  if (k === 'pref') n.pref = P.pref;
                  if (k === 'city') n.city = P.bg.city;
                  if (k === 'occupation') n.occupation = P.bg.occupation;
                }
                setLocks(n);
              }
        }
        onSet={
          keepNpc
            ? undefined
            : (k: LockKey, v: string | number) => {
                const n = { ...locks, [k]: v } as Locks;
                setLocks(n);
                start({ ...baseSetup(st.setup), ...n }, st.seeds, undefined, undefined, true);
              }
        }
        onReroll={keepNpc ? undefined : () => start({ ...baseSetup(st.setup), ...locks })}
        onCustom={keepNpc ? undefined : () => setScreen('setup')}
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
  const hasSaved = !!(saved?.state && !saved.state.ended);
  const mirrors = loadMirror();
  const lastMirror = mirrors[0];
  const mirrorCount = mirrors.length;
  return (
    <div className="app titlescreen">
      <SceneArt seed="title-night" category="fate" eventId="title" age={30} tall />
      <div className="hero">
        <div className="brand">Jess Innovation Lab · PROJECT 001</div>
        <h1 className="title">如果，那時候</h1>
        <p className="lede">
          末班車、颱風夜、走錯的包廂。
          <br />
          一個瞬間的選擇，會把你帶到哪一種人生？
        </p>
        {lastMirror && (
          <p className="pastlife">
            你已經活過 {mirrorCount} 次。上一次，你叫{lastMirror.name ?? '某個人'}。
            {lastMirror.headline && (
              <>
                <br />
                {lastMirror.headline}
              </>
            )}
          </p>
        )}
        <div className="stack" style={{ marginTop: 26 }}>
          {hasSaved && (
            <button
              className="btn primary"
              onClick={() => {
                setSt(saved!.state);
                setKeepNpc(saved!.keepNpc);
                setParentId(saved!.parentId);
                setScreen('play');
              }}
            >
              繼續上一段人生
              <small>{saved!.state.player.name ? `${saved!.state.player.name}・` : ''}{Math.floor(saved!.state.player.age)} 歲</small>
            </button>
          )}
          <button
            className={hasSaved ? 'btn' : 'btn primary big'}
            onClick={() => {
              setRolls(0);
              setLocks({});
              start({ mode: 'random' });
            }}
          >
            {hasSaved ? '開始新的人生' : '開始'}
          </button>
          {archive.length > 0 && (
            <button className="btn ghost" onClick={() => setScreen('compare')}>
              平行宇宙的紀錄（{archive.length}）
            </button>
          )}
        </div>
        <p className="note" style={{ marginTop: 22 }}>虛構的人生模擬，不是心理測驗。進度只存在你的瀏覽器。</p>
      </div>
    </div>
  );
}

/** 再抽時保留的基本設定：自訂模式保留自訂項目，隨機模式從零開始 */
function baseSetup(s: PlayerSetup): PlayerSetup {
  if (s.mode === 'self') return s;
  return { mode: 'random', skipHeavy: s.skipHeavy };
}

export function useOnce(fn: () => void) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    fn();
  }, []);
}
