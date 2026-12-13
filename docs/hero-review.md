# Courier and van review

The courier uses a single skinned body, a blended shoulder seam, layered hair and weighted work clothes. The crew cap follows the head bone. The van has a pressed roof, layered lamps, seals and hinge blocks. Each van has a generated rear registration. A grayscale map controls paint roughness and subtle surface relief, and the rear lamp lens modulates brake emission.

| Asset | File bytes | Source triangles |
|---|---:|---:|
| van.glb | 930,080 | 29,560 |
| courier.glb | 1,096,916 | 20,286 |
| enamel.png | 433,679 | |
| canvas.png | 207,537 | |
| rough.png | 85,167 | |

These are source counts. The renderer clones three wheel assemblies and adds a registration quad. The crew cap adds a draw for each visible crew member. The three 512² maps together use approximately 4 MiB at RGBA8 with mipmaps. Dynamic plate and lamp textures are additional.

## Verification

Development preview checks on desktop Chromium covered the chase camera, courier at the studio doorway, handoff point and outdoor board. The review exposed overbright threads wrapping the crew jacket's normalized color channel and the moving shoulder lifting out of the jacket. After clamping the reflective dye and blending the sleeve cap into the spine, the same views showed continuous reflective bands and a smoother shoulder outline. Close-up faces and hair remain visibly stylized.

The type check and three model tests passed. A temporary copy of `scripts/measure-gait.mjs` redirected its outputs outside the repository to keep project evidence separate. Apple M1 Pro Chrome with ANGLE Metal measured 20 foot contacts per condition.

| Condition | Max drift | Max sole penetration |
|---|---:|---:|
| Walk at 1.6 m/s on level ground | 0.19 mm | <0.01 mm |
| Walk at 1.6 m/s on 9.5% grade | 0.19 mm | 0.44 mm |
| Run at 4.5 m/s on level ground | 7.48 mm | <0.01 mm |

The animation phase stopped at rest in all three trials. The Rapier wall test reported zero blocked speed and the actor moved away after turning. These checks cover model behavior and static desktop framing. They do not measure sustained scene performance or mobile hardware.
