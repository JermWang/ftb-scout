import { useMemo, useState } from 'react';
import { useApp, Segments, dayOf } from '../ui.jsx';
import { gradeSlip, toCsv, encodeSlip, totals, firstTip } from '../lib/slips.js';
import { fmtMoney, fmtOdds, fmtPct } from '../lib/odds.js';
import { lineText, marketLabel } from '../lib/stats.js';

const WORD = { win: 'Won', loss: 'Lost', pending: 'Open', void: 'Void', review: 'Needs a look', push: 'Push' };
const signed = v => (v > 0 ? '+' : '') + fmtMoney(v);
const day = iso => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function Leg({ l }) { return <li data-r={l.result}><div><b>{l.player}</b><span>{l.market === 'moneyline' ? 'to win' + (l.opponent ? ' vs ' + l.opponent : '') : l.market === 'anytime-touchdown' ? 'anytime touchdown' : `${lineText(l)} ${marketLabel(l.market).toLowerCase()}`}</span></div><small>{l.actual !== null && l.actual !== undefined ? String(l.actual) : WORD[l.result]}</small></li>; }

function Mine() {
  const { saved, setSaved, live, setToast } = useApp(), [filter, setFilter] = useState('all'), [asking, setAsking] = useState(null);
  const graded = useMemo(() => saved.map(s => gradeSlip(s, live.gamesById)), [saved, live.gamesById]);
  const done = graded.filter(s => ['win', 'loss'].includes(s.result)), won = done.filter(s => s.result === 'win'), staked = done.reduce((a, s) => a + s.stake, 0), net = done.reduce((a, s) => a + s.net, 0), legs = graded.flatMap(s => s.legs).filter(l => ['win', 'loss'].includes(l.result));
  const shown = graded.filter(s => filter === 'all' || (filter === 'open' ? ['pending', 'review'].includes(s.result) : s.result === filter));
  const download = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toCsv(graded)], { type: 'text/csv' })); a.download = 'ftb-scout-slips.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  const share = async s => { const url = location.href.split('#')[0] + '#/s/' + encodeSlip(s); try { if (navigator.share && matchMedia('(hover: none)').matches) await navigator.share({ title: 'Slip ' + s.code, url }); else { await navigator.clipboard.writeText(url); setToast('Link copied'); } } catch (e) { if (e.name !== 'AbortError') setToast('The link could not be copied'); } };
  if (!saved.length) return <div className="empty big-empty"><h2>No tracked slips yet</h2><p>Build a slip, then choose Track this slip. The price is recorded at that moment, and every leg is graded from the official box score the morning after.</p><a className="btn primary" href="#/slips">Build a slip</a></div>;
  return (
    <>
      <div className="stats"><div><b>{won.length}{'\u2013'}{done.length - won.length}</b><span>Won and lost</span></div><div><b className={net > 0 ? 'up' : net < 0 ? 'down' : ''}>{net ? signed(net) : fmtMoney(0)}</b><span>Net at tracked prices</span></div><div><b>{fmtMoney(staked)}</b><span>Staked and settled</span></div><div><b>{legs.length ? fmtPct(legs.filter(l => l.result === 'win').length / legs.length) : '\u2013'}</b><span>Legs hit</span></div><div><b>{graded.length - done.length}</b><span>Open or void</span></div></div>
      <div className="filters"><Segments label="Show" value={filter} onChange={setFilter} options={[['all', 'All'], ['open', 'Open'], ['win', 'Won'], ['loss', 'Lost']]} /><button className="btn quiet" onClick={download}>Download CSV</button></div>
      <ul className="tickets">{shown.map(s => { const t = totals(s.legs, s.stake), early = Date.parse(s.savedAt) < firstTip(s.legs); return (
        <li key={s.code} className="paper" data-r={s.result}><header><div><b>{s.code}</b><span>Tracked {day(s.savedAt)}{early ? ' before tip-off' : ', after tip-off'}</span></div><strong>{WORD[s.result]}</strong></header>
          <ul>{s.legs.map((l, i) => <Leg key={i} l={l} />)}</ul><div className="tear" aria-hidden="true" />
          <footer><span>{fmtMoney(s.stake)} at {fmtOdds(t.american)}</span><b>{s.result === 'pending' || s.result === 'review' ? 'Pays ' + fmtMoney(t.payout) : signed(s.net)}</b></footer>
          <div className="acts"><button className="plain" onClick={() => share(s)}>Share</button>{asking === s.code ? <><button className="plain" onClick={() => { setSaved(x => x.filter(y => y.code !== s.code)); setAsking(null); }}>Yes, delete it</button><button className="plain" onClick={() => setAsking(null)}>Keep it</button></> : <button className="plain" onClick={() => setAsking(s.code)}>Delete</button>}</div></li>); })}</ul>
      {!shown.length && <p className="empty">Nothing here.</p>}
      <p className="note">Tracked slips are stored in this browser only. Net uses the price at the time you tracked, with void and pushed legs removed. Your sportsbook has the final say.</p>
    </>
  );
}

function House() {
  const { live } = useApp(), d = live.record, [filter, setFilter] = useState('all'), [cap, setCap] = useState(12), [hover, setHover] = useState(null);
  if (!d) return <p className="empty">The house record could not load.</p>;
  const s = d.summary, chart = [...d.tickets].reverse(), max = Math.max(...chart.map(t => t.legs.length)), W = 960, step = W / chart.length, unit = 150 / max, h = hover && d.tickets.find(t => t.id === hover), shown = d.tickets.filter(t => filter === 'all' || (filter === 'pickem' ? t.pickem : !t.pickem && t.result === filter)), hit = t => t.legs.filter(l => l.result === 'win').length;
  return (
    <>
      <div className="stats"><div><b>{s.won}{'\u2013'}{s.lost}</b><span>Parlays won and lost</span></div><div><b>{s.pickem}</b><span>Pick'em entries</span></div><div><b>{s.pending}</b><span>Pending</span></div><div><b>{fmtMoney(s.stakedKnown)}</b><span>Staked, where known</span></div><div><b className={s.confirmedCash.net >= 0 ? 'up' : 'down'}>{signed(s.confirmedCash.net)}</b><span>Confirmed cash, {s.confirmedCash.tickets} tickets</span></div><div><b>{signed(s.estimatedNet.net)}</b><span>Estimated, not confirmed, {s.estimatedNet.tickets} tickets</span></div></div>
      <figure className="tape"><figcaption>{h ? <><b>{hit(h)} of {h.legs.length}</b> legs hit, {dayOf(h.date, { month: 'short', day: 'numeric' })}, {h.pickem ? "pick'em" : WORD[h.result].toLowerCase()}</> : 'Every ticket, oldest to newest. Height is legs, gold is legs that hit.'}</figcaption>
        <svg viewBox={`0 0 ${W} 172`} role="img" aria-label={`${chart.length} tickets, ${s.won} parlays won`} onMouseLeave={() => setHover(null)}>{chart.map((t, i) => <g key={t.id} onMouseEnter={() => setHover(t.id)} onClick={() => setHover(t.id)}><rect x={i * step} y="0" width={step} height="172" fill="transparent" />{t.legs.map((_, k) => <rect key={k} className={k < hit(t) ? 'win' : 'loss'} x={i * step + 2} width={step - 4} y={152 - (k + 1) * unit} height={Math.max(2, unit - 2)} rx="1.5" />)}{t.result === 'win' && !t.pickem && <text x={i * step + step / 2} y="168">W</text>}</g>)}</svg></figure>
      <div className="filters"><Segments label="Show" value={filter} onChange={f => { setFilter(f); setCap(12); }} options={[['all', 'All'], ['win', 'Won'], ['loss', 'Lost'], ['pickem', "Pick'em"]]} /></div>
      <ul className="tickets">{shown.slice(0, cap).map(t => { const r = t.pickem ? 'review' : t.result; return (
        <li key={t.id} className="paper" data-r={r}><header><div><b>{dayOf(t.date, { month: 'short', day: 'numeric' })}</b><span>{t.book}{t.loggedAfterTip ? ', sent in after tip' : ''}</span></div><strong>{t.pickem ? `${hit(t)} of ${t.legs.length}` : WORD[t.result]}</strong></header><ul>{t.legs.map((l, i) => <Leg key={i} l={l} />)}</ul><div className="tear" aria-hidden="true" />
          <footer><span>{fmtMoney(t.stake)}{t.displayedAmerican ? ' at ' + fmtOdds(t.displayedAmerican) : ''}{Number.isFinite(t.displayedPayout) ? ', pays ' + fmtMoney(t.displayedPayout) : ''}</span><b>{t.cash ? signed(t.cash.net) : Number.isFinite(t.estimatedNet) ? 'About ' + signed(t.estimatedNet) : ''}</b></footer>{t.boost && <p className="note">{t.boost}</p>}{/^https:\/\/gambly\.com\/share-bet\/[\w-]+$/.test(t.gambly || '') && <div className="acts"><a href={t.gambly} target="_blank" rel="noopener noreferrer">View on Gambly</a></div>}</li>); })}</ul>
      {shown.length > cap && <button className="btn quiet more" onClick={() => setCap(c => c + 24)}>Show more tickets</button>}
      <div className="note">{d.notes.map((n, i) => <p key={i}>{n}</p>)}</div>
    </>
  );
}
export default function Results({ tab }) {
  return <><div className="page-head"><h1>Results</h1><p>{tab === 'house' ? 'Every ticket the house has published, wins and losses.' : 'Your tracked slips, graded from official box scores.'}</p></div><div className="subnav"><a href="#/results" aria-current={tab !== 'house' ? 'page' : undefined}>Your slips</a><a href="#/results/house" aria-current={tab === 'house' ? 'page' : undefined}>House record</a></div>{tab === 'house' ? <House /> : <Mine />}</>;
}
