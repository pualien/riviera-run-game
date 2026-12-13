# Last Ferry · M3 architecture

The runtime is a single local Vite application. Three.js 0.187.0 renders the resident district. Rapier 3D compat 0.21.0 supplies the WASM collision queries. The production worker, IndexedDB and local preferences are scoped to one browser origin. No server API is required.

## M1++ to M3

- [Traffic](../src/traffic.ts) supplies fixed paths. The simulation owns [ride stages](../src/rides.ts) and impact facts. [Riders](../src/riders.ts), [aircraft](../src/aircraft.ts) and [incident effects](../src/incidents.ts) render against active world time. The passenger belongs to the trip.
- [District life](../src/life.ts) stores jobs, costs, stock history and the weather phase. [Activities](../src/activities.ts) binds the contextual menus to the simulation. [Save](../src/save.ts) retains the original IndexedDB name for profile one and uses a separate database per additional profile. Balances combine unique delivery receipts and committed entries. Cards store camera settings, never pixel buffers.
- [Shore](../src/shore.ts) holds public bounds, cable timings, dry anchors and practice records. [Cove](../src/cove.ts) is a separate hashed module loaded at startup. It stays resident. [Expansion recovery](../src/expansion.ts) returns the player to the district if that module cannot load. It keeps an unfinished shore contract under its original ID, including the last completed stop. After repair and reload, the Progress menu offers resumption. A garage trial holds the prior vehicle and does not create permanent ownership.
- [M3 measurements and verification](m3/README.md) supersede earlier hardware figures. The following sections preserve the M1+ implementation notes where applicable.

## Original district plan

North is −Z. Vehicles face north at heading zero. Clockwise positive headings are negated when applied as Three.js yaw. Y is elevation in metres.

```
                 Ferry, ramp and office  −203
                         │
                      crossing
                         │
                      junction −135
                   ╱                  ╲
              hillside                 ╲
             ╭──╮                       │
      Market ╰─╮│    tidal basin        │ Waterfront
             ╭─╯                        │
             │                          ╱
              ╲                        ╱
                ╲        fork 110   ╱
                          │   quay wall and open sea
                         van
                     workshop 211
```

All roads, sidewalks, missions and traffic live in one scene. Simulation owns poses, the trip, departure and interactions. Rendering is a consumer. The off-axis sea road runs east of the market. The film courier can change routes or backtrack.

[Roads](../src/roads.ts) samples Hermite curves at about 2 m intervals and indexes nearby segments in 16 m cells. The shared approach is 101 m, the shared final segment is 69 m. Market climbs up to 7 m and has a pedestrian cut-through across a courtyard. Waterfront takes a wider line around the basin. Terrain, roads, navigation, lane reservations, gate normals and vehicle wheel contacts share these curves. [Town](../src/town.ts) returns static obstruction boxes alongside its meshes. Detail changes leave those boxes alone.

## Runtime ownership

- [main.ts](../src/main.ts) checks WebGL 2, reads the save, creates the scene and collision world and draws before Start. It runs the frame loop, dispatches events and coordinates write completion. Losing focus pauses and clears input. Resume resets accumulated time. A non-persisted page hide disposes of physics, scene, GPU resources, database and sound. Replay reuses the loaded district and resets the physics world.
- [Controls](../src/input.ts) owns the keyboard and pointer captures. A pointer keeps its original job through a drag. Single actions use edges. [UI](../src/ui.ts) manages focus, panels, captions, accessibility options and the HUD. DOM buttons route to the same actions as keys. Device preferences live under `last-ferry/preferences`. [Sound](../src/audio.ts) starts from a player gesture. It synthesizes the engine, surfaces and waterfront. It pauses with play.
- [Simulation](../src/sim.ts) owns the [serializable state](../src/types.ts). Real frames feed a 60 Hz accumulator, bounded to 133 ms of elapsed time per frame. Each step samples input and resolves movement through [motion](../src/motion.ts). It then records gates and processes any departure due before resolving the action. [Traffic](../src/traffic.ts) maintains separate directed car and walker graphs with crossing reservations. See [physics and route tests](simulation.md).
- [View](../src/view.ts) interpolates poses from the last two steps. The chase arm sweeps against static obstacles and contracts near the van on foot. [Models](../src/models.ts) loads local GLBs, merges rigid parts, animates the courier rig, turns the wheels and swaps reel sockets. The physical board and workshop record read the current receipt and earned profile respectively. A renderer frame cannot grant credit.

## Clocks and transactions

`outbound → results → explore` is one trip. The world tick advances during active travel and exploration. The trip tick starts on intentional movement or a valid action and freezes at accepted handoff. Enter and exit take 24 steps with a final clearance check. Interrupting a transfer drops the transient animation and keeps the committed owner. The 72-step handoff is skippable and runs while both clocks are frozen. An early handoff leaves the unspent interval on the world clock. Reload has no wall-time catch-up. Replay allocates a fresh ID, resets traffic, cargo and service, and keeps settings, weather, world time and earned progress.

[Journal](../src/save.ts) uses IndexedDB database `last-ferry`, version 1. Each stable save captures a structured clone and revision before writing. The `local` store holds current and previous snapshots, revision and profile. The `receipts` store is keyed by `local/<trip UUID>/reel`. One read/write transaction checks revision order, inserts or reuses the receipt, recomputes balance, best times and the two possible stamps, then commits the snapshot. Checksums detect damaged snapshots. Recovery reconciles an older valid snapshot with the paid ledger before returning control.

Autosaves occur on stable events, pause and 1,800-world-tick boundaries outside transfers. Save now uses the same path. A new accepted receipt gets a write attempt even after a regular save failure. Until a pending receipt commits, Explore remains available and Replay and newer ordinary saves stay blocked. Retry uses the same receipt key. Returning to the last save explicitly discards pending progress. Only one local profile is implemented.

## Drawing and offline delivery

M1+ captures two filtered 256-pixel cube maps of the street at load, one in each light setting. [View](../src/view.ts) captures the town before adding actors, then uses the matching reflection map during play. Touch, forced low and devices without float render targets use a simpler painted environment with the cloud texture. The maps stay fixed at the approach to the fork. Moving cars and pedestrians can appear in the screen-space wet road reflections.

[Residents](../src/locals.ts) add 14 stationary collision boxes outside the lanes and animate their head, arm and torso gestures within 99 m. [Promenade](../src/promenade.ts) places lamps and vegetation. [Headlands](../src/headlands.ts) extends the horizon. The shared world clock times [water shading](../src/tide.ts) and the pitch, roll and vertical motion of 24 moored boats about their waterlines. The ferry and service launch stay fixed. These changes require no new save fields.

[Surfaces](../src/surfaces.ts) binds sRGB color, linear grain and [wear masks](../src/wear.ts). Lane offset, distance along the road and world position drive worn markings, drains, seams, iron covers and surface roughness. The interpolated van pose projects headlight cones at dusk and pools of red light under braking onto the road. Town windows and vehicle lenses respond to the same dusk setting. All of this runs on both WebGL 2 tiers.

[Coast](../src/coast.ts) builds indexed terrain and small settlements behind the basin. It adds static trunk colliders to the district before Rapier initialization. Time from the world clock drives the leaf vertex shader, [seabirds](../src/seabirds.ts) and water. [Marina](../src/marina.ts) batches moored boats and equipment per berth. Three.js LOD shares the near vertex buffers, switching index lists with hysteresis. These are scenery outside the play envelope. The district gathers static meshes into 9 m cells with conservative bounds. It packs a visible prefix and additional off-camera sun casters, updating instance buffers when membership changes. Each geometry and material has at most two such streams. The camera and directional light frusta are evaluated before upload, preserving shadows from geometry behind the player.

[Finish](../src/finish.ts) renders the scene once into a half-float color target and a depth texture. The alpha channel encodes surface class. Water uses 0.009, roads use 0.05–1 according to puddle coverage and opaque objects use 1. Two quarter-resolution filters spread strong highlights. The final pass reconstructs view positions for contact shading, traces water and road reflections against visible depth, blends high-contrast edges, samples glare toward the projected sun and applies a color grade around filmic tone mapping. Reflections outside the frame fade into the underlying material. The HUD stays independent of exposure. Devices without float targets, forced low mode and adaptive scales at or below 0.76 render directly. Shadows fall from 2048² to 1024² on touch or reduced tiers. Capped DPR is 1.35 in landscape and 1.56 in portrait before adaptive scaling. Every 150 active frame samples the p95 controller checks the 60 or 30 Hz target, with a 3.5 s cooldown and a 0.61–1 scale range. These are configuration values. See [measured results](realism/README.md).

[Pack generation](../scripts/pack.mjs) hashes the production files and worker source. The [worker](../scripts/worker.js) verifies the district before activation and at controlled navigation. Failed candidate installs keep the prior release. Repairs verify the original bytes. An incomplete shell offline can display its own retry page. The [offline panel](../src/offline.ts) surfaces the worker status. A waiting worker activates after old clients close. Browsers can evict both storage systems.

## Diagnostics and future changes

Use Settings → Show performance for live p95 frame interval, scale, actors, submissions and triangles. `?renderer=webgl` uses the shipped WebGL 2 renderer. `?low=1` forces the reduced tier. Unsupported devices get a WebGL 2 message with Retry. There is no WebGPU backend. Art comparisons use district seed 5476 and surface grain seed 9941. Trip IDs remain unique.

Use a separate test profile for `?test&manual` because saves still go to the current origin. After Start, `lf.advance(60)` runs one simulated second. `lf.fixture('fork')` places the camera and van at the reference pose. Other bookmarks include start, seated, market, waterfront, board, handoff and late. `lf.reset()` replaces the trip without deleting the profile. `?test` alone keeps real frame timing. The normal URL exposes none of these hooks.

Profile migration and the resident shoreline are implemented. Cell streaming and co-op remain outside this build.
