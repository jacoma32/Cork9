# Cork9

A free 3D freeski and snowboard park game that runs in your browser. Pick a park, ride the gondola up, then drop in and hit kickers, rails, boxes and table drops for spins, flips, corks, grabs and rail slides.

## Play

Open `index.html` through any static web server, or turn on GitHub Pages for this repo (Settings → Pages → Deploy from branch → `main` / root). No build step: it's plain ES modules with Three.js loaded from a CDN.

To run it locally:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Features

- **Accounts**: sign up / sign in (username or email + password, with show-password) or Continue with Google. Each account keeps its own coins, gear, colors, settings, scores and ghosts.
- **Shop** with real-brand skis, snowboards, jackets, pants, helmets and goggles. Every item boosts stats (speed, pop, spin, flip, stability, grind): the more it costs, the more it helps. Earn coins by finishing runs.
- **9 long courses** (1.2–4.5 km) that wind down the mountain on stepped terrain, with jumps and rails turned to follow each bend: Birch Yard, Ironpeak Line, Frostfall Ridge, Copper Canyon, Aurora Basin (night), Titan Big Air, **Lindenhof Village** (a street run between chalets), **Pinewood Rails** (30 rails and boxes through the trees) and **Glacier Pass** (4.5 km, four XXLs)
- **Big, Cork7-style jumps**: S to XXL kickers with steep in-runs and long, steep stepped landings: 6–20 m above the lip and 3–7 s of hang time, taken at 55–95 mph. Charge your pop for faster spins; hold Z to chill.
- **Cork7-style scoring**: 360 = 2,000, 720 = 8,000, 1080 = 18,000, +15% per inversion, air time and height points, grab and switch multipliers, repeats pay less, rails pay 1,000 a second
- **Rider models** in two-tone shells with cargo pants, helmet stripe and coloured goggle strap, with shaped skis and boards that show each item's graphic, arms that reach for real grabs, tucks, spin wind-up and trick trails
- **Settings**: account, camera distance, km/h or mph, flip keys, ghost, control hints, graphics quality, shadows, trails, camera shake, sound and volume

- **Skis or snowboard**, with their own grab names and rail tricks
- **Physics-based trick system**: spin and flip freely in the air. Tricks are named from what you actually do: 360s, backflips, Cork 720, Double Cork 1080, Rodeo 540, Misty 720 and more, plus switch takeoffs and grabs (Mute, Safety, Japan / Indy, Melon, Method)
- **Rails and boxes**: 50-50s, boardslides and rail slides, scored by distance
- **Landings matter**: land lined up with your speed (forwards or switch) or you bail
- **Combos**: chain tricks within 3 seconds for up to ×5
- **Gondola ride-up** intro (press F to skip)
- **Locker**: rider name, jacket, pants, helmet, goggles and gear colours
- **Replays** with a film camera or chase camera, plus slow motion
- **Ghost racing** against your best run on each park
- **Local leaderboard** of your best runs per park and sport
- Keyboard, gamepad and touch controls

## Turning on Google sign-in

"Continue with Google" needs a free Google OAuth Client ID:

1. Go to [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services → Credentials.
2. Create credentials → OAuth client ID → Web application.
3. Under **Authorized JavaScript origins** add `https://jacoma32.github.io` (and `http://localhost:8000` for local testing).
4. Paste the Client ID into `js/config.js`.

Accounts are saved in the player's browser, so they stay on that device.

## Controls

The control bar at the bottom of the screen changes with what you're doing (snow, butter, air, rail). Press `H` to hide it.

| On the snow | In the air | On rails |
| --- | --- | --- |
| `A` `D` carve (turns widen with speed) | `A` `D` spin | `A` `D` balance |
| `W` tuck (skate when slow) | `W` / `S` front / back flip | `Q` / `E` nose / tail press |
| `S` brake (snowplough) | `Q` / `E` roll: cork or side flip | `X` swap stance |
| `Shift` skid, `Shift`+`A`/`D` hockey stop | `J` `K` `L` `U` `I` `O` six grabs | `Space` pop off (+`A`/`D` = 270 out) |
| `Space` hold & release to pop, `A`/`D` to pre-wind | two grab keys = double grab | |
| `Q` / `E` nose / tail butter, pop out for a nollie | `Shift` tweak / shifty | |

`R` restart · `C` camera · `Esc` pause · `F` skip gondola. Gamepad and touch are supported too.

### Physics

Courses are steep and fast: cruising is 55–80 mph and a full tuck tops out at 110 mph. Speeds come from real numbers: a 75 kg rider, aerodynamic drag for standing / crouched / tucked positions, waxed-base snow friction and skidding friction. Carved turns follow the ski's sidecut but can't pull more than about 1.6 g, so turns get wider at speed; skids and hockey stops scrub speed fast. Landings absorb speed, and flat landings or landing while still grabbing will take you out. Options in Settings: landing assist and realistic air control.

## Code layout

- `js/main.js`: game states, menus, HUD, camera, replay and ghost
- `js/player.js`: rider physics, tricks, rails, landings and scoring
- `js/world.js`: terrain, kickers, rails, trees, gondola and scenery
- `js/parks.js`: park layouts (easy to add your own)
- `js/shop.js`: the gear catalog and stat boosts
- `js/auth.js`, `js/config.js`: accounts and Google sign-in
- `js/sky.js`, `js/nature.js`: sky, clouds, aurora, trees and rocks
- `js/rider.js`: the rider model and poses
- `js/input.js`, `js/audio.js`, `js/store.js`: controls, sound and saved data

Inspired by browser freeski games like Cork7. Cork9 is an independent project.
