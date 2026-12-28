/** The two chart screens from my Figma file, redrawn from its preview. Bars stand where the words were. */

type Bar = [x: number, y: number, width: number];

const COLUMNS = [52, 118, 184, 250, 316, 381, 447, 512];
/** Three made-up series, the first on top. */
const SERIES = [[42, 54, 59, 57, 48, 39, 31, 28], [74, 84, 92, 93, 92, 89, 82, 74], [97, 92, 90, 96, 101, 102, 99, 92]];

const Words = ({ bars, className = 'words' }: { bars: Bar[]; className?: string }) => <>{bars.map(([x, y, width]) => <rect key={`${x} ${y}`} className={className} x={x} y={y} width={width} height="7" rx="3.5" />)}</>;
const Button = ({ x, y, width }: { x: number; y: number; width: number }) => <><rect className="act" x={x} y={y} width={width} height="23" rx="5" /><rect className="on-act" x={x + width * 0.24} y={y + 8} width={width * 0.52} height="7" rx="3.5" /></>;
/** Options side by side, one of them picked. */
const Choice = ({ x, y, widths, picked = 0 }: { x: number; y: number; widths: number[]; picked?: number }) => {
  const at = (i: number) => x + widths.slice(0, i).reduce((sum, w) => sum + w, 0);
  return <><rect className="field" x={x} y={y} width={at(widths.length) - x} height="18" rx="4" /><rect className="picked" x={at(picked)} y={y} width={widths[picked]} height="18" rx="4" /><Words bars={widths.map((w, i) => [at(i) + w * 0.24, y + 5.5, w * 0.52])} /></>;
};
/** Rows with a box to tick, the first one ticked. */
const List = ({ x, y, width, rows, step, twice }: { x: number; y: number; width: number; rows: number; step: number; twice?: boolean }) => (
  <>
    <rect className="picked" x={x} y={y - 4} width={width} height={step - 4} rx="4" />
    {Array.from({ length: rows }, (_, i) => (
      <g key={i}>
        <rect className={i ? 'box' : 'act'} x={x + 5} y={y + i * step} width="9" height="9" rx="2" />
        <Words bars={[[x + 21, y + 1 + i * step, 34 + ((i * 17) % 24)]]} />
        {twice && <><rect className="first" x={x + 21} y={y + 13 + i * step} width="16" height="5" rx="2.5" /><rect className="second" x={x + 62} y={y + 13 + i * step} width="18" height="5" rx="2.5" /></>}
      </g>
    ))}
    <rect className="bar" x={x + width + 6} y={y - 4} width="4" height={rows * step * 0.42} rx="2" />
  </>
);
const Card = ({ x, y, width, height, active }: { x: number; y: number; width: number; height: number; active?: boolean }) => <rect className={active ? 'card active' : 'card'} x={x} y={y} width={width} height={height} rx="8" />;

/** The controls above a chart and the chart itself. */
function Chart({ x, y, height, warned, active }: { x: number; y: number; height: number; warned?: boolean; active?: boolean }) {
  const top = y + (warned ? 168 : 132), bottom = y + height - (warned ? 78 : 38);
  const squeeze = (bottom - top) / 150;
  return (
    <>
      <Card x={x} y={y} width={546} height={height} active={active} />
      <Words bars={[[x + 12, y + 11, 80]]} className="strong" /><rect className="warn" x={x + 105} y={y + 7} width="36" height="15" rx="7.5" />
      <Words bars={[[x + 12, y + 37, 22], [x + 108, y + 37, 44], [x + 196, y + 37, 38]]} />
      <Choice x={x + 40} y={y + 31} widths={[56]} /><Choice x={x + 242} y={y + 31} widths={[46, 40]} /><Button x={x + 462} y={y + 28} width={72} />
      <Choice x={x + 50} y={y + 80 - (warned ? 0 : 10)} widths={[64, 50, 62, 50]} />
      {warned && <><rect className="alert" x={x + 10} y={y + 107} width="526" height="20" rx="4" /><rect className="warn" x={x + 18} y={y + 112} width="10" height="10" rx="5" /><Words bars={[[x + 36, y + 113.5, 118], [x + 490, y + 113.5, 34]]} /></>}
      {['first', 'second', 'third'].map((name, i) => <g key={name}><rect className={name} x={x + 14 + i * 134} y={top - 26} width="9" height="9" rx="2" /><Words bars={[[x + 30 + i * 134, top - 25, 42]]} /></g>)}
      <path className="rule" d={`M${x + 42} ${top}H${x + 526}M${x + 42} ${bottom}H${x + 526}M${x + 184} ${top}V${bottom}M${x + 316} ${top}V${bottom}`} />
      <Words bars={[0, 1, 2].map((i) => [x + 12, top + 8 + (i * (bottom - top - 24)) / 2, 14] as Bar)} />
      {SERIES.map((series, i) => series.map((down, column) => <circle key={`${i} ${column}`} className={['first', 'second', 'third'][i]} cx={x + COLUMNS[column]} cy={top + 6 + down * squeeze * 1.18} r="4.2" />))}
      <Words bars={COLUMNS.map((column) => [x + column - 9, bottom + 11, 18] as Bar)} />
      {warned && <Words bars={[[x + 12, y + height - 24, 168], [x + 496, y + height - 24, 32]]} />}
    </>
  );
}

function Screen({ two }: { two?: boolean }) {
  const under = two ? 612 : 488;
  return (
    <svg viewBox={`0 0 764 ${two ? 854 : 730}`} role="img" aria-label={two ? 'Wireframe with two charts, one below the other. The lower one is selected.' : 'Wireframe with one chart. A column on the left picks what it shows.'}>
      <rect className="page" width="764" height="854" />
      <rect className="top" width="764" height="76" />
      <Words bars={[[24, 12, 52], [98, 12, 34], [690, 12, 58], [16, 30, 14], [128, 30, 60]]} />
      <rect className="field" x="12" y="42" width="106" height="26" rx="5" /><rect className="field" x="126" y="42" width="296" height="26" rx="5" /><Words bars={[[22, 51.5, 18], [138, 51.5, 150], [646, 51.5, 26]]} /><Button x={686} y={43} width={64} />
      <Card x={12} y={88} width={182} height={two ? 754 : 630} />
      <Words bars={[[28, 100, 20], [24, 118, 38], [24, 158, 16], [24, 204, 50]]} />
      <Choice x={24} y={130} widths={[80, 78]} /><Choice x={24} y={170} widths={[80, 78]} picked={two ? 1 : 0} />
      <rect className="field" x="24" y="216" width="146" height="20" rx="4" /><Words bars={[[36, 222.5, 70]]} />
      <List x={24} y={252} width={146} rows={6} step={two ? 37 : 30} twice={two} />
      <Words bars={[[24, two ? 492 : 446, 54], [24, two ? 514 : 466, 50], [130, two ? 514 : 466, 44]]} /><rect className="field" x="24" y={two ? 530 : 482} width="156" height="20" rx="4" />
      <Words bars={[[24, two ? 564 : 516, 66], [34, two ? 604 : 546, 52], [34, two ? 634 : 572, 46]]} />
      <rect className="mark" x="17" y="196" width="172" height={two ? 280 : 238} rx="8" /><path className="mark" d={`M103 ${two ? 476 : 434}V${two ? 664 : 578}`} />
      {['Pick', 'what', 'to plot'].map((words, i) => <text key={words} x="103" y={(two ? 704 : 618) + i * 41}>{words}</text>)}
      {two ? <><Chart x={206} y={88} height={252} /><Chart x={206} y={350} height={252} active /></> : <Chart x={206} y={88} height={390} warned />}
      <Card x={206} y={under} width={172} height={230} /><Card x={386} y={under} width={184} height={230} /><Card x={578} y={under} width={174} height={230} />
      <Words bars={[[220, under + 14, 74], [398, under + 14, 36], [590, under + 14, 50]]} className="strong" />
      <Words bars={[[220, under + 40, 50], [220, under + 92, 32], [220, under + 142, 38], [532, under + 14, 18]]} />
      <rect className="field" x="218" y={under + 54} width="146" height="22" rx="4" /><rect className="field" x="218" y={under + 106} width="62" height="20" rx="4" /><rect className="field" x="300" y={under + 106} width="64" height="20" rx="4" />
      <rect className="soft" x="218" y={under + 156} width="48" height="18" rx="9" /><rect className="soft" x="274" y={under + 156} width="50" height="18" rx="9" /><Button x={300} y={under + 194} width={64} />
      <List x={396} y={under + 50} width={150} rows={7} step={24} />
      {[0, 1, 2, 3].map((i) => <g key={i}><circle className="box" cx="597" cy={under + 56 + i * 32} r="5" /><Words bars={[[612, under + 52.5 + i * 32, 38 + ((i * 13) % 20)]]} /></g>)}
    </svg>
  );
}

export function Wireframes() {
  return <div className="wires"><span><b>One chart</b><Screen /></span><span><b>Two, to compare</b><Screen two /></span></div>;
}
