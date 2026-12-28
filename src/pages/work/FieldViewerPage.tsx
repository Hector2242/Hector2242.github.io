import { FieldViewer } from '../../stages/viewer/FieldViewer.tsx';
import { Wireframes } from '../../stages/Wireframes.tsx';
import { FREQUENCIES, READINGS, SPOTS, csvBytes } from '../../stages/viewer/readings.ts';
import { useAsset } from '../../asset.ts';
import { Enlarge } from '../../ui/Enlarge.tsx';
import { Case, Figure, Part } from '../Case.tsx';

const count = (n: number) => n.toLocaleString('en-US');
const megabytes = (bytes: number) => (bytes / 1e6).toFixed(1);

export function FieldViewerPage() {
  const asset = useAsset();
  return (
    <Case slug="field-viewer" stage={FieldViewer}
      lead="An experiment can leave behind millions of readings, and a headset only needs the ones it’s about to draw. I worked on getting those across, and on making the rest possible to find.">
      <Part title="Filter where the files are" side={
        <ol className="path">
          <li><b>CSV files on the server</b>Millions of rows each</li>
          <li><b>DuckDB</b>Holds a file as a table</li>
          <li><b>ASP.NET Core endpoints</b>Report what a table holds, and filter it</li>
          <li><b>3D viewer in the headset</b>One slice of the readings</li>
        </ol>
      }>
        <p>The data was in CSV files with millions of rows, more than the headset could load and draw in 3D. So it got slices instead of the whole pie: it asked for one section of an experiment, showed it, and asked for the next.</p>
        <p>For that I built two kinds of endpoint in C# and ASP.NET Core. One looks inside a table and reports what it holds. The other filters it and returns only the rows that match.</p>
        <p>All of that happens on the server. Filtering in the headset would have meant sending it the whole file first. The server keeps the tables in DuckDB, a database that runs inside the service. It stores a table column by column, so the filter itself scans only the columns it tests. A request becomes one SQL query, and only the matching rows are sent.</p>
      </Part>
      <Part title="How the filter grew" side={
        <Figure caption="At EBR-I, the lab’s museum in the desert west of Idaho Falls. The machine behind me is a reactor experiment from the 1950s, when the Air Force wanted a nuclear-powered aircraft.">
          <img src={asset('media/at-the-lab.webp')} width={720} height={900} loading="lazy" alt="Hector, in a black polo and a blue lanyard, stands in front of a fence. Behind it towers a rusty machine with two jet engines and thick pipes." />
        </Figure>
      }>
        <p>The first version matched one exact value in one column. The next took any type, through a generic request class, so a number stays a number and isn’t passed around as a plain object. ASP.NET still has to know the type before it can read a request, so it became two endpoints, one for numbers and one for text.</p>
        <p>The last version filters by several columns at once. It was finished and working when the project moved on from the headset to showing live data on a device.</p>
        <p>A filter like this turns what a request asks for into SQL, so it has to be safe. Every value goes in as a parameter, and the database never reads it as SQL. The name of a table or a column can’t be a parameter, so a name may only hold letters, digits and underscores.</p>
        <p>I talked each design through with my mentor before I wrote it: the options, what each would cost and what I still had to ask.</p>
      </Part>
      <Part title="The 3D viewer and the chart screen" below={
        <Figure caption={<>Two of my wireframes, redrawn for this page without the lab’s names and labels. <span className="tap">Tap them to enlarge.</span></>}><Enlarge width={1700} large={<Wireframes />}><Wireframes /></Enlarge></Figure>
      }>
        <p>The 3D viewer could already plot readings over time. I extended it to show signals on the objects they pass through, so you can see where a signal is in the model and not only when it was recorded.</p>
        <p>I also drew wireframes in Figma. In this early pair for a chart screen, the column on the left picks what to plot. The first shows it in one chart, and the second stacks two to compare them.</p>
      </Part>
      <Part title="Make the data findable" side={
        <ol className="path">
          <li><b>An object in the 3D model</b></li>
          <li><b>The sensors linked to it</b></li>
          <li><b>The datasets they recorded</b></li>
          <li><b>What each dataset measures</b></li>
        </ol>
      }>
        <p>Drawing the data was the easier half. The harder problem was making it findable and connected in the first place.</p>
        <p>I designed an ontology for that, a shared description of what belongs to an experiment and how the parts relate. It’s written as a data model in LinkML that several labs can share, with templates for the metadata that has to come with each new dataset. It’s meant to give every lab the same way to describe its work, in place of one-off requests for data.</p>
        <p>I also mapped the route from an object in a 3D model to the sensors, datasets and kinds of measurement behind it, so that picking a part can lead to its data.</p>
      </Part>
      <Part title="About the demo" side={
        <dl className="numbers">
          <div><dt>MB for one frequency of the simulated table</dt><dd>{megabytes(csvBytes(172, 172))}</dd></div>
          <div><dt>MB for the whole table</dt><dd>{megabytes(csvBytes())}</dd></div>
        </dl>
      }>
        <p>The lab’s data and code stay at the lab. The viewer at the top of this page is my own, and its readings are simulated: a board with six coils, read at {count(SPOTS)} spots and {FREQUENCIES} frequencies. That makes {count(READINGS)} readings.</p>
        <p>As a CSV file, that table would be {megabytes(csvBytes())} MB. One frequency of it is {megabytes(csvBytes(172, 172))} MB, a 75th. Switch from “One frequency” to “Everything” to see what a filter on the server saves.</p>
        <p>In the demo your browser does the filtering, on a table that’s already in memory. The time it shows says nothing about the lab’s server.</p>
      </Part>
    </Case>
  );
}
