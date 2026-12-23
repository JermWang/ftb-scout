import { createContext, useContext, useEffect, useRef } from 'react';
import { fmtOdds } from './lib/odds.js';
import { lineText, marketLabel, outcome } from './lib/stats.js';
import { addDays, today } from './lib/live.js';
import { teamStyle, teamName } from './lib/teams.js';

export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
export const timeOf = iso => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const zone = () => new Date().toLocaleTimeString('en-US', { timeZoneName: 'short' }).split(' ').pop();
export const dayOf = (date, opts = { weekday: 'long', month: 'long', day: 'numeric' }) => new Date(date + 'T12:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
export function ago(iso, now) {
  const m = Math.max(0, Math.round((now - (typeof iso === 'number' ? iso : Date.parse(iso))) / 60000));
  return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 2880 ? Math.floor(m / 60) + ' hr ago' : Math.round(m / 1440) + ' days ago';
}
export const Team = ({ t }) => <span className="team" style={teamStyle(t)} title={teamName(t)}><i aria-hidden="true" />{t}</span>;

// A price that adds itself to the slip.
export function Price({ q, fixture, label, extra, wide }) {
  const { legs, toggleLeg, live } = useApp();
  if (!q) return <span className="price none">{'\u2013'}</span>;
  const on = legs.some(l => l.key === q.key), closed = fixture.state !== 'pre' || live.now >= Date.parse(fixture.tip) || q.marketStatus !== 'OPEN';
  return (
    <button className={'price' + (wide ? ' wide' : '')} aria-pressed={on} disabled={closed} data-price={fmtOdds(q.american)} onClick={e => toggleLeg(q, fixture, extra, e.currentTarget)}
      aria-label={`${on ? 'Remove' : 'Add'} ${q.player} ${lineText(q)} ${marketLabel(q.market)} at ${fmtOdds(q.american)}`}>
      {label && <span>{label}</span>}<b>{fmtOdds(q.american)}</b>
    </button>
  );
}

// Last games against the line. Height is the stat, the rule is the line, gold cleared it.
export function Bars({ logs, get, side, line, count = 10, height = 34 }) {
  const list = logs.slice(-count), values = list.map(l => get(l.s)), max = Math.max(line * 1.25, ...values, 1), w = 7, gap = 3;
  const text = values.map(v => `${v}`).join(', ');
  return (
    <svg className="bars" width={count * (w + gap)} height={height} viewBox={`0 0 ${count * (w + gap)} ${height}`} role="img" aria-label={`Last ${values.length} games: ${text}`}>
      <title>{`Last ${values.length} games, oldest first: ${text}`}</title>
      {values.map((v, i) => { const h = Math.max(2, (v / max) * (height - 2)); return <rect key={i} x={(count - values.length + i) * (w + gap)} y={height - h} width={w} height={h} rx="1.5" className={outcome(v, side, line)} />; })}
      <line x1="0" x2={count * (w + gap)} y1={height - (line / max) * (height - 2)} y2={height - (line / max) * (height - 2)} />
    </svg>
  );
}

export function Injury({ i }) {
  if (!i || ['PROBABLE', 'AVAILABLE', 'ACTIVE'].includes(i.status)) return null;
  const word = { OUT: 'Out', DOUBTFUL: 'Doubtful', QUESTIONABLE: 'Questionable', 'DAY-TO-DAY': 'Day to day' }[i.status] || i.status.toLowerCase();
  return <span className={'inj' + (['OUT', 'DOUBTFUL'].includes(i.status) ? ' bad' : '')} title={i.reason}>{word}</span>;
}

// Keep the current tab visible in a sideways-scrolling tab row.
export const reveal = el => { const on = el?.querySelector('[aria-current]'); if (on && el.dataset.at !== on.hash) { el.dataset.at = on.hash; el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2; } };

export function Segments({ value, onChange, options, label }) {
  return <div className="segs" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>;
}

export function Dialog({ onClose, label, className = '', children }) {
  const ref = useRef(null), close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const d = ref.current, before = document.activeElement; d.showModal(); document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={ref} className={'sheet ' + className} aria-label={label} onCancel={e => { e.preventDefault(); close.current(); }} onClick={e => { if (e.target === ref.current) close.current(); }}><div className="sheet-in">{children}</div></dialog>;
}

export function Slate() {
  const { live, gameId, setGameId } = useApp(), { games, date, setDate, now } = live, t = today(), rel = date === t ? 'Tonight' : date === addDays(t, 1) ? 'Tomorrow' : date === addDays(t, -1) ? 'Yesterday' : dayOf(date, { weekday: 'long' });
  return (
    <section className="slate" aria-label="Games">
      <div className="slate-day">
        <button onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">{'\u2039'}</button>
        <div><b>{rel}</b><span>{dayOf(date, { month: 'short', day: 'numeric' })}</span></div>
        <button onClick={() => setDate(addDays(date, 1))} aria-label="Next day">{'\u203a'}</button>
      </div>
      <div className="slate-games">
        <button className="game all" aria-pressed={!gameId} onClick={() => setGameId(null)}><b>All games</b><span>{live.gamesReady ? games.length + ' scheduled' : 'Loading'}</span></button>
        {games.map(g => (
          <button key={g.id} className="game" aria-pressed={gameId === g.id} onClick={() => setGameId(gameId === g.id ? null : g.id)}>
            <span className="row"><Team t={g.away} />{g.state !== 'pre' && <b>{g.awayScore}</b>}</span>
            <span className="row"><Team t={g.home} />{g.state !== 'pre' && <b>{g.homeScore}</b>}</span>
            <small className={g.state === 'in' ? 'live' : ''}>{g.state === 'pre' && !g.off ? (now >= Date.parse(g.tip) ? 'Starting' : timeOf(g.tip)) : g.status.replace(' - ', ' ')}</small>
          </button>
        ))}
        {live.gamesReady && !games.length && <p className="slate-none">{live.status.schedule?.state === 'error' ? 'The schedule could not load. It will retry in a few minutes.' : 'No NBA games on this date.'}</p>}
      </div>
    </section>
  );
}

const SOURCES = [['prices', 'FanDuel prices'], ['stats', 'Box scores'], ['injuries', 'Injury report'], ['lineups', 'Lineups'], ['schedule', 'Schedule and scores'], ['slips', 'Ready slips'], ['record', 'House record']];
export function Freshness() {
  const { live } = useApp(), { status, odds, now, season } = live, bad = SOURCES.filter(([k]) => status[k] && status[k].state !== 'ok'), old = odds && now - Date.parse(odds.checkedAt) > 30 * 60000;
  const priceAge = odds ? ago(odds.checkedAt, now) : null;
  return (
    <details className="fresh">
      <summary><i className={bad.length || old ? 'warn' : ''} aria-hidden="true" />{priceAge ? 'Prices ' + priceAge : status.prices?.state === 'error' ? 'Prices unavailable' : 'Loading prices'}</summary>
      <div className="fresh-body">
        <h3>Where the numbers come from</h3>
        <ul>{SOURCES.map(([k, label]) => { const s = status[k]; return <li key={k}><b>{label}</b><span>{k === 'prices' && odds ? 'Read from FanDuel ' + priceAge : k === 'stats' && season ? `${season.games.length} games through ${dayOf(season.meta.asOfDate, { month: 'short', day: 'numeric' })}` : !s ? 'Loading' : s.state === 'ok' ? 'Checked ' + ago(s.at, now) : k === 'lineups' ? 'No fresh projection yet' : s.state === 'stale' ? 'Showing the last good copy' : 'Not available right now'}</span></li>; })}</ul>
        {old && <p>These prices are more than 30 minutes old. Check the number at FanDuel before you bet.</p>}
        {season?.missing > 0 && <p>{season.missing === 1 ? 'One finished game is' : season.missing + ' finished games are'} still waiting on an official NBA box score and not counted yet.</p>}
      </div>
    </details>
  );
}
