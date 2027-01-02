import { useRef, useState } from 'react';
import { heat } from '../core/heat.ts';
import type { Game } from '../game.ts';
import { points } from './calls.ts';
import { EMOTES, PAGES, TROPHY } from '../emotes.ts';
import { Ball, Crown, Level, Move, Pause, Smile, Thumb } from './icons.tsx';
import { Plate, PlateArt, fit } from './plates.tsx';
import { useUi, type RunView, type Ui } from './store.ts';
import { PetName, Quips, Speech, Waiting } from './Stands.tsx';
import { Btn, Face, Flip, type P, Pic, Rank } from './parts.tsx';

/** The endless rally: score and record in the middle, balls on the left, multiplier and streak on the right. Everything above the table. */
function RunBoard({ r }: { r: RunView }) {
  const color = heat(r.mult),
    way = r.goal ? Math.min(1, r.score / r.goal) : 0;
  return (
    <div className="run" style={{ '--h': color } as React.CSSProperties}>
      <div className="balls" role="img" aria-label={`Balls left: ${r.balls}`}>
        {[1, 2, 3].map(i => (
          <i key={i} className={i <= r.balls ? '' : 'gone'}>
            <Ball />
          </i>
        ))}
      </div>
      <div className="points">
        <b key={r.plus?.id ?? 0}>{points(r.score)}</b>
        {r.plus && (
          <span key={`plus${r.plus.id}`} className="plus">
            +{points(r.plus.points)}
            {r.plus.extra && <small>{r.plus.extra}</small>}
          </span>
        )}
      </div>
      <div className={`goal ${r.broke ? 'broke' : way >= 0.9 ? 'close' : way >= 0.75 ? 'near' : ''}`}>
        {r.goal > 0 && (
          <span className="way">
            <i style={{ width: `${way * 100}%` }} />
          </span>
        )}
        {r.note ? (
          <span key={r.note.id} className={`note ${r.note.tone}`} role="status">
            {r.note.text}
          </span>
        ) : null}
        <span key={r.note ? `after${r.note.id}` : 'best'} className={`best ${r.note ? 'after' : ''}`}>
          {r.goal > 0 ? (
            <>
              <Crown />
              {r.broke ? 'New record' : points(r.goal)}
            </>
          ) : (
            'No record yet'
          )}
        </span>
      </div>
      <div className={`mult ${r.mult > 1 ? 'on' : ''} ${r.mult > 9 ? 'top' : ''}`}>
        <svg viewBox="0 0 48 48" aria-hidden>
          <circle cx="24" cy="24" r="20.5" />
          <circle cx="24" cy="24" r="20.5" className="fed" pathLength="100" strokeDasharray={`${r.fed * 100} 100`} />
        </svg>
        <b key={r.mult}>×{r.mult}</b>
      </div>
      {r.streak >= 3 && (
        <div className="inrow">
          <b key={r.streak}>{r.streak}</b>
          <span>in a row</span>
        </div>
      )}
    </div>
  );
}

/** How well two phones hear each other: green, yellow, red. */
const pace = (ms: number) => (ms > 250 ? 'slow' : ms > 160 ? 'fair' : '');

export function Hud({ game }: P) {
  const u = useUi(game.ui, x => x),
    { mode, score, server, rival, rally, call, banner, hint, lesson, run, zone } = u;
  return (
    <div className={`hud ${lesson ? 'teach' : ''}`}>
      {(mode === 'match' || mode === 'friend') && (
        <div className="board">
          <span className="you plated">
            <PlateArt id={game.plate} />
            {server === 0 && <Ball />}
            <b className={fit(game.name)}>{game.name}</b>
          </span>
          <Flip n={score[0]} />
          <Flip n={score[1]} />
          <span className={`them ${mode === 'friend' ? 'plated' : ''}`}>
            {mode === 'friend' && <PlateArt id={u.plate} />}
            <b className={rival ? fit(rival.short) : ''}>{rival?.short}</b>
            {mode === 'friend' && <Rank n={u.rank} />}
            {server === 1 && <Ball />}
          </span>
          {mode === 'friend' && u.trip > 0 && (
            <i className={`ms ${pace(u.trip)}`}>
              {u.trip} ms <small>{u.way}</small>
            </i>
          )}
        </div>
      )}
      {mode === 'friend' && u.note && (
        <div className="note" role="status">
          {u.note}
        </div>
      )}
      {run && <RunBoard r={run} />}
      {lesson && <LessonCard v={lesson} game={game} keys={u.moves === 'keys'} />}
      <div className="corner">
        {u.moves === 'tilt' && (
          <Btn kind="level" label="Recentre, so the way you hold the phone now is the middle" onClick={() => game.recenter()}>
            <Level />
            <b>Recentre</b>
          </Btn>
        )}
        <Btn kind="round small" label="Pause" onClick={() => game.pause()}>
          <Pause />
        </Btn>
      </div>
      {rally >= 4 && (mode === 'match' || mode === 'friend') && (
        <div className={`rally ${rally >= 20 ? 'hot' : rally >= 10 ? 'warm' : ''}`}>
          <b key={rally}>{rally}</b>
          <span>rally</span>
        </div>
      )}
      {u.earned && !u.note && (
        <div key={u.earned.id} className={`toast ${u.earned.tone}`} role="status">
          <b>{u.earned.text}</b>
          <small>{u.earned.sub}</small>
        </div>
      )}
      {call && (
        <div key={call.id} className={`call ${call.tone} ${call.big ? 'big' : ''}`} style={{ left: call.x, top: call.y }}>
          <b>{call.text}</b>
          {call.sub && <small>{call.sub}</small>}
        </div>
      )}
      {banner && (
        <div key={banner.id} className={`banner ${banner.tone} ${banner.big ? 'big' : ''} ${banner.who ? 'who' : ''}`} role="status">
          {banner.who && <Face game={game} who={banner.who} known />}
          <b>{banner.text}</b>
          {banner.sub && <small>{banner.sub}</small>}
        </div>
      )}
      <PetName game={game} name={game.fitting.petName} side={0} />
      {mode === 'friend' && <PetName game={game} name={u.club?.foe?.pet ?? ''} side={1} />}
      {u.bubble && <Speech key={u.bubble.id} game={game} b={u.bubble} />}
      <Quips game={game} />
      {u.tray && !u.panel ? (
        <Tray game={game} />
      ) : (
        u.quick && !u.panel && !zone && <Dock game={game} words={u.quick.words} trick={u.quick.trick && !hint} serve={!!u.quick.serve} />
      )}
      {zone && !u.panel && <Zone nudge={zone === 'nudge'} stick={u.moves === 'stick'} />}
      {hint && zone !== 'nudge' && !u.tray && <div className="hint">{hint}</div>}
      {u.moves === 'stick' && !u.panel && !u.quick && !u.tray && u.screen === 'play' && rally < 3 && (
        <div className="stickhint">Move here</div>
      )}
    </div>
  );
}

/** While the ball rests: two phrases that fit, the stickers used last, and the button for everything else.
    A swipe that begins here is still a swipe, see controls.ts: taps come from the thumb's own controls, only the keyboard clicks by itself. */
function Dock({ game, words, trick, serve }: P & { words: readonly number[]; trick: boolean; serve: boolean }) {
  const pins = game.saved.pins,
    press = (f: () => void) => (x: { detail: number }) => {
      if (x.detail === 0) f();
    };
  return (
    <div className={`dock ${game.saved.settings.hand}`} role="group" aria-label="Say something">
      {trick && <p>{serve ? 'Swipe up to serve or sideways to dance' : 'Swipe up for a trick or sideways to dance'}</p>}
      <div className="phrases">
        {words.map(n => (
          <button type="button" key={n} data-through={n} className="word" onClick={press(() => game.chatter.emote(n))}>
            {EMOTES.get(n)!.text}
          </button>
        ))}
      </div>
      <div className="pins">
        {pins.map((n, i) => (
          <button type="button" key={i} data-through={n} aria-label={EMOTES.get(n)!.text} onClick={press(() => game.chatter.emote(n))}>
            <Pic game={game} n={n} late={i} />
          </button>
        ))}
        <button
          type="button"
          className="more"
          data-through={-1}
          aria-label="All stickers, emojis, phrases and moves"
          onClick={press(() => game.chatter.tray(true))}
        >
          <Smile />
        </button>
      </div>
    </div>
  );
}

let lastPage: (typeof PAGES)[number]['id'] = 'stickers';

/** The swipe that does the same as the first four moves. */
const SWIPES = ['Swipe up', 'Swipe right', 'Swipe left', 'Swipe down'];

/** Everything there is to say, on five pages that need no scrolling. */
function Tray({ game }: P) {
  const [id, go] = useState(lastPage),
    page = PAGES.find(p => p.id === id)!,
    mine = useRef(false);
  // The tap that opened the tray still sends its click, to whatever now lies under the finger. Only what began in here counts.
  return (
    <section
      className="tray"
      data-ui
      aria-label="Say something"
      onPointerDownCapture={() => {
        mine.current = true;
      }}
      onClickCapture={e => {
        if (e.detail && !mine.current) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
    >
      <nav role="tablist">
        {PAGES.map(p => (
          <button
            type="button"
            role="tab"
            key={p.id}
            aria-selected={p.id === id}
            onClick={() => {
              game.sound.click('soft');
              lastPage = p.id;
              go(p.id);
            }}
          >
            {p.name}
          </button>
        ))}
        <button type="button" className="shut" aria-label="Close" onClick={() => game.chatter.tray(false)}>
          ×
        </button>
      </nav>
      <div className={`all ${id}`} key={id}>
        {page.all
          .filter(n => n !== TROPHY || game.saved.me.life.champion)
          .map((n, i) => {
            const e = EMOTES.get(n)!;
            return (
              <button
                type="button"
                key={n}
                className={e.kind === 'word' ? 'word' : undefined}
                aria-label={e.text}
                onClick={() => game.chatter.emote(n)}
              >
                {e.kind === 'word' ? e.text : <Pic game={game} n={n} late={i} />}
                {e.kind === 'move' && (
                  <span>
                    <b>{e.text}</b>
                    {SWIPES[i] && <small>{SWIPES[i]}</small>}
                  </span>
                )}
              </button>
            );
          })}
      </div>
    </section>
  );
}

/** Where the thumb belongs: the lower part, where it hides nothing. */
const Zone = ({ nudge, stick }: { nudge?: boolean; stick?: boolean }) => (
  <div className={`zone ${nudge ? 'nudge' : ''} ${stick ? 'half' : ''}`}>
    <span>
      <Thumb />
      {nudge ? 'Start down here' : 'Swipe here'}
    </span>
  </div>
);

function LessonCard({ v, game, keys }: { v: NonNullable<Ui['lesson']>; game: Game; keys: boolean }) {
  return (
    <div className={`lesson ${v.praise ? 'praise' : ''}`} key={v.n}>
      <Move g={v.show} keys={keys} />
      <div>
        <h3>
          {v.title}
          <small>
            {v.n} of {v.of}
          </small>
        </h3>
        <p>{v.text}</p>
        <div className="dots">
          {Array.from({ length: v.need }, (_, i) => (
            <i key={i} className={i < v.done ? 'on' : ''} />
          ))}
          <button type="button" className="skip" onClick={() => game.coach.skipStep()}>
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}

export function Grip({ game }: P) {
  const wait = useUi(game.ui, u => u.wait),
    moves = useUi(game.ui, u => u.moves),
    centring = useUi(game.ui, u => u.centring);
  if (wait && wait !== 'grip') return <Waiting game={game} wait={wait} />;
  if (centring)
    return (
      <div className="grip">
        <Move g="turn" />
        <b>Hold still</b>
        <p>This is your new middle</p>
      </div>
    );
  return (
    <>
      {moves !== 'keys' && <Zone stick={moves === 'stick'} />}
      <Pair game={game} />
      <div className="grip">
        <Move g={moves === 'keys' ? 'up' : 'turn'} />
        <b>Get ready</b>
        <p>
          {moves === 'tilt'
            ? 'Hold the phone straight, the way you want to play'
            : moves === 'stick'
              ? 'Move with your left thumb and hit with your right'
              : 'Run with A and D and drag the mouse to hit'}
        </p>
      </div>
    </>
  );
}

/** Who meets whom, before the first ball. An opponent of the tour has a job instead of a title. */
function Pair({ game }: P) {
  const { mode, rival, plate, score } = useUi(game.ui, u => u);
  if ((mode !== 'match' && mode !== 'friend') || !rival || score[0] + score[1] > 0) return null;
  return (
    <div className="pair">
      <div>
        <b>{game.name}</b>
        <Plate id={game.plate} />
      </div>
      <i>vs</i>
      <div>
        <b>{rival.short}</b>
        {mode === 'friend' ? (
          <Plate id={plate} />
        ) : (
          <span className="plate job" style={{ '--edge': rival.color } as React.CSSProperties}>
            <b className="long">{rival.job.split('.')[0]}</b>
          </span>
        )}
      </div>
    </div>
  );
}
