# CourtEdge — Contest Simulator

A self-contained, client-side **DFS contest simulator** for courtedge.net. Paste a
slate, run a Monte Carlo simulation of the actual contest, and get lineups ranked by
**simulated ROI**, with a one-click DraftKings upload file.

- **File:** [`labs/dfs-simulator.html`](labs/dfs-simulator.html) — single file, no build step, no server. Runs entirely in the browser.
- **Serves at:** `/labs/dfs-simulator` once deployed to Cloudflare Pages.

## What it does

1. **Parses a slate CSV** — LineStar (`Name,Position,Team,Salary,Projected,Ceiling,Floor,ProjOwn,DFS_ID,VersusStr,VegasImplied,BatOrder`) or a DraftKings salaries export. Column detection is header-name based and case-insensitive, so both formats work. `DFS_ID` is used as the DraftKings player ID for the upload file.
2. **Simulates the contest** — each player's fantasy score is drawn from a lognormal built from projection + ceiling + floor. Teammates are positively correlated (stacks boom/bust together); pitchers are negatively correlated with the opposing lineup. Thousands of simulated slates place every candidate lineup against an **ownership-weighted field** and pay it out on the selected **payout curve** (GPP top-heavy, single-entry, double-up, 50/50).
3. **Builds & ranks lineups** — a randomized, stack-aware, cap-legal optimizer generates a diverse candidate pool; results are ranked by mean ROI and de-duplicated with an exposure cap.
4. **Exports** — DraftKings bulk-upload CSV (`Name (ID)` cells in the correct slot order) plus an exposure report.

Supports **all sports** (MLB, NBA, WNBA, NFL, NHL, PGA, MMA) and both **Classic** and
**Showdown** (CPT 1.5×). Rosters are data-driven in the `ROSTERS` / `SPORT_RULES`
objects at the top of the script — easy to edit if a site changes a format.

## The "fade the first 3 games" playbook

In section **3 · Playbook**, tick the games to fade — every player in those games is
removed from the pool, and lineups are built from **everything else**. LineStar has no
start times, so use **"fade first 3 listed"** or hand-pick your three earliest games,
then Simulate and download the upload CSV. A banner confirms which games were faded.

## Deploying to courtedge.net

This repo is a source mirror. To publish, copy the file into your local
`~/courtedge-deploy` tree and deploy with wrangler (same flow as articles):

```bash
# 1. copy the lab into the deploy folder
mkdir -p ~/courtedge-deploy/labs
cp labs/dfs-simulator.html ~/courtedge-deploy/labs/dfs-simulator.html

# 2. deploy both Pages projects (courtedge-brq fallback + courtedge.net)
export CLOUDFLARE_API_TOKEN='<owner-token>'
cd ~/courtedge-deploy
for PROJ in courtedge courtedge-live; do
  echo "=== $PROJ ==="
  npx wrangler pages deploy . --project-name=$PROJ --branch=main --commit-dirty=true
done
```

Live at `https://courtedge.net/labs/dfs-simulator` (and the `courtedge-brq.pages.dev`
fallback). The tool is fully client-side, so it needs no Pages secrets and no API
routes — if you want it gated, drop it inside the paywall block from the
`courtedge-premium-article` template.

## Notes

- Payout curves are realistic **models**, not a specific contest's exact prize table.
  Treat ROI as a **ranking signal**, not a guaranteed return.
- Engine defaults (1,500 sims × 300 candidates × 1,500-lineup field) run in a couple of
  seconds in-browser and are tunable under **Advanced engine settings**.
