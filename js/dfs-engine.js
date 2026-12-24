(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./core.js'), require('./rosters.js'));
  } else {
    root.CEDFS = factory(root.CECore, root.CERosters);
  }
})(typeof self !== 'undefined' ? self : this, function (Core, Rosters) {
  'use strict';

  var COLMAP = {
    name: ['name', 'player', 'playername', 'nickname', 'fighter', 'golfer'],
    pos: ['position', 'pos', 'rosterposition', 'rosterpos'],
    team: ['team', 'teamabbrev', 'tm', 'pteam', 'teamabbreviation'],
    salary: ['salary', 'sal', 'cost', 'price', 'dksalary'],
    proj: ['projected', 'projection', 'proj', 'fpts', 'myproj', 'userproj', 'pp', 'points', 'avgpointspergame'],
    ceil: ['ceiling', 'ceil', 'max', 'ceilstr'],
    floor: ['floor', 'flr', 'min', 'floorstr'],
    own: ['projown', 'pown', 'ownership', 'own', 'projownership', 'slateownership', 'ownpercent'],
    id: ['dfsid', 'dkid', 'id', 'playerid', 'draftkingsid'],
    opp: ['versusstr', 'opponent', 'opp', 'vs', 'oppteam'],
    game: ['game', 'gameinfo', 'gameinfomation', 'matchup', 'event'],
    imp: ['vegasimplied', 'impliedtotal', 'implied', 'itt', 'teamtotal'],
    total: ['vegastotals', 'total', 'ou', 'overunder', 'gameline'],
    bat: ['batorder', 'order', 'battingorder']
  };

  var FIELD_LABELS = {
    name: 'Name', pos: 'Position', team: 'Team', salary: 'Salary', proj: 'Projection',
    ceil: 'Ceiling', floor: 'Floor', own: 'Ownership', id: 'DFS ID', opp: 'Opponent',
    game: 'Game', imp: 'Implied total', total: 'Game total', bat: 'Batting order'
  };

  function headerIndex(headers) {
    var norm = headers.map(Core.normKey);
    var idx = {};
    var used = {};
    Object.keys(COLMAP).forEach(function (field) {
      for (var i = 0; i < COLMAP[field].length; i++) {
        var want = COLMAP[field][i];
        var at = norm.indexOf(want);
        if (at >= 0 && !used[at]) { idx[field] = at; used[at] = field; break; }
      }
    });
    if (idx.own === idx.proj) delete idx.own;
    if (idx.id === undefined) {
      var nameId = norm.indexOf('nameid');
      if (nameId >= 0) idx.nameId = nameId;
    }
    return idx;
  }

  function detectSource(headers, idx) {
    var norm = headers.map(Core.normKey);
    if (norm.indexOf('dfsid') >= 0 || (norm.indexOf('projown') >= 0 && norm.indexOf('versusstr') >= 0)) return 'linestar';
    if (norm.indexOf('nameid') >= 0 || (norm.indexOf('rosterposition') >= 0 && norm.indexOf('gameinfo') >= 0)) return 'draftkings';
    if (idx.id !== undefined && idx.proj !== undefined) return 'linestar';
    return 'generic';
  }

  function mappingReport(headers, idx, source) {
    var mapped = [];
    var missing = [];
    Object.keys(FIELD_LABELS).forEach(function (field) {
      if (idx[field] !== undefined) mapped.push({ field: field, label: FIELD_LABELS[field], header: headers[idx[field]] });
      else if (field === 'name' || field === 'salary') missing.push(FIELD_LABELS[field]);
    });
    var used = {};
    Object.keys(idx).forEach(function (k) { used[idx[k]] = 1; });
    var unused = headers.filter(function (_, i) { return !used[i]; });
    var warnings = [];
    if (idx.proj === undefined) warnings.push('No projection column found — players will import with 0 projected points until you edit them.');
    if (idx.own === undefined) warnings.push('No ownership column found — field modeling will fall back to projection/salary.');
    if (idx.id === undefined && idx.nameId === undefined) warnings.push('No DraftKings ID column found — upload CSV will use names only.');
    if (idx.pos === undefined) warnings.push('No position column found — every player will be treated as UTIL.');
    return { source: source, mapped: mapped, missing: missing, unused: unused, warnings: warnings, headers: headers, index: idx };
  }

  function teamsFromOpp(oppStr, ownTeam, allTeams) {
    if (!oppStr) return null;
    var s = String(oppStr);
    if (s.indexOf(':') >= 0) s = s.substring(s.lastIndexOf(':') + 1);
    s = s.replace(/^@/, '').replace(/^vs\.?/i, '').replace(/^at\s/i, '').trim();
    var toks = s.split(/[^A-Za-z0-9]+/).filter(Boolean);
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i].toUpperCase();
      if (t !== ownTeam && allTeams.indexOf(t) >= 0) return t;
    }
    for (var j = 0; j < toks.length; j++) {
      if (toks[j].length >= 2 && toks[j].length <= 5) return toks[j].toUpperCase();
    }
    return null;
  }

  function parseGameInfo(game, team) {
    if (!game) return { opp: '', home: false };
    var s = String(game).split(' ')[0];
    var parts = s.split('@');
    if (parts.length === 2) {
      var away = parts[0].toUpperCase();
      var home = parts[1].toUpperCase();
      if (team === away) return { opp: home, home: false };
      if (team === home) return { opp: away, home: true };
    }
    return { opp: '', home: false };
  }

  function extractIdFromNameId(v) {
    var m = String(v || '').match(/\((\d+)\)\s*$/);
    return m ? m[1] : '';
  }

  function parseSlate(text, overrideIdx) {
    var table = Core.parseTable(text, ',');
    var headers = table.headers;
    if (!headers.length) throw new Error('Empty CSV.');
    var idx = overrideIdx || headerIndex(headers);
    var source = detectSource(headers, idx);
    var report = mappingReport(headers, idx, source);
    if (idx.name === undefined && idx.nameId === undefined) {
      var err = new Error('Could not find a Name column. Map columns or check the header row.');
      err.report = report;
      throw err;
    }
    if (idx.salary === undefined) {
      var err2 = new Error('Could not find a Salary column. Map columns or check the header row.');
      err2.report = report;
      throw err2;
    }
    var rows = table.rows;
    var allTeams = {};
    rows.forEach(function (r) {
      var t = ((idx.team !== undefined ? r[idx.team] : '') || '').trim().toUpperCase();
      if (t) allTeams[t] = 1;
    });
    var teamList = Object.keys(allTeams);
    var ownVals = [];
    var players = [];
    rows.forEach(function (r, rowI) {
      var name = ((idx.name !== undefined ? r[idx.name] : '') || '').trim();
      if (!name && idx.nameId !== undefined) name = String(r[idx.nameId] || '').replace(/\s*\(\d+\)\s*$/, '').trim();
      if (!name) return;
      var salary = Core.num(r[idx.salary]);
      if (salary <= 0) return;
      var proj = idx.proj !== undefined ? Core.num(r[idx.proj]) : 0;
      var ceil = idx.ceil !== undefined ? Core.num(r[idx.ceil]) : 0;
      var floor = idx.floor !== undefined ? Core.num(r[idx.floor]) : 0;
      var posRaw = (idx.pos !== undefined ? r[idx.pos] : '') || '';
      var tokens = posRaw.toUpperCase().split(/[\/,;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (!tokens.length) tokens = ['UTIL'];
      var team = ((idx.team !== undefined ? r[idx.team] : '') || '').trim().toUpperCase();
      var opp = '';
      if (idx.opp !== undefined) opp = teamsFromOpp(r[idx.opp], team, teamList) || '';
      if (!opp && idx.game !== undefined) opp = parseGameInfo(r[idx.game], team).opp;
      var id = '';
      if (idx.id !== undefined) id = String(r[idx.id] || '').trim();
      if (!id && idx.nameId !== undefined) id = extractIdFromNameId(r[idx.nameId]);
      var ownRaw = idx.own !== undefined ? Core.num(r[idx.own]) : 0;
      ownVals.push(ownRaw);
      players.push({
        uid: rowI + ':' + name,
        name: name, team: team, opp: opp, pos: tokens,
        salary: salary, proj: proj,
        ceil: ceil > 0 ? ceil : 0, floor: floor >= 0 ? floor : 0,
        ownRaw: ownRaw, own: 0,
        id: id,
        imp: idx.imp !== undefined ? Core.num(r[idx.imp]) : 0,
        bat: idx.bat !== undefined ? Core.num(r[idx.bat]) : 0,
        lock: false, exclude: false, minExp: 0, maxExp: 100
      });
    });
    var maxOwn = ownVals.reduce(function (a, b) { return Math.max(a, b); }, 0);
    var ownDiv = maxOwn > 1.5 ? 100 : 1;
    players.forEach(function (p) { p.own = Math.max(0, p.ownRaw) / ownDiv; });
    report.playerCount = players.length;
    report.ownScale = ownDiv === 100 ? 'percent' : 'fraction';
    return { players: players, report: report, headers: headers };
  }

  function buildGames(players) {
    var map = {};
    players.forEach(function (p, i) {
      if (!p.team) return;
      var key = p.opp ? [p.team, p.opp].sort().join('@') : p.team;
      if (!map[key]) map[key] = { key: key, teams: {}, total: 0, idxs: [] };
      map[key].teams[p.team] = 1;
      if (p.opp) map[key].teams[p.opp] = 1;
      map[key].idxs.push(i);
    });
    return Object.keys(map).map(function (k) {
      var g = map[k];
      var teams = Object.keys(g.teams);
      var impByTeam = {};
      g.idxs.forEach(function (i) {
        var p = players[i];
        if (p.imp) impByTeam[p.team] = p.imp;
      });
      var tot = 0;
      teams.forEach(function (t) { tot += impByTeam[t] || 0; });
      return { key: k, teams: teams, label: teams.join(' vs '), total: tot, idxs: g.idxs };
    });
  }

  function autoSport(players, games) {
    var pos = {};
    players.forEach(function (p) { p.pos.forEach(function (t) { pos[t] = 1; }); });
    if (pos.SP || pos.RP || (pos.SS && pos['1B'])) return 'MLB';
    if (pos.QB && (pos.DST || pos.TE) && !pos.SFLEX) return pos.DST ? 'NFL' : 'CFB';
    if (pos.QB && (pos.RB || pos.WR) && !pos.DST && !pos.TE) return 'CFB';
    if (pos.QB) return pos.DST ? 'NFL' : 'CFB';
    if (pos.PG || pos.SG || pos.SF || pos.PF) return 'NBA';
    if (pos.G && pos.F && !pos.C && !pos.PG) return games && games.length > 8 ? 'CBB' : 'CBB';
    if (pos.LW || pos.RW || (pos.G && pos.D && pos.C)) return 'NHL';
    if (players.length && players.every(function (p) { return p.pos.indexOf('G') >= 0; }) && players.length <= 200) return 'PGA';
    if (players.length && players.every(function (p) { return p.pos.indexOf('F') >= 0; }) && players.length <= 40) return 'MMA';
    return null;
  }

  function scoreFromZ(mean, sd, z) {
    if (mean <= 0) return 0;
    if (sd <= 0) sd = mean * 0.4;
    var cv = sd / mean;
    var sig = Math.sqrt(Math.log(1 + cv * cv));
    var mu = Math.log(mean) - sig * sig / 2;
    return Math.exp(mu + sig * z);
  }

  function isOppCorrPos(p, sport) {
    var t = p.pos;
    if (sport === 'MLB') return t.indexOf('P') >= 0 || t.indexOf('SP') >= 0 || t.indexOf('RP') >= 0;
    if (sport === 'NFL') return t.indexOf('DST') >= 0 || t.indexOf('DEF') >= 0;
    if (sport === 'NHL') return t.indexOf('G') >= 0;
    if (sport === 'MMA') return true;
    return false;
  }

  function makeBuilder(activePool, cfg) {
    var slots = cfg.slots, cap = cfg.cap, sport = cfg.sport, isSD = cfg.showdown;
    var rules = Rosters.rulesFor(sport);
    var minSal = Infinity;
    for (var i = 0; i < activePool.length; i++) if (activePool[i].salary < minSal) minSal = activePool[i].salary;
    if (!isFinite(minSal)) minSal = 0;
    var tests = isSD ? null : slots.map(function (s) { return Rosters.slotTest(sport, s); });
    function countsCap(p) {
      for (var k = 0; k < p.pos.length; k++) if (rules.noCapPos.indexOf(p.pos[k]) >= 0) return false;
      return true;
    }
    function groupCount(picks, group) {
      var n = 0;
      picks.forEach(function (p) { if (group.names[p.name]) n++; });
      return n;
    }
    function violatesGroups(picks, groups) {
      if (!groups || !groups.length) return false;
      for (var g = 0; g < groups.length; g++) {
        var grp = groups[g];
        var n = groupCount(picks, grp);
        if (grp.type === 'max' && n > grp.n) return true;
        if (grp.type === 'min' && n < grp.n) return true;
        if (grp.type === 'pair') {
          var hasA = picks.some(function (p) { return p.name === grp.a; });
          var hasB = picks.some(function (p) { return p.name === grp.b; });
          if (hasA && !hasB) return true;
        }
      }
      return false;
    }
    function weightOf(p, opts, teamCnt) {
      var base;
      if (opts.mode === 'field') {
        base = Math.pow((p.own > 0 ? p.own : 0.02), opts.greed > 1.1 ? 1.25 : 1.05) + 0.002;
        if (opts.ownBudget && p._ownGap != null) base *= p._ownGap > 0 ? (2.2 + Math.min(8, p._ownGap / 4)) : 0.08;
        if ((p.own || 0) < 0.06) base *= 0.08;
      }
      else {
        var v = p.proj > 0 ? p.proj : 0.1;
        base = Math.pow(v, opts.greed);
        if (opts.leverage) base *= (1.15 - Math.min(0.5, p.own));
      }
      if (opts.primaryTeam && p.team === opts.primaryTeam && (teamCnt[p.team] || 0) < opts.stackTarget) base *= opts.stackBoost;
      if (opts.bringBackTeam && p.team === opts.bringBackTeam) base *= 2.2;
      if (opts.mode !== 'field' && (teamCnt[p.team] || 0) > 0 && countsCap(p)) base *= opts.stackSoft;
      base *= (0.6 + Core.random() * opts.rand);
      return base;
    }
    function pickWeighted(list, opts, teamCnt) {
      var tot = 0, i;
      if (opts.ownBudget && Core.random() < 0.72) {
        var best = list[0], bestGap = -1e9;
        for (i = 0; i < list.length; i++) {
          var gap = list[i]._ownGap != null ? list[i]._ownGap : 0;
          if (gap > bestGap) { bestGap = gap; best = list[i]; }
        }
        if (bestGap > 0) return best;
      }
      for (i = 0; i < list.length; i++) tot += list[i]._w = weightOf(list[i], opts, teamCnt);
      if (tot <= 0) return list[Math.floor(Core.random() * list.length)];
      var r = Core.random() * tot;
      for (i = 0; i < list.length; i++) { r -= list[i]._w; if (r <= 0) return list[i]; }
      return list[list.length - 1];
    }

    function teamCapLimit(team) {
      if (cfg.teamMax && cfg.teamMax[team] != null) return cfg.teamMax[team];
      if (cfg.maxPerTeam != null) return cfg.maxPerTeam;
      return rules.maxTeam;
    }
    function teamMinLimit(team) {
      if (cfg.teamMin && cfg.teamMin[team] != null) return cfg.teamMin[team];
      return 0;
    }

    function buildClassic(opts) {
      var used = {}, teamCnt = {}, teamCapCnt = {}, gamesUsed = {}, sal = 0;
      var locks = opts.locks || [];
      var slotFilled = new Array(slots.length);
      function place(p, slotI) {
        slotFilled[slotI] = { p: p };
        used[p.name] = 1; sal += p.salary;
        teamCnt[p.team] = (teamCnt[p.team] || 0) + 1;
        if (countsCap(p)) teamCapCnt[p.team] = (teamCapCnt[p.team] || 0) + 1;
        if (p.opp) gamesUsed[[p.team, p.opp].sort().join('@')] = 1;
        else if (p.team) gamesUsed[p.team] = 1;
      }
      for (var li = 0; li < locks.length; li++) {
        var lp = locks[li], placed = false;
        for (var si = 0; si < slots.length; si++) {
          if (!slotFilled[si] && tests[si](lp.pos)) { place(lp, si); placed = true; break; }
        }
        if (!placed) return null;
      }
      for (var slot = 0; slot < slots.length; slot++) {
        if (slotFilled[slot]) continue;
        var remaining = 0;
        for (var q = slot; q < slots.length; q++) if (!slotFilled[q]) remaining++;
        var budgetForRest = (remaining - 1) * minSal;
        var elig = [];
        for (var pi = 0; pi < activePool.length; pi++) {
          var p = activePool[pi];
          if (used[p.name]) continue;
          if (!tests[slot](p.pos)) continue;
          if (sal + p.salary + budgetForRest > cap) continue;
          if (countsCap(p) && (teamCapCnt[p.team] || 0) >= teamCapLimit(p.team)) continue;
          elig.push(p);
        }
        if (!elig.length) return null;
        place(pickWeighted(elig, opts, teamCnt), slot);
      }
      if (sal < cfg.minSal) return null;
      if (Object.keys(gamesUsed).length < (cfg.minGames || rules.minGames)) return null;
      var players = slotFilled.map(function (f) { return f.p; });
      var teams = Object.keys(teamCnt);
      for (var t = 0; t < teams.length; t++) {
        if ((teamCnt[teams[t]] || 0) < teamMinLimit(teams[t])) return null;
      }
      if (opts.primaryTeam && cfg.stackTarget > 0 && (teamCnt[opts.primaryTeam] || 0) < Math.min(cfg.stackTarget, 2) && opts.mode !== 'field') {
        // soft: allow some misses
      }
      if (violatesGroups(players, cfg.groups)) return null;
      return { players: players, cpt: -1, sal: sal };
    }

    function buildShowdown(opts) {
      var teamsInGame = {};
      for (var t = 0; t < activePool.length; t++) teamsInGame[activePool[t].team] = 1;
      var teamKeys = Object.keys(teamsInGame);
      var used = {}, sal = 0, picks = [], teamCnt = {};
      var locks = opts.locks || [];
      var cptList = activePool.filter(function (p) { return p.salary * 1.5 + 5 * minSal <= cap; });
      if (!cptList.length) return null;
      var cpt = null;
      if (locks.length) {
        var lockCpt = locks.filter(function (p) { return p.salary * 1.5 + 5 * minSal <= cap; });
        if (lockCpt.length && Core.random() < 0.45) cpt = lockCpt[Math.floor(Core.random() * lockCpt.length)];
      }
      if (!cpt) cpt = pickWeighted(cptList.slice(), { mode: opts.mode, greed: opts.greed, rand: opts.rand, stackBoost: 1, stackSoft: 1, stackTarget: 0, primaryTeam: null, leverage: opts.leverage }, {});
      used[cpt.name] = 1; sal += cpt.salary * 1.5; teamCnt[cpt.team] = 1; picks.push(cpt);
      for (var li = 0; li < locks.length; li++) {
        var lp = locks[li];
        if (used[lp.name]) continue;
        if (picks.length >= 6) return null;
        if (sal + lp.salary + (5 - picks.length) * minSal > cap) return null;
        used[lp.name] = 1; sal += lp.salary; teamCnt[lp.team] = (teamCnt[lp.team] || 0) + 1; picks.push(lp);
      }
      while (picks.length < 6) {
        var remaining = 6 - picks.length;
        var budgetForRest = (remaining - 1) * minSal;
        var elig = [];
        for (var pi = 0; pi < activePool.length; pi++) {
          var p = activePool[pi];
          if (used[p.name]) continue;
          if (sal + p.salary + budgetForRest > cap) continue;
          if ((teamCnt[p.team] || 0) >= 5) continue;
          elig.push(p);
        }
        if (!elig.length) return null;
        var chosen = pickWeighted(elig, opts, teamCnt);
        used[chosen.name] = 1; sal += chosen.salary; teamCnt[chosen.team] = (teamCnt[chosen.team] || 0) + 1; picks.push(chosen);
      }
      if (sal < cfg.minSal) return null;
      if (teamKeys.length >= 2 && Object.keys(teamCnt).length < 2) return null;
      if (violatesGroups(picks, cfg.groups)) return null;
      return { players: picks, cpt: 0, sal: sal };
    }

    return { build: function (opts) { return isSD ? buildShowdown(opts) : buildClassic(opts); }, minSal: minSal };
  }

  function lineupSig(l) {
    return l.players.map(function (p) { return p.name; }).sort().join('|') + (l.cpt >= 0 ? ('#' + l.players[l.cpt].name) : '');
  }

  function uniqueCount(a, b) {
    var set = {};
    a.players.forEach(function (p) { set[p.name] = 1; });
    var shared = 0;
    b.players.forEach(function (p) { if (set[p.name]) shared++; });
    return a.players.length - shared;
  }

  function pickPrimaryTeam(activePool) {
    var byTeam = {};
    activePool.forEach(function (p) {
      if (!byTeam[p.team]) byTeam[p.team] = { imp: p.imp || 0, n: 0 };
      byTeam[p.team].n++;
      if (p.imp > byTeam[p.team].imp) byTeam[p.team].imp = p.imp;
    });
    var teams = Object.keys(byTeam).filter(function (t) { return byTeam[t].n >= 3; });
    if (!teams.length) return null;
    var tot = 0;
    teams.forEach(function (t) { byTeam[t].w = Math.pow(Math.max(byTeam[t].imp, 1), 3); tot += byTeam[t].w; });
    var r = Core.random() * tot;
    for (var i = 0; i < teams.length; i++) { r -= byTeam[teams[i]].w; if (r <= 0) return teams[i]; }
    return teams[teams.length - 1];
  }

  function oppTeamOfPrimary(activePool, team) {
    for (var i = 0; i < activePool.length; i++) if (activePool[i].team === team && activePool[i].opp) return activePool[i].opp;
    return null;
  }

  function validateLineup(lineup, cfg) {
    var errors = [];
    var slots = cfg.slots;
    if (!cfg.showdown && lineup.players.length !== slots.length) errors.push('Wrong roster size');
    if (cfg.showdown && lineup.players.length !== 6) errors.push('Showdown needs 6 players');
    if (lineup.sal > cfg.cap) errors.push('Over salary cap');
    var names = {};
    lineup.players.forEach(function (p) {
      if (names[p.name]) errors.push('Duplicate player ' + p.name);
      names[p.name] = 1;
      if (p.exclude) errors.push('Excluded player ' + p.name);
    });
    (cfg.locks || []).forEach(function (lk) {
      if (!names[lk.name]) errors.push('Missing lock ' + lk.name);
    });
    if (!cfg.showdown) {
      lineup.players.forEach(function (p, i) {
        if (!Rosters.slotTest(cfg.sport, slots[i])(p.pos)) errors.push(p.name + ' ineligible for ' + slots[i]);
      });
    }
    return errors;
  }

  function isCashContest(cfg) {
    return cfg.payout === 'double' || cfg.payout === '5050';
  }

  function posHas(p, toks) {
    for (var i = 0; i < toks.length; i++) if (p.pos.indexOf(toks[i]) >= 0) return true;
    return false;
  }

  function expectedDuplicates(lu, contestField) {
    var geo = 1;
    lu.players.forEach(function (p) { geo *= Math.max(0.004, p.own || 0.02); });
    geo = Math.pow(geo, 1 / lu.players.length);
    var prod = 1;
    lu.players.forEach(function (p) { prod *= Math.max(0.008, p.own || 0.02); });
    return Math.max(0, contestField * prod * 12000);
  }

  function lineupSalary(lu) {
    return lu.players.reduce(function (a, p, ix) { return a + (lu.cpt === ix ? p.salary * 1.5 : p.salary); }, 0);
  }

  function rebalanceField(field, pool, cfg) {
    var counts = {};
    pool.forEach(function (p) { counts[p.name] = 0; });
    field.forEach(function (lu) { lu.players.forEach(function (p) { counts[p.name] = (counts[p.name] || 0) + 1; }); });
    var n = field.length || 1;
    var stars = pool.slice().sort(function (a, b) { return (b.own || 0) - (a.own || 0); });
    field.forEach(function (lu) {
      stars.forEach(function (star) {
        if ((counts[star.name] || 0) >= (star.own || 0) * n) return;
        if (lu.players.some(function (p) { return p.name === star.name; })) return;
        var slotI = -1, lowOwn = 2;
        for (var i = 0; i < lu.players.length; i++) {
          var slot = cfg.showdown ? 'FLEX' : cfg.slots[i];
          if (!cfg.showdown && !Rosters.slotTest(cfg.sport, slot)(star.pos)) continue;
          if ((lu.players[i].own || 0) < lowOwn) { lowOwn = lu.players[i].own || 0; slotI = i; }
        }
        if (slotI < 0) return;
        var cur = lu.players[slotI];
        lu.players[slotI] = star;
        var sal = lineupSalary(lu);
        if (sal > cfg.cap) {
          var swapped = false;
          for (var j = 0; j < lu.players.length && !swapped; j++) {
            if (j === slotI) continue;
            var other = lu.players[j];
            var cheap = null;
            for (var c = 0; c < pool.length; c++) {
              var cand = pool[c];
              if (cand.salary >= other.salary - 400) continue;
              if (lu.players.some(function (p) { return p.name === cand.name; })) continue;
              var slotJ = cfg.showdown ? 'FLEX' : cfg.slots[j];
              if (!cfg.showdown && !Rosters.slotTest(cfg.sport, slotJ)(cand.pos)) continue;
              if (!cheap || cand.salary < cheap.salary) cheap = cand;
            }
            if (!cheap) continue;
            lu.players[j] = cheap;
            if (lineupSalary(lu) <= cfg.cap) {
              counts[other.name]--;
              counts[cheap.name] = (counts[cheap.name] || 0) + 1;
              swapped = true;
            } else lu.players[j] = other;
          }
          if (lineupSalary(lu) > cfg.cap) {
            lu.players[slotI] = cur;
            return;
          }
        }
        counts[cur.name]--;
        counts[star.name] = (counts[star.name] || 0) + 1;
        lu.sal = lineupSalary(lu);
      });
    });
  }

  function fieldExposureReport(field, pool) {
    var exp = {}, n = field.length || 1;
    field.forEach(function (lu) {
      lu.players.forEach(function (p) { exp[p.name] = (exp[p.name] || 0) + 1; });
    });
    var xs = [], ys = [];
    pool.forEach(function (p) {
      xs.push((p.own || 0) * 100);
      ys.push((exp[p.name] || 0) / n * 100);
    });
    var mx = Core.mean(xs), my = Core.mean(ys), num = 0, dx = 0, dy = 0;
    for (var i = 0; i < xs.length; i++) {
      num += (xs[i] - mx) * (ys[i] - my);
      dx += (xs[i] - mx) * (xs[i] - mx);
      dy += (ys[i] - my) * (ys[i] - my);
    }
    var corr = (dx > 0 && dy > 0) ? num / Math.sqrt(dx * dy) : 0;
    return { corr: corr, fieldOwn: ys, projOwn: xs };
  }

  function splitTiedPayouts(scores, payoutFn, nEntries) {
    var idx = [];
    for (var i = 0; i < scores.length; i++) idx.push(i);
    idx.sort(function (a, b) { return scores[b] - scores[a]; });
    var profit = new Float64Array(scores.length);
    var rank = new Int32Array(scores.length);
    var i = 0;
    while (i < idx.length) {
      var j = i + 1;
      while (j < idx.length && scores[idx[j]] === scores[idx[i]]) j++;
      var prize = 0;
      for (var k = i; k < j; k++) prize += payoutFn((k + 0.5) / nEntries);
      var each = prize / (j - i);
      for (var t = i; t < j; t++) {
        profit[idx[t]] = each - 1;
        rank[idx[t]] = i;
      }
      i = j;
    }
    return { profit: profit, rank: rank };
  }

  function drawCorrelatedScores(active, ctx) {
    var P = active.length;
    var sport = ctx.sport;
    var g, t, i, k;
    for (g = 0; g < ctx.nGames; g++) {
      ctx.gameZ[g] = Core.randn();
      for (k = 0; k < 9; k++) ctx.batZ[g][k] = Core.randn();
    }
    for (t = 0; t < ctx.nTeams; t++) {
      ctx.teamZ[t] = Core.randn();
      ctx.blowZ[t] = Core.randn();
      ctx.scriptZ[t] = Core.randn();
    }
    for (i = 0; i < P; i++) {
      var p = active[i];
      var z = 0;
      var game = ctx.gameOf[i], team = ctx.teamOf[i], opp = ctx.oppTeamOf[i];
      if (sport === 'NBA' || sport === 'CBB' || sport === 'WNBA') {
        var blow = ctx.blowZ[team];
        var minutes = blow > 1.15 ? -0.55 : (blow < -1.15 ? 0.18 : 0);
        var usage = posHas(p, ['PG', 'SG', 'G']) ? 0.22 * ctx.teamZ[team] : 0.12 * ctx.teamZ[team];
        z = 0.42 * ctx.gameZ[game] + 0.38 * ctx.teamZ[team] + usage + minutes + 0.62 * Core.randn();
      } else if (sport === 'NFL' || sport === 'CFB') {
        if (posHas(p, ['QB'])) z = 0.28 * ctx.gameZ[game] + 0.62 * ctx.teamZ[team] + 0.55 * Core.randn();
        else if (posHas(p, ['WR', 'TE'])) z = 0.22 * ctx.gameZ[game] + 0.58 * ctx.teamZ[team] + 0.18 * (opp >= 0 ? ctx.teamZ[opp] : 0) + 0.58 * Core.randn();
        else if (posHas(p, ['RB'])) z = 0.18 * ctx.gameZ[game] + 0.40 * ctx.teamZ[team] + 0.28 * ctx.scriptZ[team] + 0.62 * Core.randn();
        else if (posHas(p, ['DST', 'DEF'])) z = -0.46 * (opp >= 0 ? ctx.teamZ[opp] : 0) + 0.30 * ctx.scriptZ[team] + 0.70 * Core.randn();
        else z = 0.25 * ctx.gameZ[game] + 0.40 * ctx.teamZ[team] + 0.75 * Core.randn();
      } else if (sport === 'MLB') {
        if (posHas(p, ['P', 'SP', 'RP'])) z = -0.52 * (opp >= 0 ? ctx.teamZ[opp] : 0) - 0.22 * ctx.gameZ[game] + 0.68 * Core.randn();
        else {
          var adj = (p.bat && ctx.batZ[game]) ? 0.16 * ctx.batZ[game][Math.max(0, Math.min(8, Math.round(p.bat) - 1))] : 0;
          z = 0.34 * ctx.gameZ[game] + 0.46 * ctx.teamZ[team] + adj + 0.64 * Core.randn();
        }
      } else if (sport === 'MMA') {
        var fight = ctx.gameZ[game];
        var finish = Core.random();
        var early = finish < 0.28 ? 0.85 : (finish > 0.82 ? -0.35 : 0);
        z = (ctx.mmaSide[i] ? 1 : -1) * (0.72 * fight) + early + 0.45 * Core.randn();
      } else {
        z = 0.30 * ctx.gameZ[game] + 0.40 * ctx.teamZ[team] + 0.75 * Core.randn();
        if (ctx.oppFlag[i] && opp >= 0) z = -0.48 * ctx.teamZ[opp] + 0.72 * Core.randn();
      }
      ctx.pScore[i] = scoreFromZ(ctx.meanArr[i], ctx.sdArr[i], z);
    }
  }

  function scoreLineupFlat(mat, row, roster, pScore, cpt) {
    var tot = 0, base = row * roster;
    for (var k = 0; k < roster; k++) {
      var v = pScore[mat[base + k]];
      if (cpt === k) v *= 1.5;
      tot += v;
    }
    return tot;
  }

  function makeScoreCtx(active, cfg, teams, teamIdx, games, gameIdx) {
    var P = active.length;
    function gameKeyOf(p) { return p.opp ? [p.team, p.opp].sort().join('@') : p.team; }
    var ctx = {
      sport: cfg.sport,
      nGames: games.length,
      nTeams: teams.length,
      gameZ: new Float64Array(Math.max(1, games.length)),
      teamZ: new Float64Array(Math.max(1, teams.length)),
      blowZ: new Float64Array(Math.max(1, teams.length)),
      scriptZ: new Float64Array(Math.max(1, teams.length)),
      batZ: [],
      pScore: new Float64Array(P),
      meanArr: new Float64Array(P),
      sdArr: new Float64Array(P),
      oppFlag: new Uint8Array(P),
      oppTeamOf: new Int32Array(P),
      teamOf: new Int32Array(P),
      gameOf: new Int32Array(P),
      mmaSide: new Uint8Array(P)
    };
    for (var g = 0; g < Math.max(1, games.length); g++) ctx.batZ[g] = new Float64Array(9);
    active.forEach(function (p, i) {
      ctx.meanArr[i] = p.proj;
      var sd = (p.ceil > 0 && p.ceil > p.floor) ? (p.ceil - p.floor) / 2.6 : p.proj * (isOppCorrPos(p, cfg.sport) ? 0.45 : 0.55);
      ctx.sdArr[i] = sd > 0 ? sd : Math.max(1, p.proj * 0.4);
      ctx.oppFlag[i] = isOppCorrPos(p, cfg.sport) ? 1 : 0;
      ctx.oppTeamOf[i] = (p.opp && teamIdx[p.opp] !== undefined) ? teamIdx[p.opp] : -1;
      ctx.teamOf[i] = teamIdx[p.team] != null ? teamIdx[p.team] : 0;
      var gk = gameKeyOf(p);
      ctx.gameOf[i] = gameIdx[gk] != null ? gameIdx[gk] : 0;
      ctx.mmaSide[i] = (p.team && games[ctx.gameOf[i]] && p.team === games[ctx.gameOf[i]].teams[0]) ? 1 : 0;
    });
    return ctx;
  }

  function runContest(cfg, onProgress) {
    return new Promise(function (resolve) {
      if (cfg.seed != null && cfg.seed !== '') Core.setSeed(cfg.seed);
      var active = cfg.active;
      active.forEach(function (p, i) { p._i = i; });
      var teamList = {};
      active.forEach(function (p) { teamList[p.team] = 1; });
      var teams = Object.keys(teamList);
      var teamIdx = {};
      teams.forEach(function (t, i) { teamIdx[t] = i; });
      var games = buildGames(active);
      var gameIdx = {};
      games.forEach(function (g, i) { gameIdx[g.key] = i; });

      var wantCands = Core.clamp(cfg.numCands || 500, 20, 2500);
      var fieldCfg = Object.assign({}, cfg, { minSal: Math.round(cfg.cap * 0.90) });
      var builder = makeBuilder(active, cfg);
      var fieldBuilder = makeBuilder(active, fieldCfg);
      var cands = [], seen = {}, tries = 0, maxTries = wantCands * 60;
      while (cands.length < wantCands && tries < maxTries) {
        tries++;
        if (onProgress && tries % 400 === 0) onProgress(0.02 + 0.10 * (cands.length / wantCands), 'Building candidate pool… ' + cands.length + '/' + wantCands);
        var primary = (cfg.stackTarget > 0 && !cfg.showdown) ? pickPrimaryTeam(active) : null;
        var opts = {
          mode: 'cand', greed: 1.15, rand: 1.4, stackBoost: 6, stackSoft: 1.6, leverage: !isCashContest(cfg),
          stackTarget: cfg.stackTarget, primaryTeam: primary,
          bringBackTeam: (cfg.bringBack && primary) ? oppTeamOfPrimary(active, primary) : null,
          locks: cfg.locks
        };
        var l = builder.build(opts); if (!l) continue;
        var sig = lineupSig(l); if (seen[sig]) continue; seen[sig] = 1; cands.push(l);
      }
      if (!cands.length) { resolve({ error: 'Could not build any valid lineup. Loosen locks/excludes, groups, or min-salary %.' }); return; }

      var wantField = Core.clamp(cfg.fieldSize || 1500, 100, 8000);
      var cash = isCashContest(cfg);
      var field = [], ftries = 0, fmaxTries = wantField * 35;
      var fieldCount = {};
      active.forEach(function (p) { fieldCount[p.name] = 0; });
      while (field.length < wantField && ftries < fmaxTries) {
        ftries++;
        if (onProgress && ftries % 500 === 0) onProgress(0.12 + 0.08 * (field.length / wantField), 'Building mock field… ' + field.length + '/' + wantField);
        var fPrimary = (!cfg.showdown && Core.random() < (cash ? 0.45 : 0.78)) ? pickPrimaryTeam(active) : null;
        active.forEach(function (p) {
          var target = Math.max(1, (p.own || 0.03) * wantField);
          p._ownGap = target - (fieldCount[p.name] || 0);
        });
        var fopts = {
          mode: 'field', greed: cash ? 1.25 : 1.0, rand: cash ? 0.45 : 0.85, stackBoost: cash ? 2.2 : 4.6, stackSoft: cash ? 1.1 : 1.4, leverage: false,
          stackTarget: cfg.showdown ? 0 : (cash ? 2 : 3), primaryTeam: fPrimary,
          bringBackTeam: (!cash && fPrimary && Core.random() < 0.55) ? oppTeamOfPrimary(active, fPrimary) : null, locks: [],
          ownBudget: true
        };
        var fl = fieldBuilder.build(fopts); if (!fl) continue;
        field.push(fl);
        fl.players.forEach(function (p) { fieldCount[p.name] = (fieldCount[p.name] || 0) + 1; });
      }
      if (field.length < 20) { resolve({ error: 'Could not model a field. Check the pool.' }); return; }

      var roster = cfg.showdown ? 6 : cfg.slots.length;
      var nC = cands.length, nF = field.length;
      var candMat = new Int16Array(nC * roster);
      var fieldMat = new Int16Array(nF * roster);
      var candCpt = new Int8Array(nC);
      var fieldCpt = new Int8Array(nF);
      var r, k, g;
      for (r = 0; r < nC; r++) {
        candCpt[r] = cands[r].cpt;
        for (k = 0; k < roster; k++) candMat[r * roster + k] = cands[r].players[k]._i;
      }
      for (r = 0; r < nF; r++) {
        fieldCpt[r] = field[r].cpt;
        for (k = 0; k < roster; k++) fieldMat[r * roster + k] = field[r].players[k]._i;
      }

      var accProfit = new Float64Array(nC), accProfitSq = new Float64Array(nC);
      var accScore = new Float64Array(nC), accScoreSq = new Float64Array(nC);
      var winCnt = new Float64Array(nC), cashCnt = new Float64Array(nC), top1Cnt = new Float64Array(nC), top10Cnt = new Float64Array(nC);
      var scoreStore = [];
      for (r = 0; r < nC; r++) scoreStore.push([]);

      var payout = Rosters.PAYOUTS[cfg.payout] || Rosters.PAYOUTS.gpp;
      var cashLine = payout.cashLine, pf = payout.fn;
      var contestField = Math.max(cfg.contestField || (nC + nF), nC + nF);
      var nEntries = nC + nF;
      var ctx = makeScoreCtx(active, cfg, teams, teamIdx, games, gameIdx);
      var allScores = new Float32Array(nEntries);
      var S = cfg.numSims, done = 0, CHUNK = Math.max(8, Math.floor(S / 40));

      function chunk() {
        var end = Math.min(done + CHUNK, S);
        for (var s = done; s < end; s++) {
          drawCorrelatedScores(active, ctx);
          for (r = 0; r < nC; r++) {
            allScores[r] = scoreLineupFlat(candMat, r, roster, ctx.pScore, candCpt[r]);
            scoreStore[r].push(allScores[r]);
          }
          for (r = 0; r < nF; r++) allScores[nC + r] = scoreLineupFlat(fieldMat, r, roster, ctx.pScore, fieldCpt[r]);
          var paid = splitTiedPayouts(allScores, pf, nEntries);
          for (r = 0; r < nC; r++) {
            var profit = paid.profit[r];
            var frac = (paid.rank[r] + 0.5) / nEntries;
            accProfit[r] += profit;
            accProfitSq[r] += profit * profit;
            accScore[r] += allScores[r];
            accScoreSq[r] += allScores[r] * allScores[r];
            if (paid.rank[r] === 0) winCnt[r]++;
            if (frac <= 0.01) top1Cnt[r]++;
            if (frac <= 0.10) top10Cnt[r]++;
            if (frac <= cashLine) cashCnt[r]++;
          }
        }
        done = end;
        if (onProgress) onProgress(0.22 + 0.70 * (done / S), 'Head-to-head contest sim… ' + Math.round(done / S * 100) + '%');
        if (done < S) setTimeout(chunk, 0);
        else finish();
      }

      function finish() {
        var out = cands.map(function (lu, c) {
          var roi = accProfit[c] / S;
          var meanP = roi;
          var varP = Math.max(0, accProfitSq[c] / S - meanP * meanP);
          var meanS = accScore[c] / S;
          var varS = Math.max(0, accScoreSq[c] / S - meanS * meanS);
          var proj = lu.players.reduce(function (a, p, ix) { return a + (lu.cpt === ix ? p.proj * 1.5 : p.proj); }, 0);
          var own = lu.players.reduce(function (a, p) { return a + (p.own || 0); }, 0) / lu.players.length * 100;
          var scores = scoreStore[c];
          return {
            players: lu.players, cpt: lu.cpt, sal: lu.sal, proj: proj,
            simPts: meanS, ceil: meanS + 1.6 * Math.sqrt(varS),
            roi: roi * 100, cash: cashCnt[c] / S * 100, win: winCnt[c] / S * 100,
            top1: top1Cnt[c] / S * 100, top10: top10Cnt[c] / S * 100,
            own: own, leverage: own > 0.2 ? (top1Cnt[c] / S * 100) / own : (top1Cnt[c] / S * 100),
            dups: expectedDuplicates(lu, contestField),
            sharpe: varP > 1e-9 ? meanP / Math.sqrt(varP) : 0,
            p50: Core.quantile(scores, 0.50),
            p75: Core.quantile(scores, 0.75),
            p90: Core.quantile(scores, 0.90),
            p99: Core.quantile(scores, 0.99)
          };
        });
        out.sort(function (a, b) { return b.roi - a.roi; });
        var fieldRep = fieldExposureReport(field, active);
        var selected = selectFinal(out, cfg);
        if (onProgress) onProgress(0.94, 'Simulating selected portfolio together…');
        var portfolio = simulatePortfolio(selected, field, active, cfg, ctx, roster);
        resolve({
          lineups: out, selected: selected, portfolio: portfolio,
          nCand: nC, nField: nF, sims: S, contestField: contestField,
          fieldOwnCorr: fieldRep.corr, seed: cfg.seed || null
        });
      }

      if (onProgress) onProgress(0.20, 'Built ' + nC + ' candidates vs ' + nF + ' mock-field lineups');
      setTimeout(chunk, 0);
    });
  }

  function simulatePortfolio(selected, field, active, cfg, ctx, roster) {
    var nS = selected.length, nF = field.length, S = Math.min(cfg.numSims || 1000, 2000);
    if (!nS) return null;
    var selMat = new Int16Array(nS * roster);
    var fieldMat = new Int16Array(nF * roster);
    var selCpt = new Int8Array(nS), fieldCpt = new Int8Array(nF);
    var r, k;
    for (r = 0; r < nS; r++) {
      selCpt[r] = selected[r].cpt;
      for (k = 0; k < roster; k++) selMat[r * roster + k] = selected[r].players[k]._i;
    }
    for (r = 0; r < nF; r++) {
      fieldCpt[r] = field[r].cpt;
      for (k = 0; k < roster; k++) fieldMat[r * roster + k] = field[r].players[k]._i;
    }
    var payout = Rosters.PAYOUTS[cfg.payout] || Rosters.PAYOUTS.gpp;
    var nEntries = nS + nF;
    var allScores = new Float32Array(nEntries);
    var port = [];
    var bink = 0, profitN = 0;
    for (var s = 0; s < S; s++) {
      drawCorrelatedScores(active, ctx);
      for (r = 0; r < nS; r++) allScores[r] = scoreLineupFlat(selMat, r, roster, ctx.pScore, selCpt[r]);
      for (r = 0; r < nF; r++) allScores[nS + r] = scoreLineupFlat(fieldMat, r, roster, ctx.pScore, fieldCpt[r]);
      var paid = splitTiedPayouts(allScores, payout.fn, nEntries);
      var sum = 0, anyTop = false;
      for (r = 0; r < nS; r++) {
        sum += paid.profit[r];
        if ((paid.rank[r] + 0.5) / nEntries <= 0.01) anyTop = true;
      }
      var ret = sum / nS;
      port.push(ret);
      if (ret > 0) profitN++;
      if (anyTop) bink++;
    }
    var mu = Core.mean(port), sd = Core.stdev(port);
    return {
      roi: mu * 100,
      profitProb: profitN / S * 100,
      bink: bink / S * 100,
      p10: Core.quantile(port, 0.10) * 100,
      sharpe: sd > 1e-9 ? mu / sd : 0,
      sims: S,
      n: nS
    };
  }

  function selectFinal(lineups, cfg) {
    var n = cfg.numLineups;
    var maxExpPct = cfg.maxExp;
    var minUnique = cfg.minUnique || 1;
    var cap = Math.max(1, Math.ceil(n * maxExpPct / 100));
    var exp = {}, chosen = [];
    var playerMax = cfg.playerMax || {};
    var playerMin = cfg.playerMin || {};

    function playerCap(name) {
      if (playerMax[name] != null) return Math.max(1, Math.ceil(n * playerMax[name] / 100));
      return cap;
    }
    function canAdd(l, ignoreMax) {
      for (var k = 0; k < l.players.length; k++) {
        var nm = l.players[k].name;
        if (!ignoreMax && (exp[nm] || 0) >= playerCap(nm)) return false;
      }
      for (var i = 0; i < chosen.length; i++) {
        if (uniqueCount(chosen[i], l) < minUnique) return false;
      }
      return true;
    }
    function add(l) {
      for (var j = 0; j < l.players.length; j++) exp[l.players[j].name] = (exp[l.players[j].name] || 0) + 1;
      chosen.push(l);
    }

    var minNames = Object.keys(playerMin).filter(function (nm) { return playerMin[nm] > 0; });
    minNames.forEach(function (nm) {
      var need = Math.ceil(n * playerMin[nm] / 100);
      for (var i = 0; i < lineups.length && (exp[nm] || 0) < need && chosen.length < n; i++) {
        var l = lineups[i];
        if (!l.players.some(function (p) { return p.name === nm; })) continue;
        if (chosen.indexOf(l) >= 0) continue;
        if (!canAdd(l, false)) continue;
        add(l);
      }
    });

    for (var i = 0; i < lineups.length && chosen.length < n; i++) {
      if (chosen.indexOf(lineups[i]) >= 0) continue;
      if (!canAdd(lineups[i], false)) continue;
      add(lineups[i]);
    }
    if (chosen.length < n) {
      for (var m = 0; m < lineups.length && chosen.length < n; m++) {
        if (chosen.indexOf(lineups[m]) >= 0) continue;
        if (!canAdd(lineups[m], true)) continue;
        add(lineups[m]);
      }
    }
    return chosen;
  }

  function exposureSummary(finalLineups, pool) {
    var N = finalLineups.length || 1;
    var exp = {};
    finalLineups.forEach(function (l) {
      l.players.forEach(function (p) {
        if (!exp[p.name]) exp[p.name] = { name: p.name, team: p.team, salary: p.salary, proj: p.proj, own: (p.own || 0) * 100, n: 0 };
        exp[p.name].n++;
      });
    });
    var rows = Object.keys(exp).map(function (k) {
      var r = exp[k];
      r.exposure = r.n / N * 100;
      r.leverage = r.exposure - r.own;
      return r;
    });
    rows.sort(function (a, b) { return b.exposure - a.exposure; });
    return rows;
  }

  function dkCell(p, idsOnly) {
    if (idsOnly) return p.id || p.name;
    return p.id ? (p.name + ' (' + p.id + ')') : p.name;
  }

  function exportUpload(lineups, cfg, idsOnly) {
    var header = cfg.showdown ? ['CPT', 'UTIL', 'UTIL', 'UTIL', 'UTIL', 'UTIL'] : cfg.slots.slice();
    var lines = [header.join(',')];
    lineups.forEach(function (l) {
      var cells;
      if (cfg.showdown) {
        var cpt = l.players[l.cpt];
        var flex = l.players.filter(function (_, i) { return i !== l.cpt; });
        cells = [dkCell(cpt, idsOnly)].concat(flex.map(function (p) { return dkCell(p, idsOnly); }));
      } else {
        cells = l.players.map(function (p) { return dkCell(p, idsOnly); });
      }
      lines.push(cells.map(Core.csvEscape).join(','));
    });
    return lines.join('\n');
  }

  function exportExposure(rows) {
    var lines = ['Player,Team,Salary,Proj,Own%,Lineups,Exposure%,Leverage'];
    rows.forEach(function (r) {
      lines.push([r.name, r.team, r.salary, r.proj.toFixed(1), r.own.toFixed(1), r.n, r.exposure.toFixed(1), r.leverage.toFixed(1)].map(Core.csvEscape).join(','));
    });
    return lines.join('\n');
  }

  return {
    COLMAP: COLMAP,
    parseSlate: parseSlate,
    headerIndex: headerIndex,
    mappingReport: mappingReport,
    buildGames: buildGames,
    autoSport: autoSport,
    makeBuilder: makeBuilder,
    lineupSig: lineupSig,
    uniqueCount: uniqueCount,
    validateLineup: validateLineup,
    runContest: runContest,
    simulatePortfolio: simulatePortfolio,
    fieldExposureReport: fieldExposureReport,
    rebalanceField: rebalanceField,
    expectedDuplicates: expectedDuplicates,
    splitTiedPayouts: splitTiedPayouts,
    selectFinal: selectFinal,
    exposureSummary: exposureSummary,
    exportUpload: exportUpload,
    exportExposure: exportExposure,
    scoreFromZ: scoreFromZ
  };
});
