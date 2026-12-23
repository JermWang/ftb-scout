import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLive } from './lib/live.js';
import { legFromQuote, sameBet, totals, newCode, decodeSlip } from './lib/slips.js';
import { fmtOdds } from './lib/odds.js';
import { reveal, AppContext, Slate, Freshness } from './ui.jsx';
import SlipTicket from './views/SlipTicket.jsx';
import PlayerSheet from './views/PlayerSheet.jsx';
import Today from './views/Today.jsx';
import Props from './views/Props.jsx';
import FirstBasket from './views/FirstBasket.jsx';
import Slips from './views/Slips.jsx';
import Results from './views/Results.jsx';
import Research from './views/Research.jsx';
import SharedSlip from './views/SharedSlip.jsx';

const NAV = [['today', 'Tonight'], ['props', 'Props'], ['first-basket', 'First basket'], ['slips', 'Slips'], ['results', 'Results'], ['research', 'Research']];
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const useStored = (k, d) => { const [v, set] = useState(() => read(k, d)); useEffect(() => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } }, [k, v]); return [v, set]; };
const route = () => location.hash.replace(/^#\/?/, '') || 'today';

function fly(from) {
  const to = [...document.querySelectorAll('[data-slip-target]')].find(e => e.offsetParent !== null);
  if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), chip = document.createElement('div');
  chip.className = 'fly'; chip.textContent = from.dataset.price || ''; chip.setAttribute('aria-hidden', 'true');
  Object.assign(chip.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
  document.body.append(chip);
  const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + Math.min(30, b.height / 2) - a.top - a.height / 2;
  chip.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 40}px) scale(.95)`, opacity: 1, offset: 0.55 }, { transform: `translate(${dx}px, ${dy}px) scale(.5)`, opacity: 0.2 }], { duration: 460, easing: 'cubic-bezier(.4,0,.2,1)' }).finished.finally(() => chip.remove());
}

export default function App() {
  const live = useLive();
  const [path, setPath] = useState(route), [gameId, setGameId] = useState(null), [player, setPlayer] = useState(null), [slipOpen, setSlipOpen] = useState(false), [toast, setToast] = useState(null);
  const [legs, setLegs] = useStored('ftb.slip', []), [stake, setStake] = useStored('ftb.stake', 10), [saved, setSaved] = useStored('ftb.tracker', []);
  const page = path.split('/')[0];

  useEffect(() => {
    const go = () => { setPath(route()); setPlayer(null); setSlipOpen(false); window.scrollTo(0, 0); };
    addEventListener('hashchange', go); return () => removeEventListener('hashchange', go);
  }, []);
  useEffect(() => { document.title = (NAV.find(n => n[0] === page)?.[1] || 'Shared slip') + ' \u00b7 FTB Scout'; }, [page]);
  useEffect(() => { setGameId(null); }, [live.date]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3200); return () => clearTimeout(t); }, [toast]);

  // Keep slip prices honest: follow the live price while a leg is still on the board.
  const quotes = useMemo(() => new Map(Object.values(live.odds?.fixtures || {}).flatMap(e => e.quotes.map(q => [q.key, q]))), [live.odds]);
  useEffect(() => {
    if (!quotes.size) return;
    setLegs(ls => { let changed = false; const next = ls.map(l => { const q = quotes.get(l.key); if (!q || q.american === l.american) return l; changed = true; return { ...l, american: q.american, pricedAt: q.capturedAt, moved: l.american }; }); return changed ? next : ls; });
  }, [quotes, setLegs]);

  const toggleLeg = useCallback((q, fixture, extra, el) => {
    const leg = legFromQuote(q, fixture, extra);
    setLegs(ls => { if (ls.some(l => l.key === leg.key)) return ls.filter(l => l.key !== leg.key); if (el) fly(el); return [...ls.filter(l => !sameBet(l, leg)), leg]; });
  }, [setLegs]);
  const save = useCallback(slip => {
    const entry = { code: newCode(), savedAt: new Date().toISOString(), ...slip };
    setSaved(s => (s.some(x => x.code === entry.code) ? s : [entry, ...s])); setToast('Slip ' + entry.code + ' is being tracked'); return entry;
  }, [setSaved]);

  const ctx = { live, gameId, setGameId, player, openPlayer: setPlayer, legs, setLegs, stake, setStake, toggleLeg, saved, setSaved, save, setToast, quotes, setSlipOpen };
  const t = totals(legs, stake);
  const withSlip = ['today', 'props', 'first-basket', 'slips'].includes(page);

  return (
    <AppContext.Provider value={ctx}>
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main').focus(); }}>Skip to content</a>
      <header className="top">
        <a className="brand" href="#/today" aria-label="FTB Scout, tonight">FTB <span>Scout</span></a>
        <nav className="nav" aria-label="Main" ref={el => reveal(el)} key="nav">{NAV.map(([id, label]) => <a key={id} href={'#/' + id} aria-current={page === id ? 'page' : undefined}>{label}</a>)}</nav>
        <Freshness />
        <button className="slip-toggle" data-slip-target onClick={() => setSlipOpen(true)} aria-label={`Open slip, ${legs.length} legs`}>Slip <b>{legs.length}</b>{t.american !== null && <span>{fmtOdds(t.american)}</span>}</button>
      </header>
      {withSlip && <Slate />}
      <div className={'shell' + (withSlip ? ' has-slip' : '')}>
        <main id="main" tabIndex={-1}>
          {!live.season && page !== 'research' ? <p className="loading" role="status">{live.status.stats?.state === 'error' ? 'The season stats could not load. Check your connection and refresh.' : 'Loading box scores\u2026'}</p>
            : page === 'props' ? <Props /> : page === 'first-basket' ? <FirstBasket /> : page === 'slips' ? <Slips /> : page === 'results' ? <Results tab={path.split('/')[1]} />
            : page === 'research' ? <Research tab={path.split('/')[1]} /> : page === 's' ? <SharedSlip slip={decodeSlip(path.slice(2))} /> : <Today />}
        </main>
        {withSlip && <aside className="slip-rail" aria-label="Your slip"><SlipTicket /></aside>}
      </div>
      <footer className="foot">
        <p>Hit rates describe games already played. They are not predictions, and no betting edge is proven. Prices come from FanDuel in Tennessee and can change before you bet.</p>
        <p>21+ where legal. If betting stops being fun, call or text <a href="tel:18004262537">1-800-GAMBLER</a>.</p>
      </footer>
      {slipOpen && <SlipTicket sheet onClose={() => setSlipOpen(false)} />}
      {player && <PlayerSheet {...player} onClose={() => setPlayer(null)} />}
      <div className="toast" role="status" data-on={toast ? '' : undefined}>{toast}</div>
    </AppContext.Provider>
  );
}
