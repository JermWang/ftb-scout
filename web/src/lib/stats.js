import { implied } from './odds.js';

export const MARKETS = {
  points: { label: 'Points', short: 'PTS', get: p => p.points },
  rebounds: { label: 'Rebounds', short: 'REB', get: p => p.rebounds },
  assists: { label: 'Assists', short: 'AST', get: p => p.assists },
  threes: { label: 'Threes', short: '3PM', get: p => p.threeMade },
};
// Extra markets appear on published slips and only need grading.
const EXTRA = {
  steals: { label: 'Steals', get: p => p.steals }, blocks: { label: 'Blocks', get: p => p.blocks },
  PRA: { label: 'Pts + reb + ast', get: p => p.points + p.rebounds + p.assists },
  'P+R': { label: 'Pts + reb', get: p => p.points + p.rebounds },
  'P+A': { label: 'Pts + ast', get: p => p.points + p.assists },
  'R+A': { label: 'Reb + ast', get: p => p.rebounds + p.assists },
};
export const marketOf = m => MARKETS[m] || EXTRA[m] || null;
const FIRST = ['first-team-basket', 'first-team-score-including-free-throws'];
export const marketLabel = m => (FIRST.includes(m) ? 'First team basket' : marketOf(m)?.label || String(m).replace(/-/g, ' '));
export const lineText = l => l.side === 'yes' ? 'Yes' : FIRST.includes(l.market) ? '' : l.side === 'at-least' ? l.line + '+' : (l.side === 'over' ? 'Over ' : 'Under ') + l.line;

export const outcome = (value, side, line) => {
  if (!Number.isFinite(value)) return null;
  if (side === 'at-least') return value >= line ? 'win' : 'loss';
  if (value === line) return 'push';
  return (side === 'under' ? value < line : value > line) ? 'win' : 'loss';
};
export function hitRate(values, side, line) {
  let hits = 0, n = 0;
  for (const v of values) { const o = outcome(v, side, line); if (o === 'win') { hits++; n++; } else if (o === 'loss') n++; }
  return { hits, n, rate: n ? hits / n : null };
}

const group = p => String(p.rawPosition || '').trim().toUpperCase()[0];
export const rankText = d => (d.rank <= d.of / 2 ? [nth(d.rank), 'most allowed'] : [nth(d.of + 1 - d.rank), 'fewest allowed']);
export const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
export const groupName = g => ({ G: 'guards', F: 'forwards', C: 'centers' }[g] || 'players');

// Player game logs plus what every defense allows each position group, per 48 player-minutes.
export function indexSeason(season) {
  const players = new Map(), allowed = {};
  const games = [...season.games].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  for (const g of games) for (const team of [g.away, g.home]) {
    const opp = team === g.home ? g.away : g.home;
    for (const p of g.teams[team].players) {
      const rec = players.get(p.id) || { id: p.id, logs: [] };
      Object.assign(rec, { name: p.name, team, group: group(p) || rec.group });
      players.set(p.id, rec);
      if (!p.played) continue;
      rec.logs.push({ gameId: g.id, date: g.date, team, opp, home: team === g.home, starter: p.starter, minutes: p.minutes, s: p });
      const cell = ((allowed[opp] ||= {})[group(p)] ||= { min: 0, points: 0, rebounds: 0, assists: 0, threes: 0 });
      cell.min += p.minutes;
      for (const m in MARKETS) cell[m] += MARKETS[m].get(p) || 0;
    }
  }
  const ranks = {};
  for (const gr of ['G', 'F', 'C']) for (const m in MARKETS) {
    const rows = Object.entries(allowed).filter(([, v]) => v[gr]?.min).map(([team, v]) => [team, (v[gr][m] / v[gr].min) * 48]).sort((a, b) => b[1] - a[1]);
    rows.forEach(([team, rate], i) => { ((ranks[team] ||= {})[gr] ||= {})[m] = { rank: i + 1, of: rows.length, rate }; });
  }
  return { players, ranks, through: games.at(-1)?.date || null, count: games.length };
}

export function boardRows({ odds, fixtures, index, injuries, now, date, alternates = false }) {
  const rows = [];
  for (const f of fixtures) {
    const entry = odds?.fixtures?.[f.id];
    if (!entry || f.state !== 'pre' || now >= Date.parse(f.tip)) continue;
    const by = new Map();
    for (const q of entry.quotes) {
      if (!MARKETS[q.market] || q.marketStatus !== 'OPEN' || q.runnerStatus !== 'ACTIVE' || ![f.home, f.away].includes(q.team)) continue;
      const k = q.playerId + '|' + q.market;
      const r = by.get(k) || { player: q.player, playerId: q.playerId, team: q.team, market: q.market, alts: [] };
      if (q.side === 'at-least') r.alts.push(q); else r[q.side] = q;
      by.set(k, r);
    }
    for (const [k, r] of by) {
      const rec = index.players.get(r.playerId), logs = (rec?.logs || []).filter(l => l.date < date);
      const opp = r.team === f.home ? f.away : f.home;
      const base = { ...r, fixture: f, opp, logs, values: logs.map(l => MARKETS[r.market].get(l.s)), injury: injuries[r.playerId] || null, defense: index.ranks[opp]?.[rec?.group]?.[r.market] || null, group: rec?.group };
      base.alts.sort((a, b) => a.line - b.line);
      if (!alternates && r.over && r.under && r.over.line === r.under.line) rows.push({ ...base, key: k, line: r.over.line, sides: { over: r.over, under: r.under } });
      if (alternates) for (const q of r.alts) if (q.american >= -400 && q.american <= 400) rows.push({ ...base, key: k + '|' + q.line, line: q.line, sides: { over: q } });
    }
  }
  return rows;
}

export function measure(row, side) {
  const q = row.sides[side];
  if (!q) return null;
  const season = hitRate(row.values, q.side, q.line), l10 = hitRate(row.values.slice(-10), q.side, q.line), l5 = hitRate(row.values.slice(-5), q.side, q.line);
  const price = implied(q.american);
  return { q, season, l10, l5, price, gap: season.n ? season.rate - price : null };
}

const isRisky = i => i && !['PROBABLE', 'AVAILABLE', 'ACTIVE'].includes(i.status);
export { isRisky };

// Picks legs whose hit rate, both this season and over the last ten, sits furthest above the price.
export function suggest(rows, { legs = 3, min = -200, max = 150, markets = null, perGame = 1, skip = 0 } = {}) {
  const pool = [];
  for (const row of rows) {
    if (isRisky(row.injury) || (markets && !markets.includes(row.market))) continue;
    for (const side of ['over', 'under']) {
      const m = measure(row, side);
      if (!m || m.season.n < 12 || m.q.american < min || m.q.american > max) continue;
      const score = Math.min(m.season.rate, m.l10.rate ?? 0) - m.price;
      if (score > 0) pool.push({ row, side, m, score });
    }
  }
  pool.sort((a, b) => b.score - a.score || a.row.player.localeCompare(b.row.player));
  const out = [], games = {}, seen = new Set();
  for (const c of pool.slice(skip % Math.max(1, pool.length)).concat(pool.slice(0, skip % Math.max(1, pool.length)))) {
    const g = c.row.fixture.id;
    if (seen.has(c.row.playerId) || (games[g] || 0) >= perGame) continue;
    seen.add(c.row.playerId); games[g] = (games[g] || 0) + 1; out.push(c);
    if (out.length === legs) break;
  }
  return out;
}
