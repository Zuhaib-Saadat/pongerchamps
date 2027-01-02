// Experience, goals, style points and titles: noted at once, told when they are in nobody's way.
import { OFF } from './calls.ts';
import type { Tone } from './store.ts';
import { MOST, PAY, further, times, type Gain, type Life } from '../profile.ts';
import { earnedBy, giftsAt } from '../wardrobe.ts';
import type { Game } from '../game.ts';

export class Rewards {
  private readonly game: Game;
  /** Style points of the last shot. */
  bonus = 0;
  news: { text: string; sub: string; tone: Tone }[] = [];
  toldAt = -9;
  titles: string[] = [];

  constructor(game: Game) {
    this.game = game;
  }

  /** Style points are told at the shot itself. Goals and levels wait until they are in nobody's way. */
  earn(l: Gain[]) {
    this.game.unsaved = true;
    for (const g of l) {
      if (g.type === 'style') {
        const c = this.game.ui.get().call,
          left = further(g.shots);
        this.bonus += g.n;
        if (c?.tone === 'violet')
          this.game.ui.set({
            call: {
              ...c,
              sub: `+${g.n} style${OFF[g.off]}${g.times > 1 && g.shots <= MOST ? `, ×${g.times}` : left && left < 5 && g.off === 'easy' ? `, ${left} more for ×${times(g.shots + left)}` : ''}`,
            },
          });
        if (g.up) this.news.push({ text: `Style points ×${g.times}!`, sub: `${g.shots} style shots`, tone: 'gold' });
      } else if (g.type === 'goal') {
        this.news.push({ text: 'Goal reached!', sub: g.goal.text, tone: 'green' });
        if (g.all) this.news.push({ text: 'All goals done!', sub: `+${g.all} coins`, tone: 'gold' });
      } else if (g.type === 'level') {
        const gifts = giftsAt(g.n);
        this.news.push({
          text: `Level ${g.n}!`,
          sub: gifts.length ? `New: ${gifts.map(i => i.name).join(', ')}` : `+${PAY.level} coins`,
          tone: 'gold',
        });
      } else this.entitled(g.of, g.was, g.n);
    }
  }

  /** Something has been done often enough for another title. */
  entitled(of: Life | 'stars', was: number, n: number) {
    if (of === 'champion') return; // there is a ceremony for it
    for (const i of earnedBy(of, was, n)) {
      this.titles.push(i.name);
      this.news.push({ text: `New title: ${i.name}`, sub: i.style ? 'You can buy it in the locker' : "It's yours now", tone: 'gold' });
    }
  }

  /** Once per picture: one after the other. In the endless rally the ball never rests, so there they take the line of the record. */
  announce() {
    if (!this.news.length || this.game.t - this.toldAt < 2.1) return;
    const u = this.game.ui.get();
    if (u.screen !== 'play' || u.panel || this.game.still || (!this.game.run && this.game.chatter.rallying)) return;
    const n = this.news.shift()!;
    this.toldAt = this.game.t;
    if (n.tone === 'gold') this.game.sound.level();
    else this.game.sound.goal();
    if (this.game.run)
      this.game.ui.set({
        run: this.game.endless.view({
          note: { id: this.game.ids++, text: n.tone === 'gold' ? n.text : n.sub.length < 27 ? `Done: ${n.sub}` : n.text, tone: n.tone },
        }),
      });
    else this.game.ui.set({ earned: { id: this.game.ids++, ...n } });
  }
}
