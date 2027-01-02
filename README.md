# Runner

It is 8:59:30 and work starts at nine. An endless commute in ink and orange, for the browser.

![Eighteen moments from the game: the title, brushing her teeth, jumping down the stairwell, running over parked cars in the street, a bike, over the roofs of the traffic, the station, the train, across the desks in the office, pulling a bicycle out from among the others, shooting out of the hatch in the roof of a bus, crossing the square in front of the office with the shade at her heels, pushing the day's paper up a hill, walking home under houses that lean over to look, a cat with its paw on her cheek, rain, snow, and arriving late](docs/shots.jpg)

The look, the pace and the story come from [this animated short](https://www.youtube.com/watch?v=je7pE4XF3zQ): grey ink-and-wash, one orange hat, quick cuts from one part of the way to the next and drums at 184 beats a minute on the way to work, and less than half that speed once she is there. No footage, drawings or music from it are used: everything here was made for the game.

## Play

**[Play it in your browser](https://richyuen.github.io/Runner/)**, on a computer or a phone. The first visit loads about 4.4 MB before you can start, and another 1.6 MB while you play.

To run it on your own computer you need [Node](https://nodejs.org) 20.19 or newer. The models are already built, so you do not need Blender.

```
npm install
npm run dev
```

Then open http://localhost:5180.

| | Keys | Touch | Gamepad |
|---|---|---|---|
| Jump | ↑, W or space | tap, or swipe up | A, or up |
| Slide | ↓, S or shift | swipe down | B, or down |
| Change lane, where there are any | ← → or A D | swipe sideways | stick or d-pad |
| Pause | P or Esc | button, bottom right | |
| Sound, calm mode | M, C | buttons on the title and pause screens | |

Calm mode takes out the flashes, most of the camera shake and the sweep round her as a leg begins. It starts switched on if your system asks for reduced motion.

## How a run works

- **The clock is your health.** Hitting things costs seconds, and at 9:00:00 the run is over.
- **Little alarm clocks** are worth a quarter of a second each. They also trace the safe way through.
- **Coffee** gives you a few seconds of going straight through everything.
- **Close shaves**, late jumps and bouncing off cars score extra and build your multiplier, up to x9. Getting hit resets it.
- **Each day** is six legs: street, bike, over the roofs of the traffic, station, train, office. Finishing a leg buys time. Every day is faster, gives you less time back, and has its own weather.
- **Between the legs** you see how she gets from one to the next. The bus leaves without her, so she helps herself to somebody's bicycle. She jumps off that and onto a bus, which is stuck like everything else in the street, so she leaves it again by the hatch in the roof. From the last roof she leaps straight down the steps to the metro, slips in as the doors close, runs the last of it up the stairs and across the square, and once she is past all the desks she dives for the time clock. The longest of these takes a little over three seconds on the first day, and less after that. The clock stands still meanwhile, and a tap or any key skips it.
- **The view changes** from leg to leg. On the bike, on the roofs and on the train you are behind her, with three lanes to choose from. The camera comes round from her face as the leg begins, and from then on it stays at one height and never cuts away, whatever she jumps or ducks. The street, the station and the office are seen from the side, as they are in the film, and there the only way is forwards: over things, under them, or along the top. Cars, benches, news-stands, desks and cabinets all bear her weight.
- **Up on the roofs** it also matters what is missing. The whole street below is jammed, and while the buses and lorries bear you, the cars between them are too low to run on. Run off the edge and you hop along from one car to the next, until there is a roof ahead or you step across to one beside you. That costs a second, or nothing if you jumped down on purpose. Where people are crossing the street there is nothing to land on, so jump.
- **The first day** is for finding your feet. It runs slower, leaves more room between things, takes less off the clock for a mistake, and says what to do and when. Until a move has worked, the world waits for you to make it. From the second day on there are no hints, and the rest of the help fades bit by bit.
- **After work** comes the evening: what the day was like, the way home, and who is waiting there. The first time you see all of it, which takes about half a minute. Later evenings are a few scenes long, and never the same two days running. Tap or press space for the next scene, and twice to go straight to the next morning.

There is always a way through. Where there are lanes, the level builder walks a safe route first and then fills in everything around it. From the side, it strings together moves that it has worked out from her speed and the height of her jump.

## Put it online

Every push to `main` is tested, built and published to GitHub Pages by [this workflow](.github/workflows/pages.yml). It takes a minute or two.

To host a copy somewhere else:

```
npm run build
```

That writes about 21 MB of static files to `dist/`. They work from any folder on any web host.

## How it is made

| Where | What |
|---|---|
| `src/game` | rules, the two level builders, camera, zones, cut-scenes |
| `src/render` | the ink look: flat paint, then fine outlines and hatching drawn larger than the screen and shrunk, then speed lines, then paper and grade |
| `src/world` | placing scenery, weather, the colour script |
| `src/actors`, `src/fx` | the runner, her hand, her scarf and bike, the cat; dust, sparks and paper |
| `src/audio` | every sound is computed when the page loads; there are no audio files |
| `src/ui` | everything drawn over the picture |
| `tools/blender` | Python scripts that model, rig and animate everything |
| `public/assets` | the models those scripts produce |

### Changing the models

Everything is generated by headless Blender, so there are no `.blend` files to keep in step.

```
npm run setup:blender      # Windows: fetches a portable Blender 4.5 into .tools/
npm run assets             # rebuild everything
npm run assets -- street   # or just one kit
```

On other systems, install Blender yourself and set `BLENDER` to its path. To remove the portable copy, delete `.tools/`.

If you use a new Chinese character on screen, run `npm run fonts`: the font only carries the characters the game needs.

### Testing

`npm test` checks the types and plays thousands of levels without a browser to check that the safe route really is safe, even after a coffee or a crash. It also lays out the traffic jam a few hundred times to check that every bus, lorry and car in it fits and that nothing stands on thin air. The rest use your installed Chrome or Edge, and need `npm run dev` running:

| Command | What it tells you |
|---|---|
| `node tools/playtest/controls.mjs` | whether every key, swipe, button and menu works, and skipping and pausing in the evening |
| `node tools/playtest/speed.mjs "go&seed=5" 45` | real-time frame rate, and where any hitches are |
| `node tools/playtest/camera.mjs` | whether the camera ever jumps or goes inside something and, from the side, how long you get to see what is coming on a page of any shape |
| `node tools/playtest/links.mjs` | whether what happens between the legs runs smoothly into the next one with her in the picture and clear of the clock, and can be skipped at any moment |
| `node tools/playtest/cat.mjs` | whether the cat moves smoothly, and really rests on her when it is on top of her |
| `node tools/playtest/days.mjs 8 10` | how far players of every standard would get, from perfect to fast asleep |
| `node tools/playtest/hints.mjs` | whether the first day's hints can be trusted: it does what they say and nothing else |
| `node tools/playtest/film.mjs out.jpg "zone=train&day=3&auto" 2 0.5 12` | a contact sheet of any moment |
| `node tools/playtest/fits.mjs` | whether every screen fits and her face stays in view, on pages from a small phone's to a very wide desktop's |
| `node tools/playtest/screens.mjs out/` | pictures of the overlay at desktop and phone sizes |
| `node tools/playtest/listen.mjs out/` | loudness, balance and spectrograms of the music |
| `node tools/playtest/hear.mjs out/ "evening=0" 34` | how loud any stretch of the game is, music and effects together, and what is making the noise |

To jump straight somewhere, add a query to the address: `?zone=office&day=5`, plus `&auto` to have it play itself. `?evening=0` shows the first evening, 1 to 6 the later ones, and `?evening=street paw` just those scenes.

## Credits

- Built with [three.js](https://threejs.org), [Blender](https://www.blender.org) and [Vite](https://vite.dev).
- Lettering: [Anton](https://fonts.google.com/specimen/Anton) and [ZCOOL QingKe HuangYou](https://fonts.google.com/specimen/ZCOOL+QingKe+HuangYou). Signs in the world use Noto Sans CJK. All three are under the SIL Open Font License; the licences for the first two are in `src/ui/fonts`, and are published with the game.
