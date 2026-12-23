import { useMemo, useState } from 'react';
import { useApp, Segments, Team, dayOf, timeOf, ago } from '../ui.jsx';
import { useBoard } from './Props.jsx';
import { suggest, MARKETS, lineText, marketLabel } from '../lib/stats.js';
import { totals, legFromQuote, gradeLeg } from '../lib/slips.js';
import { fmtOdds, fmtPct, fmtMoney } from '../lib/odds.js';

const PRICE = { safe: [-300, -140], even: [-150, 110], long: [100, 400] };
function Builder() {
  const { live, setLegs, stake, setSlipOpen, gameId } = useApp(), [legs, setN] = useState(3), [style, setStyle] = useState('even'), [mk, setMk] = useState(Object.keys(MARKETS)), [skip, setSkip] = useState(0), all = useBoard(), alt = useBoard(true);
  const picks = useMemo(() => { const rows = (style === 'long' ? [...all, ...alt] : all).filter(r => !gameId || r.fixture.id === gameId); return suggest(rows, { legs, min: PRICE[style][0], max: PRICE[style][1], markets: mk, perGame: gameId ? legs : 1, skip }); }, [all, alt, legs, style, mk, skip, gameId]);
  const t = totals(picks.map(p => ({ american: p.m.q.american, fixtureId: p.row.fixture.id })), Number(stake) || 10), change = f => v => { f(v); setSkip(0); };
  return (
    <section className="builder">
      <h2>Build me a slip</h2>
      <div className="builder-in">
        <div className="controls">
          <div><h3>Legs</h3><Segments label="Legs" value={legs} onChange={change(setN)} options={[2, 3, 4, 5, 6].map(n => [n, String(n)])} /></div>
          <div><h3>Price per leg</h3><Segments label="Price per leg" value={style} onChange={change(setStyle)} options={[['safe', 'Favorites'], ['even', 'Near even'], ['long', 'Plus money']]} /></div>
          <div><h3>Stats</h3><div className="segs">{Object.entries(MARKETS).map(([k, m]) => <button key={k} aria-pressed={mk.includes(k)} onClick={() => { setMk(s => (s.includes(k) ? (s.length > 1 ? s.filter(x => x !== k) : s) : [...s, k])); setSkip(0); }}>{m.label}</button>)}</div></div>
          <p className="note">Only players with 12 or more games and no injury tag. Each leg has cleared its line more often than the price needs, over the season and the last 10. {gameId ? 'Limited to the game you picked above.' : 'One leg per game.'} Past hit rates do not promise future ones.</p>
        </div>
        <div className="built">
          {picks.length < legs ? <p className="empty">{!live.odds ? 'Prices are loading.' : picks.length ? `Only ${picks.length} ${picks.length === 1 ? 'line meets' : 'lines meet'} that bar. Try another price range or fewer legs.` : 'Nothing meets that bar right now. Try another price range or day.'}</p> : null}
          {picks.length > 0 && <><ol>{picks.map(p => <li key={p.m.q.key}><div><b>{p.row.player}</b><span>{lineText(p.m.q)} {MARKETS[p.row.market].label.toLowerCase()} <Team t={p.row.team} /></span></div><small>{p.m.season.hits} of {p.m.season.n} this season, {p.m.l10.hits} of last {p.m.l10.n}</small><strong>{fmtOdds(p.m.q.american)}</strong></li>)}</ol>
            <div className="built-sum"><p><b>{fmtOdds(t.american)}</b> {fmtMoney(Number(stake) || 10)} pays {fmtMoney(t.payout)}</p><button className="btn quiet" onClick={() => setSkip(s => s + 1)}>Try another</button><button className="btn primary" onClick={() => { setLegs(picks.map(p => legFromQuote(p.m.q, p.row.fixture))); if (matchMedia('(max-width: 1179px)').matches) setSlipOpen(true); }}>Use this slip</button></div></>}
        </div>
      </div>
    </section>
  );
}

const GAMBLY = /^https:\/\/gambly\.com\/share-bet\/[\w-]+$/;
function ReadyGame({ g }) {
  const { live, save, saved } = useApp(), slips = g.slips.filter(s => GAMBLY.test(s.url)), [open, setOpen] = useState(slips.find(s => s.key === 'top')?.key || slips[0]?.key), s = slips.find(x => x.key === open), before = live.now < Date.parse(g.tip);
  if (!s) return null;
  const legs = s.legs.map((l, i) => ({ ...l, key: g.fixtureId + s.key + i, fixtureId: g.fixtureId, game: g.game, tip: g.tip })), graded = legs.map(l => gradeLeg(l, live.gamesById)), t = totals(legs, 10), src = g.fixtureId + ':' + s.key, done = saved.some(x => x.source === src), hits = graded.filter(x => x.result === 'win').length, known = graded.filter(x => ['win', 'loss'].includes(x.result)).length;
  return (
    <article className="ready-game">
      <header><h3><Team t={g.away} />{' at '}<Team t={g.home === 'WSH' ? 'WAS' : g.home} /></h3><span>{before ? 'Tips ' + timeOf(g.tip) : known ? `${hits} of ${known} legs hit` : live.now - Date.parse(g.tip) > 3 * 36e5 ? 'Waiting on box score' : 'In progress'}</span></header>
      <Segments label="Slip" value={open} onChange={setOpen} options={slips.map(x => [x.key, `${x.label} ${x.legs.length}`])} />
      <ol>{legs.map((l, i) => <li key={l.key} data-r={graded[i].result}><div><b>{l.player}</b><span>{lineText(l)} {marketLabel(l.market).toLowerCase()}</span></div><small>{Number.isFinite(graded[i].actual) ? 'Finished with ' + graded[i].actual : graded[i].result === 'void' ? 'Did not play' : Number.isFinite(l.hits) ? `Hit ${l.hits} of ${l.n}` : ''}</small><strong>{fmtOdds(l.american)}</strong></li>)}</ol>
      <footer>{before ? <><a className="btn primary" href={s.url} target="_blank" rel="noopener noreferrer">Load on FanDuel</a><button className="btn quiet" disabled={done} onClick={() => save({ stake: 10, legs, source: src })}>{done ? 'Tracking' : 'Track with $10'}</button></> : <a href={s.url} target="_blank" rel="noopener noreferrer">View slip on Gambly</a>}<span>{legs.length > 1 && !t.sameGame ? fmtOdds(t.american) : ''}</span></footer>
      {g.pricesAt && <p className="note">Prices from {timeOf(g.pricesAt)}. FanDuel sets the final price{legs.length > 1 ? ' for same-game legs' : ''}.</p>}
    </article>
  );
}

export default function Slips() {
  const { live } = useApp(), nights = live.slips?.nights || [], [i, setI] = useState(0), n = nights[i];
  return (
    <>
      <div className="page-head"><h1>Slips</h1><p>Build one from tonight's lines, or load a ready slip and drop the legs you don't like.</p></div>
      <Builder />
      <section className="block"><div className="block-head"><h2>Ready slips</h2>{nights.length > 1 && <Segments label="Night" value={i} onChange={setI} options={nights.map((x, k) => [k, dayOf(x.date, { month: 'short', day: 'numeric' })])} />}</div>
        <p className="note">Posted about 15 minutes before each game.{live.slips ? ` Last updated ${ago(live.slips.generatedAt, live.now)}.` : ''} {(live.slips?.notes || []).join(' ')}</p>
        {n ? <div className="ready-grid">{n.games.map(g => <ReadyGame key={g.fixtureId} g={g} />)}</div> : <p className="empty">No slips yet.</p>}</section>
    </>
  );
}
