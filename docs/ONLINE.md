# Playing online

**Play online** on the title page is for friends. A second way, a random opponent, is finished but closed (since 2027-01-01): its button is dark and says "(Coming Soon)". `STRANGERS` in `src/app/club.ts` opens it again.

- **Lobby with friends.** One link for everybody, up to eight. The first two of the line play, the winner stays, the loser goes to the end. Whoever waits can sit in the stands: they watch the match live, throw emojis, and what they write appears in a bubble above their head, on everybody's phone. With two people it is a plain match with rematches.
  **The lobby is home.** After every match everybody is back there: it says who won and how, shows the wins of all, who plays next, and "Play next" for those two. Whoever sat in the stands is taken along to the next match by itself, unless they got up or are writing. Whoever opened the lobby is in control of it and chooses its name, its arena (or "Surprise arena", another one every match) and the points to win: 3, 5 or 7, from the next match on. A key beside the name shows who it is, and they can give it to somebody else (`handOver` in `room.ts`), who can give it back. Asking is done with phrases ("Shorter games?", "Can I have control?"), and whoever is in control gets a button beside the last request. If they are away, the first one who is there can choose; if they leave for good, that person is in control. Behind the lobby everybody sees that arena, and on its court the two who play next, with their names; the winner of the last match is cheered there first.
- **Random opponent** (closed for now). The first two who look for a match get each other. Nothing that somebody has typed is ever shown to a stranger: names come from a list in the game and there is no chat, only the faces, phrases and moves that every game knows. After a match there is a result card with "Rematch" or "Find another".

## Who does what

| | |
|---|---|
| `src/net/online.ts` | One rally: what the two phones tell each other. Each phone judges its own racket and every ball that flies towards its own player |
| `src/net/duel.ts` | One match: ready, pause, silence, reload, rematch. After every interruption the point is played again, from a score both agree on |
| `src/net/wire.ts` | Two ways to the other phone at once: the first copy of everything counts, and either way may break and come back |
| `src/net/direct.ts` | The short way from phone to phone (WebRTC), straight or over a relay nearby |
| `src/net/watch.ts` | The stands: plays the match of two others again from what they tell each other |
| `src/net/meeting.ts` | The line to the meeting place. Repairs itself |
| `src/app/club.ts` | The lobby or the stranger as this phone sees it |
| `meet/room.ts` | The line of a lobby, without any network, so that it can be tested |
| `meet/pass.ts` | Passes for the relay: who gets one and how many there are a day |
| `meet/check.ts` | Asks Cloudflare whether the key for the relay works, every time the game is published |
| `meet/worker.ts` | The way into the meeting place, a Cloudflare Worker |
| `meet/rooms.ts`, `queue.ts`, `desks.ts` | Its three kinds of Durable Objects. One `Rooms` per lobby passes messages on and keeps the line; an hour after the last one has left it forgets the lobby |
| `meet/desk.ts` | The rules of a player's desk: friends, invitations, high scores. Pure, tested in `test/desk.test.ts` |
| `src/app/friends.ts`, `src/app/Friends.tsx` | The same from the phone: the line to the desk, and the lists, invitations and high scores on the screen |

**Points to win.** The lobby's number is only a wish for the next match. Both phones say in `State` what they would begin with (`wish`) and what the running match is played to (`to`, 0 before it begins). Both begin with the wish of seat 0, and a match that has begun on one of them keeps its length through pauses and reloads. The first of the two reports the number with `start`, so the stands play to the same one (`plays`).

**Respect.** After a match each of the two can give the other Respect, once (`respect` in `room.ts`). The meeting place checks that they have just played each other, keeps it with a number of its own and tells it with every state until the other phone says that it is saved (`took`). That phone remembers the last 60 numbers, so neither a broken line nor a reload nor a second tab books one twice. It brings 10 coins, for ten a day at most, or two friends could farm them with quick matches. Coins are kept on the phone, so the meeting place can make sure that a Respect is real, not what somebody does to their own saved game.

**Names of pets** go to the meeting place together with the clothes, for lobbies only, and are forgotten with the lobby. Strangers never see them, because they are typed.

**Outfits and levels.** What somebody wears and their level are one code of at most 40 characters, title plate and pet included (`src/wardrobe.ts`). The meeting place gets it when a phone comes in and again whenever something changes (`wear`), and hands it on without understanding it, so everybody in the lobby sees it before the first ball. The two who play also tell each other (`hi`). Whatever a phone does not know, because it comes from a newer game or is junk, is the usual. Games from before there was a locker show everybody in the usual clothes and can still play along.

**Two ways at once.** Through the meeting place a message travels phone, server, phone, and one lost packet holds up everything behind it. On mobile data that was 450 ms and stutters (first real report, 2026-12-30). So in a lobby the two phones also open a direct way. Everything goes both ways and the first copy counts; hits and points are numbered, come out in order and only once, and are repeated on the direct way every 50 ms until they are confirmed. Nobody has to notice when the direct way closes, and it is opened again: a few times soon, then every half minute, and at once when the long way comes back after a break, because then the phone has often changed its network.

**The relay.** Many mobile networks do not let phones reach each other. For those there is a relay (Cloudflare's TURN servers), which stands near the players, while the meeting place may be a continent away. The phones find out by themselves which way is the shortest that works. A pass for the relay is good for an hour and only handed to the two who play in a lobby; the same person gets the same one for 25 minutes, and there are at most 120 a day for everybody together, so that nobody can run up a bill with the owner's key. Without a pass, or when they are used up, the match just takes the long way. During a match the number at the top says which way it is: `90 ms direct`, `relay` or `server`.

On the direct way both phones learn each other's internet address. That is fine among people who have sent each other a link, but **never between strangers**: a random match always goes through the meeting place. The address of a phone as seen from outside comes from Cloudflare's free STUN server.

**A broken line does not stop a match.** On mobile data the line to the meeting place breaks all the time (second report from real phones, 2026-12-31: the match stopped at every break and asked both to get ready again). So:

- Whenever both are on the long line again, both ends say who they are and how far they have heard (`greeted` in `wire.ts`). If they still know each other, only what is missing is sent again. Only if one of them has forgotten everything, because the page was loaded again, both begin anew, and the duel agrees on the score.
- As long as one of the two ways works, nobody notices anything. Whether the other phone is still there is only for the duel to say: four seconds without a word on either way.
- Then the picture stops with a small "Waiting for…", and as soon as they are heard again play goes on by itself; the point is played again. Only after eight seconds, after a pause or another app the match asks both to get ready.
- **Nothing depends on a word that is said only once.** Each phone says what it is doing (playing, ready, there, paused, in another app, in the lobby, match over) whenever that changes, and again every second together with its sign of life. The newest word counts. Until version 6 "I need a moment" was said once and ended only with "I'm ready", so two who were away at the same time waited for each other for ever (third report from real phones).
- Whoever comes back from another app gets ready at once. Only a pause that somebody has tapped lasts until "Continue".
- "Leave the match" leads back to the lobby, not out of it (the owner's decision, 2027-01-02). The match stays open: when both have tapped "Play" it goes on with the same score. If somebody else is waiting for their turn, whoever left has a minute, as before a match (`out` in `meet/room.ts`); then the next one plays. Only the arrow in the lobby gives up the place.
- If both are there and nothing happens for ten seconds, the phones introduce themselves again (`again` at the meeting place) and agree on the score. After fifteen seconds of waiting without a plain reason there is also a button, "Connect again".
- Nobody is cut off for looking at another app. The phone says so, and the others read "in another app" instead of "no connection". If somebody else is waiting for their turn, 40 seconds are enough in both cases.
- After a break every phone reports again how its match stands. Matches have numbers, so that nothing counts twice.

**When an answer is late** the ball flying away is slowed by the longest delay seen just now, not only by the usual one, and it lingers at the opponent's racket instead of flying on and jumping back. When a throw and a serve arrive together after a hiccup, the serve waits until there was as much warning as there was over there.

**The other one is seen at what they are doing.** With the place of a player goes how far their body has turned along with a drawing thumb (`turn`) and whether they are letting the ball drop for a snake (`low`). So the turn is seen from its beginning, and the ball flies on to where it will really be hit instead of waiting at the usual place.

**Watching costs the players nothing.** Those who watch send nothing to the players. The meeting place passes every message of a match on to the other player first and to the stands after that. In the stands the ball flies a little slower on its way to each player, by as much as that player's answers usually need, so that it is just there when the answer comes. Whoever comes in late, loses the line or puts the phone away begins again with the next serve, from the score of the meeting place.

Bubbles and emojis belong above the opponent and beside the table, never over it. One bubble at a time; the meeting place limits how often somebody may write or throw. Strangers have no stands and no chat. **Friends choose instead of typing** (`TYPING` in `src/emotes.ts`, off since 2027-01-01, the owner's decision): phrases and stickers go over the line as a number, and the meeting place adds the text itself, so that games from before the change show it too. Typed messages are refused there as well. Names of players and lobbies are still typed. The last 100 messages stay, to scroll back to; a message written while the line is away for a moment is sent as soon as it is back.

**Stickers, emojis, phrases and moves** (`src/emotes.ts`) go to the meeting place as a number and from there to everybody in the room, not along the match's own two ways: they are never urgent, and the last "Good game!" has to arrive although the next pair is already set. The numbers must never change, only new ones may be added; a game drops numbers it does not know. The other phone shows them only while the ball rests. At most one every 0.4 seconds, and they can be switched off in the settings.

Both players get the same help (`even()` in `src/app/lobby.ts`): same timing windows, same footwork. Only how late their swipes arrive stays each player's own.

A phone could lie about its own hits. Among friends that does not matter; before there is ever a ranking it has to be solved.

`VERSION` in `online.ts` goes up whenever two versions of the game could no longer play each other. It is 10 since both phones agree on the points to win (January 2027): both friends need the new game.

## Friends

In a lobby everybody can ask the others to be friends; both have to say yes (`asks` and `pals` in `room.ts`). A no is not told. From then on each of the two has a **desk** at the meeting place, one small Durable Object per player (`Desks` in `worker.ts`).

- **What is kept there:** a number, the name, the code of the outfit with the level, the best run on each difficulty, the list of friends (number and name) and open invitations. Nothing else. Whoever has no friends has no desk. It is deleted with the last friend, 180 days after the last visit, or at once by "Delete my online data" in the settings (`forget` in `desk.ts`), which also takes the player off every friend's list. A new field here has to be added to the page "Your data" (`src/app/Data.tsx`).
- **Only from 13 on** (`mayMeet` in `src/app/age.ts`): a younger player's phone never calls the meeting place. If it has friends from before the age was asked, it takes its desk away once and closes the line. The age itself is never sent, so the meeting place can't check it.
- **Who can see it:** the phone opens its desk with a secret random number (`desk` in the saved game, also part of the backup code, so friends move to a new phone). It never stands in a web address (`src/net/hello.ts`), because addresses end up in logs. Others only know a number made out of that one (`idOf`). With it they get nothing unless they are on the desk's list.
- **Both desks have to agree.** A friendship is written on both or on none. If one of them could not be reached when it ended, the other notices the next time it asks (`list`) and crosses it out.
- **Whether a friend has the game open** is asked only while somebody looks at the list, every 12 seconds. There are no messages to phones that don't have the game open: for those the button sends the link.
- **An invitation** stands for three minutes, is taken back when the lobby is closed, and comes again after a reload. It never appears while the other one is playing (`Invitation`): it waits until the match or the run is over.
- No more than 50 friends, five phones or tabs at once, and one invitation to the same friend every two seconds. A phone repeats an invitation until the desk has said what became of it.

High scores are what each phone says about itself. Among friends that is enough; a list for the whole world would need runs that can be checked.

## Setting it up, once

1. Make a free account at Cloudflare and open **Workers & Pages** there once, so that it gives the account its address.
2. **My Profile, API Tokens, Create Token**, template **Edit Cloudflare Workers**. Choose your account, and for the zones "All zones".
3. In this repository on GitHub: **Settings, Secrets and variables, Actions, New repository secret**. Name `CLOUDFLARE_API_TOKEN`, value: the token. It belongs nowhere else.
4. Run the workflow again (**Actions, Publish the game, Run workflow**).

For the relay (optional): Cloudflare dashboard, **Realtime, TURN Server**, create a key. Its two parts go into the same place on GitHub as `TURN_KEY_ID` and `TURN_KEY_API_TOKEN`. The workflow passes them on to the meeting place without showing them, and says in its notes ("Relay") whether the key works and, if not, what looks wrong with it. To switch the relay off, delete the key at Cloudflare.

The workflow publishes the meeting place first and builds the game with its address. Without the secret the game is built without the online mode, and the button is not there.

## Trying it on one computer

```
npx wrangler dev --config meet/wrangler.jsonc --port 5197
VITE_MEET=http://127.0.0.1:5197 npm run dev
```

Open the game in two different browsers (or one of them in a private window): two tabs of the same browser count as the same phone.

## Is it up?

Every 30 minutes `.github/workflows/watch.yml` loads the published page and opens a lobby (`tools/alive.ts`). If that fails three times in a row, GitHub mails the owner. If online play is full or down, players read that there is no answer, and everything else in the game goes on.

## What it costs

Nothing up to 100,000 requests a day; 20 messages count as one request. Measured on 2027-01-01: a match of five minutes needs about 200 while the phones hear each other directly, and about 600 if they don't or if somebody watches. That makes 160 to 500 matches a day. After that new matches fail until midnight UTC. Nothing is ever charged on the free plan.

Three things keep it that low:

- **Positions** are most of the messages. While the direct way works and nobody watches, the meeting place gets only every fifth (`watched` in `src/net/wire.ts`). Points, shots and stops always go both ways.
- **Writing:** a lobby is written down only when something has changed, once a second at most (`keep` in `meet/rooms.ts`).
- **Limits** (`meet/limit.ts`): so many messages and changes for each person, and so many new lines a minute from one internet address (`VISITS` in `meet/wrangler.jsonc`). That address is counted for a minute and never kept. Who gets no answer tries again quickly for a few seconds, because a match may be waiting, and then more and more slowly (`patience` in `src/net/meeting.ts`).

Friends add a little: opening the game costs one request, and looking at the list one per friend every 12 seconds. Ten friends, looked at for a minute, are about 50 requests.

The relay is free up to 1,000 GB a month and costs $0.05 per GB after that. An hour of play is about 0.05 GB.

A lobby stays where it was opened first. Phones in South Asia and the Gulf ask for a place in South-East Asia, because Cloudflare would sometimes choose Europe for them; it is a wish, not a promise.
