// A reach is one place you walk through: plain data, no rendering. A region is a set of reaches joined by exits.
// Coordinates are metres on the floor (x, z); the ground is a list of slabs (boxes, ramps, and voids that are holes).

/** A piece of ground. Overlapping boxes and ramps: the highest one under the feet counts. A void is a hole: a fall. */
export type Slab =
  | { kind: 'box'; x0: number; x1: number; z0: number; z1: number; top: number }
  | { kind: 'ramp'; x0: number; x1: number; z0: number; z1: number; axis: 'x' | 'z'; /** Height at x0 (axis x) or z0 (axis z). */ from: number; /** Height at x1 or z1. */ to: number }
  | { kind: 'void'; x0: number; x1: number; z0: number; z1: number };

/** Something the hero cannot walk through. `h` is the visual height, for the view only. */
export type Blocker =
  | { kind: 'circle'; x: number; z: number; r: number; h?: number }
  | { kind: 'box'; x0: number; x1: number; z0: number; z1: number; h?: number };

/** What stands in a reach. Shrines rest you; doors open (a flag in progress); speakers talk; foe markers say where a kind starts (module D spawns them). */
export type Entity =
  | { kind: 'shrine'; id: string; x: number; z: number; name: string }
  | { kind: 'door'; id: string; x0: number; x1: number; z0: number; z1: number; name: string }
  | { kind: 'speak'; id: string; x: number; z: number; name: string }
  | { kind: 'foe'; id: string; x: number; z: number; foe: string };

/** Walking into the box takes you to another reach (or, later, a boss gate). `needs` is a door id that must be open. */
export interface Exit {
  id: string;
  x0: number; x1: number; z0: number; z1: number;
  needs?: string;
  to: { reach: string; x: number; z: number; yaw: number };
}

export interface Reach {
  id: string;
  name: string;
  ground: Slab[];
  blockers: Blocker[];
  entities: Entity[];
  exits: Exit[];
}

/** A region: its reaches by id, and where a new hero starts. */
export interface Region {
  id: string;
  name: string;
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
