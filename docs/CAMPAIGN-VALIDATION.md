# Campaign and finale validation — 2026-12-04

The implemented journey runs from New Game through the Hanged King, Ferryman, Sister of Hours, Unburned and First Ember, then returns to a dawn-lit Last Pyre with dismissible credits. Continue resumes the completed journey; cleared bosses remain replayable. The final approach has two reaches, a shrine and a return shortcut. The First Ember save is committed only after the ending settles, including when skipped.

## Automated and browser checks

- `npm test`: 671 tests passed in 58 files.
- `npm run build`: TypeScript and the production build passed.
- `npm run campaign:check`: a fresh browser save passed New Game, every chapter handoff, the Boatwright, both Toll-takers, the Herald, five victories, final shrine, dawn credits, Continue, and a completed First Ember replay without modifying the campaign save. No browser errors.
- The campaign runner uses debug teleports, passive bosses and accelerated enemy health. Gatekeepers and finishers use native attack input; menus and handoffs use their production controls. This verifies progression and persistence, not human difficulty or pacing.
- A separate finale run watched the complete arrival, transformation and ending. Completion stayed absent during the ending and appeared at settled dawn; upgraded inventory remained intact.
- First Ember touch checks at 844 × 390 passed the native quench input, one 640-damage reward, red grab, death and phase-two retry. Portrait displayed the existing rotate prompt. The sampled peak was 108,525 rendered triangles and 65 draws in desktop Chromium touch emulation.
- Production Inventory opened through Pause, changed an owned spell with a native button, restored focus on close and carried the selected spell into the boss fight. Upgraded damage, 150 maximum health, five flasks, 67.5 healing, phase/retry refills and retreat persistence passed. Replay returned to baseline equipment. The world health bridge preserved a fixed 10-point wound with upgraded life.
- Independent reviews covered final-boss state, save timing, campaign entry, equipment integration, UI focus and scenery disposal. Review findings were fixed and rechecked.

## Exploration art

All twelve existing exploration reaches received a scenery pass, plus the two new final-approach reaches. Changes include recessed arcades, balconies, screened upper storeys, broken paving, terraced foundations, crematory landmarks, charred shops, river architecture, per-pyre scorching and regional lighting. The exploration HUD now separates location, health and flask information.

Twenty-eight gameplay-camera views were captured with enemies enabled: high tier at 1440 × 900 and phone tier at 844 × 390. The largest sampled high frame was the Banyan Road at 637,489 triangles and 126 draws. The largest phone triangle count was the Cold Pyres at 221,084. Phone Banyan Road initially exceeded the target; reduced repeated scenery brought it to 211,678 triangles and 115 draws. All sampled views fit the 700k/180 high and 250k/120 phone targets. These are rendered geometry counts, not physical-device FPS or an exhaustive worst-case benchmark.

Fourteen scenery tests cover clear space around entities, exits and route samples, retained materials, phone-only mesh reduction, and disposal of streamed geometry/materials. Shader checks reported no browser errors.

## Progression repairs

Review exposed older gaps that affected a connected campaign. Saved Khanda upgrades, maximum life, flask strength and equipped spells now reach boss combat. World weapon damage updates after purchases. Flask capacity is distinct from remaining charges and refills correctly. Earlier saves infer at least three flask slots and preserve a higher remaining count.

Only implemented upgrades are sold. Alternative weapons and charm effects are not implemented, so their purchase/equip actions are unavailable; legacy records are preserved. Campaign fire arts are selected through exploration Pause → Inventory and used in boss fights. Practice/replay spell settings remain separate.

## Remaining release work

This is a connected playable development build, not a claim of finished AA production quality. It still needs sustained unaided playthroughs for difficulty, pacing and clarity, physical-phone and target-desktop performance measurements, and continued animation/environment art refinement. No store, publishing or sales work was performed.

Local evidence is in `shots_out/campaign-validation.json`, `loadout-validation.json`, `world-review.json`, the QA logs and gameplay captures. The complete campaign check is retained in `tools/campaignCheck.mjs` for repetition after future changes.
