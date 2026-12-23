import { useState } from 'react';
import { useApp, Dialog, Price, Injury, Team, Segments, dayOf } from '../ui.jsx';
import { MARKETS, hitRate, outcome, groupName, marketLabel, rankText } from '../lib/stats.js';
import { fmtOdds, fmtPct, implied } from '../lib/odds.js';

function GameLog({ logs, market, side, line }) {
  const [hover, setHover] = useState(null), get = MARKETS[market].get, small = matchMedia('(max-width: 700px)').matches, list = logs.slice(small ? -10 : -20), vals = list.map(l => get(l.s)), max = Math.max(line * 1.3, ...vals, 1), W = small ? 340 : 640, H = small ? 150 : 190, step = W / Math.max(list.length, 8), y = v => H - (v / max) * (H - 18);
  const h = hover !== null ? list[hover] : null;
  return (
    <figure className="log">
      <figcaption>{h ? <><b>{vals[hover]}</b> {marketLabel(market).toLowerCase()} {h.home ? 'vs' : 'at'} {h.opp}, {dayOf(h.date, { month: 'short', day: 'numeric' })}, {Math.round(h.minutes)} min</> : `Last ${list.length} games against ${line}`}</figcaption>
      <svg viewBox={`0 0 ${W} ${H + 20}`} role="img" aria-label={`Last ${list.length} games, oldest first: ${vals.join(', ')}`} onMouseLeave={() => setHover(null)}>
        {list.map((l, i) => <g key={l.gameId} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}><rect x={i * step} y="0" width={step} height={H + 20} fill="transparent" /><rect className={'bar ' + outcome(vals[i], side, line)} data-dim={hover !== null && hover !== i ? '' : undefined} x={i * step + step * 0.16} y={y(vals[i])} width={step * 0.68} height={Math.max(2, H - y(vals[i]))} rx="3" /><text x={i * step + step / 2} y={H + 15}>{l.opp}</text></g>)}
        <line x1="0" x2={W} y1={y(line)} y2={y(line)} />
      </svg>
    </figure>
  );
}

export default function PlayerSheet({ id, team, fixture, market: start = 'points', side: startSide = 'over', onClose }) {
  const { live } = useApp(), [market, setMarket] = useState(start), [pickKey, setPick] = useState(null), [ou, setOu] = useState(startSide === 'under' ? 'under' : 'over');
  const rec = live.index.players.get(id), logs = (rec?.logs || []).filter(l => l.date < live.date), quotes = (live.odds?.fixtures?.[fixture?.id]?.quotes || []).filter(q => q.playerId === id && q.marketStatus === 'OPEN' && q.runnerStatus === 'ACTIVE');
  const mine = quotes.filter(q => q.market === market), main = mine.find(q => q.side === 'over'), under = mine.find(q => q.side === 'under' && q.line === main?.line), alts = mine.filter(q => q.side === 'at-least').sort((a, b) => a.line - b.line);
  const get = MARKETS[market].get, vals = logs.map(l => get(l.s)), avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  const sel = mine.find(q => q.key === pickKey) || (ou === 'under' ? under || main : main) || alts.reduce((b, q) => (!b || Math.abs(implied(q.american) - 0.5) < Math.abs(implied(b.american) - 0.5) ? q : b), null), side = sel?.side || 'over', line = sel?.line ?? Math.max(0.5, Math.floor(avg || 0) + 0.5);
  const opp = fixture ? (team === fixture.home ? fixture.away : fixture.home) : null, def = live.index.ranks[opp]?.[rec?.group]?.[market], e = live.openers?.player(id, team), ftb = quotes.find(q => q.market === 'first-team-basket');
  const windows = [['Last 5', 5], ['Last 10', 10], ['Last 20', 20], ['Season', 999]].map(([l, n]) => [l, hitRate(vals.slice(-n), side, line)]);
  const h2h = opp ? logs.filter(l => l.opp === opp) : [];
  return (
    <Dialog onClose={onClose} label={rec?.name || 'Player'} className="player">
      <header className="sheet-head"><div><h2>{rec?.name}</h2><p><Team t={team} />{fixture && <span>{team === fixture.home ? 'vs' : 'at'} {opp}</span>}<Injury i={live.injuries[id]} /></p></div><button className="btn quiet" onClick={onClose}>Close</button></header>
      {live.injuries[id]?.reason && <p className="inj-note">{live.injuries[id].reason}</p>}
      <Segments label="Stat" value={market} onChange={m => { setMarket(m); setPick(null); }} options={Object.entries(MARKETS).map(([k, m]) => [k, m.label])} />
      {main && <div className="ou"><Price wide q={main} fixture={fixture} label={'Over ' + main.line} /><Price wide q={under} fixture={fixture} label={'Under ' + main.line} /></div>}
      {!quotes.length && <p className="note">{fixture ? 'FanDuel has no open prices for this player right now.' : 'No game selected for this player.'}</p>}
      <div className="rates-head"><h3>{sel ? (sel.side === 'at-least' ? `How often ${line}+ has hit` : `How often ${side} ${line} has hit`) : 'Hit rates'}</h3>{main && under && <Segments label="Show hit rates for" value={pickKey ? '' : ou} onChange={v => { setOu(v); setPick(null); }} options={[['over', 'Over'], ['under', 'Under']]} />}</div>
      <div className="rates">{windows.map(([l, r]) => <div key={l}><b>{fmtPct(r.rate)}</b><span>{l}</span><small>{r.hits} of {r.n}</small></div>)}{sel && <div className="needs"><b>{fmtPct(implied(sel.american))}</b><span>Price needs</span><small>{fmtOdds(sel.american)}</small></div>}</div>
      {logs.length > 0 && <GameLog logs={logs} market={market} side={side} line={line} />}
      {alts.length > 0 && <section><h3>Other lines</h3><p className="note">Choose a line to see how often it has hit.</p><div className="alts">{alts.map(q => { const r = hitRate(vals, 'at-least', q.line); return <div key={q.key} data-on={sel?.key === q.key ? '' : undefined}><button className="alt-line" aria-pressed={sel?.key === q.key} onClick={() => setPick(q.key)}><b>{q.line}+</b><span>{fmtPct(r.rate)} hit</span></button><Price q={q} fixture={fixture} /></div>; })}</div></section>}
      <section className="facts"><h3>Context</h3><dl>
        <div><dt>Season average</dt><dd>{Number.isFinite(avg) ? avg.toFixed(1) : '\u2013'}</dd></div>
        <div><dt>Minutes, last 10</dt><dd>{logs.length ? (logs.slice(-10).reduce((a, l) => a + l.minutes, 0) / logs.slice(-10).length).toFixed(0) : '\u2013'}</dd></div>
        {def && <div><dt>{opp} against {groupName(rec.group)}</dt><dd>{rankText(def).join(' ')}</dd></div>}
        {h2h.length > 0 && <div><dt>Against {opp} this season</dt><dd>{h2h.map(l => get(l.s)).join(', ')}</dd></div>}
        {e?.detail?.gp > 0 && <div><dt>First team basket</dt><dd>{e.detail.ftbMade} in {e.detail.gp} games{e.grade.rated ? `, grade ${e.grade.letter}` : ''}</dd></div>}
      </dl>{ftb && <Price wide q={ftb} fixture={fixture} label="First team basket" />}</section>
      <details className="table"><summary>Full game log</summary><div className="scroll"><table><thead><tr>{['Date', 'Opp', 'Min', 'Pts', 'Reb', 'Ast', '3PM', 'Stl', 'Blk'].map(t => <th key={t}>{t}</th>)}</tr></thead><tbody>{[...logs].reverse().map(l => <tr key={l.gameId}><td>{dayOf(l.date, { month: 'short', day: 'numeric' })}</td><td>{l.home ? '' : 'at '}{l.opp}</td>{[Math.round(l.minutes), l.s.points, l.s.rebounds, l.s.assists, l.s.threeMade, l.s.steals, l.s.blocks].map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody></table></div></details>
    </Dialog>
  );
}
