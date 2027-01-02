// What the screen tests look at.
import { RIVALS } from '../src/roster.ts';
const RUN = { score: 1234567, returns: 888, streak: 777, mult: 10, beaten: 99 };
/** Long names and big numbers in every corner. */
export const RICH = {
  born: { y: 1999, m: 9 },
  learned: true,
  played: 900,
  name: 'WWWWWWWWWWWWWW',
  stars: { gramps: 3, polly: 3, chip: 3, dizzy: 3, brick: 2, skye: 1 },
  runs: { easy: RUN, normal: RUN, pro: RUN },
  me: { xp: 2000000, style: 999999, own: [], seen: 1, day: { date: '', goals: [], done: [], n: {} } },
  points: 999999,
  life: { style: 9999, smash: 9999, perfect: 9999 },
};
/** Does something as soon as the phone is held straight and the match is on. */
const play = (mode: string, then = '') =>
    `g.begin('${mode}'); { const on = setInterval(() => { if (g.ui.get().screen !== 'play') return; clearInterval(on); ${then} }, 50); }`,
  /** The tray with everything there is to say, before the player's own serve. */
  tray = "g.match.server = 0; g.match.tossT = null; g.chatter.offer('start', 10); g.chatter.tray(true)",
  /** Taps a button as soon as it is there. One that never comes is a mistake, or the test would look at another screen without a word. */
  press = (what: string) =>
    `{ let n = 0; const tap = setInterval(() => { const b = [...document.querySelectorAll('#ui button')].find(b => ${what}.test(b.innerText)); if (b || ++n > 12) clearInterval(tap); if (b) b.click(); else if (n > 12) throw new Error('no button ${what.replace(/\\/g, '')}'); }, 80); }`;
export const SCREENS: Record<string, string> = {
  title: '',
  'when born?':
    "g.ui.set({ screen: 'age' }); setTimeout(() => document.querySelectorAll('.dial').forEach(d => d.children[11].click()), 80)",
  'too young': "g.panel('young')",
  learn: "g.panel('learn')",
  'how it works': `g.panel('rules'); ${press('/Stars/')}`,
  'high scores': "g.panel('scores')",
  settings: "g.panel('settings')",
  'settings, further down': "g.panel('settings'); setTimeout(() => { document.querySelector('.sets').scrollTop = 1e5; }, 80)",
  controls: "g.panel('settings'); g.panel('guide')",
  backup: "g.panel('settings'); g.panel('backup')",
  'your data': "g.panel('settings'); g.panel('data')",
  'start over?': `g.panel('data'); ${press('/Start over/')}`,
  tour: 'g.tour()',
  'Gramps in the park': 'g.tale.park(); g.tale.next()',
  ceremony: 'g.tale.crown(() => g.title())',
  'what the champion gets': 'g.tale.crown(() => g.title()); g.tale.next()',
  opponent: 'g.tour(); g.versus(g.rival)',
  'opponent with the most to say': `g.tour(); g.versus(${JSON.stringify(RIVALS.find(r => r.id === 'smashley'))})`,
  online: 'g.lobby.toOnline()',
  locker: 'g.fitting.locker()',
  pet: `g.fitting.locker(); ${press('/^Pet$/')}`,
  goals: `g.fitting.locker(); ${press('/^Goals$/')}`,
  match: play('match', 'g.match.score[0] = 22; g.match.score[1] = 21; g.ui.set({ score: [22, 21] })'),
  tray: play('match', tray),
  'moves of a champion': play('match', `g.saved.me.life.champion = 1; ${tray}; ${press('/^Moves$/')}`),
  pause: play('match', 'g.pause()'),
  'pause in a rally': play('rally', 'g.run.score = 1234567; g.ui.set({ run: g.endless.view() }); g.pause()'),
  rally: play('rally', 'Object.assign(g.run, { score: 1234567, streak: 777, mult: 10, beaten: 99 }); g.ui.set({ run: g.endless.view() })'),
  lesson: play('lesson'),
  won: play('match', "g.match.score[0] = 11; g.match.score[1] = 2; g.match.phase = 'over'; g.results.finish()"),
  lost: play('match', "g.match.score[0] = 3; g.match.score[1] = 11; g.match.phase = 'over'; g.results.finish()"),
  'run over': play(
    'rally',
    'Object.assign(g.run, { score: 1234999, longest: 999, returns: 999, best: 10, beaten: 99 }); g.results.finish()',
  ),
};
