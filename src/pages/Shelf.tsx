import { useAsset } from '../asset.ts';

const PAPERS = [
  { name: 'ALD process monitoring with FTIR spectroscopy', note: 'First author. Poster at the Idaho Conference on Undergraduate Research, July 2022', file: 'files/ALD-FTIR-Poster.pdf', image: 'media/poster-ftir.webp', width: 800, height: 600 },
  { name: 'Deep learning for binary reverse engineering', note: 'Co-author. Six-page paper, December 2026', file: 'files/Function-Boundary-Identification.pdf', image: 'media/paper-functions.webp', width: 520, height: 673 },
  { name: 'Opportunities, challenges and the future of AI', note: 'One of nine authors. Poster, December 2025', file: 'files/Future-of-AI-Poster.pdf', image: 'media/poster-ai.webp', width: 800, height: 600 },
  { name: 'Runtime safety monitors', note: 'Four pages of results, spring 2026', file: 'files/Runtime-Safety-Monitors-Results.pdf', image: 'media/paper-monitors.webp', width: 520, height: 673 },
];

const ELSEWHERE = [
  { name: 'Ownership and regulation of underwater data centers', note: 'Co-author. Poster at Boise State’s undergraduate research showcase, April 2024', url: 'https://scholarworks.boisestate.edu/under_showcase_2024/111/' },
  { name: 'AI data centers', note: 'Talk for my team at the AAAS S-STEM Scholars meeting in Chicago, November 2024', url: 'https://sstemrec.aaas.org/event/2024-s-stem-scholars-pi-meeting/' },
  { name: 'Companion poster to the FTIR work', note: 'Co-author. Idaho Conference on Undergraduate Research, July 2022', url: 'https://scholarworks.boisestate.edu/icur/2022/poster_session/134/' },
];

export function Shelf() {
  const asset = useAsset();
  return (
    <section className="research" id="research">
      <h2>Posters, papers and talks</h2>
      <ul className="shelf">
        {PAPERS.map(({ name, note, file, image, width, height }) => (
          <li key={file} style={{ '--shape': width / height } as React.CSSProperties}>
            <a href={asset(file)}>
              <img src={asset(image)} width={width} height={height} alt="" loading="lazy" />
              <b>{name}</b>
              <span>{note}</span>
            </a>
          </li>
        ))}
      </ul>
      <ul className="elsewhere">
        {ELSEWHERE.map(({ name, note, url }) => <li key={url}><a href={url}>{name}</a><span>{note}</span></li>)}
      </ul>
    </section>
  );
}
