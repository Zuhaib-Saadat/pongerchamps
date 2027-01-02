// In the stands of a lobby: watching the match of two friends, and what those who watch throw and say. Whoever watches can never slow the players down.
import type { Side } from '../core/constants.ts';
import { clamp } from '../core/math.ts';
import type { GameEvent } from '../core/match.ts';
import { stayAwake } from '../input/controls.ts';
import { shirt } from '../render/stand.ts';
import type { Talk } from '../net/meeting.ts';
import { Watch } from '../net/watch.ts';
import { later, look, petOf, read } from '../wardrobe.ts';
import type { Game } from '../game.ts';

/** Seconds to enjoy the end of a match from the stands before the next two come in. */
const SAVOUR = 2.8;

export class Stands {
  private readonly game: Game;
  overAt = 0;
  private shown = '';
  /** What friends have written, one bubble after the other, and the bubbles on the screen that follow somebody's head. */
  words: Talk[] = [];
  private wordT = 0;
  private threwAt = 0;
  pins = new Map<HTMLElement, string | Side>();

  constructor(game: Game) {
    this.game = game;
  }

  /** Takes a seat and watches the two who play, until it is this player's turn. */
  watch(again = false) {
    const c = this.game.club;
    if (!c?.room || !c.place) return;
    this.game.lobby.seat = true;
    if (!again) this.game.sound.click();
    this.game.sound.start();
    this.game.deeper();
    this.game.clear();
    this.quiet();
    this.game.lesson = null;
    this.game.run = null;
    this.game.endless.stop1 = null;
    this.game.brains = [];
    this.game.controls.playing = false;
    void stayAwake(true);
    this.game.world.stage.room('seats');
    this.game.world.spot(null);
    this.game.world.wear(1);
    this.game.world.you = this.game.sound.you = null;
    this.game.show = new Watch();
    this.shown = '';
    c.watch(true);
    this.game.camera.cut = true;
    this.game.ui.set({
      screen: 'watch',
      mode: 'watch',
      panel: null,
      run: null,
      result: null,
      call: null,
      banner: null,
      hint: null,
      zone: null,
      lesson: null,
      wait: null,
      quick: null,
      tray: false,
      quips: [null, null],
    });
    this.enterPair();
    this.fans();
  }
  standUp() {
    this.game.sound.click('no');
    this.game.lobby.seat = false;
    this.game.lobby.home();
  }

  /** The match is over, or it is this player's turn. */
  comeBack() {
    const foe = this.game.club?.foe;
    this.game.lobby.home();
    if (!foe) return;
    this.game.sound.click('yes');
    this.game.buzz([30, 60, 30]);
    this.game.commentary.banner('Your turn!', `You're playing ${foe.name}`, 'gold');
  }

  /** The two whose turn it is walk in. */
  private enterPair() {
    const r = this.game.club!.room!,
      s = this.game.show!,
      [a, b] = r.people;
    if (!a || !b) return;
    this.game.clear();
    s.pair = r.pair;
    s.go = -1;
    this.game.still = true;
    this.game.bout.hall(r);
    this.game.lobby.facing = [a.id, b.id];
    this.game.match = s.begin({
      score: r.started ? r.score : [0, 0],
      first: r.first,
      hands: [a.hand, b.hand],
      to: r.started ? r.plays : r.to,
    });
    this.game.match.drain();
    this.robe();
    this.game.world.arena.score(this.game.match.score[0], this.game.match.score[1]);
    this.game.ui.set({
      pair: [a.name, b.name],
      score: [this.game.match.score[0], this.game.match.score[1]],
      server: null,
      rally: 0,
      point: null,
      banner: null,
      note: null,
    });
  }

  /** Their rackets are known as soon as they have begun to play. */
  private robe() {
    const [a, b] = this.game.club!.room!.people;
    if (!a || !b) return;
    const is = `${a.id}${a.look}${a.hand} ${b.id}${b.look}${b.hand}`;
    if (is === this.shown) return;
    this.shown = is;
    const dark = later(a, b);
    this.game.world.setPlayer(0, look(read(a.look).outfit, a.id === dark), a.hand, petOf(read(a.look).outfit));
    this.game.world.setPlayer(1, this.game.lobby.opponent(b.name, b.look, b.id === dark).look, b.hand, petOf(read(b.look).outfit));
    this.game.world.rest();
  }

  /** Once per picture: what the meeting place says about the match, and what to show while nothing happens. */
  look() {
    const c = this.game.club!,
      r = c.room,
      s = this.game.show!,
      m = this.game.match,
      u = this.game.ui.get(),
      over = m.phase === 'over';
    if (!r) return;
    if (c.state === 'gone' || c.state === 'full' || c.state === 'elsewhere' || r.people.length < 2) return this.standUp();
    if (over) {
      if (this.game.t - this.overAt > SAVOUR) this.comeBack();
      return;
    }
    if (!c.place) return; // it is this player's turn: swapped() has seen to it
    // What they play while one of them cannot be heard here is missed: afterwards the match is taken up again from the score.
    if (c.state === 'offline' || !r.people[0]!.here || !r.people[1]!.here) s.go = -1;
    else if (r.pair !== s.pair) return this.enterPair();
    else if (r.started && r.go !== s.go) {
      const fresh = s.go < 0 && r.score[0] + r.score[1] === 0;
      this.game.clear();
      s.go = r.go;
      const [a, b] = r.people;
      this.game.match = s.begin({ score: r.score, first: r.first, hands: [a!.hand, b!.hand], to: r.plays });
      this.robe();
      this.game.acc = 0;
      this.game.world.arena.score(r.score[0], r.score[1]);
      this.game.ui.set({ pair: [a!.name, b!.name], score: r.score, rally: 0, note: null });
      if (fresh) this.game.commentary.banner('Go!', '', 'white');
      this.game.still = false;
      return;
    }
    // The one who leads the line reports the score as well: whatever was missed is made up for.
    if (r.started && r.score[0] + r.score[1] > m.score[0] + m.score[1]) {
      m.score[0] = r.score[0];
      m.score[1] = r.score[1];
      this.game.ui.set({ score: r.score });
      this.game.world.arena.score(r.score[0], r.score[1]);
    }
    const [a, b] = r.people,
      note =
        c.state === 'offline'
          ? 'No connection. Trying again…'
          : !a!.here || !b!.here
            ? `${(a!.here ? b! : a!).name} has no connection`
            : a!.apart || b!.apart
              ? `${(a!.apart ? a! : b!).name} is in another app`
              : s.held
                ? s.held.why === 'sync'
                  ? 'One moment…'
                  : `${r.people[s.held.by]!.name} ${s.held.why === 'lobby' ? 'is in the lobby' : 'has paused'}`
                : r.started
                  ? null
                  : 'Getting ready…';
    if (note !== u.note) this.game.ui.set({ note });
    this.game.still = note !== null;
  }

  /** What happens on the court, told to somebody who is on nobody's side. */
  tell(e: GameEvent) {
    const m = this.game.match,
      u = this.game.ui.get(),
      who = (s: Side) => u.pair[s];
    switch (e.type) {
      case 'ready':
        this.game.ui.set({ server: e.server, rally: 0, point: m.gamePoint });
        break;
      case 'toss':
        if (u.server !== e.side) this.game.ui.set({ server: e.side });
        break;
      case 'hit':
        this.game.ui.set({ rally: e.rally, ...(e.shot === 'serve' ? { server: e.side } : {}) });
        break;
      case 'let':
        this.game.commentary.banner('Let', 'It touched the net', 'white');
        break;
      case 'point':
        this.game.ui.set({ score: e.score, point: null });
        this.game.sound.cheer(e.rally >= 12 || e.by === 'smash' ? 0.7 : 0.35);
        if (m.phase !== 'over')
          this.game.commentary.banner(
            e.why === 'bonk'
              ? 'Bonk!'
              : e.why === 'ace'
                ? 'Ace!'
                : e.by === 'smash'
                  ? 'Smash!'
                  : e.rally >= 15
                    ? 'What a rally!'
                    : `Point for ${who(e.winner)}`,
            e.why === 'bonk' || e.why === 'ace' || e.by === 'smash' || e.rally >= 15
              ? `Point for ${who(e.winner)}`
              : e.rally >= 5
                ? `${e.rally} shots`
                : '',
            e.winner ? 'blue' : 'orange',
          );
        break;
      case 'over':
        this.game.ui.set({ score: e.score, point: null });
        this.game.sound.cheer(1);
        this.game.commentary.banner(`${who(e.winner)} wins`, `${e.score[0]} : ${e.score[1]}`, 'gold', true);
        this.game.slow = 0.35;
        this.game.slowFor = 1;
        break;
      default:
        break;
    }
  }

  /** Friends who wait sit in the stands of every match in a lobby, on all phones. */
  fans() {
    const u = this.game.ui.get(),
      r = u.mode === 'friend' || u.mode === 'watch' ? this.game.club?.room : null;
    this.game.world.seatFriends(
      r?.kind === 'lobby'
        ? r.people
            .slice(2)
            .filter(p => p.here)
            .map(p => p.id)
        : [],
    );
    const b = u.bubble;
    if (b && typeof b.who === 'string' && !this.game.world.stand.has(b.who)) this.game.ui.set({ bubble: null });
  }
  throw(what: number) {
    const you = this.game.club?.room?.you;
    if (!you || this.game.t - this.threwAt < 0.28) return;
    this.threwAt = this.game.t;
    this.game.club!.throw(what);
    this.land(you, what);
    this.game.buzz(8);
  }
  land(from: string, what: number) {
    if (!this.game.world.stand.has(from)) return;
    this.game.world.stand.throw(from, what);
    this.game.sound.pop();
  }

  /** One bubble at a time, and just long enough to read it. */
  speak(dt: number) {
    const u = this.game.ui.get();
    if (u.mode !== 'friend' && u.mode !== 'watch') {
      this.words.length = 0;
      return;
    }
    if (u.bubble) {
      this.wordT += dt;
      if (this.wordT > (this.words.length ? 1.5 : clamp(2 + u.bubble.text.length * 0.055, 2.6, 6.5))) this.game.ui.set({ bubble: null });
      return;
    }
    const l = this.words.shift();
    if (!l) return;
    const seated = this.game.world.stand.has(l.from),
      i = this.game.club?.room?.people.findIndex(p => p.id === l.from) ?? -1;
    // Somebody who plays can write as well, between two matches. Only those in the stands need to see that here.
    const who = seated ? l.from : this.game.show && (i === 0 || i === 1) ? (i as Side) : null;
    if (who === null) return;
    this.wordT = 0;
    if (seated) this.game.world.stand.hop(l.from);
    this.game.sound.pop();
    this.game.ui.set({ bubble: { id: this.game.ids++, who, name: l.name, text: l.text, color: shirt(l.from) } });
  }
  quiet() {
    this.words.length = 0;
    if (this.game.ui.get().bubble) this.game.ui.set({ bubble: null });
  }

  /** Lets something on the screen follow somebody's head. Returns how to stop it. */
  pin(el: HTMLElement, who: string | Side) {
    this.pins.set(el, who);
    this.follow();
    return () => {
      this.pins.delete(el);
    };
  }
  /** The name of a pet stands at its feet and goes wherever the pet goes, out of the picture too. */
  tag(el: HTMLElement, side: Side) {
    this.tags.set(el, side);
    this.follow();
    return () => {
      this.tags.delete(el);
    };
  }
  private tags = new Map<HTMLElement, Side>();
  follow() {
    const { width } = this.game.controls;
    for (const [el, side] of this.tags) {
      const p = this.game.world.petFoot(side),
        half = el.offsetWidth / 2;
      // A long name moves in from the edge. A pet that is out of the picture takes its name along.
      const x = p && (p.x < -half || p.x > width + half ? p.x : clamp(p.x, half + 3, width - half - 3));
      el.style.transform = p ? `translate(${(x! - half).toFixed(1)}px, ${p.y.toFixed(1)}px)` : 'translateX(-200vmax)';
    }
    for (const [el, who] of this.pins) {
      const p = this.game.world.over(who),
        half = el.offsetWidth / 2,
        x = clamp(p.x, (Number(el.dataset.left) || 0) + half + 8, width - half - 8),
        low = Math.max(p.y, el.offsetHeight + (Number(el.dataset.top) || 0)),
        end = Number(el.dataset.end) || Infinity,
        y = Math.min(low, end);
      el.style.transform = `translate(${(x - half).toFixed(1)}px, ${(y - el.offsetHeight).toFixed(1)}px)`;
      el.classList.toggle('low', y - p.y > 12);
      if (el.dataset.end) el.style.visibility = low > end + 60 ? 'hidden' : '';
      el.style.setProperty('--tail', `${clamp(p.x - x + half, 14, half * 2 - 14).toFixed(1)}px`);
    }
  }
}
