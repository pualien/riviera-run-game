# Riviera Run | Open-world driving and harbor life

**[Play Riviera Run online](https://pualien.github.io/riviera-run-game/)**

**[Play M9 locally](http://127.0.0.1:4179/)** · [Download Last Ferry 0.9.0](releases/last-ferry-m9-0.9.0.zip) · [M9 results and open checks](docs/m9/README.md) · [Compare M8 and M9](docs/m9/compare.html)

The [current workspace preview](http://127.0.0.1:4173/) includes [Imperia free roam](docs/imperia.md) and the Bar Sole lunch order. Saves stay with the address where you played.

Take the Market road to see the new terraces, blinds and tree canopies. At the quay, watch Teo follow the case and close his fingers around its handle. During a shower, the pavement stays dry beneath the striped awnings. **Settings → Performance** now records ten minutes of active play on the current device.

## Across the bay

[Play the current local build](http://127.0.0.1:4173/) · [Review notes and limitations](VIDEO-REVIEW.md#across-the-bay)

- **Navigation** · Press **M** or choose **Pause → Harbor map**. In Porto Alba, open **Map & jobs → Island map**. Select a stop for a live route. During Explore the harbor timetable shows free shuttle and launch times. The schedule pauses with the map open.
- **Letters** · After delivering the reel, visit the bakery at the fork, the east sidewalk near the Workshop pickup sign or the Market bend above the Cove. Carry one letter to Porto Alba. Clear your waypoint and finish any current job to locate the recipient. Deliver on foot for 35 credits. Visit the sender again to hear what happened.
- **Coast challenges** · Pause in either district to see paired goals and collect up to 430 credits per profile. Your previous deliveries and purchases count.
- **Radio** · Choose **Pause → Radio**. Quay FM and Alba Nights are optional instrumental loops. The radio starts off. Its volume and station are saved on this browser. Ride in a vehicle, shuttle or launch to listen.

## Porto Alba

[M4–M8 guide](docs/m8/README.md) · [Archived M8 build](releases/last-ferry-m8-0.8.0.zip)

Choose **Explore Porto Alba** on the title screen. Press **E** to drive the red Lampo, then **M → Dispatch → Private hire** for your first fare. On touchscreens tap the action and **Map & jobs**. The harbor and city share credits. Switching districts pauses the trip you leave behind.

**[Lunch at Bar Sole](VIDEO-REVIEW.md#porto-alba--bar-sole)** · Open Dispatch and choose Lunch order. Deliver the fish directly for 55 credits or collect ferry lemons for 75. After delivery, step back into Bar Sole to fund a takeaway counter for 50 credits. Use the map on foot to eat a packed lunch when injured.

[![Entering Porto Alba](docs/m8/car.jpg)](docs/m8/README.md)

## Original harbor

**[Play the local build](http://127.0.0.1:4173/)** · [Download the harbor build](releases/last-ferry-harbor-c42a191f.zip) · [New routes, clips and checks](docs/harbor/README.md) · [Design and realism tracker](docs/design-realism.md)

Deliver the reel and choose **Explore**. The ferry leaves on schedule. To the right of the ramp, a porter heads to Caffè Stella with a cart of programs. To the left, the free launch runs from the pier to the Cove. You can also take the shuttle via Market.

[![The launch crossing the harbor](docs/harbor/launch.jpg)](docs/harbor/README.md)

The earlier intersection build upgraded the first 30 metres around the fork. [Compare the Market and Waterfront cameras](http://127.0.0.1:5173/docs/intersection/compare.html) · [Watch the approach](docs/intersection/drive.mp4) · [Download the intersection build](releases/last-ferry-intersection-2f9ade51.zip) · [Lighting, licenses and results](docs/intersection/README.md)

[Watch the 21-second harbor tour](docs/m3/gameplay.mp4) · [Compare M1+ and M3](http://127.0.0.1:5173/docs/realism/compare.html?m3) · [Release guide](docs/m3/README.md) · [Controls](docs/progress.md#play) · [Download 0.3.0](releases/last-ferry-m3-0.3.0.zip)

The local release sequence is **M1 → M1+ → M1++ → M2 → M3 → M4–M8 → M9**. Stop at the Workshop pickup sign to take Emi to the ferry. After handing over the reel, choose **Explore** to visit the beach, take jobs and open the garage.

[![Traffic at the fork](docs/intersection/09-harbor/approach.jpg)](docs/intersection/README.md)

**Development began with [the kickoff prompt](START-DEVELOPMENT.md).** It uses [gameplay systems and acceptance tests](GAME-SYSTEMS.md) and [desktop and mobile UX](PLAYER-UX.md). The [video review](VIDEO-REVIEW.md) connects the research to the decisions below. The original research and Sculta kit follow. Current browser results and open human and device checks are tracked in [the development log](docs/progress.md).

## What brings the player back?

The courier takes a film reel to a waiting ferry. On the way back from the ramp, a cinema poster tells them whether their reel made the boat. At the workshop a stamp records the road they took. On their next trip they can take the other road or spend time with the people who put on the screening.

| Milestone | What changes for the player | Evidence to collect |
|---|---|---|
| M1 · First playable | Market and Waterfront look and sound distinct. Late arrivals still get paid. The poster changes, route stamps persist and Explore can be saved offline. | Can a newcomer find the ferry, explain a missed bonus and discover a consequence without a prompt? |
| M1+ · Harbor realism | Follow the same delivery past recessed storefronts, local residents and rocking boats. Try wet streets at dusk. | [Compare six views and a drive](docs/m1-plus/README.md). Check sign readability, frame pacing and the remaining gap to photorealism. |
| M1++ · Street life | Pick up Emi or Nico in the van. Yield to scooters, watch two aircraft pass and see a bumper react to contact. | [Two rides and a staged incident](docs/m1-pp/road/road-life.json) · [View the fork](docs/m1-pp/A.jpg). |
| M2 · District life | A local printer remembers a favor. Players can deliver a return crate, visit the café, keep a harbor postcard and restore the workshop marquee. | [District checks](docs/m2/district.json) cover the favor, crate, purchase and rest. Test recognition with first-time players. |
| M3 · Harbor expansion | A public shuttle reaches the beach. The player can swim, visit shops, take recurring contracts, open a garage and fund an outdoor screening. | [Shoreline checks](docs/m3/shoreline/shoreline.json) cover the garage, work and screening. Test unprompted discovery. |
| M4 · Living city | Explore Porto Alba, meet residents, drive the Lampo and acquire a sedan or pickup. | [Driving, ownership and traffic](tests/alba.test.ts) |
| M5 · Destruction | Break roadside props, dent panels, wreck a car and tow it to Officina for repair. | [Street objects and debris](tests/streetScene.test.ts) |
| M6 · Crime and consequences | Spar at the boxing club, face police pursuits and recover at the clinic. | [Health and arrest checks](tests/alba.test.ts) |
| M7 · Factions | Take a federal assignment, earn a pass and bring supplies to Fort Alba. | [Access checks](tests/alba.test.ts) |
| M8 · Expanded world | Use the map, take paid fares, visit shops, ride the shuttle and run a timed circuit. | [City guide and browser checks](docs/m8/README.md) |
| M9 · Playtesting and polish | Explore a more varied Market, see the reel change hands and measure frame pacing on your device. | [Browser results, player study and physical phone checks](docs/m9/README.md) |

Use the [acceptance matrix](GAME-SYSTEMS.md#acceptance-matrix) for the precise tests. Build the first district before enlarging the map. Measure whether players can tell what their actions changed before investing in more scenery.

## What the footage suggests

I sampled muted portions of Rockstar’s second trailer. Times are approximate. These are observations about composition. Edited footage cannot establish handling, simulation complexity or real-time performance.

| Shot | Visible detail | Experiment in Last Ferry |
|---|---|---|
| [0:22](https://www.youtube.com/watch?v=VQRLujxTm3c&t=22s) | A boat, parked vehicles and puddles give a small yard a specific use. | Place nets drying beside the workshop and stacked luggage beside the ferry. Ask players to identify each stop before adding icons. |
| [0:26](https://www.youtube.com/watch?v=VQRLujxTm3c&t=26s) | The camera follows someone through a dark doorway with daylight beyond. | Frame the van in the lit workshop exit. Shorten the camera arm against walls and blend to chase view on entry. |
| [0:36](https://www.youtube.com/watch?v=VQRLujxTm3c&t=36s) | Overhead lane signs stay visible above varied traffic. | Place an amber arrow before the fork. Test it from behind a tall bus. At 50 km/h, 55 m gives about four seconds to choose. |
| [1:27](https://www.youtube.com/watch?v=VQRLujxTm3c&t=87s) | Workers in reflective clothing are busy along the road at dusk. | Give a dock crew a loading cycle that signals when the ferry will depart. |
| [2:01](https://www.youtube.com/watch?v=VQRLujxTm3c&t=121s) | Rear lamps and warm haze separate a moving vehicle from dark trees. | Start with emissive lamp surfaces, one sun and distance fog. Test brake lights against bright backgrounds too. |

## Where reviewers change the design

[GamesRadar+](https://www.gamesradar.com/games/grand-theft-auto/gta-6-review/) describes tighter streets demanding more precise driving. Keep one van model and vary the roads first. A wide, long quay lets the player carry speed. A short hillside switchback rewards controlled braking. Compare route times and curb strikes on touch and keyboard.

[Creative Bloq](https://www.creativebloq.com/reviews/gta-6-review-holy-sh-t-its-good) describes discoveries prompted by street events and printed material. In M2, put a handwritten market order on the ferry office board. Picking it up unlocks a return delivery. Measure whether players notice it without a notification.

[The Guardian’s reviewer Q&A](https://www.theguardian.com/games/live/2026/nov/18/does-gta-vi-live-up-to-the-hype-our-games-editor-has-played-it-ask-her-anything) describes tension between freedom outdoors and scripted objectives. Track the parcel, destination and ferry clock. Let a player park early and finish on foot. Missing the boat costs the bonus. In M2 the market job opens after any completed delivery. A detour never forces a restart.

## Original first playable proposal

Set the game in a fictional terraced island port. A repair courier must get a replacement projector reel to a departing ferry for an outdoor cinema. Start with a 512 × 512 m district, one workshop, one market, one ferry ramp and two roads around a canal. Make the ferry funnel visible above the roofs from both routes.

1. **Prove movement.** Use TypeScript, Vite, Three.js with WebGPU where verified, a WebGL 2 fallback and Rapier for collision queries. Block out the district in meters. Simulate steering and acceleration at a fixed 60 Hz with interpolated rendering. Reduce steering lock with speed. Give touch users a steering pad, throttle, brake and one contextual action. Map the same actions to keyboard. Only exit the van when stopped and a capsule fits beside it.
2. **Prove the trip.** Start with the reel in the courier’s hands. Transfer cargo atomically on entry and exit. Explain the base pay and bonus before movement. Test both roads, abandoning the van, a blocked exit and reloading mid-delivery.
3. **Add life where players look.** Start with two vehicles, two walkers, a yield point and one dock crew. Test six vehicles in M2. Use a simple queue at junctions. Stop spawning when the next lane is occupied. Tie the ferry horn, ramp state and crew animation to one shared clock. Pause the simulation when the tab is hidden.
4. **Prove the return.** Inspect the poster, save in Explore and reopen offline. Complete a second trip by the other road. Check both workshop stamps and exactly one payment per trip. Keep M1 resident and profile the first district before considering streaming.
5. **Ship a self-contained first district.** Serve over HTTPS with a manifest, standalone display, app icons and a service worker. Precache the shell, physics WASM and playable core. Verify the rest of the district pack before promising offline readiness. Manifest every required URL by build hash. Only offer offline play after checking the whole set. Activate updates between trips. Store versioned saves in IndexedDB separately from disposable assets. If data is evicted, explain what must be downloaded again. See [MDN offline guidance](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation).

## Sculta asset test

[Four-view preview](quay.png) · [Near source](quay.sculta) · [Far source](quay-far.sculta)

| GLB | Bytes | Triangles | Use |
|---|---:|---:|---|
| [Near](quay.glb) | 39,780 | 664 | Raised lettering for close inspection |
| [Far](quay-far.glb) | 7,204 | 76 | Retain silhouette, color and turn arrow |

Both exports passed Sculta 0.4.6 strict checks on every part. The 3.53 m sign exports with height on Y and its front toward +Z. Place the base at ground level. Use a box around the mast for collisions. The 588 triangles in the label account for 89% of the near mesh. Start by hiding the label below 8 projected pixels of letter height and restoring it above 12 to prevent flicker. If both variants are loaded together, share the common geometry. For many destinations, test a texture atlas with legible lettering on a flat panel instead.

Rebuild from the project root using Node and npm.

~~~sh
npx -y sculta-3d@0.4.6 eval --strict --scene --out quay.glb --render quay.png quay.sculta
npx -y sculta-3d@0.4.6 eval --strict --scene --out quay-far.glb quay-far.sculta
~~~

Use Sculta at build time for modular signs, bollards, shop canopies, railings and ferry equipment. Keep wheel pivots separate for vehicles. Use a rigging tool for character animation. Load processed GLBs in the browser. The player needs no Sculta installation.

## Proposed release gates

- At least four of five new testers reach the ferry without a map on their first attempt. Record missed turns and whether the arrow was occluded.
- In a separate unprompted test, observe the first 90 seconds after handoff. Count Replay choices separately. Aim for three of five players who choose Explore to find the poster and explain the result. Do not count someone who was already shown the poster.
- Target 30 fps on a midrange phone and 60 fps on desktop. Log 95th-percentile frame times against 33.3 and 16.7 ms over a ten-minute drive. Repeat after warming the device. Reduce shadows and pixel ratio before cutting navigation cues.
- Aim for at most 10 MB transferred before first control. Measure the complete offline pack separately. Test cold load, airplane-mode relaunch, tab suspension, interrupted updates and save recovery on Android Chrome and iOS Safari.
- Expand only if both routes are viable, repeated laps show stable memory, and an offline trip can be finished and restored. Defer multiplayer, additional districts and dynamic weather until then.
