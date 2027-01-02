// One lobby: passes messages on between the two who play, shows them to the stands, and keeps the line of those who wait (room.ts).
import { idOf, link } from './desk.ts';
import { EMOTES, TYPING } from '../src/emotes.ts';
import { unpack } from '../src/net/hello.ts';
import { Bucket, CHANGES, TALK } from './limit.ts';
import { Passes } from './pass.ts';
import { Room, cleanChat, cleanName, type Data, type Kind } from './room.ts';
import { type Ctx, DEAF, type Env, KEY, PULSE, type Sock, caller, open, say, switching } from './cloud.ts';
import { COUNT, COUNTER } from './queue.ts';

/** What the stands get to see of the talk between the two who play. */
const SEEN = new Set(['pose', 'hit', 'miss', 'toss', 'catch', 'let', 'point', 'score', 'hold']);

/** What changes the lobby for everybody in it. */
const CHANGING = new Set([
  'watch',
  'house',
  'name',
  'wear',
  'ready',
  'start',
  'over',
  'here',
  'deaf',
  'friend',
  'nofriend',
  'again',
  'control',
  'respect',
  'took',
]);

/** What a phone's line is known by. eyes: sits in the stands and wants to see the match. */
interface Tag {
  id: string;
  eyes: boolean;
}

export class Rooms {
  private ctx: Ctx;
  private room!: Room;
  private known = false;
  private passes: Passes;
  private chat: { from: string; name: string; text: string; say?: number }[] = [];
  private talked = new Map<string, number>();
  private threw = new Map<string, number>();
  private felt = new Map<string, number>();
  private met = new Map<string, number>();
  private seats: { ws: Sock; id: string; eyes: boolean }[] | null = null;
  private talk = new WeakMap<Sock, Bucket>();
  private changes = new Map<string, Bucket>();
  /** What was written down last, and when; the next time for it, and when the clock will ring. */
  private wrote = '';
  private wroteAt = 0;
  private due: ReturnType<typeof setTimeout> | undefined;
  private ringsAt = Infinity;
  private desks: ReturnType<typeof caller>;
  private busy = new Set<string>();
  constructor(ctx: Ctx, env: Env) {
    this.ctx = ctx;
    this.desks = caller(env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PULSE, PULSE));
    this.passes = new Passes(
      { id: env.TURN_KEY_ID, token: env.TURN_KEY_API_TOKEN },
      async () => (await env.QUEUE.get(env.QUEUE.idFromName(COUNTER)).fetch(`https://meet${COUNT}`)).ok,
    );
    ctx.blockConcurrencyWhile(async () => {
      const d = await ctx.storage.get<Data>('room');
      if (d) {
        this.room = new Room(d.kind, d);
        this.known = true;
      }
    });
  }
  private who(ws: Sock) {
    return (ws.deserializeAttachment() as Tag | null)?.id ?? null;
  }
  private tag(ws: Sock, t: Tag | null) {
    ws.serializeAttachment(t);
    this.seats = null;
  }
  /** Everybody on the line. Kept, because it is needed for every message of a match. */
  private get line() {
    return (this.seats ??= this.ctx.getWebSockets().flatMap(ws => {
      const t = ws.deserializeAttachment() as Tag | null;
      return t ? [{ ws, ...t }] : [];
    }));
  }
  private sock(id: string) {
    return this.line.find(s => s.id === id && open(s.ws))?.ws;
  }
  private all(m: unknown) {
    const text = JSON.stringify(m);
    for (const s of this.line) if (open(s.ws)) say(s.ws, text);
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url),
      kind = url.pathname.split('/')[1] as Kind,
      q = unpack(req),
      now = Date.now() / 1000,
      pair = new WebSocketPair(),
      ws = pair[1];
    if (!this.known) {
      this.room = new Room(kind);
      this.known = true;
    }
    const p = this.room.join(q.get('key')!, cleanName(q.get('name') ?? ''), q.get('make') === '1', now, {
      look: q.get('look'),
      hand: q.get('hand'),
      ...(kind === 'lobby' ? { pet: q.get('pet') } : {}),
    });
    this.ctx.acceptWebSocket(ws);
    if (typeof p === 'string') {
      say(ws, { room: 'sorry', why: p });
      ws.close(4000, p);
      return switching(pair[0]);
    }
    const desk = q.get('desk');
    if (desk && KEY.test(desk) && kind === 'lobby') p.desk = await idOf(desk);
    // The same phone again: the old line is dead or belongs to a forgotten tab.
    for (const w of this.ctx.getWebSockets())
      if (w !== ws && this.who(w) === p.id) {
        this.tag(w, null);
        try {
          w.close(4001, 'elsewhere');
        } catch {
          /* was closed already */
        }
      }
    this.tag(ws, { id: p.id, eyes: false });
    if (this.chat.length) say(ws, { room: 'talk', all: true, chat: this.chat });
    await this.tell(now);
    return switching(pair[0]);
  }

  /** Everybody learns how things stand, and it is written down. */
  private async tell(now: number) {
    const eyes = this.eyes;
    for (const s of this.line) if (open(s.ws)) say(s.ws, { ...this.room.view(s.id), eyes });
    await this.keep(now);
  }
  /** Whether anybody watches. If not, the two who play send most of it only to each other. */
  private get eyes() {
    return this.line.some(s => s.eyes);
  }
  /** Writing costs, and there is only so much of it a day for everybody: only what has changed, and once a second at most. The clock is only ever put forward. Ringing too early does no harm. */
  private async keep(now: number) {
    const next = this.room.next(now);
    if (next < this.ringsAt - 0.5) {
      this.ringsAt = next;
      await this.ctx.storage.setAlarm(next * 1000);
    }
    const text = JSON.stringify(this.room.d);
    if (text === this.wrote) return;
    if (now - this.wroteAt < 1) {
      this.due ??= setTimeout(() => {
        this.due = undefined;
        if (this.known) void this.keep(Date.now() / 1000);
      }, 1050);
      return;
    }
    this.wroteAt = now;
    this.wrote = text;
    await this.ctx.storage.put('room', this.room.d);
  }

  async webSocketMessage(ws: Sock, raw: string | ArrayBuffer) {
    const id = this.who(ws),
      now = Date.now() / 1000;
    if (!id || typeof raw !== 'string') return;
    let c = this.talk.get(ws);
    if (!c) this.talk.set(ws, (c = new Bucket(TALK.most, TALK.perSecond)));
    if (raw.length > 6000 || !c.take(now)) {
      ws.close(4002, 'too much');
      return;
    }
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(raw) as typeof m;
    } catch {
      return;
    }
    if (typeof m !== 'object' || m === null) return;
    if ('room' in m) return; // only this place speaks like that
    // Two phones in a lobby introduce themselves to each other, see src/net/direct.ts. Nothing else needs to be long.
    if (m.k === 'rtc') {
      if (this.room.d.kind !== 'lobby') return;
    } else if (raw.length > 700) {
      ws.close(4002, 'too much');
      return;
    }
    if (!('to' in m)) {
      // First of all to the other player. The stands come after that, and nobody waits for them.
      const r = this.room.rival(id),
        w = r && this.sock(r.id);
      if (w) say(w, raw);
      if (!r || !SEEN.has(m.k as string)) return;
      let text = '';
      for (const s of this.line)
        if (s.eyes && s.id !== id && s.id !== r.id && open(s.ws))
          say(s.ws, (text ||= `{"room":"seen","by":${this.room.d.people[0]!.id === id ? 0 : 1},"m":${raw}}`));
      return;
    }
    const pair = Number(m.pair),
      num = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 200 ? (v as number) : 0);
    if (CHANGING.has(m.to as string)) {
      let b = this.changes.get(id);
      if (!b) this.changes.set(id, (b = new Bucket(CHANGES.most, CHANGES.perSecond)));
      if (!b.take(now)) return;
    }
    switch (m.to) {
      case 'chat': {
        // One of the phrases, by its number. Its text goes along for games that don't know the number yet.
        const e = EMOTES.get(m.say as number),
          said = e && e.kind !== 'move' ? e.text : '',
          typed = said ? '' : cleanChat(String(m.text ?? '')),
          text = said || typed,
          p = this.room.find(id);
        if (!p || !text || this.room.d.kind !== 'lobby' || now - (this.talked.get(id) ?? 0) < 0.7) return;
        this.talked.set(id, now);
        if (typed && !TYPING)
          return say(ws, {
            room: 'talk',
            chat: [
              {
                from: '',
                name: 'Paddle Champs',
                text: 'Nobody else can see that, because typing is off for now. Load the game again and you can pick a phrase.',
              },
            ],
          });
        const line = { from: id, name: p.name, text, ...(said ? { say: m.say as number } : {}) };
        this.chat.push(line);
        if (this.chat.length > 100) this.chat.shift();
        return this.all({ room: 'talk', chat: [line] });
      }
      case 'watch':
        if (this.room.d.kind === 'lobby') {
          const was = this.eyes;
          this.tag(ws, { id, eyes: m.on === true });
          if (this.eyes !== was) return this.tell(now);
        }
        return;
      case 'throw':
        if (this.room.d.kind !== 'lobby' || this.room.rival(id) || now - (this.threw.get(id) ?? 0) < 0.25) return;
        this.threw.set(id, now);
        return this.all({ room: 'thrown', from: id, what: num(m.what) });
      // One of the few faces, phrases and moves that every game knows. Strangers may use them too, because nothing is typed.
      case 'emote':
        if (now - (this.felt.get(id) ?? 0) < 0.4) return;
        this.felt.set(id, now);
        return this.all({ room: 'emote', from: id, what: num(m.what) });
      case 'house':
        if (this.room.furnish(id, m)) return this.tell(now);
        return;
      case 'control':
        if (this.room.handOver(id, String(m.who))) return this.tell(now);
        return;
      // Respect for the other player after a match. It is told again with every state until their phone says that it has booked it.
      case 'respect':
        if (this.room.respect(id, m.n, now)) return this.tell(now);
        return;
      case 'took':
        if (this.room.took(id, String(m.id))) return this.tell(now);
        return;
      case 'name': {
        const p = this.room.find(id);
        if (!p) return;
        p.name = cleanName(String(m.name ?? ''));
        return this.tell(now);
      }
      case 'wear':
        if (this.room.wear(id, m)) return this.tell(now);
        return;
      case 'score':
        if (this.room.scored(id, pair, num(m.me), num(m.you))) this.all({ room: 'score', pair, score: this.room.d.score });
        return;
      case 'ready':
        this.room.ready(id, pair, m.on !== false, now);
        return this.tell(now);
      case 'start':
        this.room.started(id, pair, m);
        return this.tell(now);
      case 'over':
        this.room.over(id, pair, m.won === true, now, [num(m.me), num(m.you)], m.n);
        return this.tell(now);
      // A pass for the relay, only for the two who play in a lobby: strangers must not learn each other's address.
      case 'ice': {
        const ok = this.room.d.kind === 'lobby' && this.room.rival(id),
          p = ok ? await this.passes.get(id, now) : { ice: [], secs: 60 };
        return say(ws, { room: 'ice', ...p });
      }
      case 'here':
        if (this.room.apart(id, m.on !== true, now)) return this.tell(now);
        return;
      // Somebody hears nothing from the other player any more. Does this place still hear them? Phones are silent while another app is
      // open, and mostly their line lives on. Whoever has said so is not cut off.
      case 'deaf': {
        const r = this.room.rival(id),
          w = r && this.sock(r.id);
        if (!w || this.room.find(r.id)?.apart) return;
        const heard = this.ctx.getWebSocketAutoResponseTimestamp(w);
        if (heard && now - heard.getTime() / 1000 > DEAF) {
          this.tag(w, null);
          try {
            w.close(4003, 'silent');
          } catch {
            /* gone */
          }
          this.room.away(r.id, now);
          return this.tell(now);
        }
        return;
      }
      // Two who would like to be friends: both have to say so. The number shows that the desk is really theirs, and it is not kept.
      case 'friend': {
        const p = this.room.find(id),
          who = String(m.who),
          key = String(m.desk);
        if (!p || this.room.d.kind !== 'lobby' || !KEY.test(key)) return;
        p.desk = await idOf(key);
        const o = this.room.find(who),
          how = this.room.befriend(id, who),
          both = [id, who].sort().join();
        if (!o || !how) return;
        if (how === 'both') {
          if (this.busy.has(both) || o.desk === p.desk) return;
          this.busy.add(both);
          let ok = false;
          try {
            ok = await link(this.desks, { id: p.desk, name: p.name }, { id: o.desk!, name: o.name });
          } finally {
            this.busy.delete(both);
          }
          this.room.befriended(id, who, ok);
          if (!ok)
            for (const x of [id, who]) {
              const w = this.sock(x);
              if (w) say(w, { room: 'nofriend' });
            }
        }
        return this.tell(now);
      }
      case 'nofriend':
        if (this.room.refuse(id, String(m.who))) return this.tell(now);
        return;
      case 'again':
        if (now - (this.met.get(id) ?? 0) < 5) return;
        this.met.set(id, now);
        if (this.room.again(id)) return this.tell(now);
        return;
      case 'leave':
        this.tag(ws, null);
        this.room.leave(id, now);
        ws.close(4000, 'bye');
        return this.tell(now);
    }
  }
  async webSocketClose(ws: Sock, code: number) {
    const id = this.who(ws);
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code);
    } catch {
      /* closed already */
    }
    if (!id) return;
    this.tag(ws, null);
    const now = Date.now() / 1000;
    this.room.away(id, now);
    await this.tell(now);
  }
  async webSocketError(ws: Sock) {
    await this.webSocketClose(ws, 1006);
  }
  async alarm() {
    const now = Date.now() / 1000;
    this.ringsAt = Infinity;
    if (!this.known || this.room.dead(now)) {
      this.known = false;
      this.wrote = '';
      this.changes.clear();
      await this.ctx.storage.deleteAll();
      return;
    }
    this.room.tick(now);
    await this.tell(now);
  }
}
