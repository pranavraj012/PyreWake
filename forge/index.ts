// node forge/index.ts [names...]  - bakes models to public/baked (parallel child processes).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { packMesh } from './pack.ts';
import { decimate } from './mesher.ts';
import type { Mesh } from './mesher.ts';

const JOBS: Record<string, () => Promise<Mesh | Mesh[]>> = {
  player: async () => (await import('./models/player.ts')).player(),
  king: async () => (await import('./models/king.ts')).king(),
  beneath: async () => (await import('./models/beneath.ts')).beneath(),
  khanda: async () => (await import('./models/weapons.ts')).khanda(),
  cleaver: async () => (await import('./models/weapons.ts')).cleaver(),
  pillar0: async () => (await import('./models/arena.ts')).pillar(1, 0),
  pillar1: async () => (await import('./models/arena.ts')).pillar(2, 3.4),
  pillar2: async () => (await import('./models/arena.ts')).pillar(3, 1.5),
  block0: async () => (await import('./models/arena.ts')).block(1),
  block1: async () => (await import('./models/arena.ts')).block(2),
  block2: async () => (await import('./models/arena.ts')).block(3),
  rubble0: async () => (await import('./models/arena.ts')).rubble(1),
  rubble1: async () => (await import('./models/arena.ts')).rubble(2),
  stele: async () => (await import('./models/arena.ts')).stele(),
  steleBits: async () => (await import('./models/arena.ts')).steleBits(),
  pillar0Bits: async () => (await import('./models/arena.ts')).pillarBits(1, 0),
  pillar1Bits: async () => (await import('./models/arena.ts')).pillarBits(2, 3.4),
  pillar2Bits: async () => (await import('./models/arena.ts')).pillarBits(3, 1.5),
  shard0: async () => (await import('./models/arena.ts')).shard(1),
  shard1: async () => (await import('./models/arena.ts')).shard(2),
  shrine: async () => (await import('./models/arena.ts')).shrine(),
  banyan: async () => (await import('./models/arena.ts')).banyan(),
  roots0: async () => (await import('./models/arena.ts')).rootClump(1),
  roots1: async () => (await import('./models/arena.ts')).rootClump(2),
  roots2: async () => (await import('./models/arena.ts')).rootClump(3),
  shroud: async () => (await import('./models/arena.ts')).shroud(),
  pyre: async () => (await import('./models/arena.ts')).pyre(),
  ferryman: async () => (await import('./models/river.ts')).ferryman(),
  ferryman2: async () => (await import('./models/river.ts')).ferryman(true),
  pole: async () => (await import('./models/river.ts')).pole(),
  anchor: async () => (await import('./models/river.ts')).anchor(),
  lantern: async () => (await import('./models/river.ts')).lantern(),
  boat: async () => (await import('./models/river.ts')).boat(),
  boatBits: async () => (await import('./models/river.ts')).boatBits(),
  arm: async () => (await import('./models/river.ts')).arm(),
  drowned: async () => (await import('./models/river.ts')).drowned(),
  hull: async () => (await import('./models/river.ts')).hull(),
  section: async () => (await import('./models/river.ts')).section(),
  sister: async () => (await import('./models/hours.ts')).sister(),
  scythe: async () => (await import('./models/hours.ts')).scythe(),
  pall: async () => (await import('./models/hours.ts')).pall(),
  cot: async () => (await import('./models/house.ts')).cot(),
  cotBits: async () => (await import('./models/house.ts')).cotBits(),
  hcol0: async () => (await import('./models/house.ts')).hcol(1, 0),
  hcol1: async () => (await import('./models/house.ts')).hcol(2, 3.0),
  hcol2: async () => (await import('./models/house.ts')).hcol(3, 1.5),
  hcol0Bits: async () => (await import('./models/house.ts')).hcolBits(1, 0),
  hcol1Bits: async () => (await import('./models/house.ts')).hcolBits(2, 3.0),
  hcol2Bits: async () => (await import('./models/house.ts')).hcolBits(3, 1.5),
  arcade: async () => (await import('./models/house.ts')).arcade(),
  dial: async () => (await import('./models/house.ts')).dial(),
  bowl: async () => (await import('./models/house.ts')).bowl(),
  beam: async () => (await import('./models/house.ts')).beam(),
  // region 1, the Ashfields (module F)
  ashPyre0: async () => (await import('./models/world/ashfields.ts')).coldPyre(0),
  ashPyre1: async () => (await import('./models/world/ashfields.ts')).coldPyre(1),
  ashPyre2: async () => (await import('./models/world/ashfields.ts')).coldPyre(2),
  ashBanyan: async () => (await import('./models/world/ashfields.ts')).greatBanyan(),
  ashArch0: async () => (await import('./models/world/ashfields.ts')).banyanArch(0),
  ashArch1: async () => (await import('./models/world/ashfields.ts')).banyanArch(1),
  ashGrave0: async () => (await import('./models/world/ashfields.ts')).grave(0),
  ashGrave1: async () => (await import('./models/world/ashfields.ts')).grave(1),
  ashEarth: async () => (await import('./models/world/ashfields.ts')).earthHeap(),
  ashBowl: async () => (await import('./models/world/ashfields.ts')).offeringBowl(),
  ashPole: async () => (await import('./models/world/ashfields.ts')).clothPole(),
  ashStrip: async () => (await import('./models/world/ashfields.ts')).clothStrip(),
  ashShrine: async () => (await import('./models/world/ashfields.ts')).ashShrine(),
  ashGateClosed: async () => (await import('./models/world/ashfields.ts')).rootGateClosed(),
  ashGateOpen: async () => (await import('./models/world/ashfields.ts')).rootGateOpen(),
  // the edge of the Ashfields (module F art pass): ghats, rubble, dead trees, far shrines, bones
  ashGhat0: async () => (await import('./models/world/rim.ts')).ghat(0),
  ashGhat1: async () => (await import('./models/world/rim.ts')).ghat(1),
  ashGhat2: async () => (await import('./models/world/rim.ts')).ghat(2),
  ashRubble: async () => (await import('./models/world/rim.ts')).rubble(),
  ashTree0: async () => (await import('./models/world/rim.ts')).deadTree(0),
  ashTree1: async () => (await import('./models/world/rim.ts')).deadTree(1),
  ashFarShrine: async () => (await import('./models/world/rim.ts')).farShrine(),
  ashBones: async () => (await import('./models/world/rim.ts')).boneScatter(),
  // the things to take (module F art pass)
  ashKauri: async () => (await import('./models/world/pickups.ts')).kauri(),
  ashIron: async () => (await import('./models/world/pickups.ts')).pyreIron(),
  ashBead: async () => (await import('./models/world/pickups.ts')).nameBead(),
  // the people (module F art pass): skinned on src/anim/peopleFrames.ts, [full, lo, xs]
  ammaji: async () => (await import('./models/world/people.ts')).ammaji(),
  lohar: async () => (await import('./models/world/people.ts')).lohar(),
  // the Gravedigger (region-1 elite): his body bakes [full, lo (about 8k), xs], like the other region-1 foes; the spade and the lantern are separate meshes
  gravedigger: async () => (await import('./models/foes/gravedigger.ts')).gravedigger(),
  gdSpade: async () => (await import('./models/foes/gravedigger.ts')).spade(),
  gdLantern: async () => (await import('./models/foes/gravedigger.ts')).lantern(),
  mourner: async () => (await import('./models/foes/mourner.ts')).mourner(),
  hound: async () => (await import('./models/foes/hound.ts')).hound(),
  hanging: async () => (await import('./models/foes/hanging.ts')).hanging(),
};
const CHAR = ['player', 'king', 'beneath', 'ferryman', 'ferryman2', 'sister', 'pall'];
// region-1 foes bake their own LODs part by part ([full, lo, xs]: lo is the phone's drawn body, about 6k triangles; xs the shadow stand-in), so fingers, teeth and rope are not eaten by the body's decimation

const OUT = 'public/baked';
fs.mkdirSync(OUT, { recursive: true });
if (process.argv[2] === '--one') {
  const n = process.argv[3], t = Date.now(), r = await JOBS[n](), m = Array.isArray(r) ? r[0] : r, s = packMesh(m, `${OUT}/${n}.bin`);
  if (Array.isArray(r)) {
    const lo = packMesh(r[1], `${OUT}/${n}.lo.bin`), xs = packMesh(r[2], `${OUT}/${n}.xs.bin`);
    console.log(`${n.padEnd(9)} ${String(s.tris).padStart(6)} tris (lo ${lo.tris}, xs ${xs.tris})  ${((Date.now() - t) / 1000).toFixed(1)}s`);
    process.exit(0);
  }
  // a model may build its own distance LOD (`lo`): leaf tufts and thin roots do not survive the decimator
  const own = (m as Mesh & { lo?: Mesh }).lo;
  packMesh(own ?? await decimate(m, Math.round(m.idx.length / 3 * (CHAR.includes(n) ? 0.29 : n.startsWith('block') ? 0.36 : 0.45))), `${OUT}/${n}.lo.bin`);
  // afterimages and shadow stand-ins
  const xs = CHAR.includes(n) ? 4500 : (n.startsWith('pillar') || n.startsWith('hcol')) && !n.endsWith('Bits') ? 260 : n === 'stele' ? 160 : n === 'boat' ? 300 : n === 'cot' ? 200 : n === 'arcade' ? 1100 : n === 'dial' ? 1500 : 0; if (xs) packMesh(await decimate(m, xs), `${OUT}/${n}.xs.bin`);
  console.log(`${n.padEnd(9)} ${String(s.tris).padStart(6)} tris  ${String(s.kb).padStart(5)} KB  ${((Date.now() - t) / 1000).toFixed(1)}s`);
} else if (process.argv[2] === 'textures') {
  await (await import('./textures.ts')).bakeTextures('assets_src', OUT + '/tex');
} else {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(JOBS), q = [...names];
  const run = (n: string) => new Promise<void>((res, rej) => spawn(process.execPath, ['--max-old-space-size=6000', fileURLToPath(import.meta.url), '--one', n], { stdio: 'inherit' }).on('exit', c => c ? rej(new Error(n + ' failed')) : res()));
  await Promise.all(Array.from({ length: 8 }, async () => { while (q.length) await run(q.shift()!); }));
}
