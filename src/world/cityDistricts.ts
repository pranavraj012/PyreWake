import { arcade, hangingLine, houseFront, pavilion, watchTower } from './cityArchitecture.ts';
import { ashfieldWorkGround, ashfieldWorksites } from './ashfieldWorksites.ts';
import { burningHabitation, streetApron } from './burningStreetHabitation.ts';
import { pilgrimRoad, reeds, ridge, ringCourse, roadPaving } from './cityGround.ts';
import { chainWinch, cinderBarbican, ferrySluice, graveCourt, marketLoggia, processionSanctuary, wardCanopy } from './cityLandmarks.ts';
import { ghatWorksites } from './ghatWorksites.ts';
import { lastPyreHabitation } from './lastPyreHabitation.ts';
import { BASALT, CHAR, LIME, LINEN, PAVER, SANDSTONE, SLATE, Masonry } from './masonry.ts';
import type { Reach } from './reach.ts';

type Section = (name: string, shadow: boolean, draw: (b: Masonry) => void) => void;
const quarterTurn = Math.PI / 2;

export function burningDistrict(reach: Reach, section: Section) {
  const market = reach.id === 'cloth-market', rise = reach.id === 'procession-rise';
  const widths = market ? [12, 17] : rise ? [13, 13] : [8, 8], end = rise ? -58 : market ? -57 : -54;
  section('broken procession paving', false, b => roadPaving(b, reach));
  for (const side of [-1, 1]) section(side < 0 ? 'west street frontage' : 'east street frontage', true, b => {
    const faceX = side * (widths[side < 0 ? 0 : 1] + 1.65);
    let cursor = 13.2;
    for (let row = 0; row < 8; row++) {
      const w = 7.2 + b.random() * 2.85, z = cursor - w / 2;
      const crossesAlley = side < 0 && ((!market && !rise && cursor > 0 && cursor - w < 8) || (rise && cursor > -17 && cursor - w < -7));
      const setback = crossesAlley ? (rise ? 10.5 : 14.0) : b.random() * .84 + (rise && row % 3 === 2 ? 2 : 0);
      const x = faceX + side * setback, variant = row + (side < 0 ? 2 : 5) + (market ? 2 : rise ? 1 : 0);
      const lowRoof = market ? side > 0 && row % 3 !== 0 : rise ? row % 3 === 1 || row > 4 : side < 0 && row % 3 === 2;
      const streetLevel = market && side > 0 && z > -34 && z < -18 ? 1.2 : 0;
      b.at(x, streetLevel, z, -side * quarterTurn, 1, () => {
        houseFront(b, w - .33, 4.1 + b.random() * 1.7, variant, 'market', lowRoof);
        if (!crossesAlley) streetApron(b, w - .18, 1.65 + setback);
      });
      if (!b.simple && row === (side > 0 ? 3 : 5)) b.at(x + side * 7.5, .1, z - 1.3, -side * quarterTurn, 1, () => watchTower(b, 10 + row * .63, 2.0, 'spire'));
      cursor -= w;
    }
  });
  section('burning street work and household objects', true, b => burningHabitation(b, reach));
  section('processional gate and skyline', true, b => {
    b.at(0, 0, end, 0, 1, () => {
      if (market) marketLoggia(b);
      else if (rise) processionSanctuary(b);
      else cinderBarbican(b);
    });
    if (market) {
      b.at(-22.4, .12, end - 13.2, .1, 1, () => marketLoggia(b));
      b.at(21.6, 0, end - 8.3, -.12, 1, () => arcade(b, 3, 5.46, 3.7, 3.2, LIME));
    } else {
      b.at(rise ? 22.4 : -24.1, -.2, end - 19.5, .15, 1, () => watchTower(b, 14.7, 2.82, 'spire'));
      b.at(rise ? -20 : 24.5, -.3, end - 8.6, -.21, 1, () => arcade(b, 3, 7.4, 4.6, 3.9));
    }
    b.at(2.6, .12, end - 27.9, 0.13, 1, () => { b.block(0, -1, 0, 14, 3.2, 8, BASALT); b.at(0, 2.2, 0, 0, 1, () => pavilion(b, 2.45)); });
  });
  section('suspended funeral linens', false, b => {
    const lines = market ? [1.2, -8.6, -18.9, -32.4] : rise ? [-29.4, -43.2] : [-7.4, -25.8];
    for (const [i, z] of lines.entries()) {
      hangingLine(b, [-widths[0] - 1.6, 8.6 + i * .14, z], [widths[1] + 1.61, 7.82, z - 4 - i], .84 + i * .14, true);
    }
    if (market) for (const [x, z, w, drop] of [[-8.3, -4.5, 4.5, 1.32], [-5.8, -14.1, 3.7, 1.58], [9.3, -19.6, 3.71, 1.4]]) {
      b.at(x, 6.22, z, .37, 1, () => {
        b.beam([-w * .52, 0, 0], [w * .52, 0, 0], .046, CHAR, 4);
        b.cloth(0, 0, 0, w, drop, .8, LINEN);
      });
      const facade = x < 0 ? -13.42 : 18.61;
      for (const end of [-1, 1]) {
        const offset = end * w * .52;
        b.beam([x + offset * Math.cos(.37), 6.22, z - offset * Math.sin(.37)], [facade, 7.9, z + end * 1.58], .03, CHAR, 4);
      }
    }
  });
}

function memorialHall(b: Masonry, w: number, h: number) {
  b.block(0, -5.8, -1.5, w + 2.3, 6.8, 9, BASALT);
  b.at(0, 1, 2.7, 0, 1, () => arcade(b, 3, w / 3, h, 2.08));
  for (const side of [-1, 1]) b.block(side * w * .49, 1, -1, w * .1, h + 2.4, 7, SANDSTONE);
  b.at(-w * .18, h + 3.35, -1.6, 0, 1, () => pavilion(b, 1.92));
}

export function lastPyreDistrict(reach: Reach, section: Section) {
  section('Last Pyre work and rest places', true, lastPyreHabitation);
  section('circular memorial floor', false, b => {
    pilgrimRoad(b, -23.6, -8, () => 0, 3.35);
    pilgrimRoad(b, 4.3, 22.6, z => Math.sin(z * .12) * .45, 4.23);
    b.at(0, 0, 0, -quarterTurn, 1, () => pilgrimRoad(b, 8.3, 23.8, () => 0, 2.91));
    for (const radius of [4.6, 5.41, 7.2]) ringCourse(b, 0, -.85, radius, radius + .61, Math.ceil(radius * 3.6), radius > 7);
    for (const p of reach.props ?? []) if (p.lit) { ringCourse(b, p.x, p.z, 3.33, 3.89, 20); ringCourse(b, p.x, p.z, 3.97, 4.25, 24, true); }
  });
  section('vaulted cremation court', true, b => {
    // Offset pavilions and broken cloisters leave the north, east and southern passages clear.
    b.at(-17, 1.87, -27.3, 0.06, 1, () => memorialHall(b, 17.8, 5.4));
    b.at(13.4, 1.95, -26.7, -.1, 1, () => {
      arcade(b, 2, 6.61, 4.55, 3.35, SLATE);
      b.at(5.9, 5.85, -.13, 0, 1, () => pavilion(b, 2.03, SANDSTONE));
    });
    b.at(24.7, 0, -18, -.15, 1, () => watchTower(b, 8.9, 2.85));
    b.at(-26, 0, 5, quarterTurn, 1, () => arcade(b, 4, 5.8, 4.25, 2.9));
    b.at(-23.3, .35, 22.9, .13, 1, () => pavilion(b, 2.43));
    b.at(26, 0, 16.1, -quarterTurn, 1, () => arcade(b, 2, 5.5, 3.8, 3));
  });
  section('distant funerary towers', false, b => {
    b.at(-31.4, 1.6, -43.4, .2, 1, () => kiln(b, 3.16, 12.2));
    b.at(-23.6, 1.9, -49.4, -.16, 1, () => kiln(b, 3.4, 16.3));
    b.at(20.2, 4.18, -54.9, .23, 1, () => pavilion(b, 4.18, SANDSTONE));
    b.at(-13.5, 1.74, -42.6, -.24, 1, () => arcade(b, 2, 6.8, 5.4, 3.4));
  });
}

function kiln(b: Masonry, r: number, height: number) {
  // The funnel narrows above a squat fire chamber; soot marks the iron hoops and open mouth.
  b.turned(0, -.65, 0, [[r * 1.3, 0], [r * 1.3, 1], [r * 1.16, 1.35], [r * 1.06, 2.05], [r * .64, 3.34], [r * .46, 3.67],
  [r * .43, height * .58], [r * .31, height - .46], [r * .42, height - .31], [r * .42, height]], b.simple ? 10 : 16, BASALT);
  for (const [f, rad] of [[.56, .46], [.81, .39], [.98, .42]]) b.turned(0, height * f - .65, 0, [[r * rad, 0], [r * rad, .16]], 12, CHAR);
  b.arch(0, .37, r * 1.12, r * .52, .94, 0.47, SANDSTONE, false);
  b.block(0, .04, r * 1.13, r * .92, .74, .18, CHAR);
}

export function ashDistrict(reach: Reach, section: Section) {
  const pyres = reach.id === 'pyres', road = reach.id === 'road';
  if (!road) {
    section('worn worksite treads', false, b => ashfieldWorkGround(b, reach.id));
    section('ashfield workstations and tools', true, b => ashfieldWorksites(b, reach.id));
  }
  section('worn funerary paths', false, b => {
    if (pyres) {
      pilgrimRoad(b, -58, 20, z => z < 0 ? Math.min(24, Math.max(0, -z - 7) * .5) + Math.sin(z * .15) * 1.05 : Math.sin(z * .17), 3.35);
      for (const p of reach.props ?? []) if (p.model.startsWith('ashPyre')) ringCourse(b, p.x, p.z, 2.3 * (p.s ?? 1), 2.71 * (p.s ?? 1), 19, true);
    } else if (road) {
      pilgrimRoad(b, -145, -64, z => 24 + Math.sin(z * .11) * .79, 3.8);
      ashfieldWorkGround(b, reach.id);
    }
    else {
      pilgrimRoad(b, -219, -152, z => 24 + Math.sin(z * .1) * 1.01, 2.75);
      ringCourse(b, 24, -186, 10.32, 10.74, 46, true);
    }
  });
  section('crematory ruins', true, b => {
    if (pyres) {
      b.at(-37.5, 1.7, -13.2, quarterTurn, 1, () => memorialHall(b, 16.4, 3.91));
      b.at(-17.4, 2.11, -64.9, .08, 1, () => arcade(b, 3, 5.4, 4.8, 3.4));
      b.at(10.7, 1.3, -65.9, -.17, 1, () => kiln(b, 3.12, 14.9));
      b.at(35.4, 1.4, -54.7, -.2, 1, () => kiln(b, 2.87, 10.2));
      b.at(40.3, 1, -17.5, -quarterTurn, 1, () => arcade(b, 3, 6.3, 3.7, 2.6));
      b.at(31.6, .47, -66.9, -.09, 1, () => graveCourt(b));
    } else if (road) {
      b.at(11.2, 1.3, -79.6, quarterTurn, 1, () => arcade(b, 2, 5.6, 4.4, 2.5));
      b.at(39.4, .3, -143.2, -.17, 1, () => kiln(b, 3.52, 12.9));
      b.at(8, .3, -151.2, .09, 1, () => memorialHall(b, 17.0, 4.3));
      ashfieldWorksites(b, reach.id);
    } else {
      b.at(24, 0, -221.1, 0, 1, () => graveCourt(b));
      b.at(42.2, .4, -221.8, -.1, 1, () => memorialHall(b, 18.4, 4.1));
      b.at(2.3, 1.1, -225.7, .2, 1, () => kiln(b, 3.6, 15.8));
      b.at(-10.2, 1.55, -176.1, quarterTurn, 1, () => arcade(b, 3, 5.5, 4.1, 2.75));
      b.at(63, .1, -178, -.04, 1, () => kiln(b, 3.2, 11.7));
    }
  });
}

export function hillDistrict(reach: Reach, section: Section) {
  const shore = reach.id === 'shore-steps';
  section('stratified gorge', false, b => {
    for (const slab of reach.ground) if (slab.kind === 'box') {
      b.block((slab.x0 + slab.x1) / 2, -4.7, (slab.z0 + slab.z1) / 2, slab.x1 - slab.x0, slab.top + 4.52, slab.z1 - slab.z0, SLATE);
    }
    for (const side of [-1, 1]) ridge(b, side, shore ? 15.8 : 15.2, -63, 14, shore ? 13.6 : 16.8, -.9);
    // The exposed rock below the skyline reaches behind the gate, enclosing the saddle at its head.
    b.at(0, -1.0, -48, quarterTurn, 1, () => ridge(b, 1, 0, -44, 44, 13.8));
    for (const [x, z, r, h] of [[-15, -54, 8.1, 7.4], [13.3, -61, 13.4, 7.2], [-1, -66, 8.2, 6.8]]) {
      b.turned(x, -2, z, [[r * 1.36, 0], [r * 1.24, h * 0.41], [r * 1.25, h * 0.47], [r * 0.98, h * .86], [r * 0.89, h + 2.03]], 9, BASALT);
    }
  });
  section('hillside hospices', true, b => {
    if (shore) {
      b.at(-10.8, 1.1, -5.3, quarterTurn, 1, () => {
        b.block(0, -3.2, -2.6, 9.24, 3.15, 6.5, SLATE);
        houseFront(b, 8.72, 5.8, 3, 'ward');
      });
      b.at(13.0, 2.31, -8.1, -quarterTurn, 1, () => {
        b.block(0, -4.2, 0, 17.96, 4.13, 3.18, SLATE);
        arcade(b, 3, 5.6, 2.71, 2.6);
      });
      b.at(-11.6, 2.5, -24.0, .13, 1, () => memorialHall(b, 10.85, 3.16));
      b.at(11.6, 3.8, -37.0, -.09, 1, () => watchTower(b, 10.7, 2.35));
    } else {
      b.at(-12.42, .05, -1.3, quarterTurn, 1, () => houseFront(b, 8.3, 5, 4, 'ward'));
      b.at(-12.7, .05, -9.7, quarterTurn, 1, () => houseFront(b, 8.3, 5, 5, 'ward', true));
      b.at(12.9, .05, -8, -quarterTurn, 1, () => arcade(b, 3, 5.6, 3.6, 3.6, LIME));
      wardCanopy(b, 12.5, .1, -5.9, -quarterTurn);
      b.at(-11.8, 2.18, -43.6, .17, 1, () => memorialHall(b, 10.8, 4.8));
      b.at(12.8, 3.1, -43.2, -.08, 1, () => pavilion(b, 2.55, LIME));
      b.at(.06, 9.6, -47.41, -.04, 1, () => {
        for (const x of [-5.2, 5.2]) b.block(x, -8.4, -.66, 3.7, 7.77, 3.46, BASALT);
        b.block(0, -.64, -.66, 13.82, .81, 3.55, BASALT);
        b.at(0, .17, -.66, 0, 1, () => arcade(b, 3, 4.5, 2.8, 2.8, LIME));
        b.cloth(-.12, 4.06, 1.09, 7.75, 3.13, .7, LINEN);
      });
    }
  });
  section('high ridge sanctuary', false, b => {
    b.at(-15, 7.1, -54, 0.17, 1, () => watchTower(b, 11.8, 3.1, 'spire'));
    b.at(13.3, 6.8, -61, -.14, 1, () => memorialHall(b, 20, 4.2));
    b.at(-1, 6.4, -66, 0.04, 1, () => watchTower(b, 14.6, 3.8));
  });
}

export function ghatDistrict(reach: Reach, section: Section) {
  const steps = reach.id === 'ferry-steps', toll = reach.id === 'toll-quay', z = steps ? -38 : toll ? -53 : -51;
  section('mooring lines and river work', true, b => ghatWorksites(b, reach));
  section('flooded waterworks', true, b => {
    if (steps) {
      b.at(-16.6, -1.4, z + .6, -.2, 1, () => ferrySluice(b));
      b.at(-36.1, -1.8, z - 6.3, -.23, 1, () => arcade(b, 3, 7.45, 4.52, 3.1, SLATE));
      b.at(22.4, -.95, z - 12.3, -.2, 1, () => watchTower(b, 12.2, 2.5, 'spire'));
      b.at(14.7, 2.2, 20.1, -quarterTurn, 1, () => houseFront(b, 10.8, 6.4, 3, 'river'));
      b.at(-19.1, 2.1, 18.5, quarterTurn, 1, () => arcade(b, 3, 6.7, 4.05, 3.11, SLATE));
    } else {
      if (toll) {
        b.at(-14.4, -.67, z + 3.56, .21, 1, () => arcade(b, 3, 6.1, 4.3, 3.25, SLATE));
        b.at(22.35, -.1, z + 6.95, -.15, 1, () => chainWinch(b));
      } else {
        b.at(4, -.12, z + 2.47, .02, 1, () => chainWinch(b));
        b.at(-15.4, -1.48, z + 3.68, -.21, 1, () => arcade(b, 3, 7.3, 4.02, 3.12, SLATE));
      }
      b.at(-15.9, -.06, -6.9, quarterTurn, 1, () => houseFront(b, 8.65, 5.03, toll ? 2 : 5, 'river'));
      b.at(16.2, -.21, -13.5, -quarterTurn, 1, () => memorialHall(b, 12.75, 3.8));
    }
  });
  section('eroded river terraces', false, b => {
    const shoreX = steps ? -28.7 : -21.3;
    for (let i = 0; i < 7; i++) {
      const x = shoreX - i * .93, y = -1.23 + i * .29;
      for (let j = 0; j < 6; j++)b.block(x, y, -14 - j * 2.8 + (i % 2) * .24, 1.6, 0.49, 2.72 + b.random() * .22, b.random() < .35 ? BASALT : SLATE);
    }
    for (let i = 0; i < (b.simple ? 6 : 14); i++) reeds(b, shoreX - b.random() * 5.4, 0.16, -8.5 - b.random() * 23.4, b.simple ? 9 : 18);
    b.at(-48, -.6, z - 22, 0.1, 1, () => memorialHall(b, 24.1, 4.8));
    b.at(33, -1, z - 29, -.11, 1, () => watchTower(b, 14.3, 3.14));
  });
}
