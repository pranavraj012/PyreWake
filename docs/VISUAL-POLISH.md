# Pyrekeeper and campaign visual polish

## Art direction

The Pyrekeeper carries a heavy khanda through places where people once earned a living, nursed the sick, and buried the dead. At normal camera distance, the player should recognize a body bearing weight, a face framed by cloth, and a place with a particular use. Close inspection should explain how a handle is gripped, a hem hangs, a litter is carried, or a loom is worked.

## Thirty-minute production plan

| Time | Character | Places | Review |
| --- | --- | --- | --- |
| 0–5 min | Capture the running hand from behind and in profile. Inspect the eyes, facial planes, and hood at portrait distance on both model tiers. | Walk the ferry landing, ward entrance, and Burning Street. Mark clear routes, interactables and existing obstacles before building into them. | Save matching lenses for the comparison. Identify repetitive silhouettes and objects whose function cannot be read. |
| 5–15 min | Repose the carrying arm around the grip, let the elbow absorb the step, and check wrist rotation. Resculpt the face and the opening of the hood together. Give one eye a living ember and the other a natural value. | Follow the patient from a moored boat to a carrying litter, then to bedside care. Follow the Burning Street cloth trade from home to loom to funeral. Place repairs and consumables at the point of use. | Alternate between the ordinary play camera and close inspection. Verify held objects meet hands, cords meet anchors, and furniture contacts the floor. |
| 15–23 min | Check reactions, turning, running into attacks, and the flame dodge. Check drape, face readability, and eye visibility through a camera orbit on phone and desktop. | Extend the same approach to the Cold Pyres and Last Pyre hub once the first two routes read clearly. Give each place its own work, tools, palette, and wear pattern. | Resolve low contrast, obvious repetition, visible intersections, and obstructions. Keep primary sight lines and enemy tells readable. |
| 23–30 min | Compare the final rendered close-up and running carry with the baseline. | Walk the changed spaces, test nearby interactions and route exits, and inspect lower-detail rendering. | Run the tests and production build. Report measured budgets, screenshots and remaining limitations. |

## Approval criteria for the pass

- From behind, the hand and khanda keep a coherent grip while running, braking and turning. The blade clears the legs and hanging cloth.
- The fire reads as a single eye on both model tiers. The hood has an open rim, visible lining, and folds that follow the support of the head and shoulders.
- The Hill Road inscription about carrying patients and counting breaths is reflected in objects along the actual path. The wards and Burning Street tell different stories through their materials and arrangements.
- Large workstations have a matching physical footprint. Small surface details preserve access to combat, pickups, shrines and exits.
- Record the browser tier, camera or route, and renderer counts alongside comparison shots. Run the production build and existing campaign and motion checks before reporting a result.

## Implemented in the campaign

| Place | What the player can inspect |
| --- | --- |
| Last Pyre | Lohar’s anvil, bellows, coal and tools share a working forge. Ammaji has a place to sit with visitors and count name-beads. Both can still be approached and spoken to. |
| Ashfields | Sorting benches, sieves and fuel carts sit beside the pyres. Ash deposits, repaired flags and wheel tracks lead to their work surfaces. |
| Ghats | Lamps meet the timberwork of the west pier. A skiff and oar rack occupy the repair slip. A fare counter, two mooring lines and a gangplank explain how passengers board at Toll Quay. |
| Hill Road | The incoming ferry rolls gently against its moorings. A shoulder litter waits under patched canvas. Farther up, linen covers hang over the bed frames, and the attendants’ wash bench and knotted counting cords give the ward inscription a visible counterpart. |
| Burning Street | An evacuation cart stands by the hearth. A loom, bolts of cloth and a cutting station establish the market trade. Linen appears again on the bier at Procession Rise. |
| Into the Pyre | A tool rack, cooling pan, ash sieve, fuel and repaired floor identify the stations a keeper used to tend the furnace. |

The character pass changed the mesh, body pose and materials together. The khanda hand sits closer to the hip and the elbow absorbs the running stride. One eye catches the light and the other emits fire. The hood has a turned fabric edge and an overlapping wool panel pinned to the shoulder. A masked 512-pixel complexion texture carries skin detail across all three mesh levels.

## Review evidence

The production campaign check reached all five boss victories, closed the final credits into the dawn hub, continued the completed save, and replayed a fight without altering that save. The check uses gate positioning and accelerated enemy health. Separate input checks exercised walking, turning, sprinting, jumping, dodging, crossing the ward stairs, resting and collecting the Hill Road items.

High and phone-tier review used Chrome. The phone captures measure scene complexity in browser emulation. For the sampled ward, Burning Street, Ghats and hub views, the highest counts in each group were approximately 128k, 141k, 172k and 157k rendered triangles respectively. The project’s phone target is 250k triangles and 120 draw calls. Physical-device frame rate remains unmeasured.

The first phone capture at the Banyan Road tunnel mouth exceeded the draw target. Sharing identical instance batches and combining its worksite geometry with the existing road scenery brought the checked view to 120 draws and 219,879 triangles. The final production build and all 700 automated tests passed.
