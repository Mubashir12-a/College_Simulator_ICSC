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
Routes in `src/life` are authored for the supplied campus survey. Moving a
building or road in the editor may require editing those routes.

### Development

- `node tools/people.mjs` regenerates `public/models/campus.glb` from the original
  skinned meshes. Keep the named joints and character ordering in sync with
  `src/life/people.ts` and the population assignments in `src/life/campus.ts`.
- `node tools/check-life.mjs` exercises both population settings, the rig,
  gate, vehicle routes, spawn clearance and cleanup using a simplified ground
  sampler. Also run `npm run typecheck` and `npm run build`.
- Source photos and videos are unnecessary at runtime. Vite copies everything
  in `public/` to `dist/`, so review the reference folder before publishing.
