import type { BossId } from '../bosses/index.ts';
import { recordCampaignVictory } from '../game/campaign.ts';
import { progress } from '../game/progress.ts';
import { attachSaves } from '../game/save.ts';

const destination: Record<BossId, { label: string; search: string }> = {
  king: { label: 'Descend to the Ghats', search: '?region=ghats&arrive=steps' },
  river: { label: 'Cross to the Hill Road', search: '?region=hill-road' },
  hours: { label: 'Return to the Last Pyre', search: '?region=hub&arrive=hours' },
  unburned: { label: 'Return to the Last Pyre', search: '?region=hub&arrive=unburned' },
};

const retreatNames: Record<string, string> = { ashfields: 'Return to the Ashfields', ghats: 'Return to the Ghats', 'hill-road': 'Return to the Sick-houses', 'burning-street': 'Return to Procession Rise' };

export function campaignBattle(query: URLSearchParams, boss: BossId) {
  const from = query.get('from');
  if (query.has('replay') || !from || !Object.hasOwn(retreatNames, from)) return null;
  const saves = attachSaves();
  return {
    retreatLabel: retreatNames[from],
    retreat() { saves.write(); location.search = `?region=${from}&arrive=court`; },
    won() { progress.change(p => { recordCampaignVictory(p, boss); }); },
    onwardLabel: destination[boss].label,
    onward() { saves.write(); location.search = destination[boss].search; },
  };
}
