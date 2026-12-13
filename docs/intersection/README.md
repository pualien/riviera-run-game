# Last Ferry · Market and Waterfront

[Compare the eight cameras](compare.html) · [Drive](drive.mp4) · [Walk](walk.mp4) · [Wet quay](quay-motion.mp4) · [Production preview](http://127.0.0.1:4173/)

The working build is `2f9ade51c97e121d`. The intersection is at world X 0, Z 110. The first 30 metres received the detailed shopfronts and the art review. Shared materials, the skinned cast, trees, water and the rendering changes also appear along both routes. The original delivery, physics, lane geometry, input and save systems are unchanged. The archived 0.3.0 zip remains the original M3.

[Download the working game](../../releases/last-ferry-intersection-2f9ade51.zip) · [Archive checksum](release.json) · [Pack and 32 verified assets](pack.json)

Serve the extracted files from the root of a localhost or HTTPS site. Wait for **Ready offline** before disconnecting. Use the same address and browser profile to keep local saves. After updating an existing installation, close all open game tabs and reopen to activate the updated worker.

[![View down the approach](09-harbor/approach.jpg)](compare.html)

## What changed

* **Materials.** [The surface shaders](../../src/surfaces.ts) use metres for repeats. Only base color is decoded from sRGB. The packed maps contain linear OpenGL tangent X and Y in red and green and perceptual roughness in blue. After mip filtering, the shader reconstructs positive Z and transforms once through the Three.js tangent frame. The [road shader](../../src/wear.ts) varies tire wear, repair edges, water and the smooth puddle layer. The earlier uniform grain bump and generated crack network are gone. Real raised iron ribs break up reflected light.
* **Architecture.** The [near buildings](../../src/town.ts) have wall returns, recessed glazing, separate jambs and sills, shutters, cornices, projecting balconies, fabric edges and merchandise behind the glass. Changes to paint, trim and blockwork distinguish each frontage. Stalls, plants and brackets were checked against the pedestrian path. Distant buildings retain cheaper detail. The signs remain legible game objectives.
* **Diffuse light.** The [offline baker](../../scripts/bake-harbor.mjs) voxelizes 2,847 static parts at 25 cm. It integrates 64 directions at half-metre intervals in two passes for sky visibility and first-hit color weighted by visibility. Paving, road and water have separate diffuse return estimates. The resulting 96 × 32 × 144 field has 442,368 probes and weighs 376,830 bytes gzipped, 1.69 MiB expanded. [Trilinear lookup](../../src/indirect.ts) shades paving, walls, fittings and moving characters. Its bounds are X −24 to +24, Z 74 to 146, Y 0 to 16 metres. The field fades out over 4 m at the sides and top. This is an approximate single bounce with no fixed sunlight or moving actors in the bake.
* **Motion.** [Holm oaks](../../src/oaks.ts) and [palms](../../src/coast.ts) have branches and folded leaves, with sparse geometry at distance. The [courier](../../scripts/courier.mjs) retains the existing bone hierarchy, sockets and actions. Cloth, eyes, hair and skin have distinct shading. Foot placement follows grade and actor scale. Neighbours stagger their gaze, weight shifts and gestures. [Water](../../src/tide.ts) has a displaced grid with two broad waves. Their gradients also drive [reflections](../../src/finish.ts). Filtered small ripples, more precise depth hits, less isolated glare and rounded stays reduce flicker.
* **Dynamic features.** The upper tier captures the real district for day and dusk reflections and adds screen-space reflections. The cheaper path uses the photographed sky over a neutral ground return. Dynamic sun, shadows, rain, puddles, moving boats, lights and post-processing remain separate. There are no gameplay screenshots, photographic façades, generated backdrops or foliage cutouts standing in for objects in the upgraded area. Existing local artwork still supplies markings, signs, labels, some fabric patterns and distant detail. Water noise, paint tinting and weather masks remain procedural.

## Reference comparisons

These photographs were inspected as visual references only. The comparison page contains local gameplay captures. The photographs do not ship with the game.

| Photograph | What guided the review |
|---|---|
| [Porto Maurizio promenade, Komoot](https://www.komoot.com/de-de/smarttour/e1051086116/from-the-historic-center-to-the-promenade-of-porto-maurizio) · [street photograph](https://d2exd72xrrp1s7.cloudfront.net/www/000/1k6/1q/1q9ly42hz7gic8s1mlx2ux7d4angkmov-uhi53930649/0?crop=false&q=80&width=1200) | Relatively muted aggregate, isolated utility cuts across the road, pale curb edges and green crowns with warm dead fronds. Compare the approach and wet camera. |
| [Franco Chiara, Prino, Provincia di Imperia](https://www.provincia.imperia.it/foto/imperia-porto-maurizio) | Slender leaning trunks, irregular fans, working hulls, worn paving and a mix of warm walls and cool shadows. Compare the quay. |
| [Benjamin Smith, Camogli seashore, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Camogli_-_Seashore_in_the_late_afternoon_-_2.jpg) | Ochre and salmon stucco, alternating ivory reveals and dark shutters, elevated houses with deep shade at street level. Compare Market and dusk. |
| [Hayden Soloviev, Camogli seafront, CC BY 4.0](https://commons.wikimedia.org/wiki/File:Seafront_of_Camogli,_Liguria,_Italy.jpg) | Sheltered shops under a continuous colorful street wall, blue-green water and diminishing contrast over the hills. Compare shops and quay. |

The trees also draw on the [Piano di Sorrento specimen](https://agricoltura.regione.campania.it/foreste/monum/scheda_64.html), [Sardegna Foreste leaf reference](https://www.sardegnaforeste.it/flora/leccio-elce) and [holm oak growth habit](https://www.garganoverde.it/fagaceae/quercus-ilex.html).

### Iteration log

Each row links frames from that drive. The three observations are in priority order. The right column records the response seen in the next capture. These are visual judgements across different harbors and light conditions. No pixel similarity score was used.

| Pass | Three largest gaps after review | Motion review and next capture |
|---|---|---|
| [00 · M3](00-m3/strip.jpg) | Dense black crack network, flat shops, equal light inside and outside shelter | Glints crawl along road wear. Replace the old base maps and bump model with scans in 01. |
| [01 · Scans](01-scans/strip.jpg) | Repeating flat window bays, missing utility cuts, weak occlusion | The road stays quieter while windows still read as paint when passing. Build returns and store interiors and add local repairs in 02. |
| [02 · Buildings](02-buildings/strip.jpg) | Bright recesses, bracket overlap, hazy glare | Parallax reveals the shelves and a support crossing the sign. Bake indirect light and adjust the portico in 03. |
| [03 · Bounce](03-bounce/strip.jpg) | Waxy repeated people, overly dark stalls, cutout trees | Shelter now tracks the street but a walker loses definition in shade. Tune the response and upgrade people and gait in 04. |
| [04 · People](04-people/strip.jpg) | Flat foliage silhouettes, uniform paint response, bright flat hatch | The [walk](04-people/walk-strip.jpg) separates cloth from skin. Card edges stand out against the moving sky. Replace them with geometry in 05. |
| [05 · Trees](05-trees/strip.jpg) | Van paint uses artificial wear, distant leaves sparkle, white disc in the road | The van dominates every moving frame. Replace the paint and shared bump with coated metal data in 06. |
| [06 · Steel](06-steel/strip.jpg) | Cover flashes, excessive distant leaf detail, fading launch rails | The road disc turns nearly white on approach. Add modeled ironwork, reduce far tree density and retain rails in 07. |
| [07 · LOD](07-lod/strip.jpg) | Angular water reflections, synchronized gestures, high-contrast stays | The hatch now holds its shape. Reflections break up at the quay. Add swells, depth refinement, edge filtering and staggered reactions in 08. |
| [08 · Water](08-final/quay-motion-strip.jpg) | Thin rigging still twinkles, ground bounce lacks material variation, repeated faces | Adjacent wet frames show dotted stays. Round them, soften wire contrast and re-bake flat-ground color by location in 09. |
| [09 · Harbor](09-harbor/strip.jpg) | Repeated facial structure, fine edge shimmer, screen-edge reflection loss | The [boat crop](09-harbor/quay-motion-strip.jpg) shows more continuous stays. Thin wires and tiny leaves still alias. The [walk](09-harbor/walk-strip.jpg) shows alternating foot contacts. The actor rig still shares one underlying face. |

## Measurements

Chrome 158.0.8127.108, Apple M1 Pro, ANGLE Metal. Each link contains the raw frame intervals, camera poses, renderer counts, drawing buffers, heap counters and build ID. All ten short runs rounded to 60.00 FPS on **both** profiles. No WebGL or page errors were recorded. The display cadence limits these samples.

| Pass | Pack MB | Page MB | Desktop p50 / p95 / p99 ms | JS MiB | Calls | Triangles | Touch p95 ms | Touch JS MiB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [00-m3](00-m3/measurements.json) | 10.407 | 7.014 | 16.7 / 16.8 / 16.8 | 31.2 | 381 | 1,986,256 | 16.7 | 48.8 |
| [01-scans](01-scans/measurements.json) | 11.280 | 7.889 | 16.7 / 16.7 / 16.8 | 41.8 | 381 | 1,986,256 | 16.7 | 48.7 |
| [02-buildings](02-buildings/measurements.json) | 11.286 | 7.892 | 16.7 / 16.8 / 16.8 | 42.9 | 399 | 2,044,170 | 16.7 | 24.4 |
| [03-bounce](03-bounce/measurements.json) | 11.662 | 8.267 | 16.7 / 16.7 / 16.8 | 46.2 | 399 | 2,043,810 | 16.7 | 24.7 |
| [04-people](04-people/measurements.json) | 11.595 | 8.199 | 16.7 / 16.8 / 16.8 | 36.6 | 399 | 2,043,810 | 16.7 | 24.7 |
| [05-trees](05-trees/measurements.json) | 11.593 | 8.197 | 16.7 / 16.7 / 16.8 | 37.6 | 399 | 2,734,722 | 16.7 | 25.6 |
| [06-steel](06-steel/measurements.json) | 11.212 | 7.815 | 16.7 / 16.8 / 16.8 | 37.3 | 399 | 2,734,722 | 16.7 | 25.6 |
| [07-lod](07-lod/measurements.json) | 11.212 | 7.815 | 16.7 / 16.7 / 16.8 | 47.6 | 413 | 2,502,004 | 16.8 | 26.9 |
| [08-final](08-final/measurements.json) | 11.213 | 7.816 | 16.7 / 16.8 / 16.8 | 38.1 | 413 | 2,557,298 | 16.7 | 27.2 |
| [09-harbor](09-harbor/measurements.json) | 11.216 | 7.818 | 16.7 / 16.8 / 16.8 | 34.6 | 413 | 2,557,554 | 16.8 | 48.9 |

[Capture script](../../tests/intersection.mjs) · Desktop is 1366 × 768. Touch uses an 844 × 390 mobile viewport at DPR 2, the low graphics setting and a 1139 × 526 drawing buffer on the same Mac. **Physical mobile 30 FPS is unverified.** This tests the mobile code path without mobile GPU, battery or thermal constraints.

* The same game follow cameras, zero world tick, weather settings and recenter command were used throughout. The HTML HUD is hidden for comparison. Each timing run holds W from X 1.7, Z 135 to Z 111.716. It advances one fixed step per animation frame and samples 180 intervals after 36 warmup steps. JPEG capture and FFmpeg encoding happen on a separate replay at two ticks per frame. The clips show motion at 30 fps. They do not measure throughput.
* Draw calls and submitted triangles are for the initial approach, including shadow work. JS is the used V8 heap sampled through CDP after the timing run. Collection timing varies. These are neither peak memory nor GPU allocation. The 15 WebPs occupy 3,085,920 bytes on disk and would use about 50.5 MiB as mipmapped RGBA8 before the light field, scene buffers, render targets, shadows and driver overhead.
* Pack bytes are the sum of uncompressed manifest entries. Page bytes use Resource Timing at startup, excluding worker-only requests. MB is decimal. The complete pack grew by 808,873 bytes (7.8%) from M3. The actual cold wire measurement below includes worker traffic.

### Sustained drive and offline download

The [150-second drive](09-harbor/150s.json) followed Waterfront in 68.64 s and Market in 68.83 s, then started the wet cycle. At 1920 × 1080 it recorded 9,000 frame intervals and maintained resolution scale 1.0 throughout. The median and p95 were 16.7 ms, p99 and maximum 16.8 ms, averaging 60.0 FPS. The [archived M3 run](00-m3/150s.json) also held 60.0. These are browser frame intervals on this machine, with no claim about GPU headroom.

Five samples of Chromium’s `performance.memory.usedJSHeapSize` ranged from 92.1 to 122.7 MB, ending at 92.1 MB. This browser estimate uses different accounting from CDP. The renderer reported 411 geometries and 120 textures for the last three samples. Longer sessions and physical devices still need a separate soak test.

The separate [75-second touch run](09-harbor/75s-touch.json) used the normal adaptive renderer without the low-tier override. The route pilot supplied keyboard events on an emulated 844 × 390 touch screen at DPR 2. Waterfront finished in 68.69 s. The browser reported 4,500 intervals, 60.0 FPS, 16.7 ms p95 and 16.8 ms p99 at scale 1.0. Two heap samples were 98.1 and 118.1 MB. This run still used the M1 Pro GPU.

The [cold proxy run](09-harbor/transfer.json) counted 7,868,688 wire bytes by first movement, with the same total at **Ready offline**, across 61 responses. The service worker verifies the local pack. Raw inputs, videos, tests and review pages stay outside it.

## Gameplay checks

The production build passed TypeScript, all 47 tests, and the complete browser suite. The original gameplay assertions remain in place. The three added unit tests cover the shaded probes, lossless material channels and raised ironwork.

* [Both routes](09-harbor/deliveries.json) delivered with zero curb hits at up to 43 km/h. The Waterfront drive used keys and the Market drive used touch. [Trip checks](09-harbor/report.json) cover interruption, receipts, pause, restore, timing boundaries and installability. [Layout and input](09-harbor/checks.json) cover seven viewports.
* [District checks](09-harbor/district.json) cover purchases, late deliveries and restoration of [rain](09-harbor/shower.jpg) and actor destinations offline. [Pack tests](../../tests/pack.mjs) passed corruption repair, interrupted updates, quota denial, replacement and relaunch.
* [Lighting checks](09-harbor/lighting.json) counted 37,793 changed asphalt pixels in the wet-road region and zero in the selected van patch. Brakes, dusk, orbit and harbor motion passed. [Graphics recovery](09-harbor/graphics.json) verified the smaller buffer under simulated load, recovery, loss of context, pause and retry.
* [Foot placement](../gait.json) over 20 contacts per condition showed at most 1.77 mm planted drift on level ground and on the 9.5% ramp. Running drift reached 7.53 mm. Maximum measured ramp penetration was 0.44 mm. The [actor inspection](09-harbor/face.png) shows the remaining stylization in the face. The [model review](../models.md) describes the rig and measurement method.
* All camera poses, headings and final van positions matched across the ten builds. The [comparison page test](../../tests/compare-intersection.mjs) switched all eight views and ten passes, moved the divider and played all three clips at 1366 and 390 CSS pixels wide.

## Sources and licenses

[Poly Haven’s CC0 license](https://polyhaven.com/license) covers the seven material sets and photographed sky. The [input ledger](../../assets/scans/sources.json) contains URLs, source byte sizes and MD5 checks. The [linen conversion](../../scripts/linen.mjs) additionally checks SHA-256. Original PNGs and sky JPEG stay in `assets/scans/`. The runtime uses only local derivatives. Original Last Ferry art, geometry and code retain their [existing provenance](../assets.md).

| Poly Haven asset | Creator credits | Placement and nominal scale |
|---|---|---|
| [Asphalt 04](https://polyhaven.com/a/asphalt_04) | Sergej Majboroda, Jenelle van Heerden | 4.04 m road tile |
| [Plastered Wall 02](https://polyhaven.com/a/plastered_wall_02) | Charlotte Baglioni | 2.23 m painted plaster |
| [Rectangular Paving](https://polyhaven.com/a/rectangular_paving) | Dimitrios Savva | 2 m sidewalk |
| [White Sandstone Blocks 02](https://polyhaven.com/a/white_sandstone_blocks_02) | Rob Tuytel | 2 m masonry |
| [Palm Tree Bark](https://polyhaven.com/a/palm_tree_bark) | Dimitrios Savva, Rico Cilliers | One wrap around a trunk and 1.3 m vertically |
| [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) | Rob Tuytel | 2.5 m, tinted for painted van panels |
| [Rough Linen](https://polyhaven.com/a/rough_linen) | colormass, Rico Cilliers | 0.271 m, color adjusted for clothing |
| [Kloofendal 38d Partly Cloudy PureSky](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) | Greg Zaal, Jarod Guest | Upper hemisphere only, tonemapped 3072 × 768. The sun and haze change in the renderer. |

The [converter](../../scripts/scans.mjs) resizes color maps and area-filters the linear maps before packing. It rounds the two normal components to four-code steps except on linen. The packed channels are encoded losslessly with WebP. The source dimensions establish physical scale. Color adjustments, filtering, approximated wetness and varying trunk diameters limit physical accuracy. These are real scan-based materials adapted for real-time rendering, without laboratory validation of the finished appearance.

## Reproduce

With the locked npm dependencies, local Chrome, FFmpeg and libwebp’s `cwebp` installed, run the following from the project root. The first three commands rebuild editable assets and are optional for ordinary gameplay. Only `node scripts/scans.mjs --fetch` requires network access if source images are missing.

```sh
npm run assets:scans
npm run assets:build
npm run assets:bake
npm test
npm run build
node scripts/release.mjs --intersection
npm run preview -- --strictPort
```

Leave preview on port 4173 and start `npm run dev -- --strictPort` in another terminal for the comparison pages on 5173. Run each timing pass without concurrent browser work.

```sh
npm run test:intersection -- output/playwright/recheck --walk
node tests/perf.mjs 150
node tests/perf.mjs 75 --touch
node tests/transfer.mjs
npm run test:e2e
node tests/graphics.mjs
node tests/visual.mjs output/playwright/fork-checks
node tests/district.mjs output/playwright/fork-checks --shore
node tests/compare-intersection.mjs
node scripts/measure-gait.mjs
```

The matched camera sets, interval samples, frame strips and last three clips are here. The original, full motion captures for all ten passes are in the local `output/playwright/fork/` directory, excluded from production and version control.
