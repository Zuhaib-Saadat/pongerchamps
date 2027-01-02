// What a player can say without typing: stickers of their own character, emojis, short phrases, and moves with the whole body.
// Only these, so strangers may use them too. The numbers go over the line to other phones, and somebody there may have an older
// game: never change one, only add new ones at the end of a list.
import type { Mood } from './render/face.ts';
import type { Act } from './render/ponger.ts';
import type { Pose } from './render/studio.ts';

export interface Emote {
  kind: 'sticker' | 'face' | 'word' | 'move';
  /** What is shown; the name of a sticker or a move. */
  text: string;
  act?: Act;
  /** Seconds. */
  len?: number;
  mood?: Mood;
  /** How its picture is drawn. */
  pose?: Pose;
}
const FACES: [string, Mood, Act?][] = [
  ['😂', 'happy', 'hop'],
  ['😎', 'smug'],
  ['😱', 'shock', 'hop'],
  ['😭', 'sad', 'sulk'],
  ['❤️', 'happy', 'hop'],
  ['🔥', 'effort', 'pump'],
  ['👏', 'happy', 'hop'],
  ['👍', 'happy', 'pump'],
  ['🙏', 'happy', 'bow'],
  ['😅', 'happy', 'shrug'],
  ['🤔', 'smug'],
  ['😡', 'effort', 'pump'],
  ['🤯', 'shock', 'dizzy'],
  ['🥳', 'happy', 'hop'],
  ['😴', 'sad', 'sulk'],
  ['👻', 'shock', 'hop'],
  ['🐌', 'smug', 'shrug'],
  ['🏓', 'happy', 'pump'],
];
const WORDS: [string, Mood?, Act?][] = [
  ['Hello!', 'happy', 'wave'],
  ['Good luck!', 'happy', 'bow'],
  ["Let's go!", 'effort', 'pump'],
  ['Yes!', 'happy', 'pump'],
  ['Too easy!', 'smug', 'shrug'],
  ['Lucky me!', 'happy', 'shrug'],
  ['Nice shot!', 'happy'],
  ['Oops!', 'shock', 'shrug'],
  ['So close!', 'sad'],
  ['What a rally!', 'happy', 'hop'],
  ['Good game!', 'happy', 'bow'],
  ['Again!', 'effort', 'pump'],
  ['Thanks!', 'happy', 'bow'],
  ['Wow!', 'shock', 'hop'],
  ['My turn now!', 'effort'],
  ['Well played!', 'happy', 'bow'],
  ['Phew!', 'shock'],
  ['You got me!', 'happy', 'shrug'],
  ["We'll see!", 'smug'],
  ['Nice try!', 'happy'],
  ['Next, please!', 'smug', 'wave'],
  ['Sorry!', 'sad', 'bow'],
  ['Unlucky!', 'sad', 'shrug'],
  ['Respect!', 'happy', 'bow'],
  ['One more?', 'happy', 'wave'],
  ['Ready?', 'smug'],
  ['Bye!', 'happy', 'wave'],
  ['Is that all?', 'smug', 'shrug'],
  ['Watch this!', 'effort', 'pump'],
  ['I meant that!', 'smug', 'shrug'],
  ['Blame my racket!', 'sad', 'shrug'],
  ['The sun got me!', 'sad', 'shrug'],
  ['Was that the ball?', 'shock', 'shrug'],
  ['Just warming up!', 'smug', 'pump'],
  ['Too slow!', 'smug'],
  ['Bring it on!', 'effort', 'pump'],
  ['Catch me!', 'smug', 'hop'],
  ['Oh no!', 'shock', 'sulk'],
  ['No way!', 'shock', 'shrug'],
  ['One moment!'],
  ['Be right back!'],
  ['Where are you?'],
  ["Who's next?"],
  ['Your turn!'],
  ['Last one for me!'],
  ['Coming!'],
  ["I'm next!"],
  ['Give me a sec!'],
  ['Shorter games?'],
  ['Longer games?'],
  ['Can I have control?'],
  ['Can I invite friends?'],
  ['Sure!', 'happy'],
  ['Not now!'],
  ["I'll just watch"],
  ['Bad connection!'],
  ['Got to go soon!'],
];
const MOVES: [string, Act, number, Mood, Pose][] = [
  ['Racket flip', 'trick', 1.7, 'effort', { mood: 'happy', act: 'trick', at: 0.38, body: true }],
  ['Disco', 'disco', 3.7, 'happy', { mood: 'happy', act: 'disco', at: 0.32, body: true, with: 'notes' }],
  ['Twist', 'twist', 3.2, 'happy', { mood: 'happy', act: 'twist', at: 1.08, body: true, with: 'notes' }],
  ['Bow', 'bow', 1.6, 'happy', { mood: 'blink', act: 'bow', at: 0.5, body: true }],
  ['Air guitar', 'guitar', 2.6, 'effort', { mood: 'sing', act: 'guitar', at: 0.52, body: true, with: 'notes' }],
  ['Robot', 'robot', 3.6, 'focus', { mood: 'focus', act: 'robot', at: 0.42, body: true }],
  ['Spin', 'spin', 2.4, 'happy', { mood: 'laugh', act: 'spin', at: 1.5, body: true }],
  ['Party', 'cheer', 2.4, 'happy', { mood: 'laugh', act: 'cheer', at: 0.3, body: true, with: 'party' }],
  ['Trophy swing', 'trophy', 2.8, 'happy', { mood: 'laugh', act: 'trophy', at: 0.5, body: true }],
];
const PICS: [string, Mood, Act | null, Pose][] = [
  ['Haha', 'laugh', 'laugh', { mood: 'laugh', with: 'joy', tilt: 0.08 }],
  ['Cool', 'smug', null, { mood: 'smug', shades: true, tilt: -0.05 }],
  ['Whoa', 'shock', 'hop', { mood: 'shock', with: 'shock' }],
  ['Crying', 'sad', 'sulk', { mood: 'sad', with: 'tears' }],
  ['Love it', 'happy', 'hop', { mood: 'happy', with: 'hearts', tilt: -0.07 }],
  ['On fire', 'effort', 'pump', { mood: 'effort', with: 'flames' }],
  ['Angry', 'focus', 'pump', { mood: 'focus', with: 'steam' }],
  ['Phew', 'sad', 'shrug', { mood: 'blink', with: 'sweat', tilt: 0.07 }],
  ['Yawn', 'blink', 'sulk', { mood: 'blink', with: 'zzz', tilt: 0.12 }],
  ['Hmm?', 'smug', 'shrug', { mood: 'smug', with: 'ask', tilt: -0.1 }],
  ['Dizzy', 'dizzy', 'dizzy', { mood: 'dizzy', with: 'stars', tilt: 0.1 }],
  ['Hooray', 'happy', 'cheer', { mood: 'laugh', act: 'cheer', at: 0.3, with: 'party' }],
];
const WORD = 20,
  MOVE = 90,
  STICKER = 100;

export const EMOTES: ReadonlyMap<number, Emote> = new Map<number, Emote>([
  ...FACES.map(([text, mood, act], i) => [i, { kind: 'face', text, mood, ...(act ? { act } : {}) }] as [number, Emote]),
  ...WORDS.map(
    ([text, mood, act], i) => [WORD + i, { kind: 'word', text, ...(mood ? { mood } : {}), ...(act ? { act } : {}) }] as [number, Emote],
  ),
  ...MOVES.map(([text, act, len, mood, pose], i) => [MOVE + i, { kind: 'move', text, act, len, mood, pose }] as [number, Emote]),
  ...PICS.map(
    ([text, mood, act, pose], i) => [STICKER + i, { kind: 'sticker', text, mood, pose, ...(act ? { act } : {}) }] as [number, Emote],
  ),
]);
/** What the four swipes do while the ball rests. */
export const TRICK = MOVE,
  DISCO = MOVE + 1,
  TWIST = MOVE + 2,
  BOW = MOVE + 3,
  /** Only the National Champion can do this one. */
  TROPHY = MOVE + 8;
export const STICKERS: readonly number[] = PICS.map((_, i) => STICKER + i);
export const [HAHA, COOL, WHOA, CRYING, LOVE, FIRE, ANGRY, PHEW, YAWN, HMM, DIZZY, HOORAY] = STICKERS as unknown as [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];
const word = (s: string) => {
    const i = WORDS.findIndex(w => w[0] === s);
    if (i < 0) throw new Error(s);
    return WORD + i;
  },
  words = (...l: string[]) => l.map(word) as readonly number[];

/** Whether friends may also write to each other what they like in the lobby and the stands. Off: then there is nothing anybody would have to
    watch over (the owner's decision, 2027-01-01). The meeting place keeps to it as well. Names of players and lobbies are typed all the same. */
export const TYPING: boolean = false;
/** What can be said in the lobby, next to the stickers, and in the stands. */
export const LOBBY = words(
  'Hello!',
  'Ready?',
  "Let's go!",
  'Coming!',
  'Give me a sec!',
  'Sure!',
  'Not now!',
  'Shorter games?',
  'Longer games?',
  'Can I have control?',
  'Can I invite friends?',
  'Where are you?',
  "Who's next?",
  'Your turn!',
  'My turn now!',
  'Good luck!',
  'Good game!',
  'Well played!',
  'One more?',
  'Again!',
  "I'll just watch",
  'Last one for me!',
  'Got to go soon!',
  'Bad connection!',
  'Thanks!',
  'Sorry!',
  'Be right back!',
  'Bye!',
);
/** Requests to whoever is in control of the lobby, who can say yes to them with one tap. */
export const [SHORTER, LONGER, CONTROL, INVITE, SURE] = words(
  'Shorter games?',
  'Longer games?',
  'Can I have control?',
  'Can I invite friends?',
  'Sure!',
) as unknown as [number, number, number, number, number];
/** Said by older games only: no longer on offer. */
export const RETIRED = words('One moment!');
export const STANDS = words(
  "Let's go!",
  'Nice shot!',
  'Wow!',
  'What a rally!',
  'So close!',
  'Unlucky!',
  'Nice try!',
  'No way!',
  'Oh no!',
  'Good luck!',
  "I'm next!",
  'Shorter games?',
  'Good game!',
  'Well played!',
  'Respect!',
  'Hello!',
  'Bye!',
);

/** The pages of the tray. */
export const PAGES = [
  { id: 'stickers', name: 'Stickers', all: STICKERS },
  { id: 'emojis', name: 'Emojis', all: FACES.map((_, i) => i) },
  {
    id: 'nice',
    name: 'Nice',
    all: words(
      'Hello!',
      'Good luck!',
      'Ready?',
      'Nice shot!',
      'Wow!',
      'What a rally!',
      'So close!',
      'Unlucky!',
      'Oops!',
      'Sorry!',
      'Thanks!',
      'Respect!',
      'Well played!',
      'Good game!',
      'One more?',
      'Phew!',
      'You got me!',
      'Bye!',
    ),
  },
  {
    id: 'cheeky',
    name: 'Cheeky',
    all: words(
      "Let's go!",
      'Bring it on!',
      'Watch this!',
      'Too easy!',
      'Too slow!',
      'Is that all?',
      "We'll see!",
      'My turn now!',
      'Lucky me!',
      'I meant that!',
      'Catch me!',
      'Next, please!',
      'Blame my racket!',
      'The sun got me!',
      'Was that the ball?',
      'Just warming up!',
      'Nice try!',
      'No way!',
    ),
  },
  { id: 'moves', name: 'Moves', all: MOVES.map((_, i) => MOVE + i) },
] as const satisfies readonly { id: string; name: string; all: readonly number[] }[];
/** What lies ready next to the button of the tray before the player has chosen anything. */
export const PINS: readonly number[] = [HAHA, COOL, CRYING, FIRE];

/** A swipe while the ball rests. way: degrees from straight up, positive to the right. */
export const moveOf = (way: number) => {
  const a = Math.abs(way);
  return a <= 48 ? TRICK : a >= 135 ? BOW : way > 0 ? DISCO : TWIST;
};

export type Moment = 'start' | 'won' | 'lost' | 'fault' | 'long' | 'next' | 'victory' | 'defeat';
/** Two phrases that fit what has just happened: one tap has to be enough, there are only two seconds. */
export const PHRASES: Record<Moment, readonly number[]> = {
  start: words('Good luck!', 'Bring it on!'),
  won: words('Yes!', 'Nice try!'),
  lost: words('Nice shot!', 'My turn now!'),
  fault: words('Oh no!', 'Blame my racket!'),
  long: words('What a rally!', 'Phew!'),
  next: words('Next, please!', 'Too easy!'),
  victory: words('Good game!', 'Well played!'),
  defeat: words('Good game!', 'Again!'),
};

/** What the computer's players answer. */
const ANSWERS: Record<number, readonly number[]> = {
  0: [HAHA, 1],
  1: [HAHA, word("We'll see!")],
  2: [COOL, 0],
  3: [4, word('Nice try!')],
  4: [LOVE],
  5: [FIRE, COOL],
  6: [word('Thanks!'), LOVE],
  7: [7, word('Thanks!')],
  8: [8, 7],
  9: [HAHA, 0],
  10: [HMM, HAHA],
  11: [HAHA, COOL],
  12: [COOL, HAHA],
  13: [HOORAY, 13],
  14: [ANGRY, word("Let's go!")],
  15: [WHOA, 15],
  16: [ANGRY, word("We'll see!")],
  17: [17, FIRE],
  [word('Hello!')]: words('Hello!'),
  [word('Good luck!')]: words('Good luck!', 'Thanks!'),
  [word("Let's go!")]: [FIRE, word('Bring it on!')],
  [word('Yes!')]: [CRYING, word('My turn now!')],
  [word('Too easy!')]: [ANGRY, word("We'll see!")],
  [word('Lucky me!')]: [HAHA],
  [word('Nice shot!')]: [word('Thanks!'), COOL],
  [word('Oops!')]: [HAHA, word('Unlucky!')],
  [word('So close!')]: [PHEW, COOL],
  [word('What a rally!')]: [FIRE, PHEW],
  [word('Good game!')]: words('Good game!', 'Well played!'),
  [word('Again!')]: [FIRE, word("Let's go!")],
  [word('Wow!')]: [COOL, word('Thanks!')],
  [word('My turn now!')]: [word("We'll see!"), HMM],
  [word('Well played!')]: words('Thanks!', 'Good game!'),
  [word('Phew!')]: [HAHA, PHEW],
  [word('You got me!')]: [COOL, word('Good game!')],
  [word('Nice try!')]: [CRYING, word("We'll see!")],
  [word('Next, please!')]: [WHOA],
  [word('Sorry!')]: [LOVE, 7],
  [word('Unlucky!')]: [CRYING, word('Thanks!')],
  [word('Respect!')]: [LOVE, BOW],
  [word('One more?')]: [FIRE, word('Bring it on!')],
  [word('Ready?')]: [word('Bring it on!'), FIRE],
  [word('Is that all?')]: [ANGRY, word('Just warming up!')],
  [word('Watch this!')]: [YAWN, HMM],
  [word('I meant that!')]: [HMM, HAHA],
  [word('Blame my racket!')]: [HAHA],
  [word('The sun got me!')]: [HMM, HAHA],
  [word('Was that the ball?')]: [HAHA, COOL],
  [word('Just warming up!')]: [YAWN, word("We'll see!")],
  [word('Too slow!')]: [ANGRY, word("We'll see!")],
  [word('Bring it on!')]: [FIRE, word("Let's go!")],
  [word('Catch me!')]: [HAHA, 16],
  [word('Oh no!')]: [HAHA],
  [word('No way!')]: [COOL, HAHA],
  [TRICK]: [TRICK, WHOA],
  [DISCO]: [DISCO, HAHA, FIRE],
  [TWIST]: [TWIST, HAHA],
  [BOW]: [BOW],
  [MOVE + 4]: [FIRE, MOVE + 4, HAHA],
  [MOVE + 5]: [MOVE + 5, HMM],
  [MOVE + 6]: [DIZZY, WHOA],
  [MOVE + 7]: [MOVE + 7, HOORAY],
  [TROPHY]: [HOORAY, FIRE, word('Respect!')],
  [HAHA]: [HAHA, ANGRY],
  [COOL]: [HMM, COOL],
  [WHOA]: [COOL, HAHA],
  [CRYING]: [LOVE, HAHA],
  [LOVE]: [LOVE],
  [FIRE]: [FIRE, word('Bring it on!')],
  [ANGRY]: [HAHA, COOL],
  [PHEW]: [PHEW, HAHA],
  [YAWN]: [ANGRY, word('Just warming up!')],
  [HMM]: [HMM, HAHA],
  [DIZZY]: [HAHA],
  [HOORAY]: [HOORAY, CRYING],
};
/** roll: 0 to 1. Now and then they say nothing. */
export function answer(what: number, roll: number): number | null {
  const l = ANSWERS[what],
    i = l ? Math.floor(roll * 1.25 * l.length) : -1;
  return l?.[i] ?? null;
}
