import { PLUGIN } from '../../links.ts';
import { BugDemo } from '../../stages/BugDemo.tsx';
import { SpringDemo } from '../../stages/SpringDemo.tsx';
import { ToastStage } from '../../stages/ToastStage.tsx';
import { Case, Code, Part } from '../Case.tsx';

const PATCH = `const patch = replacePatch(host, 'component', (args) => {
  const props = args[0];
  if (props?.location !== POPUP_LOCATION) return callOriginal;
  const achievement = achievementFromProps(props);
  if (!achievement) return callOriginal;
  return createElement(ErrorBoundary, {key},
    createElement(AchievementToast, {
      achievement,
      settings: getCurrentSettings(),
    }));
});
return () => patch.unpatch();`;

const SAVE = `merged = _fill(DEFAULT_SETTINGS, {**_stored_settings(), **known})
try:
    with open(temp_file, "w", encoding="utf-8") as f:
        json.dump(merged, f, indent=2, allow_nan=False)
    # Swapped in whole, so a failed or interrupted write never truncates it.
    os.replace(temp_file, SETTINGS_FILE)
except (OSError, TypeError, ValueError) as error:
    ...
    return False

def test_interrupted_write_keeps_the_old_file(self):
    run(self.plugin.save_settings({"duration": 9000}))
    with mock.patch.object(main.os, "replace", side_effect=OSError("disk full")):
        self.assertFalse(run(self.plugin.save_settings({"duration": 4000})))
    self.assertEqual(run(self.plugin.get_settings())["duration"], 9000)`;

export function AchievementCustomizerPage() {
  return (
    <Case slug="achievement-customizer" stage={ToastStage}
      lead="A Steam Deck has no setting for how its achievement pop-ups look. Changing them means replacing one piece of a closed-source app while it runs, and leaving everything around that piece alone."
      links={<><a href={PLUGIN.source}>Source on GitHub</a> <a href={PLUGIN.article}>PC Gamer’s article</a> <a href={PLUGIN.second}>GAMES.GG’s article</a></>}>
      <Part title="Replacing one piece of a running app" side={<>
        <ol className="path">
          <li><b>Steam has something to announce</b>A message, a download, an achievement</li>
          <li><b>The plugin checks what it is</b>Anything but an achievement goes back to Steam untouched</li>
          <li><b>The player’s own pop-up appears</b>With the look, sound and timing they chose</li>
        </ol>
        <ul className="sources"><li><a href={PLUGIN.steamPatch}>The code that patches Steam</a></li><li><a href={PLUGIN.classNames}>The class name lookup</a></li></ul>
      </>}>
        <p>Steam’s interface is built with React, and Decky Loader lets a plugin run inside it. This one puts itself in front of the component that draws notifications. Achievements get the player’s design, and every other notification goes back to Steam as it came.</p>
        <p>Steam is closed source and updates without notice, so the plugin takes nothing for granted. Everything that touches Steam’s internals sits in one file, and each access is checked before it’s used. If a piece is missing after an update, the plugin steps aside and Steam’s own pop-up appears.</p>
        <p>Even the CSS class names change from build to build. The plugin looks them up by what they mean, while Steam is running.</p>
      </Part>
      <Code from={<>The patch, shortened. Decky keeps a handle on Steam’s notification renderer, <code>host</code>. <code>callOriginal</code> hands a notification back to Steam, and turning the plugin off calls <code>unpatch</code>.</>}>{PATCH}</Code>
      <Part title="The version I threw away" side={<ul className="sources"><li><a href={PLUGIN.rewrite}>The commit that replaced it</a></li></ul>}>
        <p>The first version dressed Steam’s pop-up from outside. Steam draws it in a small window of its own, so every three seconds the plugin put its styles into every window that might be the right one, and it sent a second pop-up for each unlock.</p>
        <p>Pop-ups were cut off at the edge of that window and arrived twice. Once the number in the window’s name went past nine, they weren’t styled at all.</p>
        <p>In September I rewrote it to draw inside Steam instead. One component now serves the game, the preview and the test button, so all three always match.</p>
      </Part>
      <Part title="Knowing which unlock finishes the game" side={<ul className="sources"><li><a href={PLUGIN.completion}>The code that keeps track</a></li></ul>}>
        <p>The last achievement in a game earns a platinum trophy, so the plugin has to know it’s the last one before the pop-up is drawn. Steam takes between 90 and 350 milliseconds to return a game’s achievement list, which is too late for a pop-up.</p>
        <p>So the list is loaded when the game starts, and every unlock crosses one off. When nothing is left, the pop-up turns platinum.</p>
      </Part>
      <Part title="Springs without a script" side={<ul className="sources"><li><a href={PLUGIN.springs}>The spring solver</a></li></ul>}>
        <p>The pop-ups move on springs. A spring usually needs a script on every frame, and here a game is running at the same time. A damped spring also has an exact solution, so the plugin works out the whole movement once, samples it at 48 points and hands the result to CSS. From then on the browser moves the card by itself.</p>
        <p>The demo below runs the same solver.</p>
      </Part>
      <SpringDemo />
      <Part title="A picture that fails halfway through a turn" side={<ul className="sources"><li><a href={PLUGIN.imageSwap}>The code that swaps the picture</a></li></ul>}>
        <p>When an achievement unlocks, its picture turns around to show a trophy. That takes 0.7 seconds. If the picture failed to load in that time, a badge took its place and the turn started over.</p>
        <p>The turn was attached to the picture, so replacing the picture replaced the animation too. I moved it to a wrapper around the picture. Now a badge can take over in the middle of a turn and nothing starts again.</p>
      </Part>
      <BugDemo />
      <Part title="A window one pixel wide" side={<ul className="sources"><li><a href={PLUGIN.windowFix}>The code that waits for the window</a></li></ul>}>
        <p>Steam’s first pop-up after a restart can open in a window one pixel wide, with an animation clock that then jumps ahead. The animation could be over before anyone saw it.</p>
        <p>The plugin waits until the window has its real size, then plays from the beginning.</p>
      </Part>
      <Part title="Settings that survive an update" side={<ul className="sources"><li><a href={PLUGIN.save}>The code that saves</a></li><li><a href={PLUGIN.saveTests}>Its tests</a></li></ul>}>
        <p>After an update, Decky can keep an older copy of the plugin’s interface running. That copy doesn’t know about newer settings, and when it saved, they were wiped, presets included. Now a save is merged into the stored file, and whatever it leaves out keeps its value.</p>
        <p>The file is never changed in place. The new settings are written next to it and replace it in a single step. If that fails, the old file stays as it was. A bad value costs only its own group of settings or its own preset, not the whole file.</p>
      </Part>
      <Code from="From main.py and its tests, shortened. The test makes the swap fail as if the disk were full, then checks that the old settings still load.">{SAVE}</Code>
      <Part title="What shipped" side={<>
        <dl className="numbers">
          <div><dt>downloads of five releases, October 19 to December 23, 2026</dt><dd>3,198</dd></div>
          <div><dt>presets, plus an editor for making your own</dt><dd>13</dd></div>
        </dl>
        <ul className="sources"><li><a href={PLUGIN.releases}>All releases</a></li><li><a href={PLUGIN.tests}>The tests</a></li></ul>
      </>}>
        <p>Players can pick a preset or open a full-screen editor, drag and pinch each part into place, add their own pictures and sounds, and save the result.</p>
        <p>PC Gamer and GAMES.GG covered it the day after the first release. It isn’t in Decky’s plugin store yet, so everyone who has it installed it by hand. The download count includes people who came back for an update.</p>
        <p>One test feeds the plugin 5,000 random settings files and checks that cleaning them a second time changes nothing.</p>
      </Part>
    </Case>
  );
}
