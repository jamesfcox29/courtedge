# CourtEdge Labs

Self-contained, client-side tools for [courtedge.net](https://courtedge.net). No backend and no build step — upload the folder to Cloudflare Pages.

| Page | Path |
| --- | --- |
| Hub | [`index.html`](index.html) |
| DFS contest simulator | [`labs/dfs-simulator.html`](labs/dfs-simulator.html) |
| College totals predictor | [`labs/college-totals.html`](labs/college-totals.html) |
| Browser checks | [`labs/tests.html`](labs/tests.html) |

## DFS Contest Simulator

Parses **LineStar** exports (`DFS_ID`, `Name`, `Position`/`POS`, `Team`, `Salary`, `Projected`/`Proj`, `Floor`, `Ceiling`, `ProjOwn`/`pOwn`, `VersusStr`/`Opponent`) and **DraftKings** salary CSVs (`Name + ID`, `Roster Position`, `Game Info`, `TeamAbbrev`). After import, the lab shows which headers mapped and warns about missing optional columns.

- Contest presets: Cash / 50-50 / Double-Up, Single-Entry GPP, 3-Max, 20-Max, 150-Max, Showdown
- Sport builders: NBA, CBB, CFB, NFL, MLB, NHL, PGA, MMA, WNBA (Classic + Showdown)
- CBB Classic: `G, G, G, F, F, UTIL, UTIL, UTIL` · $50,000
- CFB Classic: `QB, RB, RB, WR, WR, WR, FLEX, S-FLEX` · $50,000
- Sample slates for every sport, drag-and-drop CSV, DK upload as `Name (ID)` or IDs-only
- Player pool with lock, exclude, min/max exposure, inline projection and ownership edits
- Stacking, bring-back, fade games, min-unique lineups, and player-group rules
- Correlated Monte Carlo (500 / 1,000 / 2,000 / 5,000 sims) in a Web Worker
- Ranked metrics: Sim ROI %, Cash %, Top 10 %, Top 1 %, Win %, Proj Pts, Ceiling, Own %, Leverage

## College Totals Predictor

Paste a table from [kenpom.com](https://kenpom.com) or upload a KenPom CSV. The importer accepts classic headers (`AdjO`, `AdjD`, `AdjT`, `AdjEM`, `SOS`) and the current site labels (`ORtg`, `DRtg`, `NetRtg`), including rank columns that appear when you copy the HTML table. A second paste of Four Factors can be merged in (`eFG%`, `TO%`, `OR%`, `FTR`, `3PA/FGA` when present).

- CBB: SOS-regressed AdjO/AdjD, adjusted tempo, home court, 3PT variance, free-throw rate, late-game fouling, injury adjustments
- CFB: plays per game, yards/play efficiency, red-zone rate, weather/wind/precipitation, home field
- Outputs: projected score and total, median, over/under %, fair line, edge, OVER/UNDER/PASS, quarter-Kelly units, distribution chart
- Batch CSV import for a full night of games

## Local checks

```bash
node tests/run.js
python3 -m http.server 8080
# open http://localhost:8080/labs/dfs-simulator.html
```

## Deploy

```bash
npx wrangler pages deploy . --project-name=courtedge-live --branch=main
```

The tools are fully client-side. KenPom and LineStar data never leave the browser.

Payout curves and totals models are ranking tools, not guarantees. For entertainment. Not financial advice. If gambling is a problem, call 1-800-GAMBLER.
