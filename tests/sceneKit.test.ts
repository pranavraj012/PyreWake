import { expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { settings } from '../src/core/settings.ts';
import { Lens } from '../src/game/sceneKit.ts';

it('honors the camera shake setting during a cinematic impact', () => {
  const shake = settings.shake;
  const cam = new PerspectiveCamera();
  const lens = new Lens();
  const frame = () => {
    lens.aim(cam, 1, new Vector3(0, 2, 4), new Vector3(0, 1, 0), 45, .41);
    return cam.quaternion.clone();
  };
  try {
    settings.shake = 0;
    const steady = frame();
    lens.trauma = 1;
    expect(frame().toArray()).toEqual(steady.toArray());
    settings.shake = 1;
    expect(frame().angleTo(steady)).toBeGreaterThan(.005);
  } finally {
    settings.shake = shake;
  }
});
