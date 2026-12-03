import { describe, expect, it } from 'vitest';
import { MATS } from '../src/render/mats.ts';

// The surface shader reads the material table by row, and a vertex's material id is its row: every id must sit at its own index.
describe('material table', () => {
  it('has every id at its own row', () => { MATS.forEach((m, i) => expect(m.id).toBe(i)); });
});
