# How the code is built

What the game is: [SPEC.md](SPEC.md). Playing online: [ONLINE.md](ONLINE.md). Rules for working on it: [CLAUDE.md](../CLAUDE.md). This page says where things are and why they are there.

## The flow

```
 thumb, sensor            computer opponent         a friend's phone
 src/input                src/core/brain.ts         src/net/duel.ts
        \                        |                        /
         `-------- commands: move, wind, toss, swing ----'
                                 |
                        src/core/match.ts          120 steps a second, no browser, no dice
                                 |
                              events
                                 |
                src/game.ts and its parts (src/app/*.ts)
             /           |            |             \
      src/render    src/audio    vibration    store.ts -> React (src/app/*.tsx)
      3D world      sounds                    menus and score boards
```

- The rules know nothing of whoever listens to them. So they can be tested without a browser and run in the balance tools a thousand times faster than in real life.
- React and the 3D world never touch each other. `game.ts` writes what the menus show into the store, and the menus call methods of the game.

## The lead and its parts

`src/game.ts` holds what is going on right now (match, run, lesson, lobby), leads from screen to screen and runs the clock. Everything with details of its own is a part with its own file:

| Part | File | Looks after |
| --- | --- | --- |
| `game.commentary` | `commentary.ts` | every event of the match: words, sounds, vibration, and why a point was lost |
| `game.endless` | `endless.ts` | the endless rally: who comes next, the director, the journal |
| `game.coach` | `coach.ts` | lessons and hints for new players |
| `game.chatter` | `chatter.ts` | stickers, phrases and moves between the points |
| `game.fitting` | `fitting.ts` | the locker and the pet |
| `game.rewards` | `rewards.ts` | experience, goals, style points, titles |
| `game.results` | `results.ts` | booking a result and showing it |
| `game.lobby` | `lobby.ts` | opening, entering and leaving a lobby |
| `game.bout` | `bout.ts` | a match against a friend, with all its interruptions |
| `game.stands` | `stands.ts` | watching two others |
| `game.tale` | `tale.ts` | Gramps' story in the park and the ceremony of the National Champion |
| `game.company` | `company.ts` | friends and invitations, deleting online data |

A part keeps its own details `private` and reaches the rest through `this.game`. Smaller helpers know nothing of the game at all and can be tested alone: `camera.ts`, `rate.ts`, `idle.ts`, `flourish.ts`, `twice.ts`, `lag.ts`, `journal.ts`, `age.ts`, `friends.ts`, `club.ts`.

**Why parts that know the lead, and not a system of messages between them?** They all work on one match at the same moment, in a fixed order, 60 times a second. Calls in plain sight are easier to follow there than messages that could arrive in any order.

**A new mode** gets its own part. `begin()` and `title()` in `game.ts` are the only places that have to know it, and its end goes through `results.ts`.

## Screens

One file per area in `src/app`: `App` (which screen shows), `Title`, `Play`, `Result`, `Panels`, `Settings`, `Locker`, `Thing`, `Pets`, `Progress`, `Story`, `Online`, `Chat`, `Stands`, `Friends`, `Data`, `Backup`, `Rules`, `SpeedTest`. What several of them use is in `parts.tsx`, icons are in `icons.tsx`. The linter refuses files that import each other in a circle.

Styles are in `src/app/styles`, put together by `index.ts`. **The order counts**: `shapes.css` changes what came before it for wide, short and upright screens. Look for a class name before you invent one: they all share one space.

## The server

`meet/worker.ts` is the way in and checks who may come in. `rooms.ts`, `queue.ts` and `desks.ts` are the three kinds of Durable Objects and only carry messages. What they decide is in `room.ts`, `desk.ts`, `limit.ts` and `pass.ts`, without any network, so that it can be tested.

What needs a server: finding each other, lobbies, friends and their high scores. Everything else stays on the phone: progress, settings, records, the journal. There are no accounts. Results between friends are believed when both phones say the same, because nothing but a place in the line depends on them. World rankings would need matches that are checked on the server.

## What protects it

| What | How | When |
| --- | --- | --- |
| Rules, opponents, saving, messages | `npm test` | before every publishing |
| The finished game in a browser, online too | `npm run e2e` | before every publishing |
| Types, format, unused code, import circles | `npm run check` | before every publishing |
| Difficulty and rewards | `npm run balance` and its sisters | by hand, before and after a change |
| Tidying up changes nothing | `e2e/record.ts` | by hand, before and after |
| Real phones | `?speed` | by hand |
| Online play is up | `.github/workflows/watch.yml` | every 30 minutes |

## Decisions and their reasons

- **No game engine, three packages** (three.js, React, React DOM): the game loads in seconds and nothing breaks because somebody else changed something.
- **Models, sounds and pictures are made in code.** Nothing to load, no licences, and every outfit fits every body.
- **The page comes from the net first**, the copy on the phone only helps without internet. A broken version can be taken back at once.
- **Saved games are two copies in the browser**, and a code for moving to another phone. No account is needed, so no mail address and no password has to be kept safe.
- **Menus draw 30 pictures a second, the pause 12** (`rate.ts`). A match always gets everything.
- **No typed messages among friends** (`TYPING` in `emotes.ts`) as long as nobody watches over them.
