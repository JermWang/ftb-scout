import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UPSTREAM, ODDS_REF, RAW, ESPN, parseAssigned } from './feeds.js';
import { indexSeason } from './stats.js';
import { TEAM_IDS, teamCode } from './teams.js';

const A = () => window.FTBAnalyst, H = () => window.FTBScoutingHistory, Q = () => window.FTBProjectedLineups, L = () => window.FTBLineups;
export const today = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
export const addDays = (date, n) => new Date(Date.parse(date + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10);
const json = async (url, opts = {}) => { const r = await fetch(url, { signal: AbortSignal.timeout(15000), ...opts }); if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); };

function parseGames(d, date) {
  return (d.events || []).map(e => {
    const c = e.competitions?.[0], side = s => c?.competitors?.find(t => t.homeAway === s), home = side('home'), away = side('away');
    if (!home || !away) return null;
    const o = c.odds?.[0], type = e.season?.type;
    return {
      id: String(e.id), date, tip: e.date, home: teamCode(home.team.abbreviation), away: teamCode(away.team.abbreviation), state: e.status?.type?.state || 'pre', status: e.status?.type?.shortDetail || '',
      off: /postpon|cancel|suspend/i.test(e.status?.type?.description || ''), homeScore: Number(home.score) || 0, awayScore: Number(away.score) || 0,
      homeRecord: home.records?.[0]?.summary || '', awayRecord: away.records?.[0]?.summary || '', spread: o?.details || null, total: o?.overUnder ?? null, book: o?.provider?.displayName || o?.provider?.name || null,
      tv: c.broadcasts?.flatMap(b => b.names || [])[0] || null, season: e.season?.year ? `${e.season.year - 1}-${String(e.season.year).slice(-2)}` : null, phase: type === 1 ? 'preseason' : type === 3 ? 'playoffs' : type === 5 ? 'play-in' : 'regular-season',
    };
  }).filter(Boolean).sort((a, b) => a.tip.localeCompare(b.tip) || a.id.localeCompare(b.id));
}
// Shape the original lineup engine expects.
export const engineFixture = g => ({ id: g.id, date: g.date, home: g.home, away: g.away, scheduledTipoff: g.tip, status: g.state, statusText: g.status, phase: g.phase, season: g.season });

export function useLive() {
  const [date, setDate] = useState(today), [now, setNow] = useState(Date.now);
  const [season, setSeason] = useState(null), [odds, setOdds] = useState(null), [games, setGames] = useState([]), [gamesFor, setGamesFor] = useState(null);
  const [injuries, setInjuries] = useState({}), [rosters, setRosters] = useState({}), [lineups, setLineups] = useState({ confirmed: {}, projected: {} });
  const [slips, setSlips] = useState(null), [record, setRecord] = useState(null), [status, setStatus] = useState({});
  const mark = useCallback((k, state, error = null) => setStatus(s => ({ ...s, [k]: { state, error, at: state === 'ok' ? Date.now() : s[k]?.at || null } })), []);
  const seasonRef = useRef(null), dateRef = useRef(date); dateRef.current = date;

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t); }, []);

  // Season: bundled snapshot first, then swap in the live file when it is newer.
  const checkSeason = useCallback(async () => {
    try {
      const m = await json(UPSTREAM + 'deployment-manifest.json', { cache: 'no-cache' });
      const have = seasonRef.current;
      if (have && m.currentSeasonGames <= have.games.length) return mark('stats', 'ok');
      const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      const r = await new Promise((ok, no) => { w.onmessage = e => ok(e.data); w.onerror = () => no(Error('Stats update failed')); w.postMessage(1); }).finally(() => w.terminate());
      if (r.error) throw Error(r.error);
      seasonRef.current = r.season; setSeason(r.season); mark('stats', 'ok');
    } catch (e) { mark('stats', seasonRef.current ? 'stale' : 'error', e.message); }
  }, [mark]);
  useEffect(() => {
    let dead = false;
    json('data/season.json', { signal: AbortSignal.timeout(60000) }).then(d => { if (!dead && !seasonRef.current) { seasonRef.current = d; setSeason(d); } }).catch(() => {}).finally(() => { if (!dead) checkSeason(); });
    const t = setInterval(checkSeason, 15 * 60000);
    return () => { dead = true; clearInterval(t); };
  }, [checkSeason]);

  const loadPublished = useCallback(() => Promise.all([['slips_data.js', 'FTB_SLIPS', 'data/slips.json', setSlips, 'slips'], ['my_bets_data.js', 'FTB_MY_BETS', 'data/record.json', setRecord, 'record']].map(async ([file, name, local, set, key]) => {
    try { const r = await fetch(UPSTREAM + file, { cache: 'no-cache', signal: AbortSignal.timeout(15000) }); if (!r.ok) throw Error('HTTP ' + r.status); set(parseAssigned(await r.text(), name)); mark(key, 'ok'); }
    catch (e) { const d = await json(local).catch(() => null); set(old => old || d); mark(key, d ? 'stale' : 'error', e.message); }
  })), [mark]);

  const loadOdds = useCallback(async () => {
    try {
      let ref = 'nba-live-odds';
      // The commit id skips the five-minute file cache; the branch name still works when the API is rate limited.
      try { ref = (await json(ODDS_REF, { cache: 'no-store' })).object.sha; } catch { /* branch copy */ }
      const d = await json(RAW + ref + '/odds.json');
      if (!window.FTBEVServiceCheck(d)) throw Error('Unexpected price file');
      setOdds(d); mark('prices', 'ok');
    } catch (e) { mark('prices', 'error', e.message); }
  }, [mark]);

  const loadGames = useCallback(async () => {
    const d = dateRef.current;
    try { const g = parseGames(await json(ESPN + 'scoreboard?limit=100&dates=' + d.replace(/-/g, '')), d); if (dateRef.current !== d) return; setGames(g); setGamesFor(d); mark('schedule', 'ok'); }
    catch (e) { if (dateRef.current === d) { setGamesFor(d); mark('schedule', 'error', e.message); } }
  }, [mark]);
  const loadInjuries = useCallback(async () => {
    try { const r = H().parseInjuries(await json(ESPN + 'injuries'), new Date().toISOString()); setInjuries(old => H().mergeInjuries(old, r.entries)); mark('injuries', 'ok'); }
    catch (e) { mark('injuries', 'error', e.message); }
  }, [mark]);

  useEffect(() => { setGames([]); setLineups({ confirmed: {}, projected: {} }); loadGames(); }, [date, loadGames]);
  useEffect(() => {
    const all = () => { if (document.visibilityState === 'visible') { loadOdds(); loadPublished(); loadInjuries(); } };
    all(); const t = setInterval(all, 5 * 60000); document.addEventListener('visibilitychange', all);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', all); };
  }, [loadOdds, loadPublished, loadInjuries]);
  const anyLive = games.some(g => g.state === 'in');
  useEffect(() => { const t = setInterval(() => document.visibilityState === 'visible' && loadGames(), anyLive ? 30000 : 180000); return () => clearInterval(t); }, [anyLive, loadGames]);

  const teamKey = games.flatMap(g => [g.home, g.away]).filter(t => TEAM_IDS[t]).sort().join();
  useEffect(() => {
    if (!teamKey) return; let dead = false;
    Promise.all(teamKey.split(',').map(async team => {
      try {
        const d = await json(`${ESPN}teams/${TEAM_IDS[team]}/roster`);
        return [team, (d.athletes || []).flatMap(g => (Array.isArray(g.items) ? g.items : [g])).filter(p => p.id && p.displayName).map(p => ({ id: String(p.id), name: p.displayName, short: p.lastName || p.displayName, team, jersey: p.jersey || '', rawPosition: p.position?.abbreviation || '' }))];
      } catch { return null; }
    })).then(r => { if (dead) return; const ok = r.filter(Boolean); setRosters(Object.fromEntries(ok)); mark('rosters', ok.length === r.length ? 'ok' : ok.length ? 'stale' : 'error'); });
    return () => { dead = true; };
  }, [teamKey, mark]);

  const lineupInput = useRef(); lineupInput.current = { games, rosters, injuries, date };
  const loadLineups = useCallback(async () => {
    const { games, rosters, injuries, date } = lineupInput.current;
    if (!Object.keys(rosters).length) return;
    // ESPN blocks browser reads of depth charts, so go straight to the published captures.
    const fetcher = (url, o) => (url.includes('depthcharts') || url.includes('stats.nba.com') ? Promise.reject(Error('use capture')) : fetch(url, o));
    try { const r = await Q().load({ date, fixtures: games.map(engineFixture), rosters, injuries, officialParser: L().parse, fetcher }); if (lineupInput.current.date === date) { setLineups(r); mark('lineups', Object.keys(r.confirmed).length || Object.keys(r.projected).length ? 'ok' : 'stale'); } }
    catch (e) { mark('lineups', 'error', e.message); }
  }, [mark]);
  useEffect(() => { loadLineups(); }, [rosters, injuries, loadLineups]);
  useEffect(() => { const t = setInterval(() => document.visibilityState === 'visible' && loadLineups(), 5 * 60000); return () => clearInterval(t); }, [loadLineups]);

  const index = useMemo(() => (season ? indexSeason(season) : null), [season]);
  const gamesById = useMemo(() => new Map((season?.games || []).map(g => [g.id, g])), [season]);
  const openers = useMemo(() => {
    if (!season) return null;
    const snap = H().snapshotForScope(A(), season, { date, mode: 'pregame', phase: 'all', window: 0 }), ctx = H().gradeContext(snap);
    const player = (id, team) => { const e = H().playerEvidence(snap, id, team); return { ...e, id: String(id), team, detail: e.scoutingDetail, grade: H().historicalGrade(e, ctx) }; };
    return { snap, player, baseline: ctx.baseline };
  }, [season, date]);

  return { date, setDate, now, season, index, gamesById, openers, odds, games, gamesReady: gamesFor === date, injuries, rosters, lineups, slips, record, status };
}

const SLOTS = ['PG', 'SG', 'SF', 'PF', 'C'];
// Starting five: confirmed, then projected, then whoever started last time out. The source is always labelled.
export function startingFive(live, game, team) {
  const view = Q().teamView(team, engineFixture(game), live.lineups, live.now), roster = live.rosters[team] || [], info = id => roster.find(p => p.id === String(id));
  const from = live.gamesById.get(game.id);
  const build = (list, kind) => ({ kind, players: list.map(p => ({ ...p, id: String(p.id), jersey: info(p.id)?.jersey || '', short: info(p.id)?.short || p.name?.split(' ').slice(1).join(' ') || p.name })) });
  const fill = players => {
    const order = { G: 0, F: 1, C: 2 }, five = [...players].sort((a, b) => (order[a.rawPosition?.[0]] ?? 1) - (order[b.rawPosition?.[0]] ?? 1));
    return five.map((p, i) => ({ id: p.id, name: p.name, position: SLOTS[i] }));
  };
  if (from) return build(fill(from.teams[team].players.filter(p => p.starter)), 'started');
  if (view.players.length === 5) return build(view.players, view.kind);
  const last = live.openers?.snap.lastLineups[team], box = live.openers?.snap.rosters[team];
  if (!last || !box) return { kind: 'none', players: [] };
  return build(fill(last.ids.map(id => box.find(p => p.id === id)).filter(Boolean)), 'last');
}
export const FIVE_LABEL = { confirmed: 'Confirmed starters', projected: 'Projected starters', last: 'Last game\u2019s starters', started: 'Started this game', none: 'Lineup not available' };
