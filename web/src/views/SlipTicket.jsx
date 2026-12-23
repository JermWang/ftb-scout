import { useApp, Dialog, timeOf } from '../ui.jsx';
import { fmtOdds, fmtMoney, fmtPct } from '../lib/odds.js';
import { lineText, marketLabel, hitRate, MARKETS } from '../lib/stats.js';
import { totals, fanduelLink, firstTip } from '../lib/slips.js';

export function useLegRates(legs) {
  const { live } = useApp();
  return legs.map(l => { const p = live.index?.players.get(l.playerId), m = MARKETS[l.market]; return p && m ? hitRate(p.logs.filter(x => x.date < live.date).map(x => m.get(x.s)), l.side, l.line) : null; });
}

function Ticket({ onClose }) {
  const { legs, setLegs, stake, setStake, save, live } = useApp(), t = totals(legs, stake), rates = useLegRates(legs), link = fanduelLink(legs);
  const together = legs.length > 1 && rates.every(r => r?.n) ? rates.reduce((p, r) => p * r.rate, 1) : null, started = legs.length > 0 && live.now >= firstTip(legs);
  return (
    <div className="ticket">
      <div className="ticket-head" data-slip-target={onClose ? undefined : ''}><h2>Your slip</h2>{legs.length > 0 && <button className="plain" onClick={() => setLegs([])}>Clear</button>}{onClose && <button className="plain" onClick={onClose}>Close</button>}</div>
      {!legs.length ? <p className="ticket-empty">Tap any price to start a slip. Or let the builder on the Slips page put one together.</p> : <>
        <ol className="legs">{legs.map((l, i) => (
          <li key={l.key}>
            <div><b>{l.player}</b><span>{lineText(l)} {marketLabel(l.market).toLowerCase()}</span><small>{l.game}, {timeOf(l.tip)}{rates[i]?.n ? ` \u00b7 hit ${rates[i].hits} of ${rates[i].n}` : ''}</small>{Number.isFinite(l.moved) && l.moved !== l.american && <small className="moved">Price moved from {fmtOdds(l.moved)}</small>}</div>
            <strong>{fmtOdds(l.american)}</strong>
            <button className="x" onClick={() => setLegs(ls => ls.filter(x => x.key !== l.key))} aria-label={'Remove ' + l.player}>{'\u00d7'}</button>
          </li>))}</ol>
        <div className="tear" aria-hidden="true" />
        <div className="ticket-sum">
          <label>Stake<span className="stake">$<input inputMode="decimal" value={stake} onChange={e => { const v = e.target.value.replace(/[^\d.]/g, ''); setStake(v === '' ? '' : v.endsWith('.') ? v : Number(v)); }} aria-label="Stake in dollars" /></span></label>
          <div className="quick">{[5, 10, 25, 50].map(v => <button key={v} aria-pressed={Number(stake) === v} onClick={() => setStake(v)}>${v}</button>)}</div>
          <dl><div><dt>{legs.length === 1 ? 'Price' : legs.length + '-leg price'}</dt><dd>{fmtOdds(t.american)}</dd></div><div className="pays"><dt>Pays</dt><dd>{fmtMoney(t.payout)}</dd></div>
            {together !== null && <div className="sub"><dt>All legs hit, by season rates</dt><dd>{fmtPct(together, 1)}</dd></div>}{together !== null && <div className="sub"><dt>Needed to break even</dt><dd>{fmtPct(1 / t.decimal, 1)}</dd></div>}</dl>
          {t.sameGame && <p className="note">Two legs share a game. FanDuel reprices those, so expect a different number there.</p>}
          {started && <p className="note">At least one game has already tipped off.</p>}
          {link && <a className="btn primary" href={link} target="_blank" rel="noopener noreferrer">Open in FanDuel</a>}
          <button className="btn dark" disabled={!(Number(stake) > 0)} onClick={() => { save({ stake: Number(stake), legs: legs.map(({ moved, ...l }) => l) }); setLegs([]); onClose?.(); }}>Track this slip</button>
          <p className="note">Tracking records the slip and price now, then grades it from the official box score. It does not place a bet.</p>
        </div></>}
    </div>
  );
}
export default function SlipTicket({ sheet, onClose }) { return sheet ? <Dialog onClose={onClose} label="Your slip" className="slip-sheet"><Ticket onClose={onClose} /></Dialog> : <Ticket />; }
