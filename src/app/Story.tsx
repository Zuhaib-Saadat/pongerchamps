// Gramps in the park, and the ceremony for the National Champion.
import { rival } from '../roster.ts';
import { CROWN } from '../wardrobe.ts';
import { Btn, Coins, type P, Style } from './parts.tsx';
import { Plate, fit } from './plates.tsx';
import { useUi } from './store.ts';
import { PARK, PRIZE } from './tale.ts';
import { Shown } from './Thing.tsx';

export function Story({ game }: P) {
  const v = useUi(game.ui, u => u.tale);
  if (!v) return null;
  return v.kind === 'park' ? <Park game={game} n={v.n} /> : v.n ? <Prizes game={game} /> : <Champion game={game} />;
}

function Park({ game, n }: P & { n: number }) {
  const last = n === PARK.length - 1,
    who = rival('gramps');
  return (
    <div className="screen story">
      <div className="side">
        <button type="button" className="talks" onClick={() => game.tale.next()} aria-live="polite">
          <b>{who.short}</b>
          <span key={n}>{PARK[n]!.text}</span>
          <i className="pages" aria-hidden>
            {PARK.map((p, i) => (
              <i key={p.text} className={i <= n ? 'on' : ''} />
            ))}
          </i>
        </button>
        <div className="row">
          {!last && (
            <Btn onClick={() => game.tale.end()}>
              <b>Skip</b>
            </Btn>
          )}
          <Btn kind="main" onClick={() => game.tale.next()}>
            <b>{last ? 'To the tour' : 'Next'}</b>
          </Btn>
        </div>
      </div>
    </div>
  );
}

function Champion({ game }: P) {
  return (
    <div className="screen story">
      <div className="side champion">
        <p>That's everybody on the tour beaten!</p>
        <h2>
          National
          <br />
          Champion
        </h2>
        {game.saved.name && <p className={`who ${fit(game.saved.name)}`}>{game.saved.name}</p>}
        <div className="row">
          <Btn kind="main" onClick={() => game.tale.next()}>
            <b>See what you've won</b>
          </Btn>
        </div>
      </div>
    </div>
  );
}

function Prizes({ game }: P) {
  return (
    <div className="screen story">
      <div className="side prizes">
        <div className="sum">
          <b>{PRIZE.xp} XP</b>
          <Coins n={PRIZE.coins} plus />
          <Style n={PRIZE.style} plus />
        </div>
        <Plate id="champion" />
        <ul>
          {CROWN.filter(i => i.part !== 'plate').map((i, k) => (
            <li key={i.id}>
              <Shown game={game} part={i.part} id={i.id} late={k} />
              <b>{i.name}</b>
            </li>
          ))}
        </ul>
        <div className="row">
          <Btn onClick={() => game.tale.end()}>
            <b>Later</b>
          </Btn>
          <Btn kind="main" onClick={() => game.tale.wearAll()}>
            <b>Put it all on</b>
          </Btn>
        </div>
      </div>
    </div>
  );
}
