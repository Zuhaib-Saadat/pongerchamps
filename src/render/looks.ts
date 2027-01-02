// What a character looks like, as plain data.
export type HairStyle =
  | 'short'
  | 'quiff'
  | 'bob'
  | 'pony'
  | 'spiky'
  | 'afro'
  | 'bun'
  | 'buns'
  | 'ring'
  | 'curly'
  | 'long'
  | 'tuft'
  | 'none'
  | 'pigtails'
  | 'braids'
  | 'wavy'
  | 'fringe'
  | 'mohawk'
  | 'buzz';
export type Extra =
  | 'headband'
  | 'knot'
  | 'cap'
  | 'beanie'
  | 'hardhat'
  | 'headphones'
  | 'aviator'
  | 'laurel'
  | 'party'
  | 'crown'
  | 'glasses'
  | 'shades'
  | 'moustache'
  | 'beard'
  | 'cape'
  | 'scarf'
  | 'bowtie'
  | 'bag'
  | 'wristband'
  | 'medal'
  | 'bow'
  | 'flower'
  | 'visor'
  | 'bucket'
  | 'beret'
  | 'ears'
  | 'cowboy'
  | 'chef'
  | 'tiara'
  | 'loveglasses'
  | 'pearls'
  | 'tie'
  | 'backpack'
  | 'wings'
  | 'champcap'
  | 'sash';
export type Pattern =
  | 'plain'
  | 'stripes'
  | 'plaid'
  | 'vest'
  | 'band'
  | 'split'
  | 'hoops'
  | 'tank'
  | 'puff'
  | 'dots'
  | 'hearts'
  | 'allstar'
  | 'flowers'
  | 'zigzag'
  | 'jersey'
  | 'sailor'
  | 'hoodie'
  | 'dungarees'
  | 'tuxedo';
export type Bottom = 'shorts' | 'skirt' | 'trousers' | 'leggings' | 'pleats' | 'dress' | 'tutu';
export type Feet = 'trainers' | 'hightops' | 'sandals' | 'ballet' | 'boots' | 'bunny';
/** Pictures on both sides of a racket, what it leaves in the air, and how somebody celebrates. All of it is only for the eye. */
export type Design =
  | 'checkers'
  | 'melon'
  | 'pizza'
  | 'vinyl'
  | 'galaxy'
  | 'smile'
  | 'golden'
  | 'donut'
  | 'pan'
  | 'cookie'
  | 'daisy'
  | 'cat'
  | 'honey'
  | 'bug'
  | 'neon'
  | 'dragon'
  | 'ice';
export type Trail = 'sparks' | 'bubbles' | 'petals' | 'comet' | 'flames' | 'lightning' | 'rainbow' | 'stars' | 'gold' | 'aurora';
export type Dance = 'hop' | 'guitar' | 'robot' | 'disco' | 'spin' | 'twist' | 'chicken' | 'lasso' | 'flex' | 'trophy';

export interface Look {
  skin: string;
  hair: { style: HairStyle; color: string };
  eyes: 'oval' | 'round' | 'sleepy' | 'fierce';
  brows: { color: string; thick: number };
  lashes?: boolean;
  freckles?: boolean;
  shirt: string;
  shirt2: string;
  pattern: Pattern;
  /** Narrower shoulders and a waist. Everybody can wear everything. */
  body?: 'girl';
  /** Colour of whatever is worn on the legs, and whether it covers them. */
  shorts: string;
  long?: boolean;
  bottom?: Bottom;
  socks: string;
  shoes: string;
  feet?: Feet;
  racket: { front: string; back: string; wood: string; design?: Design };
  trail?: Trail;
  dance?: Dance;
  extras: Partial<Record<Extra, string>>;
  /** 1 is average. */
  tall: number;
  wide: number;
  belly: number;
}

export const HERO: Look = {
  skin: '#f0b98d',
  hair: { style: 'tuft', color: '#7a4426' },
  eyes: 'oval',
  brows: { color: '#5a3320', thick: 1 },
  shirt: '#ff7a1a',
  shirt2: '#ffffff',
  pattern: 'band',
  shorts: '#1c3f8f',
  socks: '#ffffff',
  shoes: '#ffffff',
  racket: { front: '#e2263c', back: '#20222b', wood: '#d9a25f' },
  extras: { headband: '#ffffff', knot: '#ffffff', wristband: '#ffffff' },
  tall: 1,
  wide: 1,
  belly: 0,
};
/** Whoever plays from another phone: the same hero in other clothes, so that nobody mixes the two up. */
export const FRIEND: Look = {
  ...HERO,
  shirt: '#8b4fe0',
  shorts: '#23264a',
  racket: { front: '#1f8fe0', back: '#20222b', wood: '#d9a25f' },
  extras: { headband: '#ffd23e', knot: '#ffd23e', wristband: '#ffd23e' },
};
