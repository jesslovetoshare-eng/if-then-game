// 身份揭曉：你醒來，成為一個人。可以接受，也可以換一個。
import { identityOf } from '../engine/identity';
import type { WorldState } from '../engine/types';
import { SceneArt } from './SceneArt';

export function Identity({ st, rolls, onAccept, onReroll, onCustom }: { st: WorldState; rolls: number; onAccept: () => void; onReroll?: () => void; onCustom?: () => void }) {
  const id = identityOf(st);
  const rows: [string, string][] = [
    ['家', id.family],
    ['個性', id.self],
    ['愛情裡的你', id.love],
    ['現在', id.status],
    ['心裡想要的', id.wish],
    ['沒跟別人說過的', id.secret],
  ];
  return (
    <div className="app idscreen" key={st.seeds.player}>
      <SceneArt seed={'id' + st.seeds.player} category="self" eventId="identity" age={st.player.age} />
      <div className="wrap">
        <div className="kicker reveal" style={{ animationDelay: '0s' }}>
          {rolls > 1 ? `第 ${rolls} 個人生` : '這一次，你是'}
        </div>
        <h1 className="idname reveal" style={{ animationDelay: '.25s' }}>
          {id.name}
        </h1>
        <div className="idhead reveal" style={{ animationDelay: '.5s' }}>
          {id.headline}
        </div>
        <div className="idrows">
          {rows.map(([k, v], i) => (
            <div className="reveal" style={{ animationDelay: `${0.8 + i * 0.22}s` }} key={k}>
              <b>{k}</b>
              {v}
            </div>
          ))}
        </div>
        <div className="stack reveal" style={{ animationDelay: '2.2s', marginTop: 22 }}>
          <button className="btn primary" onClick={onAccept}>
            活這一生
          </button>
          {onReroll && (
            <button className="btn ghost" onClick={onReroll}>
              換一個人生
            </button>
          )}
          {onCustom && (
            <button className="linkbtn" style={{ display: 'block', margin: '6px auto 0' }} onClick={onCustom}>
              想用自己的設定？
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
