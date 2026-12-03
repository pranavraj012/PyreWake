// Views of the region-1 foes: each reads its simulation, picks a clip, and poses its skinned body. Rendering only; the sims know nothing of these files.
// The shared body is foeView.ts; each kind's clips and choices are in its own file.
import { MOURNER_CLIPS } from './mournerView.ts';
import { HOUND_CLIPS } from './houndView.ts';
import { HANGING_CLIPS } from './hangingView.ts';
import { DIGGER_CLIPS } from './gravediggerView.ts';

export { FoeView, poseAt, tagMat, type Bones, type Clip, type Key, type MatFactory, type V3 } from './foeView.ts';
export { MournerView } from './mournerView.ts';
export { HoundView } from './houndView.ts';
export { HangingView } from './hangingView.ts';
export { GravediggerView, DIGGER_CLIPS, diggerClips, type DiggerGeos } from './gravediggerView.ts';

/** Every clip of each kind, by name (the test page films them all). */
export const CLIPS = { mourner: MOURNER_CLIPS, hound: HOUND_CLIPS, hanging: HANGING_CLIPS, gravedigger: DIGGER_CLIPS };
