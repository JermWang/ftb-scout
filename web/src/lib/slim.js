// The verified season file is ~25 MB. The app needs a fraction of it, in the same shape,
// so the original FTB Scout engine (analyst.js, scouting_history.js) runs on it unchanged.
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
const PLAYER = ['id', 'name', 'rawPosition', 'starter', 'played', 'points', 'rebounds', 'assists', 'threeMade', 'threeAttempted', 'steals', 'blocks', 'fga'];
const SCORE = ['id', 'name', 'shot', 'points', 'period', 'clock', 'sequence', 'position'];
const mapValues = (o, f) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, f(v)]));

export function slimSeason(d) {
  return {
    meta: d.meta,
    missing: d.missing ?? (d.health?.missingCompletedFixtures || []).length,
    datedRoleEvidence: (d.datedRoleEvidence || []).map(r => pick(r, ['playerId', 'effectiveGameDate', 'position'])),
    games: d.games.map(g => ({
      ...pick(g, ['id', 'date', 'home', 'away', 'phase', 'scheduledTipoff']),
      teams: mapValues(g.teams, b => ({
        points: b.points,
        starters: b.starters,
        players: b.players.map(p => ({ ...pick(p, PLAYER), minutes: p.played ? Math.round((p.minutes || 0) * 10) / 10 : 0 })),
      })),
      firstScores: mapValues(g.firstScores, s => pick(s, SCORE)),
      firstFieldGoals: mapValues(g.firstFieldGoals, s => pick(s, SCORE)),
      opening: g.opening && !g.opening.error ? {
        firstPossessionTeam: g.opening.firstPossessionTeam,
        firstAttempts: mapValues(g.opening.firstAttempts, a => a && { athleteIds: a.athleteIds, scoringPlay: a.scoringPlay, points: a.points, text: /free throw/i.test(a.text) ? 'free throw' : '' }),
        firstFieldGoalAttempts: mapValues(g.opening.firstFieldGoalAttempts, a => a && { athleteIds: a.athleteIds }),
      } : g.opening,
    })),
  };
}
