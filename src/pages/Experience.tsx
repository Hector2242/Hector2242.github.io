import type { ReactNode } from 'react';
import { Link } from '../router.tsx';

const ROLES: { when: string; role: string; where: string; what: ReactNode }[] = [
  {
    when: 'May to November 2026', role: 'Software engineering intern', where: 'Idaho National Laboratory',
    what: <>On the Pantheon project I built <Link to="work/field-viewer">C# and ASP.NET Core endpoints</Link> that filter files with millions of rows and send an XR headset only the ones it needs. I also extended the 3D viewer, drew wireframes and designed a LinkML data model to give labs one way to describe their experiments.</>,
  },
  {
    when: '2025 to 2026', role: 'Web developer intern', where: 'Idaho Youth Ranch',
    what: 'Helped rebuild the website in Webflow as it moved from HubSpot. I designed blog templates with category filters and tag navigation, and wrote the style guide.',
  },
  {
    when: '2025 to 2026', role: 'Help desk analyst', where: 'Boise State University',
    what: 'Solved hardware, software and network problems for people across campus, such as DNS faults and outdated drivers. I escalated what needed another team, and explained technical issues in plain language.',
  },
  {
    when: '2024 to 2025', role: 'Research assistant, NASA SUITS', where: 'Boise State University',
    what: <>Connected live data to a virtual reality simulation of the lunar surface, built in Unity and C# for <a href="https://www.boisestate.edu/urminstitute/vertically-integrated-projects-vip/nasa-suits-challenge/">NASA’s student design challenge</a>.</>,
  },
  {
    when: 'From 2023', role: 'Undergraduate researcher', where: 'Boise State University, NSF Pathways Scholar',
    what: 'Studied phase-change materials, which store heat, as a way to cool buildings. I also co-authored a poster on underwater data centers and presented my team’s work on AI data centers in Chicago.',
  },
  {
    when: 'Summer 2022', role: 'Summer researcher, ACS Project SEED', where: 'Micron School of Materials Science, Boise State',
    what: <>Researched materials, and helped <Link to="work/ftir">connect a deposition reactor to an infrared spectrometer</Link>. I was first author on the poster.</>,
  },
];

const SKILLS: [name: string, where: ReactNode][] = [
  ['C#, ASP.NET Core, DuckDB', <Link key="" to="work/field-viewer">INL data endpoints</Link>],
  ['TypeScript, React', <Link key="" to="work/achievement-customizer">Achievement Customizer</Link>],
  ['Python, PyTorch', <Link key="" to="work/function-starts">Function starts</Link>],
  ['Godot, GDScript, shaders', <Link key="" to="work/commit-grove">Commit Grove</Link>],
  ['C#, Win32', <Link key="" to="work/commit-grove">Commit Grove’s tray app</Link>],
  ['Dart, Flutter, Firebase', <Link key="" to="work/ink-runner">Ink Runner</Link>],
  ['JavaScript, Docker, GitHub Actions', <Link key="" to="work/permit-testing">Permit testing, as a team</Link>],
  ['Unity', 'NASA SUITS simulation'],
  ['MATLAB', <Link key="" to="work/parachute">Parachute model</Link>],
  ['C, Linux', 'Systems programming course: a Unix shell and kernel modules'],
  ['Also', 'Java, SQL, Git, LinkML, Figma, Wireshark'],
];

export function Experience() {
  return (
    <section className="experience" id="experience">
      <h2>Experience</h2>
      <ol className="roles">
        {ROLES.map(({ when, role, where, what }, i) => (
          <li key={role}>
            <p className="when">{when}</p>
            <div><h3>{role}</h3><p className="where">{where}</p></div>
            {i ? <details className="fold"><summary>Details</summary><p>{what}</p></details> : <p>{what}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Skills() {
  return (
    <section className="skills" id="skills">
      <h2>Skills, and where I used them</h2>
      <dl>{SKILLS.map(([name, where]) => <div key={name}><dt>{name}</dt><dd>{where}</dd></div>)}</dl>
    </section>
  );
}
