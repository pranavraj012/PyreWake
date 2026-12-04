// Every word the third fight says, in one place. Scenes cue lines from here by name and time; change the words here, never in the scenes.
//
// The story, in order:
//   The way in. The dead rose in the wards when the King put out the pyres. The Sister barred the doors and burned
//   the ward. Its smoke still covers the dial court when the keeper arrives.
//   The turn. She tells the keeper what she saw, draws the smoke in, and rises as the Pall. Its arms drag on the stone.
//   The end. The hours go up into the light. The keeper sits with her through her last seven breaths and lights her linen.
//   As the dial comes into daylight the scene directs the keeper back through the Last Pyre towards Burning Street.
export { speak, type Line } from '../../game/script.ts';
import type { Line } from '../../game/script.ts';
import type { BossWords } from '../../boss/words.ts';

export const HOURS_NAMES = { r1: 'The Sister of Hours', r2: 'The Pall', won: 'The Hour Moves' } as const;
const BED = { at: 4.55, until: 7.1, text: '“Sister? The door won’t open.”' };

export const HOURS_INTRO = {
  lines: [
    { at: 0.9, until: 4.05, text: 'When the King put out the pyres, the dead rose in these wards.' },
    BED,
    { at: 7.45, until: 10.9, text: 'The Sister set fire to the wards. The smoke has hung there ever since.' },
  ] as Line[],
  /** From beyond the barred ward. */ bed: BED,
  law: { at: 11.8, until: 15.0, text: '“I can hear you holding your breath. Let it out.”' },
  title: { name: HOURS_NAMES.r1, sub: 'Keeper of the Waiting House' },
};

export const HOURS_TURN = {
  lines: [
    { at: 1.8, until: 4.8, text: '“I watched three of them get out of bed after they died.”' },
    { at: 5.0, until: 8.2, text: '“There were sick people in every bed. I wasn’t going to watch it happen again.”' },
    { at: 11.9, until: 14.15, text: 'Cut two linen arms where they touch the floor.' },
  ] as Line[],
  title: { name: HOURS_NAMES.r2, sub: 'Climb her when she falls to her knees.' },
};

export const HOURS_ENDING = {
  lines: [
    { at: 12.5, until: 16.5, text: '“Forty-one asked for water. I remember every voice.”' },
    { at: 17.85, until: 21.2, text: '“I used a keeper’s fire. It burned them while they were still breathing.”' },
  ] as Line[],
  title: { name: HOURS_NAMES.won, sub: 'Return to the Last Pyre. Take the east gate to Burning Street.' },
};

/** In the fight: the count, spoken as breath. */
export const HOURS_COUNT = ['Seven...', 'six...', 'five...', 'four...', 'three...', 'two...', 'one...'];
export const HOURS_CALLS = { lost: 'She lost count', burn: 'The linen burns', tear: 'Rent', stake: 'The scythe stands', stakeBreak: 'Sundered', sunk: 'The sun sinks', held: 'The Weight of Hours', cut: 'Linen rent', sever: 'She kneels', pierce: 'Cleft across the face', cutHint: 'Cut the linen on the floor', risen: 'The sun climbs' };

/** The Sister's words for the director: her voice (the cue names to her sounds), the breath, the titles and the callouts. */
export const HOURS_WORDS: BossWords = {
  voice: { pain: 'sPain', pain2: 'pPain', screech: 'sCall', roar: 'pRoar', breath: 'sBreath', death: 'sDeath', death2: 'pDeath' },
  idleBreath: 'kBreath', flame: 'Second Flame', quenched: 'Quenched', broken: 'Broken', crushed: 'Crushed', lastRites: 'Last Rites ready',
};
