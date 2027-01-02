import { useEffect, useRef, useState } from 'react';
import { TO } from '../core/match.ts';
import { ARENAS } from '../render/arenas.ts';
import { points } from './calls.ts';
import { RIVALS, inWords } from '../roster.ts';
import { Back, Crown, Gear, Lock, Logo, Stars, Trophy } from './icons.tsx';
import { useUi } from './store.ts';
import { Badge } from './Progress.tsx';
import { Btn, Face, type P, Pick } from './parts.tsx';

export function Title({ game }: P) {
  useUi(game.ui, u => u.saved);
  const { learned, stars } = game.saved,
    best = game.record,
    next = game.next,
    sum = Object.values(stars).reduce((a, b) => a + b, 0);
  return (
    <div className="screen title">
      <div className="side">
        <Logo />
        <p className="tagline">Turn your phone to run, swipe to hit</p>
        <nav>
          <Btn kind="main hero" onClick={() => void game.play('rally')}>
            <b>Endless rally</b>
            {best ? (
              <span className="pr">
                <Crown />
                <em>{points(best.score)}</em>
                <small>
                  {best.beaten} beaten, {best.streak} in a row
                </small>
              </span>
            ) : (
              <small>How many opponents can you beat?</small>
            )}
          </Btn>
          {game.online && (
            <Btn kind="net" onClick={() => game.lobby.toOnline()}>
              <b>Play online</b>
              <small>{game.saved.pals ? 'Invite your friends' : 'Send a friend a link'}</small>
            </Btn>
          )}
          <div className="row">
            <Btn onClick={() => game.tour()}>
              <b>The tour</b>
              <small>{sum === 24 ? 'All 24 stars' : `Next up: ${next.short}`}</small>
            </Btn>
            <Btn onClick={() => game.panel('learn')}>
              <b>Learn to play</b>
              <small>{learned ? 'Lessons and rules' : 'Takes three minutes'}</small>
            </Btn>
          </div>
          {game.lab && (
            <div className="row">
              <Btn onClick={() => game.panel('log')}>
                <b>Run log</b>
              </Btn>
              <Btn onClick={() => game.results.tryAd()}>
                <b>See the ad</b>
              </Btn>
              <Btn onClick={() => game.speedTest()}>
                <b>Speed test</b>
              </Btn>
            </div>
          )}
        </nav>
      </div>
      <Badge game={game} />
      <div className="corner">
        <Btn kind="round" label="High scores" onClick={() => game.panel('scores')}>
          <Trophy />
        </Btn>
        <Btn kind="round" label="Settings" onClick={() => game.panel('settings')}>
          <Gear />
        </Btn>
      </div>
    </div>
  );
}

export function Tour({ game }: P) {
  useUi(game.ui, u => u.saved);
  const row = useRef<HTMLDivElement>(null),
    next = game.next,
    [no, setNo] = useState<string | null>(null);
  useEffect(() => {
    row.current?.querySelector(`[data-id="${next.id}"]`)?.scrollIntoView({ inline: 'center', block: 'center' });
  }, [next]);
  return (
    <div className="screen tour">
      <header>
        <Btn kind="round" label="Back" onClick={() => game.title()}>
          <Back />
        </Btn>
        <h2>The tour</h2>
        <button type="button" className="again" aria-label="Hear again what Gramps said in the park" onClick={() => game.tale.park()}>
          <Face game={game} who={RIVALS[0]!} known />
        </button>
      </header>
      <div className="cards" ref={row} data-scroll>
        {RIVALS.map((r, i) => {
          const open = game.unlocked(i),
            n = game.saved.stars[r.id] ?? 0;
          return (
            <button
              type="button"
              key={r.id}
              data-id={r.id}
              className={`card ${open ? '' : 'locked'} ${r === next ? 'next' : ''} ${no === r.id ? 'shake' : ''}`}
              style={{ '--c': r.color } as React.CSSProperties}
              onClick={() => {
                if (open) game.versus(r);
                else {
                  game.sound.click('no');
                  setNo(r.id);
                  setTimeout(() => setNo(null), 450);
                }
              }}
            >
              <Face game={game} who={r} known={open} />
              <i className="no">{i + 1}</i>
              {!open && (
                <i className="lock">
                  <Lock />
                </i>
              )}
              <strong>{game.called(r)}</strong>
              <small>{open ? ARENAS[r.arena] : `Beat ${inWords(RIVALS[i - 1]!.id, game.saved.stars)} first`}</small>
              {open && <Stars n={n} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Versus({ game }: P) {
  const r = useUi(game.ui, u => u.rival)!,
    level = game.saved.settings.level,
    [, redraw] = useState(0);
  return (
    <div className="screen versus">
      <div className="side">
        <p className="where">{ARENAS[r.arena]}</p>
        <h2 style={{ '--c': r.color } as React.CSSProperties}>{r.name}</h2>
        <p className="job">{r.job}</p>
        <blockquote>{r.says}</blockquote>
        <div className="tip">
          <b>Tip</b> {r.tip}
        </div>
        <Pick
          value={level}
          options={[
            ['easy', 'Relaxed'],
            ['normal', 'Normal'],
            ['pro', 'Pro'],
          ]}
          onPick={v => {
            game.sound.click('soft');
            game.set({ level: v });
            redraw(x => x + 1);
          }}
        />
        <div className="row">
          <Btn kind="round" label="Back" onClick={() => game.back()}>
            <Back />
          </Btn>
          <Btn kind="main" onClick={() => void game.play('match')}>
            <b>Play to {TO}</b>
          </Btn>
        </div>
      </div>
    </div>
  );
}
