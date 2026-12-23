import { toDecimal, toAmerican } from './odds.js';
import { marketOf, outcome } from './stats.js';

const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, '').replace(/[^a-z0-9]/g, '');

// Exact name first, then a unique initial + surname match ("S Gilgeous-Alexander").
function byName(players, name) {
  const exact = players.filter(x => norm(x.name) === norm(name));
  if (exact.length === 1) return exact[0];
  const [first, ...rest] = String(name).trim().split(/\s+/);
  if (first.replace('.', '').length !== 1 || !rest.length) return null;
  const near = players.filter(x => { const [f, ...r] = x.name.split(/\s+/); return norm(f)[0] === norm(first) && norm(r.join(' ')) === norm(rest.join(' ')); });
  return near.length === 1 ? near[0] : null;
}

export const legFromQuote = (q, f, extra = {}) => ({
  key: q.key, fixtureId: f.id, game: f.away + ' @ ' + f.home, tip: f.tip, playerId: q.playerId, player: q.player, team: q.team,
  market: q.market, side: q.side, line: q.line, american: q.american, marketId: q.marketId, selectionId: q.selectionId, pricedAt: q.capturedAt, ...extra,
});
export const sameBet = (a, b) => a.fixtureId === b.fixtureId && a.player === b.player && a.market === b.market;

export function totals(legs, stake) {
  if (!legs.length) return { decimal: null, american: null, payout: null, profit: null, sameGame: false };
  const decimal = legs.reduce((d, l) => d * toDecimal(l.american), 1);
  return {
    decimal, american: toAmerican(decimal), payout: stake > 0 ? stake * decimal : null, profit: stake > 0 ? stake * (decimal - 1) : null,
    sameGame: new Set(legs.map(l => l.fixtureId)).size < legs.length,
  };
}

export function fanduelLink(legs) {
  const usable = legs.filter(l => l.marketId && l.selectionId);
  if (!usable.length || usable.length !== legs.length) return null;
  if (usable.length === 1) return `https://sportsbook.fanduel.com/addToBetslip?marketId=${encodeURIComponent(usable[0].marketId)}&selectionId=${encodeURIComponent(usable[0].selectionId)}`;
  return 'https://sportsbook.fanduel.com/addToBetslip?' + usable.map((l, i) => `marketId%5B${i}%5D=${encodeURIComponent(l.marketId)}&selectionId%5B${i}%5D=${encodeURIComponent(l.selectionId)}`).join('&');
}

export function gradeLeg(leg, gamesById) {
  const g = gamesById.get(leg.fixtureId);
  if (!g) return { result: 'pending', actual: null };
  if (leg.market === 'first-team-basket') {
    const s = g.firstScores?.[leg.team], p = g.teams[leg.team]?.players.find(x => x.id === leg.playerId);
    if (!s) return { result: 'review', actual: null };
    if (!p?.starter) return { result: 'void', actual: null };
    return { result: s.id === leg.playerId ? 'win' : 'loss', actual: null };
  }
  const m = marketOf(leg.market);
  // Search both teams: published slips can carry a different team code.
  const all = Object.values(g.teams).flatMap(t => t.players);
  const p = leg.playerId ? all.find(x => x.id === leg.playerId) : byName(all, leg.player);
  // A known player who is absent from the final box never took the floor.
  if (m && !p && leg.playerId) return { result: 'void', actual: null };
  if (!m || !p) return { result: 'review', actual: null };
  if (!p.played) return { result: 'void', actual: null };
  const actual = m.get(p);
  return { result: outcome(actual, leg.side, leg.line) || 'review', actual };
}

export function gradeSlip(slip, gamesById) {
  const legs = slip.legs.map(l => ({ ...l, ...gradeLeg(l, gamesById) }));
  const has = r => legs.some(l => l.result === r);
  const live = legs.filter(l => l.result === 'win');
  let result = has('loss') ? 'loss' : has('review') ? 'review' : has('pending') ? 'pending' : live.length ? 'win' : 'void';
  // Pushed and voided legs drop out of the price, the way a sportsbook settles them.
  const decimal = live.reduce((d, l) => d * toDecimal(l.american), 1);
  const net = result === 'win' ? slip.stake * (decimal - 1) : result === 'loss' ? -slip.stake : 0;
  return { ...slip, legs, result, net, returned: result === 'win' ? slip.stake * decimal : result === 'void' ? slip.stake : 0 };
}

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCode = () => 'FS-' + [...crypto.getRandomValues(new Uint8Array(6))].map(b => ALPHABET[b % ALPHABET.length]).join('');
export const firstTip = legs => Math.min(...legs.map(l => Date.parse(l.tip)));

const FIELDS = ['fixtureId', 'game', 'tip', 'playerId', 'player', 'team', 'market', 'side', 'line', 'american', 'marketId', 'selectionId'];
export function encodeSlip(slip) {
  const body = JSON.stringify([1, slip.code, slip.savedAt, slip.stake, slip.legs.map(l => FIELDS.map(f => l[f] ?? null))]);
  return btoa(String.fromCharCode(...new TextEncoder().encode(body))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeSlip(text) {
  try {
    const [v, code, savedAt, stake, legs] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    if (v !== 1 || !Array.isArray(legs) || !legs.length || legs.length > 25) return null;
    const out = legs.map(row => Object.fromEntries(FIELDS.map((f, i) => [f, row[i]])));
    if (out.some(l => typeof l.player !== 'string' || typeof l.market !== 'string' || !Number.isFinite(l.american) || Math.abs(l.american) < 100 || !Number.isFinite(Date.parse(l.tip)))) return null;
    return { code: String(code).slice(0, 12), savedAt: String(savedAt), stake: Number(stake) || 0, legs: out };
  } catch { return null; }
}

export function toCsv(slips) {
  const cell = v => { let s = String(v ?? ''); if (/^[=+@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = ['code', 'saved_at', 'saved_before_tip', 'result', 'stake', 'net', 'leg', 'game', 'player', 'market', 'side', 'line', 'price', 'actual', 'leg_result'];
  const rows = slips.flatMap(s => s.legs.map((l, i) => [s.code, s.savedAt, Date.parse(s.savedAt) < firstTip(s.legs), s.result, s.stake, s.net.toFixed(2), i + 1, l.game, l.player, l.market, l.side, l.line, l.american, l.actual, l.result]));
  return [head, ...rows].map(r => r.map(cell).join(',')).join('\n');
}
