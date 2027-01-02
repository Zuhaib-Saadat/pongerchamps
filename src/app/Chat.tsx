// What friends say to each other in the lobby and the stands.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CONTROL, EMOTES, INVITE, LOBBY, LONGER, SHORTER, STANDS, STICKERS, SURE, TYPING } from '../emotes.ts';
import type { ClubView } from './club.ts';
import { Field } from './fields.tsx';
import { Back, Smile } from './icons.tsx';
import type { Talk } from '../net/meeting.ts';
import { type P, Pic } from './parts.tsx';

export function Chat({ game, c }: P & { c: ClubView }) {
  // Whoever has scrolled up to read stays where they are. A tap brings them back to the newest message.
  const box = useRef<HTMLDivElement>(null),
    low = useRef(true),
    [missed, miss] = useState(0),
    [answered, answer] = useState<Talk | null>(null),
    seen = useRef(c.chat);
  const down = (smooth = false) => {
      const e = box.current;
      low.current = true;
      miss(0);
      e?.scrollTo({ top: e.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    },
    n = c.chat.length,
    // The last request, for whoever can say yes to it.
    last = c.room?.host === c.you ? c.chat.filter(m => REQUESTS.has(m.say ?? -1) && m.from !== c.you).at(-1) : undefined,
    asks = last !== answered && c.room?.people.some(p => p.id === last?.from && p.here) ? last : undefined;
  useLayoutEffect(() => {
    const was = seen.current.at(-1),
      at = was ? c.chat.lastIndexOf(was) : -1,
      i = at < 0 && was ? c.chat.map(m => m.from + m.text).lastIndexOf(was.from + was.text) : at,
      fresh = c.chat.slice(i + 1);
    seen.current = c.chat;
    if (low.current || fresh.some(m => m.from === c.you)) down();
    else if (fresh.length) miss(k => k + fresh.length);
  }, [c.chat]);
  // The keyboard and the list of players change its height: the newest message stays in sight.
  useLayoutEffect(() => {
    const r = new ResizeObserver(() => {
      if (low.current) down();
    });
    r.observe(box.current!);
    return () => r.disconnect();
  }, []);
  return (
    <div className="chat">
      {missed > 0 && (
        <button type="button" className="missed" onClick={() => down(true)}>
          {missed} new <Back />
        </button>
      )}
      <div
        className="said"
        ref={box}
        data-scroll
        aria-live="polite"
        onScroll={e => {
          const t = e.currentTarget;
          low.current = t.scrollHeight - t.scrollTop - t.clientHeight < 24;
          if (low.current && missed) miss(0);
        }}
      >
        {n === 0 && <p className="none">Say hello!</p>}
        {c.chat.map((m, i) => (
          <p key={i} className={m.from === c.you ? 'mine' : ''}>
            <b>{m.name}</b>
            <Line game={game} m={m} look={m.from === c.you ? game.saved.outfit : c.room?.people.find(p => p.id === m.from)?.look} />
            {m === asks && <Yes game={game} c={c} m={m} done={() => answer(m)} />}
          </p>
        ))}
      </div>
      <Say game={game} stickers hide={hidden(c)} />
    </div>
  );
}

const REQUESTS = new Set([SHORTER, LONGER, CONTROL, INVITE]);

/** One tap to say yes to what somebody in the lobby has asked for. */
function Yes({ game, c, m, done }: P & { c: ClubView; m: Talk; done: () => void }) {
  const to = c.room!.to,
    next = m.say === SHORTER ? to - 2 : to + 2,
    does: [string, () => void] | null =
      m.say === CONTROL
        ? ['Give control', () => game.lobby.handOver(m.from)]
        : m.say === INVITE
          ? ['Sure!', () => game.lobby.chat(SURE)]
          : next >= 3 && next <= 7
            ? [`Play to ${next}`, () => game.lobby.furnish({ to: next })]
            : null;
  return (
    does && (
      <button
        type="button"
        className="yes"
        onClick={() => {
          does[1]();
          done();
        }}
      >
        {does[0]}
      </button>
    )
  );
}

/** What somebody has said. A sticker shows them as they look now; whoever has left is no longer known, and then its name has to do. */
function Line({ game, m, look }: P & { m: Talk; look: string | undefined }) {
  const img = useMemo(() => (m.say !== undefined && look !== undefined ? game.chatter.drawn(m.say, look) : ''), [game, m.say, look]);
  return img ? <img src={img} alt={m.text} draggable={false} /> : <>{m.text}</>;
}

/** Nobody has to ask for what they can do themselves, or for matches that can't be any shorter or longer. */
const hidden = ({ room: r, you }: ClubView): readonly number[] =>
  !r || r.host === you ? [SHORTER, LONGER, CONTROL, INVITE] : r.to === 3 ? [SHORTER] : r.to === 7 ? [LONGER] : [];

export const Say = (o: P & { stickers?: boolean; hide?: readonly number[] }) => (TYPING ? <Type game={o.game} /> : <SayRow {...o} />);

/** Ready-made phrases in a row that goes on to the side. In the lobby a button changes them for the player's own stickers. */
function SayRow({ game, stickers, hide = [] }: P & { stickers?: boolean; hide?: readonly number[] }) {
  const [pics, show] = useState(false),
    row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    row.current!.scrollLeft = 0;
  }, [pics]);
  return (
    <div className="sayrow" role="group" aria-label="Say something">
      {stickers && (
        <button
          type="button"
          className="more"
          aria-pressed={pics}
          aria-label="Stickers"
          onClick={() => {
            game.sound.click('soft');
            show(!pics);
          }}
        >
          <Smile />
        </button>
      )}
      <div
        ref={row}
        data-scroll
        onWheel={e => {
          e.currentTarget.scrollLeft += e.deltaY;
        }}
      >
        {pics
          ? STICKERS.map((n, i) => (
              <button type="button" key={n} aria-label={EMOTES.get(n)!.text} onClick={() => game.lobby.chat(n)}>
                <Pic game={game} n={n} late={i} />
              </button>
            ))
          : (stickers ? LOBBY : STANDS)
              .filter(n => !hide.includes(n))
              .map(n => (
                <button type="button" key={n} className="word" onClick={() => game.lobby.chat(n)}>
                  {EMOTES.get(n)!.text}
                </button>
              ))}
      </div>
    </div>
  );
}

function Type({ game }: P) {
  const [v, set] = useState(''),
    send = () => {
      const t = v.trim();
      if (!t) return;
      game.lobby.chat(t);
      set('');
    };
  // The button does not take the keyboard away: whoever has sent a message often writes another one.
  return (
    <form
      className="say"
      onSubmit={e => {
        e.preventDefault();
        send();
      }}
    >
      <Field
        value={v}
        maxLength={120}
        placeholder="Message"
        aria-label="Message"
        enterKeyHint="send"
        autoCorrect="on"
        spellCheck
        change={set}
        enter={send}
      />
      <button type="submit" className="btn send" aria-disabled={!v.trim()} onPointerDown={e => e.preventDefault()}>
        <b>Send</b>
      </button>
    </form>
  );
}
