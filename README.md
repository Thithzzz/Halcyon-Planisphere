# Tidepool Planisphere

A coastal 2D physics puzzle game built in vanilla HTML5 Canvas, CSS, and JavaScript. Guide a tidepool keeper across shifting moon-tide coves, switch between High-Friction anchoring and Zero-Friction brine gliding, and align sunken brass planisphere rigs to ignite Sky Portals.

## Features & Mechanics

- **Dual Friction Physics (`Space` / `Shift`)**:
  - **High-Friction**: Strong damping, responsive braking, grainy silt ripples, dust puffs, and full ground-anchored torque when spinning planisphere wheels.
  - **Zero-Friction**: Ice-like brine glide with momentum conservation, glassy cyan sheen, fading motion trail, wall-bounce screen shake, and counter-rotation pushback on wheels unless braced against a rock or cliff.
- **Tidepool Planisphere Rigs & Star-Wheel Masks (`Q` / `E` or Mouse Drag/Click)**:
  - Each tidepool basin holds a sunken constellation beneath a rotating brass-and-slate wheel mask with circular cutout windows.
  - Align `maskAngle` with `targetAngle` and hold within tolerance for `0.4s` to lock the rig and ignite an animated Sky Portal beacon.
- **Moon-Phase Tide Cycle, Eddies & Route Blockers**:
  - Continuous tide wave (`0%` high tide to `100%` low tide) draws back the shoreline water level.
  - Directional eddy current zones pull the diver between pools.
  - Past **65% receding low tide**, exposed **sandbars** rise and **whirlpool gates** spin to life, physically blocking narrow channels between tidepools until the tide rises again.
- **Two Handcrafted Coves**:
  - *Cove 1: Crescent Shallows* (2 Planisphere Rigs)
  - *Cove 2: Sunken Observatory* (3 Planisphere Rigs)

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / `Arrow Keys` | 8-directional movement |
| `Space` / `Shift` | Toggle High-Friction vs. Zero-Friction |
| `E` / `Q` | Spin nearby star-wheel clockwise / counterclockwise |
| `Left` / `Right` Mouse Drag or Click | Spin nearby star-wheel |
| `R` | Reset current cove |
| `N` / `Enter` | Advance to next cove (when cove is cleared) |

## Running Locally

Open `index.html` directly in any modern browser, or serve the folder with any static HTTP server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Project Structure

- `index.html` — Centered `960×600` canvas, coastal HUD header, and controls footer
- `style.css` — Dark coastal slate & brass UI styling
- `script.js` — Game loop, physics, collision solver, planisphere masks, Sky Portals, and moon-tide hazards

## Development Phases

Implemented incrementally across 15 dedicated commits:
1. **Phase 1**: Canvas boilerplate, dark coastal UI framing, `requestAnimationFrame` clamped `dt` loop, and `gameState`
2. **Phase 2**: Player entity, normalized 8-way vector movement, and stylized diver sprite
3. **Phase 3**: High-Friction vs. Zero-Friction toggle (`Space` / `Shift`)
4. **Phase 4**: Silt ripples, dust puffs, glassy cyan sheen, and fading brine motion trail
5. **Phase 5**: Cove walls, circular sea-stacks, rounded rock bumpers, and circle-vs-AABB/circle collisions
6. **Phase 6**: Screen-shake on high-speed Zero-Friction impacts, splash particles, and velocity squash-and-stretch
7. **Phase 7**: Tidepool Planisphere Rig entities, brass astrolabe base, and sunken stars
8. **Phase 8**: Layered rotating brass-and-slate star-wheel masks with cutout windows
9. **Phase 9**: Player-to-rig overlap detection, contextual ring prompt, and `E`/`Q` or mouse spin
10. **Phase 10**: Friction-dependent spin torque and Zero-Friction counter-rotation pushback (braceable against rocks)
11. **Phase 11**: Constellation alignment tolerance, lit stars, `0.4s` lock-in progress arc, and rig lock
12. **Phase 12**: Sky Portal vortex ignition, starlight particles, beacons, and `portalsOpened` counter
13. **Phase 13**: Moon-phase tide cycle system and dynamic receding shoreline
14. **Phase 14**: Directional receding eddy current force zones
15. **Phase 15**: Dynamic sandbar & whirlpool route blockers above 65% low tide and multi-cove progression
