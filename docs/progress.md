# Last Ferry · Development log

**[Play the current build](http://127.0.0.1:4173/)** · [Harbor build and controls](harbor/README.md) · [Design and realism tracker](design-realism.md)

13 December 2026 · [M9 · Playtesting and polish](m9/README.md) · [Download 0.9.0](../releases/last-ferry-m9-0.9.0.zip) · Pack `628c6902a622d735`. Updated the Market buildings, foliage, faces, reel handoff and shelter footprints. Added an on-device ten-minute frame report. [Compare the two releases](m9/compare.html). First-time player and physical phone checks remain open.

[Two ten-minute desktop runs](m9/README.md#sustained-performance) averaged 59.97 fps at 1080p with 16.7 ms p95. The first visit to Porto Alba can briefly stall. [Six scripted drives](m9/drives.json) and the [offline city fare](m9/fare.json) passed. The bonus deadline remains 120 seconds pending the first-visit study.

13 December 2026 · [Porto Alba, M4–M8](m8/README.md) adds a separate city visit to the original solo game. [Download the verified build](../releases/last-ferry-m8-0.8.0.zip). Choose **Explore Porto Alba** from the title screen or **Porto Alba** in Pause.

## Harbor build history

12 December 2026 · Harbor build `c42a191f754d3cdd`. The update covers the reel exchange, passenger access, traffic and weather, departure, screenings, street detail, water and sound. Explore adds the program cart and the passenger launch. The [automated results](harbor/checks.json) include an offline relaunch.

## M3 history

[Tour](m3/gameplay.mp4) · [Six comparisons](http://127.0.0.1:5173/docs/realism/compare.html?m3) · [Release guide and acceptance results](m3/README.md)

12 December 2026 · M3 0.3.0 · Production pack `b0b13a3b01939898`. M1++ added passenger stops and reactive traffic. M2 added district life. M3 opens the shore after the reel handoff. The archives and browser reports for all three builds are linked in the guide. The handheld and first-visit checks remain open.

## M1+ history

[29-second drive](m1-plus/gameplay.mp4) · [Compare M1 and M1+](http://127.0.0.1:5173/docs/realism/compare.html?m1plus) · [Workshop](m1-plus/B.jpg) · [Fork](m1-plus/A.jpg) · [After rain](m1-plus/C.jpg) · [Dusk](m1-plus/dusk.jpg)

12 December 2026 · M1+ 0.1.1 · Production pack `7f3a1111e3963b64`. The workshop, van, people, lighting, storefronts and coastline have changed. Both routes, payouts and saves follow M1 rules. See the [release review and measurements](m1-plus/README.md), [architecture](architecture.md), [assets](assets.md), [decisions](decisions.md) and [known issues](known-issues.md).

## M1 history · 1f27b71a229af13f

- Added 24 moored boats, rigging, hillside homes, palms with moving fronds and circling gulls. Rebuilt street-level fittings, the workshop bench, van hardware, paint response and courier clothing.
- Added sunlight scattering, dusk windows, projected van lights, water reflections, irregular asphalt repairs and wet patches. The camera, signs and delivery rules stay consistent across the comparison.
- A driving recording exposed a bell tower in the left Market lane. Moved it uphill behind the shops, added collision and checked lane clearance. Reduced glare on the Market approach. The painted and detailed records now agree to a tenth.
- The [final 150-second replay](realism/desktop.json) averaged 60 fps at 1920 × 1080 on Apple M1 Pro. Its p95 was 16.8 ms, 0.1 ms over the goal. The [10-minute run](realism/first-pass/desktop.json) on the preceding visual build reached 16.7 ms p95 with adaptive resolution. [Cold transfer](realism/transfer.json) reached movement at 6,005,338 bytes. All 30 automated tests passed.
- Preserved the [earlier M1 cameras](realism/baseline/) and the [first M1 review](art-direction/review.md). The detailed acceptance table below records the earlier release. Use the [new test evidence](realism/README.md#verification) for the current build.

## Play

To see the weather variants, go to **Pause → Settings → Harbor** and enable **Wet streets**, **Dusk** or both. **Show performance** displays frame pacing. If an earlier installed version stays open, close all Last Ferry windows after the update downloads, then reopen the same production URL. Clearing site data removes local progress.

Select **Start delivery**. Walk straight out of the workshop until **Enter van** appears by the driver's door. Enter, follow the amber signs and take either the climbing Market road or the broad Waterfront road. Stop short of the barrier. Exit and walk up to the attendant. The 100 credits are guaranteed. Early delivery adds 25. An equal or later time still allows immediate handoff.

Choose **Explore** to continue in the district, read the office poster or return to the workshop stamp display. **Replay** starts a new trip with the balance and route stamps intact. Pause → Save now stores this position. For offline use, open Pause → Offline play, wait for **Ready offline**, close the game and reopen the same URL with the same browser profile. Saves and offline content are local to the origin. Port 5173 has separate storage and no production worker.

| Action | Keyboard and mouse | Touch |
|---|---|---|
| Walk, run | WASD or arrows, Shift to run | Pad, outer edge to run |
| Enter, exit, deliver, inspect | E | Named action button |
| Drive, steer | W, A and D or arrows | Drive and pad |
| Brake, reverse | S or ↓ to stop, release and press again to reverse. Space for firm braking. | Brake, release, press Brake again. Repeat with Drive to go forward. |
| Look, recenter | Drag or J/L, C to center | Drag open scene, crosshair |
| Guidance, recovery | H, hold R for 1 s | Pause → Controls or Recover vehicle |
| Pause, back, skip | Escape, Enter to skip | Pause, Close, Skip |

## Checklist

- [x] Read all five specifications. Check the original Sculta pair, tooling and rights. Generate three concept references before settling on the look.
- [x] Build the two roads, foot shortcut, skinned courier, van, traffic, ferry office and working workshop. Compare repeated browser captures and refine the first 200 m.
- [x] Complete late Waterfront, inspect the new poster, save in Explore and reopen offline. Replay via Market with both stamps. Exercise storage, recovery, desktop and touch controls.
- [x] M1+ 0.1.1. Build the visual update, compare with M1 and verify the delivery round trip.
- [x] M1++ 0.1.2. Verify two [passenger journeys and vehicle contact](m1-pp/road/road-life.json).
- [x] M2 0.2.0. Deliver Lina’s favor, return cargo, make a purchase, save a postcard and [check the weather](m2/district.json).
- [x] M3 0.3.0. Visit the [cove](m3/cove/cove.json), [fund the screening](m3/shoreline/shoreline.json) and recover a contract after a missing download.
- [x] M4–M8 · Traffic, player cars, damage and repair, health and police, federal work, Fort Alba, paid fares, shops, transit and a timed race.
- [x] [M9 · Local build](m9/README.md). Package the visual changes, rain fixes and frame report. Verify harbor and city play, touch emulation and offline saves.
- [ ] [M9 · External checks](m9/README.md#physical-phones-and-offline-play). Run first visits and verify real iOS and Android performance, sound, installed launches and offline recovery.
- [x] [M9 · Co-op decision](m9/README.md#optional-co-op). Defer the online experiment pending a separate product decision and hosting plan.

## Original M1 acceptance · 0ad2c12d420893b8

Unless identified otherwise, Chrome 158.0.8127.108 ran headless on an Apple M1 Pro using WebGL 2 over ANGLE Metal. District seed 5476, grain 9941. The [delivery matrix](driving.json) uses 1366 × 768 keyboard and 844 × 390 emulated multitouch. It starts at the shop, reads the road graph to choose inputs and advances the manual simulation clock. The [interaction report](evidence/interactions.json) uses a 1366 × 768 hybrid viewport. It uses fixtures for timing, blocked exits and failures. The live startup test uses 1280 × 720, ordinary keyboard controls and no test hooks. Reports identify simulated versus wall time.

| ID | Expected | Result and evidence |
|---|---|---|
| A1 | No launch or pause cost. Restore tick and deadline. | **Pass.** Look and guidance cost zero. After a 30.59 s pause and reload, tick 30 and deadline 7200 matched the save. [Report](evidence/interactions.json) |
| A2 | Atomic entry, blocked and alternate exit | **Pass.** Restored before and after seat contact, blocked both doors, freed the other side. One owner and one reel. [Checks](evidence/interactions.json) |
| A3 | ≤5 cm drift, no sustained penetration, stop and turn | **Pass under controlled conditions.** 1152 × 720 rig test, ten strides each. Level drift 0.19 mm, run 7.48 mm, grade penetration 0.44 mm, zero consecutive frames deeper than 2 mm. [Gait](models.md) |
| A4 | Yield to occupants. Resume within 5 s. | **Pass in simulation.** Two cars and two walkers queued for 15 s, then first entry after 0.27 s. No overlapping grants or pose jumps. Both roads also completed on foot. [Evidence](simulation.md) |
| A5 | 125 / 100 / 100 at ticks 7199 / 7200 / 7201 | **Pass.** Exactly those awards, including same-tick departure. Skip, double input and reload left one payment. [Boundary cases](evidence/interactions.json) |
| A6 | Aborted payment gives no credit until Retry. Reject old revisions. | **Pass.** Fixed an ordinary save failure suppressing the next receipt. Retested consecutive failures, a separate failed payment, Retry and stale writes. [Pending state](evidence/unsaved.jpg) · [journal tests](../tests/save.test.ts) |
| A7 | Accessible late completion, no stale speech | **Pass in Chrome.** Muted, skipped, reduced-motion and large-caption checks. The attendant's line carries through to the [receipt](evidence/ux/390x844-result.jpg). Replay clears it. |
| A8 | Dry, wet and dusk. Preserve cues and covered surfaces. | **Pass on both shipped WebGL 2 tiers.** [Camera comparisons](art-direction/review.md) and [context recovery](evidence/graphics.json). WebGPU unimplemented. |
| A9 | Finish offline. Withstand interrupted update or quota denial. | **Pass in Chrome.** Three offline deliveries in the matrix. [Worker fixture](../tests/pack.mjs) additionally exercised damaged HTML and scripts, quota denial, replacement rejection, eviction and save survival. |
| A10 | Four of five newcomers understand the bonus and identify each street | **Untested with people.** Two [muted road clips and response sheet](playtest.md) prepared. Zero participants. |
| A11 | Three correct poster states persist. Three of five find it unaided. | **Prompted checks passed. Discovery untested.** [Awaiting](evidence/awaiting.jpg), [early](evidence/early-poster.png), [late after offline restore](evidence/restored-poster.png). No extra payout. No first-time 90-second observations. |
| A12 | Four route records, two stamps, one payment per trip | **Pass.** [Four walking trips](walking.json) paid 475 total. Mixed backtracked and Other used the courtyard. Partial restart and failed-save recovery retained earned progress. |
| A13 | ≤0.10 m replay drift and matching gear and recovery | **Pass for recorded controls.** 48 [browser replays](handling.json), 30 and 60 simulated frame groups. Stop 9.5523 m, zero distance drift, stayed in D. No curb strikes on hairpin. Synthetic corrections 31 keyboard and 2 touch. Human effort untested. |
| A14 | Single action near door and board. Restore stable saves only. | **Pass.** Switching touch to keys, moving out of reach, pausing during transfer and saving in Explore produced no extra action. [Restored Continue](evidence/offline-continue.png) · [reloads](evidence/reload.json) |

## Desktop and mobile UX

The [M3 UX report](m3/ux/checks.json) records input, safe-area fixtures and contrast measurements. The [earlier UX log](ux.md) documents the test design. The table below preserves the original gate results.

| Check | Result |
|---|---|
| UX1 | **Pass in browser layouts.** Enlarged text at 1366 × 768, 1920 × 1080, 844 × 390, 667 × 375, 390 × 844, 360 × 800 and 768 × 1024. No flagged 48 px targets, 8 px gaps or clipped controls. |
| UX2 | **Pass in Chrome.** Opposite drives on keyboard and touch, simultaneous steering and braking, camera look, reverse, blocked exit, guidance after turning back and final walk. |
| UX3 | **Pass for exercised events.** Rotation, pointer cancellation, blur and tab switch cleared controls. A separate visibility fixture rejected 1,800 ticks. Native mobile suspension remains untested. |
| UX4 | **Browser pass. Installed launch untested.** Reloaded both moving vans, including Market offline, completed both and restored 225 credits. Chrome's installability audit reported no errors. |
| UX5 | **Untested.** Physical iOS Safari and Android Chrome, thermal performance, first-time wayfinding and hesitation. |
| UX6 | **Untested.** No independent answers on delay, identification, Replay or Explore discovery. |
| UX7 | **Pass in Chrome.** All four classifications, both outcomes, parked van, manual Save now, offline Continue and no duplicate activation. |

## Original timing and release evidence

Clean simulated drives took approximately 75.4 active seconds to handoff. The slower median of 4525 ticks gives a 95-second candidate deadline with the proposed margin. The scripted driver knows the map. The original 120 seconds stays in the playable build until first-time sessions establish the actual visit duration. The [late and early pair](evidence/paired.json) paid 100 and 125 credits. An [offline return](evidence/return.json) then took the courier from the Market delivery back along Waterfront to the [workshop](evidence/workshop-return.png). The receipt stayed at 4525 ticks with 225 credits and [both stamps](evidence/both-stamps.png).

A [fresh loopback origin](evidence/transfer.json) forwarded the production preview and counted response bytes on every connection, including the service worker and response headers. First movement tested through the keyboard took 5,876,498 transferred bytes, under the 10 MB goal. Ready offline used the same total. This is a local HTTP measurement. Network latency and mobile download speed were not simulated.

The release contains 19 verified files totaling 9,093,084 bytes before compression, excluding the worker and audit manifest. The renderer and embedded Rapier WASM produce a Vite chunk-size advisory. The pack omits concept artwork, tests, Sculta tooling and future milestones.

### Desktop frame pacing

The real-time [performance harness](../tests/perf.mjs) drives to the landing with synthesized keyboard events. It alternates roads and changes wetness every two laps. For repeatability it uses a seated fixture and a new trip between laps. These runs exclude the on-foot opening and actual handoff. Chrome reported ANGLE Metal on the Apple M1 Pro at 1920 × 1080 and DPR 1.

| Pack | Duration | Frame intervals | p95 / p99 | Longest | Completed approaches |
|---|---:|---:|---:|---:|---:|
| [26cbfd736e9f0831](evidence/desktop-baseline.json) | 600 s | 35,995 | 16.7 / 16.8 ms | 116.6 ms | 8 |
| [118a1d570f3562b5](evidence/desktop-warm.json) | 600 s | 36,001 | 16.7 / 16.8 ms | 16.8 ms | 8 |
| [5a468b44a936e446](evidence/desktop-receipt.json) | 150 s | 9,000 | 16.8 / 16.8 ms | 16.8 ms | 2 |
| [0ad2c12d420893b8](evidence/desktop-release.json) | 150 s | 9,000 | 16.7 / 16.8 ms | 16.8 ms | 2 |

The second long run includes the finished scenery, lighting and camera. Other browser checks ran during portions of that sample. Subsequent builds changed save-error handling, receipt caption lifetime and worker recovery, then repositioned the stamp display and its interaction point. The long tests measured browser animation-frame timestamps, not GPU completion or phone performance. Both held full internal scale. On the second run, 30-second samples plateaued at 166 geometries and 42 textures. Earlier per-lap counters shared an object until report serialization, so use the independent periodic samples. The script now copies each lap counter too. The final build completed both approaches at full scale, with first motion at 1.54 seconds on localhost. The last two shorter runs bracket the 16.7 ms p95 target within a tenth of a millisecond. They do not establish sustained mobile performance.

An independent [synthetic test](evidence/graphics.json) forced 50 ms then 16 ms timestamps at 960 × 540. The drawing width fell from 960 to 710, then recovered to 758. A missing WebGL 2 context showed a useful message. A forced lost context paused play and Retry drew a fresh frame.

## Reproduce

Tested with Node 26.15, npm 12.2.3 and desktop Google Chrome. FFmpeg with libx264 is used for recordings. The lockfile and built game assets are in this workspace. From the project root run `npm ci` on a fresh checkout. Run `npm run dev` for the [developer server](http://127.0.0.1:5173/). Run `npm run build` then `npm run preview` to serve the production PWA. Keep the preview running while executing browser tests.

```sh
npm run assets:build
npm run typecheck
npm test
npm run test:e2e
node tests/launch.mjs
node tests/drive.mjs --matrix --video
node tests/drive.mjs --reload
node tests/drive.mjs --return
node tests/drive.mjs --foot
node --import tsx tests/drive.mjs --handling
node tests/graphics.mjs
node tests/transfer.mjs
node tests/capture.mjs output/playwright/review
node tests/capture.mjs output/playwright/review-low --low
node tests/road-clips.mjs
node tests/visual.mjs
node tests/showcase.mjs
node scripts/measure-gait.mjs
node scripts/inspect-props.mjs
node tests/perf.mjs 150
node tests/perf.mjs 600
```

All 28 Node tests passed. The full production end-to-end command passed. The ordinary startup test used both servers and reported no WebGL errors. The dev server also passed the accelerated interruption checks with `BASE_URL=http://127.0.0.1:5173 QUICK=1 node tests/play.mjs` after restarting Vite to pick up direct ESM dependencies. Test outputs are written under `output/playwright`. See [model verification](models.md) for asset-specific runs and build numbers.

**First task for [M9](m9/README.md)** — Run the [first-visit study](playtest.md) on real phones, observing the first 90 seconds of Explore before any prompted inspection.
