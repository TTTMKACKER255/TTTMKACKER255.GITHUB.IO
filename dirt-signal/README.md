# Dirt Signal

A side-on dirt-bike and BMX stunt game for GitHub Pages. Pick a trail, build speed, throw a trick and bring both wheels back to the dirt. The same modular bike appears in the garage and on the course.

[Play Dirt Signal](https://tttmkacker255.github.io/dirt-signal/)

## Game directory

```text
dirt-signal/
├── README.md
├── index.html
├── style.css
├── js/
│   ├── main.js
│   ├── physics.js
│   ├── levels.js
│   └── shopAndLocker.js
└── assets/
    ├── art/
    │   ├── dirt-trails.webp
    │   ├── start-gate.webp
    │   ├── signal-helmet.webp
    │   ├── reward-coins.webp
    │   ├── racewear-glacier.webp
    │   ├── racewear-sage.webp
    │   └── trail-kit.glb
    ├── fonts/
    │   ├── barlow-condensed-800-italic.woff2
    │   └── OFL.txt
    └── models/
        ├── frames/
        │   └── .gitkeep
        ├── wheels/
        │   └── .gitkeep
        ├── bars/
        │   └── .gitkeep
        ├── riders/
        │   ├── rider_default.glb
        │   └── .gitkeep
        └── environment/
            └── .gitkeep
```

## Run locally

From the `dirt-signal/` directory containing `index.html`, run the local server.

```sh
python -m http.server 8000
```

Open `http://localhost:8000/`. The first load needs an internet connection for the pinned Three.js and Cannon-es ES modules. A modern browser with WebGL 2 and hardware acceleration gives the best results. The illustrated menu and controls support touch as well as mouse and keyboard.

## Deploy to GitHub Pages

This site publishes the root of the `main` branch. The game entry point is `dirt-signal/index.html`. Commit updates inside `dirt-signal/` to publish them at the play link above. All asset and module paths are relative to the game.

[GitHub Pages publishing instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Controls

| Action | Keyboard |
| --- | --- |
| Accelerate or pedal | W / ↑ |
| Brake, then reverse | S / ↓ |
| Lean back / lean forward | A / D or ← / → |
| Bunny hop | Space |
| Tailwhip / Barspin / Superman / No-Hander | 1 / 2 / 3 / 4 while airborne |
| Pause / resume | Esc / P |
| Rotate the garage turntable | Drag or the two rotate buttons |

A jump is edge-triggered. Release Space before hopping again. A completed trick stays pending until you land cleanly. You can link several tricks on the same jump; get the bike back under you before touchdown. A full rotation also scores. Finishing a trail at or above its target stamps it complete. All five Dirt Trails stamps unlock Forest Ridge. Replaying a trail still earns coins.

A crash discards the current airborne combo. Earlier clean landings still pay out at the run result, at **one coin per ten banked points**, rounded down. Restarting or leaving an unfinished run forfeits that run. Coins, owned equipment, equipped parts, personal bests and clears are saved under `dirt-signal.save.v1` in this browser for this site.

## Lobby and rider

**Play** launches the displayed trail. **Change trail** opens the course picker and the two chapter buttons. The rider card opens the equipped outfit in the Locker. The featured helmet opens its 3D preview in the Item Shop.

The seven daily rewards pay 10, 15, 20, 25, 30, 40 and 60 coins. Click the highlighted card to collect it. The next claim opens at midnight UTC. Missing a day preserves the next reward. After Day 7, the next eligible day starts a new cycle. Existing coins, trail records and purchased equipment use the same browser save.

The Ember Exo outfit uses a 17-joint skinned human mesh with a dyed number 27 jersey, fitted trousers, gloves and trail boots. The shoulder plates, elbow and knee hinges and overlapping spine plates move with the skeleton. The legs follow the rotating cranks. The Locker previews the same gear and material finishes used on the trail.

Human topology and source skin weights are adapted from the MakeHuman **hm08** core assets, released under CC0. The riding pose, racewear, graphics, exoskeleton and helmet were authored for Dirt Signal.

[MakeHuman core asset licensing](https://static.makehumancommunity.org/about/license.html) · [Source human mesh](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj)

## Meshy GLB drop-in checklist

The game ships with an original, fully 3D trail kit for missing art. Its wheel, frame, bars, articulated rider, pine and oak are authored meshes stored in a GLB. It also includes alternate bike silhouettes and equipment. A skinned race rider ships at `assets/models/riders/rider_default.glb`. Drop alternative production exports into the paths below. Each supplied part independently replaces its matching built-in asset on reload. The Meshy previews themselves are separate from the shipped trail kit.

| Exact path | Meshy generation prompt |
| --- | --- |
| `assets/models/frames/frame_bmx.glb` | Stylized 3D dirt jumper BMX bicycle frame only, no wheels, no handlebars, metallic matte finish, clean topology, side profile aligned along X-axis, PBR textures |
| `assets/models/wheels/wheel_knobby.glb` | 3D off-road knobby dirt bike wheel and tire with spokes and brake disc, centered at origin (0,0,0) for spinning on Z-axis, isolated object, PBR textures |
| `assets/models/bars/bars_riser.glb` | 3D BMX riser handlebars with rubber grips and stem clamp, centered at stem pivot point for 360 barspin rotation, isolated object, PBR textures |
| `assets/models/riders/rider_default.glb` | Stylized 3D extreme sports BMX rider character in helmet, hoodie, and sneakers, riding stance pose, separated limbs for animation, PBR textures |
| `assets/models/environment/pine_tree.glb` | Stylized 3D lush pine tree with detailed bark and foliage clusters, grounded at origin, game-ready PBR textures |

1. Use metres. Export self-contained glTF 2.0 binary, Y up, +X forward and +Z toward the side camera. Apply object scale and rotation. Embed textures. Use standard PBR materials and ordinary geometry; the shipped loader also supports Meshopt compression.
2. Model the fork, saddle and crankset with the frame. Keep both wheels and the bars separate. Name the fork sub-mesh `steeringFork` to keep it with the front wheel during barspins and tailwhips. Add the following **empty nodes** to the frame in Blender or another DCC. Meshy text generation alone does not guarantee named sockets. Identity rotation at the pivots gives the standard wheel and steering axes.

   | Frame socket | Starter position (x, y, z), metres | Purpose |
   | --- | --- | --- |
   | `frontWheelSocket` | (0.66, −0.18, 0) | Front axle |
   | `rearWheelSocket` | (−0.66, −0.18, 0) | Rear axle |
   | `handlebarSocket` | (0.48, 0.47, 0) | Stem / steering axis |
   | `riderSocket` | (−0.17, 0.40, 0) | Rider pelvis |

3. Author a wheel of 0.34 m radius around its local origin, axle along Z. Put the handlebar origin at its stem, with grip width along Z. Keep axle centres and rider height close to the starter dimensions for faithful ground contact. The physics reads the equipped frame's axle coordinates.
4. Set the rider origin at the pelvis in a seated attack posture. For trick animation, supply glTF clips named `Superman` and `NoHander`, or shoulder joints named `armL` and `armR`, optionally with `forearmL` and `forearmR`. Upper leg nodes `thighL` and `thighR` can animate pedalling. The shipped race kit uses skinned bones. The optional frame node `crankSet` can carry `pedalR` and `pedalL` platforms. Assign material names `Jersey`, `Helmet`, `Paint` and `Sidewall` to enable gear and finish changes on imported models.
5. Put the pine pivot at the base and author it about 5 m tall. An optional `assets/models/environment/oak_tree.glb` overrides the built-in oak. Alternate frame, wheel, bar and gear filenames are listed in the equipment catalogue in `js/shopAndLocker.js`.
6. Test in the Locker and rotate the turntable. Check both axle centres, stem alignment and rider position. On the trail, test a barspin, a tailwhip and a landing. A missing individual socket uses its starter position; malformed supplied files display a loading error so you can correct the export. A 404 for an absent optional asset is expected in developer tools.

## Project map

| File | Responsibility |
| --- | --- |
| `js/main.js` | Menu, HUD, trail rendering, wind, lighting, tracking camera, input, audio and game loop |
| `js/physics.js` | Fixed-step Cannon-es chassis, two spring tyre contacts, traction, pitch, tricks, landings and crashes |
| `js/levels.js` | Eight authored spline courses, deterministic sampling, gap intervals, score targets and chapter access |
| `js/shopAndLocker.js` | Inventory, run settlement, browser save, model cache, socket assembly and trick rig |

The display font is Barlow Condensed by Jeremy Tribby, distributed under the SIL Open Font License in `assets/fonts/OFL.txt`.
