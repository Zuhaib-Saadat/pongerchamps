// Level, goals and what a match or a run has brought.
import type { Game } from '../game.ts';
import { useEffect, useState } from 'react';
import { points } from './calls.ts';
import { PAY, TIMES, planAt, standing, type Haul } from '../profile.ts';
import { RIVALS } from '../roster.ts';
import { ITEMS, giftsAt } from '../wardrobe.ts';
import { Check, Swap } from './icons.tsx';
import { Plate, fit } from './plates.tsx';
import { Coins, type P, Ring, Style } from './parts.tsx';
import { Purse } from './parts.tsx';

/** What came with a level and has not been looked at yet. */
export const fresh = (game: Game) => ITEMS.filter(i => i.level && i.level > game.saved.me.seen && i.level <= game.me.level);

/** My name and my title, on a card at the end of a match. */
export const Mine = ({ game }: P) => (
  <p className="mineplate">
    {game.saved.name && <b className={fit(game.saved.name)}>{game.saved.name}</b>}
    <Plate id={game.plate} />
  </p>
);

/** On the title: the way to the locker. */
export function Badge({ game }: P) {
  const s = standing(game.saved.me.xp),
    left = game.me.goals.filter(g => !g.done).length;
  return (
    <button
      type="button"
      className="badge"
      aria-label={`My player. Level: ${s.n}. Coins: ${game.saved.me.coins}. Style points: ${game.saved.me.style}. Goals left today: ${left}`}
      onClick={() => game.fitting.locker()}
    >
      <Ring n={s.n} k={s.into / s.of} />
      <span>
        <b>My player</b>
        <Purse game={game} />
      </span>
      {fresh(game).length > 0 && <i className="fresh" />}
    </button>
  );
}

/** After a match or a run: what it has brought. */
export function Earned({ game, h, rally, titles = [] }: P & { h: Haul; rally?: boolean; titles?: readonly string[] }) {
  const [on, go] = useState(false),
    up = h.to.n > h.from.n,
    at = on ? h.to : h.from,
    gifts = up ? Array.from({ length: h.to.n - h.from.n }, (_, i) => giftsAt(h.from.n + 1 + i)).flat() : [];
  useEffect(() => {
    const t = setTimeout(() => go(true), 700);
    return () => clearTimeout(t);
  }, []);
  return (
    <button type="button" className={`earned ${up && on ? 'up' : ''}`} onClick={() => game.fitting.locker()} aria-label="My player">
      <Ring n={at.n} k={at.into / at.of} />
      <span>
        <b>
          {up && on ? `Level ${h.to.n}!` : `+${h.xp} XP`}
          {h.coins > 0 && <Coins n={h.coins} plus />}
          {h.style > 0 && <Style n={h.style} plus />}
        </b>
        {h.shots > 0 && (
          <small className="flair">
            {h.shots} style shot{h.shots > 1 && 's'}
            {h.times > 1 ? `, counted ×${h.times}` : `. ${TIMES.at(-1)![0]} in a ${rally ? 'run' : 'match'} count ×2`}
          </small>
        )}
        {h.goals.map(g => (
          <small key={g.id}>
            <Check />
            {g.text}
          </small>
        ))}
        {gifts.map(i => (
          <small key={i.id} className="gift">
            New: {i.name}
            {i.part === 'plate' && ' (title)'}
          </small>
        ))}
        {titles.map(t => (
          <small key={t} className="gift">
            New title: {t}
          </small>
        ))}
        {!h.goals.length && !gifts.length && !titles.length && !h.shots && (
          <small>
            {h.to.of - h.to.into} XP to level {h.to.n + 1}
          </small>
        )}
      </span>
    </button>
  );
}

export function Goals({ game }: P) {
  const s = standing(game.saved.me.xp),
    next = ITEMS.filter(i => i.level && i.level > s.n).sort((a, b) => a.level! - b.level!)[0],
    swaps = game.me.swaps,
    bonus = planAt(s.n).all,
    l = game.me.goals,
    all = l.every(g => g.done),
    beaten = RIVALS.filter(r => game.saved.stars[r.id]).length,
    champion = !!game.saved.me.life.champion;
  return (
    <div className="rack goals" data-scroll>
      <div className="climb">
        <Ring n={s.n} k={s.into / s.of} />
        <span>
          <b>Level {s.n}</b>
          <i className="gauge">
            <i style={{ width: `${(s.into / s.of) * 100}%` }} />
          </i>
          <small>
            {points(s.of - s.into)} XP to level {s.n + 1}
            {next &&
              `. At level ${next.level}: ${giftsAt(next.level!)
                .map(i => i.name)
                .join(', ')}`}
          </small>
        </span>
      </div>
      <h4>
        {all ? 'All done for today!' : 'Goals for today'}
        <small>
          {all || !swaps ? "You'll get new ones tomorrow" : swaps > 1 ? `You can swap ${swaps} of them` : 'You can swap one of them'}
        </small>
      </h4>
      {!all && (
        <p className="bonus">
          Finish all {l.length} to get <Coins n={bonus} plus />
        </p>
      )}
      <ul>
        {l.map(({ goal: g, n, done }) => (
          <li key={g.id} className={done ? 'done' : ''}>
            <span>
              <b>{g.text}</b>
              <i className="gauge">
                <i style={{ width: `${(n / g.need) * 100}%` }} />
              </i>
              <small>
                {done ? (
                  <>
                    <Check />
                    Done
                  </>
                ) : (
                  `${points(n)} of ${points(g.need)}`
                )}
              </small>
            </span>
            <span className="pays">
              <small>{PAY[g.tier].xp} XP</small>
              <Coins n={PAY[g.tier].coins} />
            </span>
            {!done && swaps > 0 && (
              <button
                type="button"
                className="swap"
                aria-label={`Another goal instead of: ${g.text}`}
                onClick={() => game.fitting.swapGoal(g.id)}
              >
                <Swap />
              </button>
            )}
          </li>
        ))}
      </ul>
      <h4>The big one</h4>
      <ul>
        <li className={champion ? 'done' : ''}>
          <span>
            <b>Become National Champion</b>
            <i className="gauge">
              <i style={{ width: `${(beaten / RIVALS.length) * 100}%` }} />
            </i>
            <small>
              {champion ? (
                <>
                  <Check />
                  Done
                </>
              ) : beaten === RIVALS.length ? (
                'Your trophy is waiting on the tour'
              ) : (
                `${beaten} of ${RIVALS.length} opponents on the tour beaten`
              )}
            </small>
          </span>
          <span className="pays">
            <small>{PAY.crown.xp} XP</small>
            <Coins n={PAY.crown.coins} />
            <Style n={PAY.crown.style} />
          </span>
        </li>
      </ul>
    </div>
  );
}
