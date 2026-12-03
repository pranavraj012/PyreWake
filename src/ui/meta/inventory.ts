// Inventory: the two carried fire arts and any charms retained from older saves.
import { progress, type Progress } from '../../game/progress.ts';
import { SPELLS, type SpellId } from '../../combat/spells.ts';
import { equipSpell } from './rules.ts';
import { CHARMS, UI } from './metaScript.ts';
import { Sheet } from './sheet.ts';

export class Inventory extends Sheet {
  constructor(app: HTMLElement) {
    super(app, 'meta-inventory', UI.inventory.title);
    progress.on(() => this.refresh());
  }

  protected render() {
    const p = progress.get(), I = UI.inventory;
    const charms = p.charms.length ? `<h3>${I.charms}</h3><div class="meta-list">${this.charmRows(p)}</div>` : '';
    this.body.innerHTML = `<h3>${I.spells}</h3><p class="meta-hint">${I.spellsHint}</p><div class="meta-list">${this.spellRows(p)}</div>${charms}`;
  }

  private spellRows(p: Readonly<Progress>): string {
    const owned = p.spells.filter(id => id in SPELLS) as SpellId[];
    if (!owned.length) return `<p class="meta-hint">${UI.inventory.noSpells}</p>`;
    return owned.map(id => {
      const s = SPELLS[id], at = p.equipped.indexOf(id), now = at >= 0 ? `<span class="meta-tag">${UI.inventory.slotNow(at + 1)}</span>` : '';
      return `<section class="meta-row"><div><h3>${s.name} <small>${s.cost} fire</small></h3><p>${s.info}</p>${now}</div><div class="meta-pair">${this.button('slot', '0:' + id, UI.inventory.slot1)}${this.button('slot', '1:' + id, UI.inventory.slot2)}</div></section>`;
    }).join('');
  }

  private charmRows(p: Readonly<Progress>): string {
    return p.charms.map(id => {
      const name = Object.hasOwn(CHARMS, id) ? CHARMS[id] : UI.inventory.unknownCharm;
      return `<section class="meta-row"><h3>${name}</h3><span class="meta-tag">${UI.unavailable}</span></section>`;
    }).join('');
  }

  protected act(act: string, id: string) {
    if (act === 'slot') {
      const [slot, spell] = [Number(id.slice(0, 1)) as 0 | 1, id.slice(2)];
      progress.change(d => { equipSpell(d, slot, spell); });
    }
  }
}
