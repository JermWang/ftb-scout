// Copies the original engine and fonts, and takes a trimmed snapshot of the verified season for a fast first load.
import { mkdir, copyFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { slimSeason } from '../src/lib/slim.js';
import { UPSTREAM, parseAssigned } from '../src/lib/feeds.js';
const web = path.resolve(import.meta.dirname, '..'), src = path.resolve(web, '..', 'nba ftb shi'), pub = path.join(web, 'public');
await Promise.all(['engine', 'fonts', 'data'].map(d => mkdir(path.join(pub, d), { recursive: true })));
for (const f of ['analyst.js', 'readiness_policy.js', 'scouting_history.js', 'lineups.js', 'lineup_projections.js']) await copyFile(path.join(src, f), path.join(pub, 'engine', f));
for (const f of await readdir(path.join(src, 'vendor/fonts'))) await copyFile(path.join(src, 'vendor/fonts', f), path.join(pub, 'fonts', f));
const get = async p => { const r = await fetch(UPSTREAM + p); if (!r.ok) throw Error(p + ' HTTP ' + r.status); return r; };
const [season, slips, bets] = await Promise.all([get('data/seasons/2026-27.json').then(r => r.json()), get('slips_data.js').then(r => r.text()), get('my_bets_data.js').then(r => r.text())]);
if (season.meta.totalGames !== season.games.length || season.games.length < 400) throw Error('Season snapshot is incomplete');
const slim = JSON.stringify(slimSeason(season));
await writeFile(path.join(pub, 'data/season.json'), slim);
await writeFile(path.join(pub, 'data/slips.json'), JSON.stringify(parseAssigned(slips, 'FTB_SLIPS')));
await writeFile(path.join(pub, 'data/record.json'), JSON.stringify(parseAssigned(bets, 'FTB_MY_BETS')));
console.log(season.games.length, 'games through', season.meta.asOfDate, (slim.length / 1e6).toFixed(1) + ' MB');
