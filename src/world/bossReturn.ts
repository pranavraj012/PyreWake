import type { BossId } from '../bosses/index.ts';
import { recordCampaignVictory } from '../game/campaign.ts';
import { progress } from '../game/progress.ts';
import { attachSaves } from '../game/save.ts';

const destination: Record<BossId, { label: string; search: string }> = {
  king: { label: 'Descend to the Ghats', search: '?region=ghats&arrive=steps' },
  river: { label: 'Return to the Ghats', search: '?region=ghats&arrive=court' },
  hours: { label: 'Return to the Last Pyre', search: '?region=hub' },
};

export function campaignBattle(query: URLSearchParams, boss: BossId) {
  const from = query.get('from');
  if (query.has('replay') || (from !== 'ashfields' && from !== 'ghats')) return null;
  const saves = attachSaves();
  return {
    retreatLabel: from === 'ghats' ? 'Return to the Ghats' : 'Return to the Ashfields',
    retreat() { saves.write(); location.search = `?region=${from}&arrive=court`; },
    won() { progress.change(p => { recordCampaignVictory(p, boss); }); },
    onwardLabel: destination[boss].label,
    onward() { saves.write(); location.search = destination[boss].search; },
  };
}
