// Every word the river fight says, in one place. Scenes cue lines from here by name and time; change the words here, never in the scenes.
//
// The story, in order:
//   The way in. The road continues on the far shore. An ash jar and a coin show how the ferry used to work.
//   You set a lamp on the water to call him. He comes up out of the river and orders you to go.
//   The turn. He shows the keeper his daughter, whom he hid under the ash jars after the King put out the pyres.
//   He lets the dead go and draws their fares onto himself like armour. He still owes his daughter a crossing.
//   The end. The coins go back into the river. He is an old man with a bundle in his arms. He offers his lamp,
//   you light the boat, and the lamps show the way to the road up to the Waiting House.

import type { Line } from '../../game/script.ts';
import type { BossWords } from '../../boss/words.ts';
export { speak, type Line } from '../../game/script.ts';

export const RIVER_NAMES = { r1: 'The Ferryman', r2: 'The Unburdened', won: 'The Far Bank' } as const;

export const RIVER_INTRO = {
  lines: [
    { at: 1.2, until: 5.0, text: 'The road continues on the far bank. This ferry is the only way across.' },
    { at: 10.8, until: 15.0, text: 'One jar of ashes. One coin for the crossing.' },
    { at: 15.6, until: 20.2, text: 'The dead paid. Their boat never reached the far shore.' },
    { at: 22.0, until: 26.2, text: 'A lamp on the water tells the ferryman someone is waiting.' },
  ] as Line[],
  law: { text: '“You’re alive. Take your lamp and go.”', voice: 'fCall' },
  title: { name: RIVER_NAMES.r1, sub: 'Warden of the Last Crossing' },
};

export const RIVER_TURN = {
  lines: [
    { at: 5.2, until: 9.6, text: '“My daughter died the day the King put out the pyres.”' },
    { at: 9.9, until: 13.0, text: '“I hid her under the ash jars. I thought she’d be light enough.”' },
    { at: 17.7, until: 21.6, text: '“Let them go. I still owe her a crossing.”' },
  ] as Line[],
  title: { name: RIVER_NAMES.r2, sub: 'The Weight of Forty Years' },
};

export const RIVER_ENDING = {
  lines: [
    { at: 17.6, until: 21.8, text: '“The boat stopped halfway across. I could see the morning from there.”' },
    { at: 22.6, until: 26.6, text: '“They paid me to take them home. I made them wait with me.”' },
    { at: 27.4, until: 31.4, text: '“Use my lamp. The river will carry them once they’re ash.”' },
    { at: 38.0, until: 42.4, text: 'Follow the lamps to the far shore. The road climbs to the Waiting House.' },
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
