# M3 assets and provenance

The [intersection asset ledger](intersection/README.md#sources-and-licenses) lists the scanned materials, sky, authors, license and photo references for the current build. [Source hashes](../assets/scans/sources.json) cover the inputs. The [release manifest](../dist/pack.json) includes sizes and SHA-256 digests of the local runtime assets. Gameplay needs no remote asset service.

## Original artwork

| Source | Author and rights | Application |
|---|---|---|
| [Sign sources](../quay.sculta) and [far variant](../quay-far.sculta) | Supplied in this workspace. No separate distribution terms supplied. | Unmodified reference exports preserved. The near mesh also supplies the reduced detail variant by hiding QUAY alone. |
| [Sculta props](../assets/sculta/), [van](../scripts/van.mjs), [courier](../scripts/courier.mjs) | Original project work created in this session. The courier and van now use external CC0 maps listed above. | See [measurements and pivot notes](models.md) and [GLB inventory](model-inventory.json). The two traffic vans and five human appearances share geometry and animation sources. |
| [Environment](../src/town.ts), [shaders](../src/surfaces.ts), [poster and rubber stamps](../src/view.ts) | Original procedural geometry, materials and sign graphics. | Static parts batched by shape and material in spatial groups. The physical board and workshop log use locally painted textures driven by the trip and profile. |
| [Coastline](../src/coast.ts), [boats and ferry detail](../src/marina.ts), [gulls](../src/seabirds.ts) | Original seeded geometry and procedural materials for Last Ferry. | Arched palms, torn blades, bark, cliff terrain, roofs, quay pontoons, 24 moored boats, cabin fittings and rigging. Vessel detail levels reuse vertex buffers. |
| [Street materials](../src/street-materials.ts), [road masks](../src/wear.ts), [van fittings](../src/models.ts) | Original local canvas drawing and shader code. | Curtains, shop glass, canvas awnings, distant windows, tire wear, iron covers, lamps and plates. Built at load, with no external texture requests. |
| [HUD graphics](../src/symbols.ts), [PWA icons](../scripts/icons.mjs) and [sound](../src/audio.ts) | Original vector artwork and synthesis. No downloaded audio, logos or font files. | Locally rasterized icons. Oscillators and filtered noise supply engine, footsteps, rolling sound, dock sounds and horn. Spoken dialogue is captioned only. |
| [Driving](art-direction/concept-A.png), [walking](art-direction/concept-B.png), [rain](art-direction/concept-C.png) | Built-in ImageGen, generated for this project. [Exact prompts](art-direction/README.md). | **Concept references** kept outside public and dist. A supplied the visual reference for B and C. |
| [Earlier studies](../assets/materials/) | Historical ImageGen materials from M3 and earlier. | The original plaster, asphalt, oak and sky images are outside the current pack. The current build uses real scans, a photographed sky and geometric foliage. |
| [Aircraft](../src/aircraft.ts), [two-wheelers](../src/bikes.ts), [cargo](../src/props.ts), [venues](../src/venues.ts), [cove](../src/cove.ts) | Project geometry, local canvas graphics and original captions. | Propellers, rider poses, folding chairs, cases, storefronts, shuttle, swim markers and the three projected stills. |
| [Hills](../src/headlands.ts), [waves](../src/tide.ts), [street details](../src/promenade.ts) and [residents](../src/locals.ts) | Project geometry, local texture generation and character animation. | No downloaded reference artwork or video in the release. Residents reuse the courier rig. Compare [M1+ camera counts](m1-plus/sample.json) with [M1](realism/sample.json). |

See [camera measurements and memory limits](intersection/README.md#measurements) for current costs. The [archived M3 samples](m3/sample.json) predate the intersection pass.

## Reproduction

Use the [intersection rebuild instructions](intersection/README.md#reproduce) for the scans, models and light volume. Run `node scripts/icons.mjs` to recreate icons.

Runtime libraries come from the [npm lock](../package-lock.json). [Three.js](https://github.com/mrdoob/three.js/blob/dev/LICENSE) uses the MIT license. [Rapier](https://github.com/dimforge/rapier/blob/master/LICENSE) uses Apache 2.0. Sculta, Vite, TypeScript, Playwright and the GLB generators are development tools. Review the installed notices and distribution rights before public distribution.
