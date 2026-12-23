import { useMemo, useState } from 'react';
import { useApp, Price, Team, Injury, Segments, timeOf } from '../ui.jsx';
import { startingFive, FIVE_LABEL } from '../lib/live.js';
import { ShotCourt } from './Court.jsx';
import { fmtPct } from '../lib/odds.js';
import { isRisky } from '../lib/stats.js';
import { teamName } from '../lib/teams.js';

const SORTS = { grade: p => p.e.grade.score ?? -1, count: p => p.e.detail.ftbMade || 0, starts: p => (p.e.detail.starts >= 5 ? p.e.startRate : -1), shot: p => p.e.openingAttemptRate ?? -1 };
const SHOT = { layup: 'layups', dunk: 'dunks', mid: 'jump shots', threeP: 'threes', ft: 'free throws', tip: 'tip-ins', hook: 'hooks' };
const mostly = s => { const [k, n] = Object.entries(s || {}).sort((a, b) => b[1] - a[1])[0] || []; return n ? 'mostly ' + SHOT[k] : ''; };

export default function FirstBasket() {
  const { live, gameId, openPlayer } = useApp(), { games, openers } = live, [who, setWho] = useState('starters'), [sort, setSort] = useState('grade'), [zone, setZone] = useState(null), [focus, setFocus] = useState(null), [cap, setCap] = useState(30);
  const people = useMemo(() => {
    if (!openers) return [];
    return games.filter(g => !gameId || g.id === gameId).flatMap(g => [g.away, g.home].flatMap(team => {
      const five = startingFive(live, g, team), starters = new Set(five.players.map(p => p.id)), base = who === 'starters' ? five.players : (live.rosters[team] || openers.snap.rosters[team] || []);
      return base.map(p => ({ id: String(p.id), name: p.name, team, game: g, kind: starters.has(String(p.id)) ? five.kind : 'bench', e: openers.player(p.id, team), injury: live.injuries[p.id], ftb: live.odds?.fixtures?.[g.id]?.quotes.find(q => q.playerId === String(p.id) && q.market === 'first-team-basket') }));
    }));
  }, [games, gameId, who, openers, live.lineups, live.rosters, live.injuries, live.odds, live.gamesById]);
  const list = useMemo(() => people.filter(p => (!zone || p.e.detail.shots?.[zone]) && !(isRisky(p.injury) && ['OUT', 'DOUBTFUL'].includes(p.injury.status) && p.kind !== 'started')).sort((a, b) => SORTS[sort](b) - SORTS[sort](a) || (b.e.detail.ftbMade || 0) - (a.e.detail.ftbMade || 0) || a.name.localeCompare(b.name)), [people, zone, sort]);
  const cur = people.find(p => p.id === focus) || list[0] || people[0], shots = cur?.e.detail.shots || {}, total = cur?.e.detail.ftbMade || 0;
  return (
    <>
      <div className="page-head"><h1>First basket</h1><p>Who opens the scoring for each team, free throws included, from every verified opening this season.</p></div>
      <div className="fb">
        <div>
          <div className="filters">
            <Segments label="Players" value={who} onChange={v => { setWho(v); setCap(30); }} options={[['starters', 'Starting fives'], ['all', 'Full rosters']]} />
            <Segments label="Sort" value={sort} onChange={setSort} options={[['grade', 'Grade'], ['count', 'Most'], ['starts', 'When starting'], ['shot', 'Takes first shot']]} />
          </div>
          {zone && <p className="count">Players who have opened with {SHOT[zone]}. <button className="plain" onClick={() => setZone(null)}>Show everyone</button></p>}
          {!list.length ? <p className="empty">{games.length ? 'No players match.' : 'No games on this date.'}</p> : <ol className="openers">{list.slice(0, cap).map((p, i) => { const d = p.e.detail, g = p.e.grade; return (
            <li key={p.team + p.id} data-on={cur?.id === p.id ? '' : undefined} onMouseEnter={() => setFocus(p.id)} onFocus={() => setFocus(p.id)}>
              <span className="rank">{i + 1}</span>
              <button className="who" onClick={() => { if (matchMedia('(hover: none)').matches && focus !== p.id) setFocus(p.id); else openPlayer({ id: p.id, team: p.team, fixture: p.game }); }}><b>{p.name}</b><span><Team t={p.team} /> {p.game.home === p.team ? 'vs ' + p.game.away : 'at ' + p.game.home}, {p.game.state === 'pre' ? timeOf(p.game.tip) : p.game.status} <Injury i={p.injury} /></span></button>
              <div className="rate"><b>{d.ftbMade || 0}</b><span>of {d.gp || 0} games</span></div>
              <div className="rate"><b>{fmtPct(p.e.startRate)}</b><span>when starting</span></div>
              <div className="rate wide"><b>{fmtPct(p.e.openingAttemptRate)}</b><span>takes first shot</span></div>
              <div className="grade" data-g={g.letter} title={g.reason}>{g.letter}{g.rated && g.smallSample ? '*' : ''}</div>
              {p.ftb ? <Price q={p.ftb} fixture={p.game} /> : null}
            </li>); })}</ol>}
          {list.length > cap && <button className="btn quiet more" onClick={() => setCap(c => c + 60)}>Show more players</button>}
          <details className="explain"><summary>How the grade works</summary><p>A player's rate of opening the scoring in starts is blended with 20 starts at the league average, then capped at the player's actual share of the team's openings. S is 25% or better, A 18%, B 12%, C 6%. NR means fewer than five starts, and a star means fewer than 20. It grades what has happened. It is not a forecast.</p><p>FanDuel's first team basket prices show here when they are posted, usually on game day.</p></details>
        </div>
        {cur && <aside className="shotmap"><h2>{cur.name}</h2><p>{total ? `${total} first ${total === 1 ? 'basket' : 'baskets'} for the ${teamName(cur.team)}, ${mostly(shots)}` : `Has not opened the scoring for the ${teamName(cur.team)} yet`}</p><ShotCourt shots={shots} team={cur.team} total={total} active={zone} onZone={setZone} /><p className="note">{cur.kind === 'bench' ? 'Not in the current five' : FIVE_LABEL[cur.kind]}. Marks show the type of shot, not the exact spot. Tap one to find others who open that way.</p></aside>}
      </div>
    </>
  );
}
