// Progress as a code: everything comes back, and a broken code changes nothing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as backup from '../src/app/backup.ts';
import { KEY, elsewhere, load, store } from '../src/app/save.ts';
import { put, write, PLAIN } from '../src/wardrobe.ts';

const disk = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  },
  configurable: true,
});
const rich = () => {
  disk.clear();
  const s = load();
  s.name = 'Zoë 🏓';
  s.learned = true;
  s.stars['gramps'] = 3;
  s.told.park = true;
  s.lag = 0.1;
  s.me.xp = 5000;
  s.me.coins = 654;
  s.me.style = 321;
  s.me.own.push('comet', 'crown');
  s.outfit = write(put(PLAIN, 'trail', 'comet'));
  s.runs.normal = { score: 99000, returns: 80, streak: 30, mult: 8, beaten: 9 };
  s.me.life = { row: 30, jump: 4 };
  return s;
};

test('a code brings everything back, but how late the swipes arrive stays with the phone', () => {
  const s = rich(),
    code = backup.pack(s);
  assert.match(code, /^PC1\.[A-Za-z0-9_-]+\.[a-z0-9]+$/);
  assert.ok(code.length < 1500, `${code.length} letters`);
  disk.clear();
  const here = { ...load(), lag: 0.03, name: 'Old' };
  assert.ok(backup.restore(code, here));
  assert.deepEqual(load(), { ...s, lag: 0.03 });
  assert.deepEqual(here, load(), 'whatever the game still writes down is the new one');
  assert.ok(!elsewhere());
});
test('messengers may break the code into lines and put words around it', () => {
  const s = rich(),
    code = backup.pack(s),
    lines = code.replace(/(.{40})/g, '$1\n  ');
  for (const text of [lines, `Look: ${code} \n`, ` ${code}`]) assert.equal(backup.look(text)?.style, 321, text.slice(0, 30));
});
test('looking at a code changes nothing, and a broken one is nothing', () => {
  const s = rich(),
    code = backup.pack(s);
  s.me.xp = 10;
  store(s);
  const was = disk.get(KEY),
    l = backup.look(code)!;
  assert.equal(l.level, 12);
  assert.equal(l.style, 321);
  assert.equal(l.coins, 654);
  assert.equal(disk.get(KEY), was);
  const half = code.slice(0, 200),
    other = code.replace(/.(?=.{30}$)/, c => (c === 'A' ? 'B' : 'A'));
  for (const bad of ['', 'hello', half, other, code.slice(5), 'PC1.abc.def', 'PC1..']) {
    assert.equal(backup.look(bad), null, bad.slice(0, 20));
    const here = load();
    assert.equal(backup.restore(bad, here), false);
    assert.deepEqual(here, load());
  }
  assert.equal(disk.get(KEY), was);
  disk.clear();
  backup.look(code);
  assert.equal(disk.size, 0, 'a new phone stays empty until the code is used');
});
test('whatever somebody writes into a code goes through the same checks as a saved game', () => {
  const s = rich(),
    odd = backup.pack({
      ...s,
      me: { xp: 'many', style: -5, own: [7, 'crown'], day: null, seen: 1e9 },
      stars: { gramps: 77 },
      outfit: '<b>',
    } as never),
    l = backup.look(odd)!;
  assert.equal(l.level, 1);
  assert.equal(l.style, 0);
  assert.equal(l.saved.stars['gramps'], 3);
  assert.equal(l.saved.outfit, write(PLAIN));
});
test('when somebody was born is not in the code, and a code does not change it', () => {
  const s = rich();
  s.born = { y: 1990, m: 2 };
  s.desk = 'a'.repeat(32);
  s.pals = true;
  const code = backup.pack(s);
  assert.equal(backup.look(code)!.saved.born, null);
  const grown = { ...load(), born: { y: 1985, m: 7 } };
  assert.ok(backup.restore(code, grown));
  assert.deepEqual(grown.born, { y: 1985, m: 7 });
  assert.equal(grown.pals, true);
  const child = { ...load(), born: { y: new Date().getFullYear() - 8, m: 7 }, desk: '', pals: false };
  assert.ok(backup.restore(code, child));
  assert.equal(child.me.xp, 5000);
  assert.deepEqual([child.pals, child.desk], [false, ''], 'no friends for somebody who is too young');
});
