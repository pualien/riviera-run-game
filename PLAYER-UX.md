# Last Ferry — desktop and mobile player experience

Companion to [START-DEVELOPMENT.md](START-DEVELOPMENT.md) and [GAME-SYSTEMS.md](GAME-SYSTEMS.md). The systems guide defines state, timing and rewards. Apply the following interaction rules to desktop and touch in M1, then add the later sections at their stated milestones. Layout measurements use CSS pixels. Tune them against real gameplay and record changes.

## What the player sees

| State | Visible information and action | Transition |
|---|---|---|
| Launch | Show the workshop as soon as it renders. While loading, show the current task and real progress if known. Show Retry on failure. | Offer Start delivery or Continue when control is ready. Show Settings and sound. Avoid an install prompt here. |
| First steps | Before movement, show “Take the reel to the ferry”, “100 credits on delivery · +25 before departure” and a movement cue. Frame the van through the door. | Dismiss the cue after use. Start the bonus clock on the first intentional movement or eligible gameplay interaction. Looking around, opening Help and tapping Start are free. |
| At the van | Show Enter van only within reach. Use the current input glyph. | One press transfers any carried cargo at seat contact. Suppress further interaction until release. Blend the camera and swap controls together. |
| Driving | Show speed, gear, destination, time to departure and pause. At the fork keep the road, directional signs and brake lights unobscured. | Show Park to exit if moving slowly. Below 0.1 m/s show Exit van. If blocked tell the player to move to open ground. |
| On foot at ramp | Show Hand over reel in range. The courier automatically carries the reel on exit. Keep the land-side attendant accessible after departure. | Confirm delivery visually and with optional sound. Grant the reward once. |
| Late arrival | Replace countdown with “Next sailing available · 100 credits on delivery”. Keep the destination visible. | Accept delivery without the time bonus. No forced restart. |
| Complete | Show trip time, route, base credits, bonus and new balance. Distinguish pending credit from a saved balance. Show the route record and offer Explore and Replay with equal prominence. | Explore keeps the player at the pier. Replay starts a fresh trip with the profile intact. Require a fresh press for either choice. |
| Explore | Remove the completed objective, timer and route arrows. Keep driving controls available and show “Replay from Pause” once. | Allow uninterrupted free movement. Inspect the pier board on foot. Show a new objective only on accepting work. Replay stays available in Pause. |
| Interrupted | Pause immediately on lost visibility or window focus. Release controls and stop the timer. | Return to a paused view. Require explicit Resume. Never interpret the resume gesture as throttle or interaction. |

## Common HUD and navigation

- Give the two approaches distinct silhouettes. Use awnings and handcarts on Market, open water and coils of rope on Waterfront. Mount named directional signs before the fork. At 50 km/h, aim for a clear view from at least 55 m, about four seconds before turning. Check the reverse approach, a tall vehicle ahead and the final pedestrian path from parking to the attendant.
- Anchor the objective and a small ferry symbol at upper left. Put the countdown beside pause at upper right. Use a single line for the current action above the bottom controls. Keep the middle 50% of the screen width across the horizon free of overlays during normal driving.
- Use an original harbor-sign motif with warm white type on dark marine-blue backing and amber for actions. Provide a shape and a label for every color cue. Start at 16 px for instructions and 24 px tabular digits for speed. Test text against bright sea and dark interiors. Target contrast of 4.5:1 for normal text and 3:1 for controls.
- Start with street signs. Enable optional guidance through Help or the pause menu. When enabled show the next turn, road distance and destination symbol. Recalculate from the current road after a missed turn without forcing a U-turn when another route remains viable. No full map is required for this district.
- Keep urgent messages visible until resolved. Queue lower-priority feedback so save status never covers a turn or interaction. Pair the horn with a visible departure cue. Allow reduced motion, larger text, camera sensitivity, inverted vertical look, mute and independent effects volume. Persist settings locally.

## Context actions and discovery

Use **E** or the labeled touch action. On foot prioritize an eligible handoff, then the active job's next action, then a targeted board, person or door. Resolve ties by view direction and distance. Keep each target reachable by changing aim or stepping closer. In the van only offer vehicle actions. Suppress stale prompts during camera transitions and consume the triggering input until released. Closing a panel must never confirm another action.

Show **Read poster** within 1.5 m of the land-side board with a clear view. Retain the target until 1.75 m to prevent flicker, but outside reach display “Step closer” and reject activation. Place the board where it can be approached without entering the handoff zone. Let the physical poster attract attention without a map pin, objective or forced camera turn. Inspection opens legible text with a visible Close button and Escape support. Show “Awaiting reel” before handoff. Afterward use the current trip's receipt to display “Reel aboard” or “Booked for next sailing”. Reopening or reloading never pays again.

Show two named stamps on the result screen and in Pause. A completed Waterfront or Market run earns its own stamp, on time or late. Show “Try a single route for a stamp” after Mixed or Other. Keep their times and full eligible rewards. Stamps persist across replays. Use a check and a text label so the record also works without color. Keep the stamps off the driving HUD.

## Desktop

Use the full viewport with 24 px margins, reducing to 12 px on small windows. Put speed and gear at lower right and action prompts at bottom center. Keep help collapsible. Avoid requiring fullscreen or pointer lock.

| Intent | Keyboard or mouse |
|---|---|
| Walk or run | WASD or arrows relative to camera, Shift to run |
| Drive | W or Up accelerates, A/D or Left/Right steer, S or Down brakes |
| Reverse | Stop, release brake, then press brake again to reverse. Show R gear. Forward brakes while reversing, then requires a fresh press to drive forward. |
| Firm brake | Space, never selects reverse |
| Look | Drag on the scene. Provide J/L to orbit and C to recenter without a mouse. Ease back behind the moving van after a short idle period. |
| Interact | E for the displayed action, including enter, exit, handoff and inspect. |
| Help or pause | H toggles route guidance, Escape pauses or backs out one menu level. |
| Recover | Hold R for one second with visible progress. Release to cancel. Preserve reel and timer. |

Ignore key repeat for single actions. Prevent default browser behavior only for game inputs while gameplay has focus. In menus, provide visible focus, Tab and Shift+Tab navigation, Enter or Space activation and Escape to go back. Restore focus to the invoking control. Never move the van while typing or navigating menus.

## Touch and hybrid devices

- Respect safe-area insets plus 12 px padding. Use at least 48 × 48 px hit areas with 8 px separation. Allow left-handed mirroring of action groups. Keep text readable and icons upright when mirrored.
- Landscape uses a 112–144 px movement pad at bottom left and two separate pedal buttons at bottom right. Put speed and gear just above the pedals. Place the context button above the action group only when eligible. Keep recovery in Pause to avoid accidental resets.
- Portrait uses a two-row header when necessary. Reserve the bottom quarter for thumbs. Put speed in the gap between the groups when it fits, otherwise above the pedals. Move the camera framing upward enough to see the van and near road. Never require device rotation.
- On foot use the pad for camera-relative motion, with the outer ring for running. In the van use horizontal displacement for steering. Start with a 10% dead zone and progressive steering. Center on release. Pedals follow the same stop-and-press-again reverse rule as desktop. Braking wins if both are pressed.
- Drag on unoccupied scene space to look. Provide a recenter button. Assign each pointer to its original control until release or cancellation. A finger sliding from brake to throttle must never accelerate. Support steering, throttle and camera simultaneously. Clear input on pointer cancellation, lost capture, orientation change or pause. Pause for a resize that invalidates a held control.
- On a touchscreen laptop, allow keyboard input at any time. Update hint glyphs after purposeful input. Ignore incidental mouse movement and synthetic clicks following touch. Never hide a touch control under an active finger.

## Pause, saves and offline play

Pause offers Resume, Save now, Controls, Settings, Recover vehicle, Restart trip and Offline play. Replace Restart trip with Replay in Explore. Confirm any loss of active work. Keep controls reachable in a scrollable panel when space is tight. Preserve the previous focus on closing a submenu.

Save now and autosave share a single local slot in M1. Disable manual saving during transitions and explain why. Show “Saving…” until the write succeeds. On failure keep the last valid save, show “Progress unsaved” and offer Retry. With a pending reward explain why new jobs, saves, purchases and profile changes are unavailable. Allow exploration or a confirmed return to the last saved state. Label Continue with the latest stable save's location and task or Explore state. If restoration fails, explain the issue and offer a fresh trip without silently deleting the original.

Offline play shows remaining download size when known, progress, retry and a verified Ready offline state. Offer installation only where supported, with platform-specific help available on demand. Declining installation must not interrupt play. If the pack is incomplete offline, identify the missing download and offer retry when connected.

## M2 · Optional stops and lasting changes

Open nearby activities with E or the context button. Support Tab, Enter, Escape and labeled touch buttons. Keep the default focus on a safe action. Never penalize declining or taking time away.

| Moment | Choice and feedback |
|---|---|
| At Lina’s stall on foot before handoff | Offer “Carry Lina’s program card?” Show “Clock keeps running · same pay” beside the visible timer. Accept attaches the card to the reel. Decline ends the offer for this trip. Walking away dismisses it without deciding. Delivering it credits Lina by name on the poster. |
| Inspecting the board in Explore | Keep the poster readable. Present a separate optional return crate order with destination, quoted credits and Accept or Leave. After acceptance show the locked amount and next action. Confirm before discarding the job. |
| Workshop | Preview the van finish for 150 credits or the next marquee stage for 100 then 200 credits. Show current and remaining balance, the visible change, Confirm and Cancel. Mark owned items. Explain any shortfall. |
| Free time | With no cargo, pending save or active job in Explore, offer free Rest at the café or in the parked van. In the van, leave the regular exit action intact and add Rest to Pause. Preview the next light preset before confirmation. The completed trip time stays fixed. |
| Pier viewpoint | Frame a free postcard by dragging or using the arrow keys. Leave the subject clear of buttons. **Keep** stores the pose and light preset locally. **Cancel** preserves the previous postcard. Confirm before replacing the one postcard for a preset. Explain that nothing uploads. |
| Title screen | Select profile shows each local profile’s name and last stable task. Confirm which one Continue will load. Keep credits, records and discoveries separate. |

## M3 and optional co-op · Access and recovery

- **M3 · Places and transit.** Use the café’s entrance and exit cues for the clothing shop and garage. Show the outfit, price and current balance before selection. Label the free shuttle's destination, boarding action and Request stop. Explain job restrictions before boarding or entering the water. Use the walking controls for swimming. Mark the exit ladder and offer Return to shore from Pause.
- **M3 · Progress.** Add Pause → Progress with People, Places, Personal bests and Work. Show the next opportunity and allow dismissal. Let players inspect the free job board before ownership. Preview boathouse, garage, vehicle and neighborhood changes before spending. Explain the van requirement before accepting a circuit and offer a free swap. Show the active stop, payout and Cancel job with confirmation. Keep incomplete packs visible in Offline play. For a suspended contract offer Resume after restoring the pack or Cancel with a warning. Keep cosmetic loading behind district proxies with nonblocking retry.
- **Optional co-op.** Explain before joining that shared time continues in menus. Show current seat, reel holder and connection state. Keep Solo available offline.

## Acceptance checks

1. Capture the start, fork, handoff and pause views at 1366 × 768 and 1920 × 1080 desktop, 844 × 390 and 667 × 375 landscape, 390 × 844 and 360 × 800 portrait, and 768 × 1024 tablet. Check clipping, contrast, safe areas and occlusion at enlarged text size.
2. Complete one delivery with keyboard alone and another with touch alone. Take opposite routes. Verify simultaneous steering and braking, stop-to-reverse, looking while driving, missed turns, blocked exit and walking the final stretch.
3. Rotate during acceleration, switch tabs with a key held, cancel a pointer and return from background. Verify no stuck movement, time loss or accidental interaction.
4. Reload mid-trip, complete delivery, reload again and verify one reward. Test offline relaunch in a browser and installed mode where available. Record device, browser, viewport, input method and pass, fail or untested for each result.
5. Test on real iOS Safari and Android Chrome when available. Record emulation separately. Ask first-time testers where they hesitated and whether they could find the quay without guidance. Keep observations separate from automated results.
6. Before movement ask what a delay costs. Separately test whether players can distinguish both roads in muted HUD-free clips. Record their cues. After delivery observe the first 90 seconds without prompting. Separate choosing Replay from choosing Explore and finding no activity. Record who finds the board unaided and can explain what changed.
7. Test both outcomes on the poster, all four route classifications, the van parked by the board and Save now followed by offline Continue. Verify no duplicate reward or held-input activation.

For M2 repeat on separate profiles, accept and decline Lina’s favor, cancel a postcard replacement and rest without triggering an exit. Verify saved progress stays with the correct profile. In M3 test boarding, disembarking, entering and leaving the cove and choosing a contract with both keyboard and touch.


## M4–M8 · Porto Alba

The city is available from the title, Pause and the ferry poster in Explore. Switching districts suspends the local clock and preserves the player, jobs, vehicle positions and damage. Both areas use the same local wallet. The gold marker points to the pinned destination or current assignment. Use M or the map button for dispatch, waypoints, towing, the city record and travel back to the harbor. Stop before stepping out. Visit shops on foot. See the [city guide](docs/m8/README.md).
