# Last Ferry · Harbor update

**[Play locally](http://127.0.0.1:4173/)** · [Download the verified ZIP](../../releases/last-ferry-harbor-c42a191f.zip) · [Tracker and evidence for items 01–17](../design-realism.md)

12 December 2026 · Build `c42a191f754d3cdd` · [32 verified files](release.json) · 6,185,309 bytes zipped. This build keeps the 0.3.0 save format and has its own archive. The [intersection build](../intersection/README.md) and [M3](../m3/README.md) remain available.

![The free launch from the pier to the Cove](launch.jpg)

## A trip through the changes

1. **Leave the workshop.** Stop at the pickup sign for Emi. Keep the curb and the passenger’s approach clear. If the driver needs to reposition, the passenger waits. The straight approach now has room for traffic to pass an unattended van when people and vehicles leave a safe gap.
2. **Follow the signs.** The fork shows whether the Cove is available. Look for fruit at Marina and bread at Forno. When rain comes, the walkers finish crossing and head for shelter. At dusk, the van’s headlights reach buildings and other vehicles.
3. **Give Teo the reel.** The acceptance tick fixes payment even if you skip the animation. Arrive before the sailing closes for 125 credits. At or after the deadline the next sailing pays 100. In Explore you can watch the gangway retract and the ship leave. An early player may need to wait until the scheduled time.
4. **Visit the porter.** Face the ferry and walk right toward the cart outside the office. On the first Explore visit, choose **Help load programs** during the roughly 40-second loading period to get the cart moving sooner. You can also follow or leave. The porter takes about seven minutes to reach Caffè Stella on a clear route. Leaving the cart alone costs nothing. Look for free programs by the café entrance.
5. **Choose a ride.** Walk left to the pier beside the shuttle shelter. Press **E** or tap the action. Both rides are free. Finish active work before boarding.

| Route | What to do | Timing |
|---|---|---|
| Pier → Cove launch | Choose **Board launch**. The boat lets you off automatically. It also sails back to the pier. | 8 seconds alongside, 25 seconds underway, 66 seconds per round trip |
| Office → Market → Cove shuttle | Choose **Board shuttle**. Use **Request stop** when the desired destination appears. Missed stops come around again. | 24 seconds per leg including the station wait |
| Market road | Drive through the arch in Explore with the shoreline available. | The van travels with you |

6. **Watch the film.** With the outdoor screen restored, visit at dusk. The public screening is open either way. An invitation adds [two seat cards](invited.jpg) and [two guests](guests.jpg). Carry Lina’s program to earn the separate print credit.

## Watch and compare

| Scene | Evidence |
|---|---|
| Reel at 1.5 m, facing forward, sideways and away | [30 fps](handoff-30.mp4) · [60 fps](handoff-60.mp4) · [Muted, large captions](caption.jpg) |
| The scheduled departure | [Before](docked.jpg) · [After](departed.jpg) |
| New routes | [Program cart](programs.jpg) · [Café](cafe.jpg) · [Launch stop](pier.jpg) · [Shuttle countdown](shuttle.jpg) |
| Shops and stock | [Earlier street](../evidence/market-displays-2f9ade51.jpg) · [Current street](shops.jpg) · [Low stock](stock-low.jpg) · [Full stock](stock-full.jpg) |
| Streets and water | [Drive to the fork](fork/drive.mp4) · [Wet dusk](fork/evening.jpg) · [Wall](wall.jpg) · [Bumper](bumper.jpg) · [Swimmer’s wake](wake.jpg) |

The clips are silent captures at a fixed simulation step. The tests use isolated saves and place the player at the relevant stops. The [full route runs](drives.json) use driving controls.

## Verification

- **70 automated tests passed.** Rig tests cover approaches from 0.6 to 1.5 m at 30 and 60 fps. The palm-to-handle error stayed below 2 mm at transfer. The [traffic tests](../../tests/streets.test.ts) exercise both approach directions, blocked bypasses, showers, closing and three ways to encounter the porter.
- **Chrome 158 and WebGL 2** passed [receipt and save checks](delivery.json), [touch and keyboard checks](ux.json), [passenger rides](road/road-life.json), [lighting checks](lighting/lighting.json) and [the new harbor run](checks.json). After an offline relaunch, the two returns, invitation and completed cart delivery were still present. A [separate run](cove/cove.json) removed the shoreline file, resumed in the base district and restored the job online.
- **Sound** uses local English synthetic voices for the radio and bakery when available. Change **Local synthetic voices** in Sound & captions. The scooter engine and the bakery cue pan with the camera. The browser controls spoken output, so the voice itself has distance-based volume and no stereo positioning. The [voice check](clips.json) used simulated browser voices to verify offline selection and cancellation. Sound quality and actual playback still need a listening check on each target device.
- **Performance** was measured on one Apple M1 Pro. The [60-second desktop drive](desktop.json) ran at 1920 × 1080 with 3,600 frame intervals, 16.7 ms p95 and 16.8 ms p99 at full render scale. The [matched fork run](fork/measurements.json) measured 16.7 ms p95 on desktop and 16.8 ms with touch emulation. The [previous fork run](../intersection/09-harbor/measurements.json) measured 16.8 ms in both modes. The desktop approach grew from 413 to 432 draw calls. The short comparison does not establish a sustained improvement.
- **Still open** are the [unprompted first visit](../playtest.md), recognition of shops and characters with labels hidden, the ten-minute mixed route and physical iOS and Android checks. The browser needs WebGL 2. A local preview or another HTTP server is required to play the ZIP.

## Reproduce locally

Run `npm run build` and `npm run preview` from the project directory. Keep the preview at port 4173. The visual comparison test also uses `npm run dev` on port 5173. Chrome and FFmpeg are used for gameplay recordings.

```sh
npm test
npm run test:e2e
npm run test:harbor
node tests/harbor-clips.mjs
node tests/road-life.mjs
node tests/cove.mjs
node tests/visual.mjs
npm run test:intersection
node tests/perf.mjs 60
```

Generate a separate archive with `node scripts/release.mjs --harbor`. The script reads back the ZIP and checks every file against the build manifest.
