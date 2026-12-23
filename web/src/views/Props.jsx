import { useDeferredValue, useMemo, useState } from 'react';
import { useApp, Price, Bars, Team, Injury, Segments, timeOf, ago } from '../ui.jsx';
import { MARKETS, boardRows, measure, groupName, isRisky, marketLabel, rankText } from '../lib/stats.js';
import { fmtPct } from '../lib/odds.js';

export function useBoard(alternates = false) {
  const { live } = useApp(), { odds, games, index, injuries, date } = live, minute = Math.floor(live.now / 60000);
  return useMemo(() => (index ? boardRows({ odds, fixtures: games, index, injuries, now: minute * 60000, date, alternates }) : []), [odds, games, index, injuries, minute, date, alternates]);
}
const SORTS = [['gap', 'Hit rate over price'], ['l10', 'Last 10'], ['season', 'Season hit rate'], ['tip', 'Tip-off'], ['name', 'Player']];

export function PropRow({ row, side, m }) {
  const { openPlayer } = useApp(), d = row.defense;
  return (
    <li className="prop" data-side={row.sides.under ? side : undefined}>
      <button className="who" onClick={() => openPlayer({ id: row.playerId, team: row.team, fixture: row.fixture, market: row.market, side: m.q.side })}><b>{row.player}</b><span><Team t={row.team} /> {row.team === row.fixture.home ? 'vs' : 'at'} {row.opp}, {timeOf(row.fixture.tip)} <Injury i={row.injury} /></span></button>
      <div className="line"><b>{m.q.side === 'at-least' ? row.line + '+' : row.line}</b><span>{m.q.side === 'at-least' ? '' : m.q.side === 'under' ? 'Under, ' : 'Over, '}{MARKETS[row.market].short}</span></div>
      <Bars logs={row.logs} get={MARKETS[row.market].get} side={m.q.side} line={row.line} />
      <div className="rate"><b>{m.l10.hits}/{m.l10.n}</b><span>Last {Math.min(10, m.l10.n) || 10}</span></div>
      <div className="rate"><b>{fmtPct(m.season.rate)}</b><span>{m.season.hits} of {m.season.n}</span></div>
      <div className="rate needs"><b>{fmtPct(m.price)}</b><span>Price needs</span></div>
      <div className="def">{d ? <><b>{rankText(d)[0]}</b><span>{rankText(d)[1]} to {groupName(row.group)}</span></> : <span>No matchup data</span>}</div>
      <div className="prices">{row.sides.under ? <><Price q={row.sides.over} fixture={row.fixture} label="Over" /><Price q={row.sides.under} fixture={row.fixture} label="Under" /></> : <Price q={row.sides.over} fixture={row.fixture} label={row.line + '+'} />}</div>
    </li>
  );
}

export default function Props() {
  const { live, gameId } = useApp(), [market, setMarket] = useState('all'), [side, setSide] = useState('best'), [lines, setLines] = useState('main'), [sort, setSort] = useState('gap'), [q, setQ] = useState(''), [hurt, setHurt] = useState(false), [cap, setCap] = useState(40);
  const board = useBoard(lines === 'alt'), query = useDeferredValue(q.trim().toLowerCase());
  const list = useMemo(() => {
    const out = [];
    for (const row of board) {
      if ((gameId && row.fixture.id !== gameId) || (market !== 'all' && row.market !== market) || (query && !row.player.toLowerCase().includes(query) && !row.team.toLowerCase().includes(query)) || (!hurt && isRisky(row.injury) && ['OUT', 'DOUBTFUL'].includes(row.injury.status))) continue;
      const o = measure(row, 'over'), u = measure(row, 'under'), s = !u ? 'over' : side !== 'best' ? side : (o.gap ?? -9) >= (u.gap ?? -9) ? 'over' : 'under', m = s === 'over' ? o : u;
      if (lines === 'alt' && side === 'under') continue;
      out.push({ row, side: s, m });
    }
    const v = { gap: x => (x.m.season.n >= 10 ? x.m.gap : -9), l10: x => (x.m.l10.n >= 5 ? x.m.l10.rate : -9), season: x => (x.m.season.n >= 10 ? x.m.season.rate : -9) }[sort];
    return out.sort((a, b) => (v ? v(b) - v(a) : sort === 'tip' ? a.row.fixture.tip.localeCompare(b.row.fixture.tip) : 0) || a.row.player.localeCompare(b.row.player) || a.row.line - b.row.line);
  }, [board, gameId, market, side, sort, query, hurt, lines]);
  return (
    <>
      <div className="page-head"><h1>Player props</h1><p>{live.odds ? `Live FanDuel lines, read ${ago(live.odds.checkedAt, live.now)}, next to how often each one has hit this season.` : 'Loading FanDuel lines.'}</p></div>
      <div className="filters">
        <Segments label="Stat" value={market} onChange={m => { setMarket(m); setCap(40); }} options={[['all', 'All'], ...Object.entries(MARKETS).map(([k, m]) => [k, m.label])]} />
        <Segments label="Side" value={side} onChange={setSide} options={[['best', 'Stronger side'], ['over', 'Over'], ['under', 'Under']]} />
        <Segments label="Lines" value={lines} onChange={l => { setLines(l); setCap(40); }} options={[['main', 'Main lines'], ['alt', 'Other lines']]} />
        <label className="field">Sort by<select value={sort} onChange={e => setSort(e.target.value)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="field grow">Find<input type="search" value={q} onChange={e => { setQ(e.target.value); setCap(40); }} placeholder="Player or team" /></label>
        <label className="check"><input type="checkbox" checked={hurt} onChange={e => setHurt(e.target.checked)} />Show players ruled out</label>
      </div>
      {!list.length ? <p className="empty">{!live.odds ? 'Prices are loading.' : board.length ? 'Nothing matches those filters.' : 'No open player lines for this date yet. FanDuel usually posts them the day before.'}</p> : <>
        <p className="count" aria-live="polite">{list.length} lines{market !== 'all' ? ' for ' + marketLabel(market).toLowerCase() : ''}. Numbers describe the side named beside each line, and gold bars are games that cleared it.</p>
        <ul className="props">{list.slice(0, cap).map(x => <PropRow key={x.row.key} {...x} />)}</ul>
        {list.length > cap && <button className="btn quiet more" onClick={() => setCap(c => c + 60)}>Show {Math.min(60, list.length - cap)} more</button>}</>}
    </>
  );
}
