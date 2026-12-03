// The hero for the world: the same skin, sword, effects and view a fight uses, without a referee. Mirrors the hero part of
// src/game/fightPage.ts. Saved blade upgrades and fire arts update as the inventory changes.
import * as THREE from 'three';
import type { Tier } from '../core/quality.ts';
import type { TexSet } from '../render/assets.ts';
import { loadGeo } from '../render/assets.ts';
import { DEPTH, surface } from '../render/surface.ts';
import { Dust, Puffs, Sparks } from '../render/fx.ts';
import { Bursts, type Fx } from '../render/impact.ts';
import { skinnedShadow } from '../render/shadowProxy.ts';
import { Motor } from '../player/motor.ts';
import { PlayerView } from '../player/view.ts';
import { KHANDA } from '../weapons/khanda.ts';
import { watchCampaignMotor } from '../game/campaignLoadout.ts';
import { SPELLS } from '../combat/spells.ts';
import { spellButtons } from '../input/touch.ts';

export interface Hero {
  m: Motor;
  pv: PlayerView;
  fx: Fx;
  dust: Dust;
}

/** The hero's ash (the fight pages' heroAsh). */
const ASH = 0.12;

/** Builds the hero into `scene`. `lod` is the texture level the skin's shadow uses (as the fight page picks it). */
export async function makeHero(scene: THREE.Scene, tex: TexSet, tier: Tier, lod: string): Promise<Hero> {
  const [gPlayer, gPlayerLo, gKhanda, sPlayer] = await Promise.all([loadGeo('player'), loadGeo('player', '.xs'), loadGeo(KHANDA.geo), loadGeo('player', lod)]);
  const dis = { value: 0 };
  const pFlash = { value: new THREE.Vector4(1, 0.3, 0.1, 0) };
  const pAt = { value: new THREE.Vector4(0, 0, 0, 1) };
  const aura = { value: 0 };
  const skin = () => surface(tex, tier, { ash: ASH, fx: { dis, flash: pFlash, at: pAt, aura } });
  const pMat = skin(), pHeld = skin();
  const fx: Fx = {
    sparks: new Sparks(Math.round(900 * tier.particles), tier.particles),
    gore: new Sparks(Math.round(260 * tier.particles), tier.particles, true),
    puffs: new Puffs(),
    bursts: new Bursts(),
  };
  const dust = new Dust(tier.name === 'phone' ? 40 : 110);
  scene.add(fx.sparks.mesh, fx.puffs.mesh, fx.gore.mesh, fx.bursts.mesh, dust.mesh);
  const pv = new PlayerView(scene, gPlayer, gPlayerLo, gKhanda, pMat, pHeld, DEPTH, fx, tier.name === 'phone' ? 2 : 4, KHANDA);
  pv.dis = dis;
  pv.flash = pFlash;
  pv.flashAt = pAt;
  pv.aura = aura;
  if (tier.name !== 'phone') {
    pv.glow = new THREE.PointLight(0xff9450, 1, 6, 1.6);
    scene.add(pv.glow);
  }
  pv.shadow = skinnedShadow(pv.mesh, sPlayer, DEPTH.skin);
  if (tier.name === 'phone') {
    pv.weapon.castShadow = false;
  }
  const m = new Motor(KHANDA);
  const stop = watchCampaignMotor(m, () => spellButtons(SPELLS[m.spells[0]], SPELLS[m.spells[1]]));
  addEventListener('pagehide', event => { if (!event.persisted) stop(); });
  return { m, pv, fx, dust };
}
