// Heads: hair, hats and everything else that is worn above the neck. All in head space: the centre of the head is the origin, the face looks along -z.
import * as THREE from 'three';
import type { Look } from './looks.ts';
import { ball, box, cone, cut, paint, pill, ring, tint, tube, turned, type V3 } from './shape.ts';

export const HEAD_R = 0.262;
export const SQUASH: V3 = [1, 0.95, 0.97];
type G = THREE.BufferGeometry;

/** A piece of a shell around the head: `down` how far it reaches from its top (radians), `back` how far its top leans to the back. */
const shell = (r: number, down: number, back: number, color: string, squash: V3 = SQUASH) =>
  paint(new THREE.SphereGeometry(r, 28, 18, 0, Math.PI * 2, 0, down).rotateX(back), color, [0, 0, 0], squash);
/** A point on the head: around (0 the face, + to its right) and up (radians). */
const on = (around: number, up: number, r = HEAD_R): V3 => [
  Math.sin(around) * Math.cos(up) * r,
  Math.sin(up) * r * 0.95,
  -Math.cos(around) * Math.cos(up) * r,
];

export function buildHead(k: Look): G[] {
  const skin = k.skin,
    out: G[] = [
      tint(paint(ball(HEAD_R, 32, 24), skin, [0, 0, 0], SQUASH), (_x, y) => 0.93 + 0.07 * Math.min(1, Math.max(0, (y + 0.2) / 0.3))),
    ];
  for (const s of [-1, 1]) out.push(paint(ball(0.052, 14, 10), skin, [s * 0.257, -0.02, 0.01], [0.55, 1, 0.85]));
  out.push(paint(ball(0.034, 14, 10), skin, on(0, -0.12, HEAD_R + 0.012), [1.05, 0.9, 1]));
  out.push(...hair(k));
  out.push(...worn(k));
  return out;
}

function hair(k: Look): G[] {
  const c = k.hair.color,
    R = HEAD_R,
    out: G[] = [],
    e = k.extras,
    covered = e.beanie || e.hardhat || e.aviator || e.cap || e.champcap || e.bucket || e.cowboy || e.beret || e.chef,
    tie = e.wristband ?? '#ffffff',
    up = e.headband || e.visor ? 0.24 : 0; // locks lie above a band, not in it
  const dark = (g: G) => tint(g, (_x, y, z) => 0.82 + 0.18 * Math.min(1, Math.max(0, (y + 0.12) / 0.25)) - 0.05 * Math.max(0, z));
  const puff = (at: V3, r: number, s: V3 = [1, 1, 1], turn: V3 = [0, 0, 0]) => out.push(paint(ball(r, 16, 12), c, at, s, turn)),
    curl = (at: V3, r: number) => out.push(paint(ball(r, 12, 7), c, at)); // there are many of these
  switch (k.hair.style) {
    case 'none':
      return out;
    case 'ring': // only a wreath of hair is left
      for (let i = -5; i <= 5; i++) {
        const a = Math.PI + i * 0.3;
        puff(on(a, -0.06 + 0.05 * Math.cos(i), R + 0.012), 0.062, [1, 1.05, 1]);
      }
      return out;
    case 'short':
    case 'quiff':
    case 'tuft':
    case 'spiky':
    case 'pony':
    case 'bun':
    case 'buns':
    case 'curly':
    case 'pigtails':
    case 'braids':
      out.push(shell(R + 0.018, 1.62, 0.5, c));
      break;
    case 'bob':
    case 'long':
    case 'wavy':
    case 'fringe':
      out.push(shell(R + 0.022, 1.75, 0.55, c));
      break;
    case 'buzz':
    case 'mohawk':
      out.push(shell(R + 0.008, 1.5, 0.42, c));
      break;
    case 'afro':
      break;
  }
  if (!covered)
    switch (k.hair.style) {
      case 'short':
        for (const [a, u, r] of [
          [-0.5, 0.78, 0.075],
          [-0.18, 0.85, 0.085],
          [0.18, 0.84, 0.08],
          [0.5, 0.76, 0.07],
        ] as const)
          puff(on(a, u, R + 0.002), r, [1.2, 0.75, 1]);
        break;
      case 'quiff':
        for (const [a, u, r, lift] of [
          [-0.42, 0.8, 0.075, 0],
          [-0.12, 0.86, 0.095, 0.02],
          [0.2, 0.88, 0.1, 0.03],
          [0.5, 0.82, 0.075, 0.005],
        ] as const) {
          const p = on(a, u, R + 0.012);
          puff([p[0], p[1] + lift, p[2] - 0.006], r, [1.05, 0.82, 1.05], [-0.4, 0, 0.18]);
        }
        puff([0.03, 0.258, -0.06], 0.1, [1.35, 0.6, 1.15]);
        break;
      case 'tuft': // swept to the front, with a cowlick that no comb has ever beaten
        for (const [a, u, r] of [
          [-0.55, 0.74, 0.07],
          [-0.22, 0.84, 0.085],
          [0.14, 0.86, 0.09],
          [0.48, 0.78, 0.075],
        ] as const)
          puff(on(a, u, R + 0.004), r, [1.2, 0.78, 1], [-0.3, 0, 0.15]);
        // Thick locks around the crown: the player looks at this head from above all the time.
        for (let i = 0; i < 9; i++) {
          const a = 0.5 + i * 0.698,
            u = i % 2 ? 0.72 : 0.84,
            n = new THREE.Vector3(...on(a, u, 1)).normalize(),
            q = new THREE.Quaternion()
              .setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)
              .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7 - a)),
            e = new THREE.Euler().setFromQuaternion(q);
          if (Math.cos(a) < 0.55) puff(on(a, u, R + 0.006), 0.088, [1.35, 0.55, 0.92], [e.x, e.y, e.z]);
        }
        for (const [x, z, lean, tilt, size] of [
          [0.01, 0.045, 0.75, -0.15, 1],
          [-0.05, 0.03, 0.35, 0.65, 0.8],
          [0.06, 0.02, 0.3, -0.75, 0.75],
        ] as const)
          out.push(paint(pill(0.036 * size, 0.1 * size, 10), c, [x, 0.29, z + 0.03], [1, 1, 0.8], [lean, 0, tilt]));
        break;
      case 'spiky':
        for (let i = 0; i < 15; i++) {
          const a = i * 2.4,
            u = 1.45 - i * 0.075,
            p = on(a, u, R + 0.05),
            n = new THREE.Vector3(...p).normalize(),
            q = new THREE.Euler().setFromQuaternion(
              new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.setY(n.y + 0.25).normalize()),
            );
          if (p[2] < -0.17 && p[1] < 0.15) continue;
          out.push(paint(cone(0.062, 0.17, 9), c, p, 1, [q.x, q.y, q.z]));
        }
        break;
      case 'bun':
        puff([0, 0.29, 0.08], 0.095, [1.05, 0.95, 1.05]);
        puff(on(-0.35, 0.8, R), 0.075, [1.3, 0.6, 1]);
        puff(on(0.3, 0.82, R), 0.08, [1.3, 0.6, 1]);
        break;
      case 'buns':
        for (const s of [-1, 1]) puff([s * 0.19, 0.23, 0.06], 0.1);
        puff(on(-0.3, 0.8, R), 0.07, [1.3, 0.6, 1]);
        puff(on(0.3, 0.8, R), 0.07, [1.3, 0.6, 1]);
        break;
      case 'curly':
        for (let i = 0; i < 26; i++) {
          const a = i * 2.39996,
            u = 1.5 - i * 0.058,
            p = on(a, u, R + 0.03);
          if (p[2] < -0.16 && p[1] < 0.13) continue;
          curl(p, 0.072);
        }
        break;
      case 'pony':
        puff(on(-0.4, 0.78, R), 0.075, [1.3, 0.6, 1]);
        puff(on(0.05, 0.84, R), 0.085, [1.4, 0.6, 1]);
        puff(on(0.5, 0.76, R), 0.07, [1.2, 0.6, 1]);
        break;
      case 'pigtails':
      case 'braids':
        for (const s of [-1, 1]) {
          puff(on(s * 0.3, 0.8, R + 0.002), 0.088, [1.25, 0.66, 1], [-0.25, 0, -s * 0.3]);
          puff(on(s * 0.74, 0.86, R - 0.004), 0.07, [1.1, 0.7, 1]);
        }
        break;
      case 'fringe':
        for (let i = -4; i <= 4; i++)
          out.push(paint(ball(0.058, 11, 8), c, on(i * 0.2, 0.52, R + 0.012), [0.92, 1.35, 0.62], [-0.45, -i * 0.2, 0]));
        break;
      case 'mohawk':
        for (let i = 0; i < 8; i++) {
          const a = -0.42 + i * 0.4,
            y = Math.cos(a - 0.35) * (R + 0.035),
            z = Math.sin(a - 0.35) * (R + 0.035);
          out.push(paint(ball(0.072, 12, 9), c, [0, y, z], [0.52, 1.25 - Math.abs(i - 2.5) * 0.06, 0.98], [a - 0.35, 0, 0]));
        }
        break;
      case 'wavy':
        puff(on(-0.62, 0.62 + up, R + 0.01), 0.092, [1, 1, 0.85]);
        puff(on(-0.22, 0.78 + up, R + 0.018), 0.1, [1.2, 0.78, 0.85], [0, 0, 0.3]);
        puff(on(0.3, 0.72 + up, R + 0.012), 0.1, [1.25, 0.85, 0.85], [0, 0, -0.35]);
        puff(on(0.68, 0.56 + up, R + 0.006), 0.082, [0.95, 1.05, 0.85]);
        break;
      case 'bob':
      case 'long':
        puff(on(-0.5, 0.66 + up, R + 0.006), 0.085, [1, 0.95, 0.8]);
        puff(on(-0.1, 0.74 + up, R + 0.012), 0.095, [1.2, 0.75, 0.8]);
        puff(on(0.35, 0.7 + up, R + 0.006), 0.095, [1.1, 0.85, 0.8]);
        break;
      case 'afro':
        for (let i = 0; i < 46; i++) {
          const u = Math.asin(1 - (1.55 * i) / 46),
            a = i * 2.39996,
            p = on(a, u, R + 0.075);
          if (p[2] < -0.12 && p[1] < 0.12) continue;
          curl([p[0], p[1] + 0.045, p[2] + 0.03], 0.098);
        }
        break;
    }
  if (k.hair.style === 'bob' || k.hair.style === 'long') {
    const len = k.hair.style === 'long' ? 0.26 : 0.13;
    for (let i = -5; i <= 5; i++) {
      const a = Math.PI + i * 0.34;
      const p = on(a, -0.25, R + 0.004);
      out.push(paint(pill(0.082, len, 10), c, [p[0], p[1] - len * 0.33, p[2]], [1, 1, 0.9]));
    }
  }
  if (k.hair.style === 'fringe')
    for (let i = -5; i <= 5; i++) {
      const a = Math.PI + i * 0.35,
        p = on(a, -0.22, R + 0.006);
      out.push(paint(new THREE.CapsuleGeometry(0.076, 0.17, 4, 9), c, [p[0], p[1] - 0.05, p[2]], [1, 1, 0.82]));
    }
  if (k.hair.style === 'wavy')
    for (let i = -4; i <= 4; i++) {
      const a = Math.PI + i * 0.4,
        p = on(a, -0.2, R + 0.01);
      for (let j = 0; j < 4; j++) {
        const o = Math.sin(j * 2.1 + i) * 0.02;
        out.push(paint(ball(0.086 - j * 0.009, 8, 6), c, [p[0] * (1 + j * 0.05) + o, p[1] + 0.02 - j * 0.076, p[2] * (1 + j * 0.03)]));
      }
    }
  if (k.hair.style === 'pigtails')
    for (const s of [-1, 1])
      out.push(
        paint(ball(0.04, 12, 9), tie, [s * 0.262, 0.085, 0.105]),
        paint(ball(0.07, 13, 10), c, [s * 0.322, 0.035, 0.12], [0.95, 1.1, 0.95]),
        paint(pill(0.066, 0.09, 11), c, [s * 0.348, -0.06, 0.125], [1, 1, 0.95], [0, 0, s * 0.16]),
        paint(cone(0.054, 0.15, 11), c, [s * 0.36, -0.165, 0.125], [1, 1, 0.95], [Math.PI, 0, s * 0.16]),
      );
  if (k.hair.style === 'braids')
    for (const s of [-1, 1]) {
      for (let j = 0; j < 5; j++)
        out.push(
          paint(
            ball(0.052 - j * 0.004, 11, 8),
            c,
            [s * (0.238 + Math.sin(j * 0.9) * 0.012), -0.1 - j * 0.062, 0.1 + j * 0.006],
            [1.05, 0.9, 0.95],
            [0, 0, (j % 2 ? 1 : -1) * 0.5],
          ),
        );
      out.push(
        paint(ball(0.026, 10, 8), tie, [s * 0.236, -0.398, 0.128]),
        paint(cone(0.03, 0.06, 10), c, [s * 0.236, -0.44, 0.128], 1, [Math.PI, 0, 0]),
      );
    }
  return out.map(dark);
}

function worn(k: Look): G[] {
  const e = k.extras,
    R = HEAD_R,
    out: G[] = [],
    INK = '#2a2e3b';
  if (e.headband) {
    out.push(
      paint(
        new THREE.CylinderGeometry(R + 0.024, R + 0.026, 0.056, 36, 1, true),
        e.headband,
        [0, 0.095, 0.008],
        [1, 1, 0.99],
        [0.16, 0, 0],
      ),
    );
    out.push(
      paint(ring(R + 0.0235, 0.007, Math.PI * 2, 36).rotateX(Math.PI / 2), e.headband, [0, 0.123, 0.013], 1, [0.16, 0, 0]),
      paint(ring(R + 0.0245, 0.007, Math.PI * 2, 36).rotateX(Math.PI / 2), e.headband, [0, 0.067, 0.004], 1, [0.16, 0, 0]),
    );
  }
  if (e.cap) {
    out.push(
      shell(R + 0.03, 1.42, 0.2, e.cap),
      paint(tube(0.175, 0.185, 0.02, 30), e.cap, [0, 0.085, -0.23], [1.05, 1, 0.95], [0.16, 0, 0]),
      paint(ball(0.022), '#ffffff', [0, 0.285, 0.05]),
      paint(ball(0.05, 16, 10), '#ffffff', on(0, 0.62, R + 0.02), [1, 0.9, 0.45], [0.6, 0, 0]),
    );
  }
  if (e.champcap) {
    const gold = '#ffcf3f',
      star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 + Math.PI / 2,
        r = i % 2 ? 0.022 : 0.05;
      star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    out.push(
      shell(R + 0.03, 1.42, 0.2, e.champcap),
      paint(tube(0.175, 0.185, 0.02, 30), gold, [0, 0.085, -0.23], [1.05, 1, 0.95], [0.16, 0, 0]),
      paint(ring(R + 0.027, 0.011, Math.PI * 2, 36).rotateX(Math.PI / 2), gold, [0, 0.1, 0.01], [1, 1, 0.99], [0.16, 0, 0]),
      paint(ball(0.022), gold, [0, 0.285, 0.05]),
      paint(cut(star, 0.014), gold, on(0, 0.62, R + 0.026), 1, [0.6, 0, 0]),
    );
  }
  if (e.beanie) {
    out.push(
      shell(R + 0.034, 1.36, 0.22, e.beanie),
      paint(ring(R + 0.012, 0.036, Math.PI * 2, 34).rotateX(Math.PI / 2), e.beanie, [0, 0.07, 0.02], [1, 1.1, 1], [0.2, 0, 0]),
    );
    for (let i = 0; i < 14; i++) {
      const u = 1 - (2 * (i + 0.5)) / 14,
        a = i * 2.4;
      out.push(
        paint(ball(0.032, 8, 6), '#fff6e6', [
          Math.cos(a) * Math.sqrt(1 - u * u) * 0.038,
          0.3 + u * 0.038,
          0.06 + Math.sin(a) * Math.sqrt(1 - u * u) * 0.038,
        ]),
      );
    }
  }
  if (e.hardhat) {
    out.push(
      shell(R + 0.042, 1.42, 0.1, e.hardhat),
      paint(tube(R + 0.075, R + 0.085, 0.018, 36), e.hardhat, [0, 0.055, -0.02], [1, 1, 1.1], [0.1, 0, 0]),
    );
    for (const x of [-0.075, 0, 0.075])
      out.push(
        paint(ring(R + 0.04, 0.016, Math.PI * 0.86, 24).rotateY(Math.PI / 2), e.hardhat, [x, 0.012, 0.0], [1, 0.97, 1], [0.32, 0, 0]),
      );
  }
  if (e.headphones) {
    out.push(paint(ring(R + 0.055, 0.02, Math.PI, 28), INK, [0, 0.0, 0.02]));
    for (const s of [-1, 1])
      out.push(
        paint(tube(0.085, 0.085, 0.06, 20), e.headphones, [s * (R + 0.03), -0.01, 0.02], 1, [0, 0, Math.PI / 2]),
        paint(tube(0.055, 0.055, 0.07, 18), '#ffffff', [s * (R + 0.037), -0.01, 0.02], 1, [0, 0, Math.PI / 2]),
      );
  }
  if (e.aviator) {
    out.push(shell(R + 0.028, 1.6, 0.42, e.aviator));
    for (const s of [-1, 1]) out.push(paint(pill(0.06, 0.09), e.aviator, [s * 0.235, -0.09, 0.02], [0.6, 1, 0.9]));
    for (const s of [-1, 1]) {
      const p = on(s * 0.36, 0.72, R + 0.04);
      out.push(
        paint(ring(0.062, 0.017, Math.PI * 2, 20), '#d8b04a', p, 1, [-0.72, -s * 0.32, 0]),
        paint(ball(0.058, 16, 10), '#8fe3ff', p, [1, 1, 0.35], [-0.72, -s * 0.32, 0]),
      );
    }
    out.push(paint(ring(R + 0.034, 0.014, Math.PI * 2, 32).rotateX(Math.PI / 2), '#3a2a22', [0, 0.115, 0.03], 1, [0.35, 0, 0]));
  }
  if (e.party) {
    out.push(
      paint(cone(0.125, 0.3, 26), e.party, [0.02, 0.35, 0.03], 1, [0.14, 0, -0.1]),
      paint(ball(0.042, 14, 10), '#ffd23e', [0.036, 0.505, 0.052]),
    );
    for (let i = 0; i < 9; i++) {
      const u = 0.22 + (i % 3) * 0.24,
        a = i * 2.4,
        r = 0.125 * (1 - u);
      out.push(
        paint(
          ball(0.019, 10, 8),
          ['#ff5c9a', '#ffd23e', '#2ec4ff'][i % 3]!,
          [0.02 + Math.cos(a) * r + (u - 0.5) * 0.03, 0.2 + u * 0.3, 0.03 + Math.sin(a) * r + (u - 0.5) * 0.04],
          [1, 1, 1],
        ),
      );
    }
  }
  if (e.crown) {
    const Y = 0.235;
    out.push(
      paint(new THREE.CylinderGeometry(0.178, 0.162, 0.075, 30, 1, true), e.crown, [0, Y, 0.035], 1, [0.16, 0, 0]),
      paint(new THREE.CylinderGeometry(0.165, 0.15, 0.075, 30, 1, true).scale(-1, 1, 1), '#b8790c', [0, Y, 0.035], 1, [0.16, 0, 0]),
      paint(ring(0.165, 0.013, Math.PI * 2, 30).rotateX(Math.PI / 2), e.crown, [0, Y - 0.035, 0.029], 1, [0.16, 0, 0]),
    );
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2,
        x = Math.sin(a) * 0.176,
        z = -Math.cos(a) * 0.176;
      out.push(
        paint(cone(0.055, 0.12, 12), e.crown, [x, Y + 0.085 - z * 0.16, 0.047 + z], [1, 1, 1], [0.16, 0, 0]),
        paint(ball(0.022, 10, 8), i % 2 ? '#ff4d6d' : '#4fc3ff', [x * 1.02, Y + 0.15 - z * 0.16, 0.055 + z]),
      );
    }
  }
  if (e.laurel)
    for (const s of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const a = s * (0.32 + i * 0.36),
          p = on(a, 0.42 - i * 0.012, R + 0.03);
        out.push(paint(ball(0.044, 10, 8), e.laurel, p, [0.5, 1.15, 0.28], [-0.35 * Math.cos(a), -a, s * 0.95]));
      }
  if (e.bow) {
    const p = on(0.62, 0.92, R + 0.035);
    for (const s of [-1, 1])
      out.push(
        paint(cone(0.072, 0.125, 14), e.bow, [p[0] + s * 0.066, p[1] - s * 0.024, p[2]], [1, 1, 0.55], [0, 0, (s * Math.PI) / 2 - 0.35]),
      );
    out.push(
      paint(ball(0.034, 12, 9), e.bow, p, [1, 1, 0.85]),
      ...[-1, 1].map(s =>
        paint(pill(0.018, 0.05, 8), e.bow!, [p[0] + s * 0.028, p[1] - 0.052, p[2] - 0.004], [1, 1, 0.5], [0, 0, s * 0.42]),
      ),
    );
  }
  if (e.flower) {
    const p = on(0.78, 0.72, R + 0.03),
      n = new THREE.Vector3(...p).normalize(),
      q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n),
      v = new THREE.Vector3(),
      turn = new THREE.Euler();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      v.set(Math.cos(a) * 0.052, Math.sin(a) * 0.052, 0).applyQuaternion(q);
      turn.setFromQuaternion(q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a)));
      out.push(paint(ball(1, 11, 8), e.flower, [p[0] + v.x, p[1] + v.y, p[2] + v.z], [0.044, 0.031, 0.015], [turn.x, turn.y, turn.z]));
    }
    v.copy(n).multiplyScalar(0.012);
    out.push(paint(ball(0.027, 11, 8), '#ffd23e', [p[0] + v.x, p[1] + v.y, p[2] + v.z]));
  }
  if (e.visor)
    out.push(
      paint(new THREE.CylinderGeometry(R + 0.028, R + 0.03, 0.066, 34, 1, true), e.visor, [0, 0.1, 0.008], [1, 1, 0.99], [0.16, 0, 0]),
      paint(
        new THREE.CylinderGeometry(R + 0.018, R + 0.02, 0.064, 34, 1, true).scale(-1, 1, 1),
        e.visor,
        [0, 0.1, 0.008],
        [1, 1, 0.99],
        [0.16, 0, 0],
      ),
      paint(tube(0.18, 0.19, 0.018, 30), e.visor, [0, 0.09, -0.235], [1.08, 1, 0.98], [0.2, 0, 0]),
      paint(ring(R + 0.029, 0.007, Math.PI * 2, 34).rotateX(Math.PI / 2), '#ffffff', [0, 0.132, 0.014], [1, 1, 0.99], [0.16, 0, 0]),
    );
  if (e.bucket)
    out.push(
      paint(
        turned(
          [
            [0.001, 0.345],
            [0.13, 0.342],
            [0.212, 0.318],
            [0.256, 0.235],
            [0.285, 0.13],
            [0.292, 0.112],
          ].reverse() as [number, number][],
          32,
        ),
        e.bucket,
        [0, 0, 0.014],
        1,
        [0.12, 0, 0],
      ),
      paint(
        turned(
          [
            [0.372, 0.04],
            [0.33, 0.078],
            [0.288, 0.122],
          ],
          32,
        ),
        e.bucket,
        [0, 0, 0.014],
        1,
        [0.12, 0, 0],
      ),
      paint(
        turned(
          [
            [0.372, 0.04],
            [0.33, 0.076],
            [0.27, 0.118],
          ],
          32,
        ).scale(-1, 1, 1),
        new THREE.Color(e.bucket).multiplyScalar(0.7),
        [0, 0, 0.014],
        1,
        [0.12, 0, 0],
      ),
      paint(ring(0.372, 0.0085, Math.PI * 2, 34).rotateX(Math.PI / 2), e.bucket, [0, 0.04, 0.019], 1, [0.12, 0, 0]),
    );
  if (e.beret)
    out.push(
      paint(
        ring(R - 0.004, 0.022, Math.PI * 2, 32).rotateX(Math.PI / 2),
        new THREE.Color(e.beret).multiplyScalar(0.8),
        [0, 0.12, 0.03],
        1,
        [0.26, 0, -0.14],
      ),
      paint(ball(1, 28, 16), e.beret, [0.035, 0.175, 0.045], [0.31, 0.135, 0.295], [0.24, 0, -0.2]),
      paint(pill(0.011, 0.03, 7), e.beret, [0.062, 0.318, 0.06], 1, [0, 0, -0.2]),
    );
  if (e.ears) {
    out.push(paint(ring(R + 0.03, 0.013, Math.PI, 28), '#2a2e3b', [0, 0.012, 0.03]));
    for (const s of [-1, 1])
      out.push(
        paint(cone(0.082, 0.15, 14), e.ears, [s * 0.165, 0.292, 0.03], [1, 1, 0.5], [0, 0, -s * 0.42]),
        paint(cone(0.05, 0.1, 12), '#ffb6c9', [s * 0.163, 0.283, -0.0], [1, 1, 0.42], [0.06, 0, -s * 0.42]),
      );
  }
  if (e.cowboy) {
    const dark = new THREE.Color(e.cowboy).multiplyScalar(0.55),
      brim = tube(0.4, 0.4, 0.022, 36),
      p = brim.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 0.4;
      p.setY(i, p.getY(i) + 0.1 * x * x);
    }
    brim.computeVertexNormals();
    out.push(
      paint(brim, e.cowboy, [0, 0.112, 0.01], [1.02, 1, 0.98], [0.08, 0, 0]),
      paint(
        turned(
          [
            [0.268, 0.1],
            [0.255, 0.18],
            [0.226, 0.27],
            [0.19, 0.335],
            [0.12, 0.35],
            [0.001, 0.318],
          ],
          30,
        ),
        e.cowboy,
        [0, 0, 0.012],
        [1, 1, 0.98],
        [0.08, 0, 0],
      ),
      paint(ring(0.266, 0.016, Math.PI * 2, 32).rotateX(Math.PI / 2), dark, [0, 0.134, 0.02], [1, 1.4, 0.98], [0.08, 0, 0]),
      paint(ball(0.026, 10, 8), '#ffd23e', [0, 0.158, -0.252], [1, 1, 0.45]),
    );
  }
  if (e.chef) {
    out.push(paint(tube(0.236, 0.244, 0.13, 32), e.chef, [0, 0.175, 0.03], 1, [0.14, 0, 0]));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      out.push(
        tint(
          paint(ball(0.115, 13, 10), e.chef, [Math.sin(a) * 0.155, 0.305 - Math.cos(a) * 0.022, 0.05 + Math.cos(a) * 0.15], [1, 0.92, 1]),
          (_x, y) => 0.86 + 0.14 * Math.min(1, Math.max(0, (y - 0.22) / 0.12)),
        ),
      );
    }
    out.push(paint(ball(0.16, 16, 11), e.chef, [0, 0.355, 0.052], [1, 0.72, 1]));
  }
  if (e.tiara) {
    out.push(paint(ring(0.236, 0.011, Math.PI, 30).rotateX(-Math.PI / 2), e.tiara, [0, 0.168, 0], 1, [0.16, 0, 0]));
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.3,
        h = 0.1 - Math.abs(i) * 0.018,
        x = Math.sin(a) * 0.236,
        z = -Math.cos(a) * 0.236,
        y = 0.168 - z * 0.16 + h * 0.36;
      out.push(
        paint(cone(0.026, h, 10), e.tiara, [x, y, z], [1, 1, 0.55], [0.1, -a, 0]),
        paint(ball(i ? 0.014 : 0.024, 10, 8), i % 2 ? '#8fe3ff' : '#ff5c9a', [x * 1.03, y + (i ? h * 0.42 : -0.006), z * 1.045]),
      );
    }
  }
  if (e.loveglasses) {
    const s2 = new THREE.Shape(),
      r = 0.062;
    s2.moveTo(0, -r);
    s2.bezierCurveTo(-r * 1.8, r * 0.2, -r * 0.85, r * 1.35, 0, r * 0.42);
    s2.bezierCurveTo(r * 0.85, r * 1.35, r * 1.8, r * 0.2, 0, -r);
    for (const s of [-1, 1]) {
      const p = on(s * 0.39, 0.09, R + 0.018),
        turn: V3 = [0, Math.PI - s * 0.38, 0];
      out.push(
        paint(cut(s2, 0.012, 0.008), e.loveglasses, p, 1.12, turn),
        paint(cut(s2, 0.012, 0.004), '#4a1030', [p[0], p[1], p[2]], [0.86, 0.86, 1.9], turn),
        paint(box(0.014, 0.018, 0.19, 0.006, 1), e.loveglasses, [s * 0.24, 0.03, -0.08], 1, [0, s * 0.16, 0]),
      );
    }
    out.push(paint(box(0.06, 0.016, 0.014, 0.006, 1), e.loveglasses, on(0, 0.13, R + 0.026)));
  }
  if (e.glasses) {
    for (const s of [-1, 1]) {
      const p = on(s * 0.41, 0.09, R + 0.024);
      out.push(
        paint(ring(0.066, 0.009, Math.PI * 2, 26), e.glasses, p, 1, [0, -s * 0.38, 0]),
        paint(box(0.012, 0.012, 0.2, 0.005, 1), e.glasses, [s * 0.232, 0.03, -0.09], 1, [0, s * 0.18, 0]),
      );
    }
    out.push(paint(box(0.055, 0.012, 0.012, 0.005, 1), e.glasses, on(0, 0.12, R + 0.03)));
  }
  if (e.shades) {
    for (const s of [-1, 1]) {
      const p = on(s * 0.38, 0.08, R + 0.014);
      out.push(
        paint(ball(0.083, 20, 12), e.shades, p, [1.02, 0.78, 0.34], [0, -s * 0.38, 0]),
        paint(box(0.014, 0.022, 0.19, 0.006, 1), INK, [s * 0.24, 0.03, -0.08], 1, [0, s * 0.16, 0]),
      );
    }
    out.push(paint(box(0.06, 0.02, 0.016, 0.006, 1), INK, on(0, 0.13, R + 0.022)));
  }
  if (e.moustache)
    for (const s of [-1, 1]) {
      out.push(
        paint(pill(0.031, 0.07, 10), e.moustache, on(s * 0.17, -0.31, R + 0.016), [1, 1, 0.8], [0, 0, Math.PI / 2 + s * 0.42]),
        paint(ball(0.022, 10, 8), e.moustache, on(s * 0.36, -0.34, R + 0.014)),
      );
    }
  if (e.beard) {
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.235;
      out.push(paint(ball(0.088, 11, 7), e.beard, on(a, -0.72 + 0.045 * i * i * 0.42, R - 0.012), [1, 1.1, 0.8]));
    }
    for (const [x, y, z, r] of [
      [0, -0.27, -0.13, 0.1],
      [-0.08, -0.25, -0.12, 0.085],
      [0.08, -0.25, -0.12, 0.085],
      [0, -0.33, -0.1, 0.07],
    ] as const)
      out.push(paint(ball(r, 12, 8), e.beard, [x, y, z]));
    for (const s of [-1, 1])
      out.push(paint(pill(0.03, 0.06, 10), e.beard, on(s * 0.17, -0.3, R + 0.012), 1, [0, 0, Math.PI / 2 + s * 0.35]));
  }
  return out;
}
