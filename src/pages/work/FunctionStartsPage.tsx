import { useAsset } from '../../asset.ts';
import { HANDBOOK } from '../../links.ts';
import { ListingStage } from '../../stages/ListingStage.tsx';
import { Enlarge } from '../../ui/Enlarge.tsx';
import { Case, Code, Part } from '../Case.tsx';

const RESULTS: [name: string, f1: number, note?: string][] = [
  ['One-line rule', 0.573, 'A function starts right after a return or padding'],
  ['Published training samples', 0.542],
  ['Real instruction windows', 0.919],
  ['Alignment fixed as well', 0.934],
];
/** F1 scores of the demo run on 32 more binaries: the rule, the network trained the published way, and ours. */
const MORE: [set: string, rule: number, published: number, ours: number][] = [
  ['All 32', 0.574, 0.387, 0.909], ['Not optimized', 0.858, 0.571, 1], ['-O1', 0.573, 0.436, 0.874], ['-O2', 0.505, 0.265, 0.869], ['-O3', 0.448, 0.235, 0.863],
];
const WINDOW = Array.from({ length: 20 }, (_, i) => i);

const FORWARD = `def forward(self, ids):
    x, _ = self.bilstm(self.embed(ids))
    if not self.fix:  # reproduce the handbook code: backward states in reverse order
        fwd, bwd = x[..., :self.hidden], x[..., self.hidden:]
        x = torch.cat([fwd, bwd.flip(1)], dim=-1)
    x, _ = self.lstm(x)
    return self.linear(x)`;

export function FunctionStartsPage() {
  const asset = useAsset();
  const row = (name: string, flipped = false) => (
    <div><dt>{name}</dt><dd><span className="hidden">{flipped ? 'Instructions 20 to 1' : 'Instructions 1 to 20'}</span>{(flipped ? WINDOW.toReversed() : WINDOW).map((i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}</dd></div>
  );
  return (
    <Case slug="function-starts" stage={ListingStage}
      lead="Reading a program without its source code starts with finding where each function begins. We rebuilt a published neural network that does this. Its score of 0.97 fell to 0.54 on real programs, below a one-line rule. Realistic training data and a fix in the network took it to 0.93."
      links={<><a href={asset('files/Function-Boundary-Identification.pdf')}>Paper, 6 pages</a> <a href={HANDBOOK.code}>The code we started from</a></>}>
      <Part title="Why it’s hard">
        <p>About one instruction in a hundred starts a function, so a model that always answers “no” is 99% accurate and no use. We scored with F1 instead, which counts the starts a model misses and the false alarms it raises.</p>
        <p>The listing above is from one of our eight test programs, the Lua interpreter compiled with GCC at -O2, and the percentages are what our network says about it. It shows where the rule’s false alarms come from: compilers also leave a gap inside a function, before a spot that other code jumps to.</p>
      </Part>
      <Part title="The model we rebuilt" side={
        <ol className="path">
          <li><b>20 instructions in a row</b>From the program’s machine code</li>
          <li><b>PalmTree</b>Turns each into 128 numbers that capture what it does</li>
          <li><b>A two-way LSTM</b>Reads them forward and backward</li>
          <li><b>One answer per instruction</b>Does a function start here?</li>
        </ol>
      }>
        <p>It comes from chapter 2 of <a href={HANDBOOK.book}>AI for Cybersecurity: A Handbook of Use Cases</a>, by the Penn State Cyber Security Lab. It builds on <a href={HANDBOOK.palmtree}>PalmTree</a>, a language model that was trained on machine code instead of text.</p>
        <p>We kept PalmTree as it was and trained the layers after it, 791,000 numbers in all.</p>
      </Part>
      <Part title="Making the published code run" side={
        <dl className="numbers">
          <div><dt>programs, built with two compilers at four optimization levels</dt><dd>32</dd></div>
          <div><dt>instructions</dt><dd>1,495,857</dd></div>
          <div><dt>functions to find</dt><dd>15,541</dd></div>
        </dl>
      }>
        <p>The code released with the model couldn’t run. Its training data was missing, it needed a package that wasn’t included, and it assumed a GPU. The paper lists the seven problems we fixed.</p>
        <p>We built a new dataset from three open-source projects, toybox, zlib and Lua, with the symbol tables as the answer key. Lua was kept out of training, so every result here is on code the model had never seen.</p>
        <p>One easy clue had to go. With Intel’s control-flow protection on, compilers begin many functions with the same instruction, <code>endbr64</code>. A model could learn to look for just that, so we compiled everything without it.</p>
      </Part>
      <Part title="A good score on the wrong test">
        <p>Trained and tested the way the released code does it, the model scored 0.97. On complete programs it scored 0.54, and a rule that fits on one line beat it.</p>
        <p>Every training sample held exactly one function start, and none held the padding that compilers leave between functions. In real code, most windows of 20 instructions hold no start at all.</p>
      </Part>
      <Part title="Two things were wrong" side={
        <figure className="demo still aligned">
          <figcaption>Each column should describe one instruction</figcaption>
          <dl>{row('Forward pass')}{row('Backward, released', true)}{row('Backward, fixed')}</dl>
          <p className="says">One color per instruction in a window of 20.</p>
        </figure>
      }>
        <p>The training samples didn’t look like real programs, so we trained on windows cut from real code instead.</p>
        <p>The other problem was in the released code. An LSTM reads each window forward and backward, and the two passes have to be lined up again before they’re combined. The backward one never was, so the first instruction was read alongside the last.</p>
      </Part>
      <Code from="From our network. The switch brings the released behavior back, so both versions could be trained and compared.">{FORWARD}</Code>
      <Part title="What that was worth" side={
        <figure className="demo still bars">
          <figcaption>F1 score on eight Lua binaries the model had never seen</figcaption>
          <dl>{RESULTS.map(([name, f1, note]) => <div key={name}><dt>{name}</dt><dd style={{ '--share': f1 } as React.CSSProperties}><i />{f1.toFixed(3)}</dd>{note && <dd className="note">{note}</dd>}</div>)}</dl>
        </figure>
      }>
        <p>With real windows the score went from 0.542 to 0.919. There were also more of them, and the network saw them for fewer rounds, so we can’t say how much of the gain comes from realism alone.</p>
        <p>Fixing the alignment took it to 0.934. We ran those last two setups only twice each, too few to say whether the smaller gain is real.</p>
        <p>The handbook also recommends giving the rare starts more weight in training. That changed nothing, at 0.933, so we left it out. Trained on GCC’s output alone, the model scored 0.918.</p>
        <p>Each distinct instruction is encoded once and reused. The 1.5 million instructions shrink to 65,646 that way, and training takes about five minutes on two CPU cores.</p>
      </Part>
      <Part title="Four more programs" side={
        <figure className="demo still">
          <figcaption>F1 score on 32 more binaries</figcaption>
          <table>
            <thead><tr><td /><th scope="col">Rule</th><th scope="col">Published</th><th scope="col">Ours</th></tr></thead>
            <tbody>{MORE.map(([set, ...scores]) => <tr key={set}><th scope="row">{set}</th>{scores.map((score, i) => <td key={i}>{score.toFixed(3)}</td>)}</tr>)}</tbody>
          </table>
          <div className="says"><Enlarge src={asset('media/function-run.webp')} width={1548} height={560} alt="Terminal output of the run: precision, recall and F1 of the rule, the published network and ours, for every subset. Below, the starts it missed: 8 of 1,067 that begin with a push, and 233 of 681 others.">The run’s own output</Enlarge></div>
        </figure>
      }>
        <p>One test program could be luck. For our class demo we ran the same network on four more that it had never seen, cJSON, tinyexpr, a scheduler and an inventory, each built with both compilers at every optimization level. It scored 0.909.</p>
        <p>What it misses has a pattern. Many functions begin with a push, an instruction that saves a register before using it. Of those, it missed 8 of 1,067. Of all the others, it missed 233 of 681, about a third.</p>
        <p>Without optimization, compilers begin nearly every function with the same push, which makes the perfect score easy. Optimized code often leaves it out.</p>
      </Part>
      <Part title="Where it still falls short">
        <p>The model finds almost every function in unoptimized code. With optimization the score drops to between 0.87 and 0.92 on Lua, and to about 0.87 on the four other programs. On a small program with its names stripped, it found seven of the eight functions with no false alarms. The one it missed was <code>main</code>. It came first in the file, with nothing before it to give it away.</p>
        <p>The result is a command-line tool that reads any x86-64 ELF file, but every program we measured it on was written in C. How well it does on C++ or Rust is an open question. We also compared it with a one-line rule and not with the tools professionals use, such as Ghidra or IDA Pro, so nothing here says it beats them.</p>
        <p>I was responsible for the method and implementation sections of the paper, and for the demo. Tony Bowen wrote the evaluation, and Abhishek Gahlaut is the first author.</p>
      </Part>
    </Case>
  );
}
