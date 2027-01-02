# Paddle Champs: development specification

Full title, for the store and the browser: **Paddle Champs: Table Tennis 3D** (30 characters, the most Google Play allows). In the game itself: Paddle Champs.

A 3D arcade table tennis game for phones, held upright and played with one hand: turning and tipping the phone moves your player, the thumb of the same hand swings the racket. It should be understood in one minute and still be worth getting better at after a month.

## 1. Decisions

| Question | Decided by the owner | What it means here |
|---|---|---|
| Visuals | Fully 3D, stylised | three.js; characters, table and arenas are modelled in code, friendly and toy-like, a little inspired by Wii Sports |
| Camera | Bird's eye, slightly angled | 56 degrees down, behind your player. The table is long, and so is the screen. The camera runs along a little, so that everything can be drawn larger |
| Orientation | Upright | Easy to play with one hand. The court fills the upper two thirds; the lower third is only floor, so the thumb never covers the ball, the ring or your player. Menus have their buttons at the bottom. Computers show a wide picture (44 degrees). The first version was landscape; the owner changed that on 2026-12-30 |
| Controls | Motion and touch | Turn = left/right, tip = forward/back, thumb = shots, hold = power |
| Opponent | Both | The computer now. The match rules treat both sides alike and report events, so another phone can take the other side (section 11) |
| Main attraction | Endless rally | Since 2026-12-30: first on the title screen, built around chasing your own record. Whoever you beat is replaced by the next one while the ball stays in the air. The tour and the lessons come second |
| Physics | Hybrid | Real flight, spin, bounce and net, with lighter gravity and an aim solver: a well-timed ball always lands where it was aimed |
| Progress | A player of one's own | Since 2026-12-31: matches, daily goals and shots for show bring levels and points for clothes, trails and dances. Since 2027-01-01 also a name, a title plate and a pet. It has to take days and weeks, not minutes (section 9) |
| Platform | Mobile browser | No app store, no install. Android Chrome first, iPhone Safari second |
| Tools | TypeScript, three.js, React, Vite | Own ball physics instead of Rapier: one ball, one table and one net do not need a physics engine, spin needs special rules anyway, and it stays small and exactly repeatable |

## 2. The rally in one second

1. The opponent hits. The ball's trail shows its spin by colour.
2. A ring appears where you will meet the ball. You turn the phone to be there.
3. The ring closes. You swipe: the direction aims, the kind of swipe picks the shot.
4. How exactly you hit the moment decides how good the shot is.

Everything in the game serves these four steps.

## 3. Moving

| Phone | Player |
|---|---|
| Turn clockwise (or right side down) | right |
| Turn counterclockwise (or left side down) | left |
| Tip forward (top edge away) | towards the table |
| Tip backward | away from the table |

- **The tilt is a place, not a speed.** Turn 17 degrees and your player runs to the right edge and stays; level the phone and they return to the middle. This is quicker and more exact than steering, and coming back to the middle after each shot is what good players do anyway. A setting offers steering instead.
- **Level is the middle.** Sideways is measured against gravity, so a phone held straight always means the middle, and a crooked start moves it by 3 degrees at most. Only how far the phone is tipped back is learned: in the first quarter of a second in which it is still. It follows slow changes of posture.
- **Cars, buses, swivel chairs.** A turn about the vertical alone never steers. It only makes a lean stronger that gravity confirms, because a twist of the wrist is partly such a turn. Limits: braking hard feels like tipping the phone for a moment, and a phone held almost vertical has to be turned like a wheel.
- **Recentre**, a button at the top left during play: everything stops for about a second, until the thumb is back and the phone still. Then exactly that position is the middle, however crooked, also after a pause and in the next match. Continuing after a pause sets the middle again too.
- Small tremors (1.2 degrees) do nothing. Three sensitivities.
- Works lying flat, upright, or in between. If the phone turns the page while the player steers, the picture is turned back and stays where it is.
- **One hand does both.** A swiping thumb rocks the phone it is held by. For a fifth of a second after a swipe sets off only slow movements count, so a shot does not push the player away from the ball.
- The table has its real length but is much wider than a real one (2.4 m instead of 1.5 m): running sideways is what turning the phone is for. From the middle a player reaches 0.8 m to each side, so about every third ordinary ball asks for a step. A ball placed on purpose goes 87% of the way to the edge at most.
- Going forward and back matters: short balls die unless you step in, fast ones give you more time if you step back.
- **Leaning in.** The feet stop at the table, the body does not: whoever tips the phone forward leans up to 0.6 m in over it, for balls that stay short. The footwork help does half of it by itself. It costs time to straighten up again, and an ordinary ball needs none of it.
- **The thumb belongs in the lower part of the screen**, where it hides nothing. That place is marked while the player gets ready and in the first swiping lesson, where only swipes from there count. In a real rally a swipe from anywhere counts, but one that starts too high gets a friendly word, at most three times a game and nine times ever.
- **Footwork help**: the feet cover the last bit to the ball by themselves (full, some, none). With *some*, the default, that is up to 0.38 m forward and back but only 0.2 m sideways. With 0.38 m sideways on a 2.1 m table hardly any ball needed the tilt at all.
- No sensor, or no permission: a stick under the left thumb, and the right thumb hits. On a computer: keys and mouse.

## 4. Shots

| Thumb | Shot | Good for | Beware |
|---|---|---|---|
| Swipe up | **Drive**, topspin; the faster the flick, the faster the ball | everything | |
| Swipe up in a curve | **Curve**, bends the way you drew it | getting past the opponent | slower |
| Swipe down | **Chop**, backspin, stays short and low | slowing the game, setting traps | sits up if the ball came with topspin |
| Short, gentle swipe down | **Drop shot**, just over the net | an opponent far back | |
| Tap | **Block**, the widest timing window | surviving smashes | falls into the net against backspin |
| Tap with the phone tipped back half way or more | **Lob**, high and deep | buying time | can be smashed |
| Hold, then swipe up | **Power drive**, and against a high ball the **smash** | winning the point | narrow timing: miss it and the point is gone |

**High balls.** No shot flies higher than 2.6 m, so the ball stays in the picture. One that bounces up out of reach is always hit on its way down, never while it shoots past. A hard ball skids on after the bounce instead of jumping up (`BOUNCE.skid`), so a smash stays below about 1.3 m. Four things say where it is and what to do: the ball is drawn clearly larger the higher it is, a thin line joins it to its shadow, a circle on the floor shows where to stand, and the ring is there from the start, in dashes that mean *wait*, until it begins to close.

Aim: the direction of the swipe. Straight up is straight ahead, 46 degrees or more is the corner.

Spin is the paper-scissors-stone of the game: a block fails against backspin, a chop fails against topspin, a drive lifts both. Trail colours: orange topspin, blue backspin, purple sidespin, white flat.

**Shots for show.** Harder to do, good to look at, and worth more. They work in every mode, also online, once the basics are known. Opponents play them too (section 7).

| Thumb | Shot | When | What it does |
|---|---|---|---|
| Draw a circle, either way round. Set off when the ring appears, be round when it closes | **Around the world** (`turnaround` in the code): a full spin of the body into the hit | with enough time and a good stand; stretching for the ball spoils it more than usual | goes to the side of the turn, close to the edge, and bends that way |
| Step back into the purple circle, let the ball drop, draw an S as the purple ring closes | **Snake**: hit under the height of the table | a slow or high ball that drops far enough back: most balls of the first four opponents, about every fifth of the last two | slow and with the heaviest sidespin there is: jumps aside when it lands |
| Tap, press again within 0.3 s and hold, swipe up at the top of the bounce | **Jump smash** (`jump`): crouch, leap, and down from above | a ball that rises above 1.27 m: about half of all balls from the first opponents, about every ninth of the last two | straight to where the swipe aims, a little faster than any other shot |

- **An ordinary swipe is never held up for this.** A swipe that comes in time for the ball is a shot at that very moment. Only one that would have been too early is watched: if it becomes a circle or an S it is judged when the shape is complete, if not it was too early. An S at a ball in the usual place is an ordinary curve.
- **Hard to get back, not hopeless** (since the eleventh feedback; before that both bent out of everybody's reach). `npm run balance:style` tells how many of them come back: a shot around the world from 36% with Gramps to about 95% with the last four opponents, a snake from 75% to 98%, and nine out of ten from a person who has warmed up. Most of what comes back in the beginning is weak and high.
- **Much too early hurts.** A circle or an S that ends before the ball is there makes dizzy: the player staggers and cannot swing again, and the ball bounces off their head (`bonk`). The point is gone, with stars, a bump and a laughing opponent. An ordinary swipe that comes too early may still be followed by another one, as before. Too late misses anyway.
- **The jump smash has no guide** (the owner's wish, 2027-01-01): whoever crouches for a ball that is high enough loses the ring, and the top of the bounce is for the eye to find. If the ball stays low, the ring stays and the swipe is an ordinary hold shot. A tap that is in time for the ball is a block at once; only one that would have been too early waits for a second press (`src/app/twice.ts`). Timing as for a normal swipe. Much too early makes dizzy like the others. Sent straight at somebody about nine in ten come back, into the far corner about four in ten.
- What is drawn is judged by how its direction turns, not by its size or where it is (`src/input/shape.ts`). The body turns along with the thumb.
- **The purple circle** shows itself for high balls and when somebody runs back by themselves, so the floor stays calm. Whoever wants to stand there has chosen the later moment, and the ring moves over there. As soon as the usual moment would be fixed, the choice is fixed as well.

**No shot is a recipe.** In one rally height and spin are used up, on both sides in the same way and without any chance (`Used` and `LEFT` in `shots.ts`): the second lob of a player reaches 88% of the height of the first, then 78% and 70%. A curve, a snake or a shot around the world right after another one keeps 72% of its sidespin, then 54% and 42%, and comes down further in; any other shot in between brings it back. Opponents who see the same again set off sooner (`again` in `brain.ts`). The first of every kind is as it always was, and style points do not change. Before this, a row of lobs stayed above 2.2 m and every shot around the world had to be answered from outside the table. Now four lobs go 2.2, 2.0, 1.7 and 1.5 m, and the fourth shot around the world is answered 0.7 m beside the middle instead of 1.3 m (`npm run balance:repeat`). Dizzy, who bends nearly every ball, became easier by this and got a little steadier in return.

## 5. Timing

| | Normal shot | Tap | Full power | What happens |
|---|---|---|---|---|
| Perfect | ±45 ms | ±55 ms | ±31 ms | exactly where you aimed, a little faster, and half immune to the spin it came with |
| Good | ±100 ms | ±125 ms | ±67 ms | slightly off |
| Early / late | ±170 ms | ±200 ms | ±115 ms | early dives and is pulled across the body, late floats up and slides outwards |
| Beyond | | | | a miss |

A shot around the world and a snake need a tenth more exactness than a normal shot, and the moment that counts is the end of the drawing. The table shows the bare numbers. *Relaxed* widens them by 35%, *Normal* by 8%, *Pro* narrows them by 18%.

- **The ring can be trusted.** From a third of a second before contact its moment is fixed, whatever the feet still do.
- **No dice.** The same swipe at the same moment always gives the same ball. A mistake to the middle stays in but sits up for a smash; the same mistake to a corner goes out. So the risk is the player's own choice.
- The swing starts as soon as the thumb sets off; the rest of the swipe corrects direction, speed and bend until a moment after contact.
- Screens and fingers are late, by a different amount on every phone. The game learns the player's own delay and allows for it.
- The ring turns gold when the ball is high enough to smash. It can fade away for players who do not need it any more.
- Long rallies get faster (up to 36%), so they build up to something.

## 6. Serving

A quick swipe up is a whole serve: safe and medium fast. A resting thumb throws the ball up, and the swipe that meets it makes one of three others (`src/core/serve.ts`), with the same swipes as in a rally:

| Swipe | Serve | What it is for |
|---|---|---|
| Straight up | **Fast serve**: flat, deep, much topspin | there 0.2 s sooner than the simple one |
| In a curve | **Swing serve**: bends the way it was drawn, more with a rounder swipe | makes them run |
| Down | **Chop serve**: short, backspin | a tap drops it into the net |

The swipe aims, its speed makes the serve faster and deeper, and the ring says when. Badly met, each of them turns into the same slow, high ball. The throw always has the same height: a second gesture for it would only make serving complicated. Between equal players every kind comes back at least nine times in ten and none is clearly the best (`npm run balance:serve`). The rest of the swipe counts until a tenth of a second after the ball is hit, because a bend takes that long to draw. No serve passes the other player further than 1.7 m beside the middle. Opponents serve in their own way (`habit` in `roster.ts`) and sometimes meet the ball badly.

With the ball still in the hand, a quick swipe sideways or down is a dance. The rules are the real ones: own half first, two serves each, a lead of two to win.

## 7. Opponents

The computer plays through the same commands as a thumb, with human limits: reaction time, leg speed, slips that grow under pressure, spin it may misread. It never sees the player's input. Eight characters, each built around one idea that teaches something:

| | Who | Plays | Teaches |
|---|---|---|---|
| 1 | Gramps Gently, retired | soft, to the middle | timing |
| 2 | Polly Parcel, courier | left, right, left, right | footwork |
| 3 | Chip Chopley, lumberjack | chops everything | lifting backspin, no lazy blocks |
| 4 | Dizzy Vinyl, DJ | sidespin | reading curves |
| 5 | Brick Wallace, bricklayer | gets everything back | patience, building the point |
| 6 | Skye Lofty, balloon pilot | lobs | smashing |
| 7 | Smashley Thunders, demolition | smashes whatever sits up | keeping the ball low, blocking, stepping back |
| 8 | The Grand Champ, champion | everything, and learns your favourite corner | mixing it up |

**Gifts.** A ball that sits up high and slow is a chance (`chance()` in `src/core/chance.ts`, weights measured with `npm run balance:chance`: a thousand balls, each answered with every kind of attack). Two things use it.

- **The wiggle** (the owner's wish, 2027-01-02, on trial): a ball that is a gift although it was hit well was the wrong shot, a tap from far back or a chop against topspin for example. It sways by 3 or 4 cm in the first 0.3 s and then flies calmly. Only the picture sways, never the ball, its shadow or the ring. A badly timed ball does not wiggle: the screen says Early or Late already. After a hard ball more is allowed. About 1 in 30 balls of a player who has warmed up wiggles. `WIGGLE.on` in `ballview.ts` switches it off.
- **Opponents take their chances.** Each notices a gift more or less often (`nose` in `roster.ts`, the dial for how dangerous they are) and takes it in their own way (`punish`): Gramps places it gently, Polly plays fast to the other side, Chip short, Dizzy with a strong bend, Brick flat and hard, Skye drops it or hits it from above, Smashley smashes, and the Grand Champ does what the other one is worst placed for. Nobody answers a lob with a lob for fun any more, nobody taps from far back without need, and the third same shot in a row gets less likely. Whoever has been given easy balls lately feels in charge and dares a little more (`comfort`). Somebody who only lobs now wins clearly less than with ordinary shots; for everybody else the tour stays as hard as it was.

**They show off.** On an easy ball (slow, in reach, with time) an opponent may play a shot for show: on *Normal* Gramps with 3 of 100 such balls, Polly 5, Chip 8, Dizzy 12, Brick 15, Skye 20, Smashley 28, the Grand Champ 38 (`flair` in `src/roster.ts`). Less on *Relaxed*, more on *Pro*. It can be seen coming: they turn along or crouch first. It is a gamble for them too and fails more often than their other shots, mostly with the ball on their own head, so it makes them more fun but hardly stronger.

When an opponent slips, the ball mostly floats back instead of flying out: a chance to smash is more fun than a gift.

**Three ways to play.** *Endless rally*: the main one, see section 8. *The tour*: the eight in order, matches to 5. Losing at most one point gives three stars, at most three gives two. An opponent's name stays a secret until they can be played: `isKnown` in `roster.ts` decides, and every screen asks it (`called` in `game.ts`). Whoever is beaten hands over their racket (looks only). Before the first match Gramps tells in five sentences why there is a tour at all (`src/app/tale.ts`): he has watched the player in the park and signed them up. It comes once, can be skipped, and his picture on the page of the tour plays it again. Whoever beats all eight is National Champion: a ceremony with the trophy in the Champs Dome, then a title plate, a sash, a cap, the move "Trophy swing", 500 XP, 300 coins and 100 style points, once for ever.  *Lessons*: thirteen small goals inside real rallies, from turning the phone to emotes, and more for the shots for show (two of them for the jump smash: first the gesture, then the timing), where a tip says what to change after every try that did not work.

**How hard it is**, on *Normal*, in simulated matches with people who react late, tilt inexactly and swipe with a natural scatter (80, 58, 42 and 30 ms):

| Chance to win a match | First day | Warmed up | Good | Expert |
|---|---|---|---|---|
| Gramps | 58% | 100% | 100% | 100% |
| Polly | 38% | 98% | 100% | 100% |
| Chip | 18% | 93% | 100% | 100% |
| Dizzy | 7% | 97% | 100% | 100% |
| Brick | 12% | 88% | 100% | 100% |
| Skye | 3% | 82% | 100% | 100% |
| Smashley | 0% | 38% | 99% | 100% |
| The Grand Champ | 0% | 3% | 89% | 100% |

*Relaxed* and *Pro* move everybody by about one opponent or two: on *Relaxed* a newcomer beats Gramps in 89% and Chip in 45% of the matches, on *Pro* a good player beats the champion in 21%. A rally has 6 to 25 shots, a point takes 11 to 24 seconds.

These people are a model. The play test decides.

## 8. Endless rally

One ball, one opponent after the other, one number to beat: your own. There are always two goals, surviving the next ball and beating the best run.

**The handover.** Win the point and your opponent is out. The ball goes up in a golden arc, the place folds up like a pop-up book, the next place stands up around the table and the next opponent runs in and plays that same ball on, 1.75 seconds after the point. Score, streak and multiplier carry on. In the match this is a phase of its own (`relay`), so it is part of the rules and not only an animation.

**Three balls.** A lost ball costs one, ends the streak and halves the multiplier. The same opponent serves again. After the third the run is over. Every fifth opponent beaten brings a ball back. One single ball was considered and rejected: a beginner would play for ten seconds.

| Points (all times the multiplier) | |
|---|---|
| Return: perfect / good / early or late | 20 / 12 / 8 |
| into a corner / full power / smash | +10 / +10 / +20 |
| around the world / snake / jump smash | +30 / +45 / +45. In simulated runs people who try one with every possible ball get about as many points a minute as those who never do |
| Opponent beaten | 100, and 25 more for each one before; +50 with a smash |
| Streak of 5, 10, 20, 30, 50, 75, 100, then every 50 | 0, 100, 250, 500, 1,000, 2,000, 3,000 (not multiplied) |

**Multiplier**, ×1 to ×10. Good returns fill the ring, perfect ones fill it faster, and each step needs more than the last. Its colour is worn by the badge, the lines of the table and the ball, which changes its design at ×2, ×4, ×6, ×8 and ×10. The ball is always light and warm, never the blue or green of a table; its trail keeps telling the spin.

**The record.** Its bar fills under the score. Three quarters and nine tenths of the way there are announced, and so is the moment it falls; nothing stops for that. Afterwards the bar shines until the run ends. Records are kept per difficulty (score, returns, streak, multiplier, opponents beaten), and a run counts for the easiest difficulty it was played on. They are plain values in one place (`save.ts`), ready to be compared with others one day.

**Who and where.** Eight opponents make a round: Gramps and Polly, then Chip and Dizzy, then Brick, Skye and Smashley, mixed inside each group; the champion closes the round in the Dome. Nine places: the five arenas, three of them again in the evening, and Orbit Station, which opens the second round and is seen nowhere else. The very first run always starts with Gramps in the village hall.

**Nobody gives up a ball.** In the endless rally an opponent who cannot reach a ball at normal speed goes all out for it (their *grit*), and one who sees the arm go back for a smash steps away from the table and blocks. What comes back is weaker and mostly high. Every such effort costs breath, so a point is won by running somebody from side to side or by a second and third smash, not by one ball into the corner. Against the first opponent a good player now needs 22 shots for a point instead of 9.

**Difficulty** comes from the opponents and never from the physics. Each has a normal strength that grows with the number of the stop; from the ninth on everybody plays like a champion in their own style. The *director* (`src/director.ts`) moves that up or down:

| It looks at | and does this |
|---|---|
| Form: opponents beaten in the last 8 runs | A good player meets better first opponents, a beginner gentler ones and a wider ring. Fades out by the tenth |
| Mood of the run: generous (1 in 4), even (2 in 4), stiff (1 in 4) | Generous: weaker opponents, a wider ring, and nobody fights for the record. After two bad runs in a row it always comes (bad: under 60% of the usual score, or under 12% of the record), after seven runs without a record three times as often. Never two stiff runs in a row, none in the first four or after a run below a quarter of the record, and no generous one right after a new record |
| Flow | Beating several without losing a ball makes them better, a lost ball makes the same one ease off |
| Lifeline: last or last but one ball, still far from the record | They ease off, so that a bad start can still become a good run |
| Final stretch: 75% to 125% of the record | In even and stiff runs they play better and better, hardest from 90% to 105%. At 90% the screen says it: "They dig in" |
| Beyond 110% of the old record | Better and better, so that records grow in steps and the new one can be chased again |

All of it are numbers in one table (`RULES`) with a name. Every run is written into a journal on the phone, with the name of the rules, the mood, how each opponent was set, where and how balls were lost, and when the next run began. That is what will be needed once there are real players: compare two sets of rules by how many come back, and send better ones without a new version. Until then simulated people play whole careers against it (`npm run balance:career`):

| From the 13th run on, simulated | First day | Warmed up | Good |
|---|---|---|---|
| A new record | 5% | 13% | 13% |
| Close: at least 75% of it (from the 6th run on) | 6% | 10% | 24% |
| A new record is this many times the old one | 1.6 | 1.3 | 1.1 |

**What was taken from Block Blast, and what was not.** Taken: easier runs after weak ones, moods, the squeeze around the record, rules as data, measuring whether another run follows. Not taken: its rule that looks at the price of the loaded advert and then deals pieces that cannot be placed, shortly before a rescue is offered for watching it. Here every ball stays playable, and the difficulty does not know that adverts exist. The place for them is ready and empty (`src/app/ads.ts`): after the last ball, once per run, one more ball for watching. It is asked only in runs that got somewhere, has no countdown, and is never shown while there is no advert. With `?ads` in the address a pretend advert takes the place: it is offered after every run, and the title has a button to look at it.

| First run on *Normal*, simulated, half of them get at least | First day | Warmed up | Good | Expert |
|---|---|---|---|---|
| Opponents beaten | 3 | 7 | 15 | 28 |
| Points | 1,915 | 11,836 | 56,313 | 242,775 |
| Minutes | 1.5 | 3.2 | 7.1 | 16.0 |

On *Relaxed* it is 4, 8, 20 and 32 opponents, on *Pro* 2, 3, 8 and 17.

**What keeps people playing is the game.** No waiting, no lives to buy, no reminders, no loss that could not have been avoided. The goals of the day are an offer: a day without playing costs nothing. After a run: what was reached, what was new, what was missing, what it has brought, and one button to go again.

**High scores.** The trophy at the top of the title shows the best five runs on each difficulty and, for whoever has friends, the ranking of all of them. See docs/ONLINE.md for friends.

## 9. My player: levels, goals, the locker

A badge on the title page leads to it. What counts is in `src/profile.ts`, what there is to wear in `src/wardrobe.ts`; both know no browser. It counts in the endless rally, on the tour and against friends, not in the lessons.

| | XP (level) | Coins | Style points |
|---|---|---|---|
| Ball that lands | 1 | | |
| Point won, opponent beaten | 5 | 1 | |
| Match finished / won | 8 / 15 | – / 5 | |
| Shot for show that lands, on an easy or medium ball: otherwise / perfect | 2 | | 1 / 2 |
| ... on a serve or a ball of 60 km/h and more | 2 | | 2 / 3 |
| ... on a smash | 2 | | 3 / 5 |
| Goal of the day: easy / medium / hard / top | 40 / 70 / 100 / 130 | 15 / 25 / 35 / 50 | |
| Respect from the other player after a match online, the first ten of a day | | 10 | |
| Petting or feeding, the first five of a day | 5 | | |
| The pet's week, n times a day on 5 days | 40 | 30 × n | |
| New level | | 40 | |

- **Style points come from shots for show and from nothing else.** From the 5th of them in one match or run on all of them count twice, from the 10th three times, from the 15th four times, from the 20th five times (the owner's idea, in its gentler version). What the earlier ones lack comes with the shot that reaches the step. After the 20th every further one counts once, or a run that never ends would pay more by the minute than anything else.
- **Two ways to pay.** Title plates cost style points only. Nearly everything else costs coins or half as many style points, whichever somebody has. Showpieces cost style points only (dragon, ice and neon racket, fairy wings, tiara, all-star shirt, strongman), so they show what somebody can do. Coins cannot be bought with money.
- **From before there were coins** (31 December 2026): all points have become coins, one for one, and a tenth of them came on top as style points. In the saved game the coins therefore stand in the old field `me.style` and the style points in `points`.
- **Levels.** The first takes 200 XP, each further one 40 more, from level 50 on every one the same. Ten things come only with a level (3, 5, 8, 12, 16, 20, 25, 30, 40, 50).
- **How it works** (`src/app/Rules.tsx`, a button in Learn to play) explains stars, the endless rally, XP, coins, goals, pets, the locker and lobbies, for whoever wants to read it. Its numbers come from the constants of the game. The tab Goals only shows the level and the goals.
- **Goals of the day grow with the level**: 4 at the start, then 5 (level 5), 6 (10), 7 (20) and 8 (35). Every kind is a ladder (land 40, 60, 100 ... balls) and the level picks the rung. New kinds come when somebody is ready for them: shots for show, the jump smash, shots for show against hard balls. New at midnight, never two of the same sort on one day, reaching all of them brings extra coins. They count side by side, so 20 to 25 minutes can finish a day. One swap a day, two from level 20.
- **Name and title plate.** The name stands at the top of My player, on the score board, before a match and in results. Only friends see what somebody typed. A plate is a banner with its own title on it (`src/app/plates.tsx`), 28 of them: one free, seven to buy, seven to unlock by doing something and then buy, seven that come with a level (5, 10, 15, 20, 30, 50, 75), five for something hard and one for the National Champion. What has been done in a whole life is counted in `life` in the saved game. Plates for seasons come with a ranking, if there ever is one.
- **Pets** (`src/render/pets.ts`, `src/care.ts`): cat, dog, bunny, ferret, parrot, bee, hummingbird, crab, frog or none, free for everybody. Each can have a name, which stays on this phone. In a match the pet has a fixed place beside the table on its player's own half: one's own near us on the right, a friend's beyond the net on the left. It faces whoever holds the phone and never leaves its place while they play, also when the camera leans (the owner's wish: running along behind the player and staying in a corner of the picture both looked wrong). Those with wings sit on the floor. After a point it jumps, or droops. Before the match it is there already; when the camera goes to a player on a wide screen it walks around the table to them. Friends see each other's; computer opponents have none. In My player it can be petted and fed, each again after 15 minutes, which is shown as a time of day and never as a ticking clock. The goal of the week begins with once a day on any five days and grows by one with every week that is managed, up to five times a day. A missed week changes nothing.
- **Boy or girl** is the first choice in the locker. It changes the build (narrower shoulders, a waist, slightly wider hips, slimmer neck, arms and legs; modest, for all ages) and, if it still is the usual one, the hair. Nothing else: skirts and lashes are a choice like everything in the locker. All clothes are there for both. Under every skirt there are shorts.
- **The locker** has 21 parts from the hair to the dance after a win, with the plate and the pet. Whatever is free or owned is worn with a tap; everything else can be tried on first. Everything to wear costs 35,200 coins together, the showpieces and plates for style points only come to 9,580. Skin, hair, eyes and the usual colours are free, rackets won on the tour stay the player's own. Friends see the outfit and the level in the lobby and in the match, and the stickers wear it too.
- **Everybody sees the same two people.** A colour that somebody has chosen is seen on all phones. If both wear the usual orange, the one who came later plays in purple, also on their own phone (`later` in `src/wardrobe.ts`).
- **Rackets** are modelled, not printed: a paddle with plies, sponge, rubber and a wound handle, and on it whatever stands out (`src/render/bat.ts`). The pictures in the locker are taken of the model itself.
- **Told at the right moment.** Style points stand at the shot itself ("+1 style, 2 more for ×2"). Goals and levels wait until the ball rests; in the endless rally, where it never does, they take the line of the record. The card at the end adds everything up.
- **Fair.** Nothing in the locker makes anybody play better, and nothing hides anything: the ball keeps the colour of its spin. No real money, no countdowns, no streaks of days that can be lost, no reminders.
- **Where it is kept:** on the phone, like everything else. The browser is asked not to throw it away, and a backup code in the settings takes it to another phone. Whoever played before there were levels began with a head start, at most level 5.

How long it takes, with 20 minutes a day (`npm run balance:xp`, simulated people who land 3 to 18 shots around the world and 1 to 8 snakes a day):

| | Level after a day / week / month / two months | Coins after a week / month / two months | Style points after a week / month / two months |
|---|---|---|---|
| First day | 4 / 13 / 30 / 44 | 1,300 / 4,700 / 9,200 | 40 / 220 / 420 |
| Warmed up | 4 / 15 / 35 / 52 | 1,700 / 6,800 / 13,500 | 260 / 1,070 / 2,080 |
| Good | 4 / 16 / 38 / 57 | 1,800 / 7,100 / 14,700 | 350 / 1,450 / 2,890 |
| Expert | 5 / 17 / 41 / 63 | 1,600 / 6,900 / 14,400 | 1,200 / 5,100 / 10,200 |

Looking after the pet comes on top: at most 25 XP a day, and 40 XP and 150 coins a week.

XP per minute is about the same in the endless rally and on the tour, so nobody has to play what they like less.

## 10. Look, sound, feel

- Rounded, soft, bright; no dark outlines (that is Whabbam!'s look). The sport's own things are the design: table blue with white lines, orange ball, red and black rubber, and the umpire's flip-card scoreboard for all numbers.
- Every move is a row of key poses (`src/render/moves.ts`) with squash, stretch and follow-through. Arms have elbows, are never longer than 58 cm except in the moment of a hit, and go around the head, never through it.
- Only the big shapes of a figure throw a shadow (`lean` in `shape.ts`): that saves a third of all triangles.
- Characters with big heads, bendy arms and faces that react. They get ready, wind up, stretch, celebrate and sulk. The racket leaves a streak in the colour of the spin. Shots on the run become a lunge; a late dash or a ball far away becomes a dive with a landing. That is only for the eye: reach and timing come from the rules. Arms may stretch, legs never do.
- At the table the players are drawn at 87% of their size in the menus, or they would look like giants next to the wide table. It is only for the eye: reach and speed stay the same. An experiment of 2026-12-30; if it does not feel right, the owner wants the narrower table and closer view of commit c1a1304 back.
- Six arenas: village hall, forest deck, rooftop disco, pier beach, the Champs Dome, and Orbit Station with the Earth under its floor windows. Hall, forest and beach also exist in the evening. In the endless rally the next one is built while the ball is not in play, so changing over costs no time. The audience follows the ball with its heads.
- Nothing big is written over the table while the ball is in play.
- Every hit is felt: sound, ring, spark, a short buzz, a breath of stillness on a smash. A *calm picture* setting turns shaking and flashes down.
- Sound and music are made in code. The music gains instruments as the rally gets longer and the multiplier higher.
- Every arena has its tune, and so have My player and the tour. A won match, a lost one and the end of a run each have a short melody of five to seven seconds, and then it is quiet until the player goes on. One tune fades out before the next one begins, so there are never two. With the music off a won or lost match still has its few notes.
- 60 pictures a second on a mid-range phone; the resolution adapts by itself. Menus draw 30 and the pause 12, which saves battery.

**What players can rely on** (release check, January 2027)

- A star, a record and everything earned are saved the moment the last ball is decided, whatever happens to the phone after that.
- A run that is left from the pause counts like one that is over: record, goals and XP (the owner's decision, 2027-01-02). Only the journal writes down that it was left, so that it does not count for the player's form.
- The game starts without internet once it has been opened before. An update comes with the next start, never during a match.
- A saved game that is damaged is replaced by its second copy. If the phone refuses to save, the game says so.
- Nothing ends in an empty or frozen page: there is always a button to load again, and details to copy for whoever wants to report it.
- Friends don't type messages to each other for now. They have phrases and stickers (the owner's decision: players from 13 on, and nobody who watches over a chat).
- The very first start asks for the month and year of birth, on two dials. Whoever is under 13 plays everything but online: no lobby, no friends, no line to the meeting place, and a note right after the answer explains it, as does a friend's link. The answer stays on the phone. Nobody knows the day, so a birthday counts from the next month on.
- Whoever has set larger letters on the phone gets them in the menus too, up to 30 % larger, and no button is cut off.
- "Your data" in the settings says what is saved where, deletes what is online, and can start over.

## 11. How it is built

```
src/core    the rules: ball, shots, timing, match, computer opponent. No screen, no browser. 120 steps a second, repeatable
src/input   sensor -> lean, thumb -> stroke, circle or S, keyboard and stick as fallback
src/render  three.js: arenas, characters, ball, effects, camera
src/audio   sounds and music, made in code
src/app     React: menus, score, settings, tutorial. Never touches the 3D scene directly
src/net     what two phones would tell each other, and a match that runs on it
src/profile.ts, src/wardrobe.ts   levels, goals, coins and style points; what there is to wear, and an outfit as a short code
```

`core` reports events (`hit`, `bounce`, `point`...). Graphics, sound, vibration, tutorial and network all listen to the same ones.

**Between the points** (all modes): swipe up to throw the racket and catch it, sideways to dance (two dances), down for a bow. At the bottom lie two phrases that fit what has just happened, the four stickers used last, and one orange button for everything else: 12 stickers, 18 emojis, 36 phrases (nice, cheeky) and 8 moves, on five pages without scrolling. A sticker shows the player's own character, drawn by the game itself (`src/render/studio.ts`), so every opponent has their own as well. Computer opponents answer most of the time and wait up to eight seconds with their serve while somebody chooses. Everything of it is over the moment the ball is thrown up. The last two lessons teach it.

**Controls** (in the settings and in the pause): moving, shots and emotes in a few words each, to look something up in the middle of a match. In a match against people the pause has only Continue and Leave: nobody lets the other one wait to look at the settings. In the lobby and on the online page a gear opens them.

**Online play** (docs/ONLINE.md): a lobby for friends where the winner stays. The random opponent is built but closed since 2027-01-01 ("Coming Soon", `STRANGERS` in `src/app/club.ts`) until there are enough players for short waits. The host names the lobby and chooses the arena, which everybody sees behind it. After a match all are back in the lobby: who won, the wins of everybody, who plays next. Friends who wait sit in the stands behind the opponent on everybody's phone: they watch live, throw emojis that land beside the table, and what they write appears above their head. Each phone decides about its own racket, so nobody's hit is ever refused because of a slow line. A hit is one small message (place, speed, spin); the ball's flight of about a second hides the delay, and a ball flying away from you is slowed a few percent to make up for the rest. The ball flying towards you always has its true speed, or your timing would be worth nothing. Tested with two matches joined by a simulated bad line that also breaks, while both players keep pausing. A short break of the line is not even noticed as long as one of the two ways works; if both are gone, the picture stops with a small note and goes on by itself. Phones that cannot reach each other use a relay nearby, and the number at the top says which way it is. The phones meet at a small Cloudflare Worker (`meet/`); without it the game is built without this mode. Decided by the owner 2026-12-30.

## 12. Order of work

1. Ball, table, shots, timing, rules, computer opponent; tuned with simulated matches
2. Tilt and thumb; tested with a simulated phone in every grip
3. 3D scene, characters, effects, camera
4. Score, menus, calibration, tutorial, settings, sound
5. Network layer
6. **Play test on a real phone**, then tune from what it feels like
7. Online: lobby and random opponent (built and first played between real phones on 2026-12-30), with stands for those who wait
8. Shots for show, levels, goals of the day and the locker (2026-12-31)
9. Jump smash, opponents who show off, names and title plates, growing goals, pets (2027-01-01)
10. Later, if wanted: playing with strangers for fun and for a ranking, the pet as a partner while waiting, seasons, two against two, more arenas, comparing records

## 13. How it is tested

- `npm test`: physics, aim, timing, rules, gestures, tilt, network, lessons, saving, web server; and that every opponent plays in character, gets harder one after the other, and never reacts to a swipe before the ball is hit.
- `npm run e2e`: the finished game in a browser, from broken starts to friends in a lobby (`e2e/`). Runs before every publishing.
- `npm run balance`: thousands of points between simulated players of different skill and every opponent.
- `npm run balance:run`: whole endless rallies of the same simulated players.
- `npm run balance:career`: the same people run after run, each with their own history and record. The tool for trying new `RULES`.
- A robot plays the real game in a browser through real touch and sensor events.
- What only a person can judge: whether tilting feels natural, whether hits feel good, whether losing feels fair.
