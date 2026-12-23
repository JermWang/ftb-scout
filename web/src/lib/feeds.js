// Live sources. All are public, read-only and allow cross-site reads.
export const UPSTREAM = 'https://lopoke89-ops.github.io/ftb-updated-model/';
export const ODDS_REF = 'https://api.github.com/repos/lopoke89-ops/ftb-updated-model/git/ref/heads/nba-live-odds';
export const RAW = 'https://raw.githubusercontent.com/lopoke89-ops/ftb-updated-model/';
export const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/';

// slips_data.js and my_bets_data.js are scripts; read them as data, never execute them.
export function parseAssigned(text, name) {
  const at = text.indexOf('window.' + name + '=');
  if (at < 0) throw Error(name + ' missing');
  return JSON.parse(text.slice(at + name.length + 8).trim().replace(/;$/, ''));
}
