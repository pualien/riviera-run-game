# Last Ferry — gameplay systems and acceptance tests

This is the implementation specification for the original harbor district. Numbers are initial tuning values. The [video review](VIDEO-REVIEW.md) links the design decisions to their inspiration. The [player experience](PLAYER-UX.md) defines how players see and control them.

**Design goal.** On the first visit the player delivers a reel. On the second they know a different way to the quay, recognize someone they helped and can point to something in the harbor that changed because they were there. A player who spends the afternoon exploring can still finish the delivery.

| Stage | What to deliver | Gate for moving on |
|---|---|---|
| M1 · First playable | Two distinct routes, a grounded courier, traffic, one saved delivery, story cues, weather presets, a changing poster, route stamps and free exploration. Keep the district resident. | A1–A14 plus the [desktop and touch checks](PLAYER-UX.md). Verify the first trip, Explore, Replay and offline recovery. |
| M2 · District life | Lina’s favor, return orders, market stock, a café, postcards, recurring characters, marquee restoration, separate profiles and continuous weather. | B1–B7. Show a consequence on a later trip and test the frame and navigation targets in [START-DEVELOPMENT](START-DEVELOPMENT.md). |
| M3 · Harbor expansion | Open the cove and boathouse, add transit, recreation, ownership and recurring work. Profile before adding streaming. | C2–C5. Run C1 only for a streaming candidate. Compare it with the resident build on the same recorded route. |
| M4 · Living city | Explore Porto Alba, meet residents, drive the Lampo and acquire a sedan or pickup. | [Driving, ownership and traffic](tests/alba.test.ts) |
| M5 · Destruction | Break roadside props, dent panels, wreck a car and tow it to Officina for repair. | [Street objects and debris](tests/streetScene.test.ts) |
| M6 · Crime and consequences | Spar at the boxing club, face police pursuits and recover at the clinic. | [Health and arrest checks](tests/alba.test.ts) |
| M7 · Factions | Take a federal assignment, earn a pass and bring supplies to Fort Alba. | [Access checks](tests/alba.test.ts) |
| M8 · Expanded world | Use the map, take paid fares, visit shops, ride the shuttle and run a timed circuit. | [City guide and browser checks](docs/m8/README.md) |
| M9 · Playtesting and polish | Review the first delivery, tune both districts on desktop and phones, and verify installed offline play. | [M9 checklist](docs/m9/README.md), including A9–A11, A13, B2 and UX4–6. |
| Optional co-op | Decide in M9 whether to pursue a separate two-player experiment. Solo stays available offline. | D1 only if approved with a hosting plan. |

When launching the development prompt, implement M1 only. Later sections establish boundaries so the first build stays small. Keep test evidence in docs/progress.md with build identifier, device, renderer, viewport, input method, seed, expected versus actual outcome and links to captures. Never convert an untested result to a pass.

## Shared rules for the trip

Use one authoritative simulation state. Each fixed step consumes input, resolves movement and proximity, processes any departure due at that tick, applies eligible interactions, records outcomes, then publishes presentation events. UI, animation, captions and sound read these events. They cannot grant rewards or independently transfer the reel.

- Give each attempt a unique trip ID and persist it on creation. Continue reuses the ID. Replay or confirmed restart creates a new one. Keep settings, balance, purchased cosmetics and best times across attempts.
- Start at the workshop with the reel attached to the courier. Entering the van moves carried cargo to the passenger shelf. Exiting takes it back. Once delivered, the reel stays delivered even if the player gets back in the van. Recovery moves the van to a checked road anchor and moves the courier only if seated. Allow a full walking delivery.
- Use integer active ticks at 60 Hz. Start at tick zero on the first intentional movement above the dead zone or valid gameplay interaction. Start, camera look, Help and menus cannot start the timer. Pause, hidden tabs and loading consume zero ticks. Store the deadline with the trip so later tuning cannot alter an existing run.
- Begin with 120 s or 7,200 ticks. During testing record clean trips on both routes with each input type. Set the release deadline to the slower route's median clean time across inputs multiplied by 1.25, rounded up to five seconds. Check first-time player behavior before locking it. No waiting to stretch a short trip.
- At tick T, accept a handoff only on foot, reel held, within 1.5 m of the land-side attendant with an unobstructed path. T below the deadline earns the bonus. Equality is late. At the deadline play one departure cue and close the boarding lane before handling any same-tick handoff. Keep the attendant accessible for the next sailing. The player never has to wait for a boat.
- Between the workshop and handoff, record a set of midpoint gates crossed toward the quay on foot or in the van. Cover the pavement and sidewalk, ignore reverse crossings and count each gate once. At delivery classify one gate as Waterfront or Market, both as Mixed and neither as Other. All four qualify for payment and separate best times. Only Waterfront and Market each earn their own permanent route stamp. No stamps for a partial trip, Mixed or Other. Help explains how to earn a missing stamp. Stamps never affect pay or access.
- Freeze the route and trip time at accepted handoff. Use a separate world tick for free movement, schedules and weather. Pause both clocks when play is suspended. Before delivery, crew and boarding follow the trip deadline. For an early delivery carry the remaining ticks to departure into Explore, then sound the horn and close the lane once. For a late delivery the departure has already happened. Persist the departure flag. Never catch up from wall time on restore.

### M1 · What changes after handoff

The trip moves from outbound to results to Explore. Freeze both clocks during results. Replay from results or Explore starts a fresh trip. If a job is active, require confirmation to cancel it and release its cargo first. A saved Explore session resumes at the saved position without replaying the results. Restarting an incomplete trip discards only its uncommitted choices. Continue never creates a fresh trip.

Place a hand-painted cinema poster on the ferry office board beside the route from the attendant back to the parked van. Keep its silhouette visible from the walking route, including when a vehicle occupies the nearest bay. A deckhand stops to straighten it. Leave it unmarked on the HUD until the player approaches on foot. Inspection is optional, free and repeatable. A new outbound trip starts with **Awaiting reel**. Render **Reel aboard** for an on-time handoff and **Booked for next sailing** for a late handoff. Read the current trip's receipt, including a visibly unsaved pending receipt, rather than inferring the outcome from the current ferry position.

After the result, let the player revisit the workshop, inspect the board, walk or drive both roads, save and replay. Show the two route stamps on the workshop wall and in the result. If both are filled, show best times. No extra payout for reading, revisiting or filling a stamp. Maintain one human-readable account of what happened even if the player mutes audio or skips the handoff.

### Save boundaries

| Lifetime | Save with | Clear or replace when |
|---|---|---|
| Profile | Receipts, credits, stamps, best times, purchases, discoveries, NPC history, stock and restoration stages | Only on an explicit, confirmed profile reset. Switching profiles leaves the prior one intact. |
| Trip | Trip ID, deadline, elapsed ticks, phase, gate set, ownership, favor decision, return order, frozen result and cue flags | Replay or confirmed restart creates a new ID. Keep old receipts. |
| World | World tick, lighting, weather, actor tasks, player and vehicle poses, safe anchors, departure schedule | Restore on Continue. On Replay reset spawn positions and ferry service while retaining world time, persistent changes and weather. |
| Temporary | Touch pointers, held keys, prompts, camera interpolation, temporary reservations and unconfirmed purchases | Rebuild from the committed state, never replay a button press |

M1 has one local profile. **Save now** writes the same versioned snapshot as autosave, with a monotonically increasing revision. Offer it in Pause even offline. Save on stable transitions and every 30 active seconds. If paused during a transfer, autosave the last stable state, disable manual saving until stable and say which state will resume. Keep a last-known-good recovery copy for corruption. When recovering an older snapshot, reconcile newer committed receipts and purchases before allowing another interaction. Never replace a newer balance with an older one.

While a receipt is pending, allow movement and inspection. Hold back newer saves, job acceptance, purchases and profile changes. Offer Retry or an explicit return to the last saved state with a warning that pending progress will be lost. Retry must first check for an existing receipt and then refresh the latest stable state. Never lose an acknowledged reward on Replay.

M2 adds three independent local profiles including the original. Select profiles from the title screen, showing location, last saved time and completion status. Migrate the original slot without duplicating credits. Namespace every gameplay key by profile. Keep device accessibility preferences shared. Confirm overwrite, preserve the current profile on failed migration and isolate corrupt slots. No cloud account is required.

## 1. Character animation and interaction

**M1 assets.** Use a licensed or original skinned courier GLB with a single skeleton, feet at ground level, meter scale, named hand and seat attachments, and an export manifest listing clip names, duration and contact markers. Keep the reel, seat, shelf and handoff point as named sockets. Validate rig scale, bone names and orientation at import. Use Sculta for the rigid reel case and dock fittings. Keep a low-cost fallback rig for missing clips and report any fallback in the handoff.

**Motion.** Let the physics capsule own position. Use in-place idle, walk, run, carry, seated, enter, exit and handoff actions. Blend to walk above 0.18 m/s and back to idle below 0.08 m/s. Blend walk into run from 2.2 to 3.6 m/s. Start with a 160 ms crossfade. Scale playback by actual horizontal speed divided by authored stride speed, initially clamped to 0.8–1.2. Match footfall phases across gaits. Fade to idle when blocked even if input remains held. Use an upper-body carry pose while walking.

**Contacts.** Mark heel strike and toe release in each loop. In close view sample ground under each planted foot, excluding the courier collider. Limit ankle correction to 12 cm, adjust pelvis gently and release on lift. Handle larger steps through the controller or reject the step. Check that capsule and van do not intersect at both door anchors. Mirror only when handedness, door and reel placement stay credible.

| Action | Before accepting | Commit and recovery |
|---|---|---|
| Enter | Door within 2 m, van below 0.5 m/s, clear approach, no active transition | Brake and reserve the door. Align for up to 0.35 s, blend to seated. Recheck clearance before seat contact. At contact switch owner, input and any undelivered cargo together. On failure return to the last safe foot pose. |
| Exit | Van below 0.1 m/s, brake held by simulation, safe standing location | Try nearest door then opposite side. Check swept capsule and walkable ground again at foot contact. Commit walking and any undelivered cargo together or remain seated. |
| Deliver | Eligible land-side handoff | Commit at accepted input. Play the handoff over 1.2 s. Skipping or a missing clip goes directly to the result. |

Ignore repeated commands during transitions. Save only stable states. On interruption restore the last committed state, release door reservations and suppress held inputs until released. In M2 add turn-in-place, curb steps, head turns and dialogue gestures only after base contacts pass.

**Engineering references.** [Three.js animation actions](https://threejs.org/docs/pages/AnimationAction.html) cover clip blending. [Rapier’s character controller](https://rapier.rs/docs/user_guides/javascript/character_controller/) covers movement correction and ground handling. Foot locking and transition policy remain project work.

## 2. Pedestrians, traffic and schedules

**M1 neighborhood.** Author two separate directed graphs for lane centerlines and pedestrian paths. Give every edge an ID, length, speed, permitted actors, crossing conflict group and open/closed flag. Connect the workshop, both forks, market, crossing, ferry office and waiting area. Use travel time as path cost. Use straight-line distance divided by maximum actor speed as an A* lower bound. Replan on destination or closure changes, not every frame.

- Begin with two vehicles, two walkers and one dock crew. One walker goes from the market to the ferry board, the other returns from the office. Give them different dwell times and starting offsets. Crew move crates until the last 15 seconds, signal boarding, then step away from the closed lane. No actor blocks the handoff point.
- Run motion and collision checks at simulation frequency. Update decisions at 10 Hz nearby and 2 Hz beyond 45 m. Stagger by stable actor ID. Keep actors near conflict zones at the higher rate. Visual interpolation must never grant crossing permission.
- Vehicles aim for 30 km/h on the quay and 15 km/h at the market. Maintain at least 2 m plus 1.5 seconds of following distance. Slow before a crossing based on available stopping distance. Occupied crossings take priority. Grant one conflicting movement at a time, oldest eligible request first, breaking ties by actor ID. Reserve only with a clear exit. Release after the tail clears. Never expire an occupied crossing.
- Pedestrians walk, wait, cross, look at the board and resume. Yield to occupied lanes. Use short-range separation and sweep the next step. A blocked actor waits, then tries an alternate open path after 4 s. If none exists, wait at a safe anchor and retry on graph change. Never teleport a visible actor. Keep a continuous walkable bypass around the parked van.
- M2 grows to six vehicles total if profiling allows. Add shelter destinations during showers and a market closing routine. Change destination only at a safe node. Preserve the active path through a crossing. Restore actor ID, route, progress and task on reload, then rebuild reservations from actual occupancy.

### Streets that work without a map

| Place | Read it from the road in M1 | Discover it on foot |
|---|---|---|
| Workshop courtyard | Faded blue van, film-spool sign and a bright rectangle of sea through the open door | Check route stamps beside the workbench. In M2 preview the workshop marquee from the street. |
| Market climb | Fabric canopies, close plaster walls, handcarts and vendor calls before the hairpin | A stallholder packs the last programs for the cinema. In M2 meet Lina and visit the café. |
| Waterfront | Open sky, rope coils, metal rails, longer sight lines and rigging against masts | Watch the crew work. In M2 compose a postcard from the overlook. |
| Ferry office | Orange funnel above the roofs, luggage stacks, the ramp and a steady light by the attendant | Check the poster. In M2 inspect the order clipped beside it. |

Use an ordinary walker or crew member for the M1 ambient moments. Neither a crowd nor a cutscene is required. In M2, each zone has a small set of authored encounters. For example, a gust sends a stack of programs under the stall, or a deckhand helps a visitor find the quay. Select by seed, light, weather and completed favors. Start only in view with room for a pedestrian bypass. Run one at a time, at most once per encounter per trip. Save consumed IDs. A missed encounter cannot block a mission, create a debt or repeat immediately when the player turns around.

**Engineering references.** [Red Blob Games on graph search](https://www.redblobgames.com/pathfinding/a-star/introduction.html) informs route selection. [Craig Reynolds on steering](https://www.red3d.com/cwr/steer/) informs local movement. The traffic rules above are authored gameplay choices.

## 3. Rewards and a small harbor economy

**M1.** Start with zero local credits. Pay 100 per completed reel trip plus 25 for on-time delivery. No price for recovery, missed boats or restarting. Show the base, bonus and new balance at handoff. No purchases or real-money systems in M1.

Use a unique ledger key made from profile ID, trip ID and job ID. For a reel delivery, commit the receipt, balance, best time, route stamp, delivered state and any applicable stock and favor effects in one IndexedDB read/write transaction. Include the route, elapsed ticks, on-time flag, base, bonus and program card status on the receipt. A return job does not rewrite the reel receipt. Enforce unique inserts. Update the saved indicator only on transaction completion. A duplicate loads the prior receipt without changing the balance. Reject stale autosaves by revision. On failure keep a pending receipt in memory, show “Progress unsaved”, retry with the same key and warn before leaving. Never spend pending credit or promise recovery of data that could not be stored.

### M2 · Two independent chances to help Lina

| | Outbound favor | Return contract |
|---|---|---|
| Where and when | Stop on foot at Lina’s stall while carrying the reel. The departure clock continues while considering the offer. | After any reel delivery, inspect the handwritten order beside the poster in Explore. No expiry. |
| Choice | Carry her printed program card to the screening. Accept collects it immediately. Decline ends the offer for this trip. Walking away leaves it available. | Accept locks the displayed price and collects one crate for the market. Leave keeps the order available. One completed return per trip. |
| Consequence | Attach the card to the reel so it follows all transfers. At handoff add “Programs by Lina” to the poster, even if late. No extra stop, cash, stock change or deadline extension. | Transfer the crate with the courier and van. Deliver on foot at the stall or its marked drop box after closing. Pay the locked amount once. |
| Memory | Save the decision and record fulfillment only on delivery. On a later visit Lina recalls the screening and offers a different line. | Save cargo, destination, quote and receipt. Confirm before discarding an active return. A declined favor never removes this job. |

**Stock and purchases**

- Start market stock at 2 crates, range 0–4. A new completed reel trip consumes one crate, floored at zero. A return adds two, capped at four. Apply stock movement inside the corresponding receipt transaction, once per job. Time outside the app never changes stock.
- Quote after the reel handoff. Offer 80 credits at stock 0–1, 60 at 2 and 40 at 3–4. On a fresh M2 profile an on-time delivery leaves 125 credits and stock 1. Completing the return leaves 205 credits and stock 3. Buying a 150-credit van paint finish leaves 55. Reject a second purchase of an owned finish. A missed bonus must never block the next job.
- In M2 purchases are cosmetic. At the workshop choose the van finish or restore the marquee in order. Repair the frame for 100 credits, then relight the letters for 200 more. Preview the actual façade by day and at dusk before payment. Change the street model, workshop greeting and receipt together after commit. A player may complete both stages with three late reel deliveries and no optional work.
- Preview the cost and remaining balance, reject insufficient funds, require the previous stage and use stable purchase IDs per profile. Apply debit and ownership atomically. Duplicate taps cannot debit twice. Migrate an existing M1 profile once with stock 2 and preserve past receipts without repricing them. Do not retroactively consume stock for an old handoff.

### M2 · Time away from work

The café is an accessible interior with a street-facing window, seating and a free rest action. Also offer rest in a stationary parked van. Allow rest in Explore with no cargo, active job or pending save. Preview the next light preset. Alternate golden hour and dusk in 300-second blocks of world time. Rest advances to the next boundary, never rewinds the trip or changes receipts, prices or relationships. Advance elapsed weather, crossing-safe actor schedules and ferry departure once, suppress skipped audio and restore control at the same seat. Cancel changes nothing. No real-time wait is required.

At the pier overlook, offer a free postcard in Explore. Frame the actual harbor, then Keep or Cancel. Store one composition per light preset per profile using a camera pose, field of view and preset. Confirm replacement. Revisit the view locally with current world details. No camera permission, file upload or screenshot storage. A saved view can reveal a newly restored sign. It cannot grant funds or move the player.

**Engineering references.** [IndexedDB transactions](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction) underpin local commits. [Unity’s cost and reward model](https://docs.unity.com/en-us/economy/parameters) is a design reference only. No Unity service is required.

## 4. Cinematic storytelling and sound

Keep the story grounded in what players can see and do. In M1 use three original beats with no forced camera changes during driving.

| Trigger | Direction and sample copy | Skip, late or recovery behavior |
|---|---|---|
| Fresh trip | Up to 3 s looking from the dim shop toward the van. A handwritten label on the case reads “Island cinema · final reel”. | Movement yields control immediately. Skip does not start the timer. Continue bypasses the opening. |
| First route checkpoint | A radio voice says “The courtyard’s filling up.” Let ambient sound fall by 4 dB for the line. | If missed, continue. Suppress during a maneuver prompt, in the last 15 seconds or after delivery. |
| Accepted handoff | The attendant lifts the case. On time, “Just in time for the last show.” Late, “I’ll keep it dry for the next boat.” | Preserve the receipt before the results view reports a saved reward. Skip returns directly to results. |

Use an original or cleared recording where available. Otherwise provide captions and describe the voice as pending. Give every beat an ID, condition, priority, maximum duration, caption, sound key and consumed flag. Persist flags with the trip. Trip events outrank flavor dialogue. Stop stale audio on replay. Keep the camera under player control while moving.

**M2 recurring cast.** On the first visit, Lina is trying to get her print work seen. The attendant, Teo, can mention the return order after the player has inspected the poster. On the next completed favor, show a fresh program in the café window. After the marquee lights come back on, let the courier invite the two of them to the screening. Play a short optional exchange at the workshop with a skip and a captioned outcome. These scenes use saved facts. Store first meeting, completed favor, return delivered, invitation and seen scenes separately. If two changes qualify, prioritize a new milestone over a greeting. No absence penalty, relationship decay or hidden score. A player who skips every line still sees the outcome in the environment.

Caption important sounds such as “[Ferry horn]” and identify off-screen speakers. Offer captions before play, adjustable size and opaque backing. Use two lines at most per cue, split long text, aim for 15 characters per second and at least 1.5 s per short cue. Preserve caption visibility above touch controls. Pause audio and caption time together. Reduced motion uses a static opening. Never require hearing a cue to succeed.

**References.** [Game Accessibility Guidelines on subtitles](https://gameaccessibilityguidelines.com/provide-subtitles-for-all-important-speech/) and [W3C on captions](https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html) inform the accessibility choices.

## 5. Weather and environmental response

**M1.** Make time of day and surface wetness independent settings. Capture dry golden hour, wet golden hour and dusk at identical camera bookmarks and exposure settings for comparisons. Use a single world-space wetness mask across pavement seams. Mark roofs, awnings, drains, shallow depressions and the waterline in district data. Give sheltered surfaces a dry mask. Keep vehicle handling unchanged across presets so art tests are repeatable.

**M2.** Drive a seeded weather sequence from active world ticks. A repeatable test cycle lasts 300 s. Run clear for 60 s, build cloud over 30 s, shower for 60 s, clear the sky over 30 s, then dry for 120 s. Store the seed, cycle phase, surface wetness and puddle level. Freeze them during pause.

- Ramp rain intensity from 0 to 1 over the first 10 s of the shower and reverse over the last 10 s. At each step add intensity × elapsed seconds / 40 to exposed wetness while raining. Otherwise subtract elapsed seconds / 120. Clamp to 0–1. Scale by local exposure. Form puddles only in depressions above 0.65 wetness and drain them below 0.45. Preserve that hysteresis on restore.
- Lower roughness on wet pavement, retain fine normals and break reflections with drainage masks. Keep a readable silhouette for the van and lit brake lamps. Blend ambient sky and sun together. Fade rain audio indoors, shelter nonessential pedestrians and leave the attendant accessible. Never move a character across the road merely because rain starts.
- On lower tiers keep sky color, surface response, captions and audio. Reduce particles and replace expensive reflections with environment sampling. Reuse an existing reflection source. Avoid generating a new full scene for each puddle. Record timings at the same camera pose for dry and wet conditions.

**Reference.** [Three.js standard material](https://threejs.org/docs/pages/MeshStandardMaterial.html) documents roughness, normal and environment inputs. Timing and accumulation are proposed artistic controls.

## 6. Expansion beyond the last delivery

**M3 · A working shoreline.** Open a public promenade connecting the market, a swimming cove and the old boathouse. Build it as a walkable extension of the existing harbor. Let players see at least one reason to stop from the road. Unlock the shoreline for everyone in Explore. Keep it available offline once its pack is installed. Visiting the beach, taking the shuttle and accepting public jobs stay free.

| Place | Player choice | Rules and recovery |
|---|---|---|
| Market arcade | Enter a clothing shop, preview a jacket and save an outfit at the workshop wardrobe. A café table offers a short conversation about the current screening. | One free outfit, additional jackets 50 credits each. Cancel restores the original. Check sitting and carrying animations for clipping. Doors, signs and exit paths must work with a narrow camera. |
| Town shuttle | Ride free between the market, ferry office and cove in Explore without cargo or an active job. Preview the next stop before boarding. | Board only when stationary. Show the next departure and a request-stop action. Leave the van parked. Restore interrupted rides at the last served stop, with a walkable return path. |
| Beach and cove | Follow a sand path to a marked swim area. Enter on foot without cargo or a job, swim to two buoys and back, or return to shore at any time. | Blend wade to swim by depth. Use separate entry and exit thresholds. Keep the shore and exit ladder visible. Recover to the last dry anchor on request or invalid restore. No lost credits. |
| Wildlife lookout | Find nesting terns on the breakwater and take a postcard from shore. A flock lifts as the shuttle rounds the bend. | Use a few shared animation cycles. Reduce distant counts first. Record the discovery once. Do not require a spawn for any contract. |
| Old boathouse | Inspect a community job board, restore the property, store vehicles and run a delivery service. | The public board works before ownership. Visual changes, garage access and job receipts survive a new trip. Keep pedestrian access open during every stage. |

### Work after the story

1. **Recurring contracts.** Offer two untimed jobs on the public board after any reel handoff. Take chairs from the café to the cove kiosk for 80 credits or bring a projector from the ferry office to the workshop bench for 110. Show pickup, destination, amount and number of stops. Accept one job at a time, including the M2 return. Use an independent contract instance ID per acceptance. Save accepted, collected, delivered or cancelled states. Only a completed handoff pays. Cancel releases the cargo and slot without penalty. Replaying a receipt must never pay a later instance. The board remains usable after both jobs.
2. **Property and business.** Reopen the boathouse for 300 credits. This restores the shutters, opens two garage bays and adds a two-stop screening circuit paying 160 credits on final delivery. Collect both cases at the boathouse, leave the first at the café and deliver the second to the ferry office. Record the first stop so a reload resumes at the second. Income comes from completed work. No upkeep, passive offline income or forced purchase. Show total earned, completed circuits and the next available contract at the desk.
3. **Vehicle collection.** The original van always remains available. At the reopened garage, preview and acquire a compact cargo trike for 250 credits. Show a tighter turn and lower top speed in a short yard trial. Restore the parked vehicle on cancel. In Explore while empty, retrieve one owned vehicle at a time at a clear bay. If blocked, keep the current vehicle and explain why. Save paint per vehicle. Use the van for a fresh reel trip and the two-stop circuit. Require a clear, free swap before accepting van-only work.
4. **Personal goals.** Keep separate records for the delivery routes, the buoy swim and a cone course in the garage yard. Save best clean times by activity and vehicle where relevant. Offer practice with a reset and no fee. A complete swim and clean course each earn a wearable patch. Do not change movement speed or steering for experienced players. Restore records on replay.
5. **Neighborhood project.** After reopening, contribute 150 credits to repair the promenade lights and another 200 to reopen the outdoor screen. Preview costs and changes, using the same staged purchase rules as the marquee. Add working lamps and a public screening at dusk with Lina and Teo. Provide a rest point nearby for the next screening. Use an original short film or original still sequence with accessible captions. Keep existing jobs, records, recreation and free exploration after completion.

Expose an optional progress page in Pause organized around people, places, personal bests and work. Show the next concrete opportunity with its location and consequence. Allow dismissing suggestions. Keep essential routes, prompts and recovery independent of progression. Each upgrade needs a visible change in the street or a new action. Avoid tasks that exist only to fill a counter.

## 7. District growth, streaming and offline reliability

**M1.** Keep all core geometry, paths, collision and mission objects resident. Give assets stable IDs. Distinguish the bytes before first control from the complete offline pack. Include enough local geometry for both roads on first control. Optional detail may refine appearance while moving. Never rely on a remote fetch to make a bridge solid or the attendant usable.

**M3 trigger.** Measure startup, frame-time percentiles, resident texture estimates, geometry counts and load stalls on the weakest available target. If a larger district exceeds budget after instancing, texture reduction and LOD, compare the resident build with this streaming design.

1. For the initial 512 m square use a 4 × 4 grid of 128 m cells, indexed by floor of local position divided by 128, clamped at the outer boundary. Each manifest entry specifies bounds, content hash, compressed bytes, dependencies, shared resource IDs and proxy. Keep the low-detail skyline, all roads, collision, nav graphs and interactive anchors resident. Use cell ownership by object pivot with full bounds for culling.
2. Request current and adjacent cells first. At 70 km/h the van covers 128 m in about 6.6 s. Predict four seconds ahead and raise priority on the approach side. Keep the complete neighboring ring available for a sudden turn. Limit first trials to two concurrent detail fetches and budget 2 ms of main-thread integration per frame. Measure and log individual uploads that exceed the budget.
3. Track each cell as absent, queued, loading, ready, active, cooling or failed. Check request generation and hash before attaching results. Drop obsolete results. Retain the proxy on failure. Retry transient errors twice while online, then expose a manual retry. Never repeatedly fetch missing assets offline.
4. Cool cells outside the required set for 10 s before eviction. Pin mission objects, the occupied vehicle and current interaction. Save logical actor and cargo state independently of render objects. Remove references on eviction. Dispose geometry, textures and materials only when the last consumer releases them. Ensure stale loads cannot restore evicted cells.
5. Give each release a separate cache and verified required-file manifest. Estimate storage before downloading. Keep the old working pack during installation. A partial replacement cannot report ready. Wait for old clients to finish their trips and release the old worker before deleting its pack. Recheck required entries after restart. On quota failure offer removal of optional detail or a retry. Never clear saves as a cache cleanup strategy. Explain that browser storage itself can be evicted.

**References.** [Three.js disposal guide](https://threejs.org/manual/pages/how-to-dispose-of-objects.html), [MDN service worker lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers) and [browser storage limits](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).

Before enabling M3 content, verify the whole expansion pack locally. If unavailable, keep the base game playable. Preserve any active shoreline continuation in a separate protected record keyed by profile and contract ID. Offer a base-district spawn with expansion jobs and cargo suspended. Base saves cannot overwrite the protected record. Keep the job slot reserved until resumption or confirmed cancellation. When the pack returns, restore the job step and cargo against the latest profile ledger. Never pay it twice or charge again for owned content. Explicitly test pack loss during a two-stop delivery.

## 8. Optional two-player delivery

**Separate online proposal.** Evaluate whether two people enjoy sharing a route before investing in persistent online infrastructure. Prototype a private, invite-only trip. One player drives and the other navigates or carries the reel. Either can finish alone. Use a separate session ledger with no transferable local credits. Omit public matchmaking, voice, trading and accounts from the experiment.

- Keep solo saves and offline play independent. A server owns the shared clock, positions, seat assignments, cargo and receipt. Clients submit ordered input and interaction requests with a trip ID, sequence and command ID. The server validates current state, acknowledges each accepted command and returns the same result for a duplicate. Award only one shared receipt.
- Start with a 30 Hz server simulation and 15 Hz snapshots. Predict the local vehicle and reconcile from the last acknowledged input. Interpolate remote motion about 100 ms behind. Bound queues, coalesce replaceable motion updates and retain ordered interaction acknowledgements. Send a full snapshot on join or reconnection. Stop sending when disconnected.
- On disconnect brake the van, release the seat when stationary and leave cargo at the nearest reachable safe anchor if its carrier departed. Reserve the absent player's place for 30 s. Rejoining players receive current ownership. Do not rewind a completed trip. A local pause opens controls and brakes that player's vehicle while shared time continues. Explain this before joining.
- Test two simultaneous handoffs, both players requesting one seat, duplicate commands, 150 ms round-trip delay, a ten-second interruption and permanent departure. Require one owner, one receipt and a finishable trip for the remaining player. If the experiment fails, preserve the complete solo build.

**References.** [Colyseus state synchronization](https://docs.colyseus.io/state) illustrates server-owned state. [MDN WebSocket](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket) explains queue pressure. No networking dependency is selected for M1.

## Acceptance matrix

All cases below are unexecuted specification tests. Use deterministic fixtures for boundary cases and real gameplay for route and usability checks.

| ID | Exercise | Required result |
|---|---|---|
| A1 | Wait at launch, look around, start walking, pause for 30 s, resume and reload | No ticks before movement or during pause. Continue restores the saved deadline and tick. |
| A2 | Attempt exits with both sides blocked, then free one side. Interrupt entry before and after seat contact. | One active controller and one reel. Restore on the committed side of the transition. No clipping through a wall. |
| A3 | Walk ten strides on flat ground and a ramp, run, stop against a wall and turn | Measure planted foot drift from contact to release. Target ≤5 cm on level ground. No walking cycle while stopped or foot penetration lasting more than two frames. |
| A4 | Park across a lane for 15 s, approach the crossing with two vehicles and two walkers, then clear the road | No conflicting crossing grants or visible respawns. Queue advances within 5 s after a clear exit. Both routes remain finishable on foot. |
| A5 | Submit handoffs on separate fresh trips at ticks 7,199, 7,200 and 7,201 with deadline 7,200 | Respectively 125, 100 and 100 credits. Double input, Skip, Explore and reload never repay a trip. |
| A6 | Abort the receipt transaction, retry, then submit an older autosave | No partial persistent balance. Unsaved warning appears. One successful retry. The older revision cannot overwrite it. |
| A7 | Skip the opening, mute sound, turn on large captions and reduced motion, then arrive late | All essential cues remain visible and controls usable. The next-sailing handoff works. Replay clears stale speech. |
| A8 | Capture dry, wet and dusk views on both renderer paths where supported | Same geometry and routes. No indoor puddles, lost signs or unreadable brake lamps. Record actual performance separately from image targets. |
| A9 | Finish both routes, relaunch offline, interrupt an update, then retry with insufficient space | A verified prior release still works if present. No false Ready state or save deletion. Missing packs show recovery instructions. |
| A10 | Before movement ask what delaying costs. Show muted, HUD-free clips of both roads. | Record independent answers before teaching. Target four of five first-time players explaining the bonus and distinguishing the approaches by street cues. |
| A11 | On separate trips inspect the poster before delivery and after early and late deliveries. Save and reopen offline. On a separate first visit observe 90 s after handoff without hints. | Awaiting reel, Reel aboard and Booked for next sailing follow the receipt. No new charge or payout. Record Explore and Replay separately. Target at least three of five Explore players finding the poster unaided and explaining the change. |
| A12 | Finish Waterfront, Market, Mixed and Other on foot or by van. Backtrack after handoff. Restart a partial trip and restore a failed save. | Exactly two distinct stamps, four timed categories and one payment per completed trip. No route changes after handoff. No duplicate progress on recovery. |
| A13 | Perform the controlled stop, hairpin and curb tests below. | Identical input replays stay within tolerance across render rates. Flag accidental reversals, unrecoverable stalls and input-specific failures. |
| A14 | Park near the board. Move in and out of reach, switch input type, pause mid-transfer, save manually at a stable point and resume offline in Explore. | Only one eligible action fires. Saving cannot duplicate cargo or grant another ride. No stale prompt or accidental Replay. |
| B1 | Complete the M2 example, reload after purchase and repeat the same order ID. Then deliver and return twice more on separate trips. | After the retry expect 55 credits, stock 3, one finish and no second payout. Across three successive trips the quotes are 80, 60 and 40. |
| B2 | Pause and reload during rain, finish the scripted cycle and compare with uninterrupted playback | Same weather and actor destinations at equal active ticks. No wetness under cover. Dry exposed pavement at cycle end within rounding tolerance. |
| B3 | Accept, decline and ignore Lina’s request on different trips. Reload after acceptance. Deliver late and return on a later trip. | Only a fulfilled favor adds Lina’s name and recognition. All choices retain the return job. The only possible timing loss is the 25-credit bonus. |
| B4 | Complete three late trips and purchase marquee stages in order. Try stage two first, double tap a confirmation and cancel a preview. | 300 earned, 300 spent, frame and lights persist. No duplicate debit, debt or lost access. |
| B5 | Cancel then confirm rest in the café and parked van. Try during a job. Compose, replace and cancel postcards offline. | Only eligible rests advance world time. No skipped payment or changed trip time. Postcards survive reload without moving the player. |
| B6 | Migrate the original slot, create a second profile, replay and corrupt one test slot. | No shared credits, stamps or purchase history. The healthy profile and last valid data survive. |
| B7 | Skip the invitation, revisit the café, close the market mid-return and revisit a consumed encounter. | Saved facts remain visible. Drop box works after closing. No forced dialogue, repeated scene or lost access. |
| C1 | Repeat ten laps crossing cell corners, reverse at speed, simulate missing detail and return offline | No missing collision, duplicate actors or lost cargo. After warm-up, compare resource counts at the same pose after cooldown. Investigate growth above 5% or persistent upward drift. |
| C2 | Try the free shuttle and beach before ownership, restore mid-ride, recover from water, buy a jacket and complete a swim. | Valid exit and dry recovery. Outfit and record persist. No duplicate charge. |
| C3 | Load a post-handoff fixture with zero unspent credits. Finish two chair jobs and two projector jobs. Restore the boathouse, then complete a circuit. | 380 earned before purchase, 80 left after restoration, 240 after the circuit. Each acceptance has a distinct receipt. |
| C4 | Complete another chair job from the C3 balance. Acquire the trike, retrieve at a blocked bay, switch to the van and practice both vehicles. | 70 credits remain. No vehicle loss, duplicate spawn or cross-vehicle record. |
| C5 | Start with the boathouse open and 190 credits. Interrupt a circuit after the first stop, remove the expansion pack and save in the base district. Restore the pack, finish once, fund both neighborhood stages and revisit at dusk. | One circuit receipt brings the balance to 350, both purchases leave zero. Lights and screening visible, repeat work still available. |
| D1 | Run the two-player conflict and reconnect cases above | No duplicated reel, seat or payment. Solo mode still opens offline. |

### A13 · Vehicle handling comparison

On the same dry road with fixed seed and no passing traffic, start at 40 km/h at a marked line. Apply continuous normal brake until below 0.1 m/s and keep holding for one second. Measure distance from the line and confirm no automatic reverse. Take the Market hairpin from a fixed approach at 20 km/h. Count curb strikes and steering direction changes beyond the dead zone. For recovery, start with the front wheel against the same curb, reverse clear and rejoin the lane. Verify the separate forced recovery command at an overturned pose with cargo.

Run each exercise three times per input type. Capture input at the simulation tick, then replay each trace at 30 and 60 rendered fps on the same device and build. Target ≤0.10 m difference in stopping distance and the same gear, cargo and recovery outcome. Compare human steering corrections separately. An input device that repeatedly requires recovery calls for tuning even if deterministic replays agree.
