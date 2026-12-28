# Hector Mendez-Garcia, portfolio

A short home page for recruiters, and one page per project for engineers. Built with React, [React Three Fiber](https://github.com/pmndrs/react-three-fiber), TypeScript and Vite.

## Run it

You need Node 22.12 or newer.

```
npm install
npm run dev       # http://localhost:5173
npm test          # the knight's files, the demos, and every link on every page
npm run build     # type-checks, then writes one ready-to-read HTML file per page to dist/
npm run single    # packs everything into Hector-Portfolio-Single.html, for sending or opening offline
npm run objects   # cuts the models in scripts/objects/models/ into grains for the opening
```

## Where things are

| Path | What it does |
| --- | --- |
| `src/work.tsx` | Names, headline figures, summaries and order of the projects. Start here to change copy on the home page. |
| `src/pages/` | The home page, with a file for each part of it (`Opening`, `About`, `Experience`, `More`, `Shelf`), and one file per project in `pages/work/`. |
| `src/links.ts` | Email, GitHub, LinkedIn, résumé and source links. |
| `src/swarm/` | The knight made of grains. See below. |
| `scripts/objects/` | Carves 3D models and turns them into grains. |
| `src/stages/` | The live pieces: field viewer, plugin themes, springs, the Commit Grove film and year, deer, listing, spectrum, phone clocks, fault search, parachute. |
| `film/` | The shots of the Commit Grove film, and the scripts that film and cut it. See below. |
| `src/router.tsx` | A small router. Each page is a real HTML file, so links work before scripts run. |
| `public/files/` | Résumé, papers and posters. Replace a PDF and keep its name. |
| `public/media/hector.webp`, `hector-wide.webp`, `at-the-lab.webp` | My photos. The wide one is for phones. In the last one my lab badge is blurred, so keep it that way in a new version. |
| `src/stages/Wireframes.tsx` | My Figma wireframes for the lab, redrawn without its names. |

Three files are ports of code from the projects themselves: `spring.ts` from the plugin (`src/motion.ts`), `needs.ts` from Commit Grove (`choose_grazer()` in `game/world/wildlife/mind.gd`), and `smarthome.ts` from the CS 423 project, with its seventeen monitors and its search. If the originals change, change these too, because the pages say they match. A test compares every result of the search with the table in the report.

To add a project, add an entry to `src/work.tsx`, a page in `src/pages/work/`, and a line in `PAGES` in `src/App.tsx`. The tests fail if a link points nowhere.

## How the opening works

The knight is about 55,000 grains. They climb on three arms that wind around it, and build it from its foot to its ears. The pointer stirs the air in front of them, the air carries the grains along, and then they find their way back. The faster a grain goes, the brighter it glows.

1. `scripts/objects/` prepares the model once, on your computer. `sculpt.ts` measures how far every point in space is from the model's surface, and `knight.ts` carves into that: the locks of the mane, each of its own length and curl, the eye, the nostrils, the jaw and the grooves of the lathe. `cut.ts` turns the result into grains, and `grid.ts` works out how much light each one gets by sending out rays and counting the ones that escape.
2. `src/swarm/pack.ts` stores all that in about 145 KB: the steps between neighboring grains, two parts of each normal, and a palette. Then gzip.
3. `Air` in `flight.ts` is a small fluid simulation, about 140 by 90 cells on a laptop. In each step the air moves itself along, goes with the pointer, and evens out its pressure so it flows around instead of piling up. That's the method from Jos Stam's paper "Stable Fluids". It runs on the graphics card, like everything after it.
4. `Flight` keeps the place, speed and glow of every grain in two pictures, one pixel per grain. Each step reads one pair and draws the next. The step itself is `GRAIN_FRAGMENT` in `shaders.ts`: the air carries the grain, a damped spring pulls it home, and small swirls keep neighbors from moving as one. Those swirls are the Arnold, Beltrami and Childress flow.
5. `CUBE_VERTEX` draws all grains in one call, as small cubes. Only three sides of a cube can ever face you, so only three are sent, and each grain mirrors them to fit its angle. `HAZE_VERTEX` adds a soft light around the ones that glow. That light is drawn at a third of the size and laid over the rest, which looks the same and costs a ninth. `SHADE_VERTEX` puts the knight's shadow on the ground.

A click presses the knight down for a moment. Then a burst runs through it from where it was touched, and the grains circle around it on their way back. Scrolling away lets the wind take them. The knight follows the page more slowly than the text, so it comes apart in plain sight. Grains in the air fade out before they cross any text. Until somebody touches it, a breath of wind takes a few grains off the mane now and then, at most four times. Nothing is calculated while the knight stands still or is off screen.

On a slow graphics card the opening gives up detail in three steps: first it draws at the screen's plain resolution, then without the soft light and with a coarser air, then below the screen's resolution. If the grains take more than a second and a half to load, a picture stands in for them, and they take its place without building it up again.

## Add your own object

1. In Blender, give each part a material with a base color. Pictures and textures are ignored.
2. Export it as `scripts/objects/models/<name>.glb`, with compression off.
3. Add a line to `THINGS` in `src/swarm/things.ts`: its name, what it is for screen readers, and how it's turned.
4. Run `npm run objects`.

The first object in `THINGS` also needs two pictures for browsers that can't draw it: `public/media/objects/<name>.webp`, seen from the front, and `<name>-right.webp`, seen the way it looks on a laptop, where it stands to the right of the middle. Both are 900 by 1080 on a transparent background.

With more than one object, each click throws the current one up and the same grains come down as the next.

## The network behind the listing

The listing on the function starts page comes from the paper's own files: `binaries/gcc-64-O2-lua-lua` from the test set, scored by `models/E2b_real_fix.pt` with `predict.py`. To show another stretch of code, run `python predict.py binaries/gcc-64-O2-lua-lua --at <address>` in that project and copy the lines into `LISTING` in `src/stages/listing.ts`.

## The Commit Grove film

`public/media/commit-grove.mp4` is the film in 1080p. `commit-grove-small.mp4` is the same in 540p, for phones and for the one-file build. Both are filmed in the game itself, at commit `37f9cd8`.

`film/film.gd` runs the valley at a fixed 30 steps a second and with a fixed seed, so the same plan always gives the same take. `film/shots.json` is that plan. `film/edit.py` adds the captions, the day counter and the cards with the animals' needs, and joins the shots.

To film a newer version you need Godot 4.7, ffmpeg, and Python with `numpy`, `opencv-python`, `pillow` and `cairocffi`. Film every shot in `shots.json` into one folder, then cut them:

```
godot --path <Commit-Grove>/game --fixed-fps 30 --script <this folder>/film/film.gd -- <this folder>/film/shots.json bear <shots>
python film/edit.py film <shots> <output folder>
```

Add `stills` to the first command to get three pictures of a shot instead of all of it. If the length of a shot changes, `python film/edit.py times` prints the new times for `CHAPTERS` in `src/stages/GroveFilm.tsx`.

## Without WebGL, motion or scripts

Every page is readable as plain HTML. Without WebGL the opening and the viewer show a still picture. With reduced motion switched on, the opening does the same, and nothing moves by itself.

## Put it online with GitHub Pages

1. On GitHub, create an empty public repository named `Hector2242.github.io`. The site then gets that as its address.
2. Push this folder to its `main` branch with Git. The website of GitHub can't take the film, because it's too large for an upload in the browser.
3. In the repository, open Settings, then Pages, and set Source to GitHub Actions.
4. Open Actions, choose "Test and deploy" and press "Run workflow". The first run fails if it started before step 3.

From then on every push runs the tests and publishes the site. The workflow is `.github/workflows/deploy.yml`.

## Credits

- [React Three Fiber](https://github.com/pmndrs/react-three-fiber) by Poimandres, and [three.js](https://threejs.org), both MIT.
- The knight comes from [A Beautiful Game](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ABeautifulGame), © 2020 Academy Software Foundation (MaterialX Project) and © 2022 Ed Mackey, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It was carved further, cut into grains and painted for this site. Keep this credit and the one in the footer.
- The way it comes apart near the pointer was inspired by [igloo.inc](https://www.igloo.inc/), and the glow at the bottom of each page by [shadergradient](https://github.com/ruucm/shadergradient) by ruucm. No code was copied from either.
- [Familjen Grotesk](https://github.com/Familjen-Sthlm/Familjen-Grotesk) and [Monaspace Neon](https://monaspace.githubnext.com) under the SIL Open Font License.
- The listing is a piece of the [Lua](https://www.lua.org) interpreter, MIT.
- Commit Grove adapts models by Márcio Meireles, Oxygen3D and Atlas (CC BY 4.0), Poly by Google and Quaternius. The film names them in its last picture, and the full list is in its own repository. Keep both.
