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
- **6 parks**, including Copper Canyon (sunset slopestyle), Aurora Basin (night session under the northern lights) and Titan Big Air (four XXL kickers)
- **Bigger jumps**: S to XXL kickers, up to about 3 seconds of hang time
- **New rider models** with shaped skis and boards that show each item's graphic, arms that reach for real grabs, tucks, spin wind-up and trick trails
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

| On the snow | In the air |
| --- | --- |
| `A` `D` / arrows: turn | `A` `D`: spin |
| `W`: tuck | `W` / `S`: front flip / back flip |
| `S`: brake | Spin + flip together: corks, rodeos, mistys |
| `Space`: hold to load, release to pop | `J` `K` `L` (or `1` `2` `3`): grabs |

`Space` pops you off a rail. `R` restarts, `C` changes the camera, `Esc` pauses.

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
