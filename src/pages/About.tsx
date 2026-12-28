import { useAsset } from '../asset.ts';
import { Link } from '../router.tsx';

/** Who this is, for someone deciding whether to call. */
export function About() {
  const asset = useAsset();
  return (
    <section className="me" id="about">
      <h2>About me</h2>
      <picture className="portrait">
        <source media="(max-width: 720px)" srcSet={asset('media/hector-wide.webp')} width={960} height={600} />
        <img src={asset('media/hector.webp')} width={720} height={900} loading="lazy" alt="Hector sits on dark rocks beside a wide waterfall and smiles at the camera." />
      </picture>
      <div className="story">
        <p>My first lab work was hardware. In 2022, in a summer research program for high school students, I helped build a <Link to="work/ftir">vacuum chamber</Link> with windows for infrared light, a first step toward watching a film as it grows. I was first author on the poster.</p>
        <details className="fold">
          <summary>What came next</summary>
          <p>Four years later, at Idaho National Laboratory, I worked on the other end of the same problem: getting what instruments record to the people who need to see it. In between I studied computer science at Boise State, with an emphasis in cybersecurity, and worked on its help desk, a nonprofit’s website and a NASA student project.</p>
        </details>
      </div>
      <div className="brief">
        <dl><div><dt>Looking for</dt><dd>A full-time software engineering role, in backend, tools or 3D software. I can start now</dd></div></dl>
        <details className="fold">
          <summary>Degree, scholarships and more</summary>
          <dl>
            <div><dt>Degree</dt><dd>B.S. in Computer Science, Boise State University, December 2026. Cybersecurity emphasis, applied mathematics minor</dd></div>
            <div><dt>Scholarships</dt><dd>NSF Pathways and AAAS&nbsp;<span>S-STEM</span></dd></div>
            <div><dt>Based in</dt><dd>Boise, Idaho, and open to relocating</dd></div>
            <div><dt>Languages</dt><dd>English and Spanish</dd></div>
          </dl>
        </details>
      </div>
    </section>
  );
}
