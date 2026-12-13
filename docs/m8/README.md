# Last Ferry · Porto Alba

[Play the local preview](http://127.0.0.1:4188/) · [Download version 0.8.0](../../releases/last-ferry-m8-0.8.0.zip) · [Archive verification](release.json)

Choose **Explore Porto Alba** on the title screen, **Porto Alba** in Pause or **Visit Porto Alba** on the ferry poster after delivery. **Return to the harbor** resumes the original trip. Each district pauses while you visit the other. The wallet is shared within a local profile. Keep the same browser and port when returning to a save.

![The Lampo at the ferry quay](car.jpg)

## First fare

1. Press **E** to drive the red Lampo. Open **M → Dispatch → Private hire**. On a phone, use **Drive Lampo** and tap the round **Map & jobs** button.
2. Use **Pick up** while parked. Follow the gold marker north to the fish market. Stop on the market side of the road and choose **Drop off** for 45 credits.
3. Try another assignment or set a waypoint for **Officina**. Leave the car and walk up to the shopfront. Use **Map & jobs → City record** to see your progress.

| Action | Keyboard | Touch |
|---|---|---|
| Walk, run | WASD or arrows, Shift | Pad, outer edge to run |
| Look | Drag or J/L, C to center | Drag, crosshair to center |
| Drive, steer | W and A/D | Drive and pad |
| Brake, reverse | Space to stop, S to brake and reverse | Hold Brake to reverse |
| Interact | E | Named action button |
| Map, jobs and towing | M | Round map |
| Pause | Escape | Pause button |

## What changes in the city

- **M4 · Living city.** Walk among twelve residents and eight traffic vehicles. Talk to locals, watch pedestrians react to incidents and look for the three playable cars. The Lampo coupe is free. Buy the Serena sedan for 90 credits or the Rocca pickup for 140 at [Officina](garage.jpg). Each has separate handling, position, paint and damage.
- **M5 · Destruction.** Impacts can dent a car, break its windows or leave it undriveable. Street stalls, posts and barricades break apart. The game saves the damage. A free tow brings the last car back to Officina in running condition. A full repair costs 15 credits. Towing ends fares and races. Buildings stay intact.
- **M6 · Crime and consequences.** Incidents can bring a police pursuit. Arrest or surrender ends the job and returns the courier to the station. Health can drop after crashes and [boxing bouts](bout.jpg). Visit Bar Sole or the clinic to recover. A knockout returns you to the clinic. Win a bout for 20 credits.
- **M7 · Factions.** Meet Agent Riva at the Federal Bureau. Finish **Missing manifest** to earn a pass for [Fort Alba](fort.jpg). The island has one restricted military compound, a police station, federal agents and an ambulance. Responses use simplified game traffic.
- **M8 · Expanded world.** Explore the waterfront, civic quarter, market and fort. Set waypoints, ride the free shuttle between five stops and take work from Dispatch. Shops offer services at their entrances.

| Dispatch assignment | Route | Credits |
|---|---|---:|
| Private hire | Ferry quay → Fish market | 45 |
| Clinic pickup | Clinic → Bar Sole | 35 |
| Lunch order | Fish market → Bar Sole | 55 |
| Missing manifest | Federal Bureau → Ferry quay → Fish market → Federal Bureau | 85 |
| Fort delivery | Fish market → Parade ground → Fort Alba | 100 |
| Seafront circuit | Nine gates in 90 seconds from the south junction | 75 |

## Verification

The [simulation tests](../../tests/alba.test.ts) exercise all three cars over a complete circuit in traffic, active fare restoration, payment uniqueness, the federal assignment, restricted access, street damage, arrests, treatment and boxing. [Street tests](../../tests/streetScene.test.ts) check pedestrian and traffic clearance, incident reactions and debris. The [browser run](../../tests/alba.mjs) includes a real-time first fare through the public UI and an [offline reload with a passenger](offline.jpg). Additional tests use a fixed clock and place the player at selected stops.

Chrome 158 on an Apple M1 Pro ran the [short desktop sample](live.json) at 1366 × 768 with a 16.8 ms p95 frame interval over 150 frames at the quay. The [portrait](phone-approach.jpg) and [landscape](phone-landscape.jpg) checks use touch emulation. Physical phones and sustained performance remain untested.

Run `npm run build` and `npm run preview -- --port 4188`. For an extracted ZIP, serve its contents over HTTP on localhost. Use `npm test` and `npm run test:alba` for the city checks. The original harbor regression suite uses `BASE_URL=http://127.0.0.1:4188 npm run test:e2e`.
