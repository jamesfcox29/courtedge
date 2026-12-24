#!/usr/bin/env node
'use strict';

var Core = require('../js/core.js');
var Rosters = require('../js/rosters.js');
var Samples = require('../js/samples.js');
var DFS = require('../js/dfs-engine.js');
var KenPom = require('../js/kenpom.js');
var College = require('../js/college-engine.js');

var passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) { passed++; console.log('  ok  ' + msg); }
  else { failed++; console.error('  FAIL  ' + msg); }
}
function almost(a, b, eps) { return Math.abs(a - b) <= (eps || 1e-6); }

console.log('CSV / LineStar / DraftKings');
var ls = [
  'Name,Position,Team,Salary,Projected,Ceiling,Floor,ProjOwn,DFS_ID,VersusStr,VegasImplied',
  'Alpha Guard,PG,AAA,8000,32.5,48,16,18.2,111,@BBB,112.5',
  'Beta Wing,SF,BBB,7000,28.1,42,12,12.0,222,vs AAA,110.0'
].join('\n');
var lsParsed = DFS.parseSlate(ls);
assert(lsParsed.report.source === 'linestar', 'detects LineStar from DFS_ID / ProjOwn / VersusStr');
assert(lsParsed.players.length === 2, 'parses LineStar rows');
assert(lsParsed.players[0].id === '111', 'reads DFS_ID');
assert(almost(lsParsed.players[0].own, 0.182, 0.0001), 'converts ProjOwn percent to fraction');
assert(lsParsed.players[0].opp === 'BBB', 'parses opponent from VersusStr');
assert(lsParsed.report.mapped.some(function (m) { return m.field === 'proj'; }), 'maps Projected column');

var lsAlt = [
  'DFS_ID,Name,POS,Team,Salary,Proj,Floor,Ceiling,pOwn,Opponent',
  '333,Gamma,SG,CCC,6500,24,10,38,9.5,DDD'
].join('\n');
var alt = DFS.parseSlate(lsAlt);
assert(alt.players[0].proj === 24, 'maps LineStar Proj header');
assert(alt.players[0].pos[0] === 'SG', 'maps POS header');
assert(almost(alt.players[0].own, 0.095, 0.0001), 'maps pOwn header');

var dk = [
  'Position,Name + ID,Name,ID,Roster Position,Salary,Game Info,TeamAbbrev,AvgPointsPerGame',
  'PG,Star Guard (444),Star Guard,444,PG/G,9000,EEE@FFF 07:00PM ET,EEE,31.2',
  'C,Big Man (555),Big Man,555,C,7200,EEE@FFF 07:00PM ET,FFF,26.4'
].join('\n');
var dkParsed = DFS.parseSlate(dk);
assert(dkParsed.report.source === 'draftkings', 'detects DraftKings salaries export');
assert(dkParsed.players[0].id === '444', 'reads DK ID');
assert(dkParsed.players[0].opp === 'FFF', 'parses opponent from Game Info');
assert(dkParsed.players[1].opp === 'EEE', 'home team opponent from Game Info');

var weird = 'Player,Cost,FPTS\nSomeone,5000,20';
var weirdParsed = DFS.parseSlate(weird);
assert(weirdParsed.report.mapped.some(function (m) { return m.header === 'Player'; }), 'maps alternate Name header Player');
assert(weirdParsed.report.mapped.some(function (m) { return m.header === 'Cost'; }), 'maps alternate Salary header Cost');
assert(weirdParsed.report.warnings.length > 0, 'emits mapping warnings for missing optional columns');
var broken = false;
try { DFS.parseSlate('Foo,Bar\n1,2'); } catch (e) { broken = !!(e.report && e.report.missing.length); }
assert(broken, 'unmapped CSV returns column-mapping feedback');

console.log('Rosters');
assert(Rosters.ROSTERS.CBB.join(',') === 'G,G,G,F,F,UTIL,UTIL,UTIL', 'CBB classic slots');
assert(Rosters.ROSTERS.CFB.join(',') === 'QB,RB,RB,WR,WR,WR,FLEX,SFLEX', 'CFB classic slots');
assert(Rosters.SALARY_CAP.CBB === 50000 && Rosters.SALARY_CAP.CFB === 50000, 'college salary caps');
assert(Rosters.slotTest('CBB', 'G')(['G']), 'CBB G slot');
assert(Rosters.slotTest('CBB', 'F')(['F']), 'CBB F slot');
assert(Rosters.slotTest('CFB', 'SFLEX')(['QB']), 'CFB S-FLEX accepts QB');
assert(Rosters.slotTest('CFB', 'FLEX')(['RB']), 'CFB FLEX accepts RB');
assert(!Rosters.slotTest('CFB', 'FLEX')(['QB']), 'CFB FLEX rejects QB');

console.log('Sample slates + builders');
['NBA', 'CBB', 'CFB', 'NFL', 'MLB', 'NHL', 'PGA', 'MMA'].forEach(function (sport) {
  var parsed = DFS.parseSlate(Samples.sampleCSV(sport));
  assert(parsed.players.length >= Rosters.ROSTERS[sport].length, sport + ' sample has enough players');
  var cfg = {
    sport: sport, showdown: false, slots: Rosters.rosterFor(sport, false),
    cap: 50000, minSal: 47000, stackTarget: Rosters.rulesFor(sport).defaultStack,
    maxPerTeam: Rosters.rulesFor(sport).maxTeam, minGames: Rosters.rulesFor(sport).minGames,
    groups: [], locks: []
  };
  parsed.players.forEach(function (p, i) { p._i = i; });
  var builder = DFS.makeBuilder(parsed.players, cfg);
  var built = 0, lu = null;
  for (var t = 0; t < 80 && !lu; t++) {
    lu = builder.build({ mode: 'cand', greed: 1.1, rand: 1.2, stackBoost: 4, stackSoft: 1.4, stackTarget: cfg.stackTarget, primaryTeam: null, locks: [] });
  }
  assert(!!lu, sport + ' builder produces a lineup');
  if (lu) {
    var errs = DFS.validateLineup(lu, cfg);
    assert(errs.length === 0, sport + ' lineup is cap/slot legal (' + errs.join('; ') + ')');
    assert(lu.sal <= 50000, sport + ' salary cap');
  }
});

console.log('Locks / excludes / exposure / uniqueness');
var nba = DFS.parseSlate(Samples.sampleCSV('NBA'));
var lock = nba.players.find(function (p) { return p.name === 'Nikola Jokic'; });
lock.lock = true;
var cfgNba = {
  sport: 'NBA', showdown: false, slots: Rosters.rosterFor('NBA', false),
  cap: 50000, minSal: 46000, stackTarget: 2, maxPerTeam: 4, minGames: 2, groups: [], locks: [lock]
};
var b = DFS.makeBuilder(nba.players.filter(function (p) { return p.name !== 'Luka Doncic'; }), cfgNba);
var locked = null;
for (var i = 0; i < 120 && !locked; i++) {
  locked = b.build({ mode: 'cand', greed: 1.1, rand: 1.3, stackBoost: 3, stackSoft: 1.3, stackTarget: 2, primaryTeam: 'DEN', locks: [lock] });
}
assert(locked && locked.players.some(function (p) { return p.name === 'Nikola Jokic'; }), 'lock is honored');
assert(locked && !locked.players.some(function (p) { return p.name === 'Luka Doncic'; }), 'excluded player stays out');

var fake = [];
for (var n = 0; n < 12; n++) {
  fake.push({
    roi: 20 - n,
    players: nba.players.slice(n, n + 8),
    cpt: -1
  });
}
var selected = DFS.selectFinal(fake, { numLineups: 5, maxExp: 40, minUnique: 2, playerMax: {}, playerMin: {} });
assert(selected.length === 5, 'selects requested lineup count');
var uniqOk = true;
for (var a = 0; a < selected.length; a++) {
  for (var c = a + 1; c < selected.length; c++) {
    if (DFS.uniqueCount(selected[a], selected[c]) < 2) uniqOk = false;
  }
}
assert(uniqOk, 'min-unique diversity holds');

var upload = DFS.exportUpload([{ players: nba.players.slice(0, 8), cpt: -1, sal: 48000 }], { showdown: false, slots: Rosters.ROSTERS.NBA }, false);
assert(upload.split('\n')[0] === 'PG,SG,SF,PF,C,G,F,UTIL', 'DK upload header uses roster slots');
assert(upload.indexOf('(') >= 0, 'Name (ID) export includes ids');
var ids = DFS.exportUpload([{ players: nba.players.slice(0, 8), cpt: -1, sal: 48000 }], { showdown: false, slots: Rosters.ROSTERS.NBA }, true);
assert(ids.split('\n')[1].indexOf('(') < 0, 'IDs-only export omits names');

console.log('KenPom importer');
var kp = KenPom.parseKenPom(KenPom.sampleKenPomPaste());
assert(kp.count >= 8, 'parses sample KenPom paste');
var ill = KenPom.findTeam(kp.teams, 'Illinois');
assert(ill && almost(ill.adjO, 133.5, 0.01), 'reads ORtg/AdjO');
assert(ill && almost(ill.adjD, 95.1, 0.01), 'reads DRtg/AdjD');
assert(ill && almost(ill.adjT, 75.9, 0.01), 'reads AdjT');
assert(ill && almost(ill.adjEM, 38.43, 0.01), 'reads NetRtg/AdjEM');
assert(ill && almost(ill.sos, 6.26, 0.01), 'reads SOS');
assert(KenPom.findTeam(kp.teams, 'UConn').team === 'Connecticut', 'UConn alias maps to Connecticut');

var classic = [
  'Rk,Team,Conf,W-L,AdjEM,AdjO,AdjD,AdjT,SOS',
  '1,Duke,ACC,11-2,32.11,121.8,89.7,69.6,5.50'
].join('\n');
var classicParsed = KenPom.parseKenPom(classic);
assert(classicParsed.teams[0].adjO === 121.8, 'parses classic AdjO CSV headers');

var ff = [
  'Team,Conf,AdjT,AdjO,eFG%,TO%,OR%,FTRate,AdjD,eFG%,TO%,OR%,FTRate,3PA/FGA',
  'Duke,ACC,69.6,121.8,54.2,15.1,31.4,33.0,89.7,45.8,19.2,26.1,28.4,39.5'
].join('\n');
var ffParsed = KenPom.parseKenPom(ff);
assert(ffParsed.mapping.kind === 'fourfactors', 'detects Four Factors table');
assert(ffParsed.teams[0].offEFG === 54.2, 'reads offensive eFG%');
var merged = KenPom.mergeTeams(classicParsed.teams, ffParsed.teams);
assert(merged[0].offEFG === 54.2 && merged[0].sos === 5.50, 'merges Four Factors onto ratings');

console.log('College totals');
var away = College.cbbTeamFromKenPom(KenPom.findTeam(kp.teams, 'Houston'));
var home = College.cbbTeamFromKenPom(KenPom.findTeam(kp.teams, 'Illinois'));
var cbb = College.simulateCBBGame(away, home, { sims: 800, marketTotal: 160.5, site: 'home', odds: -110 });
assert(cbb.projTotal > 110 && cbb.projTotal < 190, 'CBB projected total in plausible range (' + cbb.projTotal.toFixed(1) + ')');
assert(cbb.overPct + cbb.underPct + cbb.pushPct > 99, 'CBB over/under percents sum to ~100');
assert(['OVER', 'UNDER', 'PASS'].indexOf(cbb.signal) >= 0, 'CBB signal is OVER/UNDER/PASS');
assert(cbb.totals.length === 800, 'CBB returns full distribution');
assert(isFinite(cbb.quarterKelly), 'quarter-Kelly is finite');

var cfb = College.simulateCFBGame(
  College.cfbTeam({ name: 'Texas', plays: 68, off: 6.4, def: 4.9, rz: 0.64 }),
  College.cfbTeam({ name: 'Georgia', plays: 66, off: 6.1, def: 4.7, rz: 0.62 }),
  { sims: 800, marketTotal: 57.5, site: 'home', weather: 'clear', wind: 6, precip: 0 }
);
assert(cfb.projTotal > 30 && cfb.projTotal < 90, 'CFB projected total in plausible range (' + cfb.projTotal.toFixed(1) + ')');
var rainy = College.weatherAdj({ weather: 'rain', wind: 16, precip: 0.4 });
assert(rainy < 0, 'weather adjustment lowers totals in rain/wind');

var batch = College.parseBatch('sport,away,home,marketTotal,spread,site\nCBB,Houston,Illinois,160.5,-4.5,home\nCBB,Duke,Kansas,156.5,1.5,home');
assert(batch.length === 2, 'parses batch slate');
var ranked = College.simulateBatch(batch, kp.teams, null, { sims: 400 });
assert(ranked.length === 2 && ranked[0].fairLine, 'batch simulation ranks games');

console.log('Kelly helpers');
assert(Core.americanToImplied(-110) > 0.52 && Core.americanToImplied(-110) < 0.53, '-110 implied probability');
assert(Core.kellyFraction(0.58, -110) > 0, 'positive Kelly when model beats juice');

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
