// Friends in a lobby, over the real code of the meeting place on this computer. Time is real here.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { KNOWN, finish, open, sleep, type Phone } from './browser.ts';

after(finish);
const MEET = 'ws://127.0.0.1:5208';
const IN = "return g.club?.state === 'open'";
const person = (name: string) => ({ ...KNOWN, name });
/** The first one opens a lobby, the others come in by the link. */
async function lobby(...names: string[]): Promise<Phone[]> {
  const a = await open({ saved: person(names[0]!) });
  await a.do('g.lobby.enterLobby()');
  await a.until(IN);
  const code = await a.do<string>('return g.club.code'),
    l = [a];
  for (const n of names.slice(1)) {
    const p = await open({ saved: person(n), query: `?with=${code}` });
    await p.until(IN);
    l.push(p);
  }
  return l;
}
const start = async (a: Phone, b: Phone) => {
  for (const p of [a, b]) await p.do("void g.play('friend')");
  for (const p of [a, b]) await p.until("return u.screen === 'play' && u.mode === 'friend'");
};
const score = (p: Phone) => p.do<number[]>('return [...g.match.score]');
const chat = (p: Phone) => p.do<string[]>('return g.club.now.chat.map(m => m.text)');
/** A bare line to the meeting place, as any program could open it. */
function raw(path: string, protocols?: string[]) {
  const ws = new WebSocket(MEET + path, protocols),
    got: string[] = [],
    closed = new Promise<number>(r => {
      ws.onclose = e => r(e.code);
    });
  ws.onmessage = e => got.push(String(e.data));
  return {
    ws,
    got,
    closed,
    ready: new Promise<void>((y, n) => {
      ws.onopen = () => y();
      ws.onerror = () => n(new Error('refused'));
    }),
  };
}

test('two friends play a match to the end while a third one watches, and all see the same', async () => {
  const [a, b, c] = (await lobby('Anna', 'Ben', 'Cleo')) as [Phone, Phone, Phone];
  await start(a, b);
  await c.do('g.stands.watch()');
  await a.do('window.bot.on = true');
  await b.do('window.bot.on = false');
  await a.until('return g.match.score[0] >= 3', 60);
  await c.until('return g.ui.get().score.some(n => n >= 2)', 20);
  const x = await score(a);
  await sleep(400);
  const y = await score(b);
  assert.ok(y[1]! >= x[0]!, `${x} against ${y}`);
  for (const p of [a, b, c]) await p.until("return u.screen === 'lobby' && !!g.club.room?.last", 90);
  const last = await Promise.all([a, b, c].map(p => p.do('return JSON.stringify(g.club.room.last)')));
  assert.equal(new Set(last).size, 1);
  assert.match(String(last[0]), /Anna/);
  assert.deepEqual(
    await c.do('return g.club.room.people.map(p => p.name)'),
    ['Anna', 'Cleo', 'Ben'],
    'the winner stays, the loser goes to the end',
  );
  for (const p of [a, b, c]) await p.close();
});
test('a line that breaks for two seconds stops nobody, and after ten the match goes on', async () => {
  const [a, b] = (await lobby('Anna', 'Ben')) as [Phone, Phone];
  await start(a, b);
  for (const p of [a, b]) await p.do('window.bot.on = true');
  for (const secs of [2, 10]) {
    await a.context.setOffline(true);
    await sleep(secs * 1000);
    await a.context.setOffline(false);
    for (const p of [a, b]) await p.until("return u.screen === 'play' && !g.still && !u.wait", 30);
  }
  await sleep(1500);
  const [x, y] = [await score(a), await score(b)];
  assert.ok(Math.abs(x[0]! - y[1]!) + Math.abs(x[1]! - y[0]!) <= 1, `${x} against ${y}`);
  for (const p of [a, b]) await p.close();
});
test('the one in control picks the points and can hand it over, a request needs one tap, and Respect brings coins once', async () => {
  const [a, b] = (await lobby('Anna', 'Ben')) as [Phone, Phone];
  await b.reads(/Play to 5/);
  await b.do('g.lobby.furnish({ to: 3 })');
  await a.tap(/^7 Play to 7/);
  await b.reads(/Play to 7/);
  await b.do('g.lobby.chat(68)');
  await a.reads(/Shorter games\?\s*Play to 5/);
  await a.tap(/^Play to 5/);
  await b.reads(/Play to 5/);
  await sleep(900);
  await b.do('g.lobby.chat(70)');
  await a.reads(/Can I have control\?\s*Give control/);
  await a.tap(/^Give control/);
  await b.reads(/You're in control of the lobby now/);
  await b.tap(/^3 Play to 3/);
  await a.reads(/Play to 3/);
  await start(a, b);
  assert.deepEqual([await a.do('return g.match.to'), await b.do('return g.match.to')], [3, 3]);
  await a.do('window.bot.on = true');
  await b.do('window.bot.on = false');
  for (const p of [a, b]) await p.until("return u.screen === 'lobby' && !!g.club.room?.last", 90);
  assert.ok(await a.do('return g.club.room.last.score[0] >= 3 && g.club.room.last.score[0] < 7'));
  const coins = await b.do<number>('return g.saved.me.coins');
  await a.tap(/^Give Respect/);
  await a.reads(/Respect given/);
  await b.reads(/Anna gave you Respect! \+10 coins/);
  assert.equal(await b.do('return g.saved.me.coins'), coins + 10);
  await b.page.reload();
  await b.until(IN);
  await a.do('g.club.respect(1)');
  await sleep(500);
  assert.deepEqual(await b.do('return [g.saved.me.coins, g.saved.respect.n, g.club.room.thanks.length]'), [coins + 10, 1, 0]);
  await Promise.all([a, b].map(p => p.close()));
});
test('phrases and stickers arrive, typed words do not', async () => {
  const [a, b] = (await lobby('Anna', 'Ben')) as [Phone, Phone];
  await a.tap(/^Hello!/);
  await b.until('return g.club.now.chat.length === 1');
  await sleep(800);
  await a.do("g.club.line.send({ to: 'chat', text: 'typed' })");
  await a.until('return g.club.now.chat.length === 2');
  await sleep(800);
  await a.do('g.lobby.chat(100)');
  await b.until('return g.club.now.chat.length === 2');
  assert.deepEqual(await chat(b), ['Hello!', 'Haha']);
  assert.match((await chat(a))[1]!, /typing is off/);
  assert.equal(await b.page.evaluate("document.querySelectorAll('.chat textarea').length"), 0);
  for (const p of [a, b]) {
    assert.deepEqual(await p.audit(), []);
    await p.close();
  }
});
test('friends find each other, and whoever deletes their online data is gone from every list', async () => {
  const [a, b] = (await lobby('Anna', 'Ben')) as [Phone, Phone],
    other = 'g.club.room.people.find(p => p.id !== g.club.now.you).id';
  await a.do(`g.company.befriend(${other})`);
  await sleep(400);
  await b.do(`g.company.befriend(${other})`);
  await a.until("return g.pals.now.list?.[0]?.name === 'Ben'");
  await b.until("return g.pals.now.list?.[0]?.name === 'Anna'");
  await a.do('g.lobby.toOnline()');
  await a.do('g.title()');
  await a.do("g.panel('data')");
  await sleep(300);
  await a.tap(/Delete my online/);
  await sleep(200);
  await a.tap(/Delete my online/);
  await a.until('return !g.saved.pals && !g.saved.desk');
  await a.reads(/Nothing about you is saved online/);
  await b.do('g.pals.look()');
  await b.until('return !g.saved.pals');
  for (const p of [a, b]) await p.close();
});
test('friends from before the age was asked are gone once somebody turns out to be too young', async () => {
  const [a, b] = (await lobby('Anna', 'Ben')) as [Phone, Phone],
    other = 'g.club.room.people.find(p => p.id !== g.club.now.you).id';
  await a.do(`g.company.befriend(${other})`);
  await sleep(400);
  await b.do(`g.company.befriend(${other})`);
  for (const p of [a, b]) await p.until('return g.pals.now.list?.length === 1');
  await a.do('g.title(); g.saved.born = null; g.save()');
  await a.page.reload();
  await a.page.waitForFunction("window.game?.ui.get().screen === 'age'");
  await a.do('g.company.told({ y: new Date().getFullYear() - 9, m: 1 })');
  await a.until('return !g.saved.pals && !g.saved.desk');
  await b.do('g.pals.look()');
  await b.until('return !g.saved.pals');
  for (const p of [a, b]) await p.close();
});
test('whoever leaves the match is back in the lobby, and both can carry on with the same score', async () => {
  const [a, b] = (await lobby('Anna', 'Ben')) as [Phone, Phone];
  await start(a, b);
  await a.do('window.bot.on = true');
  await a.until('return g.match.score[0] >= 2', 60);
  await a.do('g.pause()');
  await b.until("return u.wait === 'pause'");
  await sleep(300);
  const was = await score(a);
  await a.tap(/Leave the match/);
  await a.until("return u.screen === 'lobby' && g.club?.state === 'open' && !u.panel");
  await a.reads(/Your match is on/);
  await b.until("return u.wait === 'lobby'");
  await b.reads(/Anna is in the lobby/);
  for (const p of [a, b]) assert.deepEqual(await p.audit(), []);
  await a.tap(/^Play/);
  for (const p of [a, b]) await p.until("return u.screen === 'play' && !u.wait && g.club.duel.playing");
  const now = await score(a);
  assert.ok(now[0]! >= was[0]! && now[1]! >= was[1]! && now[0]! + now[1]! <= was[0]! + was[1]! + 1, `${was} then ${now}`);
  // Both go back to the lobby, and nobody has left it.
  for (const p of [a, b]) await p.do('g.pause(); g.quit()');
  for (const p of [a, b]) await p.until("return u.screen === 'lobby' && g.club.room.people.length === 2");
  for (const p of [a, b]) await p.close();
});
test('a reload in the middle of a match leads back into the lobby', async () => {
  const [a, b] = (await lobby('Anna', 'Ben')) as [Phone, Phone];
  await start(a, b);
  await a.page.reload();
  await a.page.waitForFunction("window.game?.club?.state === 'open'");
  assert.deepEqual(await a.do('return g.club.room.people.map(p => p.name).sort()'), ['Anna', 'Ben']);
  for (const p of [a, b]) await p.close();
});
test('the meeting place keeps its limits, whoever asks', async () => {
  const key = (n: number) => n.toString(16).padStart(32, '0'),
    http = MEET.replace('ws', 'http');
  for (const p of ['/lobby/x', '/lobby/abcdefgh', '/secret', `/desk/friends/more?key=${key(1)}`])
    assert.equal((await fetch(http + p)).status, 404, p);
  assert.equal((await fetch(`${http}/lobby/abcdefgh?key=${key(1)}`)).status, 426);
  const gone = raw(`/lobby/nobodyhere?key=${key(1)}`);
  await gone.ready;
  await gone.closed;
  assert.match(gone.got.join(), /gone/);
  const a = raw(`/lobby/hostile1?key=${key(2)}&make=1&name=Ann`),
    b = raw(`/lobby/hostile1?key=${key(3)}&name=Ben`);
  await a.ready;
  await b.ready;
  await sleep(300);
  for (const x of [
    '',
    '{',
    'null',
    '[]',
    '7',
    '{"to":5}',
    '{"to":"over","won":true,"pair":1}',
    '{"room":"state"}',
    '{"to":"watch"}',
    JSON.stringify({ to: 'name', name: { a: 1 } }),
  ])
    a.ws.send(x);
  await sleep(300);
  assert.equal(a.ws.readyState, 1, 'junk is ignored');
  const n = b.got.length;
  for (let i = 0; i < 200; i++) a.ws.send(JSON.stringify({ to: 'name', name: `N${i}` }));
  await sleep(800);
  assert.ok(b.got.length - n < 60, `${b.got.length - n} messages for 200 names`);
  assert.equal(a.ws.readyState, 1);
  for (let i = 0; i < 400; i++) a.ws.send('{"k":"x"}');
  assert.equal(await a.closed, 4002, 'a flood ends the line');
  const c = raw(`/lobby/hostile1?key=${key(4)}`);
  await c.ready;
  c.ws.send('x'.repeat(7000));
  assert.equal(await c.closed, 4002);
  b.ws.close();
});
