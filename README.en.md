# Floor Plan Interior Designer

[中文](README.md) | English

A pure front-end tool for interior design on a floor plan: place furniture, remove or modify walls, and take measurements on a 2D plan, then switch to a Three.js 3D scene with one click — view it from above or walk through it in first person. Seven dimensioned floor plans now share one editor. Serve the included static files over HTTP; no framework, backend, npm installation, or runtime build step is required.

## Features

**2D Floor Plan**
- Displays the original floor plan at 1:60 / 1:100 scale, dimensions in mm
- Drag 60+ furniture and appliance items from the library on the left (bedroom, living room, dining & kitchen, bathroom, appliances, study & leisure)
- Move, rotate (hold Shift for free angle), and resize items, with automatic snapping to walls
- Measuring tool (snaps to nearby walls; hold Shift to lock horizontal / vertical)
- Remove or modify non-load-bearing walls; load-bearing walls are marked separately
- Layer toggles: dimensions, room names, furniture, grid, load-bearing walls

**3D Scene**
- Bird's-eye, oblique, and top-down views; click a room in the list to fly to it
- Walkthrough mode: WASD + mouse on desktop, virtual joystick on touch devices; click doors to open / close them
- Toggle between full-height and cut-away walls, time-of-day sunlight slider, night lighting
- Detailed furniture models: cabinet door gaps and handles, upholstered headboards, metal and ceramic materials with environment reflections, and more
- Select and drag furniture in 3D as well, kept in sync with the 2D plan in real time

**Plans & Statistics**
- Automatic calculation of plan zone areas, including wall footprints; independent entry areas are listed separately
- Change the floor material of each room (wood, tiles, marble, terrazzo, carpet, etc.), with cost estimates based on area plus 5% wastage
- Undo / redo; plans are auto-saved in the browser's local storage
- Chinese / English UI toggle (button on the right of the top bar; defaults to Chinese and remembers your choice)
- Export to PNG, export / import plans as JSON

## Quick Start

```bash
git clone <repository-url>
cd <repository-directory>
```

Start a local static server from the repository directory (direct file opening is not supported):

```bash
python3 scripts/serve.py
# Visit http://127.0.0.1:8000/
```

The server revalidates cached files on every visit so returning to the gallery cannot silently reuse the old single-plan homepage. Use `--port 8001` to choose another port.

> Three.js is loaded from the jsDelivr CDN, so an internet connection is required the first time you open the 3D scene.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `T` | Toggle 2D / 3D |
| `V` / `M` / `X` | Select / Measure / Modify walls |
| `R` / `Shift+R` | Rotate selected furniture 90° clockwise / counterclockwise |
| `Delete` / `Backspace` | Delete selected furniture |
| `Ctrl/⌘ + D` | Duplicate selected furniture |
| `Ctrl/⌘ + Z`, `Ctrl/⌘ + Shift + Z` | Undo, redo |
| `F` | Fit to window |
| `+` / `-` | Zoom in / out |
| `[` / `]` | Show / hide the furniture library (left) and the side panel (right) |
| `Shift + F` | Fullscreen |
| `Esc` | Cancel current action |
| Walkthrough: `WASD` / arrow keys, `Shift`, `E` | Move, walk faster, open / close doors |

## Tech Stack

- Vanilla HTML / CSS / JavaScript — no framework, no build step
- 2D floor plan rendered with SVG
- 3D scene built with [Three.js](https://threejs.org/) r160 (OrbitControls, PointerLockControls, RoundedBoxGeometry, RoomEnvironment, CSS2DRenderer)
- Data stored in `localStorage`

## Customizing Floor Plans

The root page lists seven plans, with routes `/102`, `/105`, `/121`, `/122`, `/126`, `/126-jia-di`, and `/138`. Each has a static directory for direct navigation and refresh. The two 126 m² source images describe different layouts.

`plans/registry.json` indexes the per-plan JSON files. `js/app.js` and `js/view3d.js` provide the shared editor. The six new modeling definitions are in `scripts/model-plans.cjs`; the checked 102 geometry is maintained in `plans/102.json`, with its old built-in ID replaced. Run `node scripts/model-plans.cjs` and `node scripts/build-site.cjs` after editing definitions. Generated files are included for deployment.

Each plan has its own localStorage key and export ID. Designs stay in each visitor's browser; JSON imports require the same plan ID. Export JSON to transfer a layout to another device or before clearing browser data. No login, database, or server-side design storage is required.

Validate geometry and storage with `node scripts/validate-plan.cjs`; with the static server running, validate routes using `node scripts/validate-http.cjs`. See [modeling notes](docs/floorplans.md) and [Linux deployment](docs/deployment.md) for dimension assumptions and an Nginx example.

## Social Media

- X (Twitter): [@akokoi1](https://x.com/akokoi1)

## License

[MIT](LICENSE)
