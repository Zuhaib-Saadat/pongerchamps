// Which music belongs to what is on the screen. Asked once per picture, so no way in or out of a screen can be forgotten.
import type { Ui } from '../app/store.ts';

/** lobby: the tune of its arena, but the melody at the end of a match is heard to its end first. */
export type Scene = 'arena' | 'lobby' | 'me' | 'tour' | 'won' | 'lost' | 'run';

/** over: the match or the run on the court has been decided. */
export function sceneOf(u: Pick<Ui, 'screen' | 'mode' | 'tale'>, score: readonly [number, number], over: boolean): Scene {
  if (u.screen === 'locker') return 'me';
  if (u.screen === 'tour') return 'tour';
  if (u.screen === 'lobby') return 'lobby';
  if (u.screen === 'story') return u.tale?.kind === 'crown' ? 'won' : 'arena';
  if (u.mode === 'demo' || !(u.screen === 'result' || ((u.screen === 'play' || u.screen === 'watch') && over))) return 'arena';
  if (u.mode === 'rally') return 'run';
  return u.mode === 'lesson' || u.mode === 'watch' || score[0] > score[1] ? 'won' : 'lost';
}
