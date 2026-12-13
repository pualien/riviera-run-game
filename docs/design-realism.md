# Last Ferry · Design and realism tracker

**12 December 2026 · [Harbor build `c42a191f754d3cdd`](harbor/README.md)**  
All 17 changes are in the local build. The checkboxes record implementation and developer checks on this build. First-time recognition of the shops and characters, listening on physical devices and sustained phone performance remain open.

[Play locally](http://127.0.0.1:4173/) · [Download the verified build](../releases/last-ferry-harbor-c42a191f.zip) · [Original findings, video timestamps and reproduction steps](design-realism-baseline.md)

[Multiplayer.it’s review](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=94s) prompted a question for Last Ferry. On the way back from the dock, can the player see what happened to the reel, the people they helped and the show they funded?

## P1 · Main actions

- [x] **01 · Reel transfer**  
  The courier turns and steps in. Both palms meet the handle at 0.6–1.5 m, with less than 2 mm of error across the measured frames. The original interaction tick sets payment.  
  [30 fps](harbor/handoff-30.mp4) · [60 fps](harbor/handoff-60.mp4) · [Rig checks](../tests/people.test.ts)

- [x] **02 · Clear passenger paths**  
  Emi and Nico check the curb, door and walking path. A blocked passenger waits for the driver to reposition. A saved ride retains its cargo.  
  [Obstructions](../tests/people.test.ts) · [Chrome pickups and drop-offs](harbor/road/road-life.json)

- [x] **03 · Shuttle destination**  
  Market stays visible during boarding. Both touch and keyboard runs missed Market, requested Cove and returned to Market on the next loop.  
  [Platform](harbor/platform.jpg) · [Cabin](harbor/shuttle.jpg) · [Run](harbor/checks.json)

- [x] **04 · Last sailing**  
  The lines release, the gangway retracts and the ferry pulls away. The early and deadline cases pay 125 and 100 once. A reload retains the ship’s position and suppresses a second horn.  
  [Docked](harbor/docked.jpg) · [Departing](harbor/departed.jpg) · [Timing](../tests/boats.test.ts)

- [x] **05 · Caption priority**  
  Teo’s line survives the shower at tick 5,440. The muted portrait test used large captions, paused during transfer and kept the acceptance tick on the receipt.  
  [390 × 844](harbor/caption.jpg) · [Checks](harbor/checks.json)

## P2 · Harbor life

- [x] **06 · Traffic around a parked van**  
  The six vehicles can pass a parked van on either straight workshop approach. They yield to people and wait if both paths are blocked. Removing the obstruction drains the queue. Curved sections still use the existing traffic rules.  
  [Detour tests](../tests/streets.test.ts)

- [x] **07 · Shelter and closing**  
  Both roaming walkers find cover during two shower cycles. Rain stops beneath the awnings. Lina packs up and closes the shutter while the return box stays accessible.  
  [Schedule tests](../tests/streets.test.ts) · [Rain](../src/weather.ts)

- [x] **08 · Screening invitations**  
  The dusk film is public. Inviting Lina and Teo reserves two seats and adds their greetings. The print credit depends on carrying Lina’s program. A saved invitation survived offline relaunch.  
  [Without](harbor/screening.jpg) · [With](harbor/invited.jpg) · [Offline](harbor/restored.jpg) · [Guests](harbor/guests.jpg)

- [x] **09 · Cove access**  
  Fork and bend signs now follow the delivery state and shoreline availability. Both ferry routes stay visible.  
  [Outbound](harbor/fork-locked.jpg) · [Explore](harbor/fork-open.jpg) · [Unavailable](harbor/fork-closed.jpg)

- [x] **10 · Distinct shop stock**  
  Forno displays loaves on slatted racks. Marina displays produce. Lina’s tied bundles use the same count as the return price. The saved return entries survived an offline reload.  
  [Shopfronts](harbor/shops.jpg) · [One bundle](harbor/stock-low.jpg) · [Four bundles](harbor/stock-full.jpg)

## Visuals and sound

- [x] **11 · Recognizable regulars**  
  Lina, Teo, Emi and Nico have distinct faces, hair or headwear, clothing and gestures. The seating pass lowered the benches and moved the leading edge behind the guests’ shins.  
  [Guests](harbor/guests.jpg) · [Emi](harbor/road/emi-pickup-walking.jpg) · [Nico](harbor/road/nico-pickup-walking.jpg) · [Rig](../tests/people.test.ts)

- [x] **12 · Tire spray**  
  Each contact reads the road’s drainage field. The van throws more spray on the waterlogged side. Both van and trike stop spraying on dry ground, in the workshop and at rest.  
  [Contact tests](../tests/harbor.test.ts) · [Wet road](harbor/fork/wet.jpg)

- [x] **13 · Headlights**  
  A shadow-casting lamp projects two overlapping beams onto pavement, shopfronts and traffic. The beam turns with the vehicle. Low graphics uses a smaller shadow map.  
  [Wall](harbor/wall.jpg) · [Bumper](harbor/bumper.jpg) · [Lighting checks](harbor/lighting/lighting.json)

- [x] **14 · Water contact**  
  A fading trail follows the swimmer. Buoys and the launch follow the swell. The breakwater has varied rocks and a wet edge. The swim test visits both buoys and exits via the ladder.  
  [Wake](harbor/wake.jpg) · [Swim and resume](harbor/cove/cove.json)

- [x] **15 · Local sound**  
  The bakery call has a directional cue. Passing scooters pan and change pitch. The radio and vendor use local English synthetic voices when available. Caption, attenuation, local voice selection and cancellation checks passed. The voice API was simulated for the speech test.  
  [Sound tests](../tests/harbor.test.ts) · [Speech requests](harbor/clips.json)

## Expansion

- [x] **16 · The porter’s detour**  
  The porter takes programs from the ferry office to Caffè Stella. Helping cuts loading time. Watching, following or ignoring the porter preserves the same free delivery. The counter changes once and stays stocked across replays.  
  [Cart](harbor/programs.jpg) · [Café](harbor/cafe.jpg) · [Three paths](../tests/streets.test.ts)

- [x] **17 · Passenger launch**  
  In Explore, the free launch runs from the pier to the Cove. It boards for eight seconds and crosses in 25. Landing is automatic. Recovery returns passengers to a safe stop and preserves a van parked in the main district.  
  [Pier](harbor/pier.jpg) · [Crossing](harbor/launch.jpg) · [Recovery](../tests/boats.test.ts)

## Evidence still needed

Items 18 and 19 carry forward to [M9 · Playtesting and polish](m9/README.md).

- [ ] **18 · First visit.** Run the [unprompted study](playtest.md). Target at least 4/5 for each of bonus comprehension, unaided arrival and road recognition. Look for 3/5 Explore players finding and explaining the poster within 90 seconds. Record Replay separately.
- [ ] **19 · Sustained performance.** The [M3 desktop run](m3/desktop.json) measured 16.7 ms p95 over 150 seconds on one M1 Pro. Repeat on the candidate build for ten minutes, including rain, traffic, boarding and swimming. Record warm p95 against 16.7 ms desktop and 33.3 ms on physical iOS and Android. Recheck offline resume. [22:48 · slowdowns under load](https://www.youtube.com/watch?v=-Cg-xs7G7XY&t=1368s)

Use the [short desktop measurements](harbor/fork/measurements.json) only for the fork comparison. Include the new launch and screening in the next device run. With names hidden, ask which shops and people players recognize. Check the spoken lines with and without a local English voice installed.
