import { reveal } from '../ui.jsx';
const TABS = [
  ['matchup', 'Matchup evidence', 'How each team scores by position, next to what its opponent gives up.'],
  ['picks', 'First-score lab', 'Every filter behind the first basket grades: season, competition, head-to-head, scoring target and lineup scenarios.'],
  ['parlay', 'Parlay research', 'Descriptive cards that rank players by market for each matchup.'],
  ['ev', 'EV research', 'Experimental probabilities set against FanDuel prices, with the scorecards behind them.'],
  ['pbp', 'Play-by-play', 'The observed plays from any game on the selected date.'],
  ['calc', 'Calculator', 'Odds, parlay and break-even math.'],
  ['sim', 'Game sim', 'Watch one random simulated game. It is for fun, not a forecast.'],
  ['data', 'Data health', 'Sources, coverage, evaluation results and downloads.'],
];
export default function Research({ tab }) {
  const cur = TABS.find(t => t[0] === tab);
  if (!cur) return <><div className="page-head"><h1>Research</h1><p>The full evidence behind the app. These tools load two seasons of data, so the first one takes a moment.</p></div><ul className="tools">{TABS.map(([id, name, about]) => <li key={id}><a href={'#/research/' + id}><b>{name}</b><span>{about}</span></a></li>)}</ul></>;
  return <div className="research"><div className="subnav" ref={el => reveal(el)}><a href="#/research">Research</a>{TABS.map(([id, name]) => <a key={id} href={'#/research/' + id} aria-current={id === tab ? 'page' : undefined}>{name}</a>)}</div><iframe key={tab === 'sim' ? 'sim' : 'lab'} title={cur[1]} src={tab === 'sim' ? 'research/game-sim/index.html' : 'research/index.html#' + tab} /></div>;
}
