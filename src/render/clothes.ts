// Everything between neck and floor: the body, shirts, what is worn on the legs, shoes, and what hangs around the neck.
// Measured from the floor up, for somebody of average size who stands upright and looks along -z.
import * as THREE from 'three';
import type { Look } from './looks.ts';
import { ball, box, cone, paint, pill, ring, shades, tint, tube, turned } from './shape.ts';

type G = THREE.BufferGeometry;
type Pen = CanvasRenderingContext2D;
/** How far out the arms begin. */
export const shoulder = (k: Look) => (k.body === 'girl' ? 0.149 : 0.172) * k.wide;
/** How deep the body is, seen from the side. A girl's is narrower from the front only, so that ties, bags and medals still lie on it. */
const deep = (k: Look) => (k.body === 'girl' ? 0.94 : 0.88) * k.wide;
const LONG: ReadonlySet<Look['pattern']> = new Set<Look['pattern']>(['hoodie', 'tuxedo', 'zigzag']);
const scaled = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

/** The upper body from the hem to the neck: how far out it is at which height. */
const outline = (k: Look): [number, number][] =>
  k.body === 'girl'
    ? [
        ...((k.bottom && !k.long
          ? [
              [0.178, 0.462],
              [0.179, 0.5],
            ]
          : [
              [0.205, 0.462],
              [0.195, 0.5],
            ]) as [number, number][]),
        [0.165, 0.575],
        [0.161, 0.625],
        [0.167, 0.695],
        [0.15, 0.775],
        [0.102, 0.85],
        [0.053, 0.876],
        [0.001, 0.88],
      ]
    : [
        [0.2, 0.462],
        [0.204, 0.5],
        [0.206, 0.58],
        [0.196, 0.68],
        [0.17, 0.775],
        [0.115, 0.85],
        [0.06, 0.876],
        [0.001, 0.88],
      ];
/** How far out the shirt is at this height, for what lies on it. */
const out = (k: Look, y: number) => {
  const l = outline(k),
    i = Math.max(
      1,
      l.findIndex(q => q[1] >= y),
    ),
    [r0, y0] = l[i - 1]!,
    [r1, y1] = l[i]!,
    f = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
  return r0 + (r1 - r0) * f + 0.012 * Math.sin(f * Math.PI);
};
/** The upper body, turned on a lathe. Its picture is wound around it: the back is at both ends, the chest in the middle. */
export function torso(k: Look): G {
  const w = k.wide,
    g = turned(outline(k), 32, 20);
  g.scale(w, 1, deep(k));
  if (!k.belly) return g;
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const f = Math.exp(-(((p.getY(i) - 0.57) / 0.13) ** 2)) * k.belly;
    if (p.getZ(i) < 0) p.setZ(i, p.getZ(i) * (1 + 0.55 * f));
    p.setX(i, p.getX(i) * (1 + 0.16 * f));
  }
  g.computeVertexNormals();
  return g;
}

/** Cloth that hangs from the waist, seen from outside and from below. wave: how it swings in and out on its way round, from 0 at the waist to 1 at the hem. */
function hang(profile: [number, number][], color: string, k: Look, wave: ((a: number) => number) | null = null, n = 34): G[] {
  const make = (inside: boolean) => {
    const g = turned(profile, n, profile.length + 2),
      p = g.attributes.position!,
      top = Math.max(...profile.map(q => q[1])),
      low = Math.min(...profile.map(q => q[1]));
    if (wave)
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          z = p.getZ(i),
          f = 1 + (wave(Math.atan2(x, z)) * (top - p.getY(i))) / (top - low);
        p.setX(i, x * f);
        p.setZ(i, z * f);
      }
    if (inside) g.scale(-0.985, 1, 0.985);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    const q = paint(g, inside ? scaled(color, 0.6) : color, [0, 0, 0], [k.wide, 1, 0.92 * k.wide]);
    q.computeVertexNormals();
    return shades(q, !inside);
  };
  const out = make(false);
  if (wave) tint(out, (x, _y, z) => 0.9 + wave(Math.atan2(x, z)) * 1.3);
  return [out, make(true)];
}
/** Hips, and whatever hangs from them. There are always shorts under a skirt. */
export function bottoms(k: Look): G[] {
  const w = k.wide,
    girl = k.body === 'girl',
    slim = k.bottom === 'leggings',
    skirt = k.bottom === 'skirt' || k.bottom === 'pleats' || k.bottom === 'dress' || k.bottom === 'tutu',
    color = k.bottom === 'dress' ? k.shirt : k.shorts;
  const out = [
    paint(
      turned(
        girl
          ? skirt
            ? [
                [0.001, 0.318],
                [0.096, 0.32],
                [0.163, 0.355],
                [0.187, 0.43],
                [0.184, 0.5],
              ]
            : [
                [0.001, 0.318],
                [0.098, 0.32],
                [0.169, 0.355],
                [0.199, 0.425],
                [0.186, 0.5],
              ]
          : slim
            ? [
                [0.001, 0.318],
                [0.096, 0.32],
                [0.163, 0.355],
                [0.189, 0.43],
                [0.187, 0.5],
              ]
            : [
                [0.001, 0.318],
                [0.1, 0.32],
                [0.17, 0.355],
                [0.196, 0.43],
                [0.194, 0.5],
              ],
      ),
      skirt ? scaled(color, 0.78) : k.shorts,
      [0, 0, 0],
      [w, 1, 0.88 * w],
    ),
  ];
  switch (k.bottom) {
    case 'skirt':
      out.push(
        ...hang(
          [
            [0.19, 0.505],
            [0.203, 0.47],
            [0.236, 0.39],
            [0.268, 0.312],
          ],
          color,
          k,
        ),
        paint(ring(0.196, 0.0085, Math.PI * 2, 34).rotateX(Math.PI / 2), scaled(color, 0.84), [0, 0.497, 0], [w, 1, 0.92 * w]),
      );
      break;
    case 'pleats':
      out.push(
        ...hang(
          [
            [0.19, 0.505],
            [0.2, 0.475],
            [0.232, 0.395],
            [0.27, 0.318],
          ],
          color,
          k,
          a => 0.055 * Math.sign(Math.sin(a * 14)) * Math.abs(Math.sin(a * 14)) ** 0.5,
          72,
        ),
        paint(ring(0.196, 0.011, Math.PI * 2, 34).rotateX(Math.PI / 2), k.shirt2, [0, 0.497, 0], [w, 1, 0.92 * w]),
      );
      break;
    case 'dress':
      out.push(
        ...hang(
          [
            [0.184, 0.545],
            [0.2, 0.49],
            [0.236, 0.4],
            [0.286, 0.272],
          ],
          color,
          k,
          a => 0.03 * Math.sin(a * 9),
          45,
        ),
        paint(ring(0.287, 0.0095, Math.PI * 2, 48).rotateX(Math.PI / 2), k.shirt2, [0, 0.276, 0], [w, 1, 0.92 * w]),
        paint(ring(0.187, 0.012, Math.PI * 2, 34).rotateX(Math.PI / 2), k.shirt2, [0, 0.538, 0], [w, 1, 0.92 * w]),
      );
      break;
    case 'tutu':
      [
        [0.335, 0.418, 1.12, 0],
        [0.318, 0.388, 0.98, 0.7],
        [0.29, 0.36, 0.84, 1.5],
      ].forEach(([r, y, light, off]) =>
        out.push(
          ...hang(
            [
              [0.182, 0.488],
              [0.226, y! + 0.052],
              [r!, y!],
            ],
            `#${new THREE.Color(color)
              .lerp(new THREE.Color('#ffffff'), light! > 1 ? 0.28 : 0.06)
              .multiplyScalar(Math.min(1, light!))
              .getHexString()}`,
            k,
            a => 0.07 * Math.sin(a * 13 + off!),
            52,
          ),
        ),
      );
      out.push(paint(ring(0.19, 0.013, Math.PI * 2, 34).rotateX(Math.PI / 2), k.shirt2, [0, 0.492, 0], [w, 1, 0.92 * w]));
      break;
    default:
      break;
  }
  return out;
}
/** How arms and legs are coloured: what covers them, what comes after it, and where the edge is. */
export function limbs(k: Look) {
  const w = Math.sqrt(k.wide),
    girl = k.body === 'girl',
    bare = k.pattern === 'tank',
    long = LONG.has(k.pattern),
    puff = k.pattern === 'puff',
    arm = { r0: (girl ? 0.0425 : 0.05) * w, r1: girl ? 0.0355 : 0.041 };
  const sleeve = bare
    ? { colors: [k.skin, k.skin] as [string, string], split: 0.36, cuff: 0 }
    : long
      ? { colors: [k.shirt, k.shirt] as [string, string], split: 0.4, cuff: 0 }
      : puff
        ? { colors: [k.shirt, k.skin] as [string, string], split: 0.24, cuff: 0.5 }
        : { colors: [k.shirt, k.skin] as [string, string], split: 0.36, cuff: 0.42 };
  const tight = k.bottom === 'leggings',
    leg = k.long
      ? {
          r0: tight ? (girl ? 0.069 : 0.071) : 0.076,
          r1: tight ? (girl ? 0.045 : 0.05) : girl ? 0.062 : 0.068,
          colors: [k.shorts, k.shorts] as [string, string],
          split: 0.6,
          cuff: 0,
        }
      : {
          r0: girl ? 0.069 : 0.076,
          r1: girl ? 0.043 : 0.05,
          colors: [k.skin, k.socks] as [string, string],
          split: 0.6,
          cuff: k.socks === k.skin ? 0 : -0.2,
          ...(!k.bottom || k.bottom === 'shorts' ? { short: { color: k.shorts, at: girl ? 0.5 : 0.62 } } : {}),
        };
  return [{ ...arm, ...sleeve }, { ...arm, ...sleeve }, leg, { ...leg, colors: [...leg.colors] as [string, string] }];
}
/** The ends of long sleeves, at the hand. Its own space: the arm comes from +z. */
export const cuff = (k: Look): G | null =>
  LONG.has(k.pattern)
    ? paint(tube(0.05, 0.05, 0.036, 16), k.pattern === 'tuxedo' ? '#ffffff' : k.shirt2, [0, 0, 0.062], 1, [Math.PI / 2, 0, 0])
    : null;

/** One shoe, toes towards -z, the ankle in the middle. */
export function shoe(k: Look, s: number): G[] {
  const c = k.shoes,
    sole = (color: string, y = 0.022, h = 0.024) => paint(ball(1, 18, 10), color, [0, y, -0.035], [0.077, h, 0.125]),
    body = (color: string, h = 0.052) => paint(ball(1, 18, 12), color, [0, h, -0.035], [0.072, h, 0.12]);
  switch (k.feet) {
    case 'hightops':
      return [
        body(c),
        sole('#ffffff'),
        paint(tube(0.056, 0.062, 0.1, 18), c, [0, 0.112, 0.022]),
        paint(ball(1, 14, 9), '#ffffff', [0, 0.05, -0.108], [0.056, 0.036, 0.05]),
        paint(ring(0.056, 0.0075, Math.PI * 2, 18).rotateX(Math.PI / 2), '#ffffff', [0, 0.16, 0.022]),
        paint(tube(0.02, 0.02, 0.012, 14), '#ffffff', [s * 0.058, 0.118, 0.026], 1, [0, 0, Math.PI / 2]),
        ...[0, 1, 2].map(i => paint(pill(0.0055, 0.04, 6), '#ffffff', [0, 0.094 + i * 0.022, -0.052 + i * 0.012], 1, [0, 0, Math.PI / 2])),
      ];
    case 'boots':
      return [
        body(c, 0.055),
        sole('#4a3524', 0.02, 0.026),
        paint(tube(0.068, 0.06, 0.15, 18), c, [0, 0.135, 0.024]),
        paint(ring(0.066, 0.0125, Math.PI * 2, 20).rotateX(Math.PI / 2), scaled(c, 0.72), [0, 0.208, 0.024]),
        paint(tube(0.0645, 0.063, 0.015, 18), scaled(c, 0.6), [0, 0.106, 0.022]),
        paint(box(0.022, 0.022, 0.01, 0.003, 1), '#ffd23e', [0, 0.106, -0.041]),
      ];
    case 'sandals':
      return [
        paint(ball(1, 18, 10), k.skin, [0, 0.042, -0.035], [0.06, 0.036, 0.106]),
        paint(tube(0.044, 0.048, 0.06, 14), k.skin, [0, 0.075, 0.022]),
        sole(scaled(c, 0.62), 0.017, 0.021),
        paint(ring(0.056, 0.0125, Math.PI, 16), c, [0, 0.026, -0.075], [1.14, 1, 1.5]),
        paint(ring(0.049, 0.011, Math.PI * 2, 18).rotateX(Math.PI / 2), c, [0, 0.082, 0.02], [1, 1.3, 1], [0.2, 0, 0]),
      ];
    case 'ballet':
      return [
        paint(ball(1, 18, 10), k.skin, [0, 0.05, -0.025], [0.056, 0.04, 0.088]),
        paint(tube(0.044, 0.05, 0.06, 14), k.skin, [0, 0.08, 0.022]),
        paint(ball(1, 18, 10), c, [0, 0.036, -0.035], [0.068, 0.035, 0.115]),
        sole(scaled(c, 0.7), 0.012, 0.014),
        ...[-1, 1].map(j => paint(cone(0.017, 0.03, 9), k.shirt2, [j * 0.016, 0.068, -0.102], [1, 1, 0.6], [0, 0, (j * Math.PI) / 2])),
        paint(ball(0.009, 8, 6), k.shirt2, [0, 0.069, -0.105]),
      ];
    case 'bunny':
      return [
        paint(ball(1, 18, 12), c, [0, 0.056, -0.035], [0.082, 0.057, 0.128]),
        sole(scaled(c, 0.7), 0.016, 0.02),
        paint(ring(0.055, 0.019, Math.PI * 2, 18).rotateX(Math.PI / 2), '#ffffff', [0, 0.1, 0.024]),
        ...[-1, 1].flatMap(j => [
          paint(pill(0.0155, 0.055, 8), c, [j * 0.028, 0.142, -0.078], [1, 1, 0.6], [0.5, 0, -j * 0.22]),
          paint(pill(0.0085, 0.04, 6), '#ff9fbd', [j * 0.028, 0.145, -0.087], [1, 1, 0.5], [0.5, 0, -j * 0.22]),
          paint(ball(0.0095, 8, 6), '#2a1d2a', [j * 0.029, 0.075, -0.142]),
        ]),
        paint(ball(0.0115, 8, 6), '#ff7f9f', [0, 0.056, -0.162], [1.2, 0.85, 0.8]),
      ];
    default:
      return [
        body(c),
        sole('#ffffff'),
        paint(tube(0.052, 0.06, 0.05), c, [0, 0.085, 0.025]),
        ...[-1, 1].map(j =>
          paint(pill(0.0068, 0.05, 6), scaled(c, c === '#ffffff' ? 0.8 : 0.7), [j * 0.0635, 0.058, -0.022], 1, [0.95, 0, 0]),
        ),
        ...[0, 1].map(i => paint(pill(0.0052, 0.034, 6), '#ffffff', [0, 0.099 - i * 0.012, -0.05 - i * 0.022], 1, [0, 0, Math.PI / 2])),
      ];
  }
}

/** A tie that lies on the shirt, from the knot to its tip. */
function tie(k: Look): G {
  const g = new THREE.PlaneGeometry(1, 1, 2, 10).rotateY(Math.PI),
    p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const f = 0.5 - p.getY(i),
      y = 0.84 - f * 0.235,
      half = f < 0.86 ? 0.014 + (0.022 * f) / 0.86 : (0.036 * (1 - f)) / 0.14;
    p.setXYZ(
      i,
      p.getX(i) * 2 * half,
      y,
      -out(k, y) * deep(k) * (k.belly ? 1 + 0.55 * k.belly * Math.exp(-(((y - 0.57) / 0.13) ** 2)) : 1) -
        (Math.abs(p.getX(i)) < 0.1 ? 0.016 : 0.008),
    );
  }
  g.computeVertexNormals();
  return g;
}
/** Shoulders, neck, collars, and whatever is worn around the neck or on the back. */
export function dressed(k: Look): G[] {
  const e = k.extras,
    l: G[] = [],
    w = k.wide,
    at = shoulder(k),
    bow = (color: string, y: number, z: number, size = 1) => {
      for (const s of [-1, 1])
        l.push(paint(cone(0.036 * size, 0.075 * size, 12), color, [s * 0.038 * size, y, z], [1, 1, 0.6], [0, 0, (s * Math.PI) / 2]));
      l.push(paint(ball(0.018 * size), color, [0, y, z - 0.006]));
    };
  const girl = k.body === 'girl';
  l.push(paint(girl ? tube(0.052, 0.063, 0.1) : tube(0.062, 0.075, 0.1), k.skin, [0, 0.87, 0]));
  for (const s of [-1, 1])
    l.push(
      k.pattern === 'tank'
        ? paint(ball(girl ? 0.057 : 0.068, 16, 12), k.skin, [s * at, 0.782, 0], [1, 0.95, 0.95])
        : k.pattern === 'puff'
          ? paint(ball(girl ? 0.084 : 0.092, 18, 12), k.shirt, [s * (at + 0.012), 0.785, 0], [1.02, 0.94, 1])
          : paint(ball(girl ? 0.062 : 0.074, 16, 12), k.shirt, [s * at, 0.785, 0], [1, 0.95, 0.95]),
    );
  switch (k.pattern) {
    case 'puff':
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        l.push(paint(ball(0.029, 9, 7), k.shirt2, [Math.sin(a) * 0.084, 0.856, Math.cos(a) * 0.08], [1, 0.62, 1]));
      }
      break;
    case 'hoodie':
      l.push(
        paint(ring(0.1, 0.034, Math.PI * 2, 24).rotateX(Math.PI / 2), k.shirt, [0, 0.858, 0.012], [1.04, 0.9, 1], [-0.16, 0, 0]),
        paint(ball(1, 18, 12), k.shirt, [0, 0.815, 0.135 * w], [0.115, 0.085, 0.062], [0.3, 0, 0]),
        paint(ball(1, 16, 10), scaled(k.shirt, 0.62), [0, 0.868, 0.112 * w], [0.082, 0.03, 0.045], [0.35, 0, 0]),
        ...[-1, 1].flatMap(s => [
          paint(pill(0.0065, 0.07, 6), k.shirt2, [s * 0.036, 0.79, -0.145 * w], 1, [-0.32, 0, 0]),
          paint(ball(0.0105, 8, 6), k.shirt2, [s * 0.036, 0.748, -0.161 * w]),
        ]),
      );
      break;
    case 'sailor':
      l.push(paint(ring(0.09, 0.02, Math.PI * 2, 24).rotateX(Math.PI / 2), k.shirt2, [0, 0.858, 0], [1.04, 0.95, 1]));
      bow(k.shirt2, 0.768, -0.158 * w, 1.15);
      break;
    case 'tuxedo':
      bow('#20222b', 0.842, -0.118 * w);
      break;
    case 'dungarees':
      for (const s of [-1, 1]) l.push(paint(ball(0.015, 10, 8), '#ffd23e', [s * 0.066, 0.722, -0.163 * w], [1, 1, 0.5]));
      break;
    default:
      break;
  }
  if (e.bowtie) bow(e.bowtie, 0.842, -0.118 * w);
  if (e.tie) l.push(paint(box(0.036, 0.03, 0.022, 0.008, 1), e.tie, [0, 0.842, -0.114 * w]), paint(tie(k), e.tie));
  if (e.pearls)
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * Math.PI * 2,
        y = 0.836 - 0.021 * (1 - Math.cos(a)),
        r = (out(k, y) + 0.004) * w;
      l.push(paint(ball(0.0135, 9, 7), e.pearls, [Math.sin(a) * r, y, (Math.cos(a) * r * deep(k)) / w]));
    }
  if (e.scarf) {
    l.push(paint(ring(0.098, 0.04, Math.PI * 2, 26).rotateX(Math.PI / 2), e.scarf, [0, 0.862, 0], [1.05, 0.95, 1]));
    l.push(
      paint(pill(0.042, 0.17, 10), e.scarf, [-0.1, 0.76, 0.15], [1.1, 1, 0.5], [0.35, 0, -0.25]),
      paint(pill(0.038, 0.12, 10), e.scarf, [-0.02, 0.77, 0.165], [1.1, 1, 0.5], [0.35, 0, 0.15]),
    );
  }
  if (e.bag) {
    l.push(
      paint(
        ring(0.21, 0.013, Math.PI * 2, 34)
          .rotateX(Math.PI / 2)
          .scale(1.46 * w, 1, 0.92 * w),
        e.bag,
        [0, 0.635, 0],
        1,
        [0, 0, -0.86],
      ),
    );
    l.push(
      paint(box(0.19, 0.15, 0.09, 0.03), e.bag, [0.19 * w, 0.47, 0.13]),
      paint(box(0.196, 0.07, 0.1, 0.02), '#ffffff', [0.19 * w, 0.508, 0.13], [1, 0.32, 1.02]),
    );
  }
  if (e.sash) {
    // A ribbon from the shoulder to the other hip, with a golden edge and a rosette.
    const R = 0.212,
      lie = (g: G) => g.scale(1.46 * w, 1, 0.93 * w);
    for (const [g, c] of [
      [lie(new THREE.CylinderGeometry(R, R, 0.074, 40, 1, true)), e.sash],
      ...[-0.037, 0.037].map(y => [lie(ring(R, 0.0065, Math.PI * 2, 40).rotateX(Math.PI / 2)).translate(0, y, 0), '#ffcf3f'] as const),
    ] as const)
      l.push(paint(g, c, [0, 0.635, 0], 1, [0, 0, 0.86]));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      l.push(paint(ball(0.0175, 8, 6), '#ffcf3f', [-0.155 * w + Math.cos(a) * 0.034, 0.5 + Math.sin(a) * 0.034, -0.158 * w], [1, 1, 0.5]));
    }
    l.push(paint(ball(0.029, 12, 8), '#ffffff', [-0.155 * w, 0.5, -0.165 * w], [1, 1, 0.45]));
  }
  if (e.backpack) {
    const dark = scaled(e.backpack, 0.7);
    l.push(
      paint(box(0.27, 0.3, 0.13, 0.055), e.backpack, [0, 0.655, 0.225 * w]),
      paint(box(0.2, 0.13, 0.06, 0.026), dark, [0, 0.59, 0.295 * w]),
      paint(box(0.05, 0.016, 0.02, 0.005, 1), '#ffd23e', [0, 0.652, 0.327 * w]),
      paint(ring(0.034, 0.009, Math.PI, 14), dark, [0, 0.803, 0.225 * w]),
    );
    for (const s of [-1, 1])
      l.push(paint(ring(0.12, 0.0165, Math.PI * 2, 24).rotateY(Math.PI / 2), dark, [s * 0.108 * w, 0.72, 0.045 * w], [1, 1.12, 1.52 * w]));
  }
  if (e.wings)
    for (const s of [-1, 1]) {
      const c = e.wings;
      l.push(
        tint(
          paint(ball(1, 20, 12), c, [s * 0.2, 0.86, 0.2 * w], [0.215, 0.118, 0.012], [0, s * 0.3, s * 0.62]),
          (x, y) => 0.78 + 0.5 * Math.min(1, Math.hypot(x, y - 0.7) / 0.4),
        ),
        tint(
          paint(ball(1, 18, 10), c, [s * 0.155, 0.63, 0.19 * w], [0.145, 0.082, 0.011], [0, s * 0.3, -s * 0.5]),
          (x, y) => 0.78 + 0.5 * Math.min(1, Math.hypot(x, y - 0.7) / 0.4),
        ),
        paint(ball(0.021, 10, 8), '#ffffff', [s * 0.29, 0.92, 0.158 * w], [1, 1, 0.5]),
        paint(ball(0.015, 9, 7), '#ffffff', [s * 0.21, 0.6, 0.176 * w], [1, 1, 0.5]),
      );
    }
  if (e.medal) {
    l.push(
      paint(ring(0.14, 0.01, Math.PI, 24), '#e2263c', [0, 0.8, -0.115 * w], [0.75, 1.5, 1], [0.32, 0, Math.PI]),
      paint(tube(0.044, 0.044, 0.014, 24), e.medal, [0, 0.6, -0.195 * w], 1, [Math.PI / 2, 0, 0]),
    );
  }
  return l;
}

const heart = (c: Pen, x: number, y: number, r: number) => {
  c.beginPath();
  c.moveTo(x, y + r);
  c.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.8, y - r * 1.3, x, y - r * 0.4);
  c.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.7, y - r * 0.2, x, y + r);
  c.fill();
};
const star = (c: Pen, x: number, y: number, r: number, turn = 0) => {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = turn - Math.PI / 2 + (i * Math.PI) / 5,
      q = i % 2 ? r * 0.47 : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.fill();
};
/** The picture on the upper body, laid out flat. 73 from the top is where the neck begins, 110 the height of the shoulders, 219 the waist. */
export function shirt(k: Look): THREE.CanvasTexture {
  const W = 512,
    H = 256,
    cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = k.shirt;
  c.fillRect(0, 0, W, H);
  c.fillStyle = k.shirt2;
  /** The same thing all over, every second row shifted. */
  const all = (dx: number, dy: number, f: (x: number, y: number, i: number) => void) => {
    let i = 0;
    for (let y = 20, row = 0; y < H + 20; y += dy, row++)
      for (let x = row % 2 ? dx / 2 : 0; x <= W; x += dx) f(x, y, x === W ? i - W / dx : i++);
  };
  /** In the middle of the chest and in the middle of the back. */
  const twice = (f: (x: number, front: boolean) => void) => {
    f(W / 2, true);
    f(0, false);
    f(W, false);
  };
  switch (k.pattern) {
    case 'band':
      c.fillRect(0, 108, W, 40);
      c.fillStyle = k.shirt;
      c.fillRect(0, 122, W, 6);
      break;
    case 'hoops':
      for (let y = 16; y < H; y += 52) c.fillRect(0, y, W, 26);
      break;
    case 'stripes':
      for (let x = 0; x < W; x += 64) c.fillRect(x + 20, 0, 24, H);
      break;
    case 'split':
      c.fillRect(W * 0.41, 0, W * 0.18, H);
      c.fillStyle = 'rgba(30,40,20,.28)';
      c.fillRect(W * 0.4, 0, 6, H);
      c.fillRect(W * 0.59 - 1, 0, 6, H);
      c.fillStyle = '#7a5230';
      for (const y of [70, 125, 180]) {
        c.beginPath();
        c.arc(W * 0.61, y, 6, 0, 7);
        c.fill();
      }
      break;
    case 'plaid':
      c.globalAlpha = 0.55;
      for (let x = 0; x < W; x += 64) c.fillRect(x, 0, 28, H);
      for (let y = 0; y < H; y += 64) c.fillRect(0, y, W, 28);
      c.globalAlpha = 1;
      break;
    case 'vest':
      c.fillRect(0, 150, W, 26);
      c.fillRect(0, 200, W, 26);
      c.fillRect(150, 0, 26, 160);
      c.fillRect(336, 0, 26, 160);
      c.fillRect(40, 0, 26, 160);
      c.fillRect(446, 0, 26, 160);
      break;
    case 'tank': // two straps, and round cuts for neck and arms
      c.fillStyle = k.skin;
      c.fillRect(0, 0, W, 92);
      twice((x, front) => {
        c.beginPath();
        c.ellipse(x, 88, 42, front ? 38 : 22, 0, 0, 7);
        c.fill();
      });
      for (const x of [W / 4, W * 0.75]) {
        c.beginPath();
        c.ellipse(x, 88, 40, 44, 0, 0, 7);
        c.fill();
      }
      c.fillStyle = k.shirt;
      twice(x => {
        for (const s of [-1, 1]) c.fillRect(x + s * 62 - 15, 40, 30, 70);
      });
      c.fillStyle = k.shirt2;
      c.fillRect(0, 196, W, 12);
      break;
    case 'puff':
      c.fillStyle = 'rgba(255,255,255,.18)';
      c.fillRect(W / 2 - 17, 70, 34, H);
      c.fillStyle = k.shirt2;
      for (const y of [104, 138, 172, 206]) {
        c.beginPath();
        c.arc(W / 2, y, 6.5, 0, 7);
        c.fill();
      }
      break;
    case 'dots':
      all(64, 38, (x, y) => {
        c.beginPath();
        c.arc(x, y, 10.5, 0, 7);
        c.fill();
      });
      break;
    case 'hearts':
      all(73.143, 42, (x, y) => heart(c, x, y, 13));
      break;
    case 'allstar':
      all(73.143, 42, (x, y, i) => star(c, x, y, 15, i));
      break;
    case 'flowers':
      all(73.143, 42, (x, y, i) => {
        c.fillStyle = k.shirt2;
        for (let j = 0; j < 5; j++) {
          const a = i + j * 1.2566;
          c.beginPath();
          c.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 8, 6, a, 0, 7);
          c.fill();
        }
        c.fillStyle = k.shirt2 === '#ffd23e' ? '#ffffff' : '#ffd23e';
        c.beginPath();
        c.arc(x, y, 5, 0, 7);
        c.fill();
      });
      break;
    case 'zigzag':
      for (const [y, h] of [
        [92, 13],
        [128, 22],
        [168, 13],
      ] as const) {
        c.lineWidth = h;
        c.strokeStyle = k.shirt2;
        c.beginPath();
        for (let i = 0; i <= 32; i++) c.lineTo(i * 16, y + (i % 2 ? 12 : -12));
        c.stroke();
      }
      break;
    case 'jersey':
      for (const x of [W / 4, W * 0.75]) c.fillRect(x - 11, 96, 22, H);
      c.fillRect(0, 60, W, 14);
      c.font = '400 82px "Paytone One", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      twice(x => c.fillText('7', x, 146));
      break;
    case 'sailor':
      c.beginPath();
      c.moveTo(W / 2 - 92, 58);
      c.lineTo(W / 2, 134);
      c.lineTo(W / 2 + 92, 58);
      c.lineTo(W / 2 + 92, 0);
      c.lineTo(W / 2 - 92, 0);
      c.fill();
      for (const x of [0, W]) c.fillRect(x - 96, 0, 192, 130);
      c.fillRect(0, 0, W, 66);
      c.strokeStyle = k.shirt;
      c.lineWidth = 4.5;
      for (const x of [0, W]) c.strokeRect(x - 86, -10, 172, 129);
      c.beginPath();
      c.moveTo(W / 2 - 86, 50);
      c.lineTo(W / 2, 121);
      c.lineTo(W / 2 + 86, 50);
      c.stroke();
      c.fillRect(0, 202, W, 9);
      break;
    case 'hoodie':
      c.fillStyle = 'rgba(20,10,50,.2)';
      c.beginPath();
      c.moveTo(W / 2 - 34, 158);
      c.lineTo(W / 2 + 34, 158);
      c.lineTo(W / 2 + 58, 212);
      c.lineTo(W / 2 - 58, 212);
      c.fill();
      c.fillStyle = k.shirt2;
      c.fillRect(0, 222, W, 10);
      break;
    case 'dungarees': {
      c.fillStyle = k.shorts;
      const bib = (x: number) => {
        c.beginPath();
        c.roundRect(x - 54, 112, 108, 160, 9);
        c.fill();
        for (const s of [-1, 1]) c.fillRect(x + s * 38 - 10, 0, 20, 130);
      };
      c.fillRect(0, 178, W, 90);
      twice(bib);
      c.strokeStyle = 'rgba(255,255,255,.4)';
      c.lineWidth = 2.5;
      c.strokeRect(W / 2 - 25, 134, 50, 34);
      break;
    }
    case 'tuxedo':
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(W / 2 - 46, 30);
      c.lineTo(W / 2 + 46, 30);
      c.lineTo(W / 2 + 8, 196);
      c.lineTo(W / 2 - 8, 196);
      c.fill();
      c.fillStyle = k.shirt2 === '#ffffff' ? '#23242f' : k.shirt2;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(W / 2 + s * 40, 40);
        c.lineTo(W / 2 + s * 84, 104);
        c.lineTo(W / 2 + s * 58, 112);
        c.lineTo(W / 2 + s * 5, 196);
        c.closePath();
        c.fill();
      }
      c.fillStyle = '#20222b';
      for (const y of [104, 130, 156]) {
        c.beginPath();
        c.arc(W / 2, y, 4.5, 0, 7);
        c.fill();
      }
      break;
    default:
      break;
  }
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,255,255,.1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(20,10,60,.2)');
  c.fillStyle = g;
  c.fillRect(0, k.pattern === 'tank' ? 96 : 0, W, H);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
