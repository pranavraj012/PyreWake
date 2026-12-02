// A reach is one place you walk through: plain data, no rendering. A region is a set of reaches joined by exits.
// Coordinates are metres on the floor (x, z); the ground is a list of slabs (boxes, ramps, and voids that are holes).

/** A piece of ground. Overlapping boxes and ramps: the highest one under the feet counts. A void is a hole: a fall. */
export type Slab =
  | { kind: 'box'; x0: number; x1: number; z0: number; z1: number; top: number; /** Walkable but not drawn (a prop stands there). */ unseen?: boolean }
  | { kind: 'ramp'; x0: number; x1: number; z0: number; z1: number; axis: 'x' | 'z'; /** Height at x0 (axis x) or z0 (axis z). */ from: number; /** Height at x1 or z1. */ to: number }
  | { kind: 'void'; x0: number; x1: number; z0: number; z1: number };

/** Something the hero cannot walk through. `h` is the visual height, for the view only. */
export type Blocker =
  | { kind: 'circle'; x: number; z: number; r: number; h?: number }
  | { kind: 'box'; x0: number; x1: number; z0: number; z1: number; h?: number };

/** What stands in a reach. Shrines rest you; doors open (a flag in progress); speakers talk; foe markers say where a kind starts (module D spawns them). */
export type Entity =
  | { kind: 'shrine'; id: string; x: number; z: number; name: string }
  /** `openFrom`: the door opens only from that side (x- is the low-x side, z+ the high-z side); from the other side it stays shut and silent.
   *  `model`: the baked pieces drawn for it (shut, open) instead of a plain leaf. */
  | { kind: 'door'; id: string; x0: number; x1: number; z0: number; z1: number; name: string; openFrom?: 'x-' | 'x+' | 'z-' | 'z+'; model?: [string, string] }
  /** A person or an inscription: `id` names the person (src/story/people) or, starting `ins:`, a line in the region's script. */
  | { kind: 'speak'; id: string; x: number; z: number; name: string; /** A progress flag that must be set (or, with a leading !, clear) for this person to be here. */ when?: string }
  /** A thing to take: a flag in progress says it is taken (and keeps it gone); `give` says what it is. */
  | { kind: 'pickup'; id: string; x: number; z: number; name: string; give: { kauri?: number; iron?: number; beads?: number }; /** The hero's feet must be at least this high (a ledge, a roof: reached by a jump). */ minH?: number }
  /** Where a lesser foe starts. `pack` names a hound pack (members of one pack share a ring); a hanging one's x, z is its anchor. `elite` marks the reach's elite ground. */
  | { kind: 'foe'; id: string; x: number; z: number; foe: string; pack?: string };

/** Walking into the box takes you to another reach, another region, or a boss gate. `needs` is a door id that must be open.
 *  `boss` hands over to that boss's fight page (it comes back to `to` afterwards). */
export interface Exit {
  id: string;
  x0: number; x1: number; z0: number; z1: number;
  needs?: string;
  to: { region?: string; reach: string; x: number; z: number; yaw: number };
  boss?: string;
}

/** A model standing in a reach (set dressing, no collision: blockers say what is solid). `model` is a baked piece's name. */
export interface Prop { model: string; x: number; z: number; y?: number; yaw?: number; s?: number; /** A great pyre that burns once this boss (an id in progress.burned) is burned. */ lit?: string }

export interface Reach {
  id: string;
  name: string;
  ground: Slab[];
  blockers: Blocker[];
  entities: Entity[];
  exits: Exit[];
  props?: Prop[];
}

/** A region: its reaches by id, and where a new hero starts. */
export interface Region {
  id: string;
  name: string;
  /** The light and fog the page sets for it (explore.ts MOODS). */
  mood?: string;
  start: { reach: string; x: number; z: number; yaw: number };
  reaches: Record<string, Reach>;
}

/** Where a shrine stands, by its id, across the region's reaches. */
export function findShrine(region: Region, id: string): { reach: string; x: number; z: number } | null {
  for (const [rid, r] of Object.entries(region.reaches)) {
    for (const e of r.entities) if (e.kind === 'shrine' && e.id === id) return { reach: rid, x: e.x, z: e.z };
  }
  return null;
}
