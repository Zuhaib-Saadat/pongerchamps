// Everything about playing against real people: friends in a lobby, or somebody unknown.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { PLACES, type PlaceId } from '../render/places.ts';
import { STRANGERS, type ClubView } from './club.ts';
import { Edit } from './fields.tsx';
import { Back, Ball, Check, Crown, Gear, Key, Shirt } from './icons.tsx';
import { Plate, plateOf } from './plates.tsx';
import type { PersonView } from '../net/meeting.ts';
import { POINTS } from '../net/online.ts';
import { read } from '../wardrobe.ts';
import { useUi } from './store.ts';
import { Btn, Flip, type P, Panel, Rank } from './parts.tsx';
import { Befriend, FriendList, Meet } from './Friends.tsx';
import { Chat } from './Chat.tsx';

const lineChange = (f: () => void) => {
  addEventListener('online', f);
  addEventListener('offline', f);
  return () => {
    removeEventListener('online', f);
    removeEventListener('offline', f);
  };
};

export function Online({ game }: P) {
  const net = useSyncExternalStore(lineChange, () => navigator.onLine);
  return (
    <div className="screen meet">
      <header>
        <Btn kind="round" label="Back" onClick={() => game.title()}>
          <Back />
        </Btn>
        <h2>Play online</h2>
        <Btn kind="round" label="Settings and controls" onClick={() => game.panel('settings')}>
          <Gear />
        </Btn>
      </header>
      <div className="choice">
        {!net && (
          <p className="howto">
            <b>Your phone is offline.</b> You need internet to play with friends. Everything else works without it.
          </p>
        )}
        <Btn kind="main" onClick={() => game.lobby.enterLobby()}>
          <b>Lobby with friends</b>
          <small>Winner stays! Up to 8 friends can play together in 1v1 rounds</small>
        </Btn>
        {STRANGERS ? (
          <Btn onClick={() => game.lobby.findAnybody()}>
            <b>Random opponent</b>
            <small>Anybody looking for a match right now</small>
          </Btn>
        ) : (
          <Btn kind="soon" disabled onClick={() => {}}>
            <b>Random opponent</b>
            <small>(Coming Soon)</small>
          </Btn>
        )}
        {!game.saved.learned && (
          <Btn onClick={() => void game.play('lesson')}>
            <b>Learn to play first</b>
            <small>It only takes three minutes</small>
          </Btn>
        )}
      </div>
      <FriendList game={game} />
    </div>
  );
}

const HowTo = ({ game }: P) =>
  game.saved.learned ? null : (
    <p className="howto">
      <b>New here?</b> Turn the phone to run. Swipe up when the ring around the ball closes.
    </p>
  );

export function Lobby({ game }: P) {
  const c = useUi(game.ui, u => u.club),
    banner = useUi(game.ui, u => u.banner);
  if (!c) return null;
  const stop = c.state === 'gone' || c.state === 'full' || c.state === 'elsewhere',
    title = c.kind === 'lobby' && c.room && !stop ? houseName(c) : '',
    name = title || (c.kind === 'lobby' ? 'Lobby' : 'Random opponent'),
    long = name.length > 13;
  return (
    <div className={`screen meet ${c.kind === 'lobby' && !stop ? 'house' : ''}`}>
      <header>
        <Btn kind="round" label="Leave" onClick={() => game.back()}>
          <Back />
        </Btn>
        <h2 className={long ? 'long' : ''}>
          {title && c.room!.host === c.you ? (
            <Edit id="house" label="The name of this lobby" value={title} most={20} done={title => game.lobby.furnish({ title })} />
          ) : (
            name
          )}
        </h2>
        {c.state === 'offline' && <span className="off">No connection. Trying again…</span>}
        <Btn kind="round" label="Settings and controls" onClick={() => game.panel('settings')}>
          <Gear />
        </Btn>
      </header>
      {stop ? <Sorry game={game} c={c} /> : c.kind === 'lobby' ? <Friends game={game} c={c} /> : <Anybody game={game} c={c} />}
      {banner && (
        <div key={banner.id} className={`banner ${banner.tone}`} role="status">
          <b>{banner.text}</b>
          {banner.sub && <small>{banner.sub}</small>}
        </div>
      )}
    </div>
  );
}

function Sorry({ game, c }: P & { c: ClubView }) {
  const [t, s] =
    c.state === 'full'
      ? ['This lobby is full', 'It only has room for eight players. Try again later.']
      : c.state === 'elsewhere'
        ? ['Open somewhere else', 'This lobby is open in another tab on this phone.']
        : ['This lobby is closed', 'Ask your friend for a new link, or open a lobby yourself.'];
  return (
    <div className="search">
      <b>{t}</b>
      <p>{s}</p>
      <Btn kind="main" onClick={() => game.lobby.enterLobby()}>
        <b>Open a new lobby</b>
      </Btn>
      <Btn onClick={() => game.title()}>
        <b>Back to the start</b>
      </Btn>
    </div>
  );
}

export const Gap = ({ gap }: { gap: number }) => (
  <div className="search">
    <b>Your versions don't match</b>
    <p>
      {gap > 0
        ? 'Your friend has a newer version of the game. Close this page and open the link again.'
        : 'Your friend has an older version of the game. Ask them to close the page and open the link again.'}
    </p>
  </div>
);

const PlayBtn = ({ game, c }: P & { c: ClubView }) => (
  <Btn kind="main go" onClick={() => void game.play('friend')}>
    <b>{c.room?.last && !c.room.started ? 'Play next' : 'Play'}</b>
    <small>
      {c.foe!.apart ? `${c.foe!.name} is in another app` : c.wants || c.foe!.ready ? `${c.foe!.name} is ready` : `against ${c.foe!.name}`}
    </small>
  </Btn>
);

function Anybody({ game, c }: P & { c: ClubView }) {
  const [long, set] = useState(false);
  useEffect(() => {
    set(false);
    if (c.state !== 'looking') return;
    const t = setTimeout(() => set(true), 15000);
    return () => clearTimeout(t);
  }, [c.state]);
  if (c.state === 'left')
    return (
      <div className="search">
        <b>They've left</b>
        <p>Do you want to play somebody else?</p>
        <Btn kind="main" onClick={() => game.lobby.another()}>
          <b>Find another</b>
        </Btn>
      </div>
    );
  if (c.gap) return <Gap gap={c.gap} />;
  if (c.foe)
    return (
      <div className="search">
        <small>Your opponent</small>
        <b>
          {c.foe.name} <Rank n={read(c.foe.look).level} />
        </b>
        <Plate id={plateOf(c.foe.look)} />
        <HowTo game={game} />
        <PlayBtn game={game} c={c} />
        <Btn onClick={() => game.lobby.another()}>
          <b>Somebody else</b>
        </Btn>
      </div>
    );
  return (
    <div className="search">
      <i className="juggle">
        <Ball />
      </i>
      <b>Looking for somebody…</b>
      {long ? (
        <>
          <p>Nobody else is looking right now. You can keep waiting, or play with friends.</p>
          <Btn onClick={() => game.lobby.enterLobby()}>
            <b>Open a lobby</b>
          </Btn>
        </>
      ) : (
        <p>Keep this page open.</p>
      )}
    </div>
  );
}

const ARENAS = ['mix', ...Object.keys(PLACES)] as ('mix' | PlaceId)[];

/** Without a name of its own a lobby is called after its host. */
const houseName = (c: ClubView) => c.room!.title || `${c.room!.people.find(p => p.id === c.room!.host)?.name ?? 'The'}'s lobby`;

const nameOf = (c: ClubView, p: { id: string; name: string }) => (p.id === c.you ? 'You' : p.name);

/** Where the next match is played. The host leafs through the arenas, and everybody sees them behind the lobby. */
function Arena({ game, c }: P & { c: ClubView }) {
  const r = c.room!,
    host = r.host === c.you,
    i = Math.max(0, ARENAS.indexOf(r.arena as PlaceId)),
    is = ARENAS[i]!,
    go = (d: number) => game.lobby.furnish({ arena: ARENAS[(i + d + ARENAS.length) % ARENAS.length]! });
  return (
    <div className="arena" role="group" aria-label="Arena">
      {host && (
        <Btn kind="round small" label="Previous arena" onClick={() => go(-1)}>
          <Back />
        </Btn>
      )}
      <p aria-live="polite">
        <b>{is === 'mix' ? 'Surprise arena' : PLACES[is].name}</b>
        <small>
          {is === 'mix'
            ? 'A new one every match'
            : host
              ? 'You pick the arena'
              : `${r.people.find(p => p.id === r.host)?.name ?? 'The host'} picked this one`}
        </small>
      </p>
      {host && (
        <Btn kind="round small next" label="Next arena" onClick={() => go(1)}>
          <Back />
        </Btn>
      )}
    </div>
  );
}

/** How long the next matches are. Whoever is in control picks it, for everybody. */
function Points({ game, c }: P & { c: ClubView }) {
  const r = c.room!,
    host = r.host === c.you;
  return (
    <div className="playto" role="group" aria-label="Points to win">
      <small>{r.started && r.to !== r.plays ? 'Next match to' : 'Play to'}</small>
      {host ? (
        POINTS.map(n => (
          <button type="button" key={n} aria-pressed={r.to === n} aria-label={`Play to ${n}`} onClick={() => game.lobby.furnish({ to: n })}>
            {n}
          </button>
        ))
      ) : (
        <b>{r.to}</b>
      )}
    </div>
  );
}

/** Who gets the keys to the lobby? */
export function ControlPanel({ game }: P) {
  const c = useUi(game.ui, u => u.club),
    r = c?.room,
    mine = !!r && r.host === c.you;
  useEffect(() => {
    if (!mine) game.closePanel();
  }, [game, mine]);
  if (!r || !mine) return null;
  return (
    <Panel title="Give control" onClose={() => game.closePanel()}>
      <p>Who should pick the arena and the points from now on? You can ask to have it back.</p>
      <div className="stack">
        {r.people
          .filter(p => p.id !== c.you && p.here)
          .map(p => (
            <Btn
              key={p.id}
              onClick={() => {
                game.lobby.handOver(p.id);
                game.closePanel();
              }}
            >
              <b>{p.name}</b>
            </Btn>
          ))}
      </div>
    </Panel>
  );
}

/** For the other one of the last match, once. */
export function Respect({ game, c }: P & { c: ClubView }) {
  const r = c.room,
    l = r?.last,
    who = l && (l.won === c.you ? l.lost : l.lost === c.you ? l.won : '');
  if (!l || !who || !r.people.some(p => p.id === who)) return null;
  const given = r.thanked >= l.n;
  return (
    <button type="button" className="respect" disabled={given} onClick={() => game.lobby.respect()}>
      {given ? (
        <>
          <Check /> Respect given
        </>
      ) : (
        'Give Respect'
      )}
    </button>
  );
}

/** What has just happened, and who plays next. */
function News({ game, c }: P & { c: ClubView }) {
  const mine = useUi(game.ui, u => u.result),
    trip = useUi(game.ui, u => u.trip),
    way = useUi(game.ui, u => u.way),
    r = c.room!,
    [a, b] = r.people,
    l = r.last;
  if (!a || !b) return null;
  if (r.started)
    return (
      <div className="news">
        <small>{c.foe ? 'Your match is on' : 'Playing now'}</small>
        <div className="tally">
          <b>{nameOf(c, a)}</b>
          <Flip n={r.score[0]} />
          <Flip n={r.score[1]} />
          <b>{nameOf(c, b)}</b>
        </div>
      </div>
    );
  const next = (
    <p className={`next ${(c.foe ? c.foe.name : a.name + b.name).length > (c.foe ? 11 : 16) ? 'long' : ''}`}>
      <i>Next</i>
      {nameOf(c, a)} <small>against</small> {c.foe && b.id === c.you ? 'you' : b.name}
    </p>
  );
  // After a match the big button says who plays next.
  if (!l) return <div className="news">{next}</div>;
  const you = l.won === c.you,
    in2 = you || l.lost === c.you,
    run = r.streak.id === l.won ? r.streak.n : 1;
  return (
    <div className="news" key={l.n}>
      <h3 className={!you && l.names[0].length > 9 ? 'long' : ''}>
        <Crown />
        {you ? 'You won!' : `${l.names[0]} won`}
      </h3>
      <div className="tally">
        <Flip n={l.score[0]} />
        <Flip n={l.score[1]} />
        <small>
          against {l.lost === c.you ? 'you' : l.names[1]}
          {run > 1 && (
            <>
              <br />
              {run} in a row
            </>
          )}
        </small>
      </div>
      {in2 && mine?.mode === 'friend' && (
        <p className="mine">
          {mine.haul &&
            `+${mine.haul.xp} XP${mine.haul.style ? `, +${mine.haul.style} style` : ''}${mine.haul.to.n > mine.haul.from.n ? `, level ${mine.haul.to.n}` : ''}. `}
          {mine.perfect} of {mine.hits} perfect{trip > 0 && `, ${trip} ms ${way}`}
        </p>
      )}
      <Respect game={game} c={c} />
    </div>
  );
}

/** The two on the court behind the lobby are the ones who play next: their names are above their heads. */
function Tag({ game, c, side, p }: P & { c: ClubView; side: 0 | 1; p: PersonView }) {
  const el = useRef<HTMLDivElement>(null);
  // Between the points to win and what is written below; where there is no room for it, it is gone.
  useLayoutEffect(() => {
    const e = el.current!,
      at = (s: string) => e.parentElement?.querySelector<HTMLElement>(s),
      a = at('.playto'),
      o = at('.open');
    if (!a || !o) return;
    const fit = () => {
      if (document.documentElement.dataset.shape !== 'tall') {
        delete e.dataset.top;
        delete e.dataset.end;
        return;
      }
      e.dataset.top = String(a.offsetTop + a.offsetHeight + 2);
      e.dataset.end = String(o.offsetTop + o.offsetHeight - 3);
    };
    fit();
    const r = new ResizeObserver(fit);
    r.observe(a);
    r.observe(o);
    return () => r.disconnect();
  });
  useLayoutEffect(() => game.stands.pin(el.current!, side), [game, side]);
  return (
    <div className={`tagged ${side ? 'foe' : ''}`} ref={el}>
      {nameOf(c, p)}
      {p.ready && ' ✓'}
      <Plate id={plateOf(p.look)} />
    </div>
  );
}

function Friends({ game, c }: P & { c: ClubView }) {
  const [sent, say] = useState<string | null>(null),
    r = c.room,
    people = r?.people ?? [],
    alone = people.length < 2,
    most = Math.max(0, ...people.map(p => p.wins)),
    [a, b] = people,
    turned = b?.id === c.you;
  const invite = async () => {
    if (game.saved.pals) return game.panel('friends');
    const how = await game.lobby.invite();
    say(how === 'copied' ? 'Link copied, now paste it into a message' : how === 'shared' ? 'Sent! They just have to tap the link' : null);
  };
  return (
    <>
      {r && <Arena game={game} c={c} />}
      {r && <Points game={game} c={c} />}
      {a && <Tag game={game} c={c} side={0} p={turned ? b! : a} />}
      {b && <Tag game={game} c={c} side={1} p={turned ? a! : b} />}
      <div className="open" />
      {r && !c.gap && <News game={game} c={c} />}
      <ol className="line" data-scroll>
        {people.map((p, i) => (
          <li key={p.id} className={`${i < 2 && !alone ? 'plays' : ''} ${p.here && !p.apart ? '' : 'away'} ${p.id === c.you ? 'me' : ''}`}>
            <i>{alone ? '' : i < 2 ? <Ball /> : i - 1}</i>
            {p.id === c.you ? (
              <b>
                <Edit id="name" label="Your name" value={c.name} most={14} done={v => game.lobby.rename(v)} />
              </b>
            ) : (
              <b>{p.name}</b>
            )}
            {r!.host === p.id &&
              (p.id === c.you && people.some(x => x !== p && x.here) ? (
                <button
                  type="button"
                  className="dress keys"
                  aria-label="You're in control. Give it to somebody else"
                  onClick={() => game.panel('control')}
                >
                  <Key />
                </button>
              ) : (
                <span className="keys" role="img" aria-label="In control">
                  <Key />
                </span>
              ))}
            {p.id === c.you ? (
              <button type="button" className="dress" aria-label="My player: change clothes" onClick={() => game.fitting.locker()}>
                <Shirt />
              </button>
            ) : (
              <>
                <Befriend game={game} c={c} id={p.id} desk={p.desk} />
                <Rank n={read(p.look).level} />
              </>
            )}
            <span>
              {!p.here ? (
                'no connection'
              ) : p.apart ? (
                'in another app'
              ) : r!.started && i < 2 ? (
                <em>{r!.score[i]}</em>
              ) : i < 2 && !alone ? (
                p.ready ? (
                  'ready'
                ) : (
                  ''
                )
              ) : i === 2 ? (
                'after that'
              ) : (
                ''
              )}
            </span>
            {!alone && (
              <span className={`wins ${p.wins > 0 && p.wins === most ? 'top' : ''}`} role="img" aria-label={`Wins: ${p.wins}`}>
                <Crown />
                {p.wins}
              </span>
            )}
          </li>
        ))}
        {alone && (
          <li className="free">
            <i />
            <b>
              {c.state !== 'connecting'
                ? 'Waiting for friends'
                : c.stuck
                  ? 'No answer so far. Online play may be down right now'
                  : 'Connecting…'}
            </b>
          </li>
        )}
      </ol>
      {c.gap ? (
        <Gap gap={c.gap} />
      ) : (
        <>
          {alone && <HowTo game={game} />}
          <Meet game={game} c={c} />
          <Chat game={game} c={c} />
          {c.place > 0 && (
            <p className="turn">{c.place === 1 ? "You're next. The loser makes room for you" : `${c.place - 1} before you`}</p>
          )}
          {sent && <p className="turn">{sent}</p>}
          <div className="row">
            <Btn kind={c.foe || c.place > 0 ? '' : 'main'} onClick={() => void invite()} disabled={!r}>
              <b>{alone ? 'Invite friends' : 'Invite'}</b>
            </Btn>
            {c.place > 0 && <WatchBtn game={game} c={c} />}
            {c.foe && (c.foe.here ? <PlayBtn game={game} c={c} /> : <p className="turn">{c.foe.name} has no connection right now</p>)}
          </div>
        </>
      )}
    </>
  );
}

const WatchBtn = ({ game, c }: P & { c: ClubView }) => {
  const [a, b] = c.room?.people ?? [];
  return (
    <Btn kind="main go" onClick={() => game.stands.watch()}>
      <b>Watch</b>
      <small>{a && b ? `${a.name} against ${b.name}` : ''}</small>
    </Btn>
  );
};
