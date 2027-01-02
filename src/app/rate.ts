// How many pictures per second a screen needs. Menus and the pause show the same 3D world as a match, but nobody has to
// hit a ball there, and every picture costs battery and heat. A match always gets everything the phone can do.
import type { Ui } from './store.ts';

/** So long everything stays at full speed after a touch or a change of screen: the camera and the cards are on their way then. */
export const LIVELY = 1.5;
/** At the start the phone shows for a while how fast it is, so that the first match has the right sharpness from its first ball. */
export const WARM = 6;
const MENU = 1000 / 30,
  PAUSE = 1000 / 12;

/** The shortest time between two pictures in milliseconds, 0 for as many as possible. `quiet` is how many seconds ago something happened. */
export function restful(u: Pick<Ui, 'screen' | 'panel' | 'mode'>, still: boolean, quiet: number, t: number): number {
  if (quiet < LIVELY || t < WARM) return 0;
  if (u.screen === 'play' || u.screen === 'watch' || u.screen === 'grip')
    return still && u.panel === 'pause' && u.mode !== 'friend' ? PAUSE : 0;
  return u.screen === 'speed' || u.screen === 'boot' || u.screen === 'story' ? 0 : MENU;
}
/** Screens come at fixed moments, so a picture that is only a hair too early counts as in time. */
export const due = (gap: number, least: number) => gap >= least - 4;

/** Watches over how many pictures are drawn and how sharp they are. */
export class Pace {
  /** Part of the full resolution, 0.5..1. */
  quality = 1;
  private lively = 0;
  private seen: Pick<Ui, 'screen' | 'panel'> = { screen: 'boot', panel: null };
  private thrifty = false;
  private slow = 0;
  private fast = 0;

  /** Somebody touches the screen: everything at full speed again. */
  touched(now: number) {
    this.lively = now;
  }
  /** Whether it is time for the next picture. */
  due(now: number, last: number, u: Pick<Ui, 'screen' | 'panel' | 'mode'>, still: boolean, t: number): boolean {
    if (u.screen !== this.seen.screen || u.panel !== this.seen.panel) {
      this.seen = u;
      this.lively = now;
    }
    const least = restful(u, still, (now - this.lively) / 1000, t);
    if (!due(now - last, least)) return false;
    this.thrifty = least > 0;
    return true;
  }
  /** Lowers the resolution when the phone cannot keep up, and raises it again when it easily can. True if it has changed. */
  judge(dt: number): boolean {
    if (this.thrifty) return false;
    if (dt > 1 / 48) this.slow++;
    else {
      this.slow = Math.max(0, this.slow - 0.6);
      this.fast++;
    }
    if (this.slow > 26 && this.quality > 0.5) {
      this.quality = Math.max(0.5, this.quality - 0.12);
      this.slow = this.fast = 0;
      return true;
    }
    if (this.fast > 1500 && this.quality < 1) {
      this.quality = Math.min(1, this.quality + 0.06);
      this.fast = 0;
      return true;
    }
    return false;
  }
}
