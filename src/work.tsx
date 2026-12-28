/** Everything the home page and the page switcher need to know about a project. */
export interface Project {
  /** Page name, after `work/`. */
  slug: string;
  name: string;
  /** Where and when, in one line. */
  where: string;
  /** My part in it, for the project's own page. */
  role: string;
  /** The problem and what came of it, in the words used on the home page. */
  summary: string;
  tools: string;
  /** For search results and link previews. */
  description: string;
}

/** A project with a block of its own on the home page. */
export interface Featured extends Project {
  /** The one thing to remember: a figure, and what it counts. */
  result: [figure: string, counts: string];
  /** What to know for someone who reads nothing else. */
  points: string[];
}

export const FEATURED: Featured[] = [
  {
    slug: 'achievement-customizer',
    name: 'Achievement Customizer',
    where: 'Open-source Steam Deck plugin, released October 2026',
    role: 'Solo project. I designed it, drew the pixel art and built it.',
    result: ['3,198', 'downloads in the first nine weeks'],
    summary: 'A Steam Deck has no setting for how its achievement pop-ups look. This plugin replaces them with ones players design themselves, by patching Steam’s interface while it runs.',
    points: [
      'Covered by PC Gamer and GAMES.GG the day after its release',
      'Rewritten once: the first version dressed Steam’s window from outside and kept breaking',
      'Steam is closed source and updates without notice, so every patch falls back to Steam’s own pop-up',
    ],
    tools: 'TypeScript, React, Python',
    description: 'A Steam Deck plugin in TypeScript and React that replaces Steam’s achievement pop-ups. Over 3,000 downloads, covered by PC Gamer.',
  },
  {
    slug: 'field-viewer',
    name: 'Lab data for an XR headset',
    where: 'Idaho National Laboratory, May to November 2026',
    role: 'Software engineering intern. I built the endpoints, extended the viewer, designed the data model and drew wireframes.',
    result: ['One slice at a time', 'is what the headset gets, out of files with millions of rows'],
    summary: 'Experiment files at the lab held more readings than an XR headset could load and draw in 3D. I built C# and ASP.NET Core endpoints that filter them on the server, so the headset could show an experiment one section at a time.',
    points: [
      'Turned each request into one SQL query in DuckDB, with separate endpoints for numbers and text',
      'Took the 3D viewer beyond time series, to show signals on the objects they pass through',
      'Designed an ontology in LinkML that several labs can share, in place of one-off requests for data',
      'Mapped how an object in a 3D model leads to its sensors, datasets and measurements',
    ],
    tools: 'C#, ASP.NET Core, DuckDB, React, TypeScript, LinkML, Figma',
    description: 'C# and ASP.NET Core endpoints that filter files with millions of rows for an XR headset, and a data model that several labs can share.',
  },
  {
    slug: 'commit-grove',
    name: 'Commit Grove',
    where: 'Open-source live wallpaper for Windows, December 2026',
    role: 'Solo project, from the ecosystem to the Windows tray app.',
    result: ['1,403 to 52', 'draw calls for day 186, once its plants are drawn in batches'],
    summary: 'A desktop wallpaper that turns the history of a GitHub repository into a living valley. Each day with a commit moves it one step, from bare soil on day 0 to an ancient grove full of animals on day 365.',
    points: [
      'Animals weigh their own needs, plan their routes and know only what they can see, hear or smell',
      'Runs behind the desktop icons, in a layer of Windows that Microsoft doesn’t document',
      'Fifteen test scripts, one of which fails if two animals walk through each other',
      'The finished valley, with a forest, reflections and every animal, takes 737 draw calls a frame',
    ],
    tools: 'Godot, GDScript, C#, Win32',
    description: 'A live Windows wallpaper built in Godot and C#. The valley and its animals grow one step for every day with a commit.',
  },
  {
    slug: 'function-starts',
    name: 'Finding functions in machine code',
    where: 'Paper for CS 440, AI for Cybersecurity, December 2026',
    role: 'One of three authors. I was responsible for the method and implementation sections of the paper, and for the demo. Tony Bowen wrote the evaluation.',
    result: ['0.54 to 0.93', 'F1 score on Lua, a program the model had never seen'],
    summary: 'A compiled program rarely says where its functions begin. We rebuilt a published neural network that finds them. It scored 0.97 on its own kind of samples but only 0.54 on real programs, below a one-line rule. We found two causes and fixed both.',
    points: [
      'Built a new dataset of 1.5 million instructions, from two compilers at four optimization levels',
      'Found a layer in the released model that combined the first instruction with the last',
      'Held up on four more unseen programs in our demo: 0.91, against 0.57 for the one-line rule',
    ],
    tools: 'Python, PyTorch, x86-64',
    description: 'Reproducing a deep learning model that finds function starts in compiled code, and fixing why it failed on real programs.',
  },
  {
    slug: 'ftir',
    name: 'Seeing inside a vacuum chamber',
    where: 'ACS Project SEED, Micron School of Materials Science, 2022',
    role: 'Summer researcher and first author, one of two students on the project. I researched the materials, and helped build the chamber and connect it to the reactor.',
    result: ['First author', 'on the conference poster, in a program for high school students'],
    summary: 'Atomic layer deposition builds films one layer of atoms at a time, inside a sealed, heated chamber. We built a chamber that joins the reactor to an infrared spectrometer, a first step toward measuring the chemistry while a film grows.',
    points: [
      'Researched the materials, and helped build the chamber and connect it to the reactor',
      'An infrared beam crosses the vacuum through windows of salt, with the sample at 100 to 200 °C',
      'We recorded a test spectrum through the finished chamber, and presented the work at the Idaho Conference on Undergraduate Research',
    ],
    tools: 'FTIR spectroscopy, vacuum hardware',
    description: 'A vacuum chamber that joins an atomic layer deposition reactor to an infrared spectrometer. First-author poster, 2022.',
  },
];

export const MORE: Project[] = [
  {
    slug: 'ink-runner',
    name: 'Ink Runner',
    where: 'Two-player Android game, 2026',
    role: 'Solo course project.',
    summary: 'One player runs for the flag while the other draws obstacles in the way. Both phones have to agree on the instant a block turns solid.',
    tools: 'Dart, Flutter, Flame, Firebase',
    description: 'A two-player Android platformer in Flutter, and the clock bug that made its two phones disagree.',
  },
  {
    slug: 'permit-testing',
    name: 'Permit testing for Idaho DEQ',
    where: 'Senior capstone, 2026',
    role: 'One of three. I defined tests with the agency’s staff and wrote the testing guide.',
    summary: 'Tests for the system Idaho uses to issue water-discharge permits: 51 cases across 152 steps, and a tracker that lets agency staff run them without code.',
    tools: 'JavaScript, Express, Docker, GitHub Actions',
    description: 'A test suite and tracker for Idaho’s water-discharge permits: 51 cases and 152 steps that agency staff can run without code.',
  },
  {
    slug: 'safety-monitors',
    name: 'Runtime safety monitors',
    where: 'CS 423, Formal Methods, 2026',
    role: 'Solo course project.',
    summary: 'Seventeen monitors for a simulated smart home, tested against seven injected faults. A search over its states exposed six. The seventh showed what the monitors were missing.',
    tools: 'Python',
    description: 'Seventeen runtime monitors for a simulated smart home, a search that caught six of seven faults, and the one it missed.',
  },
  {
    slug: 'parachute',
    name: 'Modeling a parachute opening',
    where: 'Applied mathematics, 2026',
    role: 'Solo course project.',
    summary: 'A simulation whose peak deceleration depended on its time step: 69 g at one, 80 g at half of it. Modeling how the canopy fills made both settle at 4 g.',
    tools: 'MATLAB',
    description: 'A parachute model whose answer depended on the time step, and the change that made it converge.',
  },
];

export const PROJECTS = [...FEATURED, ...MORE];
export const projectAt = (path: string) => PROJECTS.find(({ slug }) => path === `work/${slug}`);
