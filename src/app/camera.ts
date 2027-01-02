// Where the camera stands outside of a match: in front of the title, at somebody's side after a win, or before the player in the locker.
// During a match the camera belongs to render/stage.ts.
import type { Side } from '../core/constants.ts';
import { lerp } from '../core/math.ts';
import type { Controls } from '../input/controls.ts';
import type { World } from '../render/world.ts';
import type { Part } from '../wardrobe.ts';
import type { Ui } from './store.ts';

type P3 = [number, number, number];
/** k: 0 is the camera of the match, 1 this one. */
interface Shot {
  k: number;
  pos: P3;
  look: P3;
  fov: number;
}
const START = (): Shot => ({ k: 1, pos: [0, 2.5, 4], look: [-1.1, 0.75, -0.3], fov: 44 });
/** What the camera goes for in the locker: the middle of it, how high it is and how wide, in metres. Without an entry it is the whole player. */
const NEAR: Partial<Record<Part, readonly [number, number, number]>> = {
  head: [1.12, 0.95, 0.95],
  face: [1.05, 0.82, 0.9],
  hair: [1.08, 0.95, 0.95],
  neck: [0.92, 1.05, 1],
  shirt: [0.78, 1.18, 1],
  bottom: [0.46, 1.1, 1],
  feet: [0.3, 0.85, 0.95],
  racket: [0.86, 1.2, 1.25],
  pet: [0.45, 1.5, 1.75],
  dance: [0.86, 2.2, 1.6],
};

export class Camera {
  private want = START();
  private cam = START();
  /** The next picture is taken from the new place at once, without a way there. */
  cut = true;
  /** What is being chosen in the locker, and so looked at from near. */
  page: Part | null = null;

  private readonly world: World;
  private readonly controls: Controls;
  constructor(world: World, controls: Controls) {
    this.world = world;
    this.controls = controls;
  }

  /** Where the camera wants to be on this screen. */
  update(dt: number, u: Pick<Ui, 'screen' | 'result' | 'tale'>, t: number, hand: number) {
    const w = this.want;
    const to = (k: number, pos: P3, look: P3, fov: number) => {
      w.k = k;
      w.pos = pos;
      w.look = look;
      w.fov = fov;
    };
    // A story has the camera of an opponent's page, and the ceremony that of a win.
    const at = u.screen !== 'story' ? u.screen : u.tale?.kind === 'crown' ? 'result' : 'versus',
      lost = at === 'result' && u.screen !== 'story' && !!u.result && !u.result.won;
    // Upright: who it is about in the upper half, the buttons below, where the thumb is.
    if (this.controls.tall && at !== 'play' && at !== 'grip' && at !== 'watch' && at !== 'speed') {
      if (at === 'versus') to(1, [0.12, 1.55, 0.95], [0, 0.4, -1.95], 52);
      else if (at === 'locker') this.mirror(to, hand);
      else if (at === 'result') {
        const s = lost ? 1 : 0,
          p = this.world.playerAt(s as Side),
          f = s ? -1 : 1;
        to(1, [p.x + 0.2 * f, 1.55, p.z - 2.9 * f], [p.x, 0.4, p.z], 52);
      } else if (at === 'lobby' || at === 'online')
        to(1, [1.3 + Math.sin(t * 0.13) * 0.45, 2.3 + Math.sin(t * 0.09) * 0.15, 5.75], [0.1, -0.5, 0], 56);
      else to(1, [Math.sin(t * 0.11) * 0.7, 5.6 + Math.sin(t * 0.07) * 0.2, 5.5], [0, 0.5, 0.35], 56);
    } else if (at === 'boot' || at === 'age' || at === 'title' || at === 'lobby' || at === 'online')
      to(1, [Math.sin(t * 0.11) * 0.8 - 0.35, 2.55 + Math.sin(t * 0.07) * 0.15, 4.35], [-1.35, 0.78, -0.35], 42);
    else if (at === 'tour') to(1, [Math.sin(t * 0.09) * 0.7, 4.6, 5.2], [0, 0.6, -0.6], 44);
    else if (at === 'versus') to(1, [0.3, 1.42, 0.02], [-0.74, 0.92, -1.95], 39);
    else if (at === 'locker') this.mirror(to, hand);
    else if (at === 'result') {
      const s = lost ? 1 : 0,
        p = this.world.playerAt(s as Side),
        f = s ? -1 : 1;
      to(1, [p.x + 0.35 * f, 1.42, p.z - 1.95 * f], [p.x + 0.72 * f, 0.94, p.z], 41);
    } else to(0, w.pos, w.look, 44);
    const c = this.cam,
      e = this.cut ? 1 : 1 - Math.exp(-dt * 4.2);
    this.cut = false;
    c.k = Math.abs(w.k - c.k) < 0.002 ? w.k : lerp(c.k, w.k, e);
    for (const i of [0, 1, 2] as const) {
      c.pos[i] = lerp(c.pos[i], w.pos[i], e);
      c.look[i] = lerp(c.look[i], w.look[i], e);
    }
    c.fov = lerp(c.fov, w.fov, e);
    this.world.shot(c.k, c.pos, c.look, c.fov);
  }
  /** The locker: the player in the part of the picture that the shelf leaves free, as near as its page needs. The numbers are those of styles/shapes.css. */
  private mirror(to: (k: number, pos: P3, look: P3, fov: number) => void, hand: number) {
    const { width: w, height: h, tall } = this.controls,
      p = this.world.playerAt(0),
      [y, size, wide] = (this.page && NEAR[this.page]) || [0.7, 1.72, 1.3],
      u = Math.min((0.0106 * w) / h, 0.006);
    const top = tall ? 17 * u : 0.05,
      low = (tall ? 1 - Math.min(112 * u, 0.58) : 0.95) - 17 * u,
      high = Math.max(size / (low - top), tall ? 0 : wide / Math.max(0.3, w / h - 1.04)),
      fov = 46;
    const x = p.x + (this.page === 'pet' && !tall ? 0.24 * hand : 0); // the wide picture has room for both of them
    to(
      1,
      [x, 1.1, p.z + high / 2 / Math.tan((fov * Math.PI) / 360)],
      [x - (tall ? 0 : 0.52 * high), y - (0.5 - (top + low) / 2) * high, p.z],
      fov,
    );
  }
}
