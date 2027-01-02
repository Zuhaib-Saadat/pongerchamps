// On the court in a match among friends: what both say, the seats of those who watch, waiting for the other one, and the result.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EMOJI } from '../render/stand.ts';
import type { Rival } from '../roster.ts';
import { Back, Ball, Crown } from './icons.tsx';
import { PlateArt, fit, plateOf } from './plates.tsx';
import { useUi, type Bubble, type Quip, type Result, type Wait } from './store.ts';
import { Btn, Face, Flip, type P } from './parts.tsx';
import { Earned, Mine } from './Progress.tsx';
import { Gap, Respect } from './Online.tsx';
import { Say } from './Chat.tsx';

/** What a friend in the stands says, above their head. It never reaches down to the table. */
export function Speech({ game, b }: P & { b: Bubble }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const e = el.current!,
      board = e.parentElement?.querySelector<HTMLElement>('.board'),
      tall = document.documentElement.dataset.shape === 'tall';
    // Upright it stays below the score, in a wide window beside it.
    if (board) {
      e.dataset.top = String(tall ? board.offsetTop + board.offsetHeight + 3 : 6);
      e.dataset.left = String(tall ? 0 : board.offsetLeft + board.offsetWidth);
    }
    return game.stands.pin(e, b.who);
  }, [game, b.who]);
  return (
    <div className="speech" ref={el} role="status" style={{ '--c': b.color } as React.CSSProperties}>
      <div>
        <span>
          <b>{b.name}</b>
          {b.text}
        </span>
      </div>
    </div>
  );
}

export function You({ game, id }: P & { id: string }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => game.stands.pin(el.current!, id), [game, id]);
  return (
    <div className="tagged" ref={el}>
      You
    </div>
  );
}

/** What somebody has called their pet. It stands at its feet. */
export function PetName({ game, name, side }: P & { name: string; side: 0 | 1 }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => (name ? game.stands.tag(el.current!, side) : undefined), [game, name, side]);
  return (
    name && (
      <div className={`petname ${name.length > 7 ? 'long' : ''}`} ref={el}>
        {name}
      </div>
    )
  );
}

/** What the two players say with a tap: above their heads, and only while the ball rests. */
export function Quips({ game }: P) {
  const q = useUi(game.ui, u => u.quips);
  return <>{([0, 1] as const).map(s => q[s] && <Said key={q[s].id} game={game} side={s} q={q[s]} />)}</>;
}

function Said({ game, side, q }: P & { side: 0 | 1; q: Quip }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const e = el.current!,
      top = e.parentElement?.querySelector<HTMLElement>('.board, .run, .arena, .lesson');
    if (top && document.documentElement.dataset.shape === 'tall') e.dataset.top = String(top.offsetTop + top.offsetHeight + 3);
    return game.stands.pin(e, side);
  }, [game, side]);
  return (
    <div
      className={`speech quip ${q.big ? 'big' : ''} ${q.img ? 'sticker' : ''}`}
      ref={el}
      role="status"
      style={{ '--c': side ? '#8b4fe0' : 'var(--orange)' } as React.CSSProperties}
    >
      {q.img ? (
        <img src={q.img} alt={q.text} draggable={false} />
      ) : (
        <div>
          <span>{q.text}</span>
        </div>
      )}
    </div>
  );
}

/** The match of two others, seen from the stands. */
export function Stands({ game }: P) {
  const { club: c, pair, score, server, rally, banner, note, bubble } = useUi(game.ui, u => u);
  if (!c?.room) return null;
  return (
    <div className="hud stands">
      <div className="board">
        <span className="you plated">
          {c.room.people[0] && <PlateArt id={plateOf(c.room.people[0].look)} />}
          {server === 0 && <Ball />}
          <b className={fit(pair[0])}>{pair[0]}</b>
        </span>
        <Flip n={score[0]} />
        <Flip n={score[1]} />
        <span className="them plated">
          {c.room.people[1] && <PlateArt id={plateOf(c.room.people[1].look)} />}
          <b className={fit(pair[1])}>{pair[1]}</b>
          {server === 1 && <Ball />}
        </span>
      </div>
      <div className="corner">
        <Btn kind="round small" label="Back to the lobby" onClick={() => game.stands.standUp()}>
          <Back />
        </Btn>
      </div>
      {rally >= 4 && (
        <div className={`rally ${rally >= 20 ? 'hot' : rally >= 10 ? 'warm' : ''}`}>
          <b key={rally}>{rally}</b>
          <span>rally</span>
        </div>
      )}
      {bubble ? <Speech key={bubble.id} game={game} b={bubble} /> : c.place > 0 && <You key={c.you} game={game} id={c.you} />}
      <Quips game={game} />
      <PetName game={game} name={c.room.people[0]?.pet ?? ''} side={0} />
      <PetName game={game} name={c.room.people[1]?.pet ?? ''} side={1} />
      {banner && (
        <div key={banner.id} className={`banner ${banner.tone} ${banner.big ? 'big' : ''}`} role="status">
          <b>{banner.text}</b>
          {banner.sub && <small>{banner.sub}</small>}
        </div>
      )}
      {note && <div className="note">{note}</div>}
      <div className="rail">
        {c.place > 0 && <p>{c.place === 1 ? "You're next" : `${c.place - 1} before you`}</p>}
        <div className="throw" role="group" aria-label="Throw an emoji">
          {EMOJI.map((e, i) => (
            <button type="button" key={e} aria-label={`Throw ${e}`} onClick={() => game.stands.throw(i)}>
              {e}
            </button>
          ))}
        </div>
        <Say game={game} />
      </div>
    </div>
  );
}

/** Over the court, while the match cannot go on. */
export function Waiting({ game, wait }: P & { wait: Exclude<Wait, 'grip'> }) {
  const who = useUi(game.ui, u => u.rival)?.short ?? 'The other player',
    gap = useUi(game.ui, u => u.club?.gap ?? 0),
    lobby = useUi(game.ui, u => u.club?.kind === 'lobby');
  const [t, s] = {
    them: [`Waiting for ${who}`, "It starts as soon as they're ready"],
    pause: [`${who} has paused`, "You'll play this point again when they're back"],
    apart: [`${who} is in another app`, "You'll carry on with the same score when they come back"],
    lobby: [`${who} is in the lobby`, `It starts when ${who} taps Play`],
    version: ['', ''],
    line: ["You're offline", "Trying to connect again. You'll carry on with the same score"],
    theirline: [`${who} is offline`, "You'll carry on with the same score when they're back"],
  }[wait];
  // Not when it is plain what everybody is waiting for.
  const odd = wait === 'them' || wait === 'line' || wait === 'theirline',
    [long, set] = useState(false);
  useEffect(() => {
    set(false);
    if (!odd) return;
    const t = setTimeout(() => set(true), 15000);
    return () => clearTimeout(t);
  }, [odd]);
  if (wait === 'version')
    return (
      <div className="grip hold">
        <Gap gap={gap} />
        <Btn onClick={() => game.quit()}>
          <b>{lobby ? 'Back to the lobby' : 'Leave'}</b>
        </Btn>
      </div>
    );
  return (
    <div className="grip hold">
      <i className="juggle">
        <Ball />
      </i>
      <b>{t}</b>
      <p>{s}</p>
      {odd && long && (
        <Btn
          kind="main"
          onClick={() => {
            set(false);
            setTimeout(() => set(true), 15000);
            game.bout.reconnect();
          }}
        >
          <b>Connect again</b>
        </Btn>
      )}
      {lobby ? (
        <Btn onClick={() => game.lobby.toLobby()}>
          <b>Back to the lobby</b>
        </Btn>
      ) : (
        <Btn onClick={() => game.quit()}>
          <b>Leave</b>
        </Btn>
      )}
    </div>
  );
}

/** After a match against somebody unknown. In a lobby everybody goes back to the lobby instead. */
export function OnlineResult({ game, r, who }: P & { r: Result; who: Rival }) {
  const c = useUi(game.ui, u => u.club),
    trip = useUi(game.ui, u => u.trip),
    foe = c?.foe,
    facts: [string, string][] = [
      ['Perfect hits', `${r.perfect} of ${r.hits}`],
      ['Longest rally', String(r.longest)],
      ['Fastest shot', `${r.fastest} km/h`],
      ['Delay', trip ? `${trip} ms` : '-'],
    ],
    me = c?.room?.people.find(p => p.id === c.you),
    run = c?.room?.streak.id === c?.you ? (c?.room?.streak.n ?? 0) : 0;
  return (
    <div className="screen result">
      <div className="side">
        <div className="body" data-scroll>
          <h2>{r.won ? 'You win!' : `${who.short} wins`}</h2>
          <Mine game={game} />
          <div className="final">
            <Flip n={r.score[0]} />
            <i>:</i>
            <Flip n={r.score[1]} />
            {me && me.wins > 0 && (
              <span className="wins">
                <Crown />
                {me.wins}
                {run > 1 && <small>{run} in a row</small>}
              </span>
            )}
          </div>
          <div className="quote">
            <Face game={game} who={who} known />
            <blockquote>
              <b>{who.short}</b>
              {c?.state === 'left' ? 'Had to go. Good game!' : foe && c?.wants ? 'Again!' : 'Good game!'}
            </blockquote>
          </div>
          <dl>
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {r.haul && <Earned game={game} h={r.haul} />}
        </div>
        {c && <Respect game={game} c={c} />}
        <div className="row">
          <Btn kind="round" label="Leave" onClick={() => game.back()}>
            <Back />
          </Btn>
          {foe ? (
            <Btn kind="main" onClick={() => void game.play('friend')}>
              <b>Rematch</b>
            </Btn>
          ) : (
            <Btn kind="main" onClick={() => game.lobby.another()}>
              <b>Find another</b>
            </Btn>
          )}
        </div>
      </div>
    </div>
  );
}
