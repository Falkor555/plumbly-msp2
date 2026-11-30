import { vi } from 'vitest';

/**
 * jsdom n'a pas matchMedia. Seules les requêtes média citées correspondent ; sans argument : grand
 * écran, animations permises. Retiré après chaque test (unstubGlobals).
 */
export function simulerMatchMedia(...vraies: string[]): void {
  vi.stubGlobal('matchMedia', (requete: string) => ({ matches: vraies.includes(requete) }));
}
