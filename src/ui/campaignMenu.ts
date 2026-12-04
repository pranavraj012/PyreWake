import { BOSSES } from '../bosses/index.ts';
import { campaignComplete, campaignSaves, unlockedReplays } from '../game/campaign.ts';
import { attachSaves, type SaveFile } from '../game/save.ts';

const areas: Record<string, string> = { ashfields: 'The Ashfields', ghats: 'The Ghats', 'hill-road': 'The Hill Road', 'burning-street': 'The Burning Street', 'into-pyre': 'Into the Pyre', hub: 'The Last Pyre' };
const sectionNames = ['continue', 'new', 'replay'] as const;
type Section = typeof sectionNames[number];
type Choice = { title: string; detail?: string; choose(): void };
type Slot = SaveFile['slots'][number];

export function mountCampaignMenu(root: HTMLElement, title: boolean, bossName: string, open: () => boolean): () => void {
  const btn = (name: string) => root.querySelector<HTMLButtonElement>(`[data-b=${name}]`)!;
  const panel = root.querySelector<HTMLElement>('.campaign-options')!;
  const heading = panel.querySelector<HTMLElement>('h2')!;
  const choices = panel.querySelector<HTMLElement>('.choices')!;
  const message = panel.querySelector<HTMLElement>('[role=status]')!;
  btn('play').hidden = title;
  btn('play').textContent = bossName;
  btn('new').hidden = !title;
  btn('title').hidden = title;
  btn('train').hidden = !title;
  btn('title').onclick = () => { location.search = ''; };

  const close = () => {
    panel.hidden = true;
    for (const name of sectionNames) btn(name).setAttribute('aria-expanded', 'false');
  };
  close();
  if (!title) return close;

  const pick = (name: Section, label: string, items: Choice[]) => {
    if (btn(name).getAttribute('aria-expanded') === 'true') { close(); btn(name).focus(); return; }
    close();
    for (const section of root.querySelectorAll<HTMLElement>('.controls')) section.hidden = true;
    for (const section of ['controls', 'settings', 'spells']) btn(section).setAttribute('aria-expanded', 'false');
    heading.textContent = label;
    message.hidden = true;
    const buttons = items.map(item => {
      const choice = document.createElement('button');
      choice.type = 'button';
      const name = document.createElement('span');
      name.textContent = item.title;
      choice.append(name);
      if (item.detail) {
        const detail = document.createElement('small');
        detail.textContent = item.detail;
        choice.append(detail);
      }
      choice.onclick = item.choose;
      return choice;
    });
    const back = document.createElement('button');
    back.type = 'button'; back.className = 'back'; back.textContent = 'Back';
    back.onclick = () => { close(); btn(name).focus(); };
    choices.replaceChildren(...buttons, back);
    btn(name).setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    (buttons[0] ?? back).focus();
  };

  choices.addEventListener('keydown', event => {
    const direction = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!direction) return;
    const buttons = [...choices.querySelectorAll('button')];
    const active = buttons.indexOf(document.activeElement as HTMLButtonElement);
    event.preventDefault();
    buttons[(active + direction + buttons.length) % buttons.length]?.focus();
  });
  const detail = (slot: Slot) => {
    if (!slot) return 'Empty slot';
    if (campaignComplete(slot)) return 'Campaign complete';
    return `${areas[slot.at.region] ?? 'Campaign'} · ${slot.burned.length} defeated`;
  };
  const enter = (slot: number, newGame: boolean) => {
    const current = campaignSaves().slots[slot];
    if (newGame && current && !window.confirm(`Replace Journey ${slot + 1} and start a new game?`)) return;
    const saves = attachSaves();
    if (newGame) saves.start(slot);
    else if (saves.active !== slot) saves.select(slot);
    const error = saves.write();
    saves.close();
    if (error && current && newGame) { message.hidden = false; message.textContent = error; return; }
    location.search = newGame ? '?region=ashfields' : '?region=ashfields&resume';
  };
  const campaignChoice = (slot: Slot, index: number, newGame: boolean): Choice => ({
    title: `Journey ${index + 1}`, detail: detail(slot), choose: () => enter(index, newGame),
  });
  btn('continue').onclick = () => {
    if (!open()) return;
    const file = campaignSaves();
    const order = [file.active, ...file.slots.map((_, index) => index).filter(index => index !== file.active)];
    const options = order.flatMap(index => file.slots[index] ? [campaignChoice(file.slots[index], index, false)] : []);
    if (options.length === 1) options[0].choose();
    else if (options.length) pick('continue', 'Continue', options);
  };
  btn('new').onclick = () => {
    if (!open()) return;
    const file = campaignSaves();
    if (file.slots.every(slot => !slot)) { enter(file.active, true); return; }
    pick('new', 'New Game', file.slots.map((slot, index) => campaignChoice(slot, index, true)));
  };
  btn('replay').onclick = () => {
    if (!open()) return;
    const cleared = unlockedReplays(campaignSaves());
    pick('replay', 'Replay Bosses', BOSSES.filter(boss => cleared.has(boss.id)).map(boss => ({
      title: boss.name, choose: () => { location.search = `?boss=${boss.n}&replay`; },
    })));
  };
  return () => {
    close();
    const file = campaignSaves();
    btn('continue').hidden = !file.slots.some(slot => slot !== null);
    const cleared = unlockedReplays(file);
    btn('replay').hidden = !BOSSES.some(boss => cleared.has(boss.id));
  };
}
