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

## Remaining production work

| Area | Next visible result | Check |
| --- | --- | --- |
| Streaming and rollout | Budget texture memory, compressed assets and levels of detail before extending authored blocks across Imperia. | Replay the same drive on desktop and a physical phone, recording frame intervals, uploads, loading and memory after returning to the start. |

## Repeating the checks

Run `npm test` and `npm run build`, then serve with `npm run preview`. With the preview on port 4173 run `node tests/ultra.mjs`, `node tests/coastal.mjs` and `node tests/realism.mjs` separately. Set BASE_URL for a different port. Save the original images outside each suite's output directory before comparing revisions. The Ultra check measures 30 warm render/readback samples at a stationary camera. It does not measure continuous driving frame rate.
