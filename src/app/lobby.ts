// The lobby: opening one, coming in, what is shown behind it, and leaving it again.
import type { Side } from '../core/constants.ts';
import { FEET, HELP } from '../core/help.ts';
import { Club, STRANGERS } from './club.ts';
import type { Result } from './store.ts';
import { PLACES, type PlaceId } from '../render/places.ts';
import type { RoomView } from '../net/meeting.ts';
import { RIVALS, type Rival } from '../roster.ts';
import { dayOf } from '../profile.ts';
import { THANKS } from './save.ts';
import { later, look, petOf, read, write } from '../wardrobe.ts';
import type { Game } from '../game.ts';

/** Seconds in which the winner of a match enjoys it behind the lobby, before the next two warm up there. */
const PARTY = 4.5;

export class Lobby {
  private readonly game: Game;
  private friends = new Map<string, Rival>();
  /** Who is on the other side, and in the stands who the two are, as the meeting place calls them. */
  facing: [string, string] = ['', ''];
  /** What is shown behind the lobby, the last match that was celebrated there, and whether this player likes to sit in the stands. */
  lounged = '';
  private danced = -1;
  seat = false;

  constructor(game: Game) {
    this.game = game;
  }

  /** The duel, while a match against somebody else is on the screen. */
  get duel() {
    return this.game.ui.get().mode === 'friend' ? (this.game.club?.duel ?? null) : null;
  }

  /** The same help for both: only how late their swipes arrive is each player's own. */
  even() {
    return { feet: FEET.some, ease: HELP.normal.ease, lag: this.game.saved.lag, style: true };
  }
  opponent(name: string, code: string, purple = false): Rival {
    const o = read(code).outfit,
      id = `friend:${name}:${write(o)}${purple ? '!' : ''}`;
    let f = this.friends.get(id);
    if (!f) {
      if (this.friends.size > 60) this.friends.clear();
      f = {
        ...RIVALS[0]!,
        id,
        name,
        short: name,
        job: '',
        says: '',
        tip: '',
        won: 'Good game!',
        lost: 'Good game!',
        color: '#8b4fe0',
        look: look(o, purple),
      };
      this.friends.set(id, f);
    }
    return f;
  }

  /** The choice between a lobby and somebody unknown. */
  toOnline() {
    if (!this.game.online) return;
    this.game.sound.click(this.game.club ? 'no' : 'yes');
    this.game.deeper();
    this.part();
    if (this.game.ui.get().mode !== 'demo') this.game.demo();
    this.game.ui.set({ screen: 'online', panel: null });
  }

  /** Opens a lobby, or goes into the one of a friend. */
  enterLobby(code: string | null = null) {
    this.game.sound.click();
    this.join('lobby', code);
  }
  findAnybody() {
    if (!STRANGERS) return;
    this.game.sound.click();
    this.join('random', null);
  }
  private join(kind: 'lobby' | 'random', code: string | null) {
    if (!this.game.online) return;
    this.part();
    const c: Club = (this.game.club = new Club(
      kind,
      code,
      this.game.saved.name,
      () => this.game.card,
      {
        start: o => this.game.bout.startOnline(o),
        held: why => this.game.bout.heldUp(why),
        news: () => {
          if (this.game.club === c) {
            this.game.ui.set({ club: c.now });
            this.game.company.greet();
            this.game.stands.fans();
            this.honour();
            this.inControl();
            this.lounge();
          }
        },
        said: l => {
          if (this.game.stands.words.length > 2) this.game.stands.words.shift();
          this.game.stands.words.push(l);
        },
        thrown: (from, what) => this.game.stands.land(from, what),
        seen: (by, m) => {
          const s = this.game.show;
          if (!s || s.go < 0 || document.hidden) return;
          const was = s.m.phase;
          s.hear(by, m);
          if (s.m.phase === 'over' && was !== 'over') this.game.stands.overAt = this.game.t;
        },
        swapped: (foe, was) => {
          if (this.game.club === c) this.game.bout.swapped(foe?.name ?? null, was);
        },
        finish: s => {
          if (this.game.ui.get().mode !== 'friend') return;
          this.game.match.score[0] = s[0];
          this.game.match.score[1] = s[1];
          c.over(s);
          this.game.results.finish();
        },
        emoted: (from, what) => this.game.chatter.emoted(from, what),
        nofriend: () => this.game.ui.set({ met: { text: "That didn't work. Each of you can have up to 50 friends", ok: false } }),
      },
      () => (this.game.saved.pals ? this.game.saved.desk : ''),
    ));
    if (c.code) this.address(c.code);
    this.seat = false;
    this.danced = -1;
    this.lounged = '';
    this.game.ui.set({ screen: 'lobby', club: c.now });
  }

  /** Everybody meets in the lobby again. */
  home(result: Result | null = null) {
    this.game.club?.wears();
    this.game.demo();
    this.game.ui.set({ screen: 'lobby', result });
    this.honour();
    this.lounge();
  }
  furnish(o: { title?: string; arena?: string; to?: number }) {
    this.game.sound.click('soft');
    this.game.club?.furnish(o);
  }

  /** Hands the lobby to somebody else in it. */
  handOver(who: string) {
    this.game.sound.click('yes');
    this.game.club?.handOver(who);
  }
  /** Who was in control when this player last looked. */
  private held = '';
  private inControl() {
    const r = this.game.club?.room;
    if (!r) {
      this.held = '';
      return;
    }
    if (this.held && this.held !== r.host && r.host === r.you) {
      this.game.sound.click('yes');
      this.game.ui.set({ met: { text: "You're in control of the lobby now", ok: true } });
    }
    this.held = r.host;
  }

  /** Respect for the other player of the last match. */
  respect() {
    const r = this.game.club?.room;
    if (!r?.last) return;
    this.game.sound.click('yes');
    this.game.club!.respect(r.last.n);
  }
  /** Books the Respect that others have given, once each. The meeting place tells it again until this phone has said that it is saved. */
  private honour() {
    const c = this.game.club,
      u = this.game.ui.get(),
      { saved } = this.game;
    if (!c?.room?.thanks.length || (u.mode === 'friend' && u.screen === 'play')) return;
    const today = dayOf(new Date());
    this.game.sync();
    for (const t of c.room.thanks) {
      const book = saved.respect;
      if (!book.ids.includes(t.id)) {
        if (book.day !== today) Object.assign(book, { day: today, n: 0 });
        const coins = this.game.me.honoured(book.n);
        if (coins) book.n++;
        book.ids = [...book.ids, t.id].slice(-THANKS);
        this.game.save();
        this.game.sound.goal();
        this.game.ui.set({ met: { text: `${t.name || 'They'} gave you Respect!${coins ? ` +${coins} coins` : ''}`, ok: true } });
      }
      c.took(t.id);
    }
  }

  /** Where the next match of a lobby is played: where its host wants it, or somewhere else every time. The same place on all phones. */
  place(r: RoomView): PlaceId {
    if (Object.hasOwn(PLACES, r.arena)) return r.arena as PlaceId;
    const all = Object.keys(PLACES) as PlaceId[];
    return all[((r.pair + (r.last?.n ?? 0)) * 2) % all.length]!;
  }

  /** Behind the lobby, and behind the card of a random opponent: the arena, and on the court the two who play next. Whoever has just won is celebrated first. */
  private lounge() {
    const c = this.game.club,
      r = c?.room;
    if (!c || !r || (c.kind === 'random' && !c.foe) || this.game.ui.get().screen !== 'lobby' || this.game.ui.get().mode !== 'demo') return;
    const at = this.place(r),
      mine = r.people.length > 1 && r.people[1]!.id === c.now.you,
      [a, b] = mine ? [r.people[1], r.people[0]] : r.people,
      dark = later(a, b),
      is = `${at} ${dark} ${a?.id}${a?.look}${a?.hand} ${b?.id}${b?.look}${b?.hand}`;
    this.facing = [a?.id ?? '', b?.id ?? ''];
    if (is !== this.lounged) {
      this.lounged = is;
      this.game.world.go(at);
      this.game.sound.arena(PLACES[at].arena);
      const me = a?.id === c.now.you;
      this.game.world.setPlayer(
        0,
        look(me ? this.game.outfit : read(a?.look ?? '').outfit, !!a && a.id === dark),
        me ? this.game.hand : (a?.hand ?? 1),
        petOf(me ? this.game.outfit : read(a?.look ?? '').outfit),
      );
      if (b) this.game.world.setPlayer(1, this.opponent(b.name, b.look, b.id === dark).look, b.hand, petOf(read(b.look).outfit));
    }
    const l = r.last,
      n = l?.n ?? 0;
    if (this.danced < 0) this.danced = n;
    if (n === this.danced || !l) return;
    this.danced = n;
    const side = a?.id === l.won ? 0 : b?.id === l.won ? 1 : -1;
    if (side < 0) return;
    const w = this.game.world.cast[side as Side],
      o = this.game.world.cast[side ? 0 : 1];
    this.game.still = true;
    if (w) this.game.world.joy(side as Side, PARTY);
    o?.play('wave', 2.4);
    o?.feel('happy', 2.6);
    this.game.world.confetti();
    this.game.sound.cheer(0.7);
    this.game.later(PARTY * 1000, () => {
      if (this.game.ui.get().mode === 'demo') this.game.still = false;
    });
  }

  /** The code stays in the address, so that a reload leads back into the lobby. */
  address(code: string | null) {
    const u = new URL(location.href);
    if (code) u.searchParams.set('with', code);
    else u.searchParams.delete('with');
    history.replaceState(history.state, '', u);
  }

  /** Leaves for good: the place in the line is free. */
  part() {
    if (!this.game.club) return;
    this.game.pals.withdraw();
    this.game.company.greeted.clear();
    this.game.club.leave();
    this.game.club = null;
    this.address(null);
    this.game.ui.set({ club: null, wait: null, met: null });
    this.game.stands.fans();
  }
  another() {
    this.game.sound.click();
    this.game.demo();
    this.game.ui.set({ screen: 'lobby' });
    this.game.club?.another();
  }

  /** Back to the others, after a match or while waiting for its beginning. The place in the line stays. */
  toLobby() {
    this.game.sound.click();
    this.game.club?.duel?.hold('lobby');
    this.game.club?.willing(false);
    this.home();
  }
  rename(name: string) {
    this.game.saved.name = name.trim().slice(0, 14);
    this.game.save();
    this.game.club?.rename(this.game.saved.name);
  }
  chat(what: number | string) {
    this.game.club?.chat(what);
  }
  async invite(): Promise<'shared' | 'copied' | 'no'> {
    const url = this.game.club?.now.link;
    if (!url) return 'no';
    this.game.sound.click();
    if (navigator.share && matchMedia('(pointer: coarse)').matches)
      try {
        await navigator.share({ title: 'Paddle Champs', text: "Fancy some table tennis on our phones? I'm waiting here:", url });
        return 'shared';
      } catch (e) {
        if ((e as Error).name === 'AbortError') return 'no';
      }
    try {
      await navigator.clipboard.writeText(url);
      return 'copied';
    } catch {
      return 'no';
    }
  }
}
