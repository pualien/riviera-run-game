# From concept to the playable harbor

Build `0ad2c12d420893b8` · Chrome 158.0.8127.108 · 1366 × 768 · WebGL 2 · seed 5476. [Concept prompts](README.md) and generated references are non-shipping art targets. The other images below are captures of the live game with the HUD hidden. The [opening screen](../evidence/launch.jpg) and [driving clip](../evidence/fork.mp4) retain the interface.

| Camera | Concept reference | First browser pass | Revised browser view | Reduced graphics |
|---|---|---|---|---|
| A · Fork | [A](concept-A.png) | [before](../evidence/before-A.jpg) | [dry](../evidence/A.jpg) | [dry](../evidence/low/A.jpg) |
| B · Workshop | [B](concept-B.png) | [before](../evidence/before-B.jpg) | [interior](../evidence/B.jpg) | [interior](../evidence/low/B.jpg) |
| C · Same fork | [C](concept-C.png) | [before](../evidence/before-C.jpg) | [wet](../evidence/C.jpg) | [wet](../evidence/low/C.jpg) |

## A · What made the first drive hard to read

1. A pale polygon covered much of the sea and rooftops hid the orange landmark. Correcting water depth, moving the offshore land and opening the far frontage gave the turn a visible destination. A second vessel sits across the basin. The land-side attendant is past the junction.
2. The bumper almost touched the ground and the rear tires disappeared. More clearance, adjusted mud flaps and a closer chase view reveal the wheels. The van still lacks fine glass, trim and suspension detail seen at photographic scale.
3. The light was even across the road and the building fronts looked uniform. Longer shadows, contact shading, stronger variation in plaster tones, lamps and awnings add separation. The repeated windows and sharp masonry edges remain the most obvious differences along the first 200 m.

## B · What changed inside

1. The first bench held blank disks and flat boxes. Added reel rims, spindles, projector controls, tins, drawers and tool silhouettes under the task light. Further work needs varied hand tools and worn worktop edges.
2. The courier blended into the rear of the van. Offsetting the camera leaves a walking path visible. The same change helps at the [attendant](../evidence/office.jpg). Hands, fabric folds and hair still read as simplified geometry.
3. The bright doorway and empty interior had little depth. A darker shutter reveal, local light, contact shadows and the visible harbor beyond the van bring out the threshold. Indirect lighting remains an approximation.

A later offline walk back to the workshop showed that the open shutter hid much of the physical log, even though its reading panel worked. The frame now sits above head height on the visible face of the shutter. Compare the [fresh workshop](../evidence/B.jpg) and [return with two stamps](../evidence/workshop-wall.png).

## C · What made the road look wet

1. The first preset mostly changed asphalt color. A world-space mask now separates matte patches and reflective areas while keeping aggregate visible. Local depressions are approximated by the mask.
2. Lamp and façade reflections were missing. The higher tier now traces screen-space depth using the scene color buffer. Paint and brake lights stay readable. Reflections outside the frame cannot be reconstructed.
3. The initial specular strip overwhelmed the far road. Reducing the highlight and excluding sheltered zones improved the turn. Compare the [shop after rain](../evidence/wet-shop.jpg) and [dusk](../evidence/dusk.jpg) with the [reduced shop](../evidence/low/wet-shop.jpg) and [reduced dusk](../evidence/low/dusk.jpg). The lower tier omits screen-space reflections.

## Motion and cost

[Six sampled frames](../evidence/sequence.jpg) from the 10-second drive show the traffic van ahead, the advance arrows and the actual turn to the right. The sign pole and arrow persist. The exposure stays stable through the shadow line. No large texture slide, camera cut or sudden replacement of the building fronts was apparent in these samples. Thin rails, cables and the raised lettering alias at distance. A 10 fps recording cannot rule out individual frame defects. The [market climb](../evidence/market.jpg), [outer quay](../evidence/sea.jpg) and [poster](../evidence/board.jpg) show the remaining differences in density outside the first street.

[Standard samples](../evidence/sample.json) report 348 draw calls and 555,462 submitted triangles at both fork poses, including shadows and the finishing pass. The workshop uses 405 calls and 531,864 triangles. [Low samples](../evidence/low/sample.json) remove one fullscreen draw, two triangles and the large shadow target. Average display intervals at dry and wet were 16.67 ms each on the higher tier and 16.66 ms each on the lower tier over 16 intervals per pose. These short display-paced measurements cannot resolve GPU cost differences. See the [longer driving samples](../progress.md).

Recreate the comparison using `node tests/capture.mjs output/playwright/review` and `node tests/capture.mjs output/playwright/review-low --low` against the production preview. The fixed clock, projection, brake state and fork pose stay identical for A and C.
