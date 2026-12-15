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

- **3 parks**: Birch Yard (open session), Ironpeak Line (big kickers in golden light) and Frostfall Ridge (snowy backcountry with table drops and tree glades)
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
- `js/rider.js`: the rider model and poses
- `js/input.js`, `js/audio.js`, `js/store.js`: controls, sound and saved data

Inspired by browser freeski games like Cork7. Cork9 is an independent project.
