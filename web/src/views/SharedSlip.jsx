import { useApp } from '../ui.jsx';
import { gradeSlip, totals, firstTip } from '../lib/slips.js';
import { fmtMoney, fmtOdds } from '../lib/odds.js';
import { Leg } from './Results.jsx';
export default function SharedSlip({ slip }) {
  const { live, save, saved } = useApp();
  if (!slip) return <div className="empty big-empty"><h2>This slip link is incomplete</h2><p>Ask for the link again, or build your own.</p><a className="btn primary" href="#/slips">Build a slip</a></div>;
  const s = gradeSlip(slip, live.gamesById), t = totals(s.legs, s.stake), mine = saved.some(x => x.code === s.code), open = live.now < firstTip(s.legs), when = Date.parse(s.savedAt);
  return <><div className="page-head"><h1>Slip {s.code}</h1><p>{Number.isFinite(when) ? `Tracked ${new Date(when).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}, as reported by the person who shared it.` : 'Shared slip.'}</p></div>
    <ul className="tickets one"><li className="paper" data-r={s.result}><header><div><b>{s.legs.length} {s.legs.length === 1 ? 'leg' : 'legs'}</b><span>{fmtOdds(t.american)}</span></div><strong>{{ win: 'Won', loss: 'Lost', pending: 'Open', void: 'Void', review: 'Needs a look' }[s.result]}</strong></header><ul>{s.legs.map((l, i) => <Leg key={i} l={l} />)}</ul><div className="tear" aria-hidden="true" /><footer><span>{fmtMoney(s.stake)} stake</span><b>{fmtMoney(t.payout)}</b></footer></li></ul>
    <button className="btn primary" disabled={mine || !open} onClick={() => save({ stake: slip.stake, legs: slip.legs })}>{mine ? 'Already in your slips' : open ? 'Track this slip too' : 'Games have started'}</button></>;
}
