// `c` fills a jersey token; `on` is the text on it. Alternates are used where the primary is too dark for a dark page.
export const TEAMS = {
  ATL: ['Hawks', '#E03A3E', '#fff'], BKN: ['Nets', '#E9E9E9', '#111'], BOS: ['Celtics', '#0B8A43', '#fff'], CHA: ['Hornets', '#0F8A9D', '#fff'], CHI: ['Bulls', '#CE1141', '#fff'],
  CLE: ['Cavaliers', '#A31F45', '#fff'], DAL: ['Mavericks', '#1B6FD0', '#fff'], DEN: ['Nuggets', '#FEC524', '#0E2240'], DET: ['Pistons', '#D3203F', '#fff'], GSW: ['Warriors', '#FFC72C', '#1D428A'],
  HOU: ['Rockets', '#CE1141', '#fff'], IND: ['Pacers', '#FDBB30', '#002D62'], LAC: ['Clippers', '#3D7BD9', '#fff'], LAL: ['Lakers', '#FDB927', '#552583'], MEM: ['Grizzlies', '#6F8FC4', '#0E1B33'],
  MIA: ['Heat', '#B4123A', '#fff'], MIL: ['Bucks', '#1D7A46', '#fff'], MIN: ['Timberwolves', '#78BE20', '#0C2340'], NOP: ['Pelicans', '#C8A45C', '#0C2340'], NYK: ['Knicks', '#F58426', '#10233F'],
  OKC: ['Thunder', '#1E8FD5', '#fff'], ORL: ['Magic', '#1A7FD0', '#fff'], PHI: ['76ers', '#2272D9', '#fff'], PHX: ['Suns', '#E56020', '#fff'], POR: ['Trail Blazers', '#E03A3E', '#fff'],
  SAC: ['Kings', '#8450BD', '#fff'], SAS: ['Spurs', '#C4CED4', '#111'], TOR: ['Raptors', '#CE1141', '#fff'], UTA: ['Jazz', '#F9A01B', '#1B1140'], WAS: ['Wizards', '#E31837', '#fff'],
};
export const teamName = t => TEAMS[t]?.[0] || t;
export const teamStyle = t => ({ '--team': TEAMS[t]?.[1] || '#888', '--on-team': TEAMS[t]?.[2] || '#fff' });
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const alike = (a, b) => { const x = rgb(TEAMS[a]?.[1] || '#888888'), y = rgb(TEAMS[b]?.[1] || '#888888'); return Math.hypot(...x.map((v, i) => v - y[i])) < 55; };
// When both teams wear nearly the same color, the home side changes into its white uniform.
export const sideStyle = (t, game) => (t === game.home && alike(game.home, game.away) ? (alike(game.home, 'BKN') ? { '--team': '#2C2F35', '--on-team': '#fff' } : { '--team': '#F4F2EE', '--on-team': '#17181b' }) : teamStyle(t));
const FIX = { GS: 'GSW', NY: 'NYK', SA: 'SAS', NO: 'NOP', WSH: 'WAS', UTAH: 'UTA', PHO: 'PHX' };
export const teamCode = t => FIX[t] || t;
export const TEAM_IDS = { ATL: 1, BOS: 2, BKN: 17, CHA: 30, CHI: 4, CLE: 5, DAL: 6, DEN: 7, DET: 8, GSW: 9, HOU: 10, IND: 11, LAC: 12, LAL: 13, MEM: 29, MIA: 14, MIL: 15, MIN: 16, NOP: 3, NYK: 18, OKC: 25, ORL: 19, PHI: 20, PHX: 21, POR: 22, SAC: 23, SAS: 24, TOR: 28, UTA: 26, WAS: 27 };
