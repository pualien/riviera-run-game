# Last Ferry · Design and realism · baseline

[Current build and test results](design-realism.md)

**Start with the reel, passenger doors and shuttle.** The reel can jump between hands, a passenger can board through an obstruction and the next stop disappears just when the player needs to choose it.

In [Multiplayer.it’s review](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=94s), the reviewer credits the world’s believability to how people, places and activities respond to each other. In Last Ferry the clearest test is the trip back from the dock. Can the player see what happened to the reel, the people they helped and the show they funded?

**Review basis · 12 December 2026**  
I compared the full Italian transcript and ten-second YouTube preview frames with [M3 0.3.0](m3/release.json), its [silent gameplay tour](m3/gameplay.mp4), the working source and newer [fork](evidence/cove-sign-2f9ade51.jpg) and [shop](evidence/market-displays-2f9ade51.jpg) views from build `2f9ade51c97e121d`. The time links point to commentary or illustrative shots. The priorities and tests are proposals for Last Ferry.

All 47 existing automated tests passed. The staged checks below probe additional cases. First-time players and physical phones still need separate testing.

Keep the IDs when moving items. Check a box after its test passes and add the build, date and evidence link next to it. P1 and P2 track current gaps. The experiments are optional design choices.

## P1 · Make the main actions believable

- [ ] **01 · Keep the reel in contact with both hands during transfer.** At the 1.5 m interaction limit, the [case changes hands](../src/view.ts) at 49% of the animation even when the courier faces away. The gap between grip points across that switch measured **0.72 m facing Teo and 1.57 m facing away**. Turn and reach after accepting the action. Record front, side and rear approaches at 30 and 60 fps. The case follows a continuous path, Skip still works and payment uses the original acceptance tick. [11:17 · passing an object](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=677s) · [20:00 · animation delays](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1200s)

- [ ] **02 · Give passengers a clear path to the door.** The [normal rides](m3/road/road-life.json) work. A test obstruction at the curbside door still allowed Emi to board in both directions. [Ride eligibility](../src/rides.ts) checks proximity and speed. [Passenger motion](../src/riders.ts) goes straight to the door. Block the door and then the path at both stops. Emi and Nico should use a clear path or ask the driver to reposition. Retry, drop off and reload mid-ride without losing cargo. [17:58 · pickups](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1078s)

- [ ] **03 · Show the destination before the passenger commits.** At the [platform](m3/cove/shuttle-stop.jpg) and [in the cabin](m3/cove/shuttle.jpg), the [HUD](../src/ui.ts) hides the [next stop and countdown](../src/shore.ts) whenever **Board shuttle** or **Request stop** is active. From the ferry office, keep Market visible through boarding. Show Cove when the next leg starts, then confirm the requested stop. Miss one stop and recover on the next loop using both touch and keyboard. [5:17 · connected routes](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=317s)

- [ ] **04 · Make the last sailing visible from shore.** The horn sounds, the barrier closes and the [crew](../src/traffic.ts) clear the ramp, but the [passenger ferry](../src/marina.ts) stays alongside. Show the gangway retracting and the ferry pulling clear. Compare a muted early arrival followed by Explore with an arrival exactly at the deadline. The [poster](m3/board.jpg), receipt and dock should agree. Keep Teo reachable, pay 125 early or 100 late, and never repeat the horn on reload. [1:58 · visible consequences](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=118s)

- [ ] **05 · Keep important captions readable through weather changes.** [Rain can overwrite Teo’s line](../src/main.ts) in the [single caption slot](../src/ui.ts). Accept the reel as the weather cycle reaches tick 5,440. With sound muted, the handoff outcome must remain readable ahead of ambient rain. Repeat with large captions on a narrow phone and check that pause freezes the line. [24:04 · subtitle options](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1444s)

## P2 · Give the harbor a life of its own

- [ ] **06 · Keep a parked van from stopping the district.** With the van in the approach lane, all six vehicles were waiting on the same road at 120, 180, 240 and 300 seconds. The control had none stopped at those samples. [Traffic](../src/traffic.ts) retries its route but cannot pass a persistent obstruction. Test a clear detour, a blocked detour and removal of the obstacle. Keep unaffected routes moving, preserve pedestrian priority and drain the queue without teleporting. [22:32 · watching traffic while stationary](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1352s)

- [ ] **07 · Let people finish work and seek shelter.** [Fourteen locals](../src/locals.ts) gesture and react to the van from fixed positions. Neither roaming walker entered the shelter task in the first five-minute idle cycle. [Lina’s stall](../src/venues.ts) switches directly to closed. Follow a vendor and a walker through two showers, closing and a reload. They should finish crossing, reach actual cover, resume work or pack up, and leave the drop box accessible. [6:04 · life outside missions](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=364s)

- [ ] **08 · Pay off Lina and Teo’s invitation.** The [workshop saves the invitation](../src/activities.ts), yet the [two spectators](../src/view.ts) appear at the [dusk screening](m3/shoreline/screening-dusk.jpg) regardless. Compare invited and uninvited saves. Reserve their seats or add a recognizable greeting tied to the invitation. Show Lina’s print if earned. Keep the public film available either way and preserve the difference offline. [8:17 · supporting cast](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=497s) · [11:28 · recalling shared events](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=688s)

- [ ] **09 · Tell drivers when the Cove road opens.** The [fork and bend signs](../src/town.ts) point to the Cove even when the [ramp](../src/shore.ts) is unavailable. This could draw a first-time driver down a closed route. Show access status before the turn, retain both ferry directions and test outbound, Explore and an unavailable shoreline pack without HUD guidance. [19:03 · route choice](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1143s)

- [ ] **10 · Give shops distinct stock and silhouettes.** The Marina greengrocer and Forno bakery share four identical produce displays in the newer shop view. [Stall geometry](../src/town.ts) also stays unchanged as [market stock and quotes](../src/life.ts) change. Give Forno bread racks and show returned stock at Lina’s stall. Cover the names, identify both trades from the street, then compare low and high stock after reload. [4:19 · repeated scenery](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=259s) · [17:08 · local prices](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1028s)

## P2 · Close visual and sound gaps

- [ ] **11 · Make recurring characters recognizable up close.** The [shared rig](../src/models.ts) already varies faces, hair, hats and cloth by role. Give Lina, Teo and the riders distinct profiles, gaze and gestures. Compare close views at the stall, passenger seat and screening with names hidden. Check hands, straps and seat contact during movement. [23:03 · hair and motion](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1383s)

- [ ] **12 · Match tire spray to the road under each wheel.** [Puddles](../src/wear.ts) are local. [Spray](../src/spray.ts) uses overall wetness and speed. Cross one puddle with one side of the van, then repeat under cover, stopped and in the trike. Spray should follow the wet tire and fade on dry ground. Preserve the existing handling across lighting presets. [21:26 · vehicle and terrain](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1286s) · [25:11 · surface feedback](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1511s)

- [ ] **13 · Carry headlight beams onto nearby objects.** [Dusk beams](m3/headlights-wet.jpg) are [projected on pavement](../src/surfaces.ts). Turn toward a wall, then follow a van. Light should climb the wall or bumper, track steering and stop at the obstacle. Check brake lamps and direction signs on low graphics too. [21:50 · light across the road](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1310s)

- [ ] **14 · Connect the swimmer, buoys and shore.** [Swimming](m3/cove/swim.jpg) already produces spray and a moving ring. [Buoys are fixed and rocks repeat](../src/cove.ts). Add a fading trail behind the swimmer, bob the markers with the water and vary the waterline on the breakwater. Check both numbered buoys and the ladder from water level and the [shuttle](m3/cove/shuttle.jpg). [4:30 · wakes around boats](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=270s)

- [ ] **15 · Put sounds where the action happens.** [Synthesized cues](../src/audio.ts) distinguish the roads. The radio line is a tone and caption. Add a localized stall call, a passing scooter and a brief original radio voice. Turn away, enter the café, pause and replay. Verify direction, attenuation and no stale lines. Repeat muted with equivalent visual cues. [24:19 · in-world audio](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1459s)

## Optional design experiments

- [ ] **16 · Let an ordinary event start a detour.** A porter wheels a stack of programs from the ferry office to the café. The player can watch, follow or offer help. Test all three paths. The delivery finishes independently, the café changes once and ignoring it costs nothing. [6:10 · spontaneous encounters](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=370s) · [27:15 · systems working together](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1635s)

- [ ] **17 · Make water a way to travel.** The [swim course and cable shuttle](m3/cove/cove.json) work. Try one short passenger launch between the pier and the Cove in Explore. Compare it with the existing land route. A missed departure, interrupted ride or unavailable Cove must leave a walkable return and preserve the van. [4:59 · water as a route](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=299s)

<details>
<summary>Reproduce the staged checks</summary>

Use [freshState and createSim](../src/sim.ts) at 60 ticks per second with no scenery colliders except the explicit door obstruction. Coordinates are (x, z) in metres. These checks isolate the simulation and rig. Use gameplay recordings to judge visible motion.

| ID | Setup and observation |
|---|---|
| 01 | Place the courier at (1, −201.5) and Teo at (1, −203) facing back toward the courier. Run one second of carry and idle. Play handoff and lift from progress 0. Measure world-space distance from the courier’s Grip at 35/72 to Teo’s at 36/72. Courier headings 0, π/2 and π gave 0.72, 1.55 and 1.57 m. |
| 02 | Seat the courier at (2, 174) with cargo in the van. Center a 0.45 × 1.72 × 0.45 m box at the [curbside door](../src/motion.ts) using `door(van, curbSide, 1.48)`, height 0.9 m. At headings 0 and π the standing check returned null. The game assigned the same 136-tick boarding duration with or without the box. Emi reached the seat in both cases. |
| 03 | Start Explore, reel delivered, at the ferry office station on world tick 0. Board and stay aboard. At ticks 826 and 1,440 the simulation offered Request stop with Market and Cove respectively as the next stop. The HUD suppresses the hint while the action is present. |
| 05 | Set world tick 5,439, trip tick 5,000, trip started and automatic weather on. Interact at Teo. The handoff event coincides with weather phase 5,440. The rain caption is written last. Confirm visually in a browser. |
| 06–07 | Compare the default parked van with (2.6, 139), heading 0. Run 18,000 idle ticks. Sample vehicles below 0.01 m/s every 60 seconds and log walker shelter tasks every tick. After moving the van back, two vehicles were still stopped 30 seconds later. |
| 09 | Query shoreMargin at (−74, 4) driving. The ramp is excluded outbound, open in Explore and excluded with the shoreline disabled. Compare with the [fork camera](../tests/intersection.mjs). |

</details>
