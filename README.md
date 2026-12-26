# Overgrown

A cozy incremental mowing game. Reclaim overgrown fields, collect leaf coins, buy equipment upgrades, and eventually let mower buddies help clear the grass.

## Play

**[Play Overgrown in your browser](https://jonatannorrby.github.io/overgrown/)** — no downloads or installation needed.

Move your mouse over the field to steer your mower, use WASD / arrow keys, or touch and drag. The field fills the available viewport without cropping; in portrait it rotates to make the most of the screen. Open the upgrade menu any time using **Upgrades** or **U**; mowing pauses while the menu is open. Close it using **Resume mowing**, **Escape**, or **U**. The fullscreen button enters or exits browser fullscreen where supported. Every patch pays leaf coins. Clearing 100% of a field awards a bonus and unlocks the next one.

Every fifth field is a challenge field with denser, tougher grass and boosted rewards. Thick patches require sustained contact or several passes, pay double their normal value, and retain partial cutting progress. Upgrades are grouped into three categories: mower (width, speed, blade power), earnings (coin yield, completion bonuses, lucky triple-coin patches), and crew (autonomous mowers, buddy motors, buddy decks). The game autosaves to browser localStorage every three seconds, when upgrading/completing a field, and when leaving the page. The settings menu includes save export/import and a full reset. Offline earnings are not implemented.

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
- `src/viewport.js`: viewport fitting, portrait rotation and input coordinate transforms.
- `src/save.js`: versioned serialization, loading and local storage.
- `src/ui.js`: DOM controls, stats and upgrade display.
- `src/main.js`: bootstrapping, lifecycle, autosave and the game loop.
- `assets/`: reserved for future generated graphics and audio; currently the field art and sprites are drawn procedurally for crisp rendering and immediate visual feedback.
- `tests/`: dependency-free tests of the core gameplay and save systems.

To add a field, append to FIELDS in config.js. To add an upgrade, extend UPGRADES and equipment() and consume the new value in simulation.js. Save migration / additional validation will be needed if the field dimensions or serialized schema change. Version 0.1 saves migrate automatically to version 0.2 with new upgrades at level zero. For releases, keep the version in config.js, package.json, index.html and import URL query strings in sync so Pages caches cannot mix module versions. Keep gameplay independent of rendering and DOM to preserve testability.
