// Text of the meta screens. Item descriptions and vendors' words are in the archaic register (docs/game STYLE.md);
// controls, labels and messages are plain modern English.

export const REGIONS: Record<string, string> = {
  ashfields: 'The Ashfields and the Banyan Road',
  ghats: 'The Ghats',
  'hill-road': 'The Hill Road and the Sick-houses',
  hub: 'The Last Pyre',
  street: 'The Burning Street',
  'burning-street': 'The Burning Street',
  pyre: 'Into the Pyre',
  'into-pyre': 'Into the Pyre',
};

export const WEAPONS: Record<WeaponName, string> = {
  khanda: 'Khanda',
  spear: 'The Spear',
  chakram: 'Chakrams',
  whip: 'The whip-sword',
};
type WeaponName = 'khanda' | 'spear' | 'chakram' | 'whip';

export interface Entry { name: string; text: string }

export const ITEMS: Record<string, Entry> = {
  'weapon-level': { name: 'Temper the Khanda', text: 'Lohar reforges the edge. Each level adds 6% weapon damage.' },
  'flask': { name: 'A flask', text: 'A vessel of clay with a cork of linen. Thou mayst carry one more.' },
  'flask-strength': { name: 'Stronger water', text: 'Each flask restores more health.' },
  'spell:ashstep': { name: 'Ashen Step', text: 'Thou shalt become ash where thou standest, and fall upon the foe from behind.' },
  'spell:wheel': { name: 'Funeral Wheel', text: 'The blade catches thee, and thou turnest with it three times, burning all about thee.' },
  'spell:ashfall': { name: 'Ashfall', text: 'Raise the burnt hand, and the sky shall let fall its embers upon whatsoever standeth below.' },
  'beads.life': { name: 'Three Name-beads', text: 'Give three Name-beads to Ammaji at the Last Pyre to increase maximum health.' },
};

export const CHARMS: Record<string, string> = { ember: 'Ember hem', quick: 'Quickened breath', perfect: 'Stillness' };

/** The vendors: the Smith (the Khanda) and the Ash-Reader (flasks, fire arts, life). */
export const VENDORS = {
  smith: {
    title: 'Lohar, the Smith',
    intro: 'Bring me iron and Kauri, and I will make thy blade keener.',
    items: ['weapon-level'],
  },
  ash: {
    title: 'Ammaji, the Ash-Reader',
    intro: 'Sit. Show me what thou carriest, and I will tell thee what it is worth.',
    items: ['flask', 'flask-strength', 'spell:ashstep', 'spell:wheel', 'spell:ashfall'],
  },
} as const;
export type VendorId = keyof typeof VENDORS;

/** Plain words: controls, labels, messages. */
export const UI = {
  close: 'Close',
  buy: 'Buy',
  owned: 'Owned',
  unavailable: 'Unavailable',
  unsold: 'Not for sale just now',
  cost: 'Cost',
  kauri: 'Kauri',
  iron: 'Pyre-iron',
  have: 'Purse',
  done: 'Done.',
  level: 'Level',
  giveBeads: 'Give three',
  beadsHave: (n: number) => `Carrying ${n} of 3.`,
  refusal: {
    unknown: 'Not for sale just now.',
    kauri: 'Not enough Kauri.',
    iron: 'Not enough Pyre-iron.',
    owned: 'Already owned.',
    notowned: 'Not owned yet.',
    unavailable: 'Unavailable.',
    nowhere: 'That shrine is not lit.',
    same: 'Already here.',
    beads: 'Three Name-beads are needed.',
  } as Record<string, string>,
  inventory: {
    title: 'Inventory',
    spells: 'Fire arts',
    spellsHint: 'Carry two fire arts into boss fights. Choosing an art already in the other slot swaps their places.',
    noSpells: 'No fire arts yet.',
    slot1: 'Use in slot 1',
    slot2: 'Use in slot 2',
    slotNow: (n: number) => `In slot ${n}`,
    charms: 'Charms',
    unknownCharm: 'Unidentified charm',
  },
  map: {
    title: 'Shrines',
    intro: 'Shrines lit so far. Travel to any of them.',
    none: 'No shrine is lit yet. Rest at a shrine to light it.',
    here: 'Current location',
    travel: 'Travel',
  },
};
