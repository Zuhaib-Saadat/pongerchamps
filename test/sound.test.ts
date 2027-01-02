// The sound must not pile up: whatever has ended is taken apart. Plays on a made-up sound card that only counts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sceneOf } from '../src/audio/scene.ts';
import { FADE, Music, STYLES, type TuneName } from '../src/audio/music.ts';
import { MOST, Voices } from '../src/audio/voices.ts';

let on = 0;
class Param {
  value = 0;
  setValueAtTime() {
    return this;
  }
  linearRampToValueAtTime() {
    return this;
  }
  exponentialRampToValueAtTime() {
    return this;
  }
  setTargetAtTime() {
    return this;
  }
  cancelScheduledValues() {
    return this;
  }
}
class Node {
  gain = new Param();
  frequency = new Param();
  detune = new Param();
  Q = new Param();
  type = '';
  buffer = null;
  out = 0;
  speaker = false;
  /** What a tune goes through as a whole. */
  bus = false;
  connect(to: Node) {
    if (to.speaker) this.bus = true;
    if (to.speaker || to.bus) {
      on++;
      this.out++;
    }
    return to;
  }
  disconnect() {
    on -= this.out;
    this.out = 0;
  }
  start() {}
  stop() {}
}
const card = () => ({
  currentTime: 0,
  createGain: () => new Node(),
  createOscillator: () => new Node(),
  createBiquadFilter: () => new Node(),
  createBufferSource: () => new Node(),
});

test('ten minutes of music leave no more connected than one', () => {
  for (const arena of ['hall', 'forest', 'disco', 'beach', 'champs', 'orbit', 'me', 'tour'] as const) {
    on = 0;
    const c = card(),
      out = new Node();
    out.speaker = true;
    const v = new Voices(),
      m = new Music(c as never, out as never, null as never, v);
    m.level = 1;
    m.play(arena);
    const run = (secs: number) => {
      let most = 0;
      for (let t = 0; t < secs; t += 1 / 30) {
        c.currentTime += 1 / 30;
        v.sweep(c.currentTime);
        m.update(1 / 30);
        most = Math.max(most, on);
      }
      return most;
    };
    const early = run(60),
      late = run(540);
    assert.ok(early > 3, `${arena} plays`);
    assert.ok(late <= early * 1.2 + 1, `${arena}: ${early} at first, ${late} later`);
    assert.ok(late < MOST, `${arena}: ${late} at once`);
  }
});
test('when too much sounds at once the quietest makes way, and never anything louder', () => {
  on = 0;
  const v = new Voices(),
    out = new Node();
  out.speaker = true;
  const add = (loud: number) => v.add(0, new Node() as never, loud, 1, [out as never]);
  for (let i = 0; i < MOST; i++) add(0.5);
  assert.equal(on, MOST);
  add(0.1);
  assert.equal(on, MOST, 'too quiet to be let in');
  add(0.9);
  assert.equal(on, MOST + 1);
  v.sweep(0.2);
  assert.equal(on, MOST, 'one of the quiet ones has faded out');
  v.sweep(2);
  assert.equal(on, 0);
  assert.equal(v.count, 0);
});

/** Plays what is asked for and writes down when each note begins and through which bus it goes. */
function listen() {
  const c = card(),
    speaker = new Node(),
    notes: { at: number; by: unknown }[] = [],
    fades: { by: unknown; at: number }[] = [];
  speaker.speaker = true;
  const v = {
      add: (_now: number, _g: unknown, _v: number, _till: number, to: Node[]) => notes.push({ at: c.currentTime, by: to[0] }),
    },
    gain = c.createGain;
  c.createGain = () => {
    const n = gain();
    n.gain.linearRampToValueAtTime = ((to: number, at: number) => {
      if (to === 0) fades.push({ by: n, at });
      return n.gain;
    }) as never;
    return n;
  };
  const m = new Music(c as never, speaker as never, null as never, v as never);
  m.level = 1;
  return {
    m,
    notes,
    fades,
    go(secs: number) {
      for (let t = 0; t < secs; t += 1 / 30) {
        c.currentTime += 1 / 30;
        m.update(1 / 30);
      }
    },
    get now() {
      return c.currentTime;
    },
  };
}
test('there is never more than one tune: the old one has faded out before the next one begins, however fast the screens change', () => {
  const l = listen(),
    names: (TuneName | null)[] = ['hall', 'me', 'tour', 'hall', 'won', 'me', null, 'lost', 'tour', 'run', 'beach'];
  for (const [i, n] of [...names, ...names].entries()) {
    l.m.play(n);
    l.m.play(n);
    l.go([3, 0.1, 0.05, 0.3, 1.2][i % 5]!);
  }
  const buses = [...new Set(l.notes.map(n => n.by))];
  assert.ok(buses.length > 8);
  for (const [i, b] of buses.entries()) {
    if (!i) continue;
    // A note is planned at most 0.16 seconds ahead.
    const first = l.notes.find(n => n.by === b)!.at,
      faded = l.fades.find(f => f.by === buses[i - 1])!.at;
    assert.ok(first + 0.17 >= faded, `tune ${i} begins at ${first.toFixed(2)}, the one before it ends at ${faded.toFixed(2)}`);
  }
  assert.ok(FADE <= 0.5);
});
test('the melody at the end plays once and then it is quiet, until something else is asked for', () => {
  for (const n of ['won', 'lost', 'run'] as const) {
    const l = listen();
    l.m.play('hall');
    l.go(2);
    l.m.play(n);
    const from = l.now;
    for (let i = 0; i < 30; i++) {
      l.go(0.5);
      l.m.play(n);
    }
    const mine = l.notes.filter(x => x.at > from + 0.3);
    assert.ok(mine.length > 15, `${n}: ${mine.length} notes`);
    const long = mine.at(-1)!.at - from;
    assert.ok(long > 3 && long < 8, `${n} takes ${long.toFixed(1)} s`);
    assert.ok(l.m.ended);
    l.m.play('hall');
    l.go(2);
    assert.ok(l.notes.at(-1)!.at > l.now - 1, 'and the arena plays again');
  }
});
test('every tune is written without a slip: bars of 16 steps, and as many of them as chords', () => {
  for (const n of ['hall', 'forest', 'disco', 'beach', 'champs', 'orbit', 'me', 'tour', 'won', 'lost', 'run'] as const) {
    const s = STYLES[n];
    for (const p of [s.kick, s.snare, s.hat, s.extra, s.bass, s.stab, s.arp]) assert.ok(p === '' || p.length === 16, `${n}: ${p}`);
    for (const l of [s.tune, ...(s.lines ?? []).map(x => x.bars)]) {
      assert.equal(l.length, s.chords.length, n);
      for (const b of l) assert.match(b, /^[1-7a-g.-]{16}$/, n);
    }
  }
});
test('which music belongs to which screen', () => {
  const at = (screen: string, mode: string, over = false, score: [number, number] = [5, 3]) =>
    sceneOf({ screen, mode } as never, score, over);
  assert.equal(at('title', 'demo'), 'arena');
  assert.equal(at('title', 'demo', true), 'arena', 'the players behind the title may have finished their match');
  assert.equal(at('locker', 'demo'), 'me');
  assert.equal(at('tour', 'demo'), 'tour');
  assert.equal(at('versus', 'demo'), 'arena');
  for (const mode of ['match', 'friend']) {
    for (const s of ['grip', 'play']) assert.equal(at(s, mode), 'arena');
    for (const s of ['play', 'result']) {
      assert.equal(at(s, mode, true), 'won');
      assert.equal(at(s, mode, true, [3, 5]), 'lost');
    }
  }
  assert.equal(at('play', 'rally'), 'arena');
  assert.equal(at('play', 'rally', true), 'run');
  assert.equal(at('result', 'rally'), 'run', 'given up in the pause');
  assert.equal(at('grip', 'rally'), 'arena', 'one more ball');
  assert.equal(at('result', 'lesson'), 'won');
  assert.equal(at('watch', 'watch'), 'arena');
  assert.equal(at('watch', 'watch', true, [1, 5]), 'won', 'whoever watches is glad for the winner');
  assert.equal(at('lobby', 'demo', true), 'lobby');
});
