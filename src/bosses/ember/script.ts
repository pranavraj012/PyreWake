import type { BossWords } from '../../boss/words.ts';
import type { Line } from '../../game/script.ts';

export const EMBER_NAMES = { r1: 'The First Ember', r2: 'Heart of the First Ember', won: 'Dawn Returns' };
export const EMBER_WORDS: BossWords = {
  voice: { pain: 'kBreath', pain2: 'pPain', screech: 'sCall', roar: 'pRoar', breath: 'kBreath', death: 'sDeath', death2: 'pDeath', kGrunt: 'body', bBark: 'pRoar' },
  idleBreath: 'kBreath', flame: 'Second Flame', quenched: 'Quenched', broken: 'Shell broken', crushed: 'Crushed', lastRites: 'Last Rites ready',
};

export const INTRO: Line[] = [
  { at: .85, until: 4.15, text: 'This is the first fire. The old keepers brought their dead here.' },
  { at: 4.45, until: 7.9, text: 'When the First Keeper died, no one was left to speak their name.' },
  { at: 8.2, until: 11.65, text: 'The fire kept that name. The night could never end.' },
  { at: 12, until: 15.15, text: 'The First Ember stands between you and the name it holds.' },
];

export const TURN: Line[] = [
  { at: .7, until: 4.8, text: 'You already laid those four to rest. These shapes are the fire’s memories.' },
  { at: 5.2, until: 8.85, text: 'The last name is still burning inside.' },
  { at: 9.35, until: 12.8, text: '“It has been so long. I can barely remember my name.”' },
];

export const ENDING: Line[] = [
  { at: .7, until: 4.1, text: 'A voice comes from the dying fire.' },
  { at: 4.45, until: 7.55, text: '“Mira. My name was Mira.”' },
  { at: 8.5, until: 12.4, text: 'You give Mira’s name to the fire, as the old keepers did.' },
  { at: 14.0, until: 17.5, text: 'The last of the unburned is at rest. The long night is over.' },
];
