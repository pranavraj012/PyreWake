import { campaignComplete } from '../game/campaign.ts';
import type { Progress } from '../game/progress.ts';
import { BOATWRIGHT } from '../foes/ghats/riverFoes.ts';
import { emberPassageLock } from './emberPassage.ts';
import { STREET_HERALD } from './regions/burningStreet.ts';
import { TOLL_TAKERS } from './regions/ghats.ts';

type JourneyProgress = Pick<Progress, 'burned' | 'flags'>;

/** The next useful action from the player's current location, including when backtracking. */
export function journeyDirection(region: string, reach: string, { burned, flags }: JourneyProgress): string {
  if (campaignComplete({ burned })) return 'Dawn has returned. The roads are open. Visit the Last Pyre to view the credits again.';

  switch (region) {
    case 'ashfields':
      if (reach === 'pyres') return 'Follow the pale lanterns to the root tunnel on the far right of the field.';
      if (reach === 'road') return 'Follow the Banyan Road past the hounds’ clearing to the Gravedigger’s Yard.';
      return burned.includes('king')
        ? 'Pass through the court gate and descend to the Ghats.'
        : 'Cross the yard and pass through the lantern gate to face the Hanged King.';
    case 'ghats':
      if (reach === 'ferry-steps') return 'Descend the steps and follow the left bank to the Lantern Walk.';
      if (reach === 'lamp-banks') return !burned.includes('river') && !flags[BOATWRIGHT]
        ? 'Defeat the Boatwright at the far end of the Lantern Walk.'
        : 'Follow the last stretch of the Lantern Walk to the Toll Quay.';
      if (burned.includes('river')) return 'Board the ferry at the end of the quay to reach the Hill Road.';
      return TOLL_TAKERS.every(id => flags[id])
        ? 'Board the ferry at the end of the quay to face the Ferryman.'
        : 'Defeat both Toll-takers to free the ferry. Charged attacks and parries break their shields.';
    case 'hill-road':
      return reach === 'shore-steps'
        ? 'Climb the Hill Road to the Sick-houses.'
        : burned.includes('hours')
          ? 'Pass through the Waiting House gate to return to the Last Pyre.'
          : 'Climb beyond the wards to reach the Waiting House.';
    case 'burning-street':
      if (reach === 'cinder-gate') return 'Follow the braziers beneath the Cinder Gate to the Cloth Market.';
      if (reach === 'cloth-market') return 'Cross the Cloth Market to reach the Procession Rise.';
      if (burned.includes('unburned')) return 'Pass through the procession gate to return to the Last Pyre.';
      return flags[STREET_HERALD]
        ? 'Pass through the procession gate to face the Unburned.'
        : 'Defeat the Herald to open the procession gate.';
    case 'into-pyre':
      return reach === 'kiln-mouth'
        ? 'Go around the central kiln and follow the passage into the Heart Vault.'
        : 'Rest at the shrine, then cross the Heart Vault to face the First Ember.';
    case 'hub':
      if (!emberPassageLock({ id: 'to-into-pyre' }, { burned })) return 'Take the south gate into the first kiln.';
      if (burned.includes('hours')) return 'Take the east gate to the Burning Street.';
      return 'Take the north gate to the Ashfields. Ammaji can tell you which pyre still needs a name.';
    default:
      return '';
  }
}
