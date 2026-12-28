import { useAsset } from '../../asset.ts';
import { FtirStage } from '../../stages/FtirStage.tsx';
import { Case, Figure, Part } from '../Case.tsx';

function BeamPath() {
  return (
    <svg className="beam" viewBox="0 0 300 400" role="img" aria-label="Diagram. An infrared beam enters the chamber from above through a salt window, passes through the growing film in the middle, leaves through a second salt window and reaches a detector. Gas flows across from left to right.">
      <path className="shell" d="M112 104h76v58h80v76h-80v58h-76v-58H32v-76h80z" />
      <rect className="window" x="118" y="95" width="64" height="10" />
      <rect className="window" x="118" y="295" width="64" height="10" />
      <path className="gas" d="M12 200h84m-9-8 9 8-9 8M204 200h84m-9-8 9 8-9 8" />
      <rect className="film" x="128" y="192" width="44" height="16" />
      <path className="light" d="M150 22v312m-8-10 8 10 8-10" />
      <rect className="detector" x="98" y="342" width="104" height="36" rx="4" />
      <path className="lead" d="M172 206l34 46" />
      <text x="164" y="36">Infrared beam</text>
      <text x="194" y="106">Salt window</text>
      <text x="208" y="267">Growing film</text>
      <text x="14" y="152">Gas in</text>
      <text x="286" y="152" textAnchor="end">Gas out</text>
      <text className="on-dark" x="150" y="366" textAnchor="middle">Detector</text>
    </svg>
  );
}

export function FtirPage() {
  const asset = useAsset();
  return (
    <Case slug="ftir" stage={FtirStage}
      lead="Atomic layer deposition builds a film one layer of atoms at a time, inside a sealed chamber. We built a chamber that lets infrared light through, a first step toward measuring the chemistry while the film grows."
      links={<><a href={asset('files/ALD-FTIR-Poster.pdf')}>Poster, PDF</a> <a href="https://scholarworks.boisestate.edu/icur/2022/poster_session/97/">Conference listing</a></>}>
      <Part title="Reading a film with light">
        <p>Different chemical bonds absorb different colors of infrared light. Shine a beam through a film as it grows, and the colors that go missing tell you what’s there. That’s Fourier-transform infrared spectroscopy, or FTIR.</p>
        <p>Films this thin are a basic part of modern chips. Watching the reaction as it happens would show how each layer forms, and not only how the film turned out.</p>
      </Part>
      <Part title="A window that holds a vacuum" side={<Figure caption="The beam runs down through the film while gas flows across it."><BeamPath /></Figure>}>
        <p>The beam needs an opening and the vacuum needs a seal. The windows do both. They’re disks of potassium bromide 20 millimeters across, a salt that infrared light passes through almost untouched.</p>
        <p>The chamber has six sides. One pair carries the reactor’s gas and another the beam from the spectrometer, a modified Nicolet Magna 550. Inside, the pressure is about a thousandth of normal. A tungsten mesh heats the sample to between 100 and 200 °C, and a thermocouple keeps it there.</p>
        <p>That heat could damage the spectrometer and disturb its readings, so the chamber sits on a long aluminum base that keeps the two apart.</p>
        <p>My part was researching the materials, and helping to build the chamber and connect it to the reactor.</p>
      </Part>
      <Part title="What we measured">
        <p>The spectrum at the top is our test: a sheet of polyethylene, measured through the finished chamber and traced from a photo of the lab screen. The three deep dips are where they should be, one for each way the plastic’s carbon and hydrogen bonds move.</p>
        <p>The signal was noisy. Watching a live deposition still needed new components to quiet it, and a modern computer to run the spectrometer.</p>
      </Part>
      <Part title="The poster">
        <p>Project SEED is a summer research program that the American Chemical Society runs for high school students. I was first author on the poster we presented at the Idaho Conference on Undergraduate Research in July 2022, with Anthony Donegan, our advisor Elton Graugnard and our mentor Steven M. Hues.</p>
      </Part>
      <Figure caption="ALD (atomic layer deposition) process monitoring with FTIR spectroscopy."><a href={asset('files/ALD-FTIR-Poster.pdf')}><img src={asset('media/poster-ftir-large.webp')} width={1800} height={1350} loading="lazy" alt="The research poster, with sections on the objective, background, methodology, results and future work." /></a></Figure>
    </Case>
  );
}
