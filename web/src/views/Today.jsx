import { useMemo, useRef, useState } from 'react';
import { useApp, Price, Team, Injury, Bars, dayOf, timeOf, zone } from '../ui.jsx';
import { startingFive, FIVE_LABEL } from '../lib/live.js';
import { teamName, sideStyle } from '../lib/teams.js';
import { FullCourt } from './Court.jsx';
import { useBoard, PropRow } from './Props.jsx';
import { MARKETS, measure, suggest } from '../lib/stats.js';
import { fmtPct, fmtMoney } from '../lib/odds.js';

function OnFloor({ p, team, game }) {
  const { live, openPlayer } = useApp(), e = live.openers.player(p.id, team), d = e.detail, logs = (live.index.players.get(p.id)?.logs || []).filter(l => l.date < live.date), quotes = (live.odds?.fixtures?.[game.id]?.quotes || []).filter(q => q.playerId === p.id && q.marketStatus === 'OPEN');
  const ftb = quotes.find(q => q.market === 'first-team-basket');
  return (
    <section className="onfloor" aria-live="polite" style={sideStyle(team, game)}>
      <header><span className="jersey">{p.jersey || p.position}</span><div><h2>{p.name}</h2><p>{teamName(team)}, {p.position} <Injury i={live.injuries[p.id]} /></p></div></header>
      <div className="opener"><div><b>{d.ftbMade || 0}</b><span>first team baskets in {d.gp || 0} games</span></div><div><b>{fmtPct(e.startRate)}</b><span>when starting</span></div><div><b>{e.grade.letter}</b><span>{e.grade.rated ? 'opener grade' : 'not graded yet'}</span></div></div>
      {ftb && <Price wide q={ftb} fixture={game} label="First team basket" />}
      <ul className="mini">{Object.entries(MARKETS).map(([k, m]) => { const o = quotes.find(q => q.market === k && q.side === 'over'), u = quotes.find(q => q.market === k && q.side === 'under' && q.line === o?.line), vals = logs.map(l => m.get(l.s)), avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0; return <li key={k}><div><b>{o ? o.line : avg.toFixed(1)}</b><span>{m.label}{o ? '' : ' avg'}</span></div>{avg > 0 || o ? <Bars logs={logs} get={m.get} side="over" line={o?.line ?? avg} height={28} /> : <span />}{o ? <div className="prices"><Price q={o} fixture={game} label="Over" /><Price q={u} fixture={game} label="Under" /></div> : <span className="noprice">{game.state === 'pre' ? 'No line yet' : 'No open line'}</span>}</li>; })}</ul>
      <button className="btn quiet" onClick={() => openPlayer({ id: p.id, team, fixture: game })}>Full game log</button>
    </section>
  );
}

function Split({ label, a, b, game, fmt = v => v.toFixed(0) + '%' }) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const share = (a / (a + b || 1)) * 100;
  return <div className="split"><b>{fmt(a)}</b><div><span>{label}</span><i style={{ '--a': share + '%' }} aria-hidden="true"><em style={sideStyle(game.away, game)} /><em style={sideStyle(game.home, game)} /></i></div><b>{fmt(b)}</b></div>;
}

export default function Today() {
  const { live, gameId, setGameId } = useApp(), { games, openers, now } = live, [sel, setSel] = useState(null), panel = useRef(null);
  // On a phone the numbers sit below the court, so bring them up after a tap.
  const pick = p => { setSel(p.id); if (matchMedia('(max-width: 960px)').matches) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })); };
  const game = games.find(g => g.id === gameId) || games.find(g => g.state === 'in') || games.find(g => g.state === 'pre' && !g.off && now < Date.parse(g.tip)) || games[0];
  const fives = useMemo(() => (game && openers ? { away: startingFive(live, game, game.away), home: startingFive(live, game, game.home) } : null), [game, openers, live.lineups, live.rosters, live.gamesById, Math.floor(now / 60000)]);
  const everyone = fives ? [...fives.away.players.map(p => [p, game.away]), ...fives.home.players.map(p => [p, game.home])] : [];
  const lead = everyone.map(([p, t]) => [p, t, openers.player(p.id, t)]).sort((a, b) => (b[2].grade.score || 0) - (a[2].grade.score || 0))[0];
  const chosen = everyone.find(([p]) => p.id === sel) || lead;
  const board = useBoard(), top = useMemo(() => suggest(board, { legs: 6, perGame: 2 }), [board]), ts = openers?.snap.teamStats || {}, slipNight = live.slips?.nights?.[0], rec = live.record?.summary;
  const ppg = useMemo(() => { const sum = {}; for (const g of live.season?.games || []) if (g.date < live.date) for (const t of [g.away, g.home]) { const v = g.teams[t]?.points; if (Number.isFinite(v)) (sum[t] ??= []).push(v); } return Object.fromEntries(Object.entries(sum).map(([t, v]) => [t, v.reduce((a, b) => a + b, 0) / v.length])); }, [live.season, live.date]);
  const caption = (p, t, long) => { const e = openers.player(p.id, t), n = e.detail.starts || 0; return n ? (long ? `Scored first for the team in ${e.detail.starterWins} of ${n} starts` : `${e.detail.starterWins} of ${n}`) : long ? 'No starts yet' : 'No starts'; };
  if (!game) return <div className="page-head"><h1>{live.gamesReady ? 'No games ' + (live.status.schedule?.state === 'error' ? 'loaded' : 'on ' + dayOf(live.date, { weekday: 'long' })) : 'Loading the schedule'}</h1><p>{live.gamesReady ? 'Pick another day above.' : ''}</p></div>;
  const same = fives && fives.away.kind === fives.home.kind;
  return (
    <>
      <section className="hero" aria-label={`${teamName(game.away)} at ${teamName(game.home)}`}>
        <div className="hero-head"><h1>{teamName(game.away)} <span>at</span> {teamName(game.home)}</h1><p>{game.state === 'pre' ? `${timeOf(game.tip)} ${zone()}` : `${game.awayScore}\u2013${game.homeScore}, ${game.status}`}{game.tv && game.state === 'pre' ? `, ${game.tv}` : ''}{game.spread && game.state === 'pre' ? ` \u00b7 ${game.spread}, total ${game.total}` : ''}</p></div>
        <p className="hero-sub">Who scores first? Tap a starter. The small number shows how many of those starts opened the team's scoring.</p>
        <div className="hero-grid">
          <div className="court-wrap">
            {fives && <FullCourt game={game} away={fives.away} home={fives.home} selected={chosen?.[0].id} onSelect={pick} caption={caption} />}
            {fives && <p className="lineup-kind">{same ? FIVE_LABEL[fives.away.kind] : `${game.away}: ${FIVE_LABEL[fives.away.kind].toLowerCase()}. ${game.home}: ${FIVE_LABEL[fives.home.kind].toLowerCase()}`}. {['projected', 'last'].some(k => [fives.away.kind, fives.home.kind].includes(k)) && 'Confirmed fives usually land about 30 minutes before tip.'}</p>}
            <div className="splits"><Split label="Scored the game's first points" a={ts[game.away]?.firstPointPct} b={ts[game.home]?.firstPointPct} game={game} /><Split label="Points per game" a={ppg[game.away]} b={ppg[game.home]} game={game} fmt={v => v.toFixed(1)} /></div>
          </div>
          <div ref={panel} className="panel">{chosen && <OnFloor key={chosen[0].id} p={chosen[0]} team={chosen[1]} game={game} />}</div>
        </div>
      </section>
      <section className="block"><div className="block-head"><h2>Lines that have been hitting</h2><a href="#/props">All props</a></div><p className="note">Across the whole slate: main lines where both the season and last-10 hit rate sit above what the price needs.</p>
        {top.length ? <ul className="props">{top.map(x => <PropRow key={x.row.key} {...x} />)}</ul> : <p className="empty">{live.odds ? 'No open lines meet that bar for this date.' : 'Prices are loading.'}</p>}</section>
      <div className="two">
        <section className="block"><div className="block-head"><h2>Ready slips</h2><a href="#/slips">Open slips</a></div>{slipNight ? <><p className="note">{dayOf(slipNight.date)}</p><ul className="ready">{slipNight.games.slice(0, 4).map(g => { const s = g.slips.find(x => x.key === 'top') || g.slips[0]; return <li key={g.fixtureId}><b>{g.game}</b><span>{s.label}, {s.legs.length} {s.legs.length === 1 ? 'leg' : 'legs'}</span></li>; })}</ul></> : <p className="empty">Slips post about 15 minutes before each tip.</p>}</section>
        <section className="block"><div className="block-head"><h2>House record</h2><a href="#/results/house">Every ticket</a></div>{rec && <><p className="big">{rec.won}{'\u2013'}{rec.lost}</p><p className="note">Parlays won and lost, all published. Confirmed cash on {rec.confirmedCash.tickets} tickets: {fmtMoney(rec.confirmedCash.net)}.</p></>}</section>
      </div>
    </>
  );
}
