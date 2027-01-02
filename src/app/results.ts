// The end of a match or a run: booked the moment it is fixed, shown a little later. And the pretend adverts.
import type { Side } from '../core/constants.ts';
import { TO } from '../core/match.ts';
import { PRETEND } from './ads.ts';
import type { Result } from './store.ts';
import { stayAwake } from '../input/controls.ts';
import { kmh } from '../profile.ts';
import { RIVALS, starsFor, type Rival } from '../roster.ts';
import type { Game } from '../game.ts';

export class Results {
  private readonly game: Game;
  /** Closes an advert before its end. */
  private shut: () => void = () => {};
  /** What the match or run that is just over has brought. Empty while it is going on. */
  booked: (Pick<Result, 'run' | 'haul' | 'won' | 'mode' | 'stars' | 'newStars' | 'unlocked' | 'racket'> & { crown: boolean }) | null = null;

  constructor(game: Game) {
    this.game = game;
  }

  /** One more ball? Only ever asked when there is an advert to watch for it. */
  async second(yes: boolean) {
    if (this.game.ui.get().panel !== 'second') return;
    this.game.sound.click(yes ? 'yes' : 'no');
    if (!yes) {
      this.game.ui.set({ panel: null });
      if (this.game.run) this.finish();
      return;
    }
    this.game.ui.set({ panel: 'advert' });
    const ads = this.game.run ? this.game.ads : PRETEND,
      seen = await Promise.race([
        ads.show(),
        new Promise<boolean>(ok => {
          this.shut = () => ok(false);
        }),
      ]);
    if (this.game.ui.get().panel !== 'advert') return;
    this.game.ui.set({ panel: null });
    if (!this.game.run) return; // it was only a look at it, from the title
    if (!seen || !this.game.run.second()) return this.finish();
    this.game.endless.notes.second = 'yes';
    this.game.brains = [this.game.endless.meet(this.game.endless.stop1!)];
    this.game.ui.set({ screen: 'grip', centring: false, banner: null, run: this.game.endless.view() });
    this.game.grip(() => this.game.commentary.banner('Last ball!', 'You keep your score', 'gold'));
  }
  closeAd() {
    this.shut();
  }

  /** Shows the offer and the pretend advert without playing for it. */
  tryAd() {
    this.game.sound.click();
    this.game.ui.set({ panel: 'second' });
  }

  /** Writes it down, once, in the moment it is over. The card comes a little later, and a pause, another app or the phone itself may get in between. */
  book() {
    if (this.booked) return this.booked;
    const u = this.game.ui.get(),
      m = this.game.match,
      won = m.score[0] > m.score[1],
      mode = u.mode === 'demo' || u.mode === 'watch' ? 'match' : u.mode,
      told = this.game.rewards.news.length;
    let stars = 0,
      crown = false,
      newStars = false,
      unlocked: Rival | null = null,
      racket: Rival | null = null;
    const run = mode === 'rally' && this.game.run ? this.game.endless.file() : null;
    if (mode === 'match' && won) {
      stars = starsFor(m.score[1]);
      const had = this.game.saved.stars[this.game.rival.id] ?? 0,
        i = RIVALS.findIndex(r => r.id === this.game.rival.id);
      if (!had) {
        unlocked = RIVALS[i + 1] ?? null;
        racket = this.game.rival;
      }
      newStars = stars > had;
      this.game.saved.stars[this.game.rival.id] = Math.max(had, stars);
      if (this.game.rival.id === 'grand') {
        this.game.rewards.entitled('stars', had, stars);
        const l = this.game.me.crown();
        crown = l.length > 0;
        this.game.rewards.earn(l);
      }
    }
    if (mode !== 'lesson')
      this.game.rewards.earn(
        this.game.me.finish({ won: mode !== 'rally' && won, tour: mode === 'match', sweep: m.score[1] === 0 && m.to >= TO }),
      );
    this.game.rewards.news.length = told; // the card tells the rest
    this.booked = {
      run,
      haul: mode === 'lesson' ? null : this.game.me.haul(),
      won: (mode !== 'match' && mode !== 'friend') || won,
      mode,
      stars,
      newStars,
      unlocked,
      racket,
      crown,
    };
    this.game.save();
    return this.booked;
  }
  finish() {
    this.game.commentary.learnLag();
    const b = this.book(),
      { run } = b,
      n = this.game.commentary.stats,
      m = this.game.match,
      won = m.score[0] > m.score[1];
    this.game.clear();
    this.game.controls.playing = false;
    void stayAwake(false);
    this.game.rewards.news.length = 0;
    if (run) this.game.still = false;
    const off = n.off.length ? n.off.reduce((a, b) => a + b, 0) / n.off.length : 0;
    const result: Result = {
      ...b,
      flair: this.game.flair,
      score: [m.score[0], m.score[1]],
      perfect: n.perfect,
      hits: n.hits,
      longest: n.longest,
      smashes: n.smashes,
      fastest: kmh(n.fastest),
      timing: Math.round(off * 1000),
      titles: [...this.game.rewards.titles],
    };
    if (b.crown) {
      this.game.save();
      return this.game.tale.crown(() => this.card(result, won));
    }
    this.card(result, won);
  }
  /** The card at the end. */
  private card(result: Result, won: boolean) {
    const { run, haul, mode, stars } = result,
      // In a lobby everybody comes back to it: there it says who won and who is next.
      lobby = mode === 'friend' && this.game.club?.kind === 'lobby';
    if (run) {
      if (run.record) this.game.world.joy(0, 99);
      else this.game.world.cast[0]!.play('pump', 99);
      this.game.world.cast[0]!.feel('happy', 99);
      if (run.record) {
        this.game.world.confetti();
        this.game.sound.cheer(1);
      }
    }
    if (haul && (haul.to.n > haul.from.n || this.game.rewards.titles.length)) {
      this.game.later(900, () => this.game.sound.level());
      this.game.club?.wears();
    } else if (haul?.goals.length) this.game.later(900, () => this.game.sound.goal());
    if (lobby) {
      this.game.save();
      return this.game.lobby.home(result);
    }
    // Whatever they said or danced at the end: on the result card one of them is glad and the other one is not.
    if (mode === 'match' || mode === 'friend') {
      const w: Side = won ? 0 : 1,
        l: Side = won ? 1 : 0;
      this.game.world.joy(w, 99);
      this.game.world.cast[l]?.play('sulk', 99);
      this.game.world.cast[l]?.feel('sad', 99);
    }
    this.game.save();
    this.game.ui.set({
      screen: 'result',
      mode,
      zone: null,
      note: null,
      quick: null,
      tray: false,
      quips: [null, null],
      result,
      banner: null,
      call: null,
      hint: null,
      wait: null,
      earned: null,
    });
    if (stars) for (let i = 0; i < stars; i++) this.game.later(500 + i * 380, () => this.game.sound.star(i));
  }
}
