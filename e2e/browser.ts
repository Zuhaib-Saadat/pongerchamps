// The finished game in a real browser, with a graphics chip that draws nothing, so that it runs at full speed without a real one.
// Everything that goes wrong in the page is collected, and every test ends by asking for it (`close`).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

export const URL_ = process.env.GAME ?? 'http://127.0.0.1:5199/';
const text = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
/** Somebody who has played before. */
export const KNOWN = {
  born: { y: 1996, m: 5 },
  learned: true,
  told: { park: true },
  played: 5,
  seen: { high: 9, short: 9, zone: 9, trick: 99, turn: 9, snake: 9 },
};
export const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

let browser: Promise<Browser> | undefined;
const launch = () => (browser ??= chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-gpu'] }));
export const finish = async () => {
  await (await browser)?.close();
  browser = undefined;
};

export interface Options {
  size?: [number, number];
  saved?: object;
  query?: string;
  /** The same phone as another page. */
  on?: BrowserContext;
  /** Time only goes on when told to. */
  clock?: boolean;
  /** The first question of all stays open. Otherwise a new player is born in May 1996. */
  asked?: boolean;
  before?: (p: Page) => Promise<unknown>;
  /** The game is not expected to start. */
  fails?: boolean;
}

export class Phone {
  page: Page;
  context: BrowserContext;
  errors: string[] = [];
  constructor(page: Page, context: BrowserContext) {
    this.page = page;
    this.context = context;
  }
  /** Runs in the page; `g` is the game. */
  do<T>(f: string): Promise<T> {
    return this.page.evaluate(`(async () => { const g = window.game, u = g?.ui.get(); ${f} })()`);
  }
  /** Where the player is: screen, panel, mode. */
  at(): Promise<string> {
    return this.do("return [u.screen, u.panel].filter(Boolean).join('/')");
  }
  /** What can be read. */
  read(): Promise<string> {
    return this.page.evaluate("document.getElementById('ui').innerText.replace(/\\s+/g, ' ')");
  }
  /** Taps a button by what it says. */
  async tap(what: RegExp) {
    const ok = await this.page.evaluate(
      `(() => { const b = [...document.querySelectorAll('#ui button')].find(b => ${what}.test((b.innerText || '') + ' ' + (b.getAttribute('aria-label') ?? ''))); b?.click(); return !!b; })()`,
    );
    assert.ok(ok, `no button ${what} among: ${(await this.read()).slice(0, 300)}`);
  }
  /** Milliseconds of game time, only with `clock`. */
  run(ms: number) {
    return this.page.clock.runFor(ms);
  }
  /** Waits until f says yes, in game time with `clock` and in real time without. */
  async until(f: string, secs = 20, clock = false) {
    for (let t = 0; t < secs * 1000; t += clock ? 250 : 60) {
      if (await this.do(f)) return;
      await (clock ? this.run(250) : sleep(60));
    }
    assert.fail(`never happens within ${secs} s: ${f} (now ${await this.at().catch(() => 'not started')})`);
  }
  /** Waits until something can be read. */
  async reads(what: RegExp, secs = 20) {
    let t = '';
    for (const end = Date.now() + secs * 1000; Date.now() < end; await sleep(60)) {
      t = await this.read().catch(() => '');
      if (what.test(t)) return;
    }
    assert.match(t, what);
  }
  /** As if the browser drew all letters larger, as it does inside other apps: every size of writing in the styles is multiplied. */
  async enlarge(by: number) {
    await this.page.evaluate(n => {
      const old = [...document.styleSheets],
        css = old.flatMap(s => [...s.cssRules].map(r => r.cssText)).join('\n'),
        now = document.createElement('style');
      now.textContent = css
        .replace(/(?<!--w: *)var\(--([wd])\)/g, `(${n} * var(--$1))`)
        .replace(/font-size: (\d+)px/g, (_, px) => `font-size: ${px * n}px`);
      document.head.append(now);
      for (const s of old) s.disabled = true;
      dispatchEvent(new Event('resize'));
    }, by);
  }
  audit(): Promise<string[]> {
    return this.page.evaluate('window.audit()');
  }
  async close(expected?: RegExp) {
    const bad = this.errors.filter(e => !expected?.test(e));
    await this.context.close();
    assert.deepEqual(bad, [], 'errors in the page');
  }
}

export async function open(o: Options = {}): Promise<Phone> {
  const [width, height] = o.size ?? [414, 900],
    context =
      o.on ?? (await (await launch()).newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })),
    page = await context.newPage(),
    phone = new Phone(page, context);
  page.on('pageerror', e => phone.errors.push(String(e.stack || e).slice(0, 600)));
  page.on('console', m => {
    if (m.type() === 'error' && !/ERR_|Failed to load resource|WebSocket|Blocked call to navigator.vibrate/.test(m.text()))
      phone.errors.push(m.text().slice(0, 400));
  });
  await page.addInitScript(text('./chip.js'));
  await page.addInitScript(text('./audit.js'));
  await page.addInitScript('Element.prototype.requestFullscreen = async () => {};');
  if (o.saved)
    await page.addInitScript(s => {
      if (!localStorage.getItem('pongerchamps')) localStorage.setItem('pongerchamps', s);
    }, JSON.stringify(o.saved));
  if (o.clock) await page.clock.install({ time: new Date('2027-01-05T15:00:00') });
  await o.before?.(page);
  await page.goto(URL_ + (o.query ?? ''), { waitUntil: 'commit' });
  if (o.fails) return phone;
  if (o.clock) {
    for (let i = 0; i < 600 && !(await page.evaluate("['title', 'lobby', 'age'].includes(window.game?.ui.get().screen)")); i++) {
      await page.clock.runFor(50);
      await sleep(10);
    }
  } else await phone.until("return !!g && u.screen !== 'boot'", 30);
  if (!o.asked) await page.evaluate('window.game.company.told({ y: 1996, m: 5 })');
  await page.evaluate(BOT);
  return phone;
}

/** A player that returns every ball while `bot.on`, and against friends serves in any case; and a phone that is held still. */
const BOT = `(() => {
  const g = window.game, bot = window.bot = { on: false, serves: true, pace: 0.3 }; g.sensorAsked = true; g.controls.moves = 'tilt'; g.steer = () => {};
  const was = g.controls.update.bind(g.controls); g.controls.update = (...a) => { const r = was(...a); g.controls.tilt.ready = true; return r; };
  const step = () => {
    requestAnimationFrame(step); const m = g.match, u = g.ui.get(), q = m.players[0], inc = m.incoming[0]; if (u.screen !== 'play' || u.mode === 'demo' || g.still) return;
    const hit = pace => m.swing(0, { kind: 'swipe', aim: 0, up: true, pace, curve: 0, charge: 0 });
    if ((bot.on || (bot.serves && u.mode === 'friend')) && m.phase === 'serve' && m.server === 0 && m.tossT === null && m.t > m.readyT) hit(0.4);
    if (bot.on && inc && m.receiver === 0) { m.move(0, inc.x - 0.4 * q.hand, inc.z + 0.45); if (inc.t - m.t < 0.1 && !(q.swing && m.t < q.swing.until)) hit(bot.pace); }
  };
  requestAnimationFrame(step);
})()`;
