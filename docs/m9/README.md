# M9 · Playtesting and polish

**[Play 0.9.0 locally](http://127.0.0.1:4179/)** · [Download M9](../../releases/last-ferry-m9-0.9.0.zip) · [Compare M8 and M9](compare.html) · [Watch the handoff](handoff.mp4)

13 December 2026 · Local build `628c6902a622d735` · [32 files verified](release.json). The solo build is playable. First-time player sessions, physical phones and installed launches still need independent checks. [M8](../m8/README.md) remains available.

## What changed

Take the left fork through Market. Look up for roof terraces, triangular window pediments, rolled canvas blinds and different tree crowns. During a shower, the awnings now use the same roof outlines for falling rain, pavement reflections and wheel spray. The courier and residents have new hair and facial shading. At the quay, both characters watch the case, Teo closes his fingers around the handle and nods.

Open **Pause → Settings → Performance → Show performance** to measure up to ten minutes of active play. Return to Settings to read the average frame rate, p95 frame interval, longest frame, lowest render scale and time in Porto Alba. Pausing stops the measurement. Turn the option off and on for a new run. Reloading closes the sample. The game keeps the measurements in memory on this device.

## Browser results

Chrome 158.0.8127.108 on Apple M1 Pro, WebGL 2 via ANGLE Metal. The tests used isolated profiles. Touch results come from desktop emulation.

| Check | Result |
|---|---|
| Download | [7,914,068 bytes](transfer.json) through first movement on a fresh localhost origin, below 10 MB. The [offline pack](pack.json) holds 11,320,209 uncompressed bytes. The ZIP is 6,216,817 bytes. |
| Harbor | [Delivery and payment recovery](delivery.json), [passenger journeys](rides.json), [launch, transit and screening](harbor.json) and [shoreline recovery](cove.json) passed. |
| Porto Alba | [Touch fare](fare.json) started in [portrait](passenger.jpg), paused on rotation and resumed offline. The Lampo reached the [fish market](dropoff.jpg) without damage. The balance stayed at 45 credits after a second reload. A separate [real-time desktop check](city.json) restored the passenger offline. |
| Controls | [Seven viewports](ux.json) covered rotation, simultaneous controls, focus loss and accessible settings. [Synthetic frame intervals](graphics.json) exercised the report, adaptive resolution and graphics recovery. |
| Handling | [24 comparisons](handling.json) across keyboard and emulated touch at 30 and 60 fps matched on distance, gear and cargo. The van stopped from 40 km/h in 9.55 m. |
| Audio | [Simulated local voices](clips.json) exercised the bakery and radio lines and cancellation. The muted handoff and scooter captions have automated coverage. Physical speaker quality remains open. |

## First-time players

The [first scripted drives](first-drives.json) recorded one curb strike on the Market hairpin. Moving the [keyboard test driver's path](../../tests/pilot.mjs) 20 cm toward the center on the climb cleared it. Vehicle handling is unchanged. All [six repeat drives](drives.json) finished without a curb strike and each offline replay kept both route stamps.

Excluding the deliberately delayed handoff, the median receipt times were 76.24 s on Waterfront and 76.72 s on Market. Applying the 25% margin to the slower route and rounding up to five seconds gives **100 s**. The automated driver already knows the route. The game retains **120 s** pending first-time player observations.

- [ ] Run the [first-visit study](../playtest.md) with fresh profiles. Score bonus comprehension, unaided arrival and road recognition in muted clips separately. Target at least 4 successes in the first 5 valid observations for each. Record hesitation, steering corrections, curb strikes and recoveries.
- [ ] Observe the first 90 seconds of Explore without hints. At least 3 of the first 5 eligible Explore players should find the poster and explain the outcome. Report Replay choices and exclusions separately.
- [ ] After the unprompted study, hide names and ask which shops and characters players recognize. Record the details they used and what they confused.
- [ ] Review the provisional 120-second deadline against first visits and clean keyboard and touch trips on both routes. Apply the [timing rule](../../GAME-SYSTEMS.md#shared-rules-for-the-trip) and record the result.

## Physical phones and offline play

- [ ] On both **iOS Safari** and **Android Chrome**, complete a delivery and a Porto Alba fare. Test portrait and landscape, rotation while steering, backgrounding and resume. Check that controls release and the clock pauses.
- [ ] Test browser and installed launches on both phones. Save in Explore, close the game, relaunch in airplane mode and finish a trip. Resume a city fare offline. Interrupt a pack update and check that the previous pack and saves survive without duplicate payments.
- [ ] Listen on device speakers with and without a local English voice available. Check the radio, bakery and passing scooter, then mute sound and verify the captions convey the same cues.

## Sustained performance

At 1920 × 1080, the full route met the 16.7 ms p95 target on both passes. Average frame rate was 0.03 fps below the 60 fps goal. The durations include district changes.

| Desktop run | Frames | Average fps | p95 | p99 | Longest frame | Render scale |
|---|---:|---:|---:|---:|---:|---:|
| [First 10 minutes](desktop.json) | 35,981 | 59.97 | 16.7 ms | 16.8 ms | 300.1 ms | 100% |
| [Warm 10 minutes](desktop-warm.json) | 35,984 | 59.97 | 16.7 ms | 16.8 ms | 283.2 ms | 100% |

Both runs covered boarding, traffic in Market rain, Waterfront, the launch, swimming, a screening and 2,657 m of city driving. The Lampo finished four circuits per pass without a collision reset. The last five minutes of each run held at 549 geometries and 210 textures, with sampled JavaScript heap between 151.8 and 158.2 MB. These counters do not measure total GPU memory.

**First city visit.** Each pass had three frame intervals over 33.34 ms. A [separate check of three district switches](entry.json) recorded 349.9 ms on the second frame after first entering Porto Alba. The next two entries and all three returns to the harbor peaked at 16.8 ms. The [city scene](../../src/view.ts) is created on demand. The next performance investigation should separate scene construction, uploads and shader compilation on that first visit.

- [x] Run the desktop route twice, record the cold transfer and investigate long frames.
- [ ] Repeat on physical iOS and Android phones, cold and warm. Target 30 fps with p95 ≤ 33.3 ms. Include the same activities and note the first city entry separately. Record the device, browser, scale, slowdowns and memory trend where available.

## Visual polish

- [x] Compared [M8](before/review.json) and [M9](after/review.json) with matched camera poses, daylight, wet dusk and reduced graphics. The [fork](after/fork.jpg) retains both direction signs. At that camera the new details cost two draw calls and 12,024 triangles. The Waterfront camera has the same counts as M8. The [grip](grip.jpg) and [Teo](teo.jpg) close-ups use the game rigs under studio lights. The [handoff clip](handoff.mp4) uses the in-game camera at 60 fps with a fixed clock.
- [x] Checked all six shelters after an offline reload at world tick 8070. Covered paving stayed dry at [Market](after/shelter-1.jpg), in the [courtyard](after/shelter-2.jpg), under the awnings beside the [first walker](after/shelter-3.jpg) and [second walker](after/shelter-4.jpg), and on the [west quay](after/shelter-5.jpg) and [east quay](after/shelter-6.jpg). Both walkers kept their positions and the [attendant accepted the reel](after/rain-handoff.jpg).

## Optional co-op

- [x] Deferred the [two-player delivery](../../GAME-SYSTEMS.md#8-optional-two-player-delivery) for this solo release. A separate product decision and hosting plan are still needed before the D1 multiplayer experiment. Offline solo play remains independent.

## Release checks

- [x] TypeScript, production build, 92 unit tests, harbor and city browser suites passed. The service worker tests covered an interrupted update, an insufficient-space fixture, corrupt files and recovery. Vite still flags the main JavaScript bundle, which includes Three.js and Rapier. See the [development log](../progress.md#checklist).

### Reproduce

To reproduce the archived build, extract the ZIP and run `python3 -m http.server 4179 --bind 127.0.0.1` from the extracted directory. Verify that [pack.json](http://127.0.0.1:4179/pack.json) reports `628c6902a622d735`. Use an HTTPS address accessible from the phone for installed checks.

The [workspace preview](http://127.0.0.1:4173/) includes later changes. Run `npm run build` then `npm run preview -- --port 4173 --strictPort` to test current source. Saves and offline packs are separate for each address.

With Chrome available, run the following from the project root against the workspace preview. The transfer test uses Vite compression on port 4173. To time the archived build instead, prefix the last two commands with `BASE_URL=http://127.0.0.1:4179`. Keep the timed passes separate from other graphics workloads. The second pass starts a fresh page on the warm desktop.

~~~sh
npm test
npm run test:e2e
npm run test:harbor
BASE_URL=http://127.0.0.1:4173 npm run test:alba
npm run test:m9
npm run test:mixed -- 600 --repeat
node tests/city-entry.mjs
~~~

The [mixed-route script](../../tests/mixed-perf.mjs) records real browser frame intervals. Fixtures set up each activity and reset traffic between city circuits. Record pass, fail or untested with the pack ID, device, browser, input and evidence for the remaining player and phone checks.
