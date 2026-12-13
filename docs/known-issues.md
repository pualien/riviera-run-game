# Open checks

## M9 · 0.9.0

The [M9 results](m9/README.md) cover the updated harbor and city. First-time wayfinding and discovery, physical iOS and Android performance, installed offline launch and listening on device speakers remain open. The 120-second deadline is provisional. The earlier build notes below preserve what was known at each release.

The [first Porto Alba entry](m9/entry.json) can briefly stall. In Chrome on Apple M1 Pro, the longest frame was 349.9 ms at first entry and 16.8 ms on the two later entries. The [two long runs](m9/README.md#sustained-performance) averaged 59.97 fps at full scale.

## Porto Alba · 0.8.0

- [The island](m8/README.md) runs as a separate city visit. The original harbor keeps its own van, trike, delivery clock and traffic. City cars stay on the island.
- Damage applies to vehicles and selected street props. Buildings remain standing. Pursuits and responses use simplified vehicle paths. Characters can clip through one another in close groups.
- Phone checks use emulation. The desktop timing sample covers a short stay at the quay. Physical phones and prolonged city driving need further testing.

## Original harbor


The [harbor build notes](harbor/README.md) cover the newer route, local voices, short performance runs and outstanding player and phone checks. The results below describe the archived M3 build.

## M3

- **Human evaluation is outstanding.** No new testers were available. Wayfinding, bonus comprehension, street recognition, human steering workload and the unprompted 90-second poster discovery measures have no results. The [protocol and muted clips](playtest.md) keep these distinct from prompted tests.
- **Physical phones and installed mode remain untested.** Chrome touch emulation exercises input and layout on the desktop GPU. Real Safari and Chrome lifecycle, standalone launch, thermal behavior, OS storage eviction and the 30 fps target need physical devices. A successful Chrome installation audit does not establish installed behavior.
- **Desktop pacing.** See the [current performance results](m3/README.md#desktop-performance). The [M1+ 150-second run](m1-plus/README.md#desktop-frame-pacing) averaged 60 fps at 1080p and full scale, with a 16.7 ms p95. The prior 10-minute sample belongs to an earlier M1 build. The new scene uses more geometry even on low graphics.
- **The game still looks stylized.** The [M1+ review](m1-plus/README.md#what-to-generate-next) prioritizes faces, hair, hand contacts, repeated façades and vegetation. People share a skeleton. Seated steering and the handoff use approximate poses. The shoulder strap can overlap the collar. Fourteen new bystanders gesture in place. Small props can clip into neighboring geometry. The workshop, café and tailor offer close interaction. Most other doors remain scenery. Facades, rocks and crowds still repeat. The cove water is a shaded plane. The outdoor film is a cycle of three original captioned stills.
- **WebGPU remains unimplemented.** The game needs WebGL 2. Devices without float targets, forced low graphics and adaptive scale at or below 0.76 skip depth-based shading and reflections. Reflections can cut off near screen edges. The van’s rear privacy glass is opaque and uses a fixed environment capture on desktop. Shadow detail and fine railings may shimmer. Narrow portrait views crop secondary quay lettering. Distant homes repeat, the headlight projection only lights the road, and window interiors are shallow. The 24 moored craft rock with the world clock. The water surface is a plane with animated shading.
- **Driving and pedestrians.** A hard contact stops the vehicle, moves the body and can damage the bumper. The collision model omits full body deformation and rollover dynamics. The two scooter riders and two aircraft follow programmed routes. The van and cargo trike are the playable vehicles. Passengers can board and leave at signed stops. Pedestrians stop the van safely. Obstruction avoidance on fixed lanes is conservative. A parked vehicle may cause a long queue until moved. Footstep probes cover controlled level and ramp conditions. Contact at individual curbs can vary. The ferry barrier closes and horn sounds, while the ship remains docked.
- **Sound and story.** The synthesized soundscape has no recorded voices or vendor calls. Audio was exercised through the browser lifecycle. Independent listening tests on device speakers are outstanding.
- **Development server.** During concurrent browser tests, Chrome intermittently reported aborted Three.js and Rapier module requests on port 5173. Triggering a Vite reload during initial downloads reproduced the cancellations. With stable sources, a repeat with request diagnostics passed on both origins, including walking, entering, braking and saving. The production preview bundles both dependencies and the production release checks have not reproduced this cancellation.
- **Expansion.** The cove loads as one extra module at startup. There is no geographic streaming. The [missing-module test](m3/cove/cove.json) covers a suspended circuit. Keep the delivery receipt and earn the final payment only after repair. Progress stays local. A loaded trip from before M1++ retains its original traffic until Replay.
- **Storage.** Saves are local to an origin and browser profile. Simultaneous tabs can have different local views of the same trip. Losing site data can remove both saves and the offline pack. There is no cloud restore. The large bundled physics and renderer module triggers Vite's size advisory.

The highest-value next step is a first-time phone playtest on both platforms. Collect the 90-second Explore behavior before showing the poster or explaining the stamps.
