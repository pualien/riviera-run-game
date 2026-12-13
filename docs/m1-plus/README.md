# Last Ferry · M1+ harbor realism

**[Play 0.1.1](http://127.0.0.1:4173/)** · [Slide between M1 and M1+](http://127.0.0.1:5173/docs/realism/compare.html?m1plus) · [Watch the drive](gameplay.mp4) · [Download the game](../../releases/last-ferry-m1-plus-0.1.1.zip)

12 December 2026 · [Build 7f3a1111e3963b64](pack.json) · M1 → **M1+** → M2 District life

The strongest view is the [wet approach to the fork](C.jpg). The tinted rear glass catches the harbor, the road reflects the shopfronts in individual puddles and the sun catches the roof. Drive past the signs and the limits become clearer. People share a rig, the same shutter patterns repeat and the distant trees have flat silhouettes. **Full photorealism remains an open art goal.** M1+ keeps the original island, courier and delivery. M2 jobs and relationships remain in the queue.

![M1+ at dusk, recorded in the playable build](dusk.jpg)

## Try the release

Start a delivery and walk out of the workshop toward the van. Use **E** to enter and **WASD** to drive. In **Pause → Settings → Harbor**, try **Wet streets** and **Dusk** independently or together. Watch the water through the rails on the right, then take Market to see reflections break up on the climb. [All controls](../progress.md#play) · [Reduced graphics](http://127.0.0.1:4173/?low=1)

The ZIP contains the built web app. Serve its contents at the root of a localhost or HTTPS site. From this checkout use `npm run preview` for the built game and `npm run dev` for the comparison page. To update an existing installation, let the new pack download online, close all Last Ferry windows, then reopen the same URL in the same profile. Keep the site's local data to retain saves. The game uses WebGL 2 and requires no asset service.

## What the references changed

I reviewed the [official GTA VI screenshot gallery](https://www.rockstargames.com/VI/media/screenshots) and sampled muted shots in [Rockstar’s Trailer 2](https://www.youtube.com/watch?v=VQRLujxTm3c). These observations cover visible light, surfaces and movement. Edited footage gives no performance measurements. All imagery, geometry and characters shipped here come from Last Ferry’s own assets or generation work.

| Reference | What stands out | Last Ferry decision and result |
|---|---|---|
| [Trailer 2 at 0:02](https://www.youtube.com/watch?v=VQRLujxTm3c&t=2s) and [Leonida Keys 05](https://www.rockstargames.com/VI/media/screenshots) | Dark canopy, bright water, several shore depths and a pale distant skyline. | Separate the near palms, rocky shore, town and distant ridge with atmospheric haze. Add a bell tower as a landmark, vary surface glints and move 24 boats with the waves. [Waterfront](sea.jpg) |
| [0:16](https://www.youtube.com/watch?v=VQRLujxTm3c&t=16s) | Bright sky and tree shapes cross dark vehicle glass. Narrow edges catch direct sun. | Capture the actual street at two light settings. Give the van curved, dark rear glass, a wiper, permit, roof fittings, step and detailed lamp lenses. [Rear view](models/van.png) · [Brake test](models/brake.png) |
| [0:22](https://www.youtube.com/watch?v=VQRLujxTm3c&t=22s) | The yard mixes wet patches, rough dry aggregate, dirt and plant growth. | Concentrate puddles along tracks and gutters. Retain dry roughness between them, scatter weeds and litter, and align the curb shadow with the road. [Dry](A.jpg) · [Wet](C.jpg) |
| [0:33](https://www.youtube.com/watch?v=VQRLujxTm3c&t=33s) | Small objects and the contact between hands, papers and work surfaces establish scale. | Give the reel bench a worn edge, grain, brass pulls and stacked tins. Revise the courier’s face, shoulder strap, hands and boots. [Workshop](B.jpg) · [Character study](models/face.png) |
| [Leonida Keys 02 and 03](https://www.rockstargames.com/VI/media/screenshots) | Activity and vegetation occupy different depths around a storefront. | Recess shops, vary awnings, shutters, painted signs, blinds and produce stands. Add climbers, balcony flowers and 14 gesturing residents outside traffic lanes. [Market](market.jpg) |
| [1:23](https://www.youtube.com/watch?v=VQRLujxTm3c&t=83s) and [Port Gellhorn 01](https://www.rockstargames.com/VI/media/screenshots) | Warm bulbs and streaks on water stay visible in the shadow of trees at sunset. | Set the low sun behind the palms, vary dusk windows, hang lamps on the quay and light local patches of pavement. [Dusk](dusk.jpg) · [Wet headlights](headlights-wet.jpg) |

## What to generate next

1. **People at arm’s length.** Start with one original courier head, hair and hands made for the existing body. Sculpt eyelids, ears, knuckles and the grip. Bake skin color, normal and roughness maps from the same surface. Author separate grip, seated steering and handoff poses. Check the [profile](models/profile.png), door entry and counter handoff in motion before producing a varied cast. The current shoulder strap can overlap the collar.
2. **A distinct Market block.** Make three modular building families with different bay widths, roof edges and worn corners. Produce matched plaster, exposed brick and stone maps under neutral light, including normal, roughness and height data. Start at the outside bend where repeated facades fill the screen. Check for identical window rows and texture seams during the wet uphill drive.
3. **Vegetation in motion.** Build branch and leaf clusters for pines and broadleaf trees, with translucent leaves, varied crown outlines and lighter distant meshes. Check silhouette changes on the approach to Market and across the water. Distant tree cards and the repeated hillside houses are especially visible at the turn.
4. **Moving reflections and street activity.** Test separate reflection captures at Market and the quay, a visible van interior, and waves with actual displaced silhouettes near hulls. Give the onlookers distinct tasks and shared props. Today the rear glass is opaque, the wiper is fixed, water motion comes from shading, and the onlookers gesture in place.

Compare each change on both routes before increasing the asset count. Keep the fork readable at speed, check the reduced tier, measure the compressed transfer and repeat the frame test. Recorded phones and first-time players are still needed for the [open checks](../known-issues.md).

## Matched captures

The comparison uses fixed 1366 × 768 browser views with the interface hidden. The original M1 images remain unchanged. The [29-second recording](gameplay.mp4) shows the interface and three separate drives using scripted inputs. It advances the game two simulation ticks per recorded frame. It is silent, 1600 × 900, H.264, 872 frames at 30 fps. [Shot log](gameplay.json) · [Sample frames](frames.jpg)

| View | M1 | M1+ | M1+ low |
|---|---|---|---|
| Fork | [Before](../realism/A.jpg) | [Day](A.jpg) | [Day](low/A.jpg) |
| Workshop | [Before](../realism/B.jpg) | [Start](B.jpg) | [Start](low/B.jpg) |
| After rain | [Before](../realism/C.jpg) | [Wet](C.jpg) | [Wet](low/C.jpg) |
| Dusk | [Before](../realism/dusk.jpg) | [Evening](dusk.jpg) | [Evening](low/dusk.jpg) |
| Market | [Before](../realism/market.jpg) | [Climb](market.jpg) | [Climb](low/market.jpg) |
| Waterfront | [Before](../realism/sea.jpg) | [Bay](sea.jpg) | [Bay](low/sea.jpg) |

## Verification

The production build passed TypeScript checks. [All 32 tests passed](tests.txt), including the new boat motion and pavement lighting tests. The browser checks used Chrome 158.0.8127.108 on Apple M1 Pro with WebGL 2 over ANGLE Metal.

| Check | Result |
|---|---|
| [Driving and offline replay](paired.json) | The scripted keyboard Waterfront trip finished late for 100 credits. The game reopened offline from its service worker and the touch Market trip earned 125. Both stamps persisted. Neither trip struck a curb. |
| [Walking](foot.json) and [save recovery](report.json) | Waterfront, Market, Mixed and Other all completed on foot. The pause, blocked door, bonus boundary, failed receipt, retry and reload checks passed. Separate worker fixtures exercised corrupt data, quota failure and replacement after old clients closed. |
| [Layout and input](ux/checks.json) | 33 screens across seven viewport sizes passed the automated checks, including [portrait](ux/390x844-fork.jpg) and [landscape](ux/844x390-fork.jpg). Chrome simulated touch on the desktop GPU. Physical iOS, Android, installed mode and first-visit playtests remain open. |
| [Rendering](graphics.json) and [lighting](lighting.json) | Context loss paused play and Retry rendered again. Brake, dusk and wet surface changes passed the pixel checks. Both comparison layouts passed all six cameras and the slider checks. The uninstrumented launch, drive, stop and save passed on both local origins. |
| [Cold transfer](transfer.json) | 6,505,820 wire bytes through movement and offline readiness, including the worker. Up 500,482 bytes from [M1](../realism/transfer.json), within the 10 MB target. The manifest lists 9,790,565 uncompressed bytes across 21 files. |
| [Scene cost](sample.json) | At the fork, submissions increased from [216 calls and 1,142,686 triangles](../realism/sample.json) to 278 calls and 1,673,238 triangles. The [low setting](low/sample.json) skips expensive shading but retains most geometry. Check phone performance before adding more detail. |

### Desktop frame pacing

The [150-second drive](desktop.json) completed Waterfront and Market and started a wet lap. At 1920 × 1080 it recorded 9,000 frame intervals, averaging **60 fps** at full resolution. The 95th percentile was **16.7 ms** to one decimal place and the 99th was 16.8 ms. The [equivalent M1 run](../realism/desktop.json) measured 60 fps and 16.8 ms at the 95th percentile. The difference is too small to infer a speedup. Local first movement took 1.79 seconds in this run, up from 1.36 seconds. These desktop results cover a short run on one machine. Sustained phone performance is unmeasured.

### Reproduce

Use the project lockfile with `npm ci`, then `npm run assets:build`, `npm run build` and `npm test`. Start the two servers described above. These checks use a local Chrome installation. The showcase also needs FFmpeg. Use a separate output directory to keep the archived images.

```sh
npm run test:e2e
node tests/drive.mjs --foot
node tests/launch.mjs
node tests/capture.mjs output/m1-plus
node tests/capture.mjs output/m1-plus/low --low
node tests/visual.mjs output/m1-plus
node tests/graphics.mjs
node tests/transfer.mjs
node tests/showcase.mjs output/m1-plus
node tests/perf.mjs 150
```

The [release ZIP](../../releases/last-ferry-m1-plus-0.1.1.zip) passed archive integrity and SHA-256 checks against all manifest entries. The ZIP SHA-256 is `010c35efc5d120c55e5b41e00550a33777da2b2333a4fc1f85d978edb02c7582`.

## Sky source

Built-in ImageGen produced the [original panorama](../../assets/materials/clouds.png) from the prompt below. The [runtime JPEG](../../public/materials/clouds.jpg) is 2172 × 724 and 304,109 bytes. Exported on macOS with `sips -s format jpeg -s formatOptions 91 assets/materials/clouds.png --out public/materials/clouds.jpg`. The [sky shader](../../src/surfaces.ts) maps it by direction, adds haze and a separate solar disk and shifts its color at dusk. All buildings, vehicles and people in the captures render in 3D.

> A photographic sky texture for a real-time 3D game. Ultra-wide landscape panorama approximately 3:1, flat equirectangular strip of ONLY sky looking toward a Mediterranean sea horizon in sunny late afternoon, no sun disk. The bottom edge is the horizon, top edge is about 55 degrees up. Near the bottom pale ivory haze, clusters of compact, fine distant cumulus towers with light peach edges near the horizon and cottony shapes growing on the right, soft violet blue shadows under their bellies; scattered larger puffs and wisps in the middle; clear rich azure blue reaches the top. Light from upper left outside the frame. Natural small internal detail with real, intricate light and shadow, generous broad areas of clear sky, not a storm. Real lens, natural color and exposure, high resolution. Pure sky from edge to edge, no sea, no birds, no land, no buildings, no borders, text, overlays, bloom or sun.
