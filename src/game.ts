// The conductor. Runs the clock, passes the player's commands to the match, spreads what happens to graphics, sound and vibration,
// and tells the interface what to show.
import type { ArenaName } from './render/arenas.ts';
import { Tale } from './app/tale.ts';
import { Stands } from './app/stands.ts';
import { Chatter } from './app/chatter.ts';
import { Fitting } from './app/fitting.ts';
import { Coach } from './app/coach.ts';
import { Endless } from './app/endless.ts';
import { Commentary } from './app/commentary.ts';
import { Rewards } from './app/rewards.ts';
import { Results } from './app/results.ts';
import { Lobby } from './app/lobby.ts';
import { Company } from './app/company.ts';
import { Bout } from './app/bout.ts';
import { besideKeyboard } from './app/keyboard.ts';
import { Camera } from './app/camera.ts';
import { Brain, type Player as Style } from './core/brain.ts';
import { COURT, STEP, type Side } from './core/constants.ts';
import { FEET, HELP, suited } from './core/help.ts';
import { clamp } from './core/math.ts';
import { Match } from './core/match.ts';
import { HOLD, leap, tap } from './core/shots.ts';
import { Run } from './core/run.ts';
import { FLAIR, Lesson } from './app/lesson.ts';
import { Flourish } from './app/flourish.ts';
import { Twice } from './app/twice.ts';
import { Idle } from './app/idle.ts';
import { Ink } from './app/ink.ts';
import { type Club, MEET } from './app/club.ts';
import { mayMeet } from './app/age.ts';
import { OWN, breakdown, slip } from './app/errors.ts';
import { NONE, PRETEND, type Ads } from './app/ads.ts';
import { Pals } from './app/friends.ts';
import { Journal } from './app/journal.ts';
import { Meter, READY, heavy } from './app/meter.ts';
import { Pace } from './app/rate.ts';
import { KEY, LEVELS, elsewhere, load, store, type Best, type Settings } from './app/save.ts';
import { Store, UI, type Ui } from './app/store.ts';
import { sceneOf } from './audio/scene.ts';
import { Sound } from './audio/sound.ts';
import { Controls, goFullscreen, stayAwake } from './input/controls.ts';
import type { ThumbEvent } from './input/gesture.ts';
import { SPIN } from './render/ballview.ts';
import type { Look } from './render/looks.ts';
import type { PetId } from './render/pets.ts';
import { PLACES, type PlaceId } from './render/places.ts';
import { World } from './render/world.ts';
import type { Watch } from './net/watch.ts';
import { Director } from './director.ts';
import { moveOf } from './emotes.ts';
import { Profile, dayOf } from './profile.ts';
import { ROUND, Road } from './road.ts';
import { RIVALS, SECRET, isKnown, rival as findRival, type Rival } from './roster.ts';
import { idOf, look, petOf, read, write, type Outfit } from './wardrobe.ts';

const TILT = { low: [24, 18], mid: [17, 13], high: [11.5, 9] } as const;
const SWIPE = { short: 13, normal: 20, long: 32 } as const;
export class Game {
  readonly ui = new Store<Ui>(UI);
  readonly saved = load();
  /** Experience, style points and the goals of the day. Counts whatever this player does, but not in the lessons. */
  readonly me = new Profile(this.saved.me, () => dayOf(new Date()));
  /** Earned but not written down yet; and what is still to be told, one after the other. */
  unsaved = false;
  readonly world: World;
  readonly controls: Controls;
  readonly sound = new Sound();
  readonly ink: Ink;
  match = new Match({ endless: true });
  brains: Brain[] = [];
  rival: Rival = RIVALS[0]!;
  lesson: Lesson | null = null;
  /** The next lessons are about the style shots, not the basics. */
  flair = false;
  /** Watches a swipe that set off early: it may become a circle or an S. */
  flourish = new Flourish();
  private twice = new Twice();
  run: Run | null = null;
  /** Playing online: the lobby, from the moment it is opened until it is left. */
  club: Club | null = null;
  get online() {
    return MEET !== '' && mayMeet(this.saved.born);
  }
  /** In the stands: the match of two others. */
  show: Watch | null = null;
  /** Faces, phrases and moves between the points: whether the thumb is free, when the tray was opened and when something was said last. */
  idle = new Idle();
  private swallow = false;
  readonly journal = new Journal();
  trying = OWN && new URLSearchParams(location.search).has('ads');
  readonly ads: Ads = this.trying ? PRETEND : NONE;
  /** For whoever works on the difficulty: shows the journal (address with ?lab or ?ads). */
  readonly lab = this.trying || new URLSearchParams(location.search).has('lab');
  /** Address with ?speed: the game opens with its speed test, see app/meter.ts. */
  readonly speed = new URLSearchParams(location.search).has('speed');
  readonly meter = new Meter();
  /** Things to build ahead of time, one at a time, whenever nobody is waiting for the ball. */
  chores: (() => boolean)[] = [];
  choreIn = 0;
  acc = 0;
  private last = 0;
  private clock = { wall: 0, t: 0 };
  /** No steps are taken: menus, countdown, pause. */
  still = true;
  stop = 0;
  slow = 1;
  slowFor = 0;
  camera: Camera;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  ids = 1;
  t = 0;
  private fullTold = false;
  private pace = new Pace();
  faces = new Map<string, string>();
  seed = Math.floor(Math.random() * 1e9);
  /** Tests switch the drawing off to run ahead. */
  blind = false;

  // What belongs together has its own file. Everything here is what is going on right now: who plays, on which screen, and the clock.
  readonly stands = new Stands(this);
  readonly chatter = new Chatter(this);
  readonly fitting = new Fitting(this);
  readonly coach = new Coach(this);
  readonly endless = new Endless(this);
  readonly commentary = new Commentary(this);
  readonly rewards = new Rewards(this);
  readonly results = new Results(this);
  readonly tale = new Tale(this);
  readonly lobby = new Lobby(this);
  readonly company = new Company(this);
  readonly bout = new Bout(this);

  constructor(canvas: HTMLCanvasElement, box: HTMLElement, ink: HTMLCanvasElement) {
    this.world = new World(canvas);
    this.ink = new Ink(ink);
    this.controls = new Controls(box, e => this.thumb(e));
    this.camera = new Camera(this.world, this.controls);
    besideKeyboard(box);
    this.controls.onLayout = () => this.resize();
    this.controls.onInk = (x, y, s) => this.ink.add(x, y, s);
    this.controls.onPick = what => (what < 0 ? this.chatter.tray(true) : this.chatter.emote(what));
    this.apply();
    this.resize();
    addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pause();
        this.bank();
        this.sound.sleep(true);
      } else {
        this.sync();
        if (this.saved.pals && this.online) this.pals.wake(this.saved.desk);
        this.sound.sleep(false);
        this.last = performance.now();
        if (this.show) this.show.go = -1;
      }
    });
    this.world.stage.onLost = lost => this.dark(lost);
    addEventListener('pagehide', () => this.bank());
    for (const what of ['pointerdown', 'pointermove', 'wheel', 'keydown'])
      addEventListener(what, () => this.pace.touched(performance.now()), { capture: true, passive: true });
    addEventListener('storage', e => {
      if (e.key === KEY) this.sync();
    });
    addEventListener('popstate', () => {
      const u = this.ui.get();
      if (u.screen === 'age') return; // the first page: one step back is out of the game
      if (u.screen !== 'title' || u.panel) {
        this.back();
        const now = this.ui.get();
        if (now.screen !== 'title' || now.panel) this.deeper();
      }
      const c = this.club;
      this.lobby.address(c?.kind === 'lobby' ? c.code : null);
    });
    addEventListener('keydown', e => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        const u = this.ui.get();
        if (u.screen === 'play' || (u.mode === 'friend' && u.screen === 'grip')) {
          if (u.panel === 'pause') this.resume();
          else this.pause();
        }
      }
    });
  }

  async start() {
    this.demo();
    await Promise.race([this.world.warm(), new Promise(late => setTimeout(late, 10000))]); // without it only the first pictures stutter
    // The first picture takes longest. The logo stays until it is there, so that the menu answers from its first moment.
    if (!this.blind) this.paint(0, performance.now());
    this.last = performance.now();
    requestAnimationFrame(this.frame);
    this.ui.sub(() => this.pals.doing(!this.company.free));
    this.ui.set({ screen: this.speed ? 'speed' : this.saved.born ? 'title' : 'age', saved: 1 });
    performance.mark(READY);
    if (this.saved.born) this.company.arrive();
    for (const id of Object.keys(PLACES) as PlaceId[]) this.chores.push(() => this.world.prepare(id));
    this.chatter.paintStickers();
    for (const r of RIVALS)
      this.chores.push(
        () => this.world.meet(r.look),
        () => {
          if (this.faces.has(r.id + true)) return false;
          this.face(r, true);
          return true;
        },
      );
    this.choreIn = 1.2;
    addEventListener(
      'pointerdown',
      () => {
        if (this.ui.get().mode === 'demo') this.choreIn = Math.max(this.choreIn, 0.8);
      },
      true,
    ); // a tap comes first
  }
  /** Building a place takes a tenth of a second or more on a phone. In the endless rally that must not happen while the ball flies. */
  private tidy(dt: number) {
    if ((!this.chores.length && !this.unsaved) || (this.choreIn -= dt) > 0) return;
    const m = this.match,
      u = this.ui.get(),
      quiet =
        u.mode === 'demo' ||
        this.still ||
        (m.phase === 'serve' && m.tossT === null && m.server === 1 && m.t < m.readyT + 0.3) ||
        (m.phase === 'relay' && this.idle.rested(m) < 0.4);
    if (!quiet || (!this.unsaved && this.world.stage.behind)) return;
    if (this.unsaved) {
      this.bank();
      this.choreIn = 0.1;
      return;
    }
    while (this.chores.length) if (this.chores.shift()!()) break;
    this.world.stage.mark();
    this.choreIn = u.mode === 'demo' ? 0.35 : 0.12;
  }

  // ---- settings ----------------------------------------------------------------------------------------------------

  set(o: Partial<Settings>) {
    Object.assign(this.saved.settings, o);
    this.apply();
    this.save();
    if (o.hand && this.club) {
      this.lobby.lounged = '';
      this.club.wears();
    }
  }
  /** Writes to the disk. If the phone refuses, the player is told once, as soon as nothing is being played. */
  private put() {
    if (!store(this.saved) && !this.refused) {
      this.refused = true;
      this.ui.set({ unkept: true });
    }
  }
  private refused = false;
  save() {
    this.unsaved = false;
    this.put();
    this.pals.show();
    this.ui.set({ saved: this.ui.get().saved + 1 });
  }
  /** Writes down what was earned. Not while the ball flies: on some phones that takes a moment. */
  bank() {
    if (this.unsaved) {
      this.unsaved = false;
      this.put();
      this.pals.show();
    }
  }
  /** Another tab of the game has saved something. It counts in this one as well, or this one would overwrite it with what it still remembers. */
  sync() {
    if (this.unsaved || !elsewhere()) return;
    Object.assign(this.saved, load());
    this.me.me = this.saved.me;
    this.apply();
    this.fitting.changed = true;
    if (this.saved.pals && this.online) this.pals.open(this.saved.desk);
    if (this.ui.get().screen === 'age' && this.saved.born) this.ui.set({ screen: 'title' });
    if (this.ui.get().screen === 'locker') this.world.setPlayer(0, this.hero(), this.hand, this.pet);
    else this.fitting.dressed();
    this.ui.set({ saved: this.ui.get().saved + 1 });
  }
  /** The phone's back key leads out of a match, a page or a panel, not out of the game. One step in the history is enough for all of them. */
  deeper() {
    if (history.state !== 'in') history.pushState('in', '');
  }
  private lasting = false;
  /** The browser may otherwise throw everything away when the phone runs out of room. Some ask the player, so it happens in the locker and only once. */
  keepAll() {
    if (this.lasting) return;
    this.lasting = true;
    void navigator.storage
      ?.persisted?.()
      .then(is => is || navigator.storage.persist())
      .catch(() => {
        /* then the backup has to do */
      });
  }
  private apply() {
    const s = this.saved.settings,
      [side, tip] = TILT[s.tilt];
    Object.assign(this.controls.tilt.o, { side, tip });
    this.controls.thumb.o.step = SWIPE[s.swipe];
    this.sound.volumes(s.sound, s.music);
    this.world.stage.calm = s.calm;
    this.world.fx.amount = s.calm ? 0.4 : 1;
    const h = this.match.players[0].help;
    if (this.ui.get().mode === 'friend') Object.assign(h, this.lobby.even());
    else if (this.ui.get().mode !== 'demo' && !this.show) {
      h.feet = FEET[s.feet];
      h.ease = HELP[s.level].ease * (this.run && this.endless.stop1 ? this.endless.boss.ease(this.endless.stop1.n) : 1);
      h.lag = this.saved.lag;
      if (this.run && LEVELS.indexOf(s.level) < LEVELS.indexOf(this.endless.runLevel)) this.endless.runLevel = s.level;
    }
    if (s.picture !== 'auto') this.pace.quality = s.picture === 'sharp' ? 1 : 0.62;
    this.resize();
  }
  private resize() {
    if (!this.world) return;
    const { width, height } = this.controls;
    this.world.stage.size(
      width,
      height,
      this.pace.quality,
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--st')) || 0,
    );
    this.ink.size(width, height);
  }
  /** What stands on the score board. Only friends see what somebody has typed. */
  get name() {
    return this.saved.name || 'You';
  }
  get plate() {
    return idOf(this.outfit, 'plate');
  }
  get outfit(): Outfit {
    return read(this.saved.outfit).outfit;
  }
  hero(): Look {
    return look(this.outfit);
  }
  /** Who stands behind this player. */
  get pet(): PetId | null {
    return petOf(this.outfit);
  }
  /** What friends see of this player. */
  get card() {
    return { look: write(this.outfit, this.me.level), hand: this.hand, pet: this.fitting.petName };
  }
  get hand(): 1 | -1 {
    return this.saved.settings.hand === 'left' ? -1 : 1;
  }
  /** The portrait of an opponent, drawn when it is first needed. */
  face(r: Rival, known: boolean): string {
    const id = r.id + known;
    let u = this.faces.get(id);
    if (!u) {
      u = this.world.portrait(r.look, known ? r.color : '#8b97b8', known);
      this.faces.set(id, u);
    }
    return u;
  }
  unlocked(i: number) {
    return isKnown(RIVALS[i]!.id, this.saved.stars) || (OWN && new URLSearchParams(location.search).has('all'));
  }
  /** What an opponent is called on the screen. Friends always have a name. */
  called(r: Rival) {
    const i = RIVALS.findIndex(x => x.id === r.id);
    return i < 0 || this.unlocked(i) ? r.short : SECRET;
  }
  /** The record of the endless rally on the difficulty that is set. */
  get record(): Best | null {
    return this.saved.runs[this.saved.settings.level] ?? null;
  }
  get next(): Rival {
    return RIVALS.find(r => !this.saved.stars[r.id]) ?? RIVALS[7]!;
  }

  // ---- going from screen to screen ---------------------------------------------------------------------------------

  later(ms: number, f: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      f();
    }, ms);
    this.timers.add(t);
  }
  clear() {
    this.flourish.drop();
    this.twice.drop();
    if (this.ui.get().zone === 'nudge') this.ui.set({ zone: null });
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.stop = 0;
    this.slow = 1;
    this.slowFor = 0;
    this.bout.gripping = false;
  }

  /** The computer plays itself behind the menu. In a lobby it is the arena of the lobby, and the two whose turn it is. */
  demo() {
    this.clear();
    this.world.stage.room(false);
    const at = this.club?.kind === 'lobby' && this.club.room ? this.lobby.place(this.club.room) : null,
      a = this.next,
      others = RIVALS.filter(r => r !== a),
      b = others[Math.floor(Math.random() * others.length)]!;
    if (this.show) {
      this.show = null;
      this.club?.watch(false);
    }
    this.stands.quiet();
    this.bank();
    this.results.booked = null;
    this.rewards.news.length = 0;
    this.world.fitting = null;
    this.world.playerSpin(0);
    this.world.alone = false;
    this.lesson = null;
    this.run = null;
    this.world.wear(1);
    this.world.spot(null);
    this.world.teach = false;
    this.world.you = this.sound.you = null;
    this.controls.playing = false;
    void stayAwake(false);
    if (at) this.world.go(at);
    else this.world.setArena(a.arena);
    this.sound.arena(at ? PLACES[at].arena : a.arena);
    this.world.setPlayer(0, b.look);
    this.world.setPlayer(1, a.look);
    this.lobby.lounged = '';
    this.match = new Match({ endless: true });
    const calm = (r: Rival): Style => ({ ...r.style, skill: { ...r.style.skill, slip: 0.05, legs: 2, react: 0.2, read: 0.9 } });
    this.brains = [new Brain(this.match, 0, calm(b), this.seed++), new Brain(this.match, 1, calm(a), this.seed++)];
    this.still = false;
    this.camera.cut = this.ui.get().screen !== 'title';
    this.ui.set({
      mode: 'demo',
      zone: null,
      run: null,
      call: null,
      banner: null,
      hint: null,
      lesson: null,
      result: null,
      panel: null,
      point: null,
      wait: null,
      note: null,
      quips: [null, null],
      quick: null,
      tray: false,
      earned: null,
    });
    this.stands.fans();
  }
  title() {
    this.sound.click('no');
    this.lobby.part();
    this.demo();
    this.ui.set({ screen: this.saved.born ? 'title' : 'age' });
  }
  tour() {
    this.sound.click();
    this.deeper();
    if (this.tale.first()) return;
    this.ui.set({ screen: 'tour', panel: null });
  }
  back() {
    const u = this.ui.get();
    if (u.panel === 'pause') return this.resume();
    if (u.panel) return this.closePanel();
    if (u.screen === 'play' || u.screen === 'grip') return this.pause();
    if (u.screen === 'watch') return this.stands.standUp();
    if (u.screen === 'lobby' || (u.screen === 'result' && u.mode === 'friend')) return this.lobby.toOnline();
    if (u.screen === 'versus') {
      this.demo();
      this.ui.set({ screen: 'tour' });
      return;
    }
    if (u.screen === 'story') return this.tale.end();
    if (u.screen === 'locker') return this.fitting.leaveLocker();
    this.title();
  }

  /** Meets the opponent: who they are and what to watch for. */
  versus(r: Rival) {
    this.sound.click();
    this.deeper();
    this.face2face(r, r.arena);
    this.world.cast[1]!.play('wave', 2.4);
    this.world.cast[1]!.feel('happy', 2.6);
    this.ui.set({
      screen: 'versus',
      mode: 'match',
      rival: r,
      panel: null,
      banner: null,
      call: null,
      result: null,
      lesson: null,
      hint: null,
      quick: null,
      tray: false,
      quips: [null, null],
    });
  }
  /** The player and somebody else at the table, and nothing going on yet. */
  face2face(r: Rival, arena: ArenaName) {
    this.clear();
    this.rival = r;
    this.world.setArena(arena);
    this.sound.arena(arena);
    this.world.setPlayer(0, this.hero(), this.hand, this.pet);
    this.world.setPlayer(1, r.look);
    this.match = new Match({ first: 1 });
    this.brains = [];
    this.still = true;
    this.world.you = this.sound.you = 0;
    this.camera.cut = true;
    this.controls.playing = false;
  }

  /** From a tap on "Play". The first time this is also when the phone asks for its sensor. */
  async play(mode: 'match' | 'rally' | 'lesson' | 'friend', flair = false) {
    this.flair = flair;
    this.sound.click();
    this.sound.start();
    this.deeper();
    const phone = matchMedia('(pointer: coarse)').matches,
      first = phone && this.controls.moves !== 'tilt' && !this.sensorAsked;
    // Both need the tap itself, and iPhones forget it at the first pause: ask for the sensor first, then go fullscreen, without waiting in between.
    const ask = first ? this.controls.askSensor() : null,
      full = phone ? goFullscreen() : null;
    await Promise.race([full, new Promise(late => setTimeout(late, 1500))]); // some browsers never answer
    if (ask) {
      this.sensorAsked = true;
      const got = await ask;
      this.ui.set({ moves: this.controls.moves });
      if (got !== 'ok') {
        this.pending = mode;
        this.ui.set({ panel: 'sensor' });
        return;
      }
    }
    this.begin(mode);
  }
  private sensorAsked = false;
  private pending: 'match' | 'rally' | 'lesson' | 'friend' = 'match';
  async sensorAgain() {
    const got = await this.controls.askSensor();
    this.ui.set({ moves: this.controls.moves });
    if (got === 'ok') {
      this.ui.set({ panel: null });
      this.begin(this.pending);
    }
  }
  sensorSkip() {
    this.controls.useStick();
    this.ui.set({ panel: null, moves: this.controls.moves });
    this.begin(this.pending);
  }

  private begin(mode: 'match' | 'rally' | 'lesson' | 'friend') {
    if (mode === 'friend') return this.bout.beginOnline();
    this.lobby.part();
    this.clear();
    this.world.stage.room(mode === 'lesson' && 'card');
    void stayAwake(true);
    const s = this.saved.settings,
      help = {
        feet: FEET[s.feet],
        ease: HELP[s.level].ease,
        lag: this.saved.lag,
        /* not before the basics are known */ style:
          mode === 'match' || (mode === 'rally' && (this.saved.learned || this.saved.played > 0)),
      },
      first = (Math.random() < 0.5 ? 0 : 1) as Side;
    this.commentary.stats = { perfect: 0, hits: 0, longest: 0, smashes: 0, fastest: 0, off: [] };
    this.commentary.hinted = this.coach.nudged = 0;
    this.lesson = null;
    this.world.spot(null);
    this.world.teach = false;
    this.coach.spotX = 0;
    this.camera.cut = false;
    this.me.begin();
    this.results.booked = null;
    this.rewards.news.length = this.rewards.titles.length = 0;
    this.run = null;
    this.endless.stop1 = null;
    if (mode === 'rally') {
      this.endless.road = new Road(this.seed++, this.saved.played === 0);
      this.endless.stop1 = this.endless.road.stop(1);
      this.endless.runLevel = s.level;
      this.run = new Run(this.record?.score ?? 0);
      this.endless.boss = new Director(this.journal.past(s.level, this.record), this.run.goal, this.seed++);
      this.endless.notes = { from: Date.now() / 1000, push: [], falls: [], second: 'none', lost: [] };
      help.ease *= this.endless.boss.ease(1);
    }
    const r = mode === 'match' ? this.rival : (this.endless.stop1?.rival ?? findRival('gramps'));
    this.rival = r;
    if (mode !== 'match') {
      if (this.endless.stop1) {
        this.world.go(this.endless.stop1.place);
        this.sound.arena(PLACES[this.endless.stop1.place].arena);
        this.endless.ahead(3);
        this.endless.ahead(2);
      } else {
        this.world.setArena(r.arena);
        this.sound.arena(r.arena);
      }
      this.world.setPlayer(0, this.hero(), this.hand, this.pet);
      this.world.setPlayer(1, r.look);
      this.camera.cut = true;
    }
    this.match = new Match({
      help: [help, {}],
      hands: [this.hand, 1],
      ...(mode === 'match'
        ? { first }
        : mode === 'rally'
          ? { relay: true, first: 0 as Side, server: 1 as Side }
          : { endless: true, server: 1 as Side }),
    });
    this.world.wear(1);
    if (mode === 'match') this.brains = [new Brain(this.match, 1, suited(r.style, s.level), this.seed++)];
    else if (this.endless.stop1) this.brains = [this.endless.meet(this.endless.stop1)];
    else {
      this.brains = [];
      this.lesson = this.flair ? new Lesson(FLAIR) : new Lesson();
    }
    this.world.you = this.sound.you = 0;
    this.world.arena.score(0, 0);
    this.world.rest();
    this.ui.set({
      screen: 'grip',
      centring: false,
      zone: null,
      mode,
      rival: r,
      score: [0, 0],
      server: this.match.server,
      rally: 0,
      run: this.run ? this.endless.view() : null,
      point: null,
      panel: null,
      result: null,
      call: null,
      banner: null,
      hint: null,
      moves: this.controls.moves,
      lesson: null,
      quips: [null, null],
      quick: null,
      tray: false,
      earned: null,
    });
    this.idle.begin();
    this.grip(() => {
      if (this.lesson) this.coach.stepIn();
    });
  }

  // ---- the pet -----------------------------------------------------------------------------------------------------

  enter() {
    const s = this.endless.stop1!;
    this.rival = s.rival;
    this.brains = [this.endless.meet(s)];
    this.match.players[0].help.ease = HELP[this.saved.settings.level].ease * this.endless.boss.ease(s.n);
    this.sound.arena(PLACES[s.place].arena);
    this.ui.set({
      rival: s.rival,
      call: null,
      banner: {
        id: this.ids++,
        text: this.called(s.rival),
        sub: s.n > ROUND ? 'Back again, and playing better' : s.rival.trick,
        tone: 'white',
        who: s.rival,
      },
    });
  }

  /** A moment to get comfortable, then the grip is learned. The ball waits until the phone was still, but not for ever. */
  grip(then: () => void, asked = false) {
    this.still = true;
    this.controls.playing = false;
    this.controls.thumb.clear();
    this.flourish.drop();
    this.twice.drop();
    this.later(850, () => this.controls.recenter(asked));
    const go = (tries: number) => {
      if (tries > 0 && this.controls.moves === 'tilt' && !this.controls.tilt.ready) return this.later(60, () => go(tries - 1));
      this.still = false;
      this.controls.playing = true;
      this.ui.set({ screen: 'play', centring: false });
      then();
    };
    this.later(1350, () => go(15));
  }

  pause() {
    const u = this.ui.get();
    if (u.mode === 'friend') return this.bout.holdOnline();
    if ((u.screen !== 'play' && u.screen !== 'grip') || u.panel === 'pause' || u.panel === 'second' || u.panel === 'advert') return;
    this.clear();
    this.still = true;
    this.controls.playing = false;
    this.sound.wind(false);
    this.match.unwind(0);
    this.ui.set({ panel: 'pause' });
  }
  resume() {
    this.sound.click();
    void goFullscreen();
    void stayAwake(true);
    if (this.ui.get().mode === 'friend') {
      this.bout.regrip = 0;
      return this.ui.set({ panel: null });
    }
    if (this.match.phase === 'over' || this.run?.over) {
      this.still = false;
      this.ui.set({ panel: null });
      return this.results.finish();
    }
    this.ui.set({ panel: null, screen: 'grip', centring: false });
    this.grip(() => {
      if (this.lesson?.praise) this.coach.nextStep();
    });
  }
  quit() {
    // Friends stay together: only the arrow in the lobby leads out of it.
    if (this.ui.get().mode === 'friend') return this.club?.kind === 'lobby' ? this.lobby.toLobby() : this.lobby.toOnline();
    // A run that is left counts like one that is over.
    if (this.run?.over || this.run?.score) this.results.book();
    this.title();
  }
  panel(p: Ui['panel']) {
    // Nobody lets the other player wait to look at the settings: in a match against people there is only Continue and Leave.
    const u = this.ui.get();
    if (
      (p === 'settings' || p === 'guide' || p === 'backup' || p === 'data') &&
      u.mode === 'friend' &&
      (u.screen === 'play' || u.screen === 'grip')
    )
      return;
    this.sound.click('soft');
    if (p) this.deeper();
    this.under =
      (p === 'guide' || p === 'backup' || p === 'data') && u.panel === 'settings'
        ? 'settings'
        : p === 'rules' && u.panel === 'learn'
          ? 'learn'
          : null;
    this.ui.set({ panel: p });
  }
  /** The panel that comes back when this one is closed. */
  under: Ui['panel'] = null;
  closePanel() {
    this.sound.click('no');
    if (this.under) {
      const p = this.under;
      this.under = null;
      return this.ui.set({ panel: p });
    }
    this.ui.set({ panel: (this.ui.get().screen === 'play' || this.ui.get().screen === 'grip') && this.still ? 'pause' : null });
  }
  /** In the middle of a rally: everything stops until the thumb is back from the button and the phone is held still. */
  recenter() {
    const u = this.ui.get();
    if (u.screen !== 'play' || u.panel || !this.controls.playing) return;
    // Somebody else is playing on the other side: the ball goes on.
    if (u.mode === 'friend') {
      this.sound.click('soft');
      this.later(650, () => {
        this.controls.recenter(true);
        this.buzz(20);
        if (this.match.phase !== 'rally') this.commentary.banner('Centred', '', 'white');
      });
      return;
    }
    this.sound.click('soft');
    this.sound.wind(false);
    this.match.unwind(0);
    this.ui.set({ screen: 'grip', centring: true, banner: null });
    this.grip(() => {
      this.commentary.banner('Centred', '', 'white');
      this.buzz(20);
    }, true);
  }

  // ---- the thumb ---------------------------------------------------------------------------------------------------

  /** From the clock of the page to the clock of the match. */
  private when(t: number) {
    return this.clock.t + clamp(t - this.clock.wall, -0.25, 0.1) * this.slow;
  }
  buzz(p: number | number[]) {
    if (this.saved.settings.buzz)
      try {
        navigator.vibrate?.(p);
      } catch {
        /* no motor */
      }
  }

  private thumb(e: ThumbEvent) {
    const m = this.match,
      p = m.players[0];
    if (this.still || this.show || this.ui.get().mode === 'demo') return;
    // Beside the open tray a finger only closes it, and does nothing else until it is put down again.
    if (e.type === 'press') this.swallow = this.ui.get().tray;
    if (this.swallow) {
      if (e.type === 'press') this.chatter.tray(false);
      return;
    }
    const at = this.when(e.t),
      idle = this.idle,
      open = this.chatter.open;
    if (e.type === 'press') {
      idle.press(m, at, open);
      this.twice.press(at);
      if (this.twice.second && m.phase === 'rally') this.crouch(at, true);
    } else if (idle.aside(m, at, open) || (e.type === 'swing' && idle.dances(m, e.way, open))) {
      if (e.type === 'swing') this.chatter.emote(moveOf(e.way), true);
      return;
    }
    if (m.phase === 'over') return;
    const f = this.flourish;
    if (e.type === 'swing' || e.type === 'tap') this.coach.where();
    switch (e.type) {
      // The ball only goes up when the thumb rests: a quick swipe can still become something else.
      case 'hold':
        f.drop();
        if (idle.serving(m)) {
          idle.waits = true;
          this.throwUp();
        } else if (m.phase === 'rally' && !p.winding) this.crouch(at, false);
        break;
      case 'drop':
        idle.waits = false;
        m.unwind(0);
        this.sound.wind(false);
        break;
      case 'tap':
        f.drop();
        if (p.leap) {
          m.unwind(0);
          this.sound.wind(false);
        }
        if (m.phase === 'rally' && this.twice.tap(m, at, this.when(e.up))) break;
        if (m.phase !== 'serve' || (m.tossT !== null && at - m.tossT > 0.3)) m.swing(0, tap(), at);
        break;
      // Too early for the ball? Then it may become a circle or an S, and f waits for it. In time it is a shot at once.
      case 'swing': {
        const charge = p.winding ? clamp((at - p.windAt) / 0.62) : 0,
          stroke = { ...e.stroke, charge };
        this.sound.wind(false);
        if (p.leap && m.incoming[0]?.leap) m.swing(0, leap(stroke.aim), at);
        else if (!f.begin(m, stroke, at)) m.swing(0, stroke, at);
        this.ink.color = charge >= HOLD.counts ? SPIN.smash : this.commentary.tint(e.stroke.up, e.stroke.curve);
        break;
      }
      case 'refine':
        if (!f.refine(e.stroke)) m.refine(0, e.stroke);
        if (Math.abs(e.stroke.curve) > 0.3) this.ink.color = SPIN.side;
        break;
      case 'bend':
        f.bend(e.turn);
        if (f.drawing && Math.abs(e.turn) > 60) this.ink.color = SPIN.side;
        break;
      case 'shape': {
        const kind = f.shape(e.shape, this.when(e.shape.end));
        if (kind && kind !== 'plain') this.buzz(9);
        break;
      }
    }
  }

  /** Winds up for a hard shot, or for a jump: that one at once, when the thumb comes down for the second time. */
  private crouch(at: number, jump: boolean) {
    const p = this.match.players[0];
    this.match.wind(0, at, jump);
    if (p.winding) {
      this.fullTold = false;
      this.sound.wind(true);
      this.buzz(7);
    }
  }

  /** The thumb rests: up goes the ball, as soon as it may. */
  private throwUp() {
    if (this.idle.waits && this.idle.serving(this.match) && this.match.toss(0)) {
      this.idle.waits = false;
      this.buzz(6);
    }
  }

  // ---- saying something without words --------------------------------------------------------------------------------

  /** Once per picture: what was said fades, and nothing is on offer as soon as the ball moves. */
  private hush() {
    const u = this.ui.get();
    if (u.tray && this.t - this.chatter.trayAt < 8) for (const b of this.brains) b.linger(0.7);
    if ((u.quick || u.tray) && !this.chatter.talking) this.ui.set({ quick: null, tray: false });
    const q = u.quips;
    if (!q[0] && !q[1]) return;
    const play = u.mode !== 'demo' && this.chatter.rallying,
      on = ([0, 1] as const).map(s => (q[s] && !play && this.t < this.chatter.quipT[s] ? q[s] : null));
    if (on[0] !== q[0] || on[1] !== q[1]) this.ui.set({ quips: [on[0]!, on[1]!] });
  }

  // ------------------------------------------------------------------------------------------------------------------

  /** From the lean of the phone to a place on the floor. */
  private steer(dt: number) {
    const { x, y } = this.controls.lean,
      s = this.saved.settings,
      z = COURT.zReady - (y > 0 ? y * 0.5 : y * 1.05);
    if (s.style === 'steer' && this.controls.moves === 'tilt') {
      this.coach.spotX = clamp(this.coach.spotX + x * 4.4 * dt, -COURT.x, COURT.x);
      this.match.move(0, this.coach.spotX, z);
    } else this.match.move(0, x * COURT.x, z);
  }

  // ---- the clock ---------------------------------------------------------------------------------------------------

  private frame = (now: number) => {
    requestAnimationFrame(this.frame);
    if (!this.pace.due(now, this.last, this.ui.get(), this.still, this.t)) return;
    // One bad picture is no reason to stop. If all of them fail, the player has to know.
    try {
      this.turn(now);
      this.stumbles = 0;
    } catch (e) {
      slip(e);
      if (++this.stumbles > 30) this.broken();
    }
  };
  private stumbles = 0;
  /** Without graphics nobody can play on. Mostly they come back within a second. */
  private dark(lost: boolean) {
    clearTimeout(this.darkFor);
    if (!lost) return;
    this.pause();
    const wait = () => {
      this.darkFor = setTimeout(() => (document.hidden ? wait() : this.broken()), 6000);
    };
    wait();
  }
  private darkFor: ReturnType<typeof setTimeout> | undefined;
  /** The game can't go on. What has been won so far is written down first. */
  broken() {
    try {
      this.still = true;
      if (this.run?.over || this.match.phase === 'over') this.results.book();
      this.bank();
    } catch (e) {
      slip(e);
    }
    breakdown(
      'Something broke',
      this.refused ? 'Load the game again.' : 'Load the game again. Your level, stars and coins are still there.',
    );
  }
  private turn(now: number) {
    const gap = now - this.last,
      begun = performance.now(),
      dt = clamp(gap / 1000, 0, 0.1);
    this.last = now;
    this.t += dt;
    this.advance(dt, now / 1000);
    // Another size empties the picture, so that comes before it is drawn.
    if (dt > 0 && dt < 0.1 && this.saved.settings.picture === 'auto' && !this.blind && this.pace.judge(dt)) this.resize();
    if (!this.blind) this.paint(dt, now);
    const m = this.meter;
    if (m.on) {
      const r = this.world.stage.gl.info.render;
      m.add(gap, performance.now() - begun, r.calls, r.triangles);
    }
    m.touch?.drawn(performance.now());
  }

  speedTest() {
    this.sound.click();
    this.deeper();
    this.ui.set({ screen: 'speed' });
  }
  /** For the speed test: two computer players in the heaviest clothes, seen as in a match. */
  showpiece(place: PlaceId) {
    this.demo();
    this.world.go(place);
    this.sound.arena(PLACES[place].arena);
    const [me, them] = heavy();
    this.world.setPlayer(0, me!, 1, 'crab');
    this.world.setPlayer(1, them!, 1, 'parrot');
    void stayAwake(true);
  }
  /** Builds at once what is otherwise built bit by bit. Returns how many milliseconds the longest piece took. */
  async buildAll(): Promise<number> {
    let most = 0;
    const all = async () => {
      while (this.chores.length) {
        const t = performance.now();
        this.chores.shift()!();
        most = Math.max(most, performance.now() - t);
        this.world.stage.mark();
        do await new Promise(next => setTimeout(next, 20));
        while (this.world.stage.behind);
      }
    };
    await all();
    await this.chatter.studio();
    await all(); // the stickers only join the list once they can be drawn
    return most;
  }

  advance(dt: number, now: number) {
    this.controls.update(dt, now);
    this.tidy(dt);
    this.hush();
    this.rewards.announce();
    if (this.club) {
      this.bout.keepUp(dt);
      this.stands.speak(dt);
    }
    if (!this.still) {
      if (this.ui.get().mode !== 'demo' && !this.show) this.steer(dt);
      let d = dt;
      if (this.stop > 0) {
        const s = Math.min(this.stop, d);
        this.stop -= s;
        d -= s;
      }
      if (this.slowFor > 0) {
        this.slowFor -= dt;
        if (this.slowFor <= 0) this.slow = 1;
      }
      this.acc += d * this.slow;
      while (this.acc >= STEP) {
        this.acc -= STEP;
        this.tick();
      }
    }
    this.clock.wall = now;
    this.clock.t = this.match.t + this.acc;
  }
  private tick() {
    const m = this.match;
    this.world.remember(m);
    for (const b of this.brains) b.step();
    if (this.lobby.duel) this.lobby.duel.step();
    if (this.idle.waits) this.throwUp();
    this.flourish.step();
    this.twice.step();
    m.step();
    for (const e of m.drain()) {
      this.lobby.duel?.on(e);
      this.commentary.on(e);
    }
    const p = m.players[0];
    if (p.winding && p.charge >= 1 && !this.fullTold) {
      this.fullTold = true;
      this.sound.full();
      this.buzz(14);
    }
    if (this.lesson) this.coach.learn();
  }

  private paint(dt: number, now: number) {
    const m = this.match,
      w = this.world,
      p = m.players[0],
      u = this.ui.get(),
      playing = u.mode !== 'demo',
      over = u.screen === 'result';
    this.camera.update(dt, u, this.t, this.hand);
    if (this.sound.music) w.tempo = this.sound.music.bpm / 60;
    w.cue.strength =
      !playing || over
        ? 0
        : this.saved.settings.ring === 'off'
          ? 0
          : this.saved.settings.ring === 'fade'
            ? clamp(1 - m.rally / 14, 0.25, 1)
            : 1;
    w.draw(m, dt, this.acc / STEP, {
      slow: this.still ? 1 : this.stop > 0 ? 0 : this.slow,
      paused: u.panel === 'pause',
      zoom: m.gamePoint !== null && playing ? 0.7 : m.heat,
      lag: p.help.lag,
      beat: this.sound.beat,
      bare: over || u.screen === 'versus' || u.screen === 'locker' || u.screen === 'story',
    });
    w.stage.render();
    this.stands.follow();
    const drive = this.run ? (this.run.mult - 1) / 9 : 0,
      tense = m.phase === 'rally' || m.phase === 'relay' ? 0.42 + 0.58 * Math.max(m.heat, drive) : 0.34 + 0.3 * drive;
    this.sound.update(
      dt,
      playing && !this.still ? (m.gamePoint !== null ? Math.max(0.62, tense) : tense) : 0.36,
      !playing || this.still,
      sceneOf(u, m.score, m.phase === 'over' || !!this.run?.over),
    );
    const hold = this.controls.thumb.holding;
    this.ink.slow = this.flourish.drawing;
    this.ink.draw(now, this.controls, hold && p.winding ? hold : null, p.charge);
  }

  // ---- friends -----------------------------------------------------------------------------------------------------

  /** The line to this player's desk at the meeting place. Nobody has one before they have a friend. */
  readonly pals = new Pals({
    card: () => this.company.calling,
    news: () => this.ui.set({ pals: this.pals.now }),
    alone: () => {
      this.saved.pals = false;
      this.saved.desk = '';
      this.save();
      this.company.forgotten?.();
    },
  });

  // ---- lessons -----------------------------------------------------------------------------------------------------
}
