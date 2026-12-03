// The way back from a boss's fight page to the world it was entered from (`?boss=N&from=<region>`): a small button, and the win written into progress.
// The fight page is left as it is; this only watches it (window.__f is its referee) and loads the save the world page wrote.
import { attachSaves } from '../game/save.ts';
import { progress } from '../game/progress.ts';

/** Marks the page as entered from a region, loads the save, and mounts the button. `bossId` is the id progress.burned holds ('king', 'river', 'hours'). */
export function mountReturn(from: string, bossId: string, app: HTMLElement = document.getElementById('app')!): void {
  const saves = attachSaves();
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'from-return';
  btn.textContent = from === 'ghats' ? 'Back to the ferry' : 'Back to the Ashfields';
  app.append(btn);
  let done = false;
  const burn = () => {
    if (done) return; done = true;
    progress.change(p => { if (!p.burned.includes(bossId)) p.burned.push(bossId); });
    saves.write();
    btn.textContent = bossId === 'king' ? 'Descend to the Ghats' : from === 'ghats' ? 'Return to the ferry' : 'Walk on, out of the court'; btn.classList.add('won');
  };
  // the fight's referee says 'won' when the last blow has fallen
  setInterval(() => { const f = (window as unknown as { __f?: { phase: string } }).__f; if (f?.phase === 'won') burn(); }, 250);
  btn.addEventListener('click', () => { saves.write(); location.search = done && bossId === 'king' ? '?region=ghats&arrive=steps' : `?region=${from}&arrive=court`; });
}
