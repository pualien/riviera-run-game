# Last Ferry · driving and simulation

## Ownership and units

The main loop calls `Simulation.step` at 60 ticks per active second. The renderer interpolates between poses. The serializable state contains no input handles, renderer objects or physics references. The world clock drives schedules. The trip clock starts on intentional movement or a valid action and stops at handoff. The handoff transition can still advance with both clocks stopped. A trip ID identifies the receipt, and the journal reconciles profile progress separately.

Distances use metres. At zero heading the courier and van face −Z. Positive steering rotates the heading toward +X. Mesh yaw is the negative of heading. The van pose is its centre on the road. Roll, pitch and heave are local corrections. The courier uses a 0.31 m radius capsule, 1.6 m/s walk and 4.5 m/s run. Static boxes feed a resident [Rapier query world](https://rapier.rs/docs/user_guides/javascript/scene_queries/). Dynamic vehicles and pedestrians use horizontal footprint tests against current simulation poses. The chase arm sweeps a 17 cm sphere. Seat transfers test the door and sweep the capsule again at contact. A cancelled transfer leaves the prior owner and cargo intact.

The van uses a bicycle model with a 2.7 m wheelbase, a 35° low-speed steering limit, an 8.7 m/s² lateral acceleration target, limited steering rate and lateral slip relaxation. Four ground samples drive a damped heave spring and body tilt. Wheel rotation follows signed travel. This is a grounded controller. A hit stops travel and reversing or recovering clears it. The model does not simulate body damage or spontaneous rollovers. The overturn test starts from an explicit rolled pose.

Lane and footway graphs use separate IDs and directed, travel-time-weighted edges. A* uses direct distance divided by maximum actor speed. Walkers have separate passing lines. A reservation lasts to the far side of the conflict. Crossing requests use first eligible tick then actor ID. On restore an occupant reclaims its reservation before any new grants. Four seconds of obstruction trigger a path check at the next node. If no alternate edge is open the actor waits. Traffic does not simulate arbitrary off-network detours.

## Reproduction

Run `npm test` for the Node simulation, state and handling comparisons. To exercise browser inputs, first run `npm run build` and `npm run preview`. From another terminal run the following commands in the same project.

```sh
node tests/drive.mjs
node tests/drive.mjs --matrix --video
node tests/drive.mjs --reload
node tests/drive.mjs --foot
node --import tsx tests/drive.mjs --handling
```

The first command makes a late Waterfront delivery, saves in Explore, closes the tab, disables network, opens a new tab, checks the restored poster and makes a Market delivery entirely offline. The matrix adds both clean route and input combinations. The optional recording requires FFmpeg with libx264. The reload command additionally pauses each moving van, reloads at the midpoint and checks that the full state and profile match, before continuing to the attendant and opening Explore again. The fourth command walks all four route classifications in one profile. The final command runs the controlled vehicle comparison. Browser runs default to Chrome via Playwright. Set `CHANNEL` to an installed Playwright browser channel and `BASE_URL` to an alternate local preview origin if necessary.

Each command opens its own temporary Chrome context. The default pair and the full matrix write `output/playwright/drives/evidence.json`. The two independent checks use `foot.json` and `handling.json` in the same folder and separate screenshot names. The JSON copies in this document's folder preserve the reported runs when you rerun a command.

## Browser calibration

On 12 December 2026 Chrome 158.0.8127.108 ran the [six-delivery matrix](driving.json) using WebGL 2 on preview pack `0ad2c12d420893b8`. Every drive started inside the shop. The script observed road and player data to choose normal keyboard and Chrome multitouch actions. It did not teleport or change state on these trips. The manual test clock advanced at 60 Hz with six ticks per recorded driving frame. Reported trip times measure active simulated play. The elapsed host time in the JSON is separate.

| Input | Route | Handoff ticks | Outcome |
| --- | --- | ---: | --- |
| Keyboard, 1366 × 768 | Waterfront | 7204 | 100 credits after waiting at the ramp |
| Emulated touch, 844 × 390 | Market | 4525 | 125 credits offline |
| Keyboard | Market | 4522 | 125 credits |
| Emulated touch | Waterfront | 4522 | 125 credits offline |
| Keyboard | Waterfront | 4528 | 125 credits |
| Emulated touch | Market | 4525 | 125 credits offline |

All six reached the ramp without a curb strike, and all three offline continuations retained the prior stamp, poster and balance. The late pair earned 225 credits. Both clean pairs earned 250. Simultaneous steering and braking, camera look during driving, walking the last stretch, reversing only after releasing and pressing again, and retaining delivered cargo on reentry were exercised. No page errors or failed requests were recorded. The [fork recording](evidence/fork.mp4) contains 100 real rendered frames at 10 fps, 1366 × 768, and no audio.

The slower median for clean runs is 4525 ticks, about 75.42 seconds. Applying the proposed 1.25 multiplier and rounding up to five seconds gives a candidate 95 seconds. M1 keeps the initial 120 seconds pending first-time player sessions. These drives use an automated pilot with road data. They cannot establish unaided wayfinding, perceived difficulty or hardware frame rate.

## Boundary evidence

- A1 tested the free look and invalid-action interval, a start at tick zero and interruption with persisted clocks. The browser pause and background tests cover suspension separately.
- A2 interrupted the frame before seat contact, restored both sides of the transfer, blocked both doors, freed the opposite side and tested a new obstruction during the transition.
- A4 held a van across the pedestrian crossing for 900 ticks. All four moving actors then crossed without overlap. The first entered 16 ticks after clearance, about 0.27 s. The tests also check movement continuity, a disabled edge, restoring the occupied fork and a follower stopping behind a parked van and resuming within five seconds.
- UX2 guidance tests sampled the approach, three points on each road, a reversed heading, the ramp and Explore. Taking either viable branch reduced the remaining distance. Facing back toward the workshop offered a turn, and Explore suppressed the prompt.
- A5 submitted handoffs at ticks 7199, 7200 and 7201. Awards were 125, 100 and 100. At equality the departure event preceded handoff. The horn fired once across skip, Explore and reload.
- A12 ran the courier from the shop to the attendant on foot with traffic active. Waterfront took 7015 ticks, Market 6192, Mixed 11684 and Other 6224. Mixed backtracked after the Market checkpoint and then used Waterfront. Other used the foot-only upper courtyard. These path tests use road and capsule constraints without the browser scenery boxes. The journal test verifies that only two stamps accrue and all four best times survive.

## Production checks on build `0ad2c12d420893b8`

The [two-delivery replay](evidence/paired.json) reproduced the calibration pair on this release. The keyboard Waterfront receipt recorded 7204 ticks and the offline touch Market receipt recorded 4525 ticks. The profile ended with 225 credits and both stamps. Neither drive struck a curb. In the [separate reload run](evidence/reload.json), Chrome restored the entire state and profile at 30.55 km/h on Waterfront and 23.21 km/h on Market. The latter was offline. The two deliveries ended on the same ticks as the uninterrupted pair and the final offline relaunch retained 225 credits.

The [walking test](walking.json) used the mobile controls in Chrome 158.0.8127.108 with a simulated touch viewport of 844 × 390 and WebGL 2. Every trip began at the shop, with the van left parked. All four passed through the rendered scene and its colliders. The result was 475 credits, two stamps and four best times. The Market run came within about 2.25 m of a moving car centre. Mixed and Other approached within 1.94 m. Those distances are sampled at input changes and exclude vehicle extents.

| Route | Active ticks | Gate order | Receipt |
| --- | ---: | --- | --- |
| Waterfront | 7015 | Waterfront | [125](../output/playwright/drives/on-foot-waterfront.png) |
| Market | 6199 | Market | [125](../output/playwright/drives/on-foot-market.png) |
| Mixed | 11700 | Market, then Waterfront | [100](../output/playwright/drives/on-foot-mixed.png) |
| Other | 6227 | No crossing via the [courtyard](../output/playwright/drives/courtyard.png) | [125](../output/playwright/drives/on-foot-other.png) |

## A13 controlled comparison

The [browser comparison](handling.json) used the same courtyard pack in Chrome 158.0.8127.108. At 1366 × 768 with keyboard and 844 × 390 with emulated multitouch, each exercise used three generated input traces recorded at the simulation boundary and played through Chrome at both render rates. That gives 48 browser replays. The starting poses and empty lanes were fixtures. The manual clock called the renderer once per two simulation steps for 30 frames per simulated second or once per step for 60. These deterministic replays measure input consistency, independently of live rendering throughput.

| Exercise | Keyboard | Touch | Difference between rates |
| --- | --- | --- | --- |
| Continuous brake from 40 km/h, hold one more second | 9.5523 m, D | 9.5523 m, D | 0 m |
| Market return bend from 20 km/h | 31 steering direction changes | 2 changes | 0 m and zero strikes |
| Front wheel on curb, reverse then drive | Rejoined in D | Rejoined in D | 0 m |
| Forced recovery at rolled pose | Held R for 1.02 s | Pause → Recover vehicle | Same anchor and van cargo |

An initial open-loop touch replay missed a small steering update when Chrome retained the previous pointer position at tick 228. That trace hit the curb. The comparison now quantizes touch positions to CSS pixels and starts each exact command block with fresh contacts. The ordinary delivery script still uses continuous pointer moves. Digital steering changes in this generated trace reflect the test controller's six-tick corrections. Comparison of human steering corrections and physical touch devices remains open.
