# Last Ferry — what makes a detour worthwhile?

## Across the bay

I sampled frames from six prominent English-language reviews. For [IGN](https://www.youtube.com/watch?v=agBEh5aZ_Go&t=771s) and [Skill Up](https://www.youtube.com/watch?v=8I5U89Qalno&t=1264s) I checked selected caption passages. For the other four I retrieved the English soundtracks, transcribed them locally with Whisper and examined relevant passages. The first low-bandwidth audio selection included dubbed tracks, so I excluded those transcripts. Timestamps below are approximate. These are selected reviews and excerpts, with no claim of an exhaustive ranking or uninterrupted viewing.

| Review | What mattered for Last Ferry | What changed |
|---|---|---|
| [GameSpot at 6:08](https://www.youtube.com/watch?v=rAhUXOYNuH4&t=368s) and [19:46](https://www.youtube.com/watch?v=rAhUXOYNuH4&t=1186s) | Public transport becomes useful when players can anticipate arrivals. The reviewer also values organized map information. | Both districts show the road layout. The harbor map lists the next shuttle and launch times using the same clock as the vehicles. City waypoints and work now have a road trace. |
| [gameranx at 19:16](https://www.youtube.com/watch?v=vVVIWEGciKk&t=1156s) and [21:58](https://www.youtube.com/watch?v=vVVIWEGciKk&t=1318s) | A conversation can make an unplanned stop worthwhile. Music gives a drive its own appeal. | Three existing bystanders now send letters. Quay FM and Alba Nights play original synthesized loops in vehicles and aboard transit. The two short arrangements are a starting point for a larger playlist. |
| [Jeremy Jahns at 2:18](https://www.youtube.com/watch?v=2Vr_gangCYY&t=138s) and [18:45](https://www.youtube.com/watch?v=2Vr_gangCYY&t=1125s) | Independent residents make a city feel alive. Required time together can feel like a chore. | Each recipient keeps walking a normal circuit. Deliver whenever convenient. There is no countdown, relationship decay or cost for ignoring the letters. The inactive district still pauses. |
| [TmarTn2 at 9:40](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=580s) and [23:20](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=1400s) | The reviewer enjoys incidental exploration but finds few goals after the main story. | Four permanent challenges pair activities in different districts. Existing progress counts, the steps work in either order and each reward pays once. |

The maps follow centerlines and use short straight connections to endpoints. They do not model traffic, temporary blockages or sidewalk access. The harbor route is a suggestion. Choosing the other road recalculates the path. Review media stays outside the game.

## Porto Alba · Bar Sole

| Evidence | Gap in Last Ferry | Change |
|---|---|---|
| IGN at 12:51 discusses more empathetic interactions with locals. | All repeat conversations gave the same greeting. | Bruna remembers which dish you delivered. The café also displays the special under its awning. |
| Skill Up at 21:04–21:32 discusses limited choice during story missions. | The lunch run always had two fixed stops. | Collect lemons at the ferry for 20 extra credits or head straight to the café. Change your mind after loading without losing base pay. |
| [Skill Up at 22:48](https://www.youtube.com/watch?v=8I5U89Qalno&t=1368s) raises the lack of persistent purchases. | City spending centered on vehicles. | Fund a takeaway counter once. The bags stay on the shelf and the player can refill a packed lunch for free. |

The detour, menu, prices and rewards are original design choices. To try them, choose **Explore Porto Alba → Map & jobs → Dispatch → Lunch order**. Interact at each stop on foot. Open Bar Sole again after delivery to see the special and buy the upgrade.

## Earlier harbor research

For the [Multiplayer.it review](https://www.youtube.com/watch?v=-Cg-xs7G7XY), see the [design and realism tracker](docs/design-realism.md). It compares the review with M3 and the newer harbor work. The original TmarTn2 notes follow.

This record connects [TmarTn2’s review](https://www.youtube.com/watch?v=VUAu5YwBkXM) to the expanded design. The review was examined through the full auto-generated English transcript and selected footage. The reviewer’s impressions inspired the decisions below. The mechanics and thresholds are original proposals for Last Ferry.

Use [GAME-SYSTEMS.md](GAME-SYSTEMS.md) for the rules and [PLAYER-UX.md](PLAYER-UX.md) for controls. The [kickoff prompt](START-DEVELOPMENT.md) includes the first playable portion of the expansion. All test IDs refer to the [acceptance matrix](GAME-SYSTEMS.md#acceptance-matrix). None are gameplay results.

## Decisions from the review

| Video chapter | Design decision | Where to test |
|---|---|---|
| [3:58 · Supporting cast](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=238s) and [17:29 · Character criticism](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=1049s) | Meet Lina and Teo during ordinary work, then see them again at the screening. Give the player time to know them before the invitation. | M2 · B3, B7 |
| [5:05 · District character](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=305s) | Make the roads recognizable without navigation overlays. Reuse the workshop as a place to return to. Open usable interiors and connect the beach by shuttle. | M1 · A10, M3 · C2 |
| [8:10 · Different approaches](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=490s) | Let the player walk, mix routes or arrive late. Carrying the vendor’s card changes the poster without affecting basic pay or access to the return job. | M1 · A5, A12, M2 · B3 |
| [9:46 · Discoveries](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=586s) and [11:55 · Lives beyond the player](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=715s) | A physical poster changes after handoff. Later, the printer recognizes the courier, and a café, dock viewpoint and off-duty interactions invite another visit. | M1 · A11, M2 · B5, B7 |
| [12:15 · Progression](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=735s) | Show both route stamps across trips. Make spending visible through a repaired marquee, outfits and a second vehicle. | M1 · A12, M2 · B4, M3 · C2, C4 |
| [14:59 · Learning vehicle weight](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=899s) and [19:01 · Frame rate](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=1141s) | Compare braking, steering and recovery on touch and keyboard at two rendering rates. Separate input usability from simulation consistency. | M1 · A13 |
| [16:17 · Polish](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=977s) | Save manually, recover from interrupted writes and keep local profiles separate. | M1 · A6, A9, A14, M2 · B6 |
| [18:28 · Pacing](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=1108s) and [21:49 · Passing time](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=1309s) | Allow skipping story beats. Offer free rest while off duty without forcing a trip back home. | M1 · A7, M2 · B5 |
| [19:48 · Unclear consequences](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=1188s) and [21:00 · Unfair decay](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=1260s) | Before movement explain the bonus. Never charge for time away or treat an ignored favor as a failed relationship. | M1 · A10, M2 · B3 |
| [23:24 · Goals after completion](https://www.youtube.com/watch?v=VUAu5YwBkXM&t=1404s) | Give the public board repeatable work before property ownership. Give the player a visible local project, then keep the harbor playable after its opening night. | M3 · C3–C5 |

## First playtest

Use a fresh profile. Do not mention the poster or show its location. After the handoff let the player choose freely between Explore and Replay. Observe the first 90 seconds of Explore. Record where they go first, what they inspect and their own explanation of what the delivery changed. Record a deliberate Replay separately from an Explore session where the player cannot find an activity.

Conduct the poster state checks with a different tester or after the unprompted observation. If players miss the board, first check whether the parked van, crew, camera or touch controls hid it. Adjust the placement or character movement and repeat with fresh players before adding guidance.
