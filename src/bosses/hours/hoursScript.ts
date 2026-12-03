// Every word the third fight says, in one place. Scenes cue lines from here by name and time; change the words here, never in the scenes.
//
// The story, in order:
//   The way in. Above the far bank the dying were carried up the hill to wait for the fire, and sisters counted their breaths. On the first
//   night the fire did not wait for them: the Sister of Hours barred the doors and lit the house. Smoke has stood over it since.
//   The turn. Beaten once, she asks the keeper the difference between them, pulls down her breath-cloth and breathes in the smoke: the hours
//   her people did not live. The sky tears open on a low red sun, and she rises into the Pall, the scythe through her like a gnomon.
//   The end. The hours go up into the light. A woman no bigger than you, a cut cord in her lap. You wait while she breathes seven times.
//   Then you give her the fire she gave them, after.
export { speak, type Line } from '../../game/script.ts';
import type { Line } from '../../game/script.ts';
import type { BossWords } from '../../boss/words.ts';

export const HOURS_NAMES = { r1: 'The Sister of Hours', r2: 'The Pall', won: 'The Hour Moves' } as const;

export const HOURS_INTRO = {
  place: 'The Waiting House',
  lines: [
    { at: 0.9, until: 4.0, text: 'Here, the Sister tended the dying until their final breath.' },
    { at: 4.3, until: 7.2, text: 'When night fell, she barred the doors and burned them alive.' },
    { at: 7.5, until: 10.0, text: 'Their stolen hours linger in the smoke. Release them.' },
  ] as Line[],
  /** From a bed as you pass. */ bed: { at: 10.3, until: 11.6, text: '"...is it morning yet, sister?"' },
  law: { at: 12.6, until: 15.0, text: '"Breathe out. I will count for thee."' },
  title: { name: HOURS_NAMES.r1, sub: 'Keeper of the Waiting House' },
};

export const HOURS_TURN = {
  lines: [
    { at: 1.8, until: 4.8, text: '"I burned them before death could leave them to the night."' },
    { at: 5.0, until: 8.2, text: '"The fire took them, keeper. Why should it have taken only the dead?"' },
    { at: 11.6, until: 14.0, text: 'She draws their stolen hours into herself.' },
  ] as Line[],
  title: { name: HOURS_NAMES.r2, sub: 'She keeps the hours they did not live.' },
};

export const HOURS_ENDING = {
  lines: [
    { at: 0.6, until: 3.8, text: 'The hours she kept go up into the light.' },
    { at: 12.5, until: 16.5, text: '"Forty-one asked for water."' },
    { at: 18.0, until: 21.2, text: '"They were still breathing. I lit the beds anyway."' },
  ] as Line[],
  title: { name: HOURS_NAMES.won, sub: 'This time, the keeper waited for the last breath.' },
};

/** In the fight: the count, spoken as breath. */
export const HOURS_COUNT = ['Seven...', 'six...', 'five...', 'four...', 'three...', 'two...', 'one...'];
export const HOURS_CALLS = { lost: 'She lost count', burn: 'The linen burns', tear: 'Rent', stake: 'The scythe stands', stakeBreak: 'Sundered', sunk: 'The sun sinks', held: 'The Weight of Hours', cut: 'Linen rent', sever: 'She kneels', pierce: 'Cleft across the face', cutHint: 'Cut the linen on the floor', goal: 'Strike her. Cut the linen she lays down.', goalSub: 'Two arms cut and she falls to her knees: climb her.', risen: 'The sun climbs' };

/** The Sister's words for the director: her voice (the cue names to her sounds), the breath, the titles and the callouts. */
export const HOURS_WORDS: BossWords = {
  voice: { pain: 'sPain', pain2: 'pPain', screech: 'sCall', roar: 'pRoar', breath: 'sBreath', death: 'sDeath', death2: 'pDeath' },
  idleBreath: 'kBreath', flame: 'Second Flame', quenched: 'Quenched', broken: 'Broken', crushed: 'Crushed', lastRites: 'Last Rites ready',
};
