// A staged offer's prompt must be pressable on a phone: the letterbox hides the touch layer, but the prompted action's button has to stay live.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/ui/style.css', 'utf8'), moment = readFileSync('src/game/moment.ts', 'utf8');
describe('touch prompt under the letterbox', () => {
  it('keeps only the prompted action live', () => {
    expect(css).toMatch(/\.letter:has\(\.qte\.on\[data-a=attack\]\) #touch \.tb-attack\s*[,{]/);
    expect(css).toMatch(/\.letter:has\(\.qte\.on\) #touch > \* \{ visibility: hidden; pointer-events: none; \}/);
  });
  it('the prompt names its action for the stylesheet', () => { expect(moment).toContain('this.el.dataset.a = action'); });
});
