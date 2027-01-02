// Small drawings of the interface, all as SVG.
import type { Gesture } from './store.ts';

export const Pause = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <rect x="5" y="4" width="5" height="16" rx="1.8" />
    <rect x="14" y="4" width="5" height="16" rx="1.8" />
  </svg>
);
const TEETH =
  Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4,
      p = (r: number, d: number) => `${(12 + Math.cos(a + d) * r).toFixed(2)} ${(12 + Math.sin(a + d) * r).toFixed(2)}`;
    return `${i ? 'L' : 'M'}${p(7.4, -0.3)}L${p(10.8, -0.19)}L${p(10.8, 0.19)}L${p(7.4, 0.3)}`;
  }).join('') + 'Z';
export const Gear = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d={TEETH} strokeLinejoin="round" stroke="currentColor" strokeWidth="1.4" />
    <circle cx="12" cy="12" r="3.3" className="hole" />
  </svg>
);
export const Back = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M14.5 5 7.5 12l7 7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const Level = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);
export const Lock = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M7 10V8a5 5 0 0 1 10 0v2" fill="none" stroke="currentColor" strokeWidth="2.8" />
    <rect x="4.5" y="10" width="15" height="10.5" rx="2.8" />
  </svg>
);
export const Star = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" className={on ? 'star on' : 'star'} aria-hidden>
    <path d="m12 2.2 2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.2l-6 3.3 1.3-6.7-5-4.6 6.8-.8Z" strokeLinejoin="round" />
  </svg>
);
export const Stars = ({ n }: { n: number }) => (
  <span className="stars" role="img" aria-label={`${n} of 3 stars`}>
    {[1, 2, 3].map(i => (
      <Star key={i} on={i <= n} />
    ))}
  </span>
);
export const Ball = () => (
  <svg viewBox="0 0 24 24" className="ballicon" aria-hidden>
    <circle cx="12" cy="12" r="10" fill="#ff8a1f" />
    <path d="M5 6.5c4.5 1.5 9.5 6.5 11 12.5" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="1.6" />
    <circle cx="8.5" cy="8" r="2.6" fill="#fff" fillOpacity=".6" />
  </svg>
);
/** Style points. Stars belong to the tour. */
export const Spark = () => (
  <svg viewBox="0 0 24 24" className="spark" aria-hidden>
    <path
      d="M12 1.5c1 6 3.6 8.8 10.5 10.5-6.9 1.7-9.5 4.500-10.5 10.500-1-6-3.600-8.800-10.500-10.500C8.400 10.300 11 7.500 12 1.500Z"
      fill="currentColor"
    />
  </svg>
);
export const Check = () => (
  <svg viewBox="0 0 24 24" className="check" aria-hidden>
    <path d="m4.500 12.500 5 5L19.500 7" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const Coin = () => (
  <svg viewBox="0 0 24 24" className="coin" aria-hidden>
    <circle cx="12" cy="12.800" r="10.400" fill="#c97a08" />
    <circle cx="12" cy="11.400" r="10.400" fill="#ffd23e" />
    <circle cx="12" cy="11.400" r="7.300" fill="none" stroke="#e59a12" strokeWidth="1.700" />
    <path
      d="M9.600 15.800V7.400h3.200a2.700 2.700 0 0 1 0 5.400H9.600"
      fill="none"
      stroke="#a35f04"
      strokeWidth="2.300"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
export const Swap = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path
      d="M4.500 10.500A7.800 7.800 0 0 1 18.500 7.700M19.500 13.500A7.800 7.800 0 0 1 5.500 16.300M19 3v5h-5M5 21v-5h5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.600"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
export const Shirt = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path
      d="M8.500 3 2 6.500l2 5 2.500-.8V21h11V10.700l2.500.8 2-5L15.500 3a3.700 3.700 0 0 1-7 0Z"
      strokeLinejoin="round"
      stroke="currentColor"
      strokeWidth="1"
      fill="currentColor"
    />
  </svg>
);
export const Crown = () => (
  <svg viewBox="0 0 24 24" className="crown" aria-hidden>
    <path
      d="M3 8.2 7.6 12 12 4.6 16.4 12 21 8.2 19.2 18H4.8Z"
      strokeLinejoin="round"
      strokeWidth="1.6"
      stroke="currentColor"
      fill="currentColor"
    />
    <rect x="4.6" y="19.2" width="14.8" height="2.4" rx="1.2" fill="currentColor" />
  </svg>
);
/** Whoever has the keys to the lobby is in control of it. */
export const Key = () => (
  <svg viewBox="0 0 24 24" className="key" aria-hidden>
    <circle cx="8" cy="8" r="4.6" fill="none" stroke="currentColor" strokeWidth="3.2" />
    <path d="M11.4 11.4 20 20M16.4 16.4l2.6-2.6" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" fill="none" />
  </svg>
);
/** Everything there is to say: a speech bubble with a smile. */
export const Smile = () => (
  <svg viewBox="0 0 24 24" className="smile" aria-hidden>
    <path
      d="M12 2.6c5.7 0 10 3.8 10 8.7s-4.3 8.7-10 8.7q-1.5 0-2.9-.4L4.3 22.1l.8-4.6C3.2 15.9 2 13.7 2 11.3c0-4.9 4.3-8.7 10-8.7Z"
      fill="currentColor"
    />
    <circle cx="8.4" cy="9.5" r="1.5" className="hole" />
    <circle cx="15.6" cy="9.5" r="1.5" className="hole" />
    <path d="M7.6 12.8c.9 2.3 2.5 3.4 4.4 3.4s3.5-1.1 4.4-3.4Z" className="hole" />
  </svg>
);
export const Pencil = () => (
  <svg viewBox="0 0 24 24" className="pencil" aria-hidden>
    <path
      d="M4 20l1.2-4.6L16 4.6a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8Z"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
  </svg>
);
export const Racket = ({ front, wood }: { front: string; wood: string }) => (
  <svg viewBox="0 0 40 52" aria-hidden>
    <rect x="16.5" y="33" width="7" height="17" rx="2.5" fill={wood} />
    <circle cx="20" cy="19" r="18" fill={wood} />
    <circle cx="20" cy="18.5" r="16.2" fill={front} />
    <path d="M7 27.5c7 5 19 5 26 0l-3.5 6.5h-19Z" fill={wood} />
    <path d="M9 14a12 12 0 0 1 9-8" stroke="#fff" strokeOpacity=".5" strokeWidth="2.4" strokeLinecap="round" fill="none" />
  </svg>
);

export function Logo() {
  return (
    <h1 className="logo" aria-label="Paddle Champs">
      <span aria-hidden>
        PADDLE
        <i className="paddle">
          <svg viewBox="0 0 44 62">
            <g transform="rotate(-24 22 24)">
              <rect x="17.5" y="38" width="9" height="22" rx="3" fill="#e0a35c" />
              <circle cx="22" cy="22" r="21" fill="#e0a35c" />
              <circle cx="22" cy="21.5" r="19" fill="#e2263c" />
              <path d="M7 32.5c8 6 22 6 30 0l-5 8.5H12Z" fill="#e0a35c" />
              <path d="M9.5 17A14 14 0 0 1 20 7.5" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" fill="none" />
            </g>
          </svg>
        </i>
      </span>
      <span aria-hidden>
        CHAMPS
        <b className="hop" />
      </span>
    </h1>
  );
}

/** What to do with the phone and the thumb, shown instead of described. */
export const Thumb = () => (
  <svg viewBox="0 0 24 24" className="thumbicon" aria-hidden>
    <path d="M12 3v9m-4-5 4-4 4 4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="12" cy="18" r="4" fill="currentColor" />
  </svg>
);
export function Move({ g, keys }: { g: Gesture; keys?: boolean }) {
  if (keys && (g === 'turn' || g === 'tip'))
    return (
      <div className="move keys" aria-hidden>
        {(g === 'turn' ? ['A', 'D'] : ['W', 'S']).map(k => (
          <kbd key={k}>{k}</kbd>
        ))}
      </div>
    );
  return (
    <div className={`move ${g}`} aria-hidden>
      <div className="phone">
        <i className="net" />
        {g !== 'turn' && g !== 'tip' && (
          <>
            <svg viewBox="0 0 60 60" className="way">
              {WAYS[g]?.map((d, i) => (
                <path key={i} d={d} />
              ))}
            </svg>
            <b className="dot" />
          </>
        )}
      </div>
    </div>
  );
}
const WAYS: Partial<Record<Gesture, string[]>> = {
  up: ['M30 48V12m-8 8 8-8 8 8'],
  aim: ['M24 46 10 16m-1 10 1-10 9 5', 'M36 46 50 16m-9 5 9-5 1 10'],
  down: ['M30 12v36m-8-8 8 8 8-8'],
  short: ['M30 22v15m-7-7 7 7 7-7'],
  hold: ['M30 40V10m-8 8 8-8 8 8'],
  serve: ['M30 48V12m-8 8 8-8 8 8'],
  curve: ['M24 50C46 40 46 22 26 12m11-1-11 1 4 10'],
  tap: [],
  trick: ['M30 48V12m-8 8 8-8 8 8'],
  dance: ['M12 30h36m-8-8 8 8-8 8M20 22l-8 8 8 8'],
  circle: ['M30 45A15 15 0 1 1 40 41.2M47 41.6 40 41.2 40.4 34.2'],
  jump: ['M30 40V10m-8 8 8-8 8 8'],
  snake: ['M20.3 46.3A11 11 0 1 0 30 30A11 11 0 1 1 39.7 13.7M42.2 5.1 39.7 13.7 31.1 11.2'],
  choose: [],
};
/** Boy or girl: only the heads, in the colours of nobody. */
export const Head = ({ girl }: { girl?: boolean }) => (
  <svg viewBox="0 0 48 48" aria-hidden>
    {girl && <path d="M10 22c0-11 6-17 14-17s14 6 14 17v13c0 4-5 5-7 2H17c-2 3-7 2-7-2Z" fill="#8a5a3c" />}
    <path d="M8 48c1-8 7-11 16-11s15 3 16 11Z" fill="#8fb4ff" />
    <rect x="20" y="33" width="8" height="8" rx="3" fill="#e3b08b" />
    <circle cx="24" cy="24" r="12.500" fill="#f3c6a5" />
    {girl ? (
      <path
        d="M11.300 23C11.300 13 16 8.500 24 8.500S36.700 13 36.700 23c-5-1-9.700-3.500-12.700-7.500-3 4-7.700 6.500-12.700 7.500Z"
        fill="#8a5a3c"
      />
    ) : (
      <path
        d="M11 22c-1-9 5-15 13.500-15C32 7 38 12 37 22c-2-1-3-3-3.500-5.500-6 1.500-13 1-17.500-1C15 18 13.500 20.500 11 22Z"
        fill="#6a4630"
      />
    )}
    <circle cx="19.500" cy="25.500" r="1.700" fill="#2a2433" />
    <circle cx="28.500" cy="25.500" r="1.700" fill="#2a2433" />
    <path d="M20.500 30.300c2 1.800 5 1.800 7 0" fill="none" stroke="#2a2433" strokeWidth="1.700" strokeLinecap="round" />
  </svg>
);
/** A paw print. */
export const AddFriend = () => (
  <svg className="addfriend" viewBox="0 0 24 24" aria-hidden>
    <circle cx="9.500" cy="8" r="4.300" fill="currentColor" />
    <path fill="currentColor" d="M1.500 20.500c0-4.600 3.400-7 8-7 1.700 0 3.200.3 4.500 1a5 5 0 0 0-1.300 6z" />
    <path d="M18 13v8M14 17h8" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" />
  </svg>
);
export const Trophy = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path fill="currentColor" d="M6.500 3h11v6.500a5.500 5.500 0 0 1-11 0zM10.800 14h2.400v3.500h-2.400zM7.500 17.500h9V21h-9z" />
    <path
      d="M6.500 5H3c0 3.500 1.300 5.300 4 5.800M17.500 5H21c0 3.500-1.300 5.300-4 5.800"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.800"
    />
  </svg>
);
export const Paw = () => (
  <svg className="paw" viewBox="0 0 24 24" aria-hidden>
    <path
      fill="currentColor"
      d="M12 11.5c3 0 6.5 3.6 6.5 6.9 0 1.9-1.4 2.8-3 2.8-1.3 0-2.2-.7-3.5-.7s-2.200.7-3.5.7c-1.600 0-3-.9-3-2.800 0-3.300 3.500-6.900 6.500-6.900Z"
    />
    <g fill="currentColor">
      <ellipse cx="4.300" cy="11.300" rx="2.100" ry="2.800" transform="rotate(-24 4.300 11.300)" />
      <ellipse cx="9" cy="6" rx="2.200" ry="3.100" transform="rotate(-8 9 6)" />
      <ellipse cx="15" cy="6" rx="2.200" ry="3.100" transform="rotate(8 15 6)" />
      <ellipse cx="19.700" cy="11.300" rx="2.100" ry="2.800" transform="rotate(24 19.700 11.300)" />
    </g>
  </svg>
);
