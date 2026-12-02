// 《如果，那時候》垂直切片：開場 → 身份 → 一場一場的戲 → 結局 → 回到岔路／平行重玩
import { useState } from 'react';
import { newLife, recipeOf, replay, type Setup, type State } from '../engine';
import { Ending } from './Ending';
import { Play } from './Play';
import { Start, Who } from './Start';
import { loadSave, writeSave } from './store';

type Screen = 'start' | 'who' | 'play' | 'end';

export default function App() {
  const [screen, setScreen] = useState<Screen>('start');
  const [s, setS] = useState<State | null>(null);
  const [, tick] = useState(0);

  const begin = (setup: Setup, seed?: number) => {
    const life = newLife(setup, seed);
    setS(life);
    writeSave(recipeOf(life));
    setScreen('who');
  };
  const changed = () => {
    if (!s) return;
    writeSave(s.pending ? recipeOf(s) : null);
    tick((n) => n + 1);
  };
  const rewind = (i: number) => {
    if (!s) return;
    const r = replay(recipeOf(s), i);
    setS(r);
    writeSave(recipeOf(r));
    setScreen('play');
    window.scrollTo(0, 0);
  };
  const resume = () => {
    const r = loadSave();
    if (!r) return;
    try {
      const life = replay(r);
      setS(life);
      setScreen(life.pending ? 'play' : 'end');
    } catch {
      writeSave(null);
    }
  };

  return (
    <main className="v1">
      {screen === 'start' && <Start onStart={(st) => begin(st)} onContinue={resume} />}
      {screen === 'who' && s && <Who s={s} onGo={() => setScreen('play')} />}
      {screen === 'play' && s && <Play s={s} onChange={changed} onRewind={rewind} onEnd={() => setScreen('end')} onHome={() => setScreen('start')} />}
      {screen === 'end' && s && (
        <Ending
          s={s}
          onRewind={rewind}
          onParallel={() => begin(s.setup, s.seed)}
          onNew={() => begin({ mode: 'random' })}
        />
      )}
    </main>
  );
}
