import { arcade, hangingLine, pavilion } from './cityArchitecture.ts';
import { BASALT, BRASS, CHAR, IRON, LIME, LINEN, MADDER, Masonry, PAVER, SANDSTONE, SLATE, type Point } from './masonry.ts';

function portal(b: Masonry, half: number, spring: number, rise: number, depth: number, stone: number) {
  for (const side of [-1, 1]) {
    const x = side * (half + .72);
    b.block(x, -.7, 0, 1.57, spring + .72, depth, BASALT);
    b.block(x, 0, .12, 1.86, .46, depth + .42, stone);
    b.block(x, spring - .38, .12, 1.9, .29, depth + .51, PAVER);
  }
  b.arch(0, spring, 0, half, rise, depth, stone);
}

export function cinderBarbican(b: Masonry) {
  portal(b, 4.25, 4.3, 3.42, 3, SANDSTONE);
  b.block(0, 8.5, 0, 11.85, .35, 3.4, PAVER);
  b.block(0, 8.85, 0, 11.36, .74, 3.05, BASALT);
  for (const [side, height] of [[-1, 13.4], [1, 10.6]]) b.at(side * 7.82, 0, -.65, 0, 1, () => {
    for (const [base, span, size] of [[-.4, 1.12, 5.85], [.72, height - 3.85, 5.29], [height - 3.13, .51, 5.53], [height - 2.62, 1.82, 4.66]]) {
      b.block(0, base, 0, size, span, 5.4, BASALT);
    }
    b.block(0, height - .8, 0, 5.27, .36, 5.78, PAVER);
    for (const x of [-1.76, 0, 1.76]) b.block(x, height - .46, 2.29, .88, .92, .78, SANDSTONE);
    for (const x of [-.84, .84]) {
      b.block(x, height - 5.2, 2.72, .36, 1.78, .11, CHAR);
      b.arch(x, height - 3.6, 2.77, .24, .46, .21, PAVER, false);
    }
    b.block(side * 1.69, 1.35, 2.95, .58, height - 5.54, .72, SANDSTONE);
  });
  b.at(-15.8, .2, -6.6, .14, 1, () => arcade(b, 2, 6.4, 3.8, 2.8));
  b.at(14.4, -.2, -4.8, -.15, 1, () => arcade(b, 2, 5.3, 3.1, 2.9));
}

export function marketLoggia(b: Masonry) {
  // Cloth was sold in the open lower hall. The upper gallery shaded both decks.
  portal(b, 5.15, 3.7, 2.54, 2.75, LIME);
  b.block(0, 7.2, -.22, 19.46, .38, 3.95, SANDSTONE);
  b.at(0, 7.55, -.32, 0, 1, () => arcade(b, 5, 3.72, 1.74, 1.34, LIME));
  for (const side of [-1, 1]) {
    b.at(side * 8.46, .2, -.4, 0, 1, () => arcade(b, 1, 5.4, 4.44, 2.23, SANDSTONE));
    b.at(side * 8.48, 11.5, -1.5, 0, 1, () => pavilion(b, 1.8, SANDSTONE));
  }
  for (const [x, w, z, color] of [[-5.8, 4.8, 1.6, LINEN], [0, 5.8, 1.74, LINEN], [6.05, 4.8, 1.67, MADDER]]) {
    b.beam([x - w / 2, 10.85, z], [x + w / 2, 10.85, z], .075, CHAR);
    b.cloth(x, 10.79, z, w - .15, 2.15, .45, color);
  }
}

export function processionSanctuary(b: Masonry) {
  portal(b, 4.58, 4.55, 4.12, 3.25, SANDSTONE);
  b.block(0, 9.5, -.5, 14.4, .47, 4.7, BASALT);
  // The pall hangs under a terraced crown. The open passage stays visible beneath it.
  for (const side of [-1, 1]) {
    const x = side * 7.45;
    b.turned(x, -.65, -.75, [[3.25, 0], [3.25, .8], [2.65, 1.04], [2.31, 6.9], [2.56, 7.06], [2.23, 7.44], [1.65, 9.1], [1.48, 10.09]], 8, BASALT);
    b.at(x, 9.32, -.7, 0, 1, () => pavilion(b, 1.34, SANDSTONE));
    b.beam([side * 4.1, 13.5, 2.25], [side * 7.9, 12.4, 2.18], .068, IRON, 5);
    b.cloth(side * 5.81, 12.86, 2.29, 3.28, 3.84, .79, LINEN);
  }
  const top: [number, number][] = [[4.5, 0], [4.37, .47], [3.7, .63], [3.57, 2.21], [3.81, 2.31], [3.17, 3.0], [2.8, 4.52], [2.99, 4.63], [2.05, 5.29], [1.59, 6.63], [1.18, 6.88], [.55, 7.23], [.46, 7.66], [.13, 8.2]];
  b.turned(0, 9.85, -1.52, top, b.simple ? 8 : 12, SANDSTONE, .15);
  b.beam([0, 17.68, -1.52], [0, 19.4, -1.52], .095, BRASS);
  b.block(0, 10.07, 2.11, 2.64, .82, .31, CHAR);
  for (let i = 0; i < 7; i++) b.block(-.97 + i * .32, 10.31, 2.29, .08, .29 - i % 3 * .035, .04, BRASS);
}

export function graveCourt(b: Masonry) {
  portal(b, 2.04, 5.0, 2.37, 2.65, SANDSTONE);
  b.block(0, 7.86, -.34, 8.05, .39, 3.53, PAVER);
  b.block(0, 8.24, -.42, 7.73, .58, 3.21, BASALT);
  for (const [x, radius, height] of [[-5.6, 2.46, 10.8], [5.8, 2.47, 9.1]]) {
    b.turned(x, -.16, -.82, [[radius * 1.17, 0], [radius * 1.17, .68], [radius, .91], [radius * .82, height - 1.34], [radius * 1.03, height - 1.14], [radius * .88, height - .7], [radius * .33, height]], 8, BASALT);
    b.at(x, 0, -.8, 0, 1, () => b.arch(0, height - 3.1, radius * .78, .44, .78, .49, SANDSTONE, false));
  }
  for (const [x, w, lean] of [[-1.16, 1.01, -.04], [1.27, 1.04, .03]]) {
    b.at(x, 7.55, 1.58, lean, 1, () => b.cloth(0, 0, 0, w, 2.56, .37, LINEN));
  }
}

export function wardCanopy(b: Masonry, x: number, y: number, z: number, yaw: number) {
  b.at(x, y, z, yaw, 1, () => {
    const posts: Point[] = [[-3.38, 0, 1.67], [3.38, 0, 1.67], [-3.38, 0, -1.67], [3.38, 0, -1.67]];
    for (const [x, , z] of posts) {
      b.block(x, 0, z, .55, .21, .55, SLATE);
      b.beam([x, .16, z], [x, 3.5, z], .12, CHAR, 4);
    }
    for (const side of [-1, 1]) {
      b.beam([-3.6, 3.48, side * 1.74], [3.6, 3.48, side * 1.74], .102, CHAR, 4);
      b.beam([side * 3.38, 3.48, -1.77], [side * 3.38, 3.48, 1.77], .102, CHAR, 4);
    }
    for (const [x, w, d] of [[-2.53, 1.43, 1.7], [-.74, 1.62, 2.4], [.98, 1.21, 1.53], [2.51, 1.37, 2.04]]) {
      b.cloth(x, 3.39, -.36, w, d, .16, LINEN);
    }
    hangingLine(b, [-3.34, 2.79, 1.43], [3.34, 3.1, 1.43], .39, false);
    for (const x of [-2.58, -.84, .64, 2.4]) {
      b.beam([x, 2.67, 1.42], [x + .08, 1.96, 1.43], .017, IRON, 4);
      b.turned(x + .08, 1.74, 1.43, [[.08, 0], [.135, .04], [.16, .16], [.12, .2]], 7, BRASS);
    }
  });
}

export function ferrySluice(b: Masonry) {
  const width = 5.5;
  b.at(-1, -.32, 0, 0, 1, () => portal(b, width, 4.91, 3.1, 3.83, SLATE));
  b.block(0, 8.44, -.24, 21.4, .4, 4.66, PAVER);
  b.block(0, 8.83, -.3, 21.07, .69, 4.2, BASALT);
  for (const [x, height] of [[-9.1, 12.3], [7.3, 10]]) {
    b.turned(x, -2, -.46, [[3.4, 0], [3.4, 1.45], [2.98, 1.72], [2.6, height], [2.94, height + .2], [2.96, height + .7], [2.58, height + .9], [2.58, height + 1.52]], 8, SLATE);
    for (let i = -1; i <= 1; i++) b.block(x + i * .7, height - 3.23, 2.07, .24, 1.42, .15, CHAR);
  }
  for (let i = 0; i < 11; i++) b.block(-10.1 + i * 2.01, 9.52, 1.63, 1.04, .62, .68, BASALT);
}

export function chainWinch(b: Masonry) {
  for (const side of [-1, 1]) {
    const x = side * 4.98;
    b.block(x, -.8, 0, 2.47, 1.13, 4.43, SLATE);
    b.block(x, .32, 0, 1.88, 6.47, 3.31, BASALT);
    b.block(x, 6.78, 0, 2.22, .39, 3.46, PAVER);
    b.block(x, 7.17, 0, 1.95, .89, 3.22, SLATE);
    b.beam([x, 1.15, 1.81], [x, 6.61, 1.81], .19, CHAR, 6);
  }
  b.beam([-4.92, 6.84, .12], [4.92, 6.84, .12], .24, IRON, 8);
  for (const x of [-3.45, 3.45]) {
    b.beam([x - .19, 6.84, .12], [x + .19, 6.84, .12], 1.32, CHAR, b.simple ? 10 : 16);
    b.beam([x - .28, 6.84, .12], [x + .28, 6.84, .12], .71, IRON, 10);
    for (let i = 0; i < 11; i++) {
      const y = 6.45 - i * .39, z = 1.3 + i * .16;
      b.beam([x - .07, y, z], [x + .06, y - .37, z + .18], i % 2 ? .051 : .086, IRON, 5);
    }
  }
  b.block(0, 7.91, -.55, 11.5, .16, .54, CHAR);
}
