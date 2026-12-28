import { setConsoleFunction } from 'three';

/** React Three Fiber still uses THREE.Clock, and three.js warns about it on every page. Everything else gets through. */
setConsoleFunction((type: 'log' | 'warn' | 'error', message: string, ...rest: unknown[]) => {
  if (!message.startsWith('THREE.Clock:')) console[type](message, ...rest);
});
