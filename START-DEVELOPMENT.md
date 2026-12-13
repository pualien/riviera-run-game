# Last Ferry — development kickoff

Act as the lead gameplay engineer, real-time graphics engineer and technical artist for **Last Ferry**, an original third-person open-world driving game delivered as an installable progressive web app. Work directly in the current repository. **Start implementing now.** Carry the first milestone through a production build, browser playtest, visual review and fixes. A plan alone is insufficient.

## Required reading and scope

Read [GAME-SYSTEMS.md](GAME-SYSTEMS.md) and [PLAYER-UX.md](PLAYER-UX.md) in full before coding. The systems guide governs milestone boundaries, gameplay state and acceptance cases. The UX guide governs controls and interface behavior. This prompt governs technical direction and delivery. [README.md](README.md) and the [review decision record](VIDEO-REVIEW.md) explain the research. The world and progression expansion is part of the game design.

Start with M1, including what happens **after** the delivery. Record the later milestones in the project checklist. Work through the selected milestone and verify it before moving on. Unless another milestone is requested, deliver M1 and report any open gates. Leave future assets and dependencies out of the first download.

## What I want to play

At golden hour I walk out of a projector repair shop carrying a film reel. Through the doorway I can see my faded blue delivery van, a glint of sea and the ferry funnel above the roofs. I get in, pull away and choose between a broad waterfront road and a tight shortcut past a hillside market. Amber arrows lead to the quay. I can park short of the ramp, walk the remaining distance and hand over the reel for an island cinema screening.

I choose Explore. On the way back to my van I see a deckhand straighten the cinema poster. The board confirms my reel is aboard. If I missed the boat, it says which sailing will take it. Back at the workshop I have a Waterfront stamp and space for Market. I can set out again, stay by the water or save here and return offline.

Build a compact, believable place where that trip feels good on keyboard and touch. Aim for photographic lighting, credible surfaces, grounded movement and a sense of activity beyond the player. Use the observational research in README.md as inspiration for readability and atmosphere. Invent the town, people, vehicles, brands, interface, narrative and audiovisual assets. Keep the public name Last Ferry regardless of the workspace folder name.

## Start here

1. Read applicable repository instructions, the two research documents above, quay.sculta and quay-far.sculta. Check the current files and Git status if available. Preserve existing work. Verify what actually runs. Do not initialize a nested project.
2. Use the installed Sculta skill. Check for the four MCP tools. If unavailable, use the npm CLI shown below. Use the imagegen skill for original art direction and Playwright for browser verification when available. Announce skills as required. Check installed tool versions and current upstream documentation before choosing compatible dependencies. Use one package manager and commit a lockfile to the working files. Do not publish, push, change global settings, install global toolchains, incur external charges or buy assets.
3. Keep a short checklist in docs/progress.md. Record decisions, measured results, known limitations and the next concrete task. Give me brief updates after meaningful results. Make reversible decisions independently. If one tool fails, continue independent work and use a reasonable fallback. Stop for a decision only when genuinely blocked.
4. First prove a controllable route with simple geometry. In the same milestone, finish one representative 200 m boulevard to the highest practical quality and revisit it after measuring performance. Do not spend the entire session on infrastructure, concept images or a menu.

## Definition of the first playable build

- One continuous district within roughly 512 × 512 m, one detailed van, one animated courier, one accessible workshop, a market fork, a harbor ramp and one complete delivery. No loading screen between walking and driving. Use simple façades beyond the accessible spaces. Keep the game playable after finishing.
- Target a 2–4 minute first visit including exploration. Measure the actual trip. A 200 m road at 40 km/h takes only 18 seconds, so use the street layout, stops and choices to give the trip character. Avoid padding the journey with forced waits.
- Show the street immediately behind a minimal start control that unlocks sound. Start the bonus clock on the first intentional movement or valid gameplay interaction. Show a short contextual control hint. Give the player an obvious first action within five seconds. No marketing page, dashboard or permanent debug overlay.
- Keep both routes, responsive controls, the benchmark street, the changed poster, earned stamps, manual save, offline Continue and Replay. If constrained, reduce decorative variety and expensive visual effects first.

### Playable milestones

| Build | Demonstration to record | Verification |
|---|---|---|
| M1 · First playable | Deliver late, discover the updated poster, save in Explore and reopen offline. Replay via the other road and show both stamps. | A1–A14 and the M1 UX checks |
| M1+ · Harbor realism | Revisit the workshop and both roads in daylight, after rain and at dusk. Keep both choices readable at speed. | [Matched cameras and video](docs/m1-plus/README.md), lighting, desktop pacing, touch and offline regressions. Track remaining realism gaps separately. |
| M1++ · Street life | Pick up and drop off a passenger, meet riders at the fork and see aircraft above the waterfront. | [Road checks](docs/m1-pp/road/road-life.json), traffic contacts, cargo protection and both driving routes. |
| M2 · District life | Carry Lina’s program card, see her name on the poster, bring back a crate, restore the workshop sign and return to a changed street. Also test declining the favor. | B1–B7 plus regression tests for M1 |
| M3 · Harbor expansion | Visit the beach by shuttle, swim, take a repeat contract, reopen the boathouse and fund a screening. Test the public spaces before any purchase. | C2–C5 plus prior tests. Add C1 if streaming is trialed. |
| M4–M8 · Porto Alba | See the [city guide](docs/m8/README.md) for the five solo milestones. | City tests, harbor regression and offline reload |
| M9 · Playtesting and polish | Record first visits, compare visual changes and resume harbor and city trips offline on physical phones. | [M9 checklist](docs/m9/README.md) including ten-minute desktop, iOS and Android runs and the co-op decision. |
| Optional co-op | Only after a separate decision, finish a shared delivery when one player disconnects. | D1 and offline solo regression |

## Technology and boundaries

Use Vite, strict TypeScript, Three.js, Rapier 3D WASM, a small HTML/CSS HUD, Web Audio and IndexedDB. Prefer a small number of cohesive modules for rendering, simulation, input, mission state, persistence and UI. No backend is needed. Use SI units, Y up in the game and a documented vehicle forward axis. Keep the simulation independent of the renderer.

Prefer a tested WebGPU path on compatible hardware with a working WebGL 2 fallback. Validate actual renderer initialization and drawing a frame. A capability flag alone is insufficient. Verify the chosen Three.js version’s fallback and material support. Prefer shared materials and lighting. If WebGPU or a postprocessing pass blocks progress, ship the verified WebGL 2 path first and document the gap. Provide a way to force the fallback for testing. Handle unsupported graphics devices with a useful message.

Use a fixed 1/60 s simulation step, bounded catch-up and interpolated rendering. Pause on lost visibility, clear held inputs, reset accumulated time on resume and suspend audio. Keep mission time tied to active play. Avoid per-frame object churn. Dispose of GPU, audio and physics resources when replacing a scene. Start with one resident district. Add streaming only if measurements justify it.

## Gameplay specification

### Streets and wayfinding

Draw an original road layout before detailing it. Give the two routes a common origin, an early fork and a shared final approach. The longer route follows the sea with gentle bends. The shorter route climbs between stalls and requires braking. Maintain vehicle clearance, reasonable slopes, curb ramps and smooth transitions at intersections. Keep the ferry funnel visible from distinct decision points. Place advance signs roughly four seconds before a turn at the intended approach speed. Verify from the chase camera with another vehicle ahead. Use a consistent symbol and arrow as well as color. Offer optional guidance if the player gets lost.

### Player and vehicle

- On foot use a collision capsule, ground checks, slope limits, walk/run animation blended by actual speed and a camera that avoids walls. Start around 1.6 m/s walking and 4.5 m/s running. Align feet to the ground. Keep a temporary proxy only while sourcing or building an original or appropriately licensed rig. Disclose any remaining placeholder.
- Enter within about 2 m of the door at less than 0.5 m/s. Transfer the reel and input authority exactly once. Blend the camera over roughly 0.4 seconds. Allow exit below 0.1 m/s and test both sides for capsule clearance and safe ground. If neither works, stay inside and explain why. Prevent key repeat from immediately reversing the action.
- Start with a 4.5 m van, 2.7 m wheelbase, about 35° maximum low-speed steering and a 70 km/h speed cap. Tune against the streets. Use a stable vehicle controller with ground contact, suspension, braking, reverse, lateral grip and speed-dependent steering. Drive wheel rotation from travel distance. Show front wheel steering, suspension travel and brake lamps. Keep the chassis collider simple. Include safe recovery to the last clear road position when overturned or stuck.
- Start the chase camera about 5 m behind and 2.2 m above the vehicle, with a damped look-ahead target and 55° vertical field of view. Sweep against obstacles, compress quickly and return gradually. Keep the horizon stable. Provide reduced motion that disables shake and speed-related FOV changes.
- Keyboard defaults are WASD or arrows, Shift to run, E to interact, Space to brake firmly, R to recover and Escape to pause. Mouse drag or touch drag controls the camera. Touch provides a left steering or walking pad, right throttle and brake, context action, pause and recovery. Support simultaneous touches, pointer cancellation, 48 CSS px minimum targets and safe-area insets. Keep browser scrolling disabled only on the play surface. Show speed in km/h while driving.

### Mission and street life

Start with the courier holding the reel. Transfer it exactly once on entering or leaving the van. Permit walking the entire route. Before movement explain the 100-credit delivery and 25-credit early bonus. Use the deadline calibration and land-side handoff rules in the systems guide. Late delivery earns the base amount without waiting. The outcome drives the receipt, poster, route record and replay state. Check that revisiting the van after delivery never recreates cargo.

Start with two moving vehicles, a pedestrian pair and one crew loading the ferry. Use simple lane paths, following distance, junction yielding and occupied-spawn checks. In M2 grow to six vehicles if profiling allows. Tie crew, horn and departure display to the trip clock until handoff. Layer engine pitch, rolling noise, sea ambience and a distant horn. Use original synthesis or cleared audio, a mute control and no autoplay before interaction.

Save a versioned snapshot on stable transitions, pause, Save now and the periodic interval in the systems guide. Separate profile achievements from trip choices. Restore the current phase, poses, safe anchors, both clocks and committed receipt. On storage failure keep the current run playable, explain what remains unsaved and offer retry. Verify that a replay starts with an awaiting poster and retains both earned stamps.

## Photorealism workflow

### Generate three specific reference images

Use image generation early, in parallel with independent implementation where practical. Save original references under docs/art-direction/ outside the shipped app. Label them **concept reference**. Keep the same architecture, road direction, vehicle proportions and sun position by using the first image as a visual reference for the others where supported. If image generation is unavailable, save the prompts and continue implementing. Expand to a larger visual bible only after this scene works.

**A — Driving benchmark.** Generate a 16:9 realistic gameplay camera reference of a fictional terraced ferry port built from pale limestone, faded mineral plaster and dark green metal shutters. A worn unbranded petrol-blue compact delivery van occupies the lower central quarter of the frame. Camera 5 m behind the van, 2.2 m above asphalt, level horizon, 55° vertical field of view. Sea to the right, market lane rising to the left, orange ferry funnel visible beyond rooftops. Low late-afternoon sun from front left, long coherent shadows, restrained highlights, salt-stained railings, uneven repaired asphalt, faded lane paint and readable amber right arrow on a teal sign. Natural colors, realistic scale and clear depth. No UI, logos, text overlays, exaggerated bloom, motion blur or cinematic letterboxing.

**B — Walking benchmark.** Same port, van and light. Third-person view from inside a shaded repair shop looking out through an open door. Courier in a rust-colored work jacket with a small film canister. Show how soft reflected light reveals interior tools without washing out the bright street. Realistic walking eye line, plausible human proportions and strong contact shadows.

**C — Wet-weather benchmark.** Match A’s camera and geometry exactly as closely as possible just after a short shower. Show irregular damp patches, dry islands under awnings, shallow puddles only in depressions, subdued reflections and readable tail lamps. Preserve surface texture. Avoid a uniformly mirrored road.

### Translate the references into renderable assets

- Establish scale, perspective, silhouettes and shadow direction first. Then tune physically based materials, indirect light, reflections, atmosphere and exposure in that order. Use consistent color management. Treat base color and emissive maps as color data and roughness, metallic, AO and normal maps as linear data. Avoid baked directional highlights in albedo. Use one tone-mapping step.
- Give the hero street at least three distinct façades with recessed windows, trim, drainpipes, awnings and signs of use. Vary plaster, curb wear, road repairs and wall-base staining. Add small bevels where highlights matter. Break texture repetition with decals, masks and variation. Keep high-frequency details near the player. Source original or suitably licensed assets and record URL, author, license, attribution and modifications in docs/assets.md.
- For generated texture sources request perpendicular, evenly lit, tileable material studies without perspective or shadows. Check repetition on a large plane. Create and validate separate material maps. A single generated photo does not establish true surface normals, depth or roughness.
- Start with one shadow-casting sun, a sky environment, indirect fill, local contact shading and distance haze. Ground the tires and feet. Use controlled reflections on van paint, glass and water. Animate the sea with layered waves and shoreline detail. Make wetness an adjustable material parameter. Add a dry/wet toggle and golden-hour/dusk presets before attempting continuous weather. Keep costly reflections, volumetrics and shadow cascades optional and measured.
- Never present a generated image as a gameplay screenshot. Keep the traversable street, vehicle, people and lighting genuinely three-dimensional. Compare actual screenshots to A, B and C at fixed poses. For each comparison note the three largest visible differences, fix the highest-impact feasible issue and capture again. Check moving footage for shimmer, texture swimming, clipping, abrupt LOD changes and unstable exposure.

## Sculta production pipeline

Use Sculta at build time. Keep editable sources and generated GLBs. No modeling runtime or remote model generation during gameplay. Start from the existing sign pair. Use meters, named parts, consistent pivots, strict checks and simple separate collision shapes. Keep wheel and door pivots independent. Use an appropriate rigging tool for animated characters.

| Build | Original Sculta assets | Runtime behavior |
|---|---|---|
| M1 | Reel case, ferry board with a replaceable poster face, handcart and mooring fittings | Attach the case to the correct socket. Render status text from the receipt, keep a legible HTML reading view, and retain the board silhouette at distance. |
| M1+ | Cloud panorama, van and courier revisions, storefronts, residents, palms and headlands | Verify wet reflections and dry asphalt together. Check the same route at dusk, the reduced graphics tier and motion of moored boats. |
| M1++ | Scooter and rider, two aircraft, pickup stops, luggage and oak branches | Check lean, propellers, contact, passenger boarding and clear stopping space. |
| M2 | Modular café seating, market crate and marquee with separate frame and letter modules | Toggle repaired parts on purchase. Reuse geometry for previews. Change the lit material at dusk and show a readable daytime repair. |
| M3 | Shop fittings, dock ladder, boathouse bays, shuttle shelter and screen frame | Keep clearances, exits and interaction anchors consistent between detail levels and restoration stages. |

Verify each export in the browser at player height, from the chase camera and in close-up. Lock camera, exposure, seed and sun while comparing variants. Check pivots, normals, UVs and scale before adjusting materials. Drive past in both directions. Check that a detail swap never changes collision or removes an actionable cue. Record triangles, draw calls, estimated resident texture bytes including mipmaps, and frame-time changes alongside download bytes. Capture the same camera before and after each persistent upgrade.

Verify the root models before changing their paths. These are the known commands.

~~~sh
npx -y sculta-3d@0.4.6 eval --strict --scene --out quay.glb --render quay.png quay.sculta
npx -y sculta-3d@0.4.6 eval --strict --scene --out quay-far.glb quay-far.sculta
~~~

The current near sign measures 664 triangles and 39,780 bytes, the far sign 76 triangles and 7,204 bytes. Check GLB orientation and dimensions after import. Sculta authors Z up and the existing export already has height on Y. Avoid applying the conversion twice. Keep the amber arrow visible. Initially hide raised lettering below 8 projected pixels and restore above 12. Verify legibility while driving. Instance repeated parts by material. Measure draw calls as well as triangle count. Add a reproducible asset build command and an inventory reporting file size, triangles and materials. Keep generated references and unused source files out of the production cache.

## PWA, performance and verification

Provide a web app manifest, original 192 and 512 px icons, a maskable icon, standalone display, responsive landscape controls and a usable portrait layout. Use HTTPS in deployment and localhost for development. Register a production service worker. Precache the application shell and dependencies needed for initial play, including WASM. Load remaining first-district assets behind an explicit download indicator. Mark offline readiness only after verifying the complete versioned pack. Never rely on third-party CDNs for required files. Keep the previous working build available until its replacement is complete. Apply updates between trips. Handle missing cache entries and quota failures with a recovery path.

Use these as **targets to measure**, never as claimed results.

| Metric | Initial target | How to check |
|---|---|---|
| Cold transfer before control | ≤10 MB compressed | Empty browser cache, count all transferred files until input affects play |
| Mobile | 30 fps, p95 frame interval ≤33.3 ms | Ten-minute mixed route on a named midrange phone |
| Desktop | 60 fps, p95 frame interval ≤16.7 ms | Same route at 1920 × 1080 on named hardware |
| Offline | One complete trip after relaunch | Wait for readiness, close the page, disable network, reopen and deliver |
| Wayfinding | Four of five new players arrive unaided | Record actual sessions when available. Automated tests cannot certify this |

Use adaptive render scale, capped pixel ratio, geometry instancing, mipmaps, compressed textures and visibility culling where useful. Reduce shadow resolution, reflections and distant detail before sacrificing road cues or control response. Record offline pack bytes separately. Include optional diagnostics for renderer, frame times, draw calls, triangles and active actors. Do not claim real-device results from emulation or software rendering.

Provide a deterministic test mode with a fixed seed, clock, camera bookmarks and safe state reset. Test the production preview as well as development mode. Use unit tests for mission transitions, reward idempotence, timer pause, save/restore, safe exit and sign LOD hysteresis. Use browser tests for startup, walking, entering, steering, braking, exiting, handoff, replay, reload, touch input and offline relaunch. Complete at least one route with normal controls. Use explicit test fixtures for edge cases only. Check both routes, blocked exits, missed departure, resize, background/resume, graphics fallback, console errors and failed requests. Investigate failures and rerun affected tests.

Use the [acceptance matrix](GAME-SYSTEMS.md#acceptance-matrix) and [UX checks](PLAYER-UX.md#acceptance-checks) for the selected milestone. Record pass, fail or untested with evidence for each. For M1, include both poster outcomes, the physics comparison and a save restored in Explore. Keep the 90-second discovery task separate from prompted checks. Automated screenshots do not establish whether people noticed the board. Report incomplete gates separately from working features.

## Handoff

Provide npm scripts for dev, build, preview, typecheck, test, test:e2e and assets:build. Document prerequisites, precise commands and controls without replacing the existing research. Keep the playable preview running locally when possible and give me its URL. Save genuine screenshots of the three benchmark views and a short gameplay recording if supported. Link the playable build and screenshots first in your response. Summarize what works, exact tests run, measured figures, untested devices, remaining placeholders and the single most valuable next improvement. Clearly distinguish delivered functionality from plans. M1 requires a complete trip, visible consequences in Explore, offline Continue and a second run with prior progress intact.
