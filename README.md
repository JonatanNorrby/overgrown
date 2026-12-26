# Overgrown

A cozy incremental mowing game. Reclaim overgrown fields, collect leaf coins, buy equipment upgrades, and eventually let mower buddies help clear the grass.

## Play

**[Play Overgrown in your browser](https://jonatannorrby.github.io/overgrown/)** — no downloads or installation needed.

Move your mouse to steer toward a point on screen, use WASD / arrow keys, or touch and drag. The camera follows your mower through a 2,760 × 1,680 world (150 × 90 patches, nine times the original field area). A live minimap shows cleared areas, your position, and the camera bounds. Open the upgrade menu at any time using **Upgrades** or **U**; mowing pauses while the menu is open. Close it using **Resume mowing**, **Escape**, or **U**. The fullscreen button enters or exits browser fullscreen where supported. Clearing 100% awards a bonus and unlocks the next field.

Every fifth field is a challenge field with denser, tougher grass and boosted rewards. Thick patches require sustained contact or several passes, pay double their normal value, and retain partial cutting progress.

## Skill tree and runs (v0.5)

Open the skill tree with **U** or the HUD button. The Field kit unlocks the shared equipment nodes and two exclusive gateways. Buy the basic upgrades if desired, then **commit to exactly one path**. The other path stays locked across fields and reloads until the player resets the run. Gate selection requires confirmation. Prerequisites and rank requirements are enforced by the state model, not just the UI.

- **Field Operator:** brush cutter → flamethrower (**Q**, 18-second cooldown) → smoldering embers; twin cutters → power sweep (**Space**, 24-second cooldown) → detail rake. Unlock both lanes to access Overdrive, a temporary expanded deck earned by active mowing.
- **Robot Engineer:** extra mower buddies → survey routes → pulse transmitters; edge trimmer → cleanup drone → rescue protocol. Fully rank both buddy purchases and complete both lanes to access Hive Mind (a fourth buddy and improved dense-grass cutting). Robots continue to mow while the game is open and unpaused.
- **Shared tools:** smaller width/speed upgrades, golden clover bonuses, and milestone contracts. These never unlock the other specialization.

Prices and prereqs are centralized in config.js. Conventional stat upgrades are capped at two ranks; ability ranges, cooldowns and earnings are tuned down from v0.4. No prestige mechanic is implemented yet.

The game autosaves to browser localStorage every three seconds, when upgrading/completing a field, and when leaving the page. Player location and active ability cooldowns are saved. Settings includes save export/import and a full reset with explicit confirmation. Offline earnings are not implemented. Schema 1 and 2 saves migrate to schema 3: all old upgrade purchases are refunded at their original prices, allowing players to choose a new specialization. Existing field numbers, coins, cleared patches, partial work, player location where available, stats, and settings are retained. For old schema 1 saves, the smaller grid is centered within the larger field and previously completed fields stay complete.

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

To add a field, append to FIELDS in config.js. To add an upgrade, extend UPGRADES and equipment() and consume the new value in simulation.js. Save migration / additional validation will be needed if the field dimensions or serialized schema change. Schemas 1 and 2 migrate to schema 3 via migrateLegacy() and refundLegacy() in state.js. Tree nodes define prerequisites and exclusive paths in UPGRADES, with branch layout defined by PATHS. Add new nodes in config.js and consume their effects in simulation.js; save validation prevents illegal combinations. For releases, keep the version in config.js, package.json, index.html and import URL query strings in sync so Pages caches cannot mix module versions. Keep gameplay independent of rendering and DOM to preserve testability.
