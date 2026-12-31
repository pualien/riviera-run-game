# Imperia free roam

Choose **Explore Imperia** to start at Borgo Marina. Choose **Map → Riviera** to see the coast. Search for Sanremo, Riva Ligure, Santo Stefano al Mare, San Lorenzo al Mare, Diano Marina, San Bartolomeo al Mare, Cervo, Andora, Laigueglia or Alassio. The continuous coastal corridor uses mapped roads and footprints with estimated building heights, generated facades and simplified terrain. Search for **Tunnel · Galleria Francia** or **Bridge · Via Francesca Maria Giancardi** to drive a mapped crossing. Bridge decks, tunnel interiors and portals use interpolated grades, estimated clearances and generated materials. Complex overlapping roads can still intersect. Detailed interiors remain in Imperia. Press **M** or tap **Map** to search streets, [landmarks](imperia-landmarks.md) and villages. Drag to pan, tap a road, or choose a destination. **Route here** draws a line to the nearest suitable road. **Travel here** moves the Lampo there. At stops marked **On foot**, you start at a walking viewpoint nearby. Use **Pause → Back to road** to resume driving. Distances are straight-line estimates.

Drive with WASD, brake with Space and stop to exit with E. Touch controls also work. Use **Pause → Back to road** if stuck. Pause to save, then use Continue on the same origin. Existing profiles resume their saved Imperia visit when available.

## Dispatch and garages

Open **Jobs** with F or the top button. Collect Lina’s charts at Borgo Marina and deliver them to Museo Navale for €220. An amber marker identifies the current stop. Use the original Lampo or any car. Stop within 16 m, then press E or tap the action. The first run unlocks rotating €145 deliveries and €175 taxi fares. Opening the map still works during jobs. Cancel in Jobs to change destinations or fast travel.

Use **Jobs → Route to nearest garage** when off duty. At Borgo Marina or Calata Cuneo, leave the vehicle near the attendant and choose **Garage → Enter**. Walk forward to Emi’s counter and press F or tap **Service**. Purchases mark cars as owned under **Pause → Vehicles**. Jobs in an owned car pay €45 extra. Damage lowers top speed by up to half. Repair the active vehicle at the counter. Both garages share the same interior.

## Story and city

Open **Story & city** from Jobs or Pause. The Sunday Reel follows Lina’s charts from Borgo Marina to Museo Navale. Next, drive Teo from the museum to Teatro Cavour. Find any two of four film tins before picking a premiere site. Load the projector at Borgo Marina and complete the final delivery to save the ending. The venue choice becomes permanent on delivery. Revisit the premiere site from Story to see the poster.

- **Album** marks a tin on the map. Visit the landmark on foot and press E or tap **Open film tin** nearby. Each find pays €60 once. Recover all four to switch between the original and lemon jackets in Album.
- **People** tracks trust. A completed job earns one point with its client. Three points add €25 to that client’s future jobs. The theatre premiere earns two extra points with Teo and the quay premiere earns two with Lina.
- **Property** unlocks through reputation, the sum of trust points and tins found. At three reputation, the €350 Marina workshop makes repairs free. At five, the €480 Oneglia print shop adds €35 per completed job. Both businesses offer direct travel. These are business benefits with no new interiors.
- **Districts** starts a timed course at its starting line. Pass the amber gates in sequence. New records earn €85 for the footrace or €125 for the boat course. Pause stops the clock and saves your run. Tap **Course** to quit. Back to road also ends a course.

## Movement and traffic

- On foot, press Space or tap Jump to leap or climb across a low obstacle. Walk into the sea to swim. Face the edge and use Climb to get out at a quay.
- Wet roads reduce grip. Hold Space while turning at speed to slide. Traffic lights alternate at selected junctions. After three seconds above 82.8 km/h, a patrol follows your path. Pull over for a warning or a fine of up to €50, or hold a gap over 75 m for four seconds. Travel and vehicle changes are unavailable during a pursuit.
- In an aircraft, Q raises and Z lowers the flight height relative to the terrain. Use the equivalent touch buttons. Planes need 14 m/s to lift off. Land on clear ground and brake. Helicopters can take off vertically.
- Boats launch offshore. Approach a turquoise buoy by Borgo Marina or Calata Cuneo and slow below 1 m/s within 17 m. Press E to dock and return to the road.

## Lighting and landscape

Enable **Automatic time and weather** in Imperia settings for one game hour per minute of play. A repeating weather cycle leaves the road wet after rain. Disable the cycle to restore manual conditions.

Open **Pause → Settings → Imperia** to switch on **Rain showers**, **Wet streets** or **Dusk**. Rain brings in cloud cover, coastal haze, falling drops and wet reflections. Leave Wet streets on when you turn off Rain showers to keep the pavement damp. The covered Santa Chiara passage and Calata shop thresholds soften the rain sound and suppress nearby streaks.

Ultra adds expanding ripples on wet paving and gradual exposure changes between shade and sun. Reduced motion disables the streaks, ripples, exposure adaptation and camera easing. The other weather effects remain available.

Walk along Calata Cuneo to see counters, shelves and chalkboards through the shop windows. The rooms use perspective shading and cannot be entered. Listen for surf coming from the nearest section of shoreline and engines panning past you. The soundscape is synthesized locally. With the production preview running, `node tests/coastal.mjs` checks the weather and audio controls and saves screenshots under `output/playwright/coastal`.

Try Calata Cuneo looking west for long shadows, illuminated shops and wet paving. The sun angles are artistic, with no live weather or astronomical time calculation.

On supported desktop GPUs the car samples a local environment capture when parked. Wet-road and sea reflections use visible screen data and can fade near the edge. Touch devices use lighter reflections, and dynamic resolution can disable some effects under load.

The terrain uses [Poly Haven](https://polyhaven.com/license) material scans for soil, roof tiles, sand and cobblestones. A [Calata Cuneo photograph](https://commons.wikimedia.org/wiki/File:Calata_Cuneo,_porto_di_Oneglia,_Imperia.jpg) supplies two more balcony rows. The Lampo and delivery pickup use metal and rubber roughness scans, sky reflections, lamp lens patterns and individual registration textures. Wet streets also change the sheen of the vehicles. Trees use layered foliage and distant blocks use simpler geometry based on the orientation and size of each mapped footprint. The game estimates roof shape, balconies, chimneys, palm locations and the spacing of umbrellas and loungers. The coastal layout was checked against photographs of [Borgo Prino](https://commons.wikimedia.org/wiki/File:Il_Prino_PortoMaurizio.JPG) and [Spiaggia d’Oro](https://commons.wikimedia.org/wiki/File:Imperia_Porto_Maurizio-Borgo_Marina-IMG_2575.JPG).

## Coverage

The district uses the boundary of the [municipality of Imperia](https://www.openstreetmap.org/relation/42708). The local projection gives 45.79 km². The bundled snapshot contains 17,222 building outlines, about 467 km of roads including tracks and service lanes, 113 km of pedestrian and other minor links, 26 km of waterways and 20 km of rail geometry. The search index combines featured stops with named places and streets, deduplicated by name.

Four local photographs supply architectural textures. The game samples the windows and arcades of Calata Cuneo and Piazza Dante and the central relief and clock towers of San Maurizio. These motifs repeat on other buildings. See [photographer credits and reuse terms](../public/imperia-credits.txt). The photographs load on entry to Imperia and are included in offline downloads.

The sea is a separate animated surface at zero elevation. The coastal grid blends from a 1.2 m quay to the source terrain over 92 m, beginning 32 m inland. This reduces hills caused by the source elevation grid averaging roofs with water. It also simplifies steep coastal slopes. A coarse elevation mesh extends the view beyond the nearby detailed blocks. The traffic island at Piazza Dante is levelled locally. The Calata Cuneo travel stop uses the promenade in free roam even though it is mapped as pedestrian.

Many trees and most building heights and road widths are procedural. Outer rings omit courtyards. Terrain is smoothed. Bridges, tunnels and railways are surface markings. The two garage locations are enterable. Other façades remain exterior scenery. Calata Cuneo has dedicated pedestrian and service traffic. Search covers names, not house numbers.

The route graph uses shared road vertices, allows both directions, and omits footpaths and turn restrictions. Routes can encounter steep slopes or obstructions. Some roads are disconnected where the boundary cuts the network. Use fast travel in those cases. Do not use the game for real navigation.

## Street and vehicle detail

Building records retain the OSM building tag after the footprint. Tagged churches and chapels have arched openings, factories and garages have loading bays, and glasshouses and covered areas have separate framing. The entrance side is estimated from nearby roads. Most footprints carry only a generic building tag. The game places doorways, shutters, canopies and rainwater pipes on suitable walls within 66 metres on desktop or 38 metres in the smaller rendering mode. Decorative fixtures have no separate collision shapes.

The game instances [Rock 07](https://polyhaven.com/a/rock_07) from Poly Haven’s [South African scan collection](https://blog.polyhaven.com/verdant-trail/) on the slopes and higher shoreline, plus [clay planters](https://polyhaven.com/a/planter_pot_clay) at entries. These are representative details. The street network and terrain still come from the district data described below. To rebuild the reduced models, unpack fresh 1K glTF versions in public/materials/scans with their textures subfolder and run `node scripts/imperia-lod.mjs` once.

The coupe and delivery pickup share their wheel, body and cabin construction with all seven motorpool variants. Marina vessels switch to simpler silhouettes at distance. The four yacht variants share geometry among their moored copies.

## Calata Cuneo pilot

Choose **Oneglia · Calata Cuneo** and **Travel here**. Drive west or stop and walk toward the moorings. The detailed area spans 307 metres between the outermost façades, including the alley breaks.

The 23 façade sections follow OpenStreetMap block edges. Storey counts, styling, businesses, table layouts and boat positions are interpreted from photographs. The model uses instanced mesh details and scanned road and masonry materials. Fine shutters and balcony rails have a shorter visibility range on touch devices. The game loads a fifth [photo of the harbor](https://commons.wikimedia.org/wiki/File:Porto_di_Imperia_Oneglia.jpg) for view-dependent window reflections. The water uses screen-space reflections on capable devices.

The pickup follows a fictional short delivery loop with two turnaround points. It yields to the player and parked Lampo. Walkers and café guests are ambient characters. This is a photo-informed reconstruction with approximate local heights, not a surveyed photogrammetry model. The real promenade is pedestrianised.

## Rebuilding the district

The binary is bundled. No map service or Python installation is needed for play. For a fresh extract, use Python 3.11 in a virtual environment and run these commands from the repository root. Updated OpenStreetMap data can change counts and route connections.

```sh
python3.11 -m pip install osmium 'shapely>=2' numpy scipy pyproj pyarrow
mkdir -p /tmp/imperia-input
curl -fL 'https://s3.eubucco.com/eubucco/v0.2/buildings/parquet/nuts_id=ITC3/ITC3.parquet' -o /tmp/imperia-input/ITC3.parquet
curl -fL https://download.openstreetmap.fr/extracts/europe/italy/liguria-latest.osm.pbf -o /tmp/imperia-input/imp-liguria.osm.pbf
for tile in N43E007 N43E008
do
  curl -fL "https://s3.amazonaws.com/elevation-tiles-prod/skadi/N43/$tile.hgt.gz" -o "/tmp/imperia-input/$tile.hgt.gz"
done
python3.11 scripts/imperia.py /tmp/imperia-input
npm test
npm run build
```

See [credits and licenses](../public/imperia-credits.txt). The ODbL database in [imperia.bin](../public/imperia.bin) is gzip-compressed JSON. Coordinates are metres east and south of 8.01° E, 43.9° N. Arrays of alternating x and z values represent lines and rings. Road records contain class, width, name, tunnel flag and line. Building records contain height, palette index and ring. The separate dem grid stores 673 × 673 elevations in decimetres, north to south at 16 m intervals from (−5376, −5376).

For desktop and touch browser checks, serve the production build on port 4173 and run `node tests/imperia.mjs`. Set BASE_URL for a different origin. Captures go to `output/playwright/imperia`.

## Survey layers and water

The district uses a June 2025 [Sentinel-2 scene](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_32TMP_20250619_0_L2A) for land color, vegetation placement and offshore tint. Each 10.5 m sample in the 1024 × 1024 survey covers a much larger area than an individual window. The imagery provides no building depth. The shore field covers x from −3456 to 5248 and z from 768 to 4864. Its two channels encode distance to shore and exposure to five directions of swell. Water color, wave amplitude, offshore slopes and foam are artistic approximations. The foreshore is decorative and does not change the walkable boundary.

San Maurizio has a sparse two-view reconstruction. Twelve control points on the tower fronts constrain two camera poses using approximate building dimensions. Seventeen manually paired details supply depth, including the capitals, pediment and central window. The survey stores additional filtered SIFT matches separately for inspection. The game uses selected architectural measurements to place regularized geometry. The images have different lighting and unknown camera calibration. Depth and scale are estimates. No citywide stereo coverage was available.

To reproduce the layers install numpy, scipy, opencv-python-headless, pyproj, rasterio and shapely. From the project root run the following after building imperia.bin. Supply the two unmodified Wikimedia originals listed in the [credits](../public/imperia-credits.txt) in the order shown there.

```sh
python3 scripts/imperia-satellite.py
python3 scripts/imperia-shore.py
python3 scripts/imperia-stereo.py /path/to/bissegger.jpg /path/to/papalini.jpg
```

## Street stereo

The survey archive includes 32 Panoramax images by Đuro Jiří under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The per-image source links and camera parameters are in output/imperia-survey/panoramax/sources.json. Run `python3 scripts/imperia-street.py output/imperia-survey/panoramax` from the extracted archive root with numpy and OpenCV installed. Each clouds.json entry stores its two image IDs, GPS baseline in metres, relative camera pose, median reprojection error in pixels and XYZ RGB points in the first camera frame. The derived clouds and facade adaptations are CC BY-SA 4.0. Coordinates are relative to each pair. The sets are sparse, unregistered and sensitive to GPS drift.

The Lungomare Cristoforo Colombo yellow building uses the height estimate from the first eastbound pair at that location. The upper facade is rectified and repeated twice, while the doors, barred windows, railing, path and wall are modeled approximations. Additional facade relief is described below.

## Citywide street detail

The district uses OpenStreetMap road attributes, surface tags, crossings, lamps, benches, fencing and retaining walls. Curb positions are estimates from offset road lines with intersections cut away. Each static prop has a limited viewing range. Curbs and barriers are visual and do not alter collision or navigation. Placement, lamp style, grass and foliage are approximate. [EUBUCCO v0.2](https://docs.eubucco.com/latest/) supplies height estimates for 5,960 matched footprints. Matches require at least 62% intersection over union, a bounded height interval where reported and no existing height or building level tags. The artist-defined landmark meshes still take precedence. See the building match list in output/imperia-survey/streets/buildings.csv.

The street appearance field is independent of the building join. To refresh it, use a fresh cache directory with requests, numpy, scipy, shapely and opencv-python-headless installed. The downloaders retain successful previews for resuming after outages. Do not fetch them at runtime.

```sh
python3 scripts/imperia-panoramax.py /tmp/imperia-photos
python3 scripts/imperia-karta.py /tmp/imperia-photos
python3 scripts/imperia-profiles.py /tmp/imperia-photos
python3 scripts/imperia-coverage.py /tmp/imperia-photos
npm run build
```

The Panoramax catalogue is clipped to the municipality. KartaView supplements it with a recent processed image per 50 m cell and an additional pass for gaps over 12 m. The coverage table groups roads and paths by name, pooling unnamed ways. It measures the lengths of segments sampled at most 4 m apart within 12 m of a camera. A position may be on a parallel road or behind an obstruction. The SVG shows camera positions. Neither output measures reconstructed surface area.

The observation file maps each preview ID to local X and Z in metres, lower-frame neutral brightness, warm mid-frame color, green fraction and upper-frame brightness. The four appearance estimates are normalized proxies and can include vehicles or shadows. Each 10.5 m grid cell blends up to eight observations within 30 m. The renderer applies limited changes to pavement, plaster and vegetation with distance falloff. Elsewhere it retains the satellite and mapped material estimates.

The camera-pairs file contains sparse XYZ RGB estimates keyed by consecutive photo IDs. Positive Z points forward from the first camera, X right and Y down. The scale comes from GPS baseline length. The pipeline uses calibrated perspective rays or tangent projections from full panoramas, matched SIFT descriptors, a consistent relative pose, positive depth and parallax. Cropped spherical thumbnails and uncalibrated perspective cameras contribute appearance only. These independent camera frames remain offline for inspection. A continuous registered mesh would require more overlapping views, calibration and ground control. See [source credits](../public/materials/street-sources.txt).

### Bundled coverage

The municipal search found 3,708 Panoramax records. Of these, 3,389 previews were processed. The host for 319 records did not respond. Three gap passes added 547 KartaView images. Some older KartaView previews returned server errors. Mapillary added 3,491 images. Across the three sources, 74.16 km of 467.45 km of roads and 19.98 km of 112.87 km of paths lie within 12 m of a camera. The two-view stage retained 1,424 pairs containing 45,685 point estimates. These counts apply to the bundled snapshot. Availability and sample selection can change on subsequent runs.

## Rendering the stereo surveys

Search for **Santuario di Montegrazie** and travel to Via Al Santuario. Walk around to the south side to see the annex. Two [exterior photographs](https://commons.wikimedia.org/wiki/File:Montegrazie_(Imperia)-santuario_esterni8.jpg) [by Davide Papalini](https://commons.wikimedia.org/wiki/File:Montegrazie_(Imperia)-santuario_esterni9.jpg) constrain the eave and ridge heights against the mapped footprint. The offline solver triangulates tie points and keeps 55 feature matches near the walls. The gable uses interpolated depth and the oculus uses its estimated center. Nave, apses, portico and tower are modeled approximations with additional local photographs. Search **Via Rivassa** in Moltedo for two repeated wall samples from the lane. This single image supplies color only.

The yellow Colombo house uses 156 filtered stereo points to shape the upper wall. For the remaining pairs, the first camera heading is estimated from the recovered motion and GPS baseline. The process assumes a 1.65 m camera height, constant ground level and little roll. Those assumptions and GPS errors make registration approximate. The importer accepts points near a mapped wall with sufficient span and a low plane residual. It removes the fitted slope, clips depth at 13.5 cm, interpolates within the sampled region and fixes the edges. Nineteen candidate faces passed, including nine from Mapillary. Eighteen use these grids directly and the Colombo house uses its separate higher resolution fit. The full clouds remain available offline. No survey vertices change the collision boundary.

From the project directory with the survey archive extracted and Python dependencies installed, rerun these steps after generating the initial profiles.

```sh
python3 scripts/imperia-karta.py /tmp/imperia-photos --fill
# Supply a client token at the hidden prompt to refresh the Mapillary layers
python3 scripts/imperia-mapillary.py /tmp/imperia-photos
python3 scripts/imperia-profiles.py /tmp/imperia-photos
python3 scripts/imperia-coverage.py /tmp/imperia-photos
python3 scripts/imperia-register.py
python3 scripts/imperia-light.py /tmp/imperia-photos
python3 scripts/imperia-torrazza.py
python3 scripts/imperia-relief.py
npm run build
```

The optional [Mapillary importer](https://help.mapillary.com/hc/en-us/articles/360010234680-Accessing-imagery-and-data-through-the-Mapillary-API) uses the official Graph endpoint and requires a client access token. Keep it outside the repository. The importer only writes preview files, camera metadata and public image and creator attribution. It skips records without a creator. Uncalibrated images contribute appearance only. No Google imagery is bundled.

## Mapillary imagery and light

Search for **Torre di Torrazza** to see the masonry tower on Via della Torre. Its radius comes from the footprint. A cylindrical fit to 53 points and an image of the parapet give an estimated height of 9.6 m. The stair, corbels and planting are interpreted. The fit requires the two specific frames named in scripts/imperia-torrazza.py. If they disappear from the catalogue, retain the bundled fit. Strada Civezza and Strada Volpe Cavassi use sampled local stone courses and inferred stretches of roadside wall. The two materials repeat on mapped walls elsewhere. See the [credits](../public/imperia-credits.txt) and [photo index](../public/materials/street-sources.txt).

The importer selects cameras in gaps using 8 m and 16 m cells, favoring panoramic and recent captures. Mapillary metadata supplies focal length and distortion for calibrated perspective frames. Full spherical frames use unit rays projected onto the best-supported tangent plane. Unregistered point sets stay offline. The survey measurements carry uncertainty from GPS position, camera calibration, viewing direction and acquisition date.

A total of 199 full panoramas supply directional lighting. Each sample stores linear-light averages in 48 azimuths and 12 elevation bands, encoded with a square root and indexed by position. Car glass and nearby windows share an interpolated light field. The influence fades within 72 m of each camera. Reflections approximate local color and contrast. The game loads the baked data and three credited source previews from its own offline pack. It makes no authenticated API calls.

## Regional data

To regenerate the extension, use the Python environment above. Put the Liguria extract in the input folder as `rr-liguria.pbf`, alongside `N43E007.hgt.gz`, `N43E008.hgt.gz` and [N44E008.hgt.gz](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N44/N44E008.hgt.gz). Run `python3.11 scripts/riviera.py /tmp/imperia-input` after generating the core. The downloadable [regional database](../public/riviera.bin) is gzip JSON in the same projection. It adds coastal geometry, roads and building footprints under ODbL. The separate relief array stores row width and height samples at 32 m spacing starting at (−23040, −16000) in decimetres.

The regional appearance field uses Copernicus Sentinel-2 visible imagery from 19 June 2025. Install rasterio alongside the geospatial dependencies and run `python3.11 scripts/riviera-colour.py` to sample the 25 m grid. The game uses it for broad terrain and architectural colour variations. Facades combine existing photographic materials with generated awnings and rails. OpenStreetMap provides alignments, names and structure classifications. The crossing system builds a deck or bore for mapped drivable segments at least seven metres long. Shorter links retain the ground surface.
