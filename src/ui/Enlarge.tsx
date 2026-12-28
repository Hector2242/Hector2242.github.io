import { type CSSProperties, type MouseEvent, type ReactNode, useRef, useState } from 'react';

/** A picture with an address of its own, or a drawing made of elements. */
type EnlargeProps = { width: number; children: ReactNode } & ({ src: string; alt: string; height: number; large?: undefined } | { large: ReactNode; src?: undefined });

/** Opens a picture on top of the page, as wide as the window, or at its full size to scroll around in. On a phone it keeps a readable size. Without scripts it's a link to the file. */
export function Enlarge({ width, children, ...picture }: EnlargeProps) {
  const box = useRef<HTMLDialogElement>(null);
  const [full, setFull] = useState(false);
  const [opened, setOpened] = useState(false);
  const open = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    setOpened(true);
    box.current!.showModal();
  };
  return (
    <>
      {picture.src ? <a href={picture.src} onClick={open}>{children}</a> : <button type="button" className="enlarge" onClick={open}>{children}</button>}
      <dialog className="large" data-full={full || undefined} ref={box} aria-label="Larger picture" onClose={() => setFull(false)} onClick={(event) => { if (event.target === box.current) box.current.close(); }}>
        <form method="dialog">
          <button type="button" className="button size" onClick={() => setFull(!full)}>{full ? 'Fit the window' : 'Full size'}</button>
          <button className="button">Close</button>
        </form>
        <div tabIndex={0} style={{ '--full': `${width}px` } as CSSProperties}>
          {picture.src ? <img src={picture.src} alt={picture.alt} width={width} height={picture.height} loading="lazy" /> : opened && picture.large}
        </div>
      </dialog>
    </>
  );
}
