// A match against a friend. Nothing may stop it on one phone only: whatever halts it goes through the duel, so that both stop.
import { writing } from './keyboard.ts';
import type { Side } from '../core/constants.ts';
import { Match } from '../core/match.ts';
import type { Wait } from './store.ts';
import { stayAwake } from '../input/controls.ts';
import { PLACES } from '../render/places.ts';
import type { Why } from '../net/duel.ts';
import type { RoomView } from '../net/meeting.ts';
import { idOf, later, look, petOf, read } from '../wardrobe.ts';
import type { Game } from '../game.ts';

/** Online: seconds in which a short break of the line is only noted on the court. After that the match asks both to get ready again. */
const SHORT = 5;
/** Seconds without a word after which it is worth telling that somebody cannot be heard. */
const UNHEARD = 3;

export class Bout {
  private readonly game: Game;
  gripping = false;
  regrip = 0;
  private why: Why | null = null;
  private worn = '';
  /** When a short break began. */
  private haltedAt = -1;

  constructor(game: Game) {
    this.game = game;
  }

  beginOnline() {
    const c = this.game.club;
    if (!c?.foe) return this.game.lobby.toLobby();
    this.game.clear();
    void stayAwake(true);
    this.game.world.stage.room(false);
    this.game.commentary.stats = { perfect: 0, hits: 0, longest: 0, smashes: 0, fastest: 0, off: [] };
    this.game.commentary.hinted = this.game.coach.nudged = 0;
    this.game.lesson = null;
    this.game.run = null;
    this.game.endless.stop1 = null;
    this.game.brains = [];
    this.game.world.spot(null);
    this.game.world.fitting = null;
    this.game.coach.spotX = 0;
    this.game.camera.cut = true;
    this.game.me.begin();
    this.game.results.booked = null;
    this.game.rewards.news.length = this.game.rewards.titles.length = 0;
    this.hall(c.room);
    this.game.lobby.facing = [c.now.you, c.foe.id];
    this.game.stands.quiet();
    this.game.world.wear(1);
    this.game.world.you = this.game.sound.you = 0;
    this.game.world.arena.score(0, 0);
    this.game.still = true;
    this.game.controls.playing = false;
    this.regrip = 0;
    this.why = null;
    this.haltedAt = -1;
    this.game.match = new Match({ help: [this.game.lobby.even(), {}], hands: [this.game.hand, 1] });
    this.dress(true);
    this.game.world.rest();
    this.game.ui.set({
      screen: 'grip',
      centring: false,
      zone: null,
      mode: 'friend',
      score: [0, 0],
      server: null,
      rally: 0,
      run: null,
      point: null,
      panel: null,
      result: null,
      call: null,
      banner: null,
      hint: null,
      moves: this.game.controls.moves,
      lesson: null,
      wait: 'grip',
      note: null,
      trip: 0,
      quick: null,
      tray: false,
      quips: [null, null],
      earned: null,
    });
    this.game.idle.begin();
    this.game.stands.fans();
    c.willing();
  }
  hall(r: RoomView | null) {
    const at = r ? this.game.lobby.place(r) : 'hall';
    this.game.world.go(at);
    this.game.sound.arena(PLACES[at].arena);
  }

  /** Puts both players on the court, the other one with their racket and in their hand. */
  private dress(fresh = false) {
    const c = this.game.club,
      o = c?.duel?.other,
      [a, b] = c?.room?.people ?? [],
      dark = later(a, b),
      me = look(this.game.outfit, !!dark && dark === c?.now.you),
      name = c?.foe?.name ?? this.game.rival.short,
      hand = o?.hand ?? 1,
      r = this.game.lobby.opponent(name, o?.look ?? c?.foe?.look ?? 'hero', !!dark && dark === c?.foe?.id),
      id = r.id + hand,
      rank = read(o?.look ?? '').level,
      plate = idOf(read(o?.look ?? c?.foe?.look ?? '').outfit, 'plate'),
      u = this.game.ui.get();
    if (rank !== u.rank || plate !== u.plate) this.game.ui.set({ rank, plate });
    if (fresh || this.game.world.cast[0]!.look !== me) this.game.world.setPlayer(0, me, this.game.hand, this.game.pet);
    if (!fresh && id === this.worn) return;
    this.worn = id;
    this.game.rival = r;
    this.game.world.setPlayer(1, r.look, hand, petOf(read(o?.look ?? c?.foe?.look ?? '').outfit));
    this.game.world.cast[1]!.play('none', 0);
    this.game.ui.set({ rival: r });
  }

  /** Both are ready: here we go, from the score on which both agree. */
  startOnline(o: { n: number; score: [number, number]; server: Side; to: number }): Match {
    this.game.clear();
    this.dress();
    const d = this.game.club!.duel!,
      m = (this.game.match = new Match({
        first: o.server,
        to: o.to,
        help: [this.game.lobby.even(), {}],
        hands: [this.game.hand, d.other?.hand ?? 1],
      }));
    m.score[0] = o.score[0];
    m.score[1] = o.score[1];
    this.game.still = false;
    this.why = null;
    this.game.acc = 0;
    this.game.idle.begin();
    this.game.controls.playing = true;
    this.game.world.arena.score(o.score[0], o.score[1]);
    this.game.club!.begun(o.score, o.n, o.to);
    this.haltedAt = -1;
    this.game.buzz(20);
    this.game.ui.set({
      screen: 'play',
      panel: null,
      wait: null,
      note: null,
      score: o.score,
      server: o.server,
      rally: 0,
      point: m.gamePoint,
      banner: null,
      call: null,
      hint: null,
    });
    this.game.commentary.banner(
      o.score[0] + o.score[1] ? 'Carry on!' : 'Go!',
      o.server === 0 ? 'You serve' : `${this.game.rival.short} serves`,
      'white',
    );
    return m;
  }

  /** Everything stands still until both are ready again. If only the line has stuttered, the picture just stops and goes on by itself. */
  heldUp(why: Why) {
    const u = this.game.ui.get();
    if (u.mode !== 'friend' || this.game.match.phase === 'over') return;
    this.game.clear();
    this.why = why;
    if (u.screen !== 'play' || u.panel || (why !== 'silent' && why !== 'sync')) return this.freeze();
    if (this.haltedAt < 0) this.haltedAt = this.game.t;
    this.halt();
    this.game.ui.set({ quick: null, tray: false });
  }
  private halt() {
    this.game.still = true;
    this.game.controls.playing = false;
    this.game.sound.wind(false);
    this.game.match.unwind(0);
    this.game.ui.set({ call: null, hint: null, banner: null, zone: null });
  }
  private freeze() {
    this.halt();
    this.haltedAt = -1;
    this.regrip = 0;
    this.game.ui.set({ screen: 'grip', centring: false, note: null, wait: this.reason() });
  }

  /** Whether the other player can be heard at all. */
  private get heard() {
    const d = this.game.club?.duel;
    return !!d?.other && d.silence < UNHEARD;
  }

  /** What keeps the match from going on. */
  private reason(): Wait {
    const c = this.game.club,
      d = c?.duel,
      heard = this.heard,
      mine = this.gripping || !d?.mine ? 'grip' : 'them';
    if (!c || !d) return 'grip';
    if (d.gap) return 'version';
    if (!heard && c.state === 'offline') return 'line';
    if (d.away) return d.doing === 'away' || c.foe?.apart ? 'apart' : 'pause';
    if (d.elsewhere && heard && mine === 'them') return 'lobby';
    if (d.other) return heard ? mine : c.foe?.apart ? 'apart' : 'theirline';
    return !c.foe?.here || this.why ? 'theirline' : mine;
  }

  /** The pause button, or the phone was put away. Whoever comes back from another app gets ready at once; a pause that was tapped lasts until "Continue". */
  holdOnline() {
    const u = this.game.ui.get();
    if ((u.screen !== 'play' && u.screen !== 'grip') || u.panel === 'pause' || (u.screen === 'play' && this.game.match.phase === 'over'))
      return;
    this.game.club?.duel?.hold(document.hidden ? 'away' : 'pause');
    this.game.clear();
    this.freeze();
    if (!document.hidden) this.game.ui.set({ panel: 'pause' });
  }

  /** Once per picture while online: gets this player ready whenever that is what the match waits for. */
  keepUp(dt: number) {
    const c = this.game.club!,
      u = this.game.ui.get(),
      d = c.duel;
    d?.be(u.mode !== 'friend' ? 'lobby' : document.hidden ? 'away' : u.panel ? 'pause' : null);
    if (document.hidden && u.screen === 'grip') return;
    c.beat();
    if (this.game.show) return this.game.stands.look();
    // Whoever likes to watch is taken along to the next match, but not while they are writing.
    if (this.game.lobby.seat && u.screen === 'lobby' && !u.panel && c.place > 0 && c.state === 'open' && c.room?.started && !writing())
      return this.game.stands.watch(true);
    if (u.mode !== 'friend' || !d) return;
    if (u.screen === 'play') {
      const ms = Math.max(10, Math.round(d.trip * 100) * 10);
      if (ms !== u.trip || c.way !== u.way) this.game.ui.set({ trip: ms, way: c.way });
      // A short break: as soon as they are heard again, play goes on.
      if (this.haltedAt < 0 || d.playing || u.panel) return;
      if (d.away || d.gap || !d.other || this.game.t - this.haltedAt > SHORT) return this.freeze();
      const note = !this.heard && c.state === 'offline' ? 'No connection. Hang on…' : `Waiting for ${this.game.rival.short}…`;
      if (note !== u.note && this.game.t - this.haltedAt > 0.3) this.game.ui.set({ note });
      if (d.silence < 1.2) d.ready();
      return;
    }
    if (u.screen !== 'grip') return;
    const wait = this.reason();
    if (wait !== u.wait) this.game.ui.set({ wait });
    if (u.panel || d.gap || !this.heard || d.mine || d.away || d.playing || this.gripping) return;
    if ((this.regrip -= dt) > 0) return;
    this.regrip = 1;
    this.dress();
    this.gripping = true;
    this.game.controls.thumb.clear();
    this.game.later(850, () => this.game.controls.recenter());
    const go = (tries: number) => {
      if (tries > 0 && this.game.controls.moves === 'tilt' && !this.game.controls.tilt.ready)
        return this.game.later(60, () => go(tries - 1));
      this.gripping = false;
      this.game.club?.duel?.ready();
    };
    this.game.later(1350, () => go(15));
  }

  /** Nothing has moved for a while: the line is dialled again and both begin anew, with the score they agree on. */
  reconnect() {
    this.game.sound.click();
    this.game.club?.renew();
  }

  /** Somebody else is opposite now, or nobody. */
  swapped(foe: string | null, was: string | null) {
    if (this.game.show) {
      if (foe && this.game.match.phase !== 'over') this.game.stands.comeBack();
      return;
    } // after the end of a match look() brings everybody back
    const u = this.game.ui.get(),
      playing = u.mode === 'friend' && (u.screen === 'grip' || (u.screen === 'play' && this.game.match.phase !== 'over'));
    if (playing) {
      this.game.lobby.home();
      if (was) this.game.commentary.banner(`${was} left`, foe ? `Next: ${foe}` : '', 'white');
    } else if (foe && (u.screen === 'lobby' || u.screen === 'locker')) {
      this.game.sound.click('yes');
      this.game.buzz([30, 60, 30]);
    }
  }
}
