import { upFrom, useRouter } from './router.tsx';

declare global {
  /** The files inside the one-file build: as addresses the browser can open, or as they are. */
  var packed: { address: (path: string) => string; bytes: (path: string) => Uint8Array<ArrayBuffer> } | undefined;
}

/** Gives the address of a file in `public`, from whichever page is showing. */
export function useAsset(): (path: string) => string {
  const { path } = useRouter();
  return (file) => globalThis.packed?.address(file) ?? `${upFrom(path) || './'}${file}`;
}

/** Reads a file in `public` into memory. `address` comes from `useAsset`. */
export async function readAsset(file: string, address: string): Promise<Uint8Array<ArrayBuffer>> {
  if (globalThis.packed) return globalThis.packed.bytes(file);
  const answer = await fetch(address);
  if (!answer.ok) throw new Error(`${address}: ${answer.status}`);
  return new Uint8Array(await answer.arrayBuffer());
}
