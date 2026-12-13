# Last Ferry · M1 harbor realism review

This page preserves the M1 captures. The live game has advanced to [M1+ 0.1.1](../m1-plus/README.md).

**[Play the production build](http://127.0.0.1:4173/)** · [Drag to compare six views](http://127.0.0.1:5173/docs/realism/compare.html) · [Watch 29 seconds of gameplay](gameplay.mp4)

12 December 2026 · Current pack `1f27b71a229af13f` · Earlier pack `0ad2c12d420893b8`. Chrome 158.0.8127.108, WebGL 2 on Apple M1 Pro via ANGLE Metal. The comparison tool lives with these documents and runs independently of the installable game.

## Matched images

The six pairs use the same camera bookmarks, projection, brakes, road layout, time and district seed 5476. The test camera hides the interface in these 1366 × 768 browser captures. The concept column contains the three original ImageGen targets. Only the two flat surface studies contribute to materials. Neither concepts nor screenshots ship as scenery.

| View | Earlier game | Current game | Current low setting | Concept reference |
|---|---|---|---|---|
| A · Fork | [Earlier](baseline/A.jpg) | [Dry](A.jpg) | [Dry](low/A.jpg) | [A](../art-direction/concept-A.png) |
| B · Workshop | [Earlier](baseline/B.jpg) | [Interior](B.jpg) | [Interior](low/B.jpg) | [B](../art-direction/concept-B.png) |
| C · Same fork | [Earlier](baseline/C.jpg) | [Wet](C.jpg) | [Wet](low/C.jpg) | [C](../art-direction/concept-C.png) |
| Evening | [Earlier](baseline/dusk.jpg) | [Dusk](dusk.jpg) | [Dusk](low/dusk.jpg) | |
| Uphill | [Earlier](baseline/market.jpg) | [Market](market.jpg) | [Market](low/market.jpg) | |
| Quay | [Earlier](baseline/sea.jpg) | [Waterfront](sea.jpg) | [Waterfront](low/sea.jpg) | |

## What changed on screen

**A. The original street ended in open sky.** The new coast, hillside buildings and rigged boats make distances easier to judge. Clustered palms break up the roofline and cast shadows across the lane. The original road looked evenly paved. Branching cracks, resurfacing, wear along tire tracks and inset drains interrupt the pattern. The old van had flat rear lamps and uniform paint response. It now has layered lenses, painted plates, roof seams and a roughness map. The street is wider than the concept to preserve passing space. The installation still contains the original Sculta arrow and mast.

**B. The room needed distinct foreground objects.** Drawer labels, projector components, brushes, spares and film tins frame the exit. A brighter lamp with a soft halo and contact shading gives depth to the workbench. The courier now wears a more textured jacket with a smoother shoulder and has layered hair. Faces, hands, tool edges and the seated pose remain stylized. The [hero review](../hero-review.md) explains the model changes.

**C. The earlier wet road lacked variety and local reflections.** Rain-darkened areas now retain repaired edges and matte aggregate. Brake lights illuminate the road and hulls appear in the moving water independently of street wetness. The [wet workshop](wet-shop.jpg) stays sheltered. Wet sheen still covers larger areas than in the reference. Screen-space reflection only recovers objects visible to the camera. The [reduced path](low/C.jpg) retains material changes and drops the depth-dependent effects.

## Motion review

The [recording](gameplay.mp4) shows the walk, entry, sunny fork, wet Market climb and evening Waterfront. It has a real HUD and uses ordinary keyboard input. The first stretch begins inside the workshop. The two later excerpts start in a seated test fixture with distinct weather, then use the same steering controller. The game advances two 60 Hz simulation ticks per recorded frame. It is a silent 1600 × 900 capture with two cuts, 872 frames at 30 fps. The video frame rate is fixed by the recorder. Runtime frame intervals are measured separately. See [shot timings](gameplay.json), [sampled frames](frames.jpg) and [the continuous fork approach](fork.mp4). The [door sequence](entry.jpg) shows the transition to chase view. A frame-by-frame FFmpeg check of the downsampled recording found no consecutive identical frames within any of the three excerpts. The largest within-shot mean luminance difference occurred on the entry pullback, around frame 74.

The first recording revealed a [tower crossing the left lane](first-pass/market-lane.jpg) even though a drive completed. Its old mesh lacked collision. The [corrected frame](market-lane.jpg) shows the lane open. The new [regression test](../../tests/clearance.test.ts) catches the former position, then checks the generated town geometry and collider boxes against both lanes of every approach between Z −193 and 205, from 0.30 to 2.50 m above road height. The workshop, ferry apron and independently placed mobile actors are outside that geometry check.

In the first pass the sun faded the Market label at the turn. Compare the [first daylight view](first-pass/A.jpg) with the [revised view](A.jpg). Nearby geometry now attenuates glare. Both arrows remain readable through the sampled turn. See the [updated approach](sequence.jpg). The review found no large camera jump, sudden exposure change or sliding asphalt in those samples. Thin cables and palm tips can still shimmer. Repeated distant windows, squared masonry corners, static vessels and similar-looking traffic limit photographic realism.

## Cost

| Camera | Earlier calls | Current calls | Earlier triangles | Current triangles |
|---|---:|---:|---:|---:|
| A and C | 348 | 216 | 555,462 | 1,142,686 |
| B | 405 | 247 | 531,864 | 1,079,328 |
| Market | 236 | 160 | 562,142 | 1,001,418 |
| Waterfront | 137 | 98 | 286,418 | 413,858 |

[Earlier](baseline/sample.json), [updated](sample.json) and [reduced](low/sample.json) submissions include shadows and finishing passes. The fork uses 38% fewer submissions with approximately twice the triangles. Packing visible objects into shared buffers offsets some of the new density. Reduced mode bypasses three postprocessing draws. The short fixed-pose samples are display-paced. See [material memory estimates](../assets.md) for additional costs.

[Cold transfer](transfer.json) reached movement and offline readiness at 6,005,338 bytes including HTTP overhead and worker traffic on a fresh loopback origin. The [previous test](baseline/transfer.json) used 5,876,498 bytes. Both were below the 10 MB goal. The [offline pack](pack.json) has 20 files, 9,252,004 uncompressed bytes before the worker and audit manifest, up 158,920 bytes.

## Verification

The [original matrix](../progress.md) describes the cases. Production and device gates are separated below.

- **Build and unit checks** passed TypeScript, the production build, strict Sculta asset generation and [30 automated tests](tests.txt). [Development](5173.jpg) and [production](4173.jpg) also passed the ordinary startup, walk, drive, stop and save sequence without test hooks.
- **A1, A2, A5–A7, A11–A12 and A14** use the [interaction suite](interactions.json), [touch and keyboard pair](paired.json), [UX report](ux/checks.json), [moving saves](reload.json) and [offline return](return.json). The automated return pilot briefly circled a waypoint on the first attempt. It now releases the pad and walks for small corrections. No gameplay speed, fee or deadline changed. An intentionally late Waterfront receipt at tick 7204 paid 100. A Market receipt at 4525 after offline relaunch added 125. The return walk preserved both stamps, 225 credits and the last receipt. The [physical record](workshop-wall.png) and [reading panel](both-stamps.png) now truncate to the same tenth.
- **A3, A4, A12 and A13** use the [current rig probe](gait.json), [four walking deliveries](walking.json), [unit tests](tests.txt), [driving matrix](driving.json) and [48 replay runs](handling.json). All six scripted drives finished without a curb hit. All four walking classifications paid once, together earning 475 credits. The recorded stop was 9.5523 m with no distance drift across 30 and 60 Hz replay groups. Human steering effort remains unknown.
- **A8 and A9** use the camera pairs, [adaptive scale and context recovery](graphics.json), [pixel response](lighting.json), [headlight orbit](headlights.jpg), [wet orbit](headlights-wet.jpg), offline drives and the isolated worker corruption, interrupted update and quota tests. The synthetic timing test scaled drawing width from 960 to 710 then 758 px and Retry rendered after forced context loss.
- **UX1–4 and UX7** cover [33 views at seven viewport sizes](../ux.md), cancellation, rotation, contrast, controls, offline play and restore. Narrow portrait can crop secondary signs while the [primary turn choices](ux/390x844-fork.jpg) stay visible. The slider was exercised at 1366 × 900 and 390 × 844.
- **Playtest priorities.** Verify legibility of arrows in direct light, how much the Market climb changes steering effort and whether anyone notices the new workshop stamps unprompted.
- **Open gates** include new participants for A10, unprompted A11 and UX5–6, installed launch for UX4, physical phones, thermal performance and mobile browser lifecycle. The two [muted recognition clips](../playtest.md) have been refreshed. No new player observations were recorded. WebGPU remains unimplemented.

### Desktop frame pacing

The [earlier release](baseline/desktop-release.json) recorded 9,000 animation-frame intervals in 150 seconds on Apple M1 Pro at 1920 × 1080, with 16.7 ms p95. The test drives by synthesizing key events at wall-clock speed. Each approach starts from a seated fixture and ends at the landing. It alternates roads and changes wetness every two approaches. Intervals measure browser presentation cadence, without a direct measure of GPU execution time.

On the [first visual build](first-pass/desktop.json) `bc6451d37b011279`, 600 seconds yielded 35,976 intervals, eight completed approaches, 16.7 ms p95, 16.8 ms p99 and a 50 ms maximum. Other browser suites and video recording ran during parts of this sample. First input took 7.18 seconds under that load. The resolution controller spent 900 samples below full scale, reaching 0.87 and returning to 1. The repeated route stabilized at 171 geometries and 57 textures. This long sample predates the bell tower and close glare corrections.

The [final release](desktop.json) completed both approaches over 150 seconds after the other Chrome suites closed. First movement took 1.36 seconds on localhost. All 9,000 intervals were at full render scale for an average of 60 fps. The median was 16.7 ms. The p95, p99 and longest interval were 16.8 ms to the nearest tenth. The p95 missed the 16.7 ms target by 0.1 ms. The final build has this shorter matched comparison only. Physical phone performance remains unmeasured.

### Reproduce

Use the [setup and test commands](../progress.md#reproduce) with both local servers running. For this evidence folder, use `node tests/capture.mjs docs/realism` and `node tests/capture.mjs docs/realism/low --low` followed by `node tests/visual.mjs docs/realism` and `node tests/showcase.mjs docs/realism`. Benchmark independently using `node tests/perf.mjs 600`. The screens and recordings live outside the offline pack.
