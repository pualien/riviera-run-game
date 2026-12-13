# Imperia visual development

## Calata Cuneo

The first pass covers the 308 m waterfront apron. Check the Lampo against the arcades in daylight, then turn on showers and dusk and walk up to the trattoria. Look for tire contact, reflections across the shoulders of the car, changes in shutter positions, and separate displays behind neighboring arches. The scene uses existing local scans and procedural geometry. The façades and shop interiors are interpretations of Imperia.

The Ultra street lighting bake now affects the quay apron and instanced masonry. The water reads the sky's cloud and night values. The rest of the city shares the new coupé skin, tree shapes, atmospheric falloff and vehicle finishes. The café conversation poses respect reduced motion.

## Architecture milestone

Five adjoining façades span about 44 m between the bakery and the eastern end of the ochre house. The recessed windows, stepped cornices, balcony rails, service cables, laundry and sloping blinds draw on the Papalini and Frisina photos listed in [the project credits](../public/imperia-credits.txt). The interiors are original interpretations. The bakery and trattoria occupy six glazed bays across 23 m. They are visible through glass and do not support entry. Both rooms use batched geometry and simulated pendant lighting. Other shopfronts retain the virtual rooms.

The matched Ultra quay view on an Apple M1 Pro went from 368 to 378 draw calls and 1,854,401 to 1,901,471 triangles, with 188 textures in both runs. Median warm render/readback time was 14.8 ms before and 13.8 ms after. This short stationary sample cannot establish a speedup.

Run `node tests/arcade.mjs` against the preview below for close views, a walk past both businesses, the upper façades and the boat approach. Captures go to `output/playwright/arcade`.

## Lampo milestone

The original procedural coupé now has curved bonnet and boot panels, an open cabin with gauges, upholstery, belts and speaker grilles, separate lens covers and independent wheel travel over sampled road heights. The brake lights use braking input. The workshop's west bay displays the Lampo with its saved damage, including broken glass, and updates after a repair.

Rain activates the wipers when driving outside shelter. Reduced motion parks the blades. Wet glass uses an approximate swept area. Ultra uses separate crops of one rear camera for both mirrors within 6 m when viewed from behind. The shared camera updates every six simulation ticks. The standard chase view uses the silver backings. This limits rendering cost but cannot reproduce independent optical perspectives. Other modes use the static mirror backing.

On the M1 Pro the parked Ultra test measured 21.6–22.2 ms with the mirrors enabled in the chase view and 14.4 ms with the 6 m cutoff. The separate rainy close-up with advancing simulation and active mirrors measured 25–25.2 ms median and 32.6–35 ms at the 95th percentile. These are brief synchronized readback tests.

Run `node tests/lampo.mjs` against the local preview. The check captures turning and braking in rain, close views from both ends, and the same workshop view before and after a paid repair. Outputs are in `output/playwright/lampo`.

## People and street life milestone

Fourteen promenade walkers have distinct outfits, facial proportions, hair and builds on the shared courier skeleton. The district draws from the same wardrobe. The café reuses four pairs across distant tables, with a stable seat assignment for each table. Nearby patrons blink, trade gestures and keep a hand over their cup. A dockworker lifts a tray between stacks of crates at the sorting bench. Both hands follow the handles through the procedural lift. Reduced motion holds the work and conversation poses still.

The walk uses shoulder, elbow, thigh and knee angles from CMU trial 07_01. The game controls distance, stance and sole placement. Paired trials 18_08 and 19_08 drive the seated gestures and head movement. To regenerate the compact motion data, extract the three corresponding BVH files from the [CMU BVH archive](https://github.com/Shriinivas/cmubvh) and run `node scripts/quay-motion.mjs 07_01.bvh 18_08.bvh 19_08.bvh` with their paths in that order. Credits are in `public/imperia-credits.txt`.

Run `node tests/residents.mjs` against the local preview. It captures the same café before and after a walk, the tray at rest and in motion, and samples 41 positions around the delivery loop. The unit tests check hand placement, shoe height on flat ground, outfit uniqueness and clearance past the bench. Separate character meshes, independent clothing simulation and continuous on-device performance measurements remain future work.

## Materials milestone

The 308 m quay rises 14 mm at the centre and drops up to 10 mm in two drainage channels. Grates repeat every 18 m. Geometry defines the road profile, while shaders draw the grate slots and model retention near repairs, gutters and tire tracks. City streets use the same asphalt scale and add sealed repair patches. Plaster repeats every 2.23 m and stone every 2 m. Wall streaks, salt marks and damp areas use the existing scans. Wind ripples on the beach use a 19 cm wavelength with filtered normals that fade at distance.

With both showers and wet weather off, visible moisture dissipates over 36 seconds of simulation time. This is an artistic approximation. Driving grip still follows the gameplay weather setting, and collision surfaces remain unchanged. The drying state resets on reload.

Run `node tests/materials.mjs` to capture dry weather, showers, partial drying and the return to dry weather at the quay, trattoria, shore and Piazza Dante. The sun angle stays fixed. Clouds, exposure, waves and passersby can change. Check `output/playwright/materials`.

The stationary Ultra sample on an Apple M1 Pro kept 393 draw calls and 197 textures. The profile added 2,310 triangles. Median warm render/readback time moved from 15.7 to 16.4 ms in single runs. Continuous driving and physical phone performance remain unmeasured.

## Vegetation milestone

The Torrazza approach mixes low, forked olives with taller maritime pines around the grove. The café pots alternate olive foliage and pink bougainvillea. A shared travelling gust bends foliage, grass and the existing feather palms. The same motion drives the tree shadow pass. Reduced motion freezes the breeze. Species placement is an artistic interpretation of mapped trees and terrain cover.

The crowns use curved, alpha-tested clusters of procedurally drawn leaves. Secondary clusters shrink between 36 and 68 m. Beyond 72 m from every plant in a batch, the renderer uses the primary clusters and simpler trunks. Grass recedes between 56 and 93 m. The existing palm fronds retain their own distance models.

Run `node tests/vegetation.mjs` against the preview for the grove, the planters and a promenade approach. The test visits the hills between two passes, switches on reduced motion and captures a portrait viewport. Check `output/playwright/vegetation`. The two warm passes ended with 312 geometries and 201 textures each in Chrome on an M1 Pro. The stationary Ultra quay check moved from 393 to 397 draw calls, 197 to 199 textures and 1,920,927 to 1,934,799 triangles. Median render/readback time was 16.4 ms before and 16.3 ms after. This small difference does not establish a performance improvement. Physical phone performance remains unmeasured.

## Light and camera milestone

Enable **Automatic time and weather** in Imperia settings for the continuous east-to-west sun, changes in sky colour and the evening light transition. The manual day and dusk views stay fixed. The game clock is artistic. Weather changes with the hour, including a shower at noon.

Ultra interpolates two street irradiance fields baked over 32 directions. Run `python scripts/imperia-bounce.py` with NumPy, SciPy and Rasterio to regenerate the 2048 × 4096 RGBA atlas. It occupies 32 MiB on the GPU. The two shadow maps cover 54 and 168 metres with an overlap at the boundary. The outer map is cached for up to 140 ms of game time with earlier refreshes for camera and sun movement. A seven-sample cloud layer adds depth above the photographed sky. The car reflection probe captures one face per frame during local updates and refreshes the whole cube on arrival or weather changes.

Temporal filtering uses an eight-position subpixel sequence and two half-float history buffers, together about 32 MiB at 1920 × 1080. Depth rejection and neighbourhood clipping limit trails. There are no independent motion vectors for moving bodies. Reflections, waves and sky skip accumulation. Reduced motion disables jitter and adaptive exposure and holds clouds still. Standard graphics retain a single shadow map and spatial antialiasing on the postprocessed path.

Run `node tests/lighting.mjs`, `node tests/ultra.mjs` and `node tests/lampo.mjs` separately. The lighting check samples the quay through the day, then drives from Calata Cuneo into Via Andrea Doria. Inspect `output/playwright/lighting`. In Chrome on an M1 Pro, the stationary Ultra median render/readback time rose from 16.3 to 17.6 ms. These stationary samples reuse the outer shadow map. The Lampo close-up over 60 advancing frames measured 19.5 ms median and 22.1 ms p95. Sustained driving and physical phone performance need separate measurement.

## Sea and water milestone

Three offshore wave trains grow with wind and exposure, on top of two small harbour swells. Hulls, swimmers, buoys and wakes sample the same linearly filtered shore field as the surface shader. Raised crests and breaking foam follow a 2 MiB mask generated from sandy edges that meet the sea. The beach wash follows the incoming wave phase. Spray leaves the moving hull in world space, driven by speed, steering and bow rise. Reduced motion removes spray and camera pitch and heave while the boat keeps following the surface.

The hull response uses five waterline samples with damped pitch and roll. The game still uses its existing steering, speed and shoreline collision rules. The waves are procedural and the steering model does not simulate hydrodynamic forces. In a 60-second stationary simulation, root-mean-square vertical displacement at maximum wind was 5.9 cm in the Calata Cuneo harbour and 30.5 cm offshore. The open-water sample at zero wind was 16.6 cm. These figures describe the game model.

Run `node tests/sea.mjs` to compare sandy beach wash, sheltered water, clear and rainy offshore turns, reduced motion and four vessels in `output/playwright/sea`. In Chrome on an M1 Pro, the Ultra stationary quay median measured 17.5 ms compared with 17.6 ms previously, with one additional texture. The stationary view excludes active bow spray. The 30 advancing offshore samples in rain measured 11.6 ms median and 13.9 ms p95 including render and readback. Sustained performance on a physical phone remains unverified.

## Streaming and rollout milestone

The 25 active 192 m cells exchange one outer cell per rendered frame during normal driving. A 12 m margin prevents a reversing car from repeatedly triggering the same work. Jumps that would leave a hole in the central nine load the destination immediately. The skyline keeps distant buildings visible until their real cells arrive. Fittings such as railings and drainpipes drop out beyond 180 m on desktop and 110 m on touch, measured from the nearest cell edge, with a 16 m transition margin. Structural supports remain visible.

Calata Cuneo now has nine individually detailed façades. Three more houses west of the bakery and one to the east carry new combinations of ironwork, trim, laundry and shades. Check the west and east views in `node tests/arcade.mjs`.

The ground budget includes 25 RGBA8 maps with mipmaps and 25 single-channel pavement light fields. The upper estimate is 75.2 MiB on desktop and 33.6 MiB on touch, down from 75.2 MiB on both. The two large façade photos now use 2560 × 1920 each, saving roughly 31 MiB when both are resident with mipmaps. These figures exclude render targets, geometry, other textures and CPU copies.

The production pack shrank from 66,996,070 to 32,737,812 bytes. Run `npm run assets:streaming` with cwebp installed to regenerate the six vehicle sheets and nine architecture textures from the originals in `assets/vehicles` and `assets/architecture`. The combined WebP budget is 7 MiB. The game loads the sanctuary textures at display resolution and the Calata crop keeps its original UV coordinates.

### Route check

Run `node tests/streaming.mjs` against a production preview. It samples 256 frames in a scripted 512 m out-and-back camera drive in 2 m steps, then repeats twice to check warmed resources. The car is repositioned each frame to isolate scenery streaming. The test records frame intervals, WebGL 2D texture upload calls, resource bytes and Three.js resource counts in `output/playwright/streaming`. Ready time is measured from navigation through the first successful readiness check. Measurements include local server and browser variability. A single longest frame is especially sensitive to unrelated stalls.

Chrome on the same Mac, fresh contexts on localhost, before and after this change. Touch uses an emulated 844 × 390 viewport at 2× with the low tier.

| Tier | Ready (ms) | Resource MB | Median / p95 / max (ms) | Uploads on route incl. settling | Textures / geometries after first return |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ultra before | 1966 | 45.92 | 16.7 / 17.3 / 106.4 | 6080 | 214 / 357 |
| Ultra after | 1693 | 28.58 | 16.7 / 18.2 / 36.3 | 6078 | 212 / 356 |
| Touch before | 2012 | 43.44 | 16.7 / 18.5 / 277.0 | 3057 | 139 / 229 |
| Touch after | 1431 | 26.11 | 16.7 / 18.2 / 51.5 | 3057 | 139 / 233 |

The median held steady. Peak upload calls per frame fell from 48 to 46 on Ultra and 20 to 17 on touch. Desktop p95 increased by 0.9 ms. Ultra returned with 213 textures and 356 geometries on both subsequent trips. Touch returned with 145 / 240 and then 147 / 243. Those counts include content first rendered as the simulation advances. Longer runs on hardware are needed to check whether touch memory settles.

## Piazza Dante milestone

The three long arcade fronts around the fountain now follow their surveyed footprints, about 116 m in total. Each shop threshold and pier uses the street elevation beneath it. The upper cornices and arch spring lines stay level. The twenty-four shop names and displays, three residential entrances, finishes and upper windows are artistic interpretations. The remaining façades still use the photo and survey system.

The window shader samples local light probes and varies dusk lighting by room. Each frontage owns a single 512 × 768 lettering atlas with mipmaps, about 6 MiB combined. Cell eviction disposes the labels and their textures. At 100 m the signs disappear. Desktop drops individual shutter slats beyond 62 m from each façade midpoint. Touch uses solid shutters and fewer objects on the shelves throughout.

Run `node tests/dante.mjs` against the preview for west, east and north views, close displays, dusk and a return after unloading the square. Check `output/playwright/dante`. Tests also verify that each façade replaces one mapped edge, that all 30 piers block movement and that each archway centre stays open.

Matched west view, Chrome on Apple M1 Pro, 30 warm render and readback samples on the development server. Times are medians, with no simulation of phone GPU speed.

| Tier | Draw calls before → after | Triangles before → after | Textures before → after | Time before → after |
| --- | ---: | ---: | ---: | ---: |
| Desktop Ultra | 202 → 204 | 1,039,553 → 1,088,909 | 134 → 137 | 14.2 → 14.9 ms |
| Touch emulation | 227 → 229 | 1,076,455 → 1,114,787 | 100 → 103 | 6.4 → 7.3 ms |

## Porto Maurizio milestone

Via Parasio and the pedestrian approach to Borgo Parasio now have twelve modelled residential façades covering 133 m of mapped edges. The buildings retain their footprint and roof height. The limewash, woodwork, window spacing, awnings and household details are artistic interpretations. Entrances follow the local elevation. Laundry hangs from wall brackets, with folds modelled into the static fabric. Flower boxes and terracotta planters use the shared wind-driven foliage.

The main mesh keeps its recessed upper windows, balconies and shutters at distance. A shorter draw range omits the drying racks, shutter details and intercom buttons beyond 65 m on desktop or 38 m on touch, with 6 m of hysteresis. Touch also skips individual upper shutter slats. A unit test checks every bay against the mapped interior and the open street.

Run `node tests/parasio.mjs` for matching views on both tiers, including dusk, the reverse approach and a return from Piazza Dante. Check `output/playwright/parasio`. The Via Parasio view on an M1 Pro in Chrome gave these results on the development server. Times are medians of 30 stationary render and readback samples after five warm-up frames.

| Tier | Draw calls before → after | Triangles before → after | Textures before → after | Time before → after |
| --- | ---: | ---: | ---: | ---: |
| Desktop Ultra | 341 → 371 | 1,558,349 → 1,659,963 | 142 → 145 | 15.2 → 16.3 ms |
| Touch emulation | 334 → 364 | 1,273,979 → 1,321,905 | 107 → 110 | 7.0 → 7.3 ms |

The production package grew by 5,439 bytes to 32,748,709 bytes. The fixed camera results leave little room in a 16.7 ms desktop frame. Profile the moving approach and the cost of the new foliage and façade draws before adding more streets.

## Street surfaces and drainage milestone

Via Parasio now has staggered stone sidewalks aligned to the surveyed bends. The pedestrian route through Borgo Parasio keeps its cobbled centre, bordered by worn stone channels. The shader varies joint depth, chipped corners, iron slots and edge staining in world space. Wet surfaces retain more water at joints and less at inlets. This is a material effect using the existing drying clock. Grate positions and paving patterns are interpretations, and water does not flow between cells.

The terrain canvas stores the building contact mask in its existing alpha channel. This keeps road and paving classifications in RGB and avoids another texture lookup. All mapped curbs now use the same triangular interpolation as the visible terrain. Doorsteps in Parasio and Piazza Dante use that elevation too. The new façades show a sloped damp line, flaking limewash and rain streaks while their windows retain separate glass shading.

Run `node tests/paving.mjs` to capture dry and wet views, the slope, drains, dusk, Piazza Dante and the return to the pedestrian lane. The outputs are in `output/playwright/paving`. The lane camera looks along the garden walls from (380, 2922). On the M1 Pro in Chrome the development baseline and production check used the same camera and 30 warm render/readback samples. Small timing differences are within run-to-run variation.

| Tier | Draw calls | Triangles | Textures | Median before → after |
| --- | ---: | ---: | ---: | ---: |
| Desktop Ultra | 352 | 1,592,682 | 141 | 17.0 → 17.1 ms |
| Touch emulation | 356 | 1,420,242 | 105 | 7.6 → 7.5 ms |

The draw calls, triangle counts and texture counts held steady in both views. The production pack grew by 7,080 bytes to 32,755,789 bytes. `tests/streetPaving.test.ts` compares the ground calculation to Three.js ray intersections, including negative world coordinates and both sides of streaming boundaries.

The production waterfront replay recorded median / p95 / maximum frame intervals of 16.7 / 18.4 / 37.5 ms on desktop Ultra and 16.7 / 17.3 / 51.0 ms in touch emulation. Desktop stayed at 213 textures and 357 geometries on the last two returns. Touch rose from 145 / 240 to 147 / 243 over those returns. A longer run on a physical phone is still pending.

## Parasio driving performance milestone

Street details reuse complete façade transforms and colours from the previous four-metre refresh, in the new distance order. Partially built façades remain eligible for a full rebuild. Uploads cover the active instances. The paving, foliage and near-detail limits are unchanged.

Street and quay crowds switch from 24,140 to 5,995 triangles beyond 22 m from the player and back inside 18 m. A shared index list keeps the original wardrobe vertices, rig and blink targets. The player retains the full mesh. Regenerate the list with `node scripts/people-lod.mjs` after changing the courier rig, or use `npm run assets:build` for the whole set.

Run `RUN=after node tests/pacing.mjs` against a production preview. Set `BASE_URL` to change the origin. For a pre-optimization preview, use `BASELINE=1 RUN=before` to skip the new geometry budgets. The script records samples and return views under `output/playwright/pacing/<run>`. Each weather pass has 286 measured frames across both directions, after 18 warm-up ticks per heading. The script places the car roughly every half metre in its lane and clears traffic within 5.4 m to avoid collisions. Submission time covers one simulation and render call. Frame intervals come from animation callbacks and include display scheduling.

Two paired Chrome replays compared production build `e99de34` with this change. Each timing pair shows runs one and two in milliseconds. Median frame intervals stayed within 16.6–16.7 ms.

| View | Frame p95 before → after | Submission p95 before → after | Median triangles before → after | Median draws |
| --- | --- | --- | ---: | ---: |
| Ultra dry | 17.2 / 16.8 → 18.3 / 17.9 | 6.0 / 6.1 → 5.5 / 5.5 | 1,680,204 → 1,496,240 | 340 |
| Ultra wet | 16.8 / 16.8 → 18.2 / 17.9 | 5.7 / 5.6 → 4.9 / 4.9 | 1,569,495 → 1,424,271 | 329 |
| Touch dry | 18.1 / 18.3 → 16.9 / 17.4 | 3.9 / 3.8 → 3.7 / 3.8 | 1,278,449 → 1,170,847 | 324 |
| Touch wet | 18.2 / 18.1 → 16.8 / 16.8 | 3.8 / 3.8 → 3.5 / 3.5 | 1,222,069 → 1,120,706 | 318 |

On touch, the first dry return previously compiled both traffic signal programs and uploaded the Civezza retaining wall together. Preparing them on scene entry moved this cost to startup. The affected frame took 25.6 / 24.8 ms before and 16.6 / 16.7 ms after. Desktop p95 frame intervals rose by 1.1–1.4 ms despite lower submission costs. This test establishes rendering headroom and the local hitch reduction. Physical-device performance remains open.

The four paired return images showed differences confined to distant figures, with the wet touch image identical. The offline pack grew 37,432 bytes to 32,793,221. At the final wet return, Chrome reported 283 geometries and 181 textures on Ultra (+6 each), 252 and 151 on touch (+4 each).

## Remaining production work

| Area | Next visible result | Check |
| --- | --- | --- |
| Physical phone and wider rollout | Check ground markings, distant geometry and frame pacing on the quay, at Piazza Dante and in Parasio. | Replay on a physical Android phone with a fresh test origin. Record device and browser, frame intervals, uploads and memory over longer sessions. |

For a connected test phone with Chrome debugging already forwarded to a local port, use `PHONE_CDP=http://127.0.0.1:9222 BASE_URL=http://127.0.0.1:4173 node tests/streaming.mjs` with the preview port reverse-forwarded to the phone. This uses a new tab in the phone's existing Chrome profile. Use a dedicated test origin with no saved game. Only the desktop and touch-emulation paths have been verified.

## Repeating the checks

Run `npm test` and `npm run build`, then serve with `npm run preview`. With the preview on port 4173 run `node tests/ultra.mjs`, `node tests/coastal.mjs` and `node tests/realism.mjs` separately. Set BASE_URL for a different port. Save the original images outside each suite's output directory before comparing revisions. The Ultra check measures 30 warm render/readback samples at a stationary camera. It does not measure continuous driving frame rate.
