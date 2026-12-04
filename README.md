<div align="center">

![Pyrewake](docs/media/hero.jpg)

# PYREWAKE

**A dark boss-fight action game that runs in the browser, on desktop and on phones.**
No game engine, no modelling tools, no motion capture. The bodies, the moves and the court are all code.

</div>

You are the Pyrekeeper, a human who tends the cremation fires and has died once beside them. Something that hangs in the old banyan has started wearing the dead.

The campaign runs from New Game through five bosses: the Ashfields and Hanged King, the Ghats and Ferryman, the Hill Road and Sister of Hours, the Burning Street and Unburned, then Into the Pyre and the First Ember. All four earlier releases open the south road from the Last Pyre. A final shrine, two-phase encounter, ending and credits lead back to an explorable dawn world. Shrines save progress; cleared routes stay open; Continue and boss replays remain available after completion.

This is a playable development build. The full campaign structure is implemented; pacing, difficulty, animation polish and performance still need sustained human and real-device playtesting.

Campaign upgrades affect Khanda damage, health and flask strength in combat. Flask capacity survives rest and reload. Open **Pause → Inventory** while exploring to equip two owned fire arts for boss fights. Practice and replays use their own baseline equipment. Unimplemented alternative weapons and charms are not sold.

The verification scope and remaining release work are recorded in [CAMPAIGN-VALIDATION.md](docs/CAMPAIGN-VALIDATION.md).

The visual direction is recorded in [ART-DIRECTION.md](docs/ART-DIRECTION.md): a burnt city waiting for its funeral, with clear objectives, readable danger, and fire connecting every chapter.

## The fight in four lines

1. Hit the boss and its health goes down. Your normal attack always works on it.
2. When it attacks, dodge or guard.
3. Landing hits fills your fire. Spend fire on skills.
4. When it falls, keep your sword up.

| | |
|---|---|
| ![Last Rites: the wait](docs/media/rites.jpg) | ![Last Rites: what follows](docs/media/rites2.jpg) |
| ![An aerial cut](docs/media/air.jpg) | ![The way out](docs/media/ending.jpg) |
| ![The hanging style](docs/media/cue.jpg) | ![Round 2](docs/media/round2.jpg) |
| ![Second Flame](docs/media/flame.jpg) | ![Phone](docs/media/phone.jpg) |

**Why you are here:** in this land the dead are burned before dark, or they do not stay dead. The King had himself hanged where no flame could reach him, and the night has not lifted since.

Choose **Training** at the title screen to practise movement, timing and fire arts. The campaign goes from a boss’s entrance straight into the fight. Prompts still identify immediate dangers and openings.

**One rule for reading danger:** a white star means dodge *or* guard, a red diamond means dodge, glowing ground means move, or jump as it goes off. Each differs in shape and sound as well as colour.

**Round 1, the Hanged King:** fights on two feet, then on all fours, then hanging upside down from the tree, where its head swings at sword height.
**Round 2, the One Beneath:** what was wearing it. Six arms, a burning court, an eclipse, and for its last third a storm of embers.

**The court breaks.** Lamp pillars shatter under your blade or its, and the boss walks straight through them. Temple pillars come down toward whatever cut their foot, on you or on the boss. The floor cracks, glows and cools, and keeps every scar until the next fight.

### One button, many answers

| Do this | Get this |
|---|---|
| tap Attack | a five-hit chain; three different ones take turns |
| pause after hit two, then tap | switch to another chain |
| hold Attack after hit 1, 2, 3 or 4 | rising cut, spinning cleave, thrust, ground slam |
| hold Attack from rest | charged heavy |
| sprint, then Attack | a leaping turn into a falling cut |
| dodge, then Attack | forward: low turn; sideways: passing cut; back: thrown fire |
| Guard, then Attack | a burst from the burnt hand |
| jump, then Attack | an aerial turn; again, or hold, to dive blade first |
| jump over a sweep or ground fire | fire, and a harder dive |
| parry or last-instant dodge, then Attack | a riposte; now and then, six cuts and a wait |
| Sunder Arc, or a full charge, into its attack | the attack breaks, and so does the rest of its combo |
| Attack a kneeling boss | execution |
| keep hitting without being hit | your aura builds in four steps |

## Play

```bash
npm install
npm run dev        # http://localhost:5173
npm run dev:lan    # then open the printed Network address on a phone, in landscape
```

| | Keyboard and mouse | Gamepad | Touch |
|---|---|---|---|
| Move | W A S D | left stick | drag on the left |
| Attack (hold for heavy) | left click or J | X | Attack |
| Dodge | Space | B | Dodge |
| Jump | C | A | Jump |
| Guard (tap at the last moment to parry) | right click or K | LB | Guard |
| Cinder Rush | Q | RB | Rush |
| Sunder Arc | E | RT | Sunder |
| Last Rites (when ready) | R | LT, or both sticks | Rites |
| Heal | F | Y, or D-pad up | Heal |
| Pause | Esc | Start | pause icon |
| Full screen | menu, or Alt + Enter | menu | menu |

## How it's made

| Part | Approach |
|---|---|
| Characters, weapons, arena | signed-distance sculpting in TypeScript, meshed and baked at build time by `forge/` |
| Motion | a small clip language over named pose channels, solved with two-bone IK, foot locking, inertialised blending, and simulated cloth and hair |
| Combat | 60 Hz fixed step with no rendering imports, so whole fights run headless in tests |
| Rendering | three.js (WebGL 2) with one layered surface shader, own HDR chain, height fog, GPU particles |
| Sound | about 270 designed sounds, each layered from CC0 recordings and synthesis (a snap, a punch, a sub tuned to the score's key, steel or something wet, a tail) and mastered for small speakers by `forge/sound/kitchen.py`; a synthesised set stands in if the pack is missing. CC0 recordings follow the region and boss phase. Credits in `LICENSES.md` |
| Checks | unit tests, bots that play hundreds of headless fights, per-tier performance budgets, scripted screenshots |

```
forge/        build-time sculpting, meshing, baking
src/combat/   rules, hits, difficulty   (no rendering)
src/weapons/  one module per weapon
src/player/   movement and state
src/bosses/   one folder per boss: simulation, moves, brain, drawing, scenes, script
src/boss/     the generic boss interface and view
src/anim/     rig, IK, clips, cloth, gaits
src/render/   shaders, post, effects
src/game/     camera, effects director, cutscenes, each fight's script
src/bosses/{river,hours,unburned,ember}/page.ts   fights two through five (`?boss=2` … `?boss=5`)
src/audio/    synthesis, score
src/ui/ src/input/ src/arena/ src/core/
```

## Commands

| Command | Does |
|---|---|
| `npm test` | combat, fairness, motion and bot tests |
| `npm run build` | typecheck and production build into `dist/` |
| `npm run campaign:check` | production-browser smoke check from New Game through credits, Continue and replay |
| `npm run perf` | triangle, draw and input checks on all three tiers |
| `npm run soak` | a bot plays the real game and reports hitches (`-- --phone --secs=90`) |
| `npm run fight` | scripted fight that captures every beat (`-- --phone`) |
| `npm run shots`, `npm run sheets` | stills, motion contact sheets |
| `npm run sfx` | renders every sound, prints levels, draws spectrograms |
| `npm run menu` | checks the title screen, full screen, pause and boss bar |
| `npm run scenes` | films the intro, the turn, the ending and Last Rites, frame by frame |
| `npm run analyse` | plays hundreds of headless fights as different players: which moves, spells and music really happen |
| `npm run pad` | plays the whole game, menus included, on a controller |
| `npm run ruin` | breaks the court piece by piece and captures it |
| `npm run moments` | drives the game to each key moment and captures it |
| `npm run analyse3` | headless fights against the Sister of Hours and the Pall, as four kinds of player |
| `npm run film -- <form> [move t...]` | the third boss's portraits, or one move held at each given second (`CAMS1` sets the camera) |
| `npm run film:scenes -- intro\|turn\|ending [t...]` | contact sheet of a third-fight scene (`BOSS=2` films the river's) |
| `npm run peek -- "<address>" "<js>" [out]` | one frame of any page after running some code in it |
| `npm run watch -- "<address>" "<js>" [secs] [step]` | a live fight filmed from the follow camera, as a contact sheet |
| `python forge/sound/kitchen.py` | recook the sound pack (needs the CC0 sources in `assets_src/sfx`) |
| `npm run forge [names]` | rebake models (`textures` needs the CC0 sources in `assets_src/`) |

Build with `npm run build` before running `npm run campaign:check`. The check uses installed Chrome and port 5293, teleports between gates, and accelerates boss and elite defeats to verify progression. Its report and screenshots go to `shots_out/`.

### Dev Menu

Open `http://localhost:5173/?dev` for the Dev Menu. It links to every campaign location, both phases of each boss fight, the boss cutscenes and encounter moments, and the dawn epilogue. Use **Dev menu** to jump somewhere else or **Replay** to restart a scene. Dev progress lasts for the current page and leaves campaign saves and settings intact.

**Audition music** (`?dev&music`) plays the six candidate tracks with seeking, looping and artist credits. **Character viewer** (`?dev&bench=player`) lets you choose a motion, slow it down, step through it, or examine the Pyrekeeper in **Face view**. Drag to orbit and scroll to zoom.

- `?dev&region=burning-street&reach=cloth-market` jumps to the Cloth Market.
- `?dev&boss=1&scene=prologue` plays the Hanged King's prologue. Use `intro`, `turn`, or `ending` for any boss's arrival, transformation, or ending.
- `?dev&boss=5&round2=1` starts the First Ember fight in its second phase.

Address options: `?boss=2` (the Ferryman), `?boss=3` (the Sister of Hours), `?nointro`, `?still`, `?touch`, `?tier=phone|mid|high`, `?bench=player`, `?bench=king`, `?bench=beneath`, `?shot=<name>`, `?round2` (start in round 2), `?turn` (one hit from the cutscene), `?fps`.

Pale lanterns mark the campaign route. A pair frames the next open crossing. At guarded crossings the lights lead as far as the enemies you need to defeat. Nearby enemies show a small health bar when they wake.

After the Ferryman, take the boat to Hill Road. Follow the lamps uphill, explore the offering terraces, and rest at the Quiet Ward before entering the Waiting House. The Sister’s count marks the safe circle. The Pall brings daylight through the broken cloister. Return to the Last Pyre after the vigil, then follow the east road into Burning Street.

## Licence

Copyright © 2026 pranavraj012. All rights reserved. The source is visible for reading; it is not licensed for reuse or redistribution. Third-party material is listed in [LICENSES.md](LICENSES.md).
