// How a body shows what it feels: cheers, sulks, dances. Every move is a short list of key poses with the beat they belong to; between two of them the
// body eases from one to the next. No numbers from anywhere else are needed here, and nothing is created while a move is running.
//
// All poses are written for a right-hander who looks along -z: x to their right, y up. Sizes to keep in mind: shoulders at (0.17, 0.79, 0), an arm is
// about 0.6 long, the head is a ball of 0.27 around (0, 1.12, 0), the belly ends at z = -0.18. ponger.ts makes sure that no arm gets longer than that
// and none goes through the head, but a pose that needs neither looks best.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/math.ts';
import type { Mood } from './face.ts';
import type { V3 } from './shape.ts';

const V = THREE.Vector3;
/** From the hand to the middle of the blade. */
export const GRIP = 0.17;

export type Act =
  | 'none'
  | 'cheer'
  | 'pump'
  | 'sulk'
  | 'shrug'
  | 'wave'
  | 'dizzy'
  | 'trick'
  | 'disco'
  | 'twist'
  | 'bow'
  | 'hop'
  | 'guitar'
  | 'robot'
  | 'spin'
  | 'bonk'
  | 'laugh'
  | 'lasso'
  | 'chicken'
  | 'flex'
  | 'trophy';

/** b: middle of the blade. n: the way the hitting side faces. u: from the hand to the blade. off: the other hand. */
export interface Pose {
  b: THREE.Vector3;
  n: THREE.Vector3;
  u: THREE.Vector3;
  off: THREE.Vector3;
  /** Turned to the left; bent forward; leaning to the left; how far the knees give way. */
  yaw: number;
  lean: number;
  roll: number;
  low: number;
  /** The racket is not in the hand: then the hand is here. 0 or 1, and in between on the way. */
  loose: number;
  h: THREE.Vector3;
  /** What the head does besides that: to the left, up, tilted to the left. */
  hy: number;
  hp: number;
  hr: number;
  /** The feet, away from where they would stand, and how far each toe points outwards. */
  l: THREE.Vector3;
  r: THREE.Vector3;
  tl: number;
  tr: number;
  /** Hips to the right and backwards; off the floor; shoulders pulled up; elbows lifted. */
  sway: number;
  back: number;
  jump: number;
  lift: number;
  wing: number;
}
export interface More {
  yaw?: number;
  lean?: number;
  low?: number;
  roll?: number;
  head?: V3;
  l?: V3;
  r?: V3;
  toe?: [number, number];
  sway?: number;
  back?: number;
  jump?: number;
  lift?: number;
  wing?: number;
  n?: V3;
  /** The racket on its own: middle of the blade, and the way from the handle to it. */
  racket?: [V3, V3];
}

export const pose = (b: V3, n: V3, u: V3, off: V3, yaw: number, lean: number, low = 0.03, roll = 0): Pose => ({
  b: new V(...b),
  n: new V(...n).normalize(),
  u: new V(...u).normalize(),
  off: new V(...off),
  yaw,
  lean,
  roll,
  low,
  loose: 0,
  h: new V(),
  hy: 0,
  hp: 0,
  hr: 0,
  l: new V(),
  r: new V(),
  tl: 0,
  tr: 0,
  sway: 0,
  back: 0,
  jump: 0,
  lift: 0,
  wing: 0,
});
/** The same, said by where the hands are. */
const at = (hand: V3, u: V3, off: V3, o: More = {}): Pose => {
  const p = pose([0, 0, 0], o.n ?? [0, 0.1, -1], u, off, o.yaw ?? 0, o.lean ?? 0, o.low ?? 0.03, o.roll ?? 0);
  p.h.set(...hand);
  p.b.copy(p.h).addScaledVector(p.u, GRIP);
  if (o.racket) {
    p.loose = 1;
    p.b.set(...o.racket[0]);
    p.u.set(...o.racket[1]).normalize();
  }
  [p.hy, p.hp, p.hr] = o.head ?? [0, 0, 0];
  if (o.l) p.l.set(...o.l);
  if (o.r) p.r.set(...o.r);
  [p.tl, p.tr] = o.toe ?? [0, 0];
  p.sway = o.sway ?? 0;
  p.back = o.back ?? 0;
  p.jump = o.jump ?? 0;
  p.lift = o.lift ?? 0;
  p.wing = o.wing ?? 0;
  return p;
};
export const copy = (a: Pose, to: Pose) => {
  to.b.copy(a.b);
  to.n.copy(a.n);
  to.u.copy(a.u);
  to.off.copy(a.off);
  to.h.copy(a.h);
  to.l.copy(a.l);
  to.r.copy(a.r);
  to.yaw = a.yaw;
  to.lean = a.lean;
  to.roll = a.roll;
  to.low = a.low;
  to.loose = a.loose;
  to.hy = a.hy;
  to.hp = a.hp;
  to.hr = a.hr;
  to.tl = a.tl;
  to.tr = a.tr;
  to.sway = a.sway;
  to.back = a.back;
  to.jump = a.jump;
  to.lift = a.lift;
  to.wing = a.wing;
  return to;
};
export const mix = (a: Pose, b: Pose, k: number, to: Pose) => {
  // While the racket is in the hand on one side only, the hand of the other side is where the grip is.
  const la = a.loose,
    lb = b.loose;
  if (la || lb) {
    HA.copy(a.b).addScaledVector(a.u, -GRIP).lerp(a.h, la);
    HB.copy(b.b).addScaledVector(b.u, -GRIP).lerp(b.h, lb);
    to.h.lerpVectors(HA, HB, k);
    to.loose = k >= 1 ? lb : k <= 0 ? la : 1;
  } else to.loose = 0;
  to.b.lerpVectors(a.b, b.b, k);
  to.n.lerpVectors(a.n, b.n, k).normalize();
  to.u.lerpVectors(a.u, b.u, k).normalize();
  to.off.lerpVectors(a.off, b.off, k);
  to.l.lerpVectors(a.l, b.l, k);
  to.r.lerpVectors(a.r, b.r, k);
  to.yaw = lerp(a.yaw, b.yaw, k);
  to.lean = lerp(a.lean, b.lean, k);
  to.roll = lerp(a.roll, b.roll, k);
  to.low = lerp(a.low, b.low, k);
  to.hy = lerp(a.hy, b.hy, k);
  to.hp = lerp(a.hp, b.hp, k);
  to.hr = lerp(a.hr, b.hr, k);
  to.tl = lerp(a.tl, b.tl, k);
  to.tr = lerp(a.tr, b.tr, k);
  to.sway = lerp(a.sway, b.sway, k);
  to.back = lerp(a.back, b.back, k);
  to.jump = lerp(a.jump, b.jump, k);
  to.lift = lerp(a.lift, b.lift, k);
  to.wing = lerp(a.wing, b.wing, k);
  return to;
};
const HA = new V(),
  HB = new V();
/** Poses are written for right-handers. */
export function mirror(p: Pose, h: 1 | -1, to: Pose) {
  copy(p, to);
  if (h === 1) return to;
  to.b.x *= -1;
  to.n.x *= -1;
  to.u.x *= -1;
  to.off.x *= -1;
  to.h.x *= -1;
  to.yaw *= -1;
  to.roll *= -1;
  to.hy *= -1;
  to.hr *= -1;
  to.sway *= -1;
  to.l.copy(p.r);
  to.r.copy(p.l);
  to.l.x *= -1;
  to.r.x *= -1;
  to.tl = p.tr;
  to.tr = p.tl;
  return to;
}

type Ease = 'smooth' | 'out' | 'in' | 'snap' | 'back' | 'line';
/** out: comes to rest (a jump on its way up). in: falls. snap: there at once, with a little shake. back: a little too far first. */
const EASE: Record<Ease, (k: number) => number> = {
  smooth,
  line: k => k,
  out: k => 1 - (1 - k) ** 2,
  in: k => k * k,
  snap: k => (k < 0.3 ? smooth(k / 0.3) : 1) + Math.sin(clamp((k - 0.3) / 0.5) * Math.PI * 3) * 0.05 * (1 - k),
  back: k => {
    const x = k - 1;
    return 1 + 2.4 * x ** 3 + 1.4 * x * x;
  },
};
interface Key {
  t: number;
  p: Pose;
  ease: Ease;
  mood: Mood | null;
}
const k = (t: number, p: Pose, ease: Ease = 'smooth', mood: Mood | null = null): Key => ({ t, p, ease, mood });
export interface Move {
  /** Seconds of one beat. */
  beat: number;
  keys: Key[];
  /** From here on it begins again, at this beat. Left out: it holds the last pose. */
  again?: number;
  /** Whole turns of the body by this beat, to the left. */
  turn?: (beat: number) => number;
}
const round =
  (from: number, to: number, times: number, ease: (k: number) => number = smooth) =>
  (beat: number) =>
    beat <= from || beat >= to ? 0 : ease((beat - from) / (to - from)) * times;

export const READY = pose([0.36, 0.95, -0.3], [-0.2, 0.05, -1], [0.42, 0.9, -0.12], [-0.27, 0.8, -0.27], 0, 0.17, 0.05);

// ---- glad ------------------------------------------------------------------------------------------------------------
/** Jumping with both arms in the air, a quarter turn to one side and then to the other. */
const JUMP = (s: 1 | -1) => {
  const l: V3 = s > 0 ? [-0.02, 0.02, 0.02] : [-0.05, 0.12, 0.1],
    r: V3 = s > 0 ? [0.05, 0.12, 0.1] : [0.02, 0.02, 0.02];
  return {
    down: at([0.36, 0.56, -0.06], [0.5, 0.1, -0.85], [-0.36, 0.56, -0.06], {
      low: 0.14,
      lean: 0.3,
      yaw: 0.12 * s,
      head: [0, 0.1, 0],
      toe: [0.15, 0.15],
    }),
    up: at([0.42, 1.27, -0.08], [0.32, 0.95, 0], [-0.42, 1.27, -0.08], {
      low: -0.03,
      lean: -0.13,
      yaw: 0.28 * s,
      roll: 0.05 * s,
      jump: 0.25,
      l,
      r,
      head: [0, 0.22, -0.06 * s],
    }),
    top: at([0.46, 1.23, -0.05], [0.5, 0.86, 0.05], [-0.46, 1.23, -0.05], {
      low: -0.02,
      lean: -0.1,
      yaw: 0.3 * s,
      roll: 0.06 * s,
      jump: 0.21,
      l,
      r,
      head: [0, 0.25, 0.06 * s],
    }),
    land: at([0.45, 1.14, -0.14], [0.55, 0.8, -0.1], [-0.45, 1.14, -0.14], { low: 0.08, lean: 0.08, yaw: 0.2 * s, head: [0, 0.12, 0] }),
  };
};
const J1 = JUMP(1),
  J2 = JUMP(-1);
const cheer: Move = {
  beat: 0.62,
  again: 0,
  keys: [
    k(0, J1.down),
    k(0.32, J1.up, 'out', 'laugh'),
    k(0.5, J1.top, 'smooth'),
    k(0.8, J1.land, 'in', 'happy'),
    k(1, J2.down),
    k(1.32, J2.up, 'out', 'laugh'),
    k(1.5, J2.top, 'smooth'),
    k(1.8, J2.land, 'in', 'happy'),
    k(2, J1.down),
  ],
};

/** The fist goes up, and is pulled down twice: yes, yes! */
const FIST = {
  up: at([0.31, 0.74, -0.2], [0.4, 0.88, -0.2], [-0.37, 1.13, -0.24], {
    low: 0,
    lean: -0.06,
    yaw: -0.14,
    jump: 0.03,
    r: [0, 0.03, 0],
    head: [0.05, 0.12, 0.04],
  }),
  pull: at([0.34, 0.7, -0.14], [0.45, 0.85, -0.25], [-0.3, 0.72, -0.2], {
    low: 0.11,
    lean: 0.2,
    yaw: 0.2,
    roll: 0.05,
    l: [0, 0.13, -0.09],
    head: [0, 0.1, 0.05],
  }),
  half: at([0.32, 0.73, -0.18], [0.4, 0.88, -0.2], [-0.34, 0.93, -0.24], {
    low: 0.03,
    lean: 0.03,
    yaw: 0,
    l: [0, 0.03, -0.02],
    head: [0, 0.12, 0],
  }),
};
const pump: Move = {
  beat: 0.5,
  again: 2.4,
  keys: [
    k(0, READY),
    k(0.4, FIST.up, 'out', 'effort'),
    k(0.75, FIST.pull, 'back', 'effort'),
    k(1.15, FIST.half, 'smooth', 'effort'),
    k(1.5, FIST.pull, 'back', 'happy'),
    k(2.4, at([0.32, 0.73, -0.2], [0.4, 0.88, -0.2], [-0.3, 0.78, -0.24], { lean: 0.1, low: 0.05, head: [0, 0.1, 0] }), 'smooth', 'happy'),
    k(
      3,
      at([0.32, 0.76, -0.2], [0.4, 0.88, -0.2], [-0.31, 0.82, -0.24], { lean: 0.05, low: 0.02, head: [0, 0.14, 0.05] }),
      'smooth',
      'happy',
    ),
    k(3.6, FIST.pull, 'back', 'happy'),
    k(4.6, at([0.32, 0.73, -0.2], [0.4, 0.88, -0.2], [-0.3, 0.78, -0.24], { lean: 0.1, low: 0.05, head: [0, 0.1, 0] }), 'smooth', 'happy'),
  ],
};
const HOP = (s: 1 | -1, jump: number, low: number) =>
  at([0.36, 0.84 + jump * 1.2, -0.2], [0.45, 0.88, -0.1], [-0.38, 0.88 + jump * 1.4, -0.18], {
    jump,
    low,
    lean: 0.08 - jump,
    roll: 0.06 * s,
    sway: 0.02 * s,
    l: [0, jump * 0.3, 0.03],
    r: [0, jump * 0.3, 0.03],
    head: [0, 0.12, 0.1 * s],
  });
const hop: Move = {
  beat: 0.38,
  again: 0,
  keys: [
    k(0, HOP(1, 0, 0.1)),
    k(0.45, HOP(1, 0.11, 0), 'out', 'happy'),
    k(1, HOP(-1, 0, 0.1), 'in', 'happy'),
    k(1.45, HOP(-1, 0.11, 0), 'out', 'happy'),
    k(2, HOP(1, 0, 0.1), 'in', 'happy'),
  ],
};
/** Holds the belly and shakes, points over the net, and holds it again. */
const LAUGH = (d: number, up: number) =>
    at([0.2, 0.56, -0.24], [0.62, -0.5, -0.5], [-0.12, 0.6, -0.25], {
      lean: d,
      low: 0.05 - up * 0.02,
      jump: up * 0.012,
      lift: up * 0.03,
      head: [0, 0.3 - d * 0.4, 0.08],
    }),
  POINT = (up: number) =>
    at([0.24, 0.56, -0.2], [0.62, -0.5, -0.5], [-0.2, 0.86 + up * 0.03, -0.55], {
      lean: 0.1,
      low: 0.05,
      yaw: -0.18,
      lift: up * 0.03,
      head: [0.1, 0.16, -0.1],
    });
const laugh: Move = {
  beat: 0.13,
  again: 1,
  keys: [
    k(0, READY),
    k(1, LAUGH(-0.12, 1), 'smooth', 'laugh'),
    ...[2, 3, 4, 5, 6].map(i => k(i, LAUGH(i % 2 ? -0.18 : 0.02, i % 2), 'smooth', 'laugh')),
    ...[8, 9, 10, 11, 12].map(i => k(i, POINT(i % 2), 'smooth', 'laugh')),
    k(14, LAUGH(0.22, 0), 'smooth', 'laugh'),
    k(15, LAUGH(0.12, 1), 'smooth', 'laugh'),
    k(16, LAUGH(-0.12, 1), 'smooth', 'laugh'),
  ],
};

// ---- not so glad -----------------------------------------------------------------------------------------------------
const SLUMP = (s: 1 | -1, kick: number) =>
  at([0.24, 0.35, -0.12], [0.1, -0.97, -0.2], [-0.25, 0.35, -0.12], {
    lean: 0.32,
    low: 0.06,
    roll: 0.05 * s,
    sway: 0.02 * s,
    lift: -0.03,
    r: [0, kick * 0.05, -kick * 0.16],
    head: [0.16 * s, -0.62, 0.06 * s],
  });
const sulk: Move = {
  beat: 0.8,
  again: 1,
  keys: [
    k(0, READY),
    k(
      0.55,
      at([0.26, 0.4, -0.06], [0.2, -0.95, -0.2], [-0.27, 0.4, -0.06], { lean: 0.05, low: 0, lift: 0.04, head: [0, 0.18, 0] }),
      'smooth',
      'blink',
    ),
    k(1, SLUMP(1, 0), 'in', 'sad'),
    k(2, SLUMP(-1, 0), 'smooth', 'sad'),
    k(2.4, SLUMP(-1, -0.4), 'smooth', 'sad'),
    k(2.7, SLUMP(-1, 1), 'out', 'sad'),
    k(3.2, SLUMP(-1, 0), 'smooth', 'blink'),
    k(4, SLUMP(1, 0), 'smooth', 'sad'),
  ],
};
const PALMS = (up: number, r: number) =>
  at([0.47, 0.86 + up * 0.09, -0.22], [0.72, 0.6, -0.34], [-0.47, 0.86 + up * 0.09, -0.22], {
    n: [0.1, 0.8, -0.6],
    lift: 0.055 * up,
    low: 0.05 - up * 0.04,
    lean: 0.03,
    roll: r * 0.3,
    wing: -0.2,
    head: [0, 0.06, r],
  });
const shrug: Move = {
  beat: 0.42,
  again: 1,
  keys: [
    k(0, READY),
    k(0.55, PALMS(1, 0.2), 'back'),
    k(1, PALMS(0.85, 0.2)),
    k(1.6, PALMS(1, 0.16)),
    k(2.4, PALMS(0.2, 0)),
    k(3.2, PALMS(1, -0.18), 'back'),
    k(4, PALMS(0.85, 0.2)),
  ],
};
const HI = (x: number, y: number, r: number) =>
  at([0.3, 0.6, -0.14], [0.45, 0.4, -0.8], [x, y, -0.14], {
    roll: -0.06 + r * 0.4,
    lean: 0.02,
    low: 0.02,
    sway: 0.025,
    head: [0.05, 0.12, r],
  });
const wave: Move = {
  beat: 0.24,
  again: 1,
  keys: [
    k(0, READY),
    k(1, HI(-0.36, 1.2, 0.08), 'out', 'happy'),
    k(2, HI(-0.58, 1.12, 0.13), 'smooth', 'happy'),
    k(3, HI(-0.38, 1.2, 0.08), 'smooth', 'happy'),
    k(4, HI(-0.58, 1.12, 0.13), 'smooth', 'happy'),
    k(5, HI(-0.36, 1.2, 0.08), 'smooth', 'happy'),
  ],
};
/** Round and round, the arms out to keep the balance. */
const REEL = (a: number) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return at([0.48, 0.66 + 0.09 * s, -0.12 - 0.06 * c], [0.75, 0.3, -0.55], [-0.48, 0.68 - 0.09 * s, -0.12 + 0.06 * c], {
    sway: 0.07 * c,
    back: 0.05 * s,
    roll: -0.13 * c,
    lean: 0.08 - 0.12 * s,
    low: 0.08 + 0.03 * s,
    yaw: 0.16 * s,
    l: [-0.03, Math.max(0, c) * 0.05, 0],
    r: [0.03, Math.max(0, -c) * 0.05, 0],
    toe: [0.2, 0.2],
    head: [0.1 * s, 0.05 + 0.16 * c, 0.24 * s],
  });
};
const dizzy: Move = {
  beat: 0.17,
  again: 1,
  keys: [k(0, READY), ...[1, 2, 3, 4, 5, 6, 7].map(i => k(i, REEL(((i - 1) * Math.PI) / 3), i === 1 ? 'smooth' : 'line', 'dizzy'))],
};
/** The ball has bounced off the head: thrown back, two wobbly steps, down on the seat of the pants, and up again. */
const sit = (r: number, y: number) =>
  at([0.42, 0.24, 0.12], [0.8, -0.1, -0.6], [-0.42, 0.24, 0.12], {
    low: 0.275,
    lean: -0.16,
    back: 0.1,
    l: [-0.05, 0.03, -0.3],
    r: [0.05, 0.03, -0.3],
    toe: [0.3, 0.3],
    roll: r * 0.4,
    head: [y, 0.05, r],
  });
const bonk: Move = {
  beat: 1,
  keys: [
    k(0, at([0.36, 0.78, -0.2], [0.4, 0.88, -0.2], [-0.36, 0.78, -0.2], { lean: 0.02, low: 0.04 })),
    k(
      0.07,
      at([0.5, 0.96, -0.24], [0.6, 0.8, 0], [-0.5, 0.98, -0.24], { lean: -0.3, back: 0.05, low: 0.07, jump: 0.02, head: [0, 0.75, 0.06] }),
      'out',
      'shock',
    ),
    k(
      0.2,
      at([0.54, 1.08, -0.1], [0.75, 0.65, 0.1], [-0.52, 1.12, -0.1], {
        lean: -0.36,
        back: 0.13,
        low: 0.02,
        l: [0, 0.1, 0.02],
        head: [0.1, 0.5, 0.14],
      }),
      'smooth',
      'shock',
    ),
    k(
      0.38,
      at([0.54, 0.8, -0.06], [0.8, 0.4, -0.3], [-0.5, 0.9, -0.14], {
        lean: 0.1,
        back: 0.16,
        sway: 0.07,
        roll: -0.16,
        low: 0.09,
        r: [0.04, 0.05, 0.08],
        head: [-0.15, 0.1, -0.22],
      }),
      'smooth',
      'dizzy',
    ),
    k(
      0.56,
      at([0.5, 0.84, -0.14], [0.8, 0.4, -0.3], [-0.54, 0.74, -0.06], {
        lean: -0.06,
        back: 0.16,
        sway: -0.06,
        roll: 0.16,
        low: 0.12,
        l: [-0.04, 0.05, 0.04],
        head: [0.15, 0.1, 0.22],
      }),
      'smooth',
      'dizzy',
    ),
    k(0.74, sit(0.05, 0), 'in', 'dizzy'),
    k(0.82, { ...sit(0.1, 0.05), low: 0.24 }, 'out', 'dizzy'),
    k(0.9, sit(0.14, 0.1), 'in', 'dizzy'),
    k(1.1, sit(-0.16, -0.14), 'smooth', 'dizzy'),
    k(1.3, sit(0.12, 0.1), 'smooth', 'dizzy'),
    k(
      1.45,
      at([0.4, 0.42, -0.1], [0.6, 0.3, -0.7], [-0.38, 0.4, -0.12], {
        low: 0.17,
        lean: 0.4,
        back: 0.05,
        l: [0, 0, -0.08],
        r: [0, 0, -0.04],
        head: [0, -0.1, 0],
      }),
      'smooth',
      'blink',
    ),
    k(1.7, READY, 'smooth', 'sad'),
  ],
};

// ---- asked for: tricks and dances ------------------------------------------------------------------------------------
/** Seconds: when the racket leaves the hand, and when it is back. Turns on the way. How high, in body sizes. */
export const FLY = { from: 0.24, to: 1.06, turns: 3, high: 0.95 } as const;
const PALM_UP = (y: number, o: More = {}) => at([0.34, y, -0.29], [0.06, 1, -0.06], [-0.4, 0.86, -0.18], o);
const trick: Move = {
  beat: 1,
  again: 0,
  keys: [
    k(0, READY),
    k(
      0.16,
      at([0.34, 0.54, -0.27], [0.1, 0.98, -0.16], [-0.34, 0.66, -0.16], { low: 0.13, lean: 0.2, head: [0, 0.05, 0] }),
      'smooth',
      'focus',
    ),
    k(0.28, PALM_UP(1.02, { low: -0.02, lean: -0.08, jump: 0.05, r: [0, 0.02, 0], head: [-0.15, 0.4, 0] }), 'out', 'happy'),
    k(0.42, PALM_UP(0.84, { low: 0.03, head: [-0.18, 0.75, 0.05] }), 'smooth', 'happy'),
    k(0.95, PALM_UP(0.88, { low: 0.02, sway: 0.03, head: [-0.18, 0.5, 0.05] }), 'smooth', 'happy'),
    k(1.06, PALM_UP(0.82, { low: 0.05, head: [-0.15, 0.1, 0] }), 'smooth', 'happy'),
    k(1.16, PALM_UP(0.62, { low: 0.12, lean: 0.16, head: [-0.1, 0.05, 0] }), 'out', 'happy'),
    k(
      1.36,
      at([0.4, 0.86, -0.22], [0.5, 0.85, -0.1], [-0.27, 0.55, -0.05], { low: 0.02, sway: -0.03, roll: -0.05, head: [0, 0.14, 0.1] }),
      'back',
      'wink',
    ),
    k(
      2.1,
      at([0.4, 0.86, -0.22], [0.5, 0.85, -0.1], [-0.27, 0.55, -0.05], { low: 0.03, sway: -0.03, roll: -0.05, head: [0, 0.12, 0.08] }),
      'smooth',
      'happy',
    ),
    k(2.6, READY),
  ],
};

/** One arm to the ceiling, the other on the hip; down across the body; the hands roll around each other; once around, and freeze. */
const DISCO = {
  up: at([0.49, 1.2, -0.12], [0.66, 0.75, 0], [-0.28, 0.54, -0.05], {
    sway: -0.075,
    roll: -0.12,
    low: 0.03,
    lean: -0.02,
    yaw: -0.12,
    l: [-0.05, 0, 0],
    r: [0.05, 0.03, 0.02],
    toe: [0.1, 0.35],
    head: [-0.4, 0.28, -0.06],
  }),
  down: at([-0.06, 0.58, -0.32], [-0.72, -0.6, -0.34], [-0.28, 0.54, -0.02], {
    sway: 0.06,
    roll: 0.1,
    low: 0.1,
    lean: 0.14,
    yaw: 0.3,
    l: [-0.05, 0.03, 0.02],
    r: [0.05, 0, 0],
    toe: [0.35, 0.1],
    head: [0.3, -0.12, 0.08],
  }),
  rolls: (i: number) => {
    const a = (i * Math.PI) / 2,
      y = Math.cos(a) * 0.1,
      z = Math.sin(a) * 0.09;
    return at([0.15, 0.76 + y, -0.35 + z], [-0.85, 0.35, -0.3], [-0.13, 0.76 - y, -0.35 - z], {
      sway: 0.05 * Math.sin((i * Math.PI) / 4),
      low: 0.05 + i * 0.007,
      roll: -0.08 * Math.sin((i * Math.PI) / 4),
      lean: 0.08,
      wing: 0.35,
      head: [0, 0.05, -0.1 * Math.sin((i * Math.PI) / 4)],
    });
  },
  round: at([0.24, 0.78, -0.32], [0.2, 0.95, -0.2], [-0.24, 0.78, -0.32], { low: 0, jump: 0.03, r: [-0.06, 0.09, 0], head: [0, 0.08, 0] }),
};
const disco: Move = {
  beat: 0.44,
  again: 0.5,
  keys: [
    k(0, READY),
    k(0.5, DISCO.up, 'back', 'happy'),
    k(0.95, DISCO.up),
    k(1.5, DISCO.down, 'back', 'smug'),
    k(1.95, DISCO.down),
    k(2.5, DISCO.up, 'back', 'happy'),
    k(2.95, DISCO.up),
    k(3.5, DISCO.down, 'back', 'smug'),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => k(4 + i * 0.25, DISCO.rolls(i), i ? 'line' : 'smooth', 'happy')),
    k(6.1, at([0.52, 0.76, -0.1], [0.85, 0.4, -0.1], [-0.5, 0.78, -0.14], { low: 0.1, yaw: -0.3 }), 'smooth', 'happy'),
    k(6.45, DISCO.round, 'out', 'happy'),
    k(7.3, DISCO.round, 'smooth', 'happy'),
    k(7.65, DISCO.up, 'back', 'wink'),
    k(8.5, DISCO.up, 'smooth', 'happy'),
  ],
  turn: round(6.15, 7.5, 1),
};

/** On the balls of the feet: knees and shoulders turn against each other, down to the floor and up again. */
const TW = (s: 1 | -1, low: number) =>
  at(
    s > 0 ? [0.3, 0.7 - low * 0.5, -0.36] : [0.48, 0.72 - low * 0.5, -0.04],
    [0.5, 0.45, -0.7],
    s > 0 ? [-0.48, 0.72 - low * 0.5, -0.04] : [-0.3, 0.7 - low * 0.5, -0.36],
    {
      yaw: 0.52 * s,
      low,
      lean: 0.12 + low * 0.7,
      sway: -0.045 * s,
      roll: 0.07 * s,
      l: [-0.03, 0, 0],
      r: [0.03, 0, 0],
      toe: [-0.55 * s, 0.55 * s],
      head: [-0.05 * s, 0.08, -0.1 * s],
    },
  );
const twist: Move = {
  beat: 0.27,
  again: 1,
  keys: [
    k(0, READY),
    ...Array.from({ length: 17 }, (_, i) =>
      k(
        i + 1,
        TW(i % 2 ? -1 : 1, i === 16 ? 0.05 : 0.05 + 0.13 * Math.sin(Math.PI * Math.min(1, (i % 16) / 12))),
        'smooth',
        i % 8 < 6 ? 'happy' : 'laugh',
      ),
    ),
  ],
};

const DEEP: More = { lean: 0.72, low: 0.05, l: [0.05, 0, -0.02], r: [-0.03, 0, 0.16], head: [0, -0.5, 0] };
const bow: Move = {
  beat: 1,
  again: 0,
  keys: [
    k(0, READY),
    k(0.2, at([0.56, 0.98, -0.12], [0.7, 0.7, -0.1], [-0.42, 0.86, -0.2], { lean: -0.06, low: 0.02, head: [0, 0.14, 0] }), 'out', 'happy'),
    k(0.52, at([0.52, 0.8, 0.02], [0.85, 0.1, 0.3], [-0.02, 0.62, -0.36], DEEP), 'smooth', 'blink'),
    k(0.95, at([0.5, 0.78, 0.04], [0.85, 0.1, 0.3], [-0.02, 0.62, -0.36], { ...DEEP, lean: 0.76 }), 'smooth', 'blink'),
    k(1.35, at([0.38, 0.8, -0.2], [0.45, 0.88, -0.1], [-0.28, 0.6, -0.12], { lean: 0, low: 0.02, head: [0, 0.12, 0] }), 'smooth', 'happy'),
    k(2.3, READY),
  ],
};

/** The racket lies before the belly: the left hand holds its neck, the right one strums. A big circle of the arm, down on the knees, and up. */
const AXE = (hand: V3, o: More = {}): Pose =>
  at(hand, [0.5, 0, -0.8], [-0.17, 0.79, -0.31], {
    racket: [
      [0.13, 0.62, -0.27],
      [0.84, -0.5, 0.06],
    ],
    n: [0, 0.16, -1],
    lean: -0.14,
    low: 0.06,
    l: [-0.09, 0, -0.04],
    r: [0.09, 0, 0.04],
    toe: [0.3, 0.3],
    yaw: 0.14,
    ...o,
  });
const STRUM = (down: boolean, o: More = {}) =>
  AXE(down ? [0.2, 0.52, -0.37] : [0.24, 0.72, -0.35], {
    head: down ? [0.1, -0.34, 0.05] : [0.1, 0.2, -0.05],
    low: down ? 0.1 : 0.04,
    ...o,
  });
const KNEES: More = { low: 0.2, lean: -0.34, back: 0.02, l: [-0.13, 0, 0.1], r: [0.13, 0, 0.1] };
const guitar: Move = {
  beat: 0.4,
  again: 0.5,
  keys: [
    k(0, READY),
    k(0.5, STRUM(false), 'smooth', 'happy'),
    k(0.8, STRUM(true), 'back', 'sing'),
    k(1.3, STRUM(false), 'smooth', 'sing'),
    k(1.6, STRUM(true), 'back', 'effort'),
    k(2.1, STRUM(false), 'smooth', 'effort'),
    k(2.4, STRUM(true), 'back', 'effort'),
    k(2.8, AXE([0.56, 0.9, -0.16], { low: 0, head: [0.1, 0.24, 0] }), 'in', 'sing'),
    k(3.05, AXE([0.44, 1.24, -0.12], { low: -0.02, jump: 0.05, lean: -0.2, head: [0.12, 0.34, 0] }), 'line', 'sing'),
    k(3.3, AXE([0.36, 0.98, -0.36], { low: 0.02 }), 'line', 'effort'),
    k(3.5, STRUM(true, { low: 0.13 }), 'out', 'effort'),
    k(4, STRUM(false, KNEES), 'smooth', 'sing'),
    k(4.3, STRUM(true, KNEES), 'back', 'sing'),
    k(4.65, STRUM(false, { ...KNEES, roll: 0.1 }), 'smooth', 'sing'),
    k(4.95, STRUM(true, { ...KNEES, roll: 0.1 }), 'back', 'sing'),
    k(5.3, STRUM(false, { ...KNEES, roll: -0.1 }), 'smooth', 'sing'),
    k(5.6, STRUM(true, { ...KNEES, roll: -0.1 }), 'back', 'effort'),
    k(6.5, STRUM(false), 'smooth', 'happy'),
  ],
};

/** Forearms at right angles, everything in jerks. In the end the power runs out. */
const BOT = (right: number, left: number, o: More = {}): Pose =>
  at(
    [0.45, 0.785 + 0.29 * right, -0.12 - (right ? 0 : 0.26)],
    right > 0 ? [0, 1, 0] : right < 0 ? [0, -1, 0] : [0, 0.05, -1],
    [-0.45, 0.785 + 0.29 * left, -0.12 - (left ? 0 : 0.26)],
    { n: right ? [0, 0, -1] : [0, 1, 0], wing: 0.6, low: 0.02, ...o },
  );
const robot: Move = {
  beat: 0.42,
  again: 1,
  keys: [
    k(0, READY),
    k(1, BOT(1, -1, { yaw: 0.34, head: [0.4, 0, 0], l: [0, 0.03, 0] }), 'snap', 'focus'),
    k(2, BOT(-1, 1, { yaw: 0.34, head: [-0.4, 0, 0] }), 'snap', 'focus'),
    k(3, BOT(-1, 1, { yaw: -0.34, head: [-0.4, 0, 0], r: [0, 0.03, 0] }), 'snap', 'focus'),
    k(4, BOT(1, -1, { yaw: -0.34, head: [0.4, 0, 0] }), 'snap', 'focus'),
    k(5, BOT(0, 0, { head: [0, 0, 0.22] }), 'snap', 'focus'),
    k(6, BOT(0, 0, { head: [0, 0, -0.22], roll: 0.08 }), 'snap', 'focus'),
    k(7, BOT(-1, -1, { lean: 0.36, low: 0.08, head: [0, -0.3, 0] }), 'snap', 'blink'),
    k(7.8, BOT(-1, -1, { lean: 0.6, low: 0.1, head: [0, -0.55, 0] }), 'snap', 'blink'),
    k(8.4, BOT(-1, -1, { lean: 0.3, low: 0.05, head: [0, -0.2, 0] }), 'snap', 'blink'),
    k(9, BOT(1, -1, { yaw: 0.34, head: [0.4, 0, 0], l: [0, 0.03, 0] }), 'snap', 'focus'),
  ],
};

/** A dancer's turn: arms wide and down into the knees, up on one foot, twice around with the arms in, and ta-da. */
const TIP: Pose = at([0.23, 0.8, -0.33], [0.15, 0.97, -0.15], [-0.23, 0.8, -0.33], {
    low: -0.045,
    jump: 0.03,
    r: [-0.1, 0.17, 0.02],
    toe: [0.1, 0.5],
    wing: 0.4,
    head: [0, 0.08, 0],
  }),
  TADA = (low: number) =>
    at([0.53, 1.11, -0.08], [0.72, 0.68, 0], [-0.53, 1.11, -0.08], {
      low,
      lean: -0.1,
      r: [0.02, 0, 0.17],
      l: [0, 0, -0.03],
      toe: [0.2, 0.4],
      head: [0, 0.2, 0.06],
    });
const spin: Move = {
  beat: 1,
  again: 0,
  keys: [
    k(0, READY),
    k(
      0.26,
      at([0.62, 0.8, 0.06], [0.9, 0.3, 0.1], [-0.32, 0.76, -0.33], {
        low: 0.14,
        yaw: -0.36,
        lean: 0.06,
        l: [-0.06, 0, 0],
        r: [0.06, 0, 0.03],
        head: [0.1, 0.05, 0],
      }),
      'smooth',
      'focus',
    ),
    k(0.42, TIP, 'out', 'happy'),
    k(1.16, TIP, 'smooth', 'happy'),
    k(1.32, TADA(0.08), 'out', 'happy'),
    k(1.6, TADA(0.02), 'smooth', 'laugh'),
    k(2.3, TADA(0.03), 'smooth', 'happy'),
    k(2.8, READY),
  ],
  turn: round(0.28, 1.26, 2, x => 1 - (1 - x) ** 1.7),
};

/** The racket goes round beside the head like a rope, the knees ride along. */
const ROPE = (i: number) => {
  const a = (i * Math.PI) / 2,
    up = i % 2;
  return at(
    [0.42 + 0.03 * Math.cos(a), 1.2 + 0.02 * up, -0.1 + 0.04 * Math.sin(a)],
    [0.5 + 0.7 * Math.cos(a), 0.55, 0.75 * Math.sin(a)],
    [-0.3, 0.55, -0.06],
    {
      n: [0, 1, 0.2],
      low: up ? 0.03 : 0.11,
      jump: up * 0.05,
      roll: -0.05,
      sway: 0.03 * Math.sin(a / 2),
      l: [-0.06, i % 4 === 1 ? 0.06 : 0, -0.02],
      r: [0.06, i % 4 === 3 ? 0.06 : 0, 0.02],
      toe: [0.3, 0.3],
      yaw: -0.1,
      head: [0, 0.1, 0.06 * Math.cos(a / 2)],
    },
  );
};
const lasso: Move = {
  beat: 0.14,
  again: 2,
  keys: [
    k(0, READY),
    ...Array.from({ length: 13 }, (_, i) => k(i + 2, ROPE(i), i ? 'line' : 'smooth', 'happy')),
    k(
      16.5,
      at([0.3, 0.82, -0.5], [0.2, 0.1, -1], [-0.3, 0.55, -0.06], {
        lean: 0.26,
        low: 0.12,
        yaw: 0.2,
        l: [-0.06, 0, -0.1],
        r: [0.06, 0, 0.08],
        head: [0, 0.1, 0],
      }),
      'out',
      'effort',
    ),
    k(
      18,
      at([0.3, 0.7, -0.22], [0.3, 0.6, -0.7], [-0.16, 0.7, -0.32], {
        lean: -0.12,
        low: 0.12,
        back: 0.03,
        yaw: -0.16,
        l: [-0.06, 0, -0.1],
        r: [0.06, 0, 0.08],
        head: [0, 0.1, 0],
      }),
      'back',
      'laugh',
    ),
    k(20, ROPE(0), 'smooth', 'happy'),
  ],
};

/** The trophy goes from side to side over the head, in the hand without the racket, and the body swings along. */
const CUP = (i: number) => {
  const s = i % 2 ? 1 : -1,
    hop = i % 4 > 1;
  return at([0.42, hop ? 1.16 : 1.02, -0.16], [0.25, 0.95, -0.15], [s > 0 ? -0.08 : -0.5, s > 0 ? 1.37 : 1.25, -0.12], {
    n: [0, 0.1, -1],
    sway: 0.05 * s,
    roll: -0.09 * s,
    yaw: 0.14 * s,
    low: hop ? 0.03 : 0.09,
    jump: hop ? 0.05 : 0,
    l: [-0.05, s > 0 ? 0.06 : 0, 0],
    r: [0.05, s < 0 ? 0.06 : 0, 0],
    toe: [0.3, 0.3],
    head: [0.12 * s, 0.14, 0.07 * s],
  });
};
const trophy: Move = {
  beat: 0.3,
  again: 1,
  keys: [k(0, READY), ...Array.from({ length: 9 }, (_, i) => k(i + 1, CUP(i % 8), 'smooth', i % 4 === 3 ? 'laugh' : 'happy'))],
};

/** Hands in the armpits, elbows flapping, and the head pecks. */
const HEN = (i: number) => {
  const up = i % 2,
    peck = i % 4 === 3 ? 1 : 0,
    s = i % 8 < 4 ? 1 : -1;
  return at([0.26, 0.76, -0.17], [0.3, 0.62, -0.72], [-0.25, 0.76, -0.17], {
    wing: up ? 1.7 : 0,
    lift: up * 0.03,
    low: 0.1 + (up ? 0 : 0.04),
    lean: 0.2 + peck * 0.22,
    yaw: 0.22 * s,
    sway: 0.04 * s,
    l: [-0.03, s > 0 && up ? 0.07 : 0, 0],
    r: [0.03, s < 0 && up ? 0.07 : 0, 0],
    toe: [0.35, 0.35],
    head: [0, peck ? -0.25 : 0.16, 0.05 * s],
  });
};
const chicken: Move = {
  beat: 0.17,
  again: 1,
  keys: [k(0, READY), ...Array.from({ length: 17 }, (_, i) => k(i + 1, HEN(i % 16), 'smooth', i % 4 === 3 ? 'shock' : 'happy'))],
};

/** Look at these arms. */
const ARMS = (up: number, look: number) =>
    at([0.42, 1.03 + up * 0.05, -0.1], [-0.2, 0.96, -0.1], [-0.42, 1.03 + up * 0.05, -0.1], {
      n: [0, 0.1, -1],
      wing: 0.75,
      low: 0.06 - up * 0.04,
      lean: -0.08,
      lift: 0.02 + up * 0.02,
      l: [-0.05, 0, 0],
      r: [0.05, 0, 0],
      toe: [0.25, 0.25],
      roll: look * 0.05,
      head: [look * 0.55, 0.06, look * -0.1],
    }),
  CRAB = (up: number) =>
    at([0.17, 0.6 + up * 0.03, -0.36], [-0.75, -0.4, -0.5], [-0.17, 0.6 + up * 0.03, -0.36], {
      wing: 0.55,
      low: 0.13 - up * 0.03,
      lean: 0.24,
      lift: 0.04,
      l: [-0.06, 0, 0],
      r: [0.06, 0, 0],
      toe: [0.25, 0.25],
      head: [0, 0.1, 0],
    });
const flex: Move = {
  beat: 0.4,
  again: 1,
  keys: [
    k(0, READY),
    k(0.5, at([0.5, 0.6, -0.1], [0.7, -0.3, -0.6], [-0.5, 0.6, -0.1], { low: 0.1, lean: 0.12 })),
    k(1, ARMS(1, 0), 'back', 'effort'),
    k(1.6, ARMS(0, 0), 'smooth', 'effort'),
    k(2, ARMS(1, 0), 'smooth', 'effort'),
    k(2.8, ARMS(0.6, -1), 'smooth', 'smug'),
    k(3.3, ARMS(1, -1), 'smooth', 'wink'),
    k(4.2, ARMS(0.6, 1), 'smooth', 'smug'),
    k(4.7, ARMS(1, 1), 'smooth', 'smug'),
    k(5.6, CRAB(0), 'back', 'effort'),
    k(6.1, CRAB(1), 'smooth', 'effort'),
    k(6.6, CRAB(0), 'smooth', 'effort'),
    k(7.6, ARMS(1, 0), 'back', 'effort'),
  ],
};

export const MOVES: Record<Exclude<Act, 'none'>, Move> = {
  cheer,
  pump,
  sulk,
  shrug,
  wave,
  dizzy,
  trick,
  disco,
  twist,
  bow,
  hop,
  guitar,
  robot,
  spin,
  bonk,
  laugh,
  lasso,
  chicken,
  flex,
  trophy,
};

/** Where the body is this many seconds into a move. Gives the face that goes with it, or null. */
export function moment(m: Move, secs: number, to: Pose): Mood | null {
  const l = m.keys,
    end = l.at(-1)!.t;
  let b = secs / m.beat;
  if (b > end) b = m.again === undefined ? end : m.again + ((b - end) % (end - m.again));
  let i = 1;
  while (i < l.length - 1 && l[i]!.t <= b) i++;
  const from = l[i - 1]!,
    on = l[i]!;
  mix(from.p, on.p, EASE[on.ease](clamp((b - from.t) / (on.t - from.t))), to);
  while (i > 0 && !l[i]!.mood) i--;
  return l[i]!.mood;
}
/** How far the body has turned by then, in radians. */
export function around(m: Move, secs: number): number {
  if (!m.turn) return 0;
  const end = m.keys.at(-1)!.t;
  let b = secs / m.beat;
  if (b > end) b = m.again === undefined ? end : m.again + ((b - end) % (end - m.again));
  return m.turn(b) * Math.PI * 2;
}
