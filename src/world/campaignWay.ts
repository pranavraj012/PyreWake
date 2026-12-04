import { BOATWRIGHT } from '../foes/ghats/riverFoes.ts';
import { campaignComplete } from '../game/campaign.ts';
import type { Progress } from '../game/progress.ts';
import { STREET_NOTES } from './regions/burningStreetScript.ts';
import { TOLL_TAKERS } from './regions/ghats.ts';
import { FINAL_NOTES } from './finalScript.ts';
import { emberPassageLock } from './emberPassage.ts';
import { gateDestination } from './ferryPassage.ts';
import type { Exit, Reach, Region } from './reach.ts';
import { streetPassageLock } from './streetPassage.ts';
import { doorFlag } from './travel.ts';

type JourneyProgress = Pick<Progress, 'burned' | 'flags'>;

/** The story rules shared by walking into an exit and lighting its approach. */
export function passageDenial(exit: Exit, p: JourneyProgress, freePass = false): string | null {
  if (!freePass) {
    if (emberPassageLock(exit, p)) return FINAL_NOTES.roadLocked;
    const streetLock = streetPassageLock(exit, p);
    if (streetLock === 'hours') return STREET_NOTES.roadLocked;
    if (streetLock === 'herald') return STREET_NOTES.heraldGate;
    if (!p.burned.includes('river')) {
      if (exit.id === 'to-toll-quay' && !p.flags[BOATWRIGHT]) return 'Defeat the Boatwright to reach the Toll Quay.';
      if (exit.boss === 'river' && !TOLL_TAKERS.every(id => p.flags[id])) return 'Defeat both Toll-takers to free the ferry.';
    }
  }
  if (exit.boss && gateDestination(exit.boss, p.burned) === null) return 'The pyres are lit. Replay cleared bosses from the title screen.';
  return null;
}

interface Approach {
  exit: string;
  /** Lamp positions down the navigable side of the route. The final pair comes from the exit itself. */
  marks: readonly (readonly [x: number, z: number])[];
  /** How many lamps lead to the guards while the threshold is still locked. */
  guarded?: number;
}

const ASHFIELDS_ROAD: Approach = { exit: 'to-ashfields', marks: [[2.7, 7], [3.9, -1], [4.6, -10], [3.3, -20]] };
const CITY_ROAD: Approach = { exit: 'to-burning-street', marks: [[3.4, 9], [13.6, 6.5], [20.3, 2.7]] };
const KILN_ROAD: Approach = { exit: 'to-into-pyre', marks: [[2.7, 7], [3.2, 15.3], [2.7, 21.2]] };

const APPROACHES: Record<string, Approach> = {
  'ashfields/pyres': { exit: 'to-road', marks: [[2.8, 8], [8, -1], [11, -11], [12, -23], [22.4, -33.4], [21.1, -45], [26.8, -53]] },
  'ashfields/road': { exit: 'to-yard', marks: [[26.5, -68], [26.5, -84], [26.5, -99], [26.8, -113], [26.8, -128], [26.5, -140]] },
  'ashfields/yard': { exit: 'court-gate', marks: [[26.7, -156], [27, -168], [31, -180], [28.8, -193], [26.4, -204], [25.6, -215]] },
  'ghats/ferry-steps': { exit: 'to-lamp-banks', marks: [[-5.5, 25], [-5.5, 14], [-5.5, 3], [-3.25, -7], [-8.6, -12.3]] },
  'ghats/lamp-banks': { exit: 'to-toll-quay', marks: [[2.3, 1.5], [2.7, -8.8], [1.8, -18.5], [3.8, -26], [6.1, -34.9]] },
  'ghats/toll-quay': { exit: 'board-ferry', marks: [[2.6, 1.5], [4.4, -7.5], [1.9, -13.1], [2.7, -19.4], [1.4, -28], [5.9, -34]], guarded: 5 },
  'hill-road/shore-steps': { exit: 'to-sick-houses', marks: [[2.7, 1.7], [3, -9], [3.3, -18.4]] },
  'hill-road/sick-houses': { exit: 'waiting-house', marks: [[3.5, 2.2], [2, -7], [2.2, -15], [2.8, -23], [3.6, -31]] },
  'burning-street/cinder-gate': { exit: 'street-market', marks: [[3, 3.3], [3.2, -8], [3.2, -19], [3.2, -31], [3.1, -41]] },
  'burning-street/cloth-market': { exit: 'street-procession', marks: [[2.9, 0.5], [3.7, -12], [3.8, -23], [4.2, -32.6], [3.2, -43.6]] },
  'burning-street/procession-rise': { exit: 'unburned-gate', marks: [[2.9, 0.5], [3.2, -11.7], [3.1, -23], [3.1, -34.8], [3.1, -46]], guarded: 4 },
  'into-pyre/kiln-mouth': { exit: 'kiln-vault', marks: [[3.4, 2.5], [4.1, -8.3], [4.4, -16.3], [3.2, -24.4], [2.8, -29.6]] },
  'into-pyre/heart-vault': { exit: 'first-ember-gate', marks: [[2.7, 2], [2.8, -7], [2.9, -16.5], [2.8, -24.2]] },
};

export interface WayLamp { x: number; z: number; yaw: number; threshold?: boolean }

/** Pick the main campaign road in this reach. A dark gate leaves the approach lamps visible up to the guards. */
export function campaignWay(region: Region, reach: Reach, p: JourneyProgress, freePass = false): { exit: Exit; lamps: WayLamp[] } | null {
  if (region.id === 'hub' && campaignComplete(p)) return null;
  const road = region.id === 'hub'
    ? !emberPassageLock({ id: KILN_ROAD.exit }, p) ? KILN_ROAD : p.burned.includes('hours') ? CITY_ROAD : ASHFIELDS_ROAD
    : APPROACHES[`${region.id}/${reach.id}`];
  const exit = reach.exits.find(e => e.id === road?.exit);
  if (!road || !exit) return null;
  const blocked = (exit.needs && !p.flags[doorFlag(exit.needs)]) || passageDenial(exit, p, freePass);
  const ex = (exit.x0 + exit.x1) / 2, ez = (exit.z0 + exit.z1) / 2;
  const lamps: WayLamp[] = road.marks.slice(0, blocked ? (road.guarded ?? road.marks.length) : undefined).map(([x, z], i) => {
    const [nx, nz] = road.marks[i + 1] ?? [ex, ez];
    return { x, z, yaw: Math.atan2(x - nx, z - nz) };
  });
  if (!blocked) {
    const [x, z] = road.marks.at(-1)!;
    const alongZ = exit.x1 - exit.x0 >= exit.z1 - exit.z0;
    const back = alongZ ? Math.sign(z - ez) : Math.sign(x - ex);
    const yaw = alongZ ? (back > 0 ? 0 : Math.PI) : back * Math.PI / 2;
    const offset = (alongZ ? exit.x1 - exit.x0 : exit.z1 - exit.z0) * 0.37;
    const setback = (alongZ ? exit.z1 - exit.z0 : exit.x1 - exit.x0) * 0.5 + 1.25;
    for (const side of [-offset, offset]) {
      lamps.push({ x: ex + (alongZ ? side : setback * back), z: ez + (alongZ ? setback * back : side), yaw, threshold: true });
    }
  }
  return { exit, lamps };
}
