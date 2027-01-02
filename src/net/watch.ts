// A match between two others, seen from the stands. The meeting place passes on what the two phones tell each other, and this phone plays
// it again. Nothing is ever sent back, so the two who play cannot be slowed down by anybody who watches.
import { other, type Side } from '../core/constants.ts';
import { clamp } from '../core/math.ts';
import { Match, TO } from '../core/match.ts';
import { isOver, serverAt } from './duel.ts';
import { isTalk, read, type Tally } from './online.ts';

const middle = (l: number[]) => (l.length ? [...l].sort((a, b) => a - b)[l.length >> 1]! : 0.1);

export class Watch {
  m = new Match({ to: TO });
  /** Points to win in the match that is shown. */
  to = TO;
  /** Which pair and which beginning of play is shown, as counted by the meeting place. */
  pair = -1;
  go = -1;
  /** One of them has stopped the match. */
  held: { by: Side; why: 'pause' | 'away' | 'lobby' | 'sync' } | null = null;
  /** How much later than expected the answers of each player come: their way to the meeting place and back. */
  private late: [number[], number[]] = [[], []];
  private due = 0;
  /** The last message of each player, by its number and by the count that it belongs to: after a break of the line some come twice. */
  private last: [{ s: unknown; i: number }, { s: unknown; i: number }] = [
    { s: null, i: 0 },
    { s: null, i: 0 },
  ];

  /** Play begins, from this score. `first`: who served first in this match. */
  begin(o: { score: Tally; first: Side; hands: [1 | -1, 1 | -1]; to?: number }): Match {
    this.to = o.to ?? TO;
    const m = (this.m = new Match({ first: serverAt(o.score, o.first, this.to), to: this.to, hands: o.hands }));
    m.score[0] = o.score[0];
    m.score[1] = o.score[1];
    m.remote = 'both';
    m.legsOf = [7, 7];
    this.held = null;
    this.due = 0;
    return m;
  }

  /** Something that player `by` has told the other one. */
  hear(by: Side, x: unknown) {
    const msg = read(x),
      m = this.m;
    if (!msg) return;
    const { g, s = g, i } = x as { g?: unknown; s?: unknown; i?: unknown };
    if (msg.k !== 'pose' && typeof i === 'number') {
      const l = this.last[by];
      if (l.s !== s) {
        l.s = s;
        l.i = 0;
      }
      if (i <= l.i) return;
      l.i = i;
    }
    if (isTalk(msg)) {
      if (msg.k === 'hold') this.held = { by, why: msg.why };
      return;
    }
    if (msg.k === 'score') {
      if (m.phase === 'over') return;
      m.score[by] = msg.score[0];
      m.score[other(by)] = msg.score[1];
      // A point was missed on the way, and now it is over all the same.
      if (isOver(m.score, this.to)) {
        m.phase = 'over';
        m.events.push({ type: 'over', winner: m.score[0] > m.score[1] ? 0 : 1, score: [m.score[0], m.score[1]] });
      }
      return;
    }
    if (msg.k !== 'hit') return m.hears(msg, by);
    if (!msg.more && m.receiver === by && this.due) {
      const l = this.late[by],
        inc = m.incoming[by];
      l.push(clamp(m.t - (inc?.low ? inc.t : this.due), 0, 0.6));
      if (l.length > 7) l.shift();
    }
    // The ball flies a little slower, so that it is just there when the answer comes.
    m.away = 1;
    m.hears(msg, by);
    const inc = m.hitter === by ? m.incoming[other(by)] : null;
    this.due = inc?.t ?? 0;
    if (inc) {
      const fly = Math.max(0.3, inc.t - m.t);
      m.away = clamp(fly / (fly + middle(this.late[other(by)])), 0.6, 1);
    }
  }
}
