export const isDevMode = (query = new URLSearchParams(globalThis.location?.search)) => query.has('dev');

export function isDevMenu(query: URLSearchParams): boolean {
  return isDevMode(query) && !['region', 'boss', 'scene', 'moment', 'foes', 'shot', 'bench', 'train', 'nointro', 'turn', 'round2'].some(key => query.has(key));
}

/** Keep display overrides when moving between previews. Other flags belong to the individual route. */
export function devHref(query: URLSearchParams, route: Record<string, string | number> = {}): string {
  const next = new URLSearchParams();
  for (const key of ['tier', 'touch', 'fps']) if (query.has(key)) next.set(key, query.get(key)!);
  for (const [key, value] of Object.entries(route)) next.set(key, String(value));
  return next.size ? `?dev&${next}` : '?dev';
}

export function devScene(query: URLSearchParams) {
  if (!isDevMode(query) || query.has('moment')) return null;
  const scene = query.get('scene');
  return scene === 'intro' || scene === 'turn' || scene === 'ending' || scene === 'prologue' ? scene : null;
}
