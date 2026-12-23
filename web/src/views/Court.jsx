import { useEffect, useState } from 'react';
import { TEAMS, teamStyle, sideStyle, teamName } from '../lib/teams.js';

// Court geometry in tenths of a foot. One mapping function draws it lengthwise or upright.
const arc = (cx, cy, r, a0, a1, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const T = Math.asin(220 / 237.5);
const HALF = {
  key: [[0, 170], [190, 170], [190, 330], [0, 330]],
  lines: [[[190, 170], [190, 330]], arc(190, 250, 60, -Math.PI / 2, Math.PI / 2), [[0, 30], [52.5 + 237.5 * Math.cos(T), 30], ...arc(52.5, 250, 237.5, -T, T), [0, 470]], arc(52.5, 250, 40, -Math.PI / 2, Math.PI / 2), [[40, 220], [40, 280]]],
};
const flip = p => [940 - p[0], p[1]];
const SPOTS = { PG: [352, 250], SG: [290, 392], SF: [290, 96], PF: [128, 372], C: [112, 178] };
const usePortrait = () => { const q = '(max-width: 700px)', [v, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []); return v; };

function Floor({ portrait, left, right, half }) {
  const map = ([x, y]) => (portrait ? [y, x] : [x, y]), d = (pts, close) => 'M' + pts.map(p => map(p).map(n => n.toFixed(1)).join(' ')).join('L') + (close ? 'Z' : '');
  const len = half ? 470 : 940, sides = half ? [[p => p, left]] : [[p => p, left], [flip, right]];
  return (
    <svg className="floor" viewBox={portrait ? `0 0 500 ${len}` : `0 0 ${len} 500`} aria-hidden="true">
      <rect width="100%" height="100%" className="wood" />
      {sides.map(([f, team], i) => <g key={i}><path d={d(HALF.key.map(f), true)} className="paint" style={{ fill: TEAMS[team]?.[1] || '#B9854C' }} />{HALF.lines.map((l, j) => <path key={j} d={d(l.map(f))} />)}<path d={d(arc(52.5, 250, 8, 0, 2 * Math.PI, 20).map(f), true)} className="rim" /></g>)}
      {!half && <path d={d([[470, 0], [470, 500]])} />}
      <path d={d(half ? arc(470, 250, 60, Math.PI / 2, Math.PI * 1.5) : arc(470, 250, 60, 0, 2 * Math.PI))} />
      <path d={d([[3, 3], [len - 3, 3], [len - 3, 497], [3, 497]], true)} />
    </svg>
  );
}

// Both starting fives on the floor. Each token is a real button.
export function FullCourt({ game, away, home, selected, onSelect, caption }) {
  const portrait = usePortrait();
  const place = ([x, y]) => (portrait ? { left: (y / 500) * 100 + '%', top: (x / 940) * 100 + '%' } : { left: (x / 940) * 100 + '%', top: (y / 500) * 100 + '%' });
  return (
    <div className={'court full' + (portrait ? ' portrait' : '')}>
      <Floor portrait={portrait} left={game.away} right={game.home} />
      {[[game.away, away, p => p], [game.home, home, flip]].map(([team, five, f], s) => five.players.map((p, i) => (
        <button key={game.id + team + p.position} className="token" style={{ ...sideStyle(team, game), ...place(f(SPOTS[p.position] || SPOTS.PG)), '--i': i + s * 5 }} aria-pressed={selected === p.id} onClick={() => onSelect(p, team)} aria-label={`${p.name}, ${teamName(team)} ${p.position}. ${caption(p, team, true)}`}>
          <b>{p.jersey || p.position}</b><span>{p.short}</span><small>{caption(p, team)}</small>
        </button>)))}
    </div>
  );
}

// Where a player's first scores come from. Zones stand for shot types, and the area of each mark is its count.
const ZONES = { threeP: ['3-pointer', [322, 250]], mid: ['Jump shot', [235, 385]], ft: ['Free throw', [190, 250]], hook: ['Hook', [118, 215]], layup: ['Layup', [70, 305]], dunk: ['Dunk', [48, 245]], tip: ['Tip-in', [70, 188]] };
export function ShotCourt({ shots, team, active, onZone, total }) {
  const max = Math.max(1, ...Object.values(shots));
  return (
    <div className="court half" style={teamStyle(team)}>
      <Floor portrait half left={team} />
      {Object.entries(ZONES).map(([k, [label, [x, y]]]) => { const n = shots[k] || 0, size = n ? 26 + 34 * Math.sqrt(n / max) : 10; return (
        <button key={k} className="zone" data-empty={n ? undefined : ''} aria-pressed={active === k} disabled={!n && active !== k} onClick={() => onZone(active === k ? null : k)} style={{ left: (y / 500) * 100 + '%', top: (x / 470) * 100 + '%', '--size': size + 'px' }} aria-label={`${label}: ${n} of ${total} first scores`}>
          <i>{n || ''}</i><span>{label}</span></button>); })}
    </div>
  );
}
