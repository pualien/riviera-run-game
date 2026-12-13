# Last Ferry · first-visit study

**No player sessions recorded.** The current muted clips use [M9](m9/README.md) pack `628c6902a622d735`. These materials support A10, the discovery portion of A11, and UX5–6. Scripted drives, clip captures and the separate prompted poster check do not count as player observations.

## Session setup

Use the [archived M9 preview](http://127.0.0.1:4179/) on desktop. For [M9 phone sessions](m9/README.md#physical-phones-and-offline-play), use the same production build at an HTTPS address accessible from the phone. Start with a fresh browser profile for each person. Keep normal camera and sound options available. Avoid test mode, stored progress and debug tools. Record the build from the first line containing `id` in the served `/pack.json`, browser, device, viewport and input. Record an anonymous session code only. Get permission before recording screen or sound.

Keep this page and the file identifying each route away from participants. Do not name the routes, demonstrate steering, describe the poster or explain the correct answer before the relevant check.

## First drive and discovery

1. Show the start screen. Ask “If you take longer getting there, what changes?” Write down the answer before discussing the controls or the trip. Count a correct answer when the person understands that 100 credits are guaranteed and only the extra 25 are at stake.
2. Say “Take the reel to the ferry. Please play as you normally would.” Observe the first attempt. Record whether guidance was used, any wrong turn, where the participant stopped or sought help and whether traffic hid a sign. Count arrivals without help separately. Do not silently exclude cancellations.
3. At delivery, stop giving instructions. Note the choice. Record Replay separately. If they choose Explore, start a 90-second stopwatch after the choice. Observe where they go first and what they inspect. Avoid naming any destination or asking them to look around.
4. After the observation, ask “What changed because of your delivery? How could you tell?” Count an unaided discovery only when the person found the board and explained the correct outcome. A later prompted inspection never changes this score.
5. Ask “Where did you hesitate, if anywhere?” Mark any facilitator intervention. If any hint exposed the board, exclude this session from the discovery denominator, record why, and use a new first-time participant.

## Street recognition

Show the muted, HUD-free clips on their own, without the file that identifies the roads. Alternate order between participants. To avoid priming wayfinding, use fresh participants for this step or run it after the first visit and record prior exposure.

- [View 1](../output/playwright/study/view-1.mp4)
- [View 2](../output/playwright/study/view-2.mp4)

Ask “What kind of place does each road pass through? What details told you?” Record independent answers before teaching names. Count success when the person distinguishes the market climb and waterfront using street cues. Keep a response based solely on a sign separate from a response based on the streets themselves.

## Record sheet

| Field | Observation |
|---|---|
| Session code, build, browser, device, viewport, input | |
| Exact answer on delaying and correct or incorrect | |
| First route, elapsed time, missed turn, occlusion, assistance | |
| First-attempt unaided arrival | |
| Choice and first destination | |
| Board found without prompting within 90 seconds and time found | |
| Explanation, actual outcome and whether they match | |
| Clip order, exposure, each answer and street cues | |
| Hesitation, interventions, any exclusion and reason | |

Use the first five valid observations for each target. Aim for at least four correct bonus explanations, four unaided arrivals and four road distinctions. The discovery target is at least three correct unaided explanations among five first-time Explore choices. Report the total Replay count and all exclusions alongside the result. A quiet Explore session with no discovery stays in the denominator.

## Regenerating the clips

Run `node tests/road-clips.mjs` with the production preview running, Chrome and ffmpeg available. Both recordings use the actual 3D district and the same deterministic keyboard pilot. The only scene fixture starts the player in the parked van. The clips show eight seconds each at 1280 × 720, with a frame every three simulation ticks. The [capture log](../output/playwright/study/evidence.json) identifies the routes, ticks and release. These are rendered gameplay captures. Their playback rate does not measure real-time performance.
