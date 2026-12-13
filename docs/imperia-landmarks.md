# Imperia landmark survey

Use **Map → Travel here** for the views below. The car stays on a nearby road at the 15 walking viewpoints. **Route here** still follows the road graph.

| Area | Places to inspect |
|---|---|
| Oneglia | Start in Piazza San Giovanni facing the [basilica](https://www.comune.imperia.it/index.php/it/vivere/763031). Follow the paving south along Via San Giovanni to the opening in Calata Cuneo. Travel to Piazza Dante for the arcades. |
| Porto Maurizio | See the balcony and lettering at Teatro Cavour, then approach San Maurizio from Piazza Duomo. Search Borgo Parasio, Via Parasio, the [Logge di Santa Chiara](https://www.comune.imperia.it/index.php/it/vivere/763029) and the [Oratorio di San Pietro](https://comune.imperia.it/it/vivere/763032). The covered route follows Via del Monastero. |
| Villas and waterfront | Visit Villa Grock for the lookout and garden pavilion, MACI for Villa Faravelli and Via Garessio for the olive museum. The [Passeggiata degli Innamorati](https://www.comune.imperia.it/it/vivere/761553) follows Via Domenico Moriani. Search Spianata Borgo Peri for palms and Porto Turistico for the berths. |

These are exterior interpretations of mapped footprints and paths. Heights, decorative details, planting and paving are estimates. The garden bridge, steps and street furniture are visual details with simplified collision. The terrain is levelled locally under the gallery. The camera widens at some entrances until you move or look around. The city still uses procedural buildings between landmarks.

Run `node tests/landmarks.mjs` with the production preview on port 4173 to capture the arrival views. The original survey below describes the source coverage before the new models were added.

## What the camera coverage supports

Run `node --import tsx scripts/venue-survey.mjs` after generating the [street survey](imperia.md). The script compares the game pins to 7,427 photo positions and 1,424 pairs with triangulated points. The table counts cameras within 75 metres of each pin and pairs with both cameras inside that radius. The final column measures straight-line distance from the pin to the game's road arrival. These are local cache counts. A photo can face away, show the rear of a building or be blocked by a wall. A pair alone cannot establish façade geometry.

| Destination | Photos | Pairs | Nearest camera | Road arrival offset |
|---|---:|---:|---:|---:|
| Museo Navale e Planetario | 39 | 22 | 32 m | 31 m |
| Calata Cuneo | 49 | 20 | 8 m | 4 m |
| Borgo Marina | 38 | 10 | 55 m | 0 m |
| Collegiata di San Giovanni Battista | 15 | 0 | 43 m | 24 m |
| Piazza Dante | 13 | 0 | 8 m | 1 m |
| MACI · Villa Faravelli | 10 | 0 | 25 m | 26 m |
| Duomo di San Maurizio, piazza arrival | 3 | 0 | 38 m | 0 m |
| Convento di Santa Chiara | 0 | 0 | 78 m | 15 m |
| Museo dell’Olivo Carlo Carli | 0 | 0 | 102 m | 14 m |
| Teatro Cavour | 0 | 0 | 129 m | 32 m |
| Villa Grock | 0 | 0 | 479 m | 16 m |

## First implementation

The [Museo Navale](https://navale.imperiamusei.it/) and [Planetario](https://planetario.imperiamusei.it/) occupy former warehouse space on Calata Anselmi. The game uses [the museum footprint](https://www.openstreetmap.org/way/225512964) as its destination reference. The [combined venue label](https://www.openstreetmap.org/node/12949740722) lies about 79 metres away.

[Via Scarincio by cascafico](https://www.mapillary.com/app/?pKey=239876694557110) shows the wall lettering, tall windows and projecting glass enclosure. [LucianoC63’s panorama](https://www.mapillary.com/app/?pKey=1461934728208556) shows the plinth and shutter spacing. Both are credited in the [street image register](../public/materials/street-sources.txt). A sampled Panoramax pair on the quay looks across the water toward vessels. Mask the vessels before attempting to fit permanent quayside features.

The [museum model](../src/navale.ts) replaces residential windows, shops and balconies with instanced architectural details. Wall height, window spacing and the unseen sides are estimates. The model covers the exterior only. Verify the roof and the planetarium approach with additional oblique views before detailing them.

## Original survey priorities for reference photography

1. **Villa Grock**. The game now targets the [villa](https://www.openstreetmap.org/node/441530541) instead of the garden area. The approach currently looks like a residential street. Capture a continuous sequence from Via Fanny Roncati Carli through the entrance where permitted. Obtain separate views of the tower, terraces, pond, bridge and island pavilion. Use the [Ministry of Culture’s architectural record](https://atlantearchitetturacontemporanea.cultura.gov.it/villa-grock/) to check the relative heights and sightlines. Model the silhouette first, then the garden walls and vegetation.
2. **Teatro Cavour and the Duomo**. Use overlapping front and corner views from the piazza and pedestrian approaches. Prioritize theatre doors, lettering, window reveals and the pavement transition. Keep the existing cathedral mesh and check its scale from the theatre end. The Duomo pin is a road viewpoint. The counts above exclude dedicated cathedral imagery acquired separately.
3. **Calata Cuneo to San Giovanni Battista**. Match the arcade bays, paving, bollards and quay edges against the existing detailed promenade. Add views looking back toward the [church](https://www.openstreetmap.org/way/225538390) from the square. A reviewed approach frame shows a narrow shopping street, so check the church outline independently.
4. **Borgo Marina and the naval museum**. Compare the opening drive against the marina skyline. Capture fixed quay edges and mooring hardware at walking height. Keep boats and water out of the static reconstruction. Check the museum from Via Scarincio at midday and dusk.
5. **MACI, Museo dell’Olivo and Santa Chiara**. The sampled Viale Vittorio Veneto image is dominated by a retaining wall. Capture the villa above that wall, the museum entrance on Via Garessio, and the convent from both the footpath and the seaward side. Each needs its own façade references.

The [city’s cultural directory](https://www.comune.imperia.it/it/unita_organizzative/attivita-culturali) guided the venue shortlist. [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) supply the mapped positions. Before shipping each additional model, compare the same view at walking and driving heights, check doors and pavement against collision boundaries, and verify touch performance and map arrival on a clear road.
