import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { slimSeason } from '../src/lib/slim.js';
import { indexSeason, hitRate, outcome, boardRows, measure, suggest } from '../src/lib/stats.js';
import { totals, gradeLeg, gradeSlip, encodeSlip, decodeSlip, toCsv, fanduelLink } from '../src/lib/slips.js';
import { toAmerican, toDecimal } from '../src/lib/odds.js';
const require = createRequire(import.meta.url);
const A = require('../../nba ftb shi/analyst.js'), H = require('../../nba ftb shi/scouting_history.js');
const read = p => JSON.parse(readFileSync(new URL('../public/data/' + p, import.meta.url)));
const season = read('season.json'), record = read('record.json'), slips = read('slips.json');
const byId = new Map(season.games.map(g => [g.id, g]));

test('trimmed season gives the original engine identical grades', { skip: !existsSync(process.env.FULL_SEASON || '') }, () => {
  const full = JSON.parse(readFileSync(process.env.FULL_SEASON)), slim = slimSeason(full);
  for (const date of ['2026-12-23', '2026-11-20']) {
    const run = d => { const s = H.snapshotForScope(A, d, { date, mode: 'pregame', phase: 'all', window: 0 }), c = H.gradeContext(s);
      return { teams: s.teamStats, last: s.lastLineups, c, players: Object.values(s.players).map(p => { const e = H.playerEvidence(s, p.id, p.team); return [p.id, p.team, p.position, e.scoutingDetail, e.ppg, H.historicalGrade(e, c)]; }) }; };
    const a = run(full), b = run(slim);
    assert.ok(a.players.length > 300);
    assert.deepEqual(b, a);
  }
});

test('leg grading agrees with every settled NBA leg in the published record', () => {
  const ids = new Map([...indexSeason(season).players.values()].map(p => [p.name, p.id]));
  let checked = 0; const wrong = [], unmatched = [];
  for (const t of record.tickets) for (const l of t.legs) {
    if (!['points', 'rebounds', 'assists', 'threes', 'steals', 'blocks', 'PRA', 'P+R', 'P+A', 'R+A'].includes(l.market) || !['win', 'loss', 'push', 'void'].includes(l.result) || (l.sport && l.sport !== 'nba')) continue;
    const g = season.games.find(g => g.date === t.date && [g.home, g.away].includes(l.team));
    if (!g) { unmatched.push(t.date + ' ' + l.player); continue; }
    const r = gradeLeg({ ...l, playerId: ids.get(l.player), fixtureId: g.id }, byId); checked++;
    if (r.result !== l.result || (Number.isFinite(l.actual) && r.result !== 'void' && r.actual !== l.actual)) wrong.push([t.date, l.player, l.market, l.side, l.line, l.result, l.actual, r]);
  }
  console.log('legs checked', checked, 'not in box scores yet', unmatched.length, [...new Set(unmatched.map(u => u.slice(0, 10)))].join(' '));
  assert.ok(checked > 100); assert.deepEqual(wrong, []);
});

test('hit counts match the ones published on slips', () => {
  const index = indexSeason(season); let same = 0, off = [], awaited = 0; const short = new Set(), late = new Map();
  for (const n of slips.nights) for (const g of n.games) for (const s of g.slips) for (const l of s.legs) {
    if (!['points', 'rebounds', 'assists', 'threes'].includes(l.market) || !Number.isFinite(l.hits)) continue;
    const rec = [...index.players.values()].find(p => p.name === l.player); if (!rec) continue;
    const m = { points: 'points', rebounds: 'rebounds', assists: 'assists', threes: 'threeMade' }[l.market];
    const logs = rec.logs.filter(x => x.date < n.date), h = hitRate(logs.map(x => x.s[m]), l.side, l.line);
    // A box score can land after the slip went out. Then one and the same later-added game must explain every leg of that team.
    if (h.n === l.n + 1) {
      const fits = logs.filter(g0 => { const q = hitRate(logs.filter(x => x !== g0).map(x => x.s[m]), l.side, l.line); return q.hits === l.hits && q.n === l.n; }).map(x => x.date);
      const key = n.date + ' ' + rec.team, prev = late.get(key); late.set(key, prev ? prev.filter(d => fits.includes(d)) : fits); continue;
    }
    if (h.hits === l.hits && h.n === l.n) same++; else if (h.n === l.n - 1) { awaited++; short.add(rec.team); } else off.push([n.date, l.player, l.market, l.line, l.hits + '/' + l.n, h.hits + '/' + h.n]);
  }
  console.log('slip legs identical', same, 'one game awaiting its box score', awaited, 'different', off.length, JSON.stringify(off.slice(0, 5)));
  console.log('added after the slip went out', JSON.stringify([...late]));
  for (const [key, dates] of late) assert.ok(dates.length, key + ' has no single late game that explains its counts');
  assert.ok(same > 50); assert.deepEqual(off, []);
  // Only the two teams in each game still awaiting its official box may be one game behind.
  assert.ok(short.size <= season.missing * 2, [...short].join());
});

test('odds, pushes and voids', () => {
  assert.equal(toAmerican(toDecimal(-110) ** 2), 264);
  assert.equal(outcome(8, 'over', 8), 'push'); assert.equal(outcome(8, 'at-least', 8), 'win'); assert.equal(outcome(7, 'under', 7.5), 'win');
  const g = season.games.at(-1), team = g.home, ps = g.teams[team].players, on = ps.find(p => p.played && p.points > 0), off = ps.find(p => !p.played);
  const leg = (p, line, american = 100) => ({ fixtureId: g.id, playerId: p.id, player: p.name, team, market: 'points', side: 'over', line, american, tip: g.scheduledTipoff, game: 'x' });
  const win = leg(on, on.points - 0.5), push = leg(on, on.points), loss = leg(on, on.points + 0.5);
  assert.equal(gradeSlip({ stake: 10, legs: [win, push] }, byId).net, 10);
  if (off) { const v = gradeSlip({ stake: 10, legs: [win, leg(off, 1.5)] }, byId); assert.equal(v.net, 10); assert.equal(v.legs[1].result, 'void'); }
  assert.equal(gradeSlip({ stake: 10, legs: [win, loss] }, byId).net, -10);
  assert.equal(gradeSlip({ stake: 10, legs: [win, { ...win, fixtureId: 'later' }] }, byId).result, 'pending');
  assert.equal(totals([win, push], 10).sameGame, true);
});

test('slip links survive a round trip and reject junk', () => {
  const s = { code: 'FS-ABC234', savedAt: '2026-12-23T00:00:00.000Z', stake: 5, legs: [{ fixtureId: '1', game: 'DEN @ LAC', tip: '2026-12-24T00:00Z', playerId: '9', player: 'N. Joki\u0107', team: 'DEN', market: 'points', side: 'over', line: 25.5, american: -110, marketId: '1.2', selectionId: '3' }] };
  assert.deepEqual(decodeSlip(encodeSlip(s)), s);
  for (const bad of ['', 'zzz', btoa('[1]'), btoa('{"a":1}')]) assert.equal(decodeSlip(bad), null);
  assert.match(fanduelLink(s.legs), /\?marketId=1\.2&selectionId=3$/);
  assert.match(fanduelLink([...s.legs, ...s.legs]), /marketId%5B0%5D=1\.2&selectionId%5B0%5D=3&marketId%5B1%5D=1\.2/);
  assert.match(toCsv([{ ...s, result: 'win', net: 1, legs: s.legs.map(l => ({ ...l, player: '=cmd', result: 'win' })) }]), /'=cmd/);
});

test('board and builder only use playable prices', { skip: !existsSync(process.env.ODDS || '') }, () => {
  const odds = JSON.parse(readFileSync(process.env.ODDS)), index = indexSeason(season);
  const fixtures = Object.values(odds.fixtures).filter(e => e.fixture.date === '2026-12-23').map(e => ({ id: e.fixture.id, home: e.fixture.home, away: e.fixture.away, tip: e.fixture.scheduledTipoff, state: 'pre' }));
  const args = { odds, fixtures, index, injuries: {}, now: Date.parse('2026-12-23T12:00Z'), date: '2026-12-23' };
  const rows = boardRows(args), alts = boardRows({ ...args, alternates: true });
  console.log('board rows', rows.length, 'alternates', alts.length, 'no history', rows.filter(r => !r.logs.length).map(r => r.player).join(', '));
  assert.ok(rows.length > 200 && alts.length > rows.length);
  assert.equal(boardRows({ ...args, now: Date.parse('2026-12-25T00:00Z') }).length, 0);
  const picks = suggest(rows, { legs: 4 }); assert.equal(picks.length, 4);
  assert.equal(new Set(picks.map(p => p.row.fixture.id)).size, 4);
  for (const p of picks) console.log(p.row.player, p.row.market, p.side, p.row.line, p.m.q.american, p.m.season.hits + '/' + p.m.season.n, p.m.l10.hits + '/10');
  const hurt = picks[0].row.playerId;
  assert.ok(!suggest(boardRows({ ...args, injuries: { [hurt]: { status: 'OUT' } } }), { legs: 4 }).some(p => p.row.playerId === hurt));
  assert.ok(measure(rows[0], 'over').price > 0);
});
