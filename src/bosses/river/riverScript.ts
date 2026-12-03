// Every word the river fight says, in one place. Scenes cue lines from here by name and time; change the words here, never in the scenes.
//
// The story, in order:
//   The way in. After the fire comes the crossing: a ferryman takes the ash of the dead over the Slow River to the far bank, where mornings start.
//   The law of the river is that only ash may cross. You set a lamp on the water to call him, and he comes up out of the river.
//   The turn. Beaten once, he holds the thing he has hidden under the jars of ash for forty years: his daughter, unburned. The river would not
//   carry her, and he would not set her down. He lets the dead who clung to his boat go into the water at last. What they paid him, he keeps,
//   and the coins come up out of the river onto him. He has set down every burden but the one he will not.
//   The end. The coins go back into the river. He is an old man with a bundle in his arms. He gave her his name, once, because he liked to hear
//   it called across the water. He holds out his lamp, and you light the boat; this is the one blow in the game you do not swing.

import type { Line } from '../../game/script.ts';
import type { BossWords } from '../../boss/words.ts';
export { speak, type Line } from '../../game/script.ts';

export const RIVER_NAMES = { r1: 'The Ferryman', r2: 'The Unburdened', won: 'The Far Bank' } as const;

export const RIVER_INTRO = {
  lines: [
    { at: 1.2, until: 5.0, text: 'The King rests. The dead at the river do not.' },
    { at: 5.6, until: 10.2, text: 'After the pyre, their ashes are carried across the Slow River.' },
    { at: 10.8, until: 15.0, text: 'For forty years, the Ferryman has refused to carry anything but ash.' },
    { at: 15.6, until: 20.2, text: 'He takes the coins of the drowned, but leaves them clinging to his boat.' },
    { at: 20.8, until: 24.4, text: 'Make him release the dead he has kept waiting.' },
    { at: 25.0, until: 28.6, text: 'Set a light upon the water. The ferry answers every light.' },
  ] as Line[],
  law: { text: '"Only ash shall cross."', voice: 'fCall' },
  title: { name: RIVER_NAMES.r1, sub: 'Warden of the Last Crossing' },
};

export const RIVER_TURN = {
  lines: [
    { at: 2.4, until: 6.2, text: 'Beneath the ash jars lies his daughter. He never burned her.' },
    { at: 6.8, until: 10.4, text: '"My daughter, keeper. I could not give her to the fire."' },
    { at: 13.2, until: 17.0, text: 'He casts the drowned from his boat, but keeps their coins.' },
    { at: 18.0, until: 21.6, text: 'The stolen fares rise from the river and close around him as armour.' },
  ] as Line[],
  title: { name: RIVER_NAMES.r2, sub: 'Mailed in the Fares of the Drowned' },
};

export const RIVER_ENDING = {
  lines: [
    { at: 2.4, until: 6.4, text: 'The fares slip from him. The river takes back what was owed.' },
    { at: 7.2, until: 11.2, text: 'The drowned rise around the boat, waiting for the fire that will free them.' },
    { at: 12.6, until: 16.8, text: 'Without the coins, he is an old man holding his dead child.' },
    { at: 17.6, until: 21.8, text: '"Forty years I tried to take her across. The river would not carry her."' },
    { at: 22.6, until: 26.6, text: '"I gave her my name, that I might hear it called across the water."' },
    { at: 27.4, until: 31.4, text: 'He offers his lamp. Light the boat, and let them cross as ash.' },
    { at: 35.0, until: 39.2, text: '"Call her name from the far bank, keeper. I hope she answers."' },
  ] as Line[],
};

// The presses the Ferryman's staged moments offer the hero. Cue prompts stay plain, as STYLE.md asks.
export const RIVER_PRESS = { chain: 'Run the chain', lantern: 'Strike the lantern' } as const;

// The call-outs in the river fight. Cues ("Cut them free", "Cut him", "Up the pole") are instructions and stay plain.
export const RIVER_CALLS = { paid: 'Every one of them has paid', leapt: 'Leapt', souls: 'Cut them free', snapped: 'Chain riven', hauled: 'Hauled', cut: 'Cut him', pole: 'Up the pole', real: 'The true one' } as const;

/** The Ferryman's words for the director: his voice (the cue names to his sounds), the breath, the titles and the callouts. */
export const RIVER_WORDS: BossWords = {
  voice: { pain: 'fPain', pain2: 'wPain', screech: 'fCall', roar: 'wRoar', breath: 'fBreath', death: 'fDeath', death2: 'wDeath' },
  idleBreath: 'kBreath', flame: 'Second Flame', quenched: 'Quenched', broken: 'Broken', crushed: 'Crushed', lastRites: 'Last Rites ready',
};
