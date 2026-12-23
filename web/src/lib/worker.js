import { slimSeason } from './slim.js';
import { UPSTREAM } from './feeds.js';
// Fetch and trim the full season off the main thread so the page never stutters.
self.onmessage = async () => {
  try {
    const r = await fetch(UPSTREAM + 'data/seasons/2026-27.json', { cache: 'no-cache' });
    if (!r.ok) throw Error('HTTP ' + r.status);
    const d = await r.json();
    if (d?.meta?.season !== '2026-27' || d.meta.totalGames !== d.games.length || !d.games.length) throw Error('Season file failed its checks');
    self.postMessage({ season: slimSeason(d) });
  } catch (e) { self.postMessage({ error: e.message }); }
};
