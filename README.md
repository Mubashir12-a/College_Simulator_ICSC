# College_Simulator_ICSC (Col_3D)

An interactive, real-scale **3D WebGL 2 campus model and simulator** of **Islamia College of Science and Commerce (ICSC), Srinagar**, built with **Vite + TypeScript + Three.js + Tailwind CSS**.

Every road, lawn, playing field, courtyard quadrangle, and building sits on a **1 unit = 1 meter** calibrated ground plane derived directly from satellite measurements.

![Col_3D full 3D campus overview](docs/images/05-campus-3d-overview.jpg)

![Col_3D 3D campus blended with satellite ground reference](docs/images/06-campus-satellite-blend.jpg)

---

## Measured Reference Images & Calibration

All geometry is anchored to three satellite reference images stored in [`public/assets/`](public/assets/):

| Clean Satellite Base | Campus Boundary Measurement | Playing Field Measurement |
| :---: | :---: | :---: |
| ![Clean satellite base](public/assets/campus-base.jpg) | ![Campus boundary measurement](public/assets/campus-boundary-ref.jpg) | ![Field boundary measurement](public/assets/field-boundary-ref.jpg) |
| `753 × 856 px` | **54,184.49 m²** · Perimeter **1,110 m** | **14,899.37 m²** · Perimeter **460.37 m** |

### Calibrated World Scale (`src/data/layoutConfig.json`)

| Metric | Value |
| :--- | :--- |
| World Width (`widthM`) | `325.31 m` (`325.3108646148422`) |
| World Height (`heightM`) | `369.81 m` (`369.8088978888512`) |
| Default Inspection Grid Cell | `10 m` (switchable to `5 m` or `20 m` in the HUD) |
| 10 m Grid Dimensions | `33 cols × 37 rows` (`1,221` numbered blocks) |
| Calibration Target | Playing Field (`14,899.37 m²`, 26 traced vertices) |
| Scale Convention | `1 Three.js unit = 1 meter` (`-Z` = North, `+X` = East) |

---

## How We Built It

### 1. Lightweight WebGL 2 Stage
- Scaffolded as a pure **Vite + TypeScript + Three.js (WebGL 2) + Tailwind CSS v4** app with no React Three Fiber, no heavy post-processing, and no bloated game-engine runtime.
- Tuned for smooth performance on mid-range laptops (tested against **AMD Ryzen 5 4600H / GTX 1650 4 GB VRAM / 16 GB RAM**):
  - `antialias: true`, `ACESFilmicToneMapping` (exposure `1.0`), `setPixelRatio(Math.min(window.devicePixelRatio, 2))`
  - Soft `HemisphereLight` + `DirectionalLight`, `FogExp2`, and neutral `#dfe5ec` sky/background
  - `THREE.Timer` (replacing deprecated `THREE.Clock`) for frame timing
  - Damped `OrbitControls` + height-scaled `WASD` / Arrow-key panning + walk mode with collision and mobile touch controls

### 2. Satellite Calibration & Numbered 10 m Grid
- Placed `campus-base.jpg` on a flat ground plane using strict `renderOrder` layering (`depthTest: false`, `depthWrite: false`) to avoid z-fighting.
- Built an interactive **Area Calibrator** (`src/scene/calibrator.ts`) that traces the playing field polygon, computes real-time shoelace area & perimeter, and scales the entire scene to match Google Maps' measured **14,899.37 m²**.
- Locked the calibrated scale and vertices into [`src/data/layoutConfig.json`](src/data/layoutConfig.json) so the app opens at true 1:1 meter scale even with empty `localStorage`.
- Added a crisp canvas-textured numbered grid (`src/scene/gridFloor.ts`) and raycasting block inspector (`src/scene/blockInspector.ts`) with click / Shift-click coordinate readout and zone grouping.

![Numbered 10 m calibration grid overlaid on the 3D campus](docs/images/04-numbered-grid-overlay.jpg)

### 3. Tracing Site Features & Early Massing Blockout
- Built interactive tracers (`src/scene/siteTracer.ts` and `src/scene/buildingTracer.ts`) to capture roads, footpaths, tree boxes, lawns, plinths, and building footprints directly in calibrated meter coordinates.
- Exported traced site features to [`src/data/siteData.json`](src/data/siteData.json) (currently **16 features**: 5 roads, 3 footpaths, 3 tree boxes, 3 lawns, 2 plinths) and building footprints to [`src/data/mapData.json`](src/data/mapData.json).
- Verified proportions with an early flat-shaded massing blockout around the playing field, perimeter road, entrance gate, and Chinar tree boxes.

![Early top-down blockout showing playing field, roads, lawns, and building massing](docs/images/01-early-blockout.jpg)

### 4. Quadrangle Footprint Alignment
- Aligned the two large northern academic quadrangles and inner courtyard walkways directly over the satellite reference using translucent footprint overlays so wing widths, inner gardens, and central plazas match real-world positions.

![North quadrangles footprint alignment overlay over satellite map](docs/images/02-quadrangle-blueprint-overlay.jpg)

### 5. Detailed Campus Architecture & Environment
- Expanded modular Three.js builders under `src/scene/`:
  - **North Quadrangles & Heritage Block** (`northQuadrangles.ts`, `northHeritageBlock.ts`, `academicInteriors.ts`): hipped roofs, solar panel arrays, courtyard paths, gardens, fountains, and interior rooms.
  - **Library Zone** (`libraryBuilding.ts`, `libraryCourtyardBuildings.ts`, `libraryLawn.ts`): pitched green roofs, facade windows, landscaped lawn pathways, and seating.
  - **Playing Field & Sports Corner** (`playingField.ts`, `fieldBoundary.ts`, `neSportsCorner.ts`): mowed grass striping, pitches/courts, boundary fencing, and perimeter parking/road markings.
  - **East & South Buildings + Entrance** (`eastSouthBuildings.ts`, `entranceGate.ts`, `chinarTrees.ts`): multi-story academic blocks, arched campus gate, and signature Chinar trees.
  - **Walk Controls & Collision** (`src/core/walkControls.ts`, `src/scene/collision.ts`, `src/ui/touchControls.ts`): first-person ground exploration across the campus.

![Top-down render of the detailed 3D campus](docs/images/03-top-down-campus.jpg)

### 6. Deployment
- Configured [`wrangler.jsonc`](wrangler.jsonc) to deploy the static Vite build (`./dist`) directly via **Cloudflare Workers Builds** with SPA fallback routing.

---

## AI Models Used

This project was built iteratively in an AI-assisted workflow combining multiple frontier models for planning, geometry authoring, calibration tooling, materials, collision, and verification:

| Family | Models Used |
| :--- | :--- |
| **OpenAI GPT** | `GPT-6.3 Astra` · `GPT-6.2 Sol` · `GPT-6.1 Terra` · `GPT-6.1 Luna` |
| **Google Gemini** | `Gemini Helium` · `Gemini Neon` · `Gemini Hydrogen` |

---

## Project Structure

```text
Col_3D/
├── docs/images/              # Progress & README screenshots
├── public/assets/            # Measured satellite reference JPGs
│   ├── campus-base.jpg
│   ├── campus-boundary-ref.jpg
│   └── field-boundary-ref.jpg
├── src/
│   ├── core/                 # Engine, OrbitControls, walkControls
│   ├── data/                 # layoutConfig.json, siteData.json, mapData.json, landmarksConfig.json
│   ├── scene/                # Procedural campus modules, tracers, calibrator, collision
│   ├── types/                # TypeScript definitions for map, site, and landmarks
│   ├── ui/                   # HUD, site/building panels, touch controls
│   ├── main.ts               # App bootstrap & layer wiring
│   └── style.css             # Tailwind CSS v4 styles
├── wrangler.jsonc            # Cloudflare Workers Builds config
├── vite.config.ts
├── tsconfig.json
└── package.json
```

---

## Local Development

```powershell
# Install dependencies
npm install

# Start Vite dev server
npm run dev

# Type-check and build for production
npm run typecheck
npm run build
```

## Tech Stack

- **Three.js** (`^0.188.0`) — WebGL 2 rendering
- **TypeScript** (`^7.1.2`) — strict typing across scene modules and data schemas
- **Vite** (`^8.4.6`) — fast HMR and production bundling
- **Tailwind CSS** (`^4.3.5`) — lightweight HUD styling
- **Cloudflare Workers Builds** — static asset deployment via `wrangler.jsonc`

## Campus life

Run `npm run dev`. Leave **People and traffic in Walk** checked, choose a
**Walk start**, and click **Walk Campus** or press **V**. Leaving Walk mode
removes the population, and returning starts a new session.

| Walk start | What to look for |
| --- | --- |
| Main Gate | A car enters, students walk together and a pair discuss a paper. |
| Scooter parking | A scooter with a passenger passes. After about 13 seconds a second rider mounts and sets off if the lane is clear. |
| North car park | Watch the north aisle for the arriving car after about 45 seconds. Pedestrians and the player can delay parking. |
| Playing Field | A sports instructor and two professors take turns addressing students. Look toward each staff member from nearby to see their name or role. |
| Classroom | The room stays empty for layout inspection. |
| Department gate | The steel grille opens automatically as you approach. |

Keep finished buildings and landmarks enabled for the corresponding scenes.
At the start of each walk, `src/life/campusAdapter.ts` resolves the live
entrance ribbon, footpaths, marked bays, building outlines and presets.
It reads the field polygon from the layout configuration. Missing amenities
skip their activities. Unavailable start views fall back to the normal entrance.

Pedestrians stay outdoors while interiors are under development. Spawn and
movement checks keep them clear of building outlines even at unlocked doors.
The classroom start still uses the first desk row to position the player.

The field scene uses the college's [Commerce](https://islamiacollege.co.in/Dept_Commerce.aspx)
and [Computer Applications](https://islamiacollege.co.in/Dept_ComputerApp.aspx)
directories for faculty names. The [Physical Education department](https://islamiacollege.co.in/Department_info.aspx?id=12)
inspired the sports role. The characters are stylized, and their gestures and
activities are fictional. The supplied ground photo informed the open circle,
clothing and sun hat. No reference media is loaded at runtime.

The route planner still assumes an entrance ribbon leading to the north aisle,
a diagonal parking layout, and the existing heritage passage. Recheck the
turns and gate interaction after changes to those connections or presets.
The adapter does not write to the layout or the editor.

### Performance

Add `?perf` to the simulator URL and enter Walk mode to see FPS, average
campus life update time, rendered triangle count and draw calls. Compare the
same location and camera direction with people and traffic on and off. The
life time measures JavaScript updates only. Use the actual target device for
FPS testing. The renderer follows the browser refresh rate.

Characters share four mesh detail levels and borrow rigs when in view.
Parked vehicles use shared instances and distant simplified models. Touch devices
start with fewer parked vehicles and a shorter visibility radius. Sustained
slow frames reduce detail, visibility and resolution during Walk mode. The
editor gets its original resolution back when Walk ends.

### Development

- `node tools/people.mjs` regenerates `public/models/campus.glb` from the original
  skinned meshes. Keep the named joints and character ordering in sync with
  `src/life/people.ts` and the population assignments in `src/life/campus.ts`.
- `node tools/check-life.mjs` exercises both population settings, the rig,
  faculty labels, outdoor placement, gate, vehicle routes, spawn clearance and
  cleanup using a simplified ground
  sampler. Add `--bench` for a 600-sample CPU benchmark after warmup. It
  measures simulation and scene matrix updates without a WebGL renderer.
  Also run `npm run typecheck` and `npm run build`.
- Source photos and videos are unnecessary at runtime. Vite copies everything
  in `public/` to `dist/`, so review the reference folder before publishing.
