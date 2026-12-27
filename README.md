# Overgrown

[Play in your browser](https://jonatannorrby.github.io/overgrown/)

Your Scout robot starts working immediately. Robots mow, gather fallen clippings, return to the hut when full and resume work. They also deliver partial loads when there is no more work. Coins arrive on delivery. Watch the selected robot’s job and bin in the top left. Select another robot to follow it. Drag the map to pan, scroll or use + and − to zoom, and press Overview to fit the lawn.

Open Workshop with U and deploy with U, Escape or Deploy. Grass keeps growing in the workshop while machines pause. Settings pauses everything.

## Field management

Start on a 50 × 30 lawn. Open Buy land to purchase up to two strips per side. The first strip in each direction grows golden reeds worth 4 coins. The second grows red brambles worth 12. At corners the farther tier wins. Dense patches take 65% longer and pay double. Try a sickle bar for reeds or a flail mower for brambles. Partial cuts persist between passes. Golden clovers pay triple.

One collected patch regrows every 0.75 seconds. Open Irrigation, choose equipment and tap a tile to preview coverage. Confirm placement to buy. A sprinkler grows up to 2 tiles per second within 6 tiles, a rotary sprinkler grows 4 within 12 and a seed spreader grows 7 within 5. Only cleared, collected tiles in range can regrow. Tap equipment to move it for free or sell it for 75%. Old planters, irrigators and seed hoppers are refunded once at full price. Free arms preserve connected branches.

## Harvest

Lawn clippings land in green piles, reeds in golden sheaves and brambles in red tangles. The minimap and bins use the same colors. Helpers have their own bins of 40 or 80 clippings.

Fit a rear rake for a wider pickup path, a catcher chute close to a cutter for immediate collection, or a powered vacuum for long reach. Starter, industrial and tractor bins hold 60, 120 and 220 clippings respectively. Hoppers add 40 slots each, doubled when touching a baler. Helpers with a control unit can focus on collection. Loose grass and cargo persist in saves. Previously paid grass stays paid.

## Workshop

Every chassis has an unlimited grid. Drag empty space to pan and use the wheel or zoom buttons to change scale. Fit all restores automatic framing. Retired extensions are fully refunded and mounted extensions become free steel arms. Select a part and tap a free edge or a bare arm. Steel arms, reinforced arms, telescopic arms and rotating joints each support one part on top. Tap a stack to select the upper part, then tap again to select the arm. Drag to reposition, click to select and press R to rotate. Each placement uses a spare or buys one. Removing a part stores it and any detached branches. Select a mounted part or an owned spare and press Sell for 75% of its price, rounded down. Detached branches go to storage. Undo restores the previous edit while in the builder. The center deck always works. Each tool works on tiles whose centers lie inside its rotating rectangle. The rake spans five tiles in a single row. Rotate it to sweep a column. Fit all zooms out to show the entire model. Attachments can overlap visually, so add arms to space them out. The starter, industrial and tractor chassis travel at 175, 155 and 130 units per second before equipment modifiers. Moving joints use a breadth-first attachment tree, so keep their downstream parts separate from other supports.

* Fit a GPS receiver from Support for 1,800 coins. Choose All weeds, Lawn, Reeds or Brambles above the grid for each robot. GPS filters cutting and aiming independently of the control unit. Robots can collect any loose clippings and sell partial loads when their target runs out. Expand once for reeds and twice in one direction for brambles. Blueprints include the GPS setting.
* Try a steel arm and a rotary blade on each side. Mount a rotating joint between an arm and the chassis to sweep an arc. Telescopic arms extend along the arrow.
* Attach a tank to the front, then a flamethrower ahead of it. Jets fire in automatic bursts. Edge-adjacent tanks, pipes, splitters and jets form fuel networks. One tank feeds a six-tile jet. Two tanks extend it to ten tiles. Two jets sharing one tank reach four tiles each. Fuel regenerates. Pair oil with fire, or frost with a saw.
* Workshop speed loss compares the fitted machine with its unloaded speed, including engine and drive bonuses. Tool cycle loss assumes the machine runs on its own sustained supply. Batteries and shared power can temporarily reduce this loss.
* Power travels across the entire connected frame. Underpowered tools skip cycles. Generators share surplus with nearby machines. Batteries store spare power and capacitors boost tool output periodically. Heat can temporarily stop tools. Cooling units work on adjacent cells. More mass slows the machine, especially past its load rating.
* Buy helpers or a larger Scout replacement in Fleet. Control units enable custom robot behavior and automatic aiming. The mower fleet limit is 32 machines including the starting robot.
* Buy up to 32 independent couriers in Drones for 9,200 coins each. They collect whole bins from any robot at half capacity or after five seconds with cargo. Only the hut pays. Rotors improve speed, winches extend pickup range and racks allow extra stops per trip. These upgrades apply to all couriers. Cargo in transit is saved. Prestige resets couriers and their upgrades.
* Old deployed bays become couriers. Spare bays are refunded, mounted drone hardware returns to storage, and old drone plans convert to robot plans. Free arms replace bays where needed to maintain connections.
* Save up to 50 named, single-machine blueprints. Apply on matching chassis, paying for missing parts. Prestige grants one research star per 2,500 clippings sold, plus credit for past completed fields. You keep plans, settings and research, and restart without coins, land expansions, parts or helpers. Full reset also wipes research and plans.

Local saves and JSON exports include builds. Saves from versions 0.1–0.5 retain field progress and refund their upgrades using the previous release prices. On first migration, any loose grass outside the starter plot or under the hut goes into the bin at its old value. Transient heat, fuel, projectiles, and helper positions reset on field load. No offline income.

## Development

Serve the repository root with `python3 -m http.server 8000`. Run `npm test` with Node 20+. GitHub Pages serves main from the root, without a build step.

The parts catalog, geometry, attachment graph, pose, network and refit logic live in src/parts.js. The workshop and field share src/art.js. src/simulation.js handles tools, robot behavior and resources. Save migration and rewards live in src/state.js. Keep release query strings in sync with package.json.
