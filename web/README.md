# FTB Scout web app

The betting assistant front end. It reads the published season, FanDuel prices, lineups, slips and bet record, and uses the original `nba ftb shi/` engine unchanged for every grade.

- `npm install`, then `npm run dev` for local work
- `npm test` runs the data checks (hit counts, leg grading, odds, slip links)
- `npm run site` builds the complete site into `dist/`, with the original research tools under `dist/research/` (needs Python 3)

Where things live: `src/lib` is data and math, `src/views` is one file per section, `scripts/sync.mjs` copies the engine and trims the season file.

Tracked slips are saved in the visitor's own browser. Share links carry the whole slip, and Results exports a CSV.
