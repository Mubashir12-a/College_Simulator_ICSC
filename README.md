# College_Simulator_ICSC
## Campus life

Run `npm run dev`. Leave **People and traffic in Walk** checked, choose a
**Walk start**, and click **Walk Campus** or press **V**. Leaving Walk mode
removes the population, and returning starts a new session.

| Walk start | What to look for |
| --- | --- |
| Main Gate | A car enters, students walk together and a pair discuss a paper. |
| Scooter parking | A scooter with a passenger passes. After about 13 seconds a second rider mounts and sets off if the lane is clear. |
| North car park | Watch the north aisle for the arriving car after about 45 seconds. Pedestrians and the player can delay parking. |
| Playing Field | A staff member addresses a group of students. |
| Classroom | Students write at the desks while a teacher gestures by the board. |
| Department gate | Two students open the steel grille as you approach and walk through it. |

Keep finished buildings and landmarks enabled for the corresponding scenes.
At the start of each walk, `src/life/campusAdapter.ts` resolves the live
entrance ribbon, footpaths, marked bays, building presets, doors and desks.
It reads the field polygon from the layout configuration. Missing amenities
skip their activities. Unavailable start views fall back to the normal entrance.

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
Three class rosters rotate every three simulation minutes in inactive rooms.
Nearby classrooms keep their occupants until the player moves away. Parked
vehicles use shared instances and distant simplified models. Touch devices
start with fewer parked vehicles and a shorter visibility radius. Sustained
slow frames reduce detail, visibility and resolution during Walk mode. The
editor gets its original resolution back when Walk ends.

### Development

- `node tools/people.mjs` regenerates `public/models/campus.glb` from the original
  skinned meshes. Keep the named joints and character ordering in sync with
  `src/life/people.ts` and the population assignments in `src/life/campus.ts`.
- `node tools/check-life.mjs` exercises both population settings, the rig,
  gate, vehicle routes, spawn clearance and cleanup using a simplified ground
  sampler. Add `--bench` for a 600-sample CPU benchmark after warmup. It
  measures simulation and scene matrix updates without a WebGL renderer.
  Also run `npm run typecheck` and `npm run build`.
- Source photos and videos are unnecessary at runtime. Vite copies everything
  in `public/` to `dist/`, so review the reference folder before publishing.
