import { useAsset } from '../../asset.ts';
import { GROVE } from '../../links.ts';
import { FilmInWords, GroveFilm } from '../../stages/GroveFilm.tsx';
import { GroveStage } from '../../stages/GroveStage.tsx';
import { NeedsDemo } from '../../stages/NeedsDemo.tsx';
import { Case, Code, Figure, Part } from '../Case.tsx';

const PAGES = `if _page == 0:
    _fetch(_endpoint + "?per_page=1")
else:
    var query := "?sha=%s&author=%s&per_page=%d&page=%d" % [_tip, _author, PAGE_SIZE, _page]
    # Include midnight even if the server treats its timestamp as exclusive.
    var start := Time.get_unix_time_from_datetime_string(_since + "T00:00:00")
    if start > 0:
        query += "&since=" + (Time.get_datetime_string_from_unix_time(start - 1) + "Z").uri_encode()
    _fetch(_endpoint + query)`;

export function CommitGrovePage() {
  const asset = useAsset();
  return (
    <Case slug="commit-grove" stage={GroveFilm}
      lead="Commit Grove is a small ecosystem that lives behind the Windows desktop icons and grows with my commits. It has to count them correctly, survive a crash and stay out of the way of whatever else the computer is doing."
      links={<a href={GROVE.source}>Source on GitHub</a>}>
      <FilmInWords />
      <Part title="How it fits together" side={
        <ol className="path">
          <li><b>The GitHub reader</b>Counts the days with a commit in a public repository</li>
          <li><b>The garden</b>Grows every earned day once, in order</li>
          <li><b>The valley</b>Runs the animals, the water, the weather and the light</li>
          <li><b>The tray app, in C#</b>Holds the window behind the icons, and pauses it</li>
        </ol>
      }>
        <p>The rules of growth know nothing about graphics or files. Each day draws its random numbers from a generator that starts with that day’s number, so earning 30 days at once grows the same garden as earning them one by one, and loading a save changes nothing.</p>
        <p>The valley only shows what the garden says is there. The tray app is a program of its own. It starts the game, restarts it when a display changes, and clears it away again.</p>
      </Part>
      <Part title="One active day, one step">
        <p>Every date with a commit grows the valley by one step. Grass comes on day 1, frogs on day 70, a bear on day 160 and deer on day 200. On day 320, a fawn, a calf and ducklings follow. More commits on the same day bring a breeze or a visitor, and days off cost nothing. The animals’ days are set <a href={GROVE.days}>in one place in the code</a>.</p>
        <p>Below is the game’s preview mode, stepped through 365 active days while the light moves from dawn to evening. Drag the slider to any day.</p>
      </Part>
      <div className="figure"><GroveStage /></div>
      <Part title="Animals that decide for themselves" side={<ul className="sources"><li><a href={GROVE.choice}>The scoring code</a></li><li><a href={GROVE.senses}>What an animal notices</a></li><li><a href={GROVE.alarm}>The herd’s alarm</a></li></ul>}>
        <p>The bear, the elk and the deer have needs that grow with time: food, water, rest, company and curiosity. Every few seconds, an animal that has finished what it was doing scores its options, and the best one wins. The cards in the film show these values while the game runs.</p>
        <p>An animal only knows what it can see, hear or smell from where it stands. A doe notices the bear from up to 9.5 meters, unless a tree or a boulder is in the way, and moves off when it comes within 5.8. When one deer bolts, the others follow a moment later, the nearest first.</p>
      </Part>
      <Figure caption="A moment from the film. The bars are each animal’s needs, and the dots are the routes they have planned. The bear is about to walk around the oak.">
        <img src={asset('media/grove-minds.webp')} width={1920} height={1080} loading="lazy" alt="The valley by day. Cards for a bear, an elk, a buck, a doe and a fawn show what each one is doing and bars for hunger, thirst, fatigue and curiosity." />
      </Figure>
      <Part title="The scores behind a choice">
        <p>The demo below uses the doe’s own formulas. The game also adds up to 0.16 to every score at random and takes 0.22 off whatever she did last, so no two days are alike.</p>
      </Part>
      <NeedsDemo />
      <Part title="Finding a way around the pond" side={<ul className="sources"><li><a href={GROVE.route}>The route planner</a></li></ul>}>
        <p>Before an animal sets off, it plans a route with A* on a grid of the whole valley. There’s one map for each of three body widths, so a fawn fits through gaps that a bear has to walk around. The route is then pulled tight, which removes the corners it doesn’t need.</p>
        <p>The camera on a wallpaper never moves, so the grid also stores how well each spot can be seen from it. When an animal picks a place to graze or sit, it prefers one where no leaves cover its face.</p>
      </Part>
      <div className="figures three">
        <Figure caption="A thunderstorm, lit up by lightning."><img src={asset('media/grove-storm.webp')} width={960} height={540} loading="lazy" alt="The valley under dark clouds and heavy rain, with a bear on its way to the trees." /></Figure>
        <Figure caption="Snow settles, with a pine as the main tree."><img src={asset('media/grove-snow.webp')} width={960} height={540} loading="lazy" alt="The valley under snow. Deer and a bear have left tracks around the dark pond." /></Figure>
        <Figure caption="Day 365 on a clear night, with the white stag."><img src={asset('media/grove-night.webp')} width={960} height={540} loading="lazy" alt="The valley by moonlight, with a white stag, sleeping deer, fireflies and an aurora in the sky." /></Figure>
      </div>
      <Part title="Rings on the water" side={<ul className="sources"><li><a href={GROVE.rings}>The rings on the pond</a></li></ul>}>
        <p>Every paddling foot, rising fish, muzzle and raindrop drops a ring into a small picture of the water’s height. The rings spread and cross in that picture, and the lake’s shader bends its light and reflections by their slope. A swimming duck drops one every few centimeters, and together they form its wake.</p>
      </Part>
      <Part title="Drawing a whole valley" side={<>
        <dl className="numbers">
          <div><dt>draw calls a frame for day 186 in the first version</dt><dd>1,403</dd></div>
          <div><dt>for the same day, once the plants were drawn in batches</dt><dd>52</dd></div>
          <div><dt>for the finished valley on day 365, with a forest, reflections, shadows and every animal, by the engine’s own count at 1080p on December 24, 2026</dt><dd>737</dd></div>
        </dl>
        <ul className="sources"><li><a href={GROVE.measured}>Where the first two were measured</a></li><li><a href={GROVE.light}>The light shader</a></li></ul>
      </>}>
        <p>A draw call is one order to the graphics card, and the first version gave one for every tuft of leaves, blade of grass and rock. Drawing each kind of plant as one batch brought day 186 down from 1,403 orders to 52. It took a third off the processor time, and the graphics card went from 1.7% busy to about 2.5%.</p>
        <p>When the rocks came back as 14 separate shapes, the count went up to 80. So now all 96 rocks are one mesh.</p>
        <p>The look comes from shaders written for the valley. Light falls on a surface in a few even steps, the way a pixel artist would shade it, and the picture is drawn small and scaled up by a whole number, so every pixel stays square.</p>
      </Part>
      <Part title="Counting commits while new ones arrive" side={<ul className="sources"><li><a href={GROVE.github}>The GitHub reader</a></li></ul>}>
        <p>The game reads a public repository’s history a page at a time, with no token. If I pushed between two pages, the list would shift, and a commit could be counted twice or missed.</p>
        <p>So the first request notes the newest commit, and every page after it asks for the history as of that commit. When GitHub says to slow down, the game waits for as long as it’s told.</p>
      </Part>
      <Code from="From github_source.gd. _tip is the newest commit, which the first request reads.">{PAGES}</Code>
      <Part title="Living behind the desktop icons" side={<ul className="sources"><li><a href={GROVE.desktop}>The window it hides in</a></li></ul>}>
        <p>Windows has no official way to put a live window between the wallpaper and the icons. A C# tray app sends Explorer an undocumented message that separates the two, then places the game in the gap.</p>
        <p>Newer versions of Explorer want a layered window there, and the kind of window Godot opens can’t be one. So the app puts up a plain layered window of its own and runs the game inside it. If it can’t find a safe place, it says so and leaves the desktop alone.</p>
      </Part>
      <Part title="Frame pacing and pausing" side={<ul className="sources"><li><a href={GROVE.pace}>The frame pacing</a></li></ul>}>
        <p>A screen can only change its picture on a refresh. On a 144 Hz screen, a limit of 120 frames would leave some pictures up twice as long as others, and that looks like stutter. The game turns every limit into a whole number of refreshes, so each picture stays up equally long. If the computer can’t keep up, it switches to every second refresh and tries again later.</p>
        <p>It stops drawing when an app goes fullscreen, when Windows locks and when the computer sleeps. On battery it’s limited to 30 frames a second, and monitors with the same resolution share one render.</p>
      </Part>
      <Part title="Saves that survive a crash" side={<ul className="sources"><li><a href={GROVE.save}>The save code</a></li></ul>}>
        <p>Progress goes into two files, by turns. Each write is read back before it counts, so if one goes wrong the other still holds the last good state. A file from an unknown version turns saving off, so it can’t be overwritten by mistake.</p>
      </Part>
      <Part title="Tests that watch the animals" side={<ul className="sources"><li><a href={GROVE.valleyTest}>The valley test</a></li><li><a href={GROVE.nightTest}>The night test</a></li><li><a href={GROVE.tests}>All test scripts</a></li></ul>}>
        <p>Fifteen test scripts cover the game, from leap days to taking back a reward when its save fails. One of them lets two valleys run for more than four minutes each and fails if an animal walks through another, goes in circles, does the same thing all day or slides on a planted foot. Another runs a whole night and fails if an animal appears or vanishes anywhere but at its den, roost or hollow.</p>
      </Part>
      <Part title="Models and credits">
        <p>The pines, rocks, ground and pixel art were made for the project, and the goats, ducks, rabbits and birds are built in code. The other trees, the flowers, the salmon, the frogs, the bear and the deer are adapted from models by Márcio Meireles, Oxygen3D, Atlas, Poly by Google, Quaternius and one author I couldn’t identify. <a href={GROVE.credits}>The full credits</a> list every source and change.</p>
        <p>The film’s close-ups use a second camera inside the game. On the desktop the view stays wide.</p>
      </Part>
    </Case>
  );
}
