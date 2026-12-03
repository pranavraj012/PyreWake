// Every word of the Ashfields and the Last Pyre that is not a person's: inscriptions, notes, names of places and things.
// Register: docs/game/STYLE.md (narration is lightly archaic; plain English stays in prompts and menus). The people's own words are in src/story/peopleScript.ts.

/** The reaches' names, as the banner shows them on arrival. */
export const PLACES = {
  hub: 'The Last Pyre',
  pyres: 'The Cold Pyres',
  road: 'The Banyan Road',
  yard: "The Gravedigger's Yard",
};

/** Inscriptions and notes, by the id of the `speak` marker that holds them (ids begin `ins:`). One line each, read in the middle of the screen. */
export const INSCRIPTIONS: Record<string, string> = {
  'ins:pyres': 'These pyres were laid for the dead, then abandoned. Follow them to the Banyan Road and the court of the Hanged King.',
  'ins:cloth': 'A shroud tied to a pole, grey with ash. The names upon it are washed out, but the knots hold.',
  'ins:bowl': 'Marigold heads in a clay bowl, and a lamp gone dry. Some hand came here, not long ago, and left the bowl full.',
  'ins:road': 'The roots hang low upon the road. Mark the ground: where a shadow gathers, something hangeth above it.',
  'ins:hounds': 'Bones, picked clean and heaped. The hounds that kept the pyres are fed no more, and they have grown thin and quick.',
  'ins:gate': 'A gate of roots, lashed from the far side. It will not give this way.',
  'ins:gateCut': 'The lashings part, and the roots draw back from the road.',
  'ins:yard': 'The Gravedigger buries those who should have been burned. They rise, and he buries them again.',
  'ins:lamp': 'A lantern on a pole, lit by a hand that is gone. Its light falls upon the court gate and no further.',
  'ins:court': 'The King waits beyond this gate. Burn him, and the dead of his court can rest.',
  'ins:pyresHub': 'Five great pyres mark the deaths that hold this land in night. Each freed soul lights one here.',
  'ins:pyresHubDark': 'Five pyres stand cold. Begin in the Ashfields: the Banyan Road leads to the Hanged King.',
};

/** What the hero sees said as things happen. */
export const NOTES = {
  rest: 'Rested. Health and flasks restored.',
  rested: 'Resting has brought the lesser foes back.',
  fall: 'Into the dark. Thou wakest at the last shrine.',
  dead: 'The ash takes thee. Thou wakest at the last shrine.',
  kauriBack: (n: number) => `Thou takest back what the ash kept: ${n} Kauri.`,
  kauriLost: 'What you carried lies where you fell.',
  took: { kauri: (n: number) => `${n} Kauri, left in the bowl.`, bead: 'A Name-bead, from the rosary of one who was never burned.', iron: 'Pyre-iron, dark and heavy, raked from a cold fire.' },
  freed: 'The earth gives. Lohar climbs out of the pit and shakes the ash from his arms.',
  bossGate: 'The court gate stands open. The King waits beneath the Banyan.',
};

/** The names of what lies in the Ashfields, for the pickups' prompts. */
export const THINGS = {
  kauriBowl: 'The offering bowl',
  nameBead: 'A Name-bead',
  pyreIron: 'Pyre-iron',
};
