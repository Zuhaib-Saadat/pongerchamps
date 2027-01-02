// The locker: everything a player can wear, what it costs, and an outfit as a short code. The code lies in saved games and travels to
// friends, so the lists may only ever grow at their end. Nothing in here changes how anybody plays.
import {
  FRIEND,
  HERO,
  type Bottom,
  type Dance,
  type Design,
  type Extra,
  type Feet,
  type HairStyle,
  type Look,
  type Pattern,
  type Trail,
} from './render/looks.ts';
import type { Life } from './profile.ts';
import type { PetId } from './render/pets.ts';
import { RIVALS, SECRET, inWords, isKnown } from './roster.ts';

const COLORS = [
  '#ffffff',
  '#ff7a1a',
  '#1c3f8f',
  '#d2432f',
  '#ff5c9a',
  '#8b4fe0',
  '#1f6fd0',
  '#4aa8ff',
  '#18b8a4',
  '#2f9e5b',
  '#a5d93a',
  '#ffd23e',
  '#8a5a33',
  '#8b93a7',
  '#23242f',
  '#ffb3d1',
  '#c9b3ff',
  '#9fe8d4',
] as const;
const DESIGNS: readonly Design[] = [
  'checkers',
  'melon',
  'pizza',
  'vinyl',
  'galaxy',
  'smile',
  'golden',
  'donut',
  'pan',
  'cookie',
  'daisy',
  'cat',
  'honey',
  'bug',
  'neon',
  'dragon',
  'ice',
];

/** Every part of an outfit with everything it can be, in the order in which the parts stand in the code. */
export const PARTS = {
  skin: ['#f0b98d', '#fbd3b6', '#f3c6a5', '#d99a6c', '#c98a5e', '#a56a43', '#7a4a2c', '#54321f', '#8fd6a8', '#8fb8ff'],
  hair: [
    'tuft',
    'short',
    'quiff',
    'bob',
    'pony',
    'spiky',
    'afro',
    'bun',
    'buns',
    'ring',
    'curly',
    'long',
    'none',
    'pigtails',
    'braids',
    'wavy',
    'fringe',
    'mohawk',
    'buzz',
  ],
  tint: [
    '#7a4426',
    '#1f1613',
    '#3a2a22',
    '#a2542a',
    '#e8662b',
    '#f2c14e',
    '#f1f1ee',
    '#9aa3b5',
    '#2b2f45',
    '#ff3d8b',
    '#b45cff',
    '#2ea8ff',
    '#3ddc84',
    '#ffa9cf',
    '#c4a6ff',
  ],
  eyes: ['oval', 'round', 'sleepy', 'fierce', 'oval+', 'round+', 'sleepy+', 'fierce+'],
  shirt: [
    'band',
    'plain',
    'stripes',
    'hoops',
    'split',
    'plaid',
    'vest',
    'tank',
    'puff',
    'dots',
    'hearts',
    'allstar',
    'flowers',
    'zigzag',
    'jersey',
    'sailor',
    'hoodie',
    'dungarees',
    'tuxedo',
  ],
  top: COLORS,
  trim: COLORS,
  legs: COLORS,
  shoes: COLORS,
  extra: COLORS,
  head: [
    'headband',
    'none',
    'cap',
    'beanie',
    'headphones',
    'hardhat',
    'aviator',
    'party',
    'laurel',
    'crown',
    'bow',
    'flower',
    'visor',
    'bucket',
    'beret',
    'ears',
    'cowboy',
    'chef',
    'tiara',
    'champcap',
  ],
  face: ['none', 'glasses', 'shades', 'moustache', 'beard', 'freckles', 'loveglasses'],
  neck: ['none', 'bowtie', 'scarf', 'bag', 'cape', 'medal', 'pearls', 'tie', 'backpack', 'wings', 'sash'],
  racket: ['hero', 'gramps', 'polly', 'chip', 'dizzy', 'brick', 'skye', 'smashley', 'grand', ...DESIGNS],
  trail: ['plain', 'sparks', 'bubbles', 'petals', 'comet', 'flames', 'lightning', 'rainbow', 'stars', 'gold', 'aurora'],
  dance: ['cheer', 'hop', 'guitar', 'robot', 'disco', 'spin', 'twist', 'chicken', 'lasso', 'flex', 'trophy'],
  // Since there are boys and girls. An outfit from before is a boy in shorts and trainers.
  body: ['boy', 'girl'],
  bottom: ['shorts', 'skirt', 'trousers', 'leggings', 'pleats', 'dress', 'tutu'],
  feet: ['trainers', 'hightops', 'sandals', 'ballet', 'boots', 'bunny'],
  // The title under the name, with its picture: src/app/plates.tsx. Nothing of it is on the player.
  plate: [
    'rookie',
    'luckybounce',
    'snackbreak',
    'nightowl',
    'cherry',
    'neonheart',
    'deepspace',
    'thunder',
    'globetrotter',
    'snakecharmer',
    'stylebender',
    'icecold',
    'demolition',
    'airtime',
    'dragonlord',
    'warmedup',
    'tablehog',
    'spindoctor',
    'crowd',
    'machine',
    'legend',
    'hall',
    'showstopper',
    'century',
    'cleansweep',
    'giantslayer',
    'bestfriends',
    'champion',
  ],
  // Who stands behind the player and cheers: src/render/pets.ts. Nothing of it is on the player either.
  pet: ['none', 'cat', 'dog', 'bunny', 'ferret', 'parrot', 'bee', 'hummingbird', 'crab', 'frog'],
} as const satisfies Record<string, readonly string[]>;
export type Part = keyof typeof PARTS;
export const ORDER = Object.keys(PARTS) as Part[];
/** What is worn: for each part its place in the list. */
export type Outfit = Record<Part, number>;
/** So many parts the first outfits had: a code may end after them. */
const FIRST = 16;
export const PLAIN: Readonly<Outfit> = {
  skin: 0,
  hair: 0,
  tint: 0,
  eyes: 0,
  shirt: 0,
  top: 1,
  trim: 0,
  legs: 2,
  shoes: 0,
  extra: 0,
  head: 0,
  face: 0,
  neck: 0,
  racket: 0,
  trail: 0,
  dance: 0,
  body: 0,
  bottom: 0,
  feet: 0,
  plate: 0,
  pet: 0,
};
/** What has to be done first. `stars` are those against the Grand Champ. */
export interface Deed {
  of: Life | 'stars';
  need: number;
  text: string;
}
/** Only for what is not free: bought with coins or with style points, or given at a level. A showpiece costs style points and nothing else.
 *  after: something has to be done first. With a price it can be bought then, without one it is given. */
export interface Item {
  part: Part;
  id: string;
  name: string;
  coins?: number;
  style?: number;
  level?: number;
  after?: Deed;
}
const title = (id: string, name: string, o: Omit<Item, 'part' | 'id' | 'name'>): Item => ({ part: 'plate', id, name, ...o }),
  after = (of: Deed['of'], need: number, text: string): Deed => ({ of, need, text });
const buy = (part: Part, l: Record<string, [string, number]>): Item[] =>
  Object.entries(l).map(([id, [name, coins]]) => ({ part, id, name, coins, style: coins / 2 }));
const show = (part: Part, l: Record<string, [string, number]>): Item[] =>
  Object.entries(l).map(([id, [name, style]]) => ({ part, id, name, style }));
export const ITEMS: readonly Item[] = [
  ...buy('trail', {
    sparks: ['Sparks', 250],
    bubbles: ['Bubbles', 400],
    petals: ['Petals', 600],
    comet: ['Comet', 900],
    flames: ['Flames', 1400],
    lightning: ['Lightning', 2000],
    rainbow: ['Rainbow', 3000],
  }),
  ...buy('racket', {
    checkers: ['Checkers', 200],
    melon: ['Watermelon', 350],
    pizza: ['Pizza', 500],
    vinyl: ['Vinyl', 700],
    galaxy: ['Galaxy', 1200],
    bug: ['Ladybird', 300],
    cookie: ['Cookie', 400],
    donut: ['Doughnut', 600],
    daisy: ['Daisy', 700],
    honey: ['Honeycomb', 800],
    pan: ['Frying pan', 900],
    cat: ['Kitty', 1000],
  }),
  ...show('racket', { neon: ['Neon', 600], ice: ['Ice crystal', 900], dragon: ['Dragon', 1500] }),
  ...buy('head', {
    cap: ['Cap', 150],
    beanie: ['Beanie', 200],
    headphones: ['Headphones', 350],
    hardhat: ['Hard hat', 450],
    aviator: ['Aviator cap', 600],
    bow: ['Bow', 150],
    flower: ['Flower', 150],
    visor: ['Visor', 200],
    bucket: ['Bucket hat', 250],
    beret: ['Beret', 300],
    ears: ['Cat ears', 400],
    chef: ['Chef hat', 500],
    cowboy: ['Cowboy hat', 600],
  }),
  ...show('head', { tiara: ['Tiara', 700] }),
  ...buy('face', {
    glasses: ['Glasses', 150],
    shades: ['Shades', 250],
    moustache: ['Moustache', 200],
    beard: ['Beard', 200],
    loveglasses: ['Heart glasses', 350],
  }),
  ...buy('neck', {
    bowtie: ['Bow tie', 150],
    scarf: ['Scarf', 250],
    bag: ['Bag', 300],
    cape: ['Cape', 900],
    pearls: ['Pearls', 250],
    tie: ['Tie', 150],
    backpack: ['Backpack', 400],
  }),
  ...show('neck', { wings: ['Fairy wings', 1200] }),
  ...buy('shirt', {
    stripes: ['Stripes', 150],
    hoops: ['Hoops', 200],
    split: ['Cardigan', 250],
    plaid: ['Plaid', 300],
    vest: ['Safety vest', 350],
    dots: ['Dots', 150],
    puff: ['Blouse', 200],
    hearts: ['Hearts', 250],
    flowers: ['Flowers', 250],
    zigzag: ['Jumper', 300],
    sailor: ['Sailor', 350],
    jersey: ['Jersey', 400],
    dungarees: ['Dungarees', 450],
    hoodie: ['Hoodie', 500],
    tuxedo: ['Tuxedo', 900],
  }),
  ...show('shirt', { allstar: ['All-star', 300] }),
  ...buy('bottom', { pleats: ['Tennis skirt', 250], dress: ['Dress', 450], tutu: ['Tutu', 700] }),
  ...buy('feet', {
    sandals: ['Sandals', 150],
    ballet: ['Ballet shoes', 200],
    hightops: ['High-tops', 300],
    boots: ['Boots', 350],
    bunny: ['Bunny shoes', 600],
  }),
  ...buy('dance', {
    hop: ['Hop', 200],
    guitar: ['Air guitar', 400],
    robot: ['Robot', 500],
    disco: ['Disco', 700],
    twist: ['Twist', 300],
    chicken: ['Chicken', 450],
    lasso: ['Lasso', 600],
  }),
  ...show('dance', { flex: ['Strongman', 500] }),
  { part: 'trail', id: 'stars', name: 'Stars', level: 3 },
  { part: 'dance', id: 'spin', name: 'Pirouette', level: 5 },
  { part: 'head', id: 'party', name: 'Party hat', level: 8 },
  { part: 'neck', id: 'medal', name: 'Medal', level: 12 },
  { part: 'racket', id: 'smile', name: 'Smiley', level: 16 },
  { part: 'trail', id: 'gold', name: 'Gold dust', level: 20 },
  { part: 'head', id: 'laurel', name: 'Laurel wreath', level: 25 },
  { part: 'trail', id: 'aurora', name: 'Aurora', level: 30 },
  { part: 'head', id: 'crown', name: 'Crown', level: 40 },
  { part: 'racket', id: 'golden', name: 'Golden racket', level: 50 },
  title('luckybounce', 'Lucky Bounce', { style: 60 }),
  title('snackbreak', 'Snack Break', { style: 80 }),
  title('nightowl', 'Night Owl', { style: 100 }),
  title('cherry', 'Cherry Blossom', { style: 130 }),
  title('neonheart', 'Neon Heart', { style: 160 }),
  title('deepspace', 'Deep Space', { style: 200 }),
  title('thunder', 'Thunderbolt', { style: 250 }),
  title('globetrotter', 'Globetrotter', { style: 150, after: after('turnaround', 40, 'Land 40 shots around the world') }),
  title('snakecharmer', 'Snake Charmer', { style: 200, after: after('snake', 25, 'Land 25 snakes') }),
  title('stylebender', 'Style Bender', { style: 250, after: after('style', 60, 'Land 60 style shots') }),
  title('icecold', 'Ice Cold', { style: 350, after: after('perfect', 500, 'Hit 500 balls perfectly') }),
  title('demolition', 'Demolition Crew', { style: 450, after: after('smash', 100, 'Land 100 smashes') }),
  title('airtime', 'Air Time', { style: 600, after: after('jump', 20, 'Land 20 jump smashes') }),
  title('dragonlord', 'Dragon Lord', { style: 900, after: after('hard', 20, 'Land 20 style shots against serves, fast balls or smashes') }),
  title('warmedup', 'Warmed Up', { level: 5 }),
  title('tablehog', 'Table Hog', { level: 10 }),
  title('spindoctor', 'Spin Doctor', { level: 15 }),
  title('crowd', 'Crowd Favourite', { level: 20 }),
  title('machine', 'Rally Machine', { level: 30 }),
  title('legend', 'Living Legend', { level: 50 }),
  title('hall', 'Hall of Fame', { level: 75 }),
  title('showstopper', 'Show Stopper', { after: after('five', 1, 'Land a style shot against a smash, with perfect timing') }),
  title('century', 'Centurion', { after: after('row', 100, 'Return 100 balls in a row') }),
  title('cleansweep', 'Clean Sweep', { after: after('sweep', 1, 'Win a match without losing a point') }),
  title('giantslayer', 'Giant Slayer', { after: after('stars', 3, 'Win three stars against the last opponent on the tour') }),
  title('bestfriends', 'Best Friends', { after: after('care', 1, 'Pet or feed your pet five times a day, on five days of one week') }),
  ...(
    [
      ['plate', 'champion', 'National Champion'],
      ['neck', 'sash', 'Champion sash'],
      ['head', 'champcap', 'Champion cap'],
      ['dance', 'trophy', 'Trophy swing'],
    ] as const
  ).map(([part, id, name]): Item => ({ part, id, name, after: after('champion', 1, 'Beat everybody on the tour') })),
];
/** What the National Champion gets. */
export const CROWN = ITEMS.filter(i => i.after?.of === 'champion');
const items = new Map(ITEMS.map(i => [`${i.part}/${i.id}`, i]));
export const itemOf = (part: Part, id: string) => items.get(`${part}/${id}`) ?? null;
/** What comes with a level. */
export const giftsAt = (level: number) => ITEMS.filter(i => i.level === level);
/** What can be had from now on, because something has been done for the so manieth time. */
export const earnedBy = (of: Deed['of'], was: number, n: number) =>
  ITEMS.filter(i => i.after?.of === of && was < i.after.need && n >= i.after.need);
const FREE: Partial<Record<Part, Record<string, string>>> = {
  trail: { plain: 'Plain' },
  racket: { hero: 'Classic' },
  head: { headband: 'Headband', none: 'Nothing' },
  face: { none: 'Nothing', freckles: 'Freckles' },
  neck: { none: 'Nothing' },
  shirt: { band: 'Wide stripe', plain: 'Plain', tank: 'Sleeveless' },
  body: { boy: 'Boy', girl: 'Girl' },
  bottom: { shorts: 'Shorts', skirt: 'Skirt', trousers: 'Trousers', leggings: 'Leggings' },
  feet: { trainers: 'Trainers' },
  dance: { cheer: 'Cheer' },
  plate: { rookie: 'Rookie' },
  pet: {
    none: 'No pet',
    cat: 'Cat',
    dog: 'Dog',
    bunny: 'Bunny',
    ferret: 'Ferret',
    parrot: 'Parrot',
    bee: 'Bee',
    hummingbird: 'Hummingbird',
    crab: 'Crab',
    frog: 'Frog',
  },
  hair: {
    tuft: 'Tuft',
    short: 'Short',
    quiff: 'Quiff',
    bob: 'Bob',
    pony: 'Ponytail',
    spiky: 'Spiky',
    afro: 'Afro',
    bun: 'Bun',
    buns: 'Two buns',
    ring: 'Ring',
    curly: 'Curly',
    long: 'Long',
    none: 'Bald',
    pigtails: 'Pigtails',
    braids: 'Braids',
    wavy: 'Wavy',
    fringe: 'Fringe',
    mohawk: 'Mohawk',
    buzz: 'Buzz cut',
  },
  eyes: {
    oval: 'Oval',
    round: 'Round',
    sleepy: 'Sleepy',
    fierce: 'Fierce',
    'oval+': 'Oval, long',
    'round+': 'Round, long',
    'sleepy+': 'Sleepy, long',
    'fierce+': 'Fierce, long',
  },
};
/** An opponent's racket has their name, and that is a secret until they can be played: `stars` says who can. */
export const nameOf = (part: Part, id: string, stars: Readonly<Record<string, number>> = {}) => {
  const r = part === 'racket' && RIVALS.find(x => x.id === id);
  return r ? (isKnown(id, stars) ? r.short : SECRET) : (itemOf(part, id)?.name ?? FREE[part]?.[id] ?? id);
};

/** Why something cannot be worn yet: it has to be bought, needs a level, something has to be done first, or its owner has to be beaten on the tour (`beat` is how to call them). null: it can. */
export type Lock =
  | { coins: number | null; style: number }
  | { level: number }
  /** `then` is what it costs then, or null if it is given. */
  | { deed: Deed; n: number; then: number | null }
  | { beat: string }
  | null;
export function lock(
  part: Part,
  id: string,
  me: { level: number; own: readonly string[]; stars: Readonly<Record<string, number>>; life: Readonly<Partial<Record<Life, number>>> },
): Lock {
  const i = itemOf(part, id);
  if (i?.after && !me.own.includes(id)) {
    const { of, need } = i.after,
      n = (of === 'stars' ? me.stars.grand : me.life[of]) ?? 0;
    if (n < need) return { deed: i.after, n, then: i.style ?? null };
  }
  if (i?.style) return me.own.includes(id) ? null : { coins: i.coins ?? null, style: i.style };
  if (i?.level) return me.level >= i.level ? null : { level: i.level };
  const r = part === 'racket' && RIVALS.find(x => x.id === id);
  return r && !me.stars[id] ? { beat: inWords(id, me.stars) } : null;
}

/** Choosing a boy or a girl changes the body, and the hair if it is still the usual one. Skirts and lashes are for whoever picks them. */
const USUAL = { boy: 'tuft', girl: 'pigtails' } as const;
export function become(o: Outfit, id: 'boy' | 'girl'): Outfit {
  const l = put(o, 'body', id);
  return idOf(o, 'hair') === USUAL[idOf(o, 'body') as 'boy' | 'girl'] ? put(l, 'hair', USUAL[id]) : l;
}

// ---- the code --------------------------------------------------------------------------------------------------------

/** One character for each part, and behind a dash the level, if it is to be seen. At most 40 characters: meeting places let no more through. */
export function write(o: Outfit, level = 0): string {
  return `a${ORDER.map(p => o[p].toString(36)).join('')}${level > 0 ? `-${Math.min(1295, level).toString(36)}` : ''}`;
}
/** Whatever it does not know, because it comes from a newer game or is junk, is the usual. Older games only tell whose racket somebody has. */
export function read(code: string): { outfit: Outfit; level: number } {
  const o: Outfit = { ...PLAIN },
    m = /^a([0-9a-z]+)(?:-([0-9a-z]{1,2}))?$/.exec(code),
    old = (PARTS.racket as readonly string[]).indexOf(code);
  if (old >= 0) return { outfit: { ...o, racket: old }, level: 0 };
  if (!m || m[1]!.length < FIRST) return { outfit: o, level: 0 };
  ORDER.forEach((p, i) => {
    const n = parseInt(m[1]![i] ?? '0', 36);
    if (n < PARTS[p].length) o[p] = n;
  });
  return { outfit: o, level: m[2] ? parseInt(m[2], 36) : 0 };
}
export const idOf = (o: Outfit, part: Part): string => PARTS[part][o[part]]!;
/** As everybody begins. Who somebody is stays: boy or girl, the title and the pet. */
export const basic = (o: Outfit): Outfit => ({ ...become(PLAIN, idOf(o, 'body') === 'girl' ? 'girl' : 'boy'), plate: o.plate, pet: o.pet });
export const put = (o: Outfit, part: Part, id: string): Outfit => {
  const n = (PARTS[part] as readonly string[]).indexOf(id);
  return n < 0 ? o : { ...o, [part]: n };
};

// ---- putting it on ---------------------------------------------------------------------------------------------------

const made = new Map<string, Look>();
/** What somebody in this outfit looks like. The same outfit gives the very same look, so that nobody is built twice.
 *  other: in purple instead of the usual orange, because somebody else is already in that (see `later`). */
export function look(o: Outfit, other = false): Look {
  const key = write({ ...o, plate: 0, pet: 0 }) + (other ? '!' : ''),
    old = made.get(key);
  if (old) return old;
  if (made.size > 80) made.clear();
  const is = <P extends Part>(p: P) => PARTS[p][o[p]] as (typeof PARTS)[P][number],
    plain = ORDER.every(p => p === 'racket' || p === 'trail' || p === 'dance' || p === 'plate' || p === 'pet' || o[p] === PLAIN[p]);
  const r = is('racket'),
    foe = RIVALS.find(x => x.id === r),
    design = (DESIGNS as readonly string[]).includes(r) ? (r as Design) : null,
    racket = foe ? foe.look.racket : design ? { ...WOOD[design], design } : other && o.top === PLAIN.top ? FRIEND.racket : HERO.racket;
  const flair = {
    ...(is('trail') === 'plain' ? {} : { trail: is('trail') as Trail }),
    ...(is('dance') === 'cheer' ? {} : { dance: is('dance') as Dance }),
  };
  let l: Look;
  if (plain) l = other ? { ...FRIEND, racket, ...flair } : foe || design || o.trail || o.dance ? { ...HERO, racket, ...flair } : HERO;
  else {
    const dyed = other && o.top === PLAIN.top,
      hair = is('tint'),
      extra = dyed && o.extra === PLAIN.extra ? FRIEND.extras.wristband! : is('extra'),
      extras: Partial<Record<Extra, string>> = { wristband: extra },
      head = is('head'),
      face = is('face'),
      neck = is('neck'),
      [eyes, lashes] = [is('eyes').replace('+', ''), is('eyes').endsWith('+')];
    if (head === 'headband') {
      extras.headband = extra;
      if (is('hair') !== 'pony') extras.knot = extra;
    } else if (head !== 'none')
      extras[head] =
        (
          {
            hardhat: '#ffd023',
            aviator: '#7b4a2b',
            laurel: '#d9b13b',
            crown: '#ffc928',
            cowboy: '#a9703c',
            chef: '#ffffff',
            tiara: '#ffd75e',
            champcap: '#d2233c',
          } as Record<string, string>
        )[head] ?? extra;
    if (face !== 'none' && face !== 'freckles')
      extras[face] = face === 'glasses' ? '#3a3f55' : face === 'shades' ? '#20222b' : face === 'loveglasses' ? '#ff3d7f' : hair;
    if (neck !== 'none') extras[neck] = neck === 'medal' ? '#ffd84a' : neck === 'pearls' ? '#fff6ec' : neck === 'sash' ? '#d2233c' : extra;
    const girl = is('body') === 'girl',
      bottom = is('bottom') as Bottom,
      feet = is('feet') as Feet,
      bare = feet === 'sandals' || feet === 'ballet';
    l = {
      skin: is('skin'),
      hair: { style: is('hair') as HairStyle, color: hair },
      eyes: eyes as Look['eyes'],
      brows: { color: hair, thick: girl ? 0.8 : 1 },
      ...(lashes ? { lashes: true } : {}),
      ...(face === 'freckles' ? { freckles: true } : {}),
      ...(girl ? { body: 'girl' as const } : {}),
      ...(bottom === 'shorts' ? {} : { bottom }),
      ...(bottom === 'trousers' || bottom === 'leggings' ? { long: true } : {}),
      ...(feet === 'trainers' ? {} : { feet }),
      shirt: dyed ? FRIEND.shirt : is('top'),
      shirt2: is('trim'),
      pattern: is('shirt') as Pattern,
      shorts: dyed && o.legs === PLAIN.legs ? FRIEND.shorts : is('legs'),
      socks: bare ? is('skin') : '#ffffff',
      shoes: is('shoes'),
      racket,
      extras,
      tall: 1,
      wide: 1,
      belly: 0,
      ...flair,
    };
  }
  made.set(key, l);
  return l;
}
/** Two who play each other, both in the usual orange: whoever came later plays in purple. It is decided from what every phone knows, so that both players and everybody who watches see the same two people. A colour that somebody has chosen always stays. */
export function later(a?: { id: string; look: string }, b?: { id: string; look: string }): string | null {
  if (!a || !b || [a, b].some(p => read(p.look).outfit.top !== PLAIN.top)) return null;
  const n = (p: { id: string }) => Number(p.id.replace(/\D/g, '')) || 0;
  return n(a) > n(b) || (n(a) === n(b) && a.id > b.id) ? a.id : b.id;
}
/** The rubber under the picture, seen at its edge, and the wood. */
const WOOD: Record<Design, { front: string; back: string; wood: string }> = {
  checkers: { front: '#ffffff', back: '#23242f', wood: '#d9a25f' },
  melon: { front: '#ff4d5e', back: '#ff4d5e', wood: '#2f9e5b' },
  pizza: { front: '#ffc94d', back: '#ffc94d', wood: '#d08a3c' },
  vinyl: { front: '#17181f', back: '#17181f', wood: '#2a2c38' },
  galaxy: { front: '#2a1a6b', back: '#2a1a6b', wood: '#8b6fe8' },
  smile: { front: '#ffd23e', back: '#ffd23e', wood: '#d9a25f' },
  golden: { front: '#ffc928', back: '#ffc928', wood: '#e8a91c' },
  donut: { front: '#ff86c1', back: '#ff86c1', wood: '#d99a54' },
  pan: { front: '#343845', back: '#343845', wood: '#24262f' },
  cookie: { front: '#d99f58', back: '#d99f58', wood: '#a5682f' },
  daisy: { front: '#ffc02c', back: '#ffc02c', wood: '#4faa4c' },
  cat: { front: '#f7a64e', back: '#f7a64e', wood: '#e8862e' },
  honey: { front: '#ffbe2e', back: '#ffbe2e', wood: '#7a4a22' },
  bug: { front: '#e52a33', back: '#e52a33', wood: '#23242f' },
  neon: { front: '#1a1236', back: '#1a1236', wood: '#ff2fa0' },
  dragon: { front: '#23895b', back: '#23895b', wood: '#8a2a2a' },
  ice: { front: '#8fdcff', back: '#8fdcff', wood: '#d8f4ff' },
};

/** The pet in an outfit. */
export const petOf = (o: Outfit): PetId | null => {
  const id = idOf(o, 'pet');
  return id === 'none' ? null : (id as PetId);
};
