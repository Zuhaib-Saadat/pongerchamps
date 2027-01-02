// "How it works": everything to look up, one page for each thing. All numbers come from where the game itself takes them.
import { useState, type ReactNode } from 'react';
import { MARKS, RUN } from '../core/run.ts';
import { TO } from '../core/match.ts';
import type { Game } from '../game.ts';
import { ONLINE_FROM } from './age.ts';
import { CARE, REST } from '../care.ts';
import { FAST, MOST, PAY, PLANS, TIMES, WORTH, kmh, step, type Answered } from '../profile.ts';
import { RIVALS, STAR } from '../roster.ts';
import { PETS } from '../render/pets.ts';
import { AddFriend, Stars, Key } from './icons.tsx';
import { Coins, Style } from './parts.tsx';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

const say = (n: number) => WORDS[n] ?? String(n);

const Rows = ({ of }: { of: readonly (readonly [string, ReactNode])[] }) => (
  <dl>
    {of.map(([name, is]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{is}</dd>
      </div>
    ))}
  </dl>
);

const Pay = ({ xp = 0, coins = 0, style = 0 }: { xp?: number; coins?: number; style?: number }) => (
  <>
    {xp > 0 && <span>{xp} XP</span>}
    {coins > 0 && <Coins n={coins} />}
    {style > 0 && <Style n={style} />}
  </>
);

const ANSWERS: readonly [string, Answered][] = [
  ['Easy or medium ball', 'easy'],
  ['Serve or fast ball', 'fast'],
  ['Smash', 'smash'],
];

const last = PLANS[PLANS.length - 1]!,
  mins = Math.round(REST / 60_000);

const PAGES: readonly [string, () => ReactNode][] = [
  [
    'Stars and the tour',
    () => (
      <>
        <p>
          You play {say(RIVALS.length)} opponents, one after the other. A match goes to {TO} points, and you have to be two ahead to win.
          Beat somebody and you can play the next one. You also get their racket.
        </p>
        <p>The fewer points they make, the more stars you get:</p>
        <Rows
          of={[
            [`They made ${STAR[0]} at most`, <Stars n={3} />],
            [`They made ${STAR[1]} at most`, <Stars n={2} />],
            ['Any other win', <Stars n={1} />],
          ]}
        />
        <p>You can play everybody again as often as you like. Your best result counts.</p>
        <p>
          Beat all {say(RIVALS.length)} and you're the National Champion. You get the title, a sash, a cap and a move with the trophy, and
          on top of that:
        </p>
        <Rows of={[['National Champion, once', <Pay {...PAY.crown} />]]} />
      </>
    ),
  ],
  [
    'Endless rally',
    () => (
      <>
        <p>
          You serve the first ball. Win a point and your opponent is out. The next one takes over and the rally goes on. You start with{' '}
          {say(RUN.balls)} balls. Each point you lose costs you one, and every {say(RUN.back)} opponents you beat bring one back.
        </p>
        <Rows
          of={[
            ['Good return', `${RUN.hit.good} points`],
            ['Perfect return', `${RUN.hit.perfect} points`],
            ['Early or late return', `${RUN.hit.late} points`],
            ['Into a corner', `+${RUN.corner}`],
            ['Power shot', `+${RUN.power}`],
            ['Smash', `+${RUN.smash}`],
            ['Around the world', `+${RUN.turnaround}`],
            ['Snake or jump smash', `+${RUN.snake}`],
            ['Opponent beaten', `${RUN.beaten} or more`],
          ]}
        />
        <p>A ball gets one bonus at most. Power, smashes and style shots only get theirs with good timing.</p>
        <p>
          Good timing fills the ring next to your score. When it's full, all of these count more: ×2, then ×3, up to ×{RUN.top}. Losing a
          ball cuts that in half.
        </p>
        <p>
          You also get extra points for not missing. {MARKS[1]![0]} in a row brings {MARKS[1]![1]}, {MARKS[3]![0]} in a row brings{' '}
          {MARKS[3]![1]}, and it goes up from there.
        </p>
        <p>Relaxed, Normal and Pro each have their own record. If you pause and leave in the middle of a run, your score still counts.</p>
      </>
    ),
  ],
  [
    'XP and levels',
    () => (
      <>
        <p>You get XP in the endless rally, on the tour and against friends. Lessons don't count.</p>
        <Rows
          of={[
            ['Ball that lands', <Pay xp={PAY.land} />],
            ['Style shot that lands', <Pay xp={PAY.flair} />],
            ['Point won, opponent beaten', <Pay xp={PAY.point} />],
            ['Match lost', <Pay xp={PAY.done} />],
            ['Match won', <Pay xp={PAY.won} />],
          ]}
        />
        <p>
          Goals bring the most. You need {step(1)} XP for level 2 and a little more for each level after that. A new level brings{' '}
          <Coins n={PAY.level} />, and some levels come with a present.
        </p>
      </>
    ),
  ],
  [
    'Coins and style points',
    () => (
      <>
        <p>You get coins just for playing:</p>
        <Rows
          of={[
            ['Point won, opponent beaten', <Pay coins={PAY.beat} />],
            ['Match won', <Pay coins={PAY.win} />],
            ['New level', <Pay coins={PAY.level} />],
            [
              'Goals',
              <>
                <Coins n={PAY.easy.coins} /> to <Coins n={PAY.top.coins} />
              </>,
            ],
          ]}
        />
        <p>A win only pays if at least five of your balls have landed.</p>
        <p>
          Style points only come from style shots: around the world, the snake and the jump smash. A hard ball is worth more than an easy
          one, and perfect timing pays extra.
        </p>
        <table className="worth">
          <thead>
            <tr>
              <th>Ball you hit back</th>
              <th>Lands</th>
              <th>Perfect</th>
            </tr>
          </thead>
          <tbody>
            {ANSWERS.map(([name, of]) => (
              <tr key={of}>
                <td>{name}</td>
                <td>
                  <Style n={WORTH[of].good} />
                </td>
                <td>
                  <Style n={WORTH[of].perfect} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>A ball is fast from {Math.round(kmh(FAST) / 10) * 10} km/h.</p>
        <p>The more style shots you land in one match or run, the more each one is worth:</p>
        <div className="steps">
          {[...TIMES].reverse().map(([n, x]) => (
            <span key={n}>
              <b>×{x}</b>
              <small>from {n}</small>
            </span>
          ))}
        </div>
        <p>After number {MOST} they go back to ×1 until your next match or run.</p>
      </>
    ),
  ],
  [
    'Goals',
    () => (
      <>
        <p>
          You get new goals every day at midnight. You start with {say(PLANS[0]!.mix.length)} a day, and it goes up to{' '}
          {say(last.mix.length)} at level {last.from}. They get harder as you level up, and they pay more.
        </p>
        <Rows
          of={[
            ['Easy', <Pay {...PAY.easy} />],
            ['Medium', <Pay {...PAY.medium} />],
            ['Hard', <Pay {...PAY.hard} />],
            ['Very hard', <Pay {...PAY.top} />],
          ]}
        />
        <p>
          Finish all of them and you get more coins on top. If you don't like a goal, tap the arrows next to it to swap it. You can do that
          once a day, or twice from level 20.
        </p>
        <p>You don't lose anything if you skip a day.</p>
      </>
    ),
  ],
  [
    'Pets',
    () => (
      <>
        <p>
          There are {say(PETS.length - 1)} pets and they're all free. Pick one in My player and give it a name. It sits next to the table
          and cheers when you win a point. It doesn't change how you play.
        </p>
        <p>You can pet it and feed it. After that it's had enough for {mins} minutes.</p>
        <Rows
          of={[
            [`The first ${say(CARE.paid)} times a day`, <Pay xp={CARE.xp} />],
            [
              'Goal for the week',
              <>
                <Pay xp={CARE.week.xp} />
                <span>and</span>
                <Coins n={CARE.week.coins} />
              </>,
            ],
          ]}
        />
        <p>
          For the goal, look after your pet on {say(CARE.days)} days of the week. Once a day is enough at first. Each week you finish adds
          one more time a day, up to {say(CARE.most)}, and the coins go up with it. If you miss a week, nothing changes.
        </p>
      </>
    ),
  ],
  [
    'Clothes and titles',
    () => (
      <>
        <p>You'll find it all in the locker in My player. Tap anything to try it on, even if it isn't yours yet.</p>
        <p>
          You can buy most clothes, rackets, trails and dances with coins or with style points. A few special ones only cost style points.
          Some are presents for reaching a level.
        </p>
        <p>
          Titles stand behind your name, and friends see them too. They only cost style points. For some you have to do something first, and
          it says what when you tap them.
        </p>
        <p>Nothing in the locker makes you play better.</p>
      </>
    ),
  ],
  [
    'Playing with friends',
    () => (
      <>
        <p>
          Open a lobby under Play online and send the link to your friends. Up to eight people fit in. Online play is for players aged{' '}
          {ONLINE_FROM} and over.
        </p>
        <p>
          Two of you play while the others watch from the stands. The winner stays at the table and the next in line comes up. A match goes
          to {TO} points, but you can change that to 3 or 7.
        </p>
        <p>
          Tap <AddFriend /> next to somebody's name in a lobby to add them as a friend. Once they say yes, you can invite each other under
          Play online without sending a link. You also see each other's high scores.
        </p>
        <p>If a friend isn't in the game right now, send them the link.</p>
        <p>
          Whoever opened the lobby picks its name, the arena and the points. Tap the <Key /> next to your name to give control to somebody
          else. If it isn't you, just ask in the chat.
        </p>
        <p>
          After a match you can give the other player Respect. It costs you nothing and they get {PAY.respect} coins, for up to{' '}
          {PAY.respects} Respects a day.
        </p>
        <p>You get XP, coins and style points here too, and your goals count. Your friends can see what you've called your pet.</p>
      </>
    ),
  ],
];

export function Rules({ game }: { game: Game }) {
  const [open, set] = useState(-1);
  return (
    <div className="rules" data-scroll>
      {PAGES.map(([name, Page], i) => (
        <section key={name}>
          <button
            type="button"
            aria-expanded={open === i}
            onClick={e => {
              game.sound.click('soft');
              set(open === i ? -1 : i);
              const b = e.currentTarget;
              requestAnimationFrame(() => b.scrollIntoView({ block: 'nearest' }));
              if (open !== i) requestAnimationFrame(() => b.parentElement!.scrollIntoView({ block: 'start' }));
            }}
          >
            {name}
          </button>
          {open === i && (
            <div>
              <Page />
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
