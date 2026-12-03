// The Smith shows the Khanda's effective level, including when an older save selected a different weapon.
import { khandaLevel, type Progress } from '../../game/progress.ts';
import { Shop } from './shop.ts';
import { UI, WEAPONS } from './metaScript.ts';

export class Smith extends Shop {
  constructor(app: HTMLElement) { super(app, 'smith'); }

  protected extra(p: Readonly<Progress>): string {
    const held = `<div class="meta-held"><span>In hand</span><b>${WEAPONS.khanda}</b><span>${UI.level} ${khandaLevel(p)}</span></div>`;
    if (p.weapon.kind === 'khanda') return held;
    return held + `<div class="meta-held"><span>Saved weapon</span><b>${WEAPONS[p.weapon.kind]}</b><span class="meta-tag">${UI.unavailable}</span></div>`;
  }
}
