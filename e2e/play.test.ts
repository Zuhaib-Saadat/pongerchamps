// Playing by oneself: every mode from beginning to end, and interruptions at the worst moments.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { KNOWN, finish, open, sleep, type Phone } from './browser.ts';

after(finish);
const begin = async (p: Phone, mode: string) => {
  await p.do(`g.begin('${mode}'); window.bot.on = true`);
  await p.until("return u.screen === 'play'", 20, true);
};
const saved = (
  p: Phone,
): Promise<{ stars: Record<string, number>; played: number; runs: Record<string, { score: number }>; me: { xp: number } }> =>
  p.page.evaluate('JSON.parse(localStorage.pongerchamps)');

test('a run counts from the moment its last ball is lost, whatever happens then', async () => {
  for (const then of ['g.pause(); g.quit()', 'g.pause(); g.resume()', 'location.reload()']) {
    const p = await open({ clock: true, saved: KNOWN });
    await begin(p, 'rally');
    await p.until('return g.run.returns >= 5', 90, true);
    await p.do('g.run.balls = 1; window.bot.on = false');
    await p.until('return g.run.over || g.run.balls <= 0', 60, true);
    const score = await p.do<number>('return g.run.score');
    assert.ok(score > 0);
    await p.do(then).catch(() => undefined);
    await sleep(300);
    const s = await saved(p);
    assert.equal(s.runs.normal?.score, score, then);
    assert.ok(s.me.xp > 0);
    await p.close();
  }
});
test('a run that is left from the pause counts, and one without a single return does not', async () => {
  const p = await open({ clock: true, saved: { ...KNOWN, runs: {} } });
  await begin(p, 'rally');
  await p.do('g.pause()');
  assert.doesNotMatch(await p.read(), /Your score still counts/);
  await p.do('g.quit()');
  assert.equal((await saved(p)).runs.normal, undefined);
  await begin(p, 'rally');
  await p.until('return g.run.returns >= 5', 90, true);
  await p.do('g.pause()');
  const score = await p.do<number>('return g.run.score');
  await sleep(200);
  await p.tap(/Your score still counts/);
  await sleep(300);
  const s = await saved(p);
  assert.equal(s.runs.normal?.score, score);
  assert.equal(s.played, 1 + ((KNOWN as { played?: number }).played ?? 0));
  assert.equal(await p.do('return g.journal.list.at(-1).end'), 'quit');
  assert.equal(await p.at(), 'title');
  // A worse one afterwards leaves the record alone.
  await p.do('g.saved.runs.normal.score = 1e6');
  await begin(p, 'rally');
  await p.until('return g.run.returns >= 2', 90, true);
  await p.do('g.pause(); g.quit()');
  assert.equal((await saved(p)).runs.normal?.score, 1e6);
  await p.close();
});
test('a won match counts from the last ball', async () => {
  for (const then of ['g.pause(); g.quit()', 'location.reload()']) {
    const p = await open({ clock: true, saved: KNOWN });
    await begin(p, 'match');
    await p.do('g.match.score[0] = 10; g.match.score[1] = 0');
    await p.until("return g.match.phase === 'over'", 240, true);
    const won = await p.do<boolean>('return g.match.score[0] > g.match.score[1]');
    await p.do(then).catch(() => undefined);
    await sleep(300);
    const s = await saved(p);
    assert.ok(s.me.xp > 0, then);
    if (won) assert.ok((s.stars.gramps ?? 0) > 0, then);
    await p.close();
  }
});
test('a match, a run and the lessons lead to their result and back to the start', async () => {
  const p = await open({ clock: true, saved: KNOWN });
  await begin(p, 'match');
  await p.do('g.match.score[0] = 10; g.match.score[1] = 0');
  await p.until("return u.screen === 'result'", 300, true);
  assert.match(await p.read(), /Next opponent|Rematch|Again/);
  await p.do('g.title()');
  await begin(p, 'rally');
  await p.until('return g.run.returns >= 3', 90, true);
  await p.do('g.run.balls = 1; window.bot.on = false');
  await p.until("return u.screen === 'result'", 120, true);
  await p.do('g.title()');
  for (const flair of [false, true]) {
    await p.do(`g.flair = ${flair}`);
    await begin(p, 'lesson');
    for (let i = 0; i < 20 && (await p.do('return !!g.lesson')); i++) {
      await p.do('if (g.lesson) g.coach.skipStep()');
      await p.run(600);
    }
    await p.until("return u.screen === 'result'", 20, true);
    await p.do('g.title()');
  }
  await p.run(1000);
  assert.equal(await p.at(), 'title');
  await p.close();
});
test('Gramps comes once, the champion is crowned once, and a phone that goes off in between takes nothing away', async () => {
  const p = await open({ clock: true, saved: { ...KNOWN, told: undefined } });
  await p.tap(/tour/i);
  assert.equal(await p.at(), 'story');
  await p.reads(/There you are/);
  for (let i = 0; i < 4; i++) await p.tap(/^Next/);
  await p.reads(/go easy on me/);
  await p.tap(/^To the tour/);
  assert.equal(await p.at(), 'tour');
  await p.do('g.title(); g.tour()');
  assert.equal(await p.at(), 'tour', 'only once');
  await p.tap(/what Gramps said/);
  await p.tap(/^Skip/);
  assert.equal(await p.at(), 'tour');
  // Beats the last one.
  await p.do("for (const r of ['gramps', 'polly', 'chip', 'dizzy', 'brick', 'skye', 'smashley']) g.saved.stars[r] = 1; g.save()");
  const was = await p.do<{ coins: number; style: number; xp: number }>('return { ...g.saved.me }');
  await p.do('g.versus({ ...g.next })');
  await begin(p, 'match');
  await p.until(
    "if (g.match.phase !== 'over') { g.match.score[0] = 10; g.match.score[1] = 0; } return g.match.phase === 'over'",
    400,
    true,
  );
  await p.page.reload();
  await p.until("return u?.screen === 'title'", 60, true);
  const now = await p.do<{ coins: number; style: number; xp: number }>('return { ...g.saved.me }');
  assert.ok(now.xp >= was.xp + 500 && now.coins >= was.coins + 300 && now.style >= was.style + 100, JSON.stringify([was, now]));
  await p.do('g.tour()');
  assert.equal(await p.at(), 'story');
  await p.reads(/National\s*Champion/i);
  await p.tap(/what you've won/);
  await p.tap(/^Put it all on/);
  assert.equal(await p.at(), 'tour');
  assert.match(await p.do('return JSON.stringify(g.hero().extras)'), /champcap.*sash|sash.*champcap/);
  await p.do('g.title(); g.tour()');
  assert.equal(await p.at(), 'tour', 'the ceremony only once, too');
  assert.deepEqual(await p.do('return [g.saved.me.xp, g.saved.me.coins]'), [now.xp, now.coins]);
  await p.close();
});
test('the music follows the screens: its own on the tour and in My player, one melody at the end, the arena everywhere else', async () => {
  const p = await open({ clock: true, saved: KNOWN }),
    plays = async (what: RegExp, where: string) => {
      await p.run(300);
      assert.match(String(await p.do('return g.sound.music?.playing')), what, where);
    },
    arena = /^(hall|forest|disco|beach|champs|orbit)$/;
  await p.do('g.sound.start()');
  await plays(arena, 'title');
  await p.do('g.tour()');
  await plays(/^tour$/, 'tour');
  await p.do('g.title()');
  await plays(arena, 'back from the tour');
  await p.do('g.fitting.locker()');
  await plays(/^me$/, 'My player');
  await p.page.goBack();
  await plays(arena, 'back from My player');
  for (const [score, tune] of [
    [[10, 0], /^won$/],
    [[0, 10], /^lost$/],
  ] as const) {
    await begin(p, 'match');
    await plays(arena, 'match');
    await p.do('g.pause()');
    await plays(arena, 'pause');
    await p.do(`g.resume(); g.match.score[0] = ${score[0]}; g.match.score[1] = ${score[1]}`);
    // Whoever wins the next point all the same is put back to where they were, and who should lose stands still once the ball is in play.
    await p.until(
      `if (g.match.phase !== 'over') { g.match.score[0] = ${score[0]}; g.match.score[1] = ${score[1]}; } window.bot.on = ${score[0]} > 0 || g.match.phase !== 'rally'; return u.screen === 'result'`,
      300,
      true,
    );
    await plays(tune, `after ${score}`);
    await p.do('g.title()');
    await plays(arena, 'back from the result');
  }
  await begin(p, 'rally');
  await p.until('return g.run.returns >= 2', 90, true);
  await plays(arena, 'run');
  await p.do('g.pause(); g.quit()');
  await plays(arena, 'given up');
  await begin(p, 'rally');
  await p.until('return g.run.returns >= 2', 90, true);
  await p.do('g.run.balls = 1; window.bot.on = false');
  await p.until("return u.screen === 'result'", 120, true);
  await plays(/^run$/, 'end of a run');
  await begin(p, 'rally');
  await plays(arena, 'the next run');
  await p.close();
});
test('pauses, other apps and lost balls at any moment never stop a run for good', async () => {
  const p = await open({ clock: true, saved: KNOWN });
  await begin(p, 'rally');
  let over = 0;
  for (let i = 0; i < 40; i++) {
    await p.run(200 + ((i * 977) % 4300));
    await p.do(
      `window.bot.on = ${i % 5 !== 0}; ${i % 2 ? 'g.pause()' : "Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))"}`,
    );
    await p.run(700);
    await p.do(
      "Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); if (g.ui.get().panel === 'pause') g.resume()",
    );
    await p.until("return !u.panel && (u.screen === 'play' || u.screen === 'result')", 30, true);
    if ((await p.at()) === 'result') {
      over++;
      await begin(p, 'rally');
    }
  }
  await p.do('window.bot.on = true');
  const before = await p.do<number>('return g.run.returns');
  await p.until(`return g.run.returns > ${before} || u.screen === 'result'`, 60, true);
  assert.ok(over < 40);
  await p.close();
});
test("the phone's back key goes one step back, and leaves the game only from the title", async () => {
  for (const [way, f] of Object.entries({
    tour: 'g.tour()',
    online: 'g.lobby.toOnline()',
    settings: "g.panel('settings')",
    learn: "g.panel('learn')",
    locker: 'g.fitting.locker()',
    opponent: 'g.tour(); g.versus(g.rival)',
  })) {
    const p = await open({ saved: KNOWN });
    await p.do(f);
    await sleep(200);
    assert.notEqual(await p.at(), 'title', way);
    for (let i = 0; i < 3 && (await p.at()) !== 'title'; i++) {
      await p.page.evaluate('history.back()');
      await sleep(250);
    }
    assert.equal(await p.at(), 'title', way);
    await p.close();
  }
});
/** More of them by hand: SEEDS=20 npm run e2e -- play */
const SEEDS = Number(process.env.SEEDS ?? 2);
test('two hundred taps anywhere: no error, no empty page, and the way back to the title stays open', async () => {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const p = await open({ clock: true, saved: seed % 2 ? KNOWN : undefined, size: seed % 2 ? [320, 568] : [414, 900] });
    await p.page.evaluate(
      `window.seed = ${seed * 7919}; window.rnd = () => (window.seed = (window.seed * 48271) % 2147483647) / 2147483647`,
    );
    for (let i = 0; i < 200; i++) {
      await p.page.evaluate(
        `(() => { const g = window.game, r = window.rnd(); if (r < 0.04) return g.pause(); if (r < 0.08) return history.length > 1 && g.back(); if (r < 0.1) return void (window.bot.on = !window.bot.on); const l = [...document.querySelectorAll('#ui button')].filter(b => !b.disabled && !/Delete|Start over|Replace/.test(b.innerText)); l[Math.floor(window.rnd() * l.length)]?.click(); })()`,
      );
      await p.run(i % 7 ? 120 : 2500);
      if (i % 20 === 0) assert.ok(!(await p.page.$('.broken')) && (await p.read()).length > 3, `seed ${seed}, step ${i}, ${await p.at()}`);
    }
    await p.do('g.title()');
    await p.run(500);
    assert.match(await p.at(), /^title/);
    await p.close();
  }
});
test('quiet menus and the pause draw less, a match and a moving finger get everything', async () => {
  const p = await open({ clock: true, saved: KNOWN });
  await p.do('window.n = 0; const old = g.world.draw.bind(g.world); g.world.draw = (...a) => { window.n++; return old(...a); }');
  const rate = async (before = 2000) => {
    await p.run(before);
    await p.do('window.n = 0');
    await p.run(1000);
    return p.do<number>('return window.n');
  };
  assert.ok((await rate(7000)) <= 34, 'title');
  await p.page.mouse.move(100, 100);
  assert.ok((await rate(0)) >= 55, 'a finger');
  await begin(p, 'rally');
  assert.ok((await rate()) >= 55, 'a run');
  await p.do('g.pause()');
  assert.ok((await rate()) <= 14, 'pause');
  await p.do('g.resume()');
  assert.ok((await rate()) >= 55, 'after the pause');
  await p.close();
});
