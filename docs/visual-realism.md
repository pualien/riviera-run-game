# Imperia visual development

## Calata Cuneo

The first pass covers the 308 m waterfront apron. Check the Lampo against the arcades in daylight, then turn on showers and dusk and walk up to the trattoria. Look for tire contact, reflections across the shoulders of the car, changes in shutter positions, and separate displays behind neighboring arches. The scene uses existing local scans and procedural geometry. The façades and shop interiors are interpretations of Imperia.

The Ultra street lighting bake now affects the quay apron and instanced masonry. The water reads the sky's cloud and night values. The rest of the city shares the new coupé skin, tree shapes, atmospheric falloff and vehicle finishes. The café conversation poses respect reduced motion.

## Architecture milestone

Five adjoining façades span about 44 m between the bakery and the eastern end of the ochre house. The recessed windows, stepped cornices, balcony rails, service cables, laundry and sloping blinds draw on the Papalini and Frisina photos listed in [the project credits](../public/imperia-credits.txt). The interiors are original interpretations. The bakery and trattoria occupy six glazed bays across 23 m. They are visible through glass and do not support entry. Both rooms use batched geometry and simulated pendant lighting. Other shopfronts retain the virtual rooms.

The matched Ultra quay view on an Apple M1 Pro went from 368 to 378 draw calls and 1,854,401 to 1,901,471 triangles, with 188 textures in both runs. Median warm render/readback time was 14.8 ms before and 13.8 ms after. This short stationary sample cannot establish a speedup.

Run `node tests/arcade.mjs` against the preview below for close views, a walk past both businesses, the upper façades and the boat approach. Captures go to `output/playwright/arcade`.

## Remaining production work

| Area | Next visible result | Check |
| --- | --- | --- |
| Vehicles | Build a high-detail original Lampo mesh with a continuous curved body, modeled cabin, working mirrors, wipers, layered lenses and moving suspension. Preserve the existing controls and damage states. | Compare parked, turning, braking and garage views. Check wet glass and panel highlights. |
| People and street life | Introduce varied heads, hair, cloth and body proportions, captured gait and conversation clips, hand contact with props, and waterfront work routines. | Inspect foot placement and seated poses at café distance, and crowd repetition over a full delivery. |
| Materials | Extend measured surface scale, local repairs, displacement, drainage and moisture masks to city streets, walls and sandy shores. | Compare dry, raining and drying views with the same sun angle. |
| Plants | Add distinct olive, palm, maritime pine, bougainvillea and grass assets with wind and distance variants. | Check leaf edge stability, silhouettes, shade and transitions in motion. |
| Light and camera | Compare a richer indirect lighting bake, cascaded shadows, local reflection probes, volumetric clouds and temporal antialiasing. Tune exposure and grading at dawn, noon, golden hour and night. | Drive from sunlight through an alley, watch for ghosting, and keep reduced motion available. |
| Sea | Couple wind-driven surface motion with hull response, spray and shore-specific breaking waves. | Compare sheltered berths with offshore water and check transitions at the beach. |
| Streaming and rollout | Budget texture memory, compressed assets and levels of detail before extending authored blocks across Imperia. | Replay the same drive on desktop and a physical phone, recording frame intervals, uploads, loading and memory after returning to the start. |

## Repeating the checks

Run `npm test` and `npm run build`, then serve with `npm run preview`. With the preview on port 4173 run `node tests/ultra.mjs`, `node tests/coastal.mjs` and `node tests/realism.mjs` separately. Set BASE_URL for a different port. Save the original images outside each suite's output directory before comparing revisions. The Ultra check measures 30 warm render/readback samples at a stationary camera. It does not measure continuous driving frame rate.
