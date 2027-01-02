// One thing from the locker on its tile: its picture, whether it is worn, and what it costs or how it is unlocked.
import { useEffect, useState } from 'react';
import { points } from './calls.ts';
import { lock, nameOf, type Lock as Locked, type Part } from '../wardrobe.ts';
import { Check, Coin, Head, Lock, Paw, Spark } from './icons.tsx';
import { Plate } from './plates.tsx';
import type { P } from './parts.tsx';

const Tag = ({ l, me }: { l: NonNullable<Locked>; me: { coins: number; style: number } }) =>
  'style' in l ? (
    l.coins ? (
      <small className={`price ${me.coins >= l.coins || me.style >= l.style ? 'rich' : ''}`}>
        <Coin />
        {points(l.coins)}
      </small>
    ) : (
      <small className={`price ${me.style >= l.style ? 'rich' : ''}`}>
        <Spark />
        {points(l.style)}
      </small>
    )
  ) : (
    <small>
      <Lock />
      {'level' in l ? `Level ${l.level}` : 'deed' in l && l.deed.of !== 'champion' ? `${points(l.n)} of ${points(l.deed.need)}` : 'Tour'}
    </small>
  );
/** Its picture. One after the other, so that the player above does not stand still. */
function usePicture({ game, part, id, base, late, drawn }: P & { part: Part; id: string; base: string; late: number; drawn: boolean }) {
  const [url, set] = useState('');
  useEffect(() => {
    if (drawn) return;
    let live = true;
    const t = setTimeout(
      () =>
        void game.chatter.studio().then(() => {
          if (live) set(game.fitting.thing(part, id));
        }),
      20 + late * 45,
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [game, part, id, base, late, drawn]);
  return url;
}
/** Only the picture, for the ceremony. */
export function Shown({ game, part, id, late }: P & { part: Part; id: string; late: number }) {
  const url = usePicture({ game, part, id, late, base: '', drawn: false });
  return <span className="pic">{url && <img src={url} alt="" draggable={false} />}</span>;
}
export function Thing({
  game,
  part,
  id,
  base,
  on,
  tried,
  late,
  fresh,
  onClick,
}: P & { part: Part; id: string; base: string; on: boolean; tried: boolean; late: number; fresh: boolean; onClick: () => void }) {
  const plate = part === 'plate',
    drawn = plate || part === 'body',
    url = usePicture({ game, part, id, base, late, drawn }),
    l = lock(part, id, game.fitting.mine);
  return (
    <button type="button" className={`thing ${part} ${l ? 'shut' : ''} ${tried ? 'tried' : ''}`} aria-pressed={on} onClick={onClick}>
      {plate ? (
        <Plate id={id} />
      ) : (
        <>
          <span className="pic">
            {part === 'body' ? (
              <Head girl={id === 'girl'} />
            ) : url ? (
              <img src={url} alt="" draggable={false} />
            ) : (
              part === 'pet' && id === 'none' && <Paw />
            )}
          </span>
          <b>{nameOf(part, id, game.saved.stars).replace(/ (racket|Ponger|wreath)$/, '')}</b>
        </>
      )}
      {l ? (
        <Tag l={l} me={game.saved.me} />
      ) : on ? (
        <small className="on">
          <Check />
        </small>
      ) : fresh ? (
        <small className="new">New</small>
      ) : null}
    </button>
  );
}
