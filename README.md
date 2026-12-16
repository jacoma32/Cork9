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
- **Online play** (runs on Supabase):
  - **Multiplayer with room codes**: create a room, share the 5-letter code, and up to 8 riders race the same course at the same time. Everyone sees the others as ghosts with name tags, so you can't crash into each other, and live standings show who's ahead.
  - **Ranked**: 1-on-1 matches against a rider near your rating (the search widens the longer you wait) on a random course. The higher score wins Elo rating points. Tiers: Bronze, Silver, Gold, Platinum, Diamond, Legend.
  - **Leaderboards**: top ranked riders, plus the best score on every course for skis and snowboard.
- **Shop** with 79 real-brand skis, snowboards, jackets, pants, helmets, goggles and gloves. Every item boosts stats (speed, pop, spin, flip, stability, grind): the more it costs, the more it helps. Earn coins by finishing runs.
- **12 long courses** (2.3–6.8 km) that bend hard down the mountain between features and run straight through every jump, between snowy shoulders, rock bands and big peaks: Birch Yard, Ironpeak Line, Frostfall Ridge, Copper Canyon, Aurora Basin (night), Titan Big Air, Lindenhof Village (a street run between chalets), Pinewood Rails, Glacier Pass, **Summit Couloir** (a twisting high-alpine gully), **Sunset Slopestyle** (beginner-friendly, golden hour) and **Midnight Express** (a floodlit night speed run). Every course has a picture on its card.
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
- **Ghost of your best run** on each course and sport, raced live while you ride
- **Personal best list** for every course and sport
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

## Online play

Multiplayer, ranked and leaderboards use the free Supabase project set in `js/config.js`. The database has three tables (`players`, `scores`, `match_results`) that anyone can read. All writes go through database functions (`register_player`, `submit_score`, `submit_ranked`) that check a secret stored only on the player's device. Live races use Supabase Realtime: presence shows who's in a room or in the ranked queue, and broadcast carries the start signal, rider positions and finishes. Scores come from the player's own browser, so a determined cheater could fake one; that's fine for a game among friends but worth knowing.

## Code layout

- `js/main.js`: game states, menus, HUD, camera, replay and ghost
- `js/player.js`: rider physics, tricks, rails, landings and scoring
- `js/world.js`: terrain, kickers, rails, trees, gondola and scenery
- `js/parks.js`: park layouts (easy to add your own)
- `js/shop.js`: the gear catalog and stat boosts
- `js/online.js`: online profiles, leaderboards, multiplayer rooms and ranked matchmaking (Supabase database functions + Realtime channels)
- `js/auth.js`, `js/config.js`: accounts, Google sign-in and the Supabase project address
- `img/parks/`: course pictures
- `js/sky.js`, `js/nature.js`: sky, clouds, aurora, trees and rocks
- `js/rider.js`: the rider model and poses
- `js/input.js`, `js/audio.js`, `js/store.js`: controls, sound and saved data

Inspired by browser freeski games like Cork7. Cork9 is an independent project.
