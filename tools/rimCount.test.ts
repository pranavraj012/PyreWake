// npx vitest run tools/rimCount.test.ts --dir tools : how much the rim (src/world/rim.ts) puts in each reach: the land's triangles and the props by model.
import { it } from 'vitest';
import { ASHFIELDS } from '../src/world/regions/ashfields.ts';
import { HUB } from '../src/world/regions/hub.ts';
import { landMesh, rimField, rimProps } from '../src/world/rim.ts';
it('counts', () => {
  for (const r of [...Object.values(ASHFIELDS.reaches), ...Object.values(HUB.reaches)]) {
    const t0 = performance.now(), f = rimField(r), seed = [...r.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
    const p = rimProps(f, seed), g = landMesh(f), c: Record<string, number> = {};
    for (const q of p) c[q.model] = (c[q.model] ?? 0) + 1;
    console.log(r.id, 'land chunks', g.length, 'tris', g.reduce((a, c) => a + c.index!.count / 3, 0), 'ms', (performance.now() - t0).toFixed(0), JSON.stringify(c));
  }
});
