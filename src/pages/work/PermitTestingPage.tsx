import { useAsset } from '../../asset.ts';
import { Enlarge } from '../../ui/Enlarge.tsx';
import { Case, Figure, Part } from '../Case.tsx';

/** How the 51 cases are spread over the permit system. */
const AREAS: [name: string, cases: number][] = [['Entering a notice of intent', 17], ['Processing the notice', 12], ['User roles', 10], ['Electronic waivers', 7], ['Setting up a facility', 5]];

const TRACKER = 'The test tracker, full size. A list of tests runs down the left side. The open test, Expiration before start, shows three steps to tick off, the expected result, and buttons to pass or fail it.';
const SUMMARY = 'The summary page of the test tracker. Of 51 cases, 20 have passed, none have failed and 31 haven’t been run. A table shows the progress for each of the five parts.';

export function PermitTestingPage() {
  const asset = useAsset();
  return (
    <Case slug="permit-testing"
      lead="The Idaho Department of Environmental Quality runs its water-discharge permits through a web application. Its staff wanted a consistent way to test that application themselves, without a developer and without relying on memory.">
      <Figure caption="Test WVR-03 in the tracker. Pass stays disabled until every step is checked."><Enlarge src={asset('media/deq-tracker.webp')} width={1760} height={1226} alt={TRACKER}><picture>
        {/* On a phone, only the steps: the whole window would be too small to read. */}
        <source media="(max-width: 720px)" srcSet={asset('media/deq-card.webp')} width={960} height={600} />
        <img src={asset('media/deq-tracker.webp')} width={1760} height={1226} alt={TRACKER} /></picture></Enlarge></Figure>
      <Part title="Writing down what “working” means">
        <p>I worked with the agency’s staff to define what the system should do at each step, and what it should refuse. Can a waiver expire before it starts? The system has to say no, and someone has to check that it does. A third of the test cases try something the system should reject.</p>
        <p>The script went through three drafts and was checked against the agency’s test site. I also wrote the testing guide, for people who don’t code.</p>
      </Part>
      <Part title="Following a permit from start to finish" side={
        <figure className="demo still bars count">
          <figcaption>Test cases by part of the application</figcaption>
          <dl>{AREAS.map(([name, cases]) => <div key={name}><dt>{name}</dt><dd style={{ '--share': cases / 17 } as React.CSSProperties}><i />{cases}</dd></div>)}</dl>
        </figure>
      }>
        <p>The cases follow the order of the work. A facility is set up, someone sends a notice of intent to discharge, and the agency processes it. The notice itself takes up the most cases, 17 of them.</p>
        <p>The last ten are about user roles, or who may do what.</p>
      </Part>
      <Figure caption={<>The tracker’s summary, partway through a session: 20 of 51 cases run, sorted by part of the application. <span className="tap">Tap the picture to enlarge it.</span></>}><Enlarge src={asset('media/deq-summary.webp')} width={1760} height={1027} alt={SUMMARY}><img src={asset('media/deq-summary.webp')} width={1760} height={1027} loading="lazy" alt={SUMMARY} /></Enlarge></Figure>
      <Part title="What the team delivered" side={
        <dl className="numbers">
          <div><dt>test cases, 17 of which should be rejected</dt><dd>51</dd></div>
          <div><dt>steps in all</dt><dd>152</dd></div>
          <div><dt>automated checks on every change to the tracker</dt><dd>81</dd></div>
        </dl>
      }>
        <p>The test cases live in a spreadsheet the staff can edit. A tracker written in JavaScript and Express reads it and walks a tester through each case. Progress is kept in the tester’s browser and can be exported as another spreadsheet.</p>
        <p>The tracker is packaged with Docker, and GitHub Actions runs 81 checks on every push and pull request. Those check our tool. The 51 cases check the agency’s application, and people run them.</p>
      </Part>
    </Case>
  );
}
