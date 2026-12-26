# Overgrown

A cozy incremental mowing game. Reclaim overgrown fields, collect leaf coins, buy equipment upgrades, and eventually let mower buddies help clear the grass.

## Play

**[Play Overgrown in your browser](https://jonatannorrby.github.io/overgrown/)** — no downloads or installation needed.

Move your mouse to steer toward a point on screen, use WASD / arrow keys, or touch and drag. The camera follows your mower through a 2,760 × 1,680 world (150 × 90 patches, nine times the original field area). A live minimap shows cleared areas, your position, and the camera bounds. Open the upgrade menu at any time using **Upgrades** or **U**; mowing pauses while the menu is open. Close it using **Resume mowing**, **Escape**, or **U**. The fullscreen button enters or exits browser fullscreen where supported. Clearing 100% awards a bonus and unlocks the next field.

Every fifth field is a challenge field with denser, tougher grass and boosted rewards. Thick patches require sustained contact or several passes, pay double their normal value, and retain partial cutting progress. Upgrades are grouped into three categories:

- **Mower:** wider deck and better engine (three levels each), instant brush cutter, twin side blades, a rechargeable power sweep (Space or on-screen button), and a detail rake that targets isolated nearby patches.
- **Earnings:** golden clover collector, uninterrupted mowing streak bonuses, and milestone contracts at 25%, 50%, 75%, and 100% coverage.
- **Crew:** autonomous mower buddies (up to three), automatic perimeter trimmer, and a cleanup drone that seeks isolated grass.

The game autosaves to browser localStorage every three seconds, when upgrading/completing a field, and when leaving the page. Player location is saved. Settings includes save export/import and a full reset with an explicit confirmation. Offline earnings are not implemented. Version 0.4 automatically migrates v1 saves: old cleared patches are placed in the middle of the larger field, previously completed fields stay complete, retained equipment is capped at the new limits, and removed/excess legacy upgrade levels are refunded at their former prices. Existing field numbers, currency, stats and settings are retained. The coverage percentage may fall because the field becomes larger.

## Run locally

Requires a modern browser. No build, framework, or dependency installation.

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Don't open index.html via file:// because it uses native ES modules.

## Tests

```sh
npm test
```

Requires Node.js 20+ (built-in test runner).

## GitHub Pages

In the repository, open **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/ (root)**, then save. The site uses relative paths and contains a .nojekyll marker; no compilation is needed. The published game URL is [jonatannorrby.github.io/overgrown/](https://jonatannorrby.github.io/overgrown/).

## Architecture

- `src/config.js`: tuning values, field definitions, upgrade catalog, equipment formulas.
- `src/state.js`: game-state model, upgrade purchases, rewards, progression, save validation.
- `src/field.js`: grid geometry, closest-patch queries, seeded randomness.
- `src/simulation.js`: player / helper movement and mowing.
- `src/render.js`: layered canvas artwork, deterministic terrain, grass, mower sprites, particles.
- `src/input.js`: mouse, touch and keyboard input.
- `src/viewport.js`: camera framing and screen-to-world coordinate transforms.
- `src/save.js`: versioned serialization, loading and local storage.
- `src/ui.js`: DOM controls, stats and upgrade display.
- `src/main.js`: bootstrapping, lifecycle, autosave and the game loop.
- `assets/`: reserved for future generated graphics and audio; currently the field art and sprites are drawn procedurally for crisp rendering and immediate visual feedback.
- `tests/`: dependency-free tests of the core gameplay and save systems.

To add a field, append to FIELDS in config.js. To add an upgrade, extend UPGRADES and equipment() and consume the new value in simulation.js. Save migration / additional validation will be needed if the field dimensions or serialized schema change. Schema 1 saves migrate to schema 2 via migrateLegacy() in state.js. For releases, keep the version in config.js, package.json, index.html and import URL query strings in sync so Pages caches cannot mix module versions. Keep gameplay independent of rendering and DOM to preserve testability.
