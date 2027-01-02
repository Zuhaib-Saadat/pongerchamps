// Two short scenes: Gramps in the park before the tour begins, and the ceremony for whoever has beaten everybody on it.
// Each comes by itself once. What the ceremony brings is booked with the match itself (`book` in results.ts), long before it is shown.
import type { Act } from '../render/ponger.ts';
import type { Mood } from '../render/face.ts';
import { PAY, type Gain } from '../profile.ts';
import { rival } from '../roster.ts';
import { CROWN } from '../wardrobe.ts';
import type { Game } from '../game.ts';

/** What Gramps says, and what he does with it. */
export const PARK: readonly { text: string; act: Act; len: number; mood: Mood }[] = [
  {
    text: "There you are. I've had my tea on that bench all week, just to watch you play.",
    act: 'wave',
    len: 2.2,
    mood: 'happy',
  },
  {
    text: "I've seen a lot of table tennis, and I can't tell where you'd ever stop getting better.",
    act: 'none',
    len: 0,
    mood: 'happy',
  },
  {
    text: "Beating everybody in this park is lovely, but there's a whole country out there.",
    act: 'pump',
    len: 1.6,
    mood: 'laugh',
  },
  {
    text: "So I may have signed you up for the tour already, I hope you don't mind.",
    act: 'shrug',
    len: 1.8,
    mood: 'smug',
  },
  {
    text: "I'm your first match, so go easy on me, my nap's at three.",
    act: 'bow',
    len: 1.6,
    mood: 'happy',
  },
];
/** kind, and the how manieth page of it. */
export interface TaleView {
  kind: 'park' | 'crown';
  n: number;
}

export class Tale {
  private readonly game: Game;
  private after: () => void = () => {};
  constructor(game: Game) {
    this.game = game;
  }

  /** On the way to the tour: whether there is something to see first. Whoever beat the last opponent before there was a ceremony gets it here. */
  first(): boolean {
    const s = this.game.saved;
    if ((s.stars.grand ?? 0) > 0) this.crowned();
    if (s.me.life.champion && !s.told.crown) this.crown(() => this.toTour());
    else if (!s.told.park) this.park();
    else return false;
    return true;
  }
  /** Books what the National Champion gets. Once for ever: later calls bring nothing. */
  crowned(): Gain[] {
    const l = this.game.me.crown();
    if (l.length) this.game.save();
    return l;
  }

  park() {
    this.after = () => this.toTour();
    this.game.deeper();
    this.game.face2face(rival('gramps'), 'forest');
    this.show({ kind: 'park', n: 0 });
  }
  /** then: where it goes on afterwards. */
  crown(then: () => void) {
    this.after = then;
    this.game.deeper();
    this.game.face2face(rival('grand'), 'champs');
    this.show({ kind: 'crown', n: 0 });
  }

  next() {
    const v = this.game.ui.get().tale;
    if (!v) return;
    if (v.n + 1 >= (v.kind === 'park' ? PARK.length : 2)) return this.end();
    this.game.sound.click('soft');
    this.show({ ...v, n: v.n + 1 });
  }
  /** At the end, and also for whoever has seen enough. */
  end() {
    const v = this.game.ui.get().tale;
    if (!v) return;
    this.game.saved.told = { ...this.game.saved.told, [v.kind]: true };
    this.game.save();
    this.game.sound.click();
    this.game.ui.set({ tale: null });
    this.after();
  }
  /** Everything the champion has won, all at once. */
  wearAll() {
    for (const i of CROWN) this.game.fitting.wear(i.part, i.id);
    this.end();
  }

  private toTour() {
    this.game.demo();
    this.game.ui.set({ screen: 'tour' });
  }
  private show(tale: TaleView) {
    const w = this.game.world,
      [me, other] = w.cast;
    this.game.ui.set({ screen: 'story', mode: 'demo', tale, panel: null, banner: null, call: null, hint: null, lesson: null });
    if (tale.kind === 'park') {
      const p = PARK[tale.n]!;
      other?.play(p.act, p.len);
      other?.feel(p.mood, 6);
      if (tale.n) this.game.sound.pop();
      return;
    }
    w.confetti();
    if (tale.n) {
      this.game.sound.level();
      return;
    }
    me?.play('trophy', 999);
    me?.feel('laugh', 999);
    other?.play('bow', 1.8);
    this.game.sound.cheer(1);
    this.game.buzz([20, 60, 20, 60, 60]);
    for (const t of [1600, 3400]) this.game.later(t, () => w.confetti());
  }
}
/** What the ceremony says about it. */
export const PRIZE = PAY.crown;
