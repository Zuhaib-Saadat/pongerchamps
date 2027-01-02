// A character: big head, round body, bendy arms, and a racket that meets the ball exactly when and where the match says so.
// Everything is computed from what is going on; there are no recorded animations. Works in the player's own frame:
// x to their right, y up, -z towards the table. The root group is turned around for the player on the far side.
import * as THREE from 'three';
import { clamp, lerp, smooth, span } from '../core/math.ts';
import type { Incoming, Swing } from '../core/match.ts';
import { TOSS } from '../core/match.ts';
import { isStyle } from '../core/shots.ts';
import { bat } from './bat.ts';
import { bottoms, cuff, dressed, limbs, shirt, shoe, shoulder, torso } from './clothes.ts';
import { HELD, cup } from './cup.ts';
import { Face, type Mood } from './face.ts';
import { Footwork } from './footwork.ts';
import { HEAD_R, SQUASH, buildHead } from './head.ts';
import { Limbs } from './limbs.ts';
import type { Look } from './looks.ts';
import { FLY, GRIP, MOVES, READY, around, copy, mirror, mix, moment, pose, type Act } from './moves.ts';
import { SPIN } from './ballview.ts';
import { ball, cone, merge, paint, pill, toy, tube, vinyl } from './shape.ts';
import { Swoosh } from './swoosh.ts';

const V = THREE.Vector3;
const HIP = 0.4,
  NECK = 1.115;
/** From the shoulder to the hand. Only a ball that is hit may be further away. */
const ARM = 0.58;

/** How long the streak of a style shot stays: long enough to show the whole circle, and the S. */
const LONG = 0.34;
/** The colour and the strength of the streak behind the racket. */
const STREAK: Record<Swing['shot'], [string, number]> = {
  drive: [SPIN.top, 0.6],
  curve: [SPIN.side, 0.7],
  chop: [SPIN.back, 0.65],
  drop: [SPIN.back, 0.4],
  block: ['#ffffff', 0.35],
  lob: ['#ffffff', 0.45],
  power: [SPIN.smash, 0.8],
  smash: [SPIN.smash, 0.95],
  serve: ['#ffffff', 0.5],
  turnaround: [SPIN.side, 0.95],
  snake: [SPIN.side, 0.95],
  jump: [SPIN.smash, 1],
};

// Swings end beside the head, not in front of it: the player looks at their own character from behind.
const FORE = {
  back: pose([0.64, 0.86, 0.2], [0.8, 0, -0.6], [0.5, 0.3, 0.8], [-0.2, 0.9, -0.36], -0.8, 0.12, 0.09),
  thru: pose([-0.46, 1.42, -0.3], [-0.72, -0.35, -0.6], [-0.72, 0.68, -0.14], [-0.4, 0.72, 0.1], 0.72, 0.22, 0.02),
};
const BACK = {
  back: pose([-0.36, 0.83, -0.06], [-0.35, 0.05, -0.93], [-0.95, 0.15, 0.2], [-0.3, 0.8, -0.05], 0.72, 0.18, 0.08),
  thru: pose([0.6, 1.32, -0.34], [0.6, -0.25, -0.76], [0.8, 0.6, -0.1], [-0.4, 0.7, 0.14], -0.5, 0.18, 0.02),
};
const CHOP = {
  back: pose([0.52, 1.3, 0.06], [0.35, 0.5, -0.78], [0.45, 0.86, 0.22], [-0.25, 0.85, -0.3], -0.55, 0.06, 0.04),
  thru: pose([0.4, 0.68, -0.62], [0, 0.72, -0.68], [0.6, 0.02, -0.8], [-0.42, 0.75, 0.05], 0.32, 0.34, 0.1),
};
const BCHOP = {
  back: pose([-0.3, 1.24, -0.06], [-0.2, 0.5, -0.83], [-0.75, 0.6, 0.1], [-0.3, 0.84, -0.2], 0.55, 0.08, 0.04),
  thru: pose([-0.36, 0.7, -0.62], [0.1, 0.72, -0.68], [-0.62, 0.05, -0.78], [-0.42, 0.72, 0.1], -0.1, 0.32, 0.1),
};
const SMASH = {
  back: pose([0.36, 1.66, 0.26], [0.2, 0.5, -0.84], [0.12, 0.86, 0.5], [-0.24, 1.32, -0.4], -0.75, -0.14, 0.06),
  thru: pose([-0.44, 0.62, -0.42], [-0.4, -0.66, -0.6], [-0.62, -0.42, -0.66], [-0.44, 0.7, 0.2], 0.85, 0.5, 0.1),
};
const SERVE = {
  hold: pose([0.42, 0.92, -0.1], [0.3, 0.05, -0.95], [0.72, 0.6, -0.1], [-TOSS.x, TOSS.y - 0.075, -TOSS.z], -0.18, 0.14, 0.04),
  back: pose([0.6, 1.06, 0.22], [0.75, 0.1, -0.65], [0.55, 0.55, 0.6], [-0.18, 1.26, -0.36], -0.72, 0.04, 0.07),
};
// Turning around: the racket trails behind the turn, on its own side or across the body, and the other arm flies out.
const WHIRL = {
  open: pose([0.7, 1.0, 0.2], [0.7, 0.1, -0.7], [0.86, 0.22, 0.42], [-0.62, 1.12, -0.02], -0.35, 0.06, 0.05, 0.08),
  cross: pose([-0.62, 1.02, 0.02], [-0.7, 0.1, -0.7], [-0.92, 0.24, 0.14], [0.02, 1.36, 0.3], 0.45, 0.06, 0.05, -0.08),
};
// From below the table: deep down, the racket low beside the knee. The swing itself is in slither().
const SNAKE = pose([0.62, 0.42, 0.0], [-0.2, 0.62, -0.76], [0.8, -0.42, -0.2], [-0.5, 0.98, -0.26], -0.45, 0.4, 0.17, -0.06);
/** What a player asked for with a swipe. */
const ASKED: ReadonlySet<Act> = new Set<Act>([
  'trick',
  'disco',
  'twist',
  'bow',
  'hop',
  'guitar',
  'robot',
  'spin',
  'lasso',
  'chicken',
  'flex',
  'trophy',
]);

export type { Act };
export interface Scene {
  t: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** The ball in this player's own frame. */
  ball: { x: number; y: number; z: number } | null;
  inc: Incoming | null;
  swing: Swing | null;
  charge: number;
  winding: boolean;
  /** 0 to 1: leaning in over the table. */
  over: number;
  /** How far the body has turned along with the thumb, in whole turns, + to the right. */
  twirl: number;
  /** Has shown off too early, and staggers about until the ball is there. */
  dizzy: boolean;
  /** Serving: null, or seconds since the ball was thrown up (negative while it is still held). */
  serve: number | null;
}

export class Ponger {
  readonly root = new THREE.Group();
  readonly look: Look;
  readonly face: Face;
  private hips = new THREE.Group();
  private head = new THREE.Group();
  private limbs: Limbs;
  private racket = new THREE.Group();
  private swoosh: Swoosh;
  /** Where the blade is while it leaves a streak, in this player's own frame: whatever flies off it begins there. */
  readonly shed = { on: false, x: 0, y: 0, z: 0 };
  /** Turned on the spot, in radians: only in the locker, to be looked at from all sides. */
  turned = 0;
  /** Seen from above and behind, a smaller head leaves the view free to body and racket. */
  headSize = 1;
  /** 1 in menus and portraits, smaller at the table (see SMALL). The racket still meets the ball: only the body around it changes. */
  size = 1;
  /** 1 here, 0 gone: whoever is beaten in the endless rally shrinks away. */
  here = 1;
  get scale() {
    return this.look.tall * this.size;
  }
  /** From where one looks at this player, in their own frame: from behind and above, or from the other side of the table. */
  readonly view = new V(0, -0.83, -0.56);
  /** Without the racket, for a picture of the face alone. */
  unarmed(yes: boolean) {
    this.racket.visible = !yes;
  }
  private hands: THREE.Mesh[] = [];
  private shoes: THREE.Mesh[] = [];
  private tail: THREE.Group | null = null;
  private cape: THREE.Mesh | null = null;
  private capeRest: Float32Array | null = null;
  private mats: THREE.Material[] = [];
  private maps: THREE.Texture[] = [];
  /** The racket glows as long as the thumb is held. */
  private glow: THREE.MeshStandardMaterial[];
  private skin: THREE.Material;
  private shoulder: number;
  readonly hand: 1 | -1;

  private now = copy(READY, pose([0, 0, 0], [0, 0, -1], [0, 1, 0], [0, 0, 0], 0, 0));
  private from = copy(READY, pose([0, 0, 0], [0, 0, -1], [0, 1, 0], [0, 0, 0], 0, 0));
  private want = copy(READY, pose([0, 0, 0], [0, 0, -1], [0, 1, 0], [0, 0, 0], 0, 0));
  private hit = copy(READY, pose([0, 0, 0], [0, 0, -1], [0, 1, 0], [0, 0, 0], 0, 0));
  private swingAt = -1;
  private side: 1 | -1 = 1;
  /** Steps, lunges and dives. */
  legs = new Footwork();
  /** Seconds since the last ball was met: until then the arms belong to the ball, afterwards to the body. */
  private free = 9;
  private gaze = { yaw: 0, pitch: 0 };
  private act: { kind: Act; t: number; len: number } = { kind: 'none', t: 0, len: 0 };
  private time = Math.random() * 9;
  private blink = 2;
  private jump = 0;
  /** The racket in the air: how high above the hand, and how far around. */
  private toss = { y: 0, a: 0 };
  /** How much each foot is lifted while the body goes round; how far the body has turned. */
  private feet: [number, number] = [0, 0];
  private spin = 0;
  private spun = false;
  /** The face that goes with a move. How fast the body sinks (squashed) or rises (stretched). 1: arms are arms, 0: this one has to reach the ball. */
  private look2: Mood | null = null;
  private squash = 0;
  private wasLow = 0;
  private strict = 1;
  /** Seconds of being dizzy; the stars around the head; and the bump, with the seconds since it was made. */
  private reel = 0;
  private stars: THREE.Mesh | null = null;
  private bump: THREE.Mesh | null = null;
  private cup: THREE.Mesh | null = null;
  private hurt = 99;
  /** Turning around for a shot. k: whole turns by now, + to the right. at, from, t: which swing finishes it, where the body was then, and when.
   *  drawn: the streak has begun with the thumb, before there is a swing. */
  private whirl = { k: 0, at: -1, from: 0, t: 0, drawn: false };
  private flow = { x: 0, z: 0 };
  mood: Mood = 'calm';
  private moodFor = 0;

  constructor(look: Look, hand: 1 | -1 = 1) {
    this.look = look;
    this.hand = hand;
    this.swoosh = new Swoosh(look.trail);
    const skin = (this.skin = this.keep(vinyl({ roughness: 0.62 }))),
      cloth = this.keep(vinyl({ roughness: 0.78, rim: 0.26 }));
    const t = look.tall;

    // Body: the shirt is a picture, so that patterns are sharp. Everything else is painted.
    const map = shirt(look);
    this.maps.push(map);
    const shirtMat = this.keep(vinyl({ map, vertexColors: false, roughness: 0.78, rim: 0.24 })),
      chest = new THREE.Mesh(torso(look).translate(0, -HIP, 0), shirtMat);
    chest.castShadow = chest.receiveShadow = true;
    this.hips.add(
      chest,
      toy(
        [...bottoms(look), ...dressed(look)].map(g => g.translate(0, -HIP, 0)),
        cloth,
        { lean: true },
      ),
    );
    this.shoulder = shoulder(look);

    this.face = new Face(look, HEAD_R, SQUASH);
    this.head.add(toy(buildHead(look), skin, { lean: true }), this.face.mesh);
    this.head.position.y = NECK - HIP;
    if (look.hair.style === 'pony') {
      this.tail = new THREE.Group();
      this.tail.position.set(0, 0.13, 0.25);
      this.tail.add(
        toy(
          [
            paint(ball(0.045), look.extras.headband ?? '#ffffff'),
            paint(pill(0.075, 0.14, 12), look.hair.color, [0, -0.09, 0.075], [1, 1, 0.9], [-0.55, 0, 0]),
            paint(cone(0.06, 0.13), look.hair.color, [0, -0.21, 0.145], [1, 1, 0.9], [Math.PI - 0.5, 0, 0]),
          ],
          skin,
        ),
      );
      this.head.add(this.tail);
    }
    if (look.extras.knot) {
      // the ends of the headband, waving behind
      const c = look.extras.knot;
      this.tail = new THREE.Group();
      this.tail.position.set(0, 0.055, 0.283);
      this.tail.add(
        toy(
          [
            paint(ball(0.032, 12, 8), c),
            ...[-1, 1].map(k => paint(pill(0.03, 0.17, 8), c, [k * 0.045, -0.1, 0.05], [1, 1, 0.35], [-0.5, 0, k * 0.32])),
          ],
          skin,
        ),
      );
      this.head.add(this.tail);
    }
    this.hips.add(this.head);
    this.root.add(this.hips);
    if (look.extras.cape) this.makeCape(look.extras.cape);

    this.limbs = new Limbs(limbs(look), cloth);
    this.root.add(this.limbs.mesh);

    for (const s of [-1, 1]) {
      const h = [
        paint(ball(0.058, 16, 12), look.skin, [0, 0, 0], [1, 0.95, 1]),
        paint(ball(0.026, 10, 8), look.skin, [-s * 0.035, 0.012, -0.038]),
      ];
      if (look.extras.wristband) h.push(paint(tube(0.052, 0.052, 0.045, 16), look.extras.wristband, [0, 0, 0.055], 1, [Math.PI / 2, 0, 0]));
      const m = toy(h, skin);
      this.hands.push(m);
      this.root.add(m);
      const c = cuff(look);
      if (c) this.hands.at(-1)!.geometry = merge([this.hands.at(-1)!.geometry, c]);
      const boot = toy(shoe(look, s), skin, { lean: true });
      this.shoes.push(boot);
      this.root.add(boot);
    }

    const b = bat(look.racket);
    this.glow = b.mats;
    this.mats.push(...b.mats);
    this.racket.add(b.root);
    this.root.add(this.racket, this.swoosh.mesh);
    this.root.scale.setScalar(t);
  }
  private keep<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private makeCape(color: string) {
    const geo = new THREE.PlaneGeometry(0.46, 0.62, 8, 9).translate(0, -0.31, 0);
    const mat = this.keep(new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.7 }));
    this.cape = new THREE.Mesh(geo, mat);
    this.cape.castShadow = true;
    this.cape.position.set(0, 0.83 - HIP, 0.13);
    this.hips.add(this.cape);
    this.capeRest = (geo.attributes.position!.array as Float32Array).slice();
  }

  /** Comes back after a while: nothing of the last time is left. */
  reset() {
    this.legs = new Footwork();
    this.act = { kind: 'none', t: 0, len: 0 };
    this.moodFor = 0;
    this.toss.y = this.toss.a = this.spin = this.whirl.k = this.reel = 0;
    this.hurt = 99;
    this.look2 = null;
    this.feet = [0, 0];
    this.swingAt = -1;
    this.free = 9;
    this.headSize = this.here = 1;
    this.root.scale.setScalar(this.scale);
    this.root.rotation.set(0, 0, 0);
    copy(READY, this.now);
  }
  /** Something happened that shows on the whole body. */
  play(kind: Act, len = 1.7) {
    this.act = { kind, t: 0, len };
    if (kind === 'bonk') this.hurt = 0;
  }
  /** Shows something that the player has asked for. */
  get busy() {
    return ASKED.has(this.act.kind);
  }
  /** On the palm of the free hand, seen from the court. */
  palm(to: THREE.Vector3) {
    return to
      .copy(this.hands[this.hand === 1 ? 0 : 1]!.position)
      .add(PALM)
      .applyMatrix4(this.root.matrixWorld);
  }
  feel(m: Mood, secs = 0.6) {
    this.mood = m;
    this.moodFor = secs;
  }

  update(dt: number, s: Scene) {
    this.time += dt;
    const scale = this.scale,
      h = this.hand;
    this.root.position.set(s.x, 0, s.z);
    this.root.scale.setScalar(scale * this.here);
    this.turn(dt, s);
    const angle = this.spin - this.whirl.k * Math.PI * 2 + this.turned;
    if (angle || this.spun) {
      this.root.rotation.y = angle;
      this.spun = angle !== 0;
    }
    this.flow.x += (s.vx - this.flow.x) * Math.min(1, dt * 12);
    this.flow.z += (s.vz - this.flow.z) * Math.min(1, dt * 12);
    const wild = this.move(dt, s, h, scale),
      legs = this.legs;
    legs.update(dt, s, scale);
    this.free = s.swing && s.t < s.swing.contact ? 0 : this.free + dt;
    const over = Math.min(1, legs.tilt * 1.6),
      axis = AXIS.set(legs.dz, 0, -legs.dx);
    if (angle) axis.applyAxisAngle(UP, -angle);
    TILT.setFromAxisAngle(axis, legs.tilt);

    // --- body ---
    const P = this.now,
      breathe = Math.sin(this.time * 2.6) * 0.008;
    this.jump += (wild.jump - this.jump) * Math.min(1, dt * (wild.jump > 0.28 ? 34 : 16));
    const low = P.low + breathe + legs.dip,
      hop = this.jump + P.jump,
      sink = low - hop,
      fast = dt > 0 ? (sink - this.wasLow) / dt : 0;
    this.wasLow = sink;
    if (P.loose && P.h.distanceTo(A.copy(P.b).addScaledVector(P.u, -GRIP)) < 0.006) P.loose = 0;
    this.squash += (clamp(fast * 0.05, -0.07, 0.08) - this.squash) * (1 - Math.exp(-dt * 18));
    this.hips.scale.set(1 + this.squash * 0.6, 1 - this.squash, 1 + this.squash * 0.6);
    this.hips.position.set(P.sway, HIP - low + hop + legs.lift, P.back);
    this.hips.rotation.set(
      -(P.lean + this.flow.z * -0.045) * (1 - 0.7 * over),
      P.yaw * 0.62,
      (P.roll - this.flow.x * 0.055) * (1 - 0.7 * over),
      'YXZ',
    );
    BACKQ.copy(this.hips.quaternion).invert();
    this.hips.quaternion.premultiply(TILT);
    this.hips.updateMatrix();

    // --- head: watches the ball ---
    let yaw = 0,
      pitch = 0;
    const acting = this.act.kind !== 'none' || s.dizzy;
    if (s.ball && !acting) {
      const dx = s.ball.x - s.x,
        dz = -(s.ball.z - s.z),
        dy = s.ball.y - 1.15;
      yaw = -Math.atan2(dx, Math.max(0.25, dz));
      if (this.whirl.k) yaw = Math.atan2(Math.sin(yaw - angle), Math.cos(yaw - angle));
      yaw = clamp(yaw, -1.05, 1.05);
      pitch = clamp(Math.atan2(dy, Math.max(0.4, Math.hypot(dx, dz))), -0.5, 0.7);
    }
    const k = 1 - Math.exp(-dt * (this.whirl.k ? 32 : 14));
    this.gaze.yaw += (yaw - this.gaze.yaw) * k;
    this.gaze.pitch += (pitch - this.gaze.pitch) * k;
    this.head.rotation.set(this.gaze.pitch * 0.8 + P.lean * 0.75 + P.hp, this.gaze.yaw - P.yaw * 0.62 + P.hy, -P.roll * 0.6 + P.hr, 'YXZ');
    // The eyes stay on the ball: the head turns most of the lean back.
    if (over > 0)
      this.head.quaternion.premultiply(
        TURN.setFromAxisAngle(axis, -legs.tilt * 0.7)
          .premultiply(BACKQ)
          .multiply(FORE_Q.copy(BACKQ).invert()),
      );
    this.head.scale.setScalar(this.headSize);
    this.head.position.y = NECK - HIP - HEAD_R * 0.8 * (1 - this.headSize);
    if (this.tail) {
      this.tail.rotation.x += (0.25 + this.flow.z * -0.2 + hop * 2 - this.tail.rotation.x) * Math.min(1, dt * 7);
      this.tail.rotation.z += (this.flow.x * 0.32 - P.yaw * 0.3 - this.tail.rotation.z) * Math.min(1, dt * 7);
    }
    if (this.cape) this.wave(dt);
    this.giddy(dt, s.dizzy);

    // --- arms ---
    const L = this.limbs.list,
      rh = h === 1 ? 1 : 0,
      oh = 1 - rh;
    // In a dive the arms go along with the body, but the racket only once it has met the ball.
    const loose = smooth(clamp(this.free / 0.12));
    TURN.setFromAxisAngle(axis, legs.tilt * loose);
    BL.copy(P.b);
    BU.copy(P.u);
    BN.copy(P.n);
    if (over > 0) {
      BL.y -= HIP;
      BL.applyQuaternion(TURN);
      BL.y = Math.max(0.12, BL.y + HIP + legs.lift * loose);
      BU.applyQuaternion(TURN);
      BN.applyQuaternion(TURN);
    }
    A.copy(BL).addScaledVector(BU, -GRIP);
    if (P.loose) A.lerp(P.h, P.loose);
    B.copy(P.off);
    if (over > 0) {
      B.y -= HIP;
      B.applyQuaternion(TILT);
      B.y = Math.max(0.07, B.y + HIP + legs.lift);
    }
    // Until the ball is hit the hand has to be where the ball is. At all other times an arm is as long as an arm.
    const hits = !!s.swing && s.t < s.swing.until && s.t < s.swing.contact + 0.09 && this.act.kind === 'none';
    this.strict += ((hits ? 0 : 1) - this.strict) * (1 - Math.exp(-dt * (hits ? 40 : 14)));
    if (hits && s.t > s.swing!.contact - 0.03) this.strict = 0;
    SKULL.set(0, this.head.position.y, 0).applyMatrix4(this.hips.matrix);
    const round = HEAD_R * this.headSize + (this.look.hair.style === 'afro' ? 0.09 : 0.03);
    if (!P.loose) {
      T.subVectors(BL, SKULL);
      const d = T.length(),
        away = round + 0.085;
      if (d < away && d > 1e-4) {
        T.multiplyScalar((away / d - 1) * this.strict);
        BL.add(T);
        A.add(T);
      }
    }
    WAS.copy(A);
    this.arm(L[rh]!, h, A, this.strict, round);
    if (!P.loose) BL.add(A).sub(WAS);
    this.arm(L[oh]!, -h as 1 | -1, B, 1, round);
    this.hands[rh]!.position.copy(L[rh]!.to);
    this.hands[oh]!.position.copy(L[oh]!.to);
    this.aimHand(this.hands[rh]!, L[rh]!);
    this.aimHand(this.hands[oh]!, L[oh]!);
    // The trophy leans the way the arm points.
    const won = this.act.kind === 'trophy';
    if (won && !this.cup) {
      this.cup = cup();
      this.mats.push(this.cup.material as THREE.Material);
      this.root.add(this.cup);
    }
    if (this.cup) {
      const c = this.cup,
        at = this.hands[oh]!.position;
      c.visible = won;
      c.quaternion.setFromUnitVectors(UP, WAS.set(at.x + h * 0.17, 0.75, 0).normalize());
      c.position.copy(at).addScaledVector(WAS, -HELD);
    }
    // Racket: y along u, -z along n.
    Y.copy(BU).normalize();
    Z.copy(BN).negate();
    X.crossVectors(Y, Z).normalize();
    Z.crossVectors(X, Y);
    this.racket.position.copy(BL);
    this.racket.quaternion.setFromRotationMatrix(MT.makeBasis(X, Y, Z));
    if (this.toss.y > 0) {
      this.racket.position.y += this.toss.y;
      this.racket.quaternion.multiply(TURN.setFromAxisAngle(SIDEWAYS, this.toss.a));
    }
    // The streak hangs in the air, whatever the body does: it is kept as if nobody turned.
    const sw = s.swing,
      seen = (sw && this.swingAt === sw.at && s.t < sw.contact + (sw.shot === 'snake' ? 0.33 : 0.19)) || this.whirl.drawn;
    if (angle) {
      BL.applyAxisAngle(UP, angle);
      Y.applyAxisAngle(UP, angle);
    }
    this.swoosh.mesh.rotation.y = -angle;
    this.swoosh.update(dt, seen ? BL : null, Y);
    const D = this.shed;
    if ((D.on = !!seen && !!this.look.trail)) {
      D.x = s.x + BL.x * scale;
      D.y = BL.y * scale;
      D.z = s.z + BL.z * scale;
    }

    // --- legs ---
    for (const i of [0, 1] as const) {
      const f = legs.feet[i],
        side = i ? 1 : -1,
        l = L[2 + i]!,
        shoe = this.shoes[i]!,
        off = i ? P.r : P.l,
        up = f.y + hop * 0.85 + this.feet[i] + off.y;
      l.from.set(side * 0.088 * this.look.wide, -0.03, 0).applyMatrix4(this.hips.matrix);
      shoe.position.set((f.x - s.x) / scale + off.x, up, (f.z - s.z) / scale + off.z);
      shoe.rotation.set(
        -f.y * 2.4 - hop * 0.8 - off.y * 1.6 + (P.low > 0.2 ? (P.low - 0.2) * 8 * clamp(-off.z / 0.3) : 0),
        -side * (0.24 + (i ? P.tr : P.tl)),
        0,
        'YXZ',
      );
      if (legs.air > 0) {
        // flying: the legs trail behind the body, one a little higher than the other
        const a = legs.tilt + (i ? 0.42 : 0.12),
          len = i ? 0.31 : 0.36,
          back = -Math.sin(a) * len;
        T.set(
          l.from.x + legs.dx * back + side * 0.05 * Math.abs(legs.dz),
          Math.max(0.01, l.from.y - Math.cos(a) * len - 0.05),
          l.from.z + legs.dz * back + side * 0.05 * Math.abs(legs.dx),
        );
        shoe.position.lerp(T, legs.air);
        shoe.quaternion.premultiply(TURN.setFromAxisAngle(axis, a * legs.air));
      }
      l.to.set(0, 0.085, 0.02).applyQuaternion(shoe.quaternion).add(shoe.position);
      l.bend.addVectors(l.from, l.to).multiplyScalar(0.5);
      l.bend.z -= (0.05 + low * 1.3) * (1 - legs.air);
      l.bend.x += side * (0.02 + low * 0.5);
    }
    this.limbs.update();

    // --- face ---
    this.blink -= dt;
    if (this.blink < -0.11) this.blink = 1.6 + Math.random() * 3;
    if (this.moodFor > 0) this.moodFor -= dt;
    else this.mood = s.inc || s.winding ? 'focus' : 'calm';
    const mood = acting && this.look2 ? this.look2 : this.mood;
    this.face.show(this.blink < 0 && (mood === 'calm' || mood === 'focus' || mood === 'smug') ? 'blink' : mood);
    for (const m of this.glow)
      m.emissiveIntensity += ((s.winding ? 0.12 + s.charge * 0.75 : 0) - m.emissiveIntensity) * Math.min(1, dt * 18);
  }

  /** Turning around: the body follows the thumb, is all the way round when the racket meets the ball, and goes a little past it. */
  private turn(dt: number, s: Scene) {
    const w = this.whirl,
      sw = s.swing,
      t = s.t;
    if (sw && sw.shot === 'turnaround' && t < sw.until) {
      const way = sw.stroke.aim < 0 ? -1 : 1;
      if (w.at !== sw.at) {
        w.at = sw.at;
        w.from = w.k * way < 0 ? 0 : w.k;
        w.t = t;
      }
      if (t < sw.contact) w.k = lerp(w.from, way, clamp((t - w.t) / Math.max(0.012, sw.contact - w.t)));
      else {
        const goal = way * (1 + 0.1 * Math.sin(Math.PI * clamp((t - sw.contact) / 0.36)));
        w.k += clamp(goal - w.k, -dt * 6, dt * 6);
      }
      return;
    }
    // With the low ball only a circle that is nearly complete turns the body, an S does not.
    const goal = s.inc?.low ? Math.sign(s.twirl) * span(Math.abs(s.twirl), 0.45, 1) : s.twirl;
    if (goal) w.k += (goal * 0.95 - w.k) * (1 - Math.exp(-dt * 24));
    else if (w.k) {
      const end = Math.abs(w.k) > 0.5 ? Math.sign(w.k) : 0;
      w.k += (end - w.k) * (1 - Math.exp(-dt * 11));
      if (Math.abs(end - w.k) < 0.012) w.k = 0;
    }
  }

  /** The snake: the racket brushes under the ball, out to the side where it will go, back across, and winds its way up. An S in the air. */
  private slither(t: number, sw: Swing, h: 1 | -1, way: 1 | -1) {
    const P = this.now,
      W = this.want,
      H = this.hit,
      F = this.from,
      k = clamp((t - this.swingT) / Math.max(0.012, sw.contact - this.swingT)),
      u = clamp((t - sw.contact) / 0.32),
      rest = smooth(clamp((t - sw.contact - 0.3) / 0.22));
    if (k < 1) {
      W.b.lerpVectors(F.b, H.b, k ** 1.7);
      W.b.x -= way * 0.12 * Math.sin(k * Math.PI);
    } else
      W.b
        .copy(H.b)
        .add(T.set(way * 0.62 * Math.sin(Math.PI * 1.45 * u) * (1 - 0.25 * u), 1.05 * u, 0.14 * u - 0.1 * Math.sin(Math.PI * u)));
    // The arm points at the blade, wherever that is.
    W.u.set(W.b.x - h * 0.17, (W.b.y - 0.66) * 0.8 + 0.12, W.b.z + 0.02).normalize();
    W.n.set(way * (u - 0.25), 0.62 - 0.4 * u, -0.75).normalize();
    W.off.set(-h * 0.5, 0.92 - 0.1 * u, -0.2 + 0.3 * u);
    W.yaw = -way * 0.42 * Math.sin(Math.PI * 1.45 * u);
    W.lean = lerp(0.42, 0.16, u);
    W.roll = -way * 0.16 * Math.sin(Math.PI * 1.45 * u);
    W.low = lerp(0.17, 0.07, u);
    mix(F, W, Math.min(1, k * 2.5), P);
    if (rest > 0) {
      mirror(READY, h, W);
      mix(P, W, rest, P);
    }
  }

  /** Works out the pose for this moment. */
  private move(dt: number, s: Scene, h: 1 | -1, scale: number): { jump: number } {
    const P = this.now,
      W = this.want,
      sw = s.swing,
      t = s.t;
    let jump = 0,
      rate = 13;
    if (this.act.kind !== 'none') {
      this.act.t += dt;
      if (
        this.act.t > this.act.len ||
        (ASKED.has(this.act.kind) && (s.inc || s.winding || (s.serve !== null && s.serve >= 0) || (sw && t < sw.until)))
      )
        this.act = { kind: 'none', t: 0, len: 0 };
    }
    const asked = this.act.kind,
      a0 = this.act.t,
      ease = 1 - Math.exp(-dt * 14);
    // The racket in the air comes back fast if there is suddenly something to do.
    if (asked === 'trick' && a0 > FLY.from && a0 < FLY.to) {
      const k = (a0 - FLY.from) / (FLY.to - FLY.from);
      this.toss.y = 4 * k * (1 - k) * FLY.high;
      this.toss.a = k * FLY.turns * Math.PI * 2;
    } else {
      this.toss.y = Math.max(0, this.toss.y - dt * 9);
      if (!this.toss.y) this.toss.a = 0;
    }
    // Whoever celebrates for long turns around again and again. When it is over the body goes back the short way.
    const goal = asked === 'none' ? 0 : around(MOVES[asked], a0) * h;
    if (goal) this.spin = goal;
    else if (this.spin) {
      this.spin = Math.atan2(Math.sin(this.spin), Math.cos(this.spin));
      this.spin -= this.spin * ease;
      if (Math.abs(this.spin) < 0.004) this.spin = 0;
    }
    for (const i of [0, 1] as const) this.feet[i] -= this.feet[i] * ease;
    // A hop on one foot while the body goes round.
    const turned = Math.abs(this.whirl.k),
      hop = turned > 0.02 && turned < 1 ? Math.sin(turned * Math.PI) : 0,
      right = this.whirl.k > 0;
    if (hop) this.feet[right ? 0 : 1] = Math.max(this.feet[right ? 0 : 1], 0.13 * hop);

    if (sw && t < sw.until + 0.12) {
      const leap = sw.shot === 'jump',
        flair = isStyle(sw.shot) && !leap,
        way = sw.stroke.aim < 0 ? -1 : 1;
      if (this.swingAt !== sw.at) {
        this.swingAt = sw.at;
        this.swingT = flair ? Math.min(t, sw.contact) : sw.at;
        this.lunged = false;
        copy(P, this.from);
        if (!this.whirl.drawn || sw.shot !== 'turnaround') {
          const [color, power] = STREAK[sw.shot];
          this.swoosh.start(color, power, flair || leap ? LONG : undefined, sw.shot === 'snake' ? this.view : null);
        }
      }
      this.whirl.drawn = false;
      if (sw.shot !== 'serve' && t < sw.contact + 0.12) this.lunge(s, sw);
      const smash = sw.shot === 'smash' || sw.shot === 'power' || leap,
        down = sw.shot === 'chop' || sw.shot === 'drop',
        block = sw.shot === 'block' || sw.shot === 'lob';
      const at = sw.from ?? (s.inc && !sw.done ? s.inc : null);
      if (at && !sw.done) this.side = (at.x - s.x) * h >= -0.02 ? 1 : -1;
      const fore = this.side === 1,
        set = flair ? (way === h ? BACK : FORE) : leap || (smash && fore) ? SMASH : down ? (fore ? CHOP : BCHOP) : fore ? FORE : BACK;
      // Contact: the blade is where the ball is.
      const H = this.hit;
      if (sw.from || !sw.done) {
        const b = sw.from ?? s.ball ?? { x: s.x + h * 0.36, y: 1, z: s.z - 0.42 };
        if (sw.miss && !sw.from) H.b.set(h * this.side * 0.42, 0.98, -0.46);
        else H.b.set((b.x - s.x) / scale, b.y / scale, (b.z - s.z) / scale);
        const reach = clamp(Math.abs(H.b.x), 0, 1),
          dir = Math.sign(H.b.x) || 1;
        H.n.set(0, down ? 0.4 : smash ? -0.35 : block ? 0 : -0.16, -1).normalize();
        H.u.set(dir * (0.55 + reach * 0.4), smash ? 0.75 : 0.42 - reach * 0.2, -0.12).normalize();
        H.off.set(-dir * 0.34, 0.78, 0.02);
        H.yaw = -dir * 0.12;
        H.lean = 0.2;
        H.low = smash ? 0 : 0.05 + 0.08 * reach;
        H.roll = -dir * clamp((reach - 0.4) * 0.75, 0, 0.42);
        jump = leap ? clamp(H.b.y - 0.98, 0.3, 0.62) : smash ? clamp(H.b.y - 1.42, 0, 0.4) : 0;
      }
      if (sw.shot === 'snake') {
        this.slither(t, sw, h, way);
        return { jump: 0 };
      }
      if (t < sw.contact) {
        const k = clamp((t - this.swingT) / Math.max(0.012, sw.contact - this.swingT));
        mix(this.from, H, flair ? k ** 2.4 : k * k * (1.6 - 0.6 * k), P);
        jump = Math.max(jump, hop * 0.15);
        rate = 0;
      } else {
        // Through the ball, then back to the ready pose.
        const thru = clamp((t - sw.contact) / (smash ? 0.17 : 0.2)),
          rest = clamp((t - sw.contact - 0.22) / 0.24);
        if (block) {
          copy(H, W);
          W.b.z -= 0.1;
          W.b.y += 0.02;
          W.lean += 0.04;
        } else mirror(set.thru, h, W);
        W.roll = H.roll * (1 - thru);
        mix(H, W, 1 - (1 - thru) ** 2.4, P);
        if (rest > 0) {
          mirror(READY, h, W);
          mix(P, W, smooth(rest), P);
        }
        if (leap) {
          const u = clamp((t - sw.contact) / 0.4);
          jump *= 1 + 0.9 * u - 1.9 * u * u;
          W.low = 0;
          P.low += 0.16 * span(u, 0.8, 1) * (1 - rest * rest);
        } // hangs in the air for a moment, and lands on soft knees
        else jump = smash ? jump * (1 - thru) : 0;
        rate = 0;
      }
      return { jump };
    }
    this.swingAt = -1;
    // The thumb is still drawing: the racket goes round with the body.
    if (!s.twirl) this.whirl.drawn = false;
    else if (!this.whirl.drawn && turned > 0.02) {
      this.whirl.drawn = true;
      const [color, power] = STREAK.turnaround;
      this.swoosh.start(color, power, LONG);
    }
    if (turned > 0.02) {
      mirror((right ? -1 : 1) === h ? WHIRL.open : WHIRL.cross, h, W);
      mix(P, W, 1 - Math.exp(-dt * 20), P);
      return { jump: hop * 0.15 };
    }

    this.reel = s.dizzy ? this.reel + dt : 0;
    if (asked === 'none' && !s.dizzy) this.look2 = null;
    if (asked !== 'none') {
      this.look2 = moment(MOVES[asked], a0, SCRATCH);
      mirror(SCRATCH, h, W);
      rate = asked === 'bonk' ? 60 : asked === 'robot' ? 40 : 24;
    } else if (s.dizzy) {
      // Reels about, and with the last bit of bad luck the head is just as high as the ball.
      const b = s.ball,
        near = b ? span(Math.abs(b.z - s.z), 1.3, 0.4) : 0;
      this.look2 = near > 0.35 ? 'shock' : 'dizzy';
      moment(MOVES.dizzy, this.reel, SCRATCH);
      mirror(SCRATCH, h, W);
      if (b && near) {
        const up = b.y / scale - NECK;
        W.low = lerp(W.low, clamp(-up, 0, 0.24), near);
        W.jump = clamp(up, 0, 0.3) * near;
        W.sway *= 1 - near;
        W.back *= 1 - near;
        W.hp = lerp(W.hp, 0.12, near);
        W.hy *= 1 - near;
        W.hr *= 1 - 0.5 * near;
      }
      rate = 20;
    } else if (s.serve !== null) {
      mirror(SERVE.hold, h, W);
      W.off.multiplyScalar(1 / scale); // the hand stays under the ball, whatever the size
      if (s.serve >= 0) {
        const up = clamp(s.serve / 0.16),
          k = smooth(clamp((s.serve - 0.1) / 0.36));
        mirror(SERVE.back, h, SCRATCH);
        mix(W, SCRATCH, k, W);
        W.off.y = lerp((TOSS.y - 0.075) / scale, 1.24 / scale, Math.sin((up * Math.PI) / 2));
      }
      rate = s.serve >= 0 ? 24 : 12;
    } else if (s.inc) {
      // The ball is coming: turn towards the side it will be on and take the racket back in good time.
      this.side = (s.inc.x - s.x) * h >= -0.08 ? 1 : -1;
      const left = s.inc.t - t,
        low = s.inc.low,
        k = smooth(low ? span(0.8 - left, 0, 0.5) : span(0.62 - left, 0, 0.42)),
        high = s.inc.high && s.winding,
        set = low ? SNAKE : high && this.side === 1 ? SMASH.back : this.side === 1 ? FORE.back : BACK.back;
      mirror(READY, h, W);
      mirror(set, h, SCRATCH);
      // Waiting for the low ball: down on the side where it will drop, and the racket sways with the thumb.
      if (low) {
        if (this.side === -1) {
          SCRATCH.b.x *= -0.9;
          SCRATCH.u.x *= -1;
          SCRATCH.yaw *= -1;
          SCRATCH.off.y += 0.2;
        }
        SCRATCH.b.x += s.twirl * 1.3;
        SCRATCH.b.z += Math.abs(s.twirl) * 0.5;
      } else if (!high) SCRATCH.b.y += clamp(s.inc.y - 1.02, -0.12, 0.3) * 0.7;
      const more = s.winding ? 1.12 + 0.16 * s.charge : 0.82;
      SCRATCH.yaw *= more;
      if (!high && !low) SCRATCH.b.x *= 0.85 + 0.2 * more;
      mix(W, SCRATCH, Math.max(k, s.winding ? 0.55 + 0.45 * s.charge : 0), W);
      if (s.winding && s.inc.leap) {
        W.low += 0.17 * s.charge;
        W.lean += 0.1 * s.charge;
      }
      if (s.winding) {
        W.low += 0.05 * s.charge;
        W.b.x += Math.sin(this.time * 70) * 0.006 * s.charge;
        W.b.y += Math.cos(this.time * 63) * 0.006 * s.charge;
      }
      rate = 17;
    } else {
      mirror(READY, h, W);
      if (s.winding) {
        mirror(SMASH.back, h, SCRATCH);
        mix(W, SCRATCH, 0.4 + 0.5 * s.charge, W);
      }
      W.b.y += Math.sin(this.time * 5.2) * 0.012;
      W.low += 0.012 * Math.sin(this.time * 5.2 + 0.6);
    }
    if (rate) mix(P, W, 1 - Math.exp(-dt * rate), P);
    return { jump };
  }
  private lunged = false;
  private swingT = 0;

  /** Swinging on the run, or at a ball that is far away: the whole body goes after it. */
  private lunge(s: Scene, sw: Swing) {
    const v = Math.hypot(s.vx, s.vz),
      at = s.inc && !sw.done ? s.inc : null,
      run = span(v, 0.6, 1.7);
    const x = at ? at.x - s.x : 0,
      z = at ? at.z - (s.z - 0.42) : 0,
      far = at && !this.lunged ? (at.reach ? 0.9 * span(at.stretch, 0.45, 1) : 1) : 0;
    this.lunged = true;
    let k = Math.max(run, far);
    const dx = run >= far ? s.vx : x,
      dz = run >= far ? s.vz : z;
    if (at && dx * x < 0 && Math.abs(x) > 0.3) k *= 0.35; // the ball is on the other side: no throwing yourself away from it
    if (!at && sw.from && dx * (sw.from.x - s.x) < 0) return; // it has been hit: this is only the way back
    if (sw.shot === 'smash' || sw.shot === 'turnaround' || sw.shot === 'jump') k = Math.min(k, 0.42); // those are jumps
    this.legs.reach(k, dx, dz);
  }

  /** From the shoulder to `to`, with an elbow that points down and outwards. strict: how much the hand gives way when that is too far, or inside the head. */
  private arm(
    l: { from: THREE.Vector3; to: THREE.Vector3; bend: THREE.Vector3 },
    side: number,
    to: THREE.Vector3,
    strict: number,
    round: number,
  ) {
    l.from.set(side * this.shoulder, 0.785 - HIP + this.now.lift, 0).applyMatrix4(this.hips.matrix);
    let d: number;
    if (strict > 0.001) {
      T.subVectors(to, SKULL);
      d = T.length();
      if (d < round + 0.07 && d > 1e-4) to.addScaledVector(T, ((round + 0.07) / d - 1) * strict);
      T.subVectors(to, l.from);
      d = T.length();
      if (d > ARM) to.addScaledVector(T, (ARM / d - 1) * strict);
    }
    l.to.copy(to);
    T.subVectors(to, l.from);
    d = Math.max(1e-4, T.length());
    T.multiplyScalar(1 / d);
    const slack = Math.sqrt(Math.max(0, ARM * ARM - d * d)) / 2;
    POLE.set(side, -0.6 + this.now.wing, 0.3).applyQuaternion(this.hips.quaternion);
    POLE.addScaledVector(T, -POLE.dot(T)).normalize();
    l.bend
      .addVectors(l.from, to)
      .multiplyScalar(0.5)
      .addScaledVector(POLE, slack * 1.5 + 0.02);
    // The arm goes round the head, never through it.
    for (const u of AWAY) {
      const q = 1 - u,
        w = 2 * u * q;
      T.set(0, 0, 0)
        .addScaledVector(l.from, q * q)
        .addScaledVector(l.bend, w)
        .addScaledVector(to, u * u)
        .sub(SKULL);
      const e = T.length(),
        need = round + 0.045 - e;
      if (need > 0 && e > 1e-4) l.bend.addScaledVector(T, need / e / w);
    }
  }
  private aimHand(m: THREE.Mesh, l: { to: THREE.Vector3; bend: THREE.Vector3 }) {
    m.quaternion.setFromUnitVectors(FWD, T.subVectors(l.to, l.bend).normalize());
  }

  /** Stars around the head of somebody who is dizzy, and a bump where the ball was. */
  private giddy(dt: number, dizzy: boolean) {
    const kind = this.act.kind,
      on = dizzy || kind === 'dizzy' || (kind === 'bonk' && this.act.t > 0.25);
    this.hurt += dt;
    if (on && !this.stars) {
      this.stars = toy(
        [0, 1, 2, 3, 4].map(i =>
          paint(
            star(0.075).rotateX(-0.85),
            i % 2 ? '#fff6cf' : '#ffd23a',
            [Math.cos(i * 1.2566) * 0.36, (i % 2) * 0.05, Math.sin(i * 1.2566) * 0.36],
            1,
            [0, -i * 1.2566 + Math.PI / 2, 0],
          ),
        ),
        this.skin,
        { receive: false },
      );
      this.stars.position.y = 0.23;
      this.stars.scale.setScalar(0.01);
      this.head.add(this.stars);
    }
    if (this.stars) {
      const k = this.stars.scale.x + ((on ? 1 : 0) - this.stars.scale.x) * (1 - Math.exp(-dt * 10));
      this.stars.visible = k > 0.03;
      this.stars.scale.setScalar(Math.max(0.01, k));
      this.stars.rotation.set(0.16 * Math.sin(this.time * 3), this.time * 5, 0.16 * Math.cos(this.time * 3));
    }
    if (this.hurt < 9 && !this.bump) {
      this.bump = toy([paint(ball(0.062, 16, 12), '#ff7d7d'), paint(ball(0.03, 10, 8), '#ffc2b8', [0, 0.045, 0])], this.skin, {
        receive: false,
      });
      this.bump.position.set(0.075, 0.262, -0.1);
      this.bump.rotation.set(-0.42, 0, -0.26);
      this.head.add(this.bump);
    }
    if (this.bump) {
      const t = this.hurt - 0.3,
        k = t < 0 ? 0 : t < 0.35 ? 1 + 1.9 * (t / 0.35 - 1) ** 3 + 0.9 * (t / 0.35 - 1) ** 2 : 1 - smooth(clamp((t - 5) / 1.5));
      this.bump.visible = k > 0.02;
      this.bump.scale.setScalar(Math.max(0.01, k));
    }
  }

  private wave(dt: number) {
    const p = this.cape!.geometry.attributes.position as THREE.BufferAttribute,
      R = this.capeRest!,
      wind = Math.hypot(this.flow.x, this.flow.z);
    for (let i = 0; i < p.count; i++) {
      const x = R[i * 3]!,
        y = R[i * 3 + 1]!,
        d = -y / 0.62;
      p.setXYZ(
        i,
        x * (1 + 0.35 * d) - this.flow.x * 0.09 * d * d,
        y * (1 - 0.06 * wind * d),
        0.02 +
          d * 0.11 +
          Math.cos(x * 5) * 0.03 +
          Math.sin(this.time * 5 + d * 4 + x * 6) * (0.012 + 0.02 * wind) * d +
          Math.max(0, -this.flow.z) * 0.06 * d,
      );
    }
    p.needsUpdate = true;
    this.cape!.geometry.computeVertexNormals();
    void dt;
  }

  dispose() {
    this.root.traverse(o => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    for (const m of this.mats) m.dispose();
    for (const m of this.maps) m.dispose();
    this.face.dispose();
    this.swoosh.dispose();
  }
}

const UP = new V(0, 1, 0),
  PALM = new V(0, 0.075, 0),
  SIDEWAYS = new V(1, 0, 0),
  BL = new V(),
  BU = new V(),
  BN = new V(),
  AXIS = new V(),
  TILT = new THREE.Quaternion(),
  TURN = new THREE.Quaternion(),
  BACKQ = new THREE.Quaternion(),
  FORE_Q = new THREE.Quaternion();
const SKULL = new V(),
  WAS = new V(),
  POLE = new V(),
  /** Where along an arm it is kept out of the head. */ AWAY = [0.45, 0.62, 0.78, 0.55] as const;
const star = (r: number) => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2,
      q = i % 2 ? r * 0.5 : r;
    if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    else s.moveTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false }).translate(0, 0, -0.007);
};
const A = new V(),
  B = new V(),
  T = new V(),
  X = new V(),
  Y = new V(),
  Z = new V(),
  FWD = new V(0, 0, -1),
  MT = new THREE.Matrix4();
const SCRATCH = copy(READY, pose([0, 0, 0], [0, 0, -1], [0, 1, 0], [0, 0, 0], 0, 0));
