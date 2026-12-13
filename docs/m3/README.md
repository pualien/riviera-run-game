# Last Ferry · M3 Harbor expansion

**[Play M3 locally](http://127.0.0.1:4173/)** · [Watch the harbor tour](gameplay.mp4) · [Compare M1+ and M3](http://127.0.0.1:5173/docs/realism/compare.html?m3) · [Keyboard and touch controls](../progress.md#play)

[![The road fork in M3 with a scooter on the left, a plane crossing the bay and the two roads ahead](A.jpg)](A.jpg)

12 December 2026 · Local builds for a WebGL 2 browser. M3 includes the earlier releases. Each archive contains the static production game. Serve its contents at the root of a localhost or HTTPS site. Keep the same address and browser profile for local saves. If a previous installation stays active, close every Last Ferry window and reopen after the update downloads. Clearing site data removes local progress.

| In order | Archive | Pack and integrity record | Cold transfer to movement |
|---|---|---|---:|
| M1++ · Street life | [0.1.2](../../releases/last-ferry-m1-pp-0.1.2.zip) | [8af6586fc997196a](../m1-pp/release.json) · 22 files | [7,030,811 bytes](../m1-pp/transfer.json) |
| M2 · District life | [0.2.0](../../releases/last-ferry-m2-0.2.0.zip) | [68a86864aebb81fa](../m2/release.json) · 22 files | [7,042,217 bytes](../m2/transfer.json) |
| M3 · Harbor expansion | [0.3.0](../../releases/last-ferry-m3-0.3.0.zip) | [b0b13a3b01939898](release.json) · 23 files | [7,062,392 bytes](transfer.json) |

## Take the new route

1. **On foot at the workshop**, walk out and look left for [Lina’s print stall](lina.jpg). Carry her program card, decline or continue straight to the van. The delivery clock keeps running while you consider the favor. Use **E** or the named touch action. [Enter the van](B.jpg) and press **W** to move.
2. **At the east curb**, stop by the Workshop **PICK UP** sign and use **Pick up Emi**. Keep the van still while she boards. Take either road. Stop at the signed Ferry pickup just before the ramp and let her out. On a trip without a passenger you can instead take Nico back from the ferry. Rides are optional and unpaid, with one ride per trip. Finish it before taking other work. The cargo trike has no passenger seat.
3. **Hand over the reel**, even if the boat deadline has passed. You earn 100 credits plus 25 for arriving early. Choose **Explore**. The [ferry poster](board.jpg) records the result. Inspect the order for the optional return crate. Deliver it at Lina’s stall or use her drop box after closing. The payment depends on stock. The first three consecutive return quotes are 80, 60 and 40.
4. **Reach the cove for free.** Leave the van parked and go to the [cable shuttle stop](cove/shuttle-stop.jpg) on the opposite side of the ramp from the office. Board while stopped, then **Request stop** on the Market-to-Cove leg. The cabin calls at Ferry office → Market → Cove → Ferry office. Leave cargo behind by finishing or cancelling the current job first. To drive or walk there, take the west ramp through the Market arch. The shoreline opens in Explore.
5. **At the beach**, walk between the marker ropes, [swim](cove/swim.jpg) to the numbered buoys in order, then use the ladder by the jetty to finish. Return to dry ground at any time. Recover in Pause if you get stuck. At the lookout, watch for the terns and frame a postcard. **Pause → Progress** shows jobs, records and saved views.
6. **At the boathouse yard**, visit the [public job board](shoreline/public-board.jpg) on foot. Work stays available before restoration and after the screening. Visit the desk to fund projects. Use the garage for the vehicle trial, retrieval and cone course. Rest at the cinema to see the [dusk screening](shoreline/screening-dusk.jpg).

| Work or project | Credits | Where to go |
|---|---:|---|
| Folding chairs | +80 | Café → Cove kiosk |
| Projector | +110 | Ferry office → Workshop |
| Reopen the boathouse | −300 | Boathouse desk or garage. Two chair jobs and two projector jobs cover it. |
| Screening circuit | +160 | After restoration, use the van. Start at the board and take the two cases to the café and ferry office in order. |
| Cargo trike | −250 | Garage after restoration. Trial first for free. A blocked retrieval bay preserves your current vehicle. |
| Lights, then screen | −150, −200 | Boathouse desk. Preview golden hour and dusk. The outdoor film cycles through three original captioned stills. |
| Marquee frame, then letters | −100, −200 | Workshop. Invite Lina and Teo when the sign is lit. |
| Jackets and finishes | −50 per jacket, −150 per finish | Try a jacket at Sartoria next to the café. Change outfits in the workshop. Van paint is at the workshop, trike paint at the garage. |

**Time and saves.** Visit [Caffè Stella](cafe.jpg), use the cinema menu or pause in a stopped vehicle to rest between jobs. The weather cycle runs for five minutes of active play. Disable **Weather cycle** under **Pause → Settings → Harbor** for a fixed wet or dusk view. A postcard saves the camera pose for that light setting. Returning to the view leaves your character in place.

Choose one of three local profiles on the title screen. If you continue a trip saved before M1++, choose **Replay** after delivery for the expanded traffic. For offline play, wait for **Ready offline** under **Pause → Offline play** before disconnecting. If the shoreline module goes missing during a job, the base district keeps its receipt ID and stop number. Reconnect, repair the pack, reopen and use **Pause → Progress** to resume. Avoid cancelling that contract or clearing site data.

[![View from the sand toward the two marked buoys](cove/beach.jpg)](cove/beach.jpg)

## Visual changes

The [earlier reference study](../m1-plus/README.md) informed the way the game uses silhouettes, wet roads and changes in light. All new vehicle geometry, shopfronts and the shoreline were built for Last Ferry. The [six camera pairs](http://127.0.0.1:5173/docs/realism/compare.html?m3) show the same locations on M1+ and M3. See [daylight](A.jpg), [wet asphalt](C.jpg), [dusk](dusk.jpg), [Market](market.jpg), [Waterfront](sea.jpg) and [low settings](low/A.jpg).

- M1++ adds modeled oak branches with cutout leaf clusters, street fittings, textured storefronts, two vans, two compact cars, two leaning scooters with riders, a floatplane and a commuter aircraft. The scooters and aircraft are ambient traffic. The player drives the van and, in M3, the cargo trike.
- Hard contacts produce a stop, body movement, sound, fragments and bumper wear. Reduced motion suppresses the camera jolt. Pedestrians stop the vehicle safely. Boarding and leaving use short scripted animations with luggage.
- M2 and M3 add a changing sky, rain streaks, puddles, spray from wheels and swimming, a moving cable cabin, seabirds, new cargo models, a lit promenade and projection. The [21-second video](gameplay.mp4) uses [scripted camera positions and game inputs](../../tests/showcase.mjs) in an isolated profile. Its [631 frames](gameplay.json) were captured at two simulation ticks per frame, then encoded at 1600 × 900 and 30 fps without audio. The collision was staged.
- **The result is still stylized.** Faces and body proportions repeat. Boarding hands and clothing can clip. The rocks are angular and distant windows repeat. The water uses animated shading over a plane. Traffic follows fixed lanes and impacts use simplified physics. The next visual priority is a close-up character pass on faces, hands, seat contact and boarding motions. [Known issues](../known-issues.md) also covers storage, audio and device limits.

## Desktop performance

[Chrome 158 on Apple M1 Pro](desktop.json), WebGL 2 over ANGLE Metal, 1920 × 1080 at device pixel ratio 1. The 150-second replay recorded 9,000 frame intervals at full internal resolution. That averages **60 fps**. Median and p95 were **16.7 ms**, p99 **16.8 ms**. Both road approaches completed. The seated replay excludes the opening, handoff and swimming. These are animation-frame timings on one desktop GPU. The movie’s fixed recording rate is independent of this test.

- The [pack](pack.json) contains 10,406,655 bytes across 23 verified resources before compression. The [loopback transfer](transfer.json) included requests from the page and worker through movement and offline readiness. It used 556,572 bytes more than M1+.
- The [standard](sample.json) and [low](low/sample.json) camera samples give draw calls and triangle counts. The [adaptive graphics test](graphics.json) forced the width from 960 to 710 pixels and back to 758. A lost context paused play and Retry restored rendering.
- On the [offline ramp](ramp.json), the first warm-up ended at 363 geometries and 109 textures. After ten further out-and-back crossings the counts were 371 and 111, up 2.2% and 1.8%. They stayed level from lap four through lap ten. These counts measure WebGL resources. They do not measure memory in bytes.

## Acceptance

The [original criteria](../../GAME-SYSTEMS.md#acceptance-matrix) also include human and device tests. Browser interaction tests use real keys and buttons with controlled starting positions, clocks, stored states and occasional faults. The separate paired drives start at the workshop and follow the route using keyboard and emulated touch inputs. Tests use disposable profiles.

| Check | Result and evidence |
|---|---|
| Earlier release checks | M1++ passed [33 tests](../m1-pp/tests.txt), [both routes](../m1-pp/paired.json) and [road scenarios](../m1-pp/road/road-life.json). M2 passed [40 tests](../m2/tests.txt), [both routes](../m2/paired.json) and [district scenarios](../m2/district.json). |
| M3 regression | [44 automated tests](tests.txt) passed. [Browser scenarios](report.json) covered pausing, entry, blocked doors, failed saves, receipts and recovery. The [paired drives](paired.json) ended with both stamps, 225 credits and zero curb hits. The second route ran offline. [Passenger checks](road/road-life.json) covered both directions and a staged van contact. |
| Layout and visual checks | [33 captures in seven viewports](ux/checks.json) with touch, keyboard and safe-area checks. The [camera comparison](lighting.json) passed at 1366 and 390 px. Standard launch, movement, entering the van, accelerating, braking and saving also passed without test hooks on both local servers. |
| B1 · Return economy | Passed in [unit](tests.txt) and [browser checks](district.json). The first trip paid 125 + 80. The 150-credit van finish left 55 after reload. Retrying did not pay again. |
| B2 · Weather | Weather and actor destinations matched after an offline reload during a [shower](shower.jpg). The simulated cycle drained to dry. Full shelter coverage across the district still needs visual inspection. |
| B3 · Lina | [Three late deliveries](district.json) followed decline, ignore and accept. The poster credited only the fulfilled favor. All three offered return work. Accepted and declined decisions survived reload. |
| B4 · Marquee | Those three deliveries earned 300. Preview cancellation cost zero. Duplicate activations left one purchase per stage after reload and a final balance of zero. |
| B5 · Rest and postcards | [Café rest](cafe.jpg), parked van rest, cancellation and rest refusal while working passed. [Postcard](postcard.jpg) replacement, cancellation and reload passed offline. |
| B6 · Profiles | [Archived M1+ to M3 upgrade](upgrade.json) preserved the trip ID, 125 credits and Market stamp. Original traffic remains until Replay. A second profile started at zero and survived a damaged latest snapshot. The first profile stayed intact. The upgrade test isolated IndexedDB from service-worker activation. |
| B7 · Encounters | Skipped the [invitation](invitation.jpg) and reloaded. The workshop retained it, the café recognized the new print, and the drop box paid 80 after closing. |
| C1 · Expansion | [Ten offline ramp laps](ramp.json) kept the chair job and actor IDs with no contact. The cove module loads at startup and stays resident. Separate streaming cells are outside this build. |
| C2 · Public access | [Shuttle, swim, ladder, recovery and jacket](cove/cove.json) passed. Interrupted shuttle restore also passed in simulation. Hotspots use position fixtures. |
| C3 · Work | [Two chair jobs and two projector jobs](shoreline/shoreline.json) earned 380 from zero. Restoration left 80. The first two-stop circuit took it to 240. |
| C4 · Garage | The [trial and blocked bay](shoreline/blocked-bay.jpg) preserved the van. One more chair job and the 250-credit purchase left 70. [Separate records](shoreline/shoreline.json) used gate fixtures. Both vehicles also drove continuous clean laps in simulation. |
| C5 · Interruption | [Removed the cached cove module](cove/suspended.jpg) while offline after the first circuit stop. Reopening the district, saving, restoring the module and finishing gave one payment. A separate [project run](shoreline/shoreline.json) verified 190 + 160 − 150 − 200 = 0, dusk playback and repeat jobs. |
| Outstanding | Physical iOS and Android, installed standalone behavior, sustained thermal performance, first-time navigation and unprompted discovery. See the [human playtest](../playtest.md). |

## Reproduce

Use the [project setup](../progress.md#reproduce) with Node 26, the locked npm dependencies, local Chrome and FFmpeg. Run `npm run build` then `node scripts/release.mjs` to validate the current package. Start the production preview on port 4173 and the development server on port 5173. Run these from the project root. Use a fresh output directory so the release evidence stays intact.

```sh
npm test
npm run test:e2e
node tests/launch.mjs
node tests/road-life.mjs output/playwright/m3/road
node tests/district.mjs output/playwright/m3 --shore
node --import tsx tests/cove.mjs output/playwright/m3/cove
node tests/shoreline.mjs output/playwright/m3/shoreline
node tests/ramp.mjs output/playwright/m3
node tests/upgrade.mjs output/playwright/m3
node tests/capture.mjs output/playwright/m3
node tests/capture.mjs output/playwright/m3/low --low
node tests/visual.mjs output/playwright/m3
node tests/graphics.mjs
node tests/transfer.mjs
node tests/showcase.mjs output/playwright/m3 --harbor
node tests/perf.mjs 150
```

## Oak source

The original [transparent branch](../../assets/materials/oak.png) came from built-in ImageGen. The game uses a [640 px export](../../public/materials/oak.png) made with `sips -Z 640 assets/materials/oak.png --out public/materials/oak.png`. [Oak geometry](../../src/oaks.ts) bends each cluster and places it around modeled branches. The source prompt follows.

> A single ultra detailed real photographic asset of one broad leaf branch of a Mediterranean holm oak. Full cutout with a perfectly transparent background, a broad, roughly round, irregularly serrated silhouette of scattered groups of dozens of green leaves. Landscape 3:2. Natural clusters with airy gaps for sky between branches, many fine twigs, olive leaves with silvery undersides, dappled sun. Richly shaded, dark green to warm lighter greens on tips. Photographed front on in natural light from a few metres away. Thin branching woody stems converge toward bottom center. Every part inside image with a small empty margin. No borders, no trunks or trees in background, no ground, no scenery or text. Intended for foliage in a 3D game.

[Asset inventory](../assets.md) · [Architecture](../architecture.md) · [Development log](../progress.md)
