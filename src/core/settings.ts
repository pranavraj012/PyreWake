// What the player has chosen. Kept on this device only.
import { DEFAULT_SPELLS, sane, type SpellId } from '../combat/spells.ts';
import { isDevMode } from '../dev/routes.ts';
export interface Settings { /** 0 measured, 1 fierce, 2 relentless. */ temper: 0 | 1 | 2; /** 0-1. */ music: number; sfx: number; shake: number; /** 1 full, 0 reduced: ink frames and bright flashes. */ flash: number; /** Controller vibration. */ rumble: number; /** Best winning time in seconds, per temper. */ best: [number, number, number]; /** The two fire arts carried into a fight. */ spells: [SpellId, SpellId]; /** Training done. */ learned: boolean; /** Bosses beaten: bit 0 the first boss, bit 1 the second. Older saves have none. */ beaten: number; /** Remapped controls; anything missing is the default. */ binds?: { keys?: Partial<Record<string, string[]>>; pad?: Partial<Record<string, string[]>> } }
const BASE: Settings = { temper: 1, music: 0.8, sfx: 0.8, shake: 1, flash: 1, rumble: 0.8, best: [0, 0, 0], learned: false, spells: [...DEFAULT_SPELLS] as [SpellId, SpellId], beaten: 0 };
const load = (): Settings => { try { const s = { ...BASE, ...JSON.parse(localStorage.getItem('pyrewake') ?? '{}') }; s.spells = sane(s.spells); return s; } catch { return { ...BASE }; } };
export const settings: Settings = load();
const subs: (() => void)[] = [];
export function onSettings(f: () => void) { subs.push(f); f(); }
export function saveSettings(p: Partial<Settings> = {}) {
  Object.assign(settings, p);
  if (!isDevMode()) {
    try { localStorage.setItem('pyrewake', JSON.stringify(settings)); } catch { /* private window */ }
  }
  for (const f of subs) f();
}

/** The same panel serves the title screen and the pause menu. */
export function settingsPanel(): HTMLElement {
  const el = document.createElement('div'); el.className = 'settings';
  el.innerHTML = `<div class="row" role="group" aria-label="Boss temper"><span>Boss temper</span><div class="seg">${['Measured', 'Fierce', 'Relentless'].map((n, i) => `<button data-v="${i}">${n}</button>`).join('')}</div></div>` + `<div class="row" role="group" aria-label="Flashing"><span>Flashing</span><div class="seg two">${['Reduced', 'Full'].map((n, i) => `<button data-f="${i}">${n}</button>`).join('')}</div></div>` + ([['music', 'Music'], ['sfx', 'Effects'], ['shake', 'Camera shake'], ['rumble', 'Vibration']] as const).map(([k, n]) => `<label class="row"><span>${n}</span><input type="range" min="0" max="1" step="0.05" data-k="${k}"></label>`).join('');
  const seg = [...el.querySelectorAll<HTMLButtonElement>('[data-v]')], fl = [...el.querySelectorAll<HTMLButtonElement>('[data-f]')], ins = [...el.querySelectorAll<HTMLInputElement>('input')];
  fl.forEach((b, i) => { b.onclick = () => saveSettings({ flash: i }); }); seg.forEach((b, i) => { b.onclick = () => saveSettings({ temper: i as 0 | 1 | 2 }); }); ins.forEach(x => { x.oninput = () => saveSettings({ [x.dataset.k!]: +x.value }); });
  onSettings(() => { fl.forEach((b, i) => b.setAttribute('aria-pressed', String(i === settings.flash))); seg.forEach((b, i) => b.setAttribute('aria-pressed', String(i === settings.temper))); ins.forEach(x => { x.value = String(settings[x.dataset.k as 'music' | 'sfx' | 'shake' | 'rumble']); x.style.setProperty('--v', x.value); }); });
  return el;
}
