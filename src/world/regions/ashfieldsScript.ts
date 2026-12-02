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
  'ins:pyres': 'Rows of pyres, laid for them that came up the river. No fire was ever put to them, and the rows go on to the roots of the Banyan.',
  'ins:cloth': 'A shroud tied to a pole, grey with ash. The names upon it are washed out, but the knots hold.',
  'ins:bowl': 'Marigold heads in a clay bowl, and a lamp gone dry. Some hand came here, not long ago, and left the bowl full.',
  'ins:road': 'The roots hang low upon the road. Mark the ground: where a shadow gathers, something hangeth above it.',
  'ins:hounds': 'Bones, picked clean and heaped. The hounds that kept the pyres are fed no more, and they have grown thin and quick.',
  'ins:gate': 'A gate of roots, lashed from the far side. It will not give this way.',
  'ins:gateCut': 'The lashings part, and the roots draw back from the road.',
  'ins:yard': 'The earth here hath been turned and turned again. Every grave is open, and not one is empty of a name.',
  'ins:lamp': 'A lantern on a pole, lit by a hand that is gone. Its light falls upon the court gate and no further.',
  'ins:court': 'Beyond the gate the Hanged King keeps his court beneath the Banyan. Go in only if thou art ready to burn him.',
  'ins:pyresHub': 'Five pyres, laid and unlit. A pyre is lit for each that is burned, and the first stands blackened already.',
  'ins:pyresHubDark': 'Five pyres, laid and unlit. Not one hath yet taken the flame.',
};

/** What the hero sees said as things happen. */
export const NOTES = {
  rest: 'You rest. The fire is kept.',
  rested: 'The foes rise again.',
  fall: 'You fall into the dark. You wake at the last shrine.',
  dead: 'The ash takes you. You wake at the last shrine.',
  kauriBack: (n: number) => `You take back what the ash kept: ${n} Kauri.`,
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
