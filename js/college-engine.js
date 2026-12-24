(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./core.js'), require('./kenpom.js'));
  } else {
    root.CECollege = factory(root.CECore, root.CEKenPom);
  }
})(typeof self !== 'undefined' ? self : this, function (Core, KenPom) {
  'use strict';

  var CBB_AVG_OE = 106.5;
  var CBB_AVG_TEMPO = 68.0;
  var CBB_HCA = 3.15;
  var LG = { efg: 0.505, to: 0.175, or: 0.285, ftr: 0.315, three: 0.375, ft: 0.71 };

  function sosStrength(sos) {
    if (sos == null || !isFinite(sos)) return 0.72;
    return Core.clamp((sos + 12) / 26, 0.12, 1);
  }

  function regress(value, league, sos) {
    if (value == null || !isFinite(value)) return league;
    var w = 0.48 + 0.52 * sosStrength(sos);
    return league + (value - league) * w;
  }

  function pct01(v, fallback) {
    if (v == null || !isFinite(v)) return fallback;
    return v > 1.5 ? v / 100 : v;
  }

  function cbbTeamFromKenPom(kp, extras) {
    extras = extras || {};
    var sos = kp && kp.sos != null ? kp.sos : extras.sos;
    var rawO = kp && kp.adjO != null ? kp.adjO : extras.adjO;
    var rawD = kp && kp.adjD != null ? kp.adjD : extras.adjD;
    return {
      name: (kp && kp.team) || extras.name || 'Team',
      rawO: rawO, rawD: rawD,
      adjO: regress(rawO, CBB_AVG_OE, sos),
      adjD: regress(rawD, CBB_AVG_OE, sos),
      adjT: kp && kp.adjT != null ? kp.adjT : (extras.adjT || CBB_AVG_TEMPO),
      adjEM: kp && kp.adjEM != null ? kp.adjEM : ((rawO && rawD) ? rawO - rawD : 0),
      sos: sos,
      offEFG: pct01(kp && kp.offEFG, extras.offEFG || LG.efg),
      defEFG: pct01(kp && kp.defEFG, extras.defEFG || LG.efg),
      offTO: pct01(kp && kp.offTO, extras.offTO || LG.to),
      defTO: pct01(kp && kp.defTO, extras.defTO || LG.to),
      offOR: pct01(kp && kp.offOR, extras.offOR || LG.or),
      defOR: pct01(kp && kp.defOR, extras.defOR || LG.or),
      offFTR: pct01(kp && kp.offFTR, extras.offFTR || LG.ftr),
      defFTR: pct01(kp && kp.defFTR, extras.defFTR || LG.ftr),
      threePARate: pct01(kp && kp.threePARate, extras.threePARate || LG.three),
      ftPct: extras.ftPct || LG.ft,
      injuryAdj: extras.injuryAdj || 0,
      restDays: extras.restDays == null ? 2 : extras.restDays,
      travel: extras.travel || 0,
      raw: kp || null
    };
  }

  function matchupRates(off, def) {
    return {
      efg: Core.clamp(off.offEFG + (LG.efg - def.defEFG), 0.40, 0.60),
      to: Core.clamp(0.55 * off.offTO + 0.45 * def.defTO, 0.10, 0.28),
      or: Core.clamp(0.55 * off.offOR + 0.45 * def.defOR, 0.18, 0.40),
      ftr: Core.clamp(0.55 * off.offFTR + 0.45 * def.defFTR, 0.18, 0.50),
      three: Core.clamp(off.threePARate || LG.three, 0.22, 0.55)
    };
  }

  function fourFactorPPP(rates) {
    var fgaShare = 1 - rates.to;
    var efg = rates.efg;
    var three = rates.three;
    var twoShare = 1 - three;
    var threePct = Core.clamp(efg - 0.08 * twoShare, 0.26, 0.44);
    var twoPct = Core.clamp((efg - 1.5 * three * threePct) / Math.max(0.35, twoShare), 0.38, 0.62);
    var fgPts = fgaShare * (twoShare * twoPct * 2 + three * threePct * 3);
    var ftPts = rates.ftr * LG.ft * 1.35 * fgaShare;
    var orbPts = rates.or * 0.42 * (1 - efg) * fgaShare;
    var transPts = rates.to * 0.08;
    return fgPts + ftPts + orbPts + transPts;
  }

  function kenpomPPP(off, def) {
    return (off.adjO * def.adjD / CBB_AVG_OE) / 100;
  }

  function restTravelAdj(team, site, isHome) {
    var rest = team.restDays == null ? 2 : team.restDays;
    var adj = 0;
    if (rest <= 1) adj -= 0.018;
    else if (rest >= 4) adj += 0.006;
    if (!isHome && site !== 'neutral') adj -= 0.008 * (1 + (team.travel || 0));
    return adj;
  }

  function applySeed(opts) {
    if (opts && opts.seed != null && opts.seed !== '') Core.setSeed(opts.seed);
  }

  function playCBBOnce(away, home, ctx) {
    var tempo = (away.adjT + home.adjT) / 2;
    var hRates = matchupRates(home, away);
    var aRates = matchupRates(away, home);
    var hPPP = 0.82 * kenpomPPP(home, away) + 0.18 * fourFactorPPP(hRates);
    var aPPP = 0.82 * kenpomPPP(away, home) + 0.18 * fourFactorPPP(aRates);
    hPPP *= (1 + (home.injuryAdj || 0) + restTravelAdj(home, ctx.site, ctx.site !== 'away'));
    aPPP *= (1 + (away.injuryAdj || 0) + restTravelAdj(away, ctx.site, ctx.site === 'away'));

    var hTO = hRates.to, aTO = aRates.to;
    var hOR = hRates.or, aOR = aRates.or;
    var poss = tempo * (1 - 0.12 * (((hTO + aTO) / 2) - LG.to) + 0.10 * (((hOR + aOR) / 2) - LG.or));
    poss = Core.clamp(poss + Core.randn() * 2.6, 56, 80);

    var hVar = 0.042 + 0.20 * hRates.three;
    var aVar = 0.042 + 0.20 * aRates.three;
    var paceShock = Core.randn() * 0.028;
    var hPts = poss * (hPPP + paceShock + Core.randn() * hVar) + ctx.hca / 2 + (hRates.three - LG.three) * Core.randn() * 5.5;
    var aPts = poss * (aPPP + paceShock + Core.randn() * aVar) - ctx.hca / 2 + (aRates.three - LG.three) * Core.randn() * 5.5;

    var foulBoost = 0, blowoutDrag = 0, otPeriods = 0;
    var margin = hPts - aPts;
    var absM = Math.abs(margin);

    if (absM >= 2 && absM <= 8) {
      var foulPoss = 3.2 + Core.random() * 2.4;
      var trailHome = margin < 0;
      var ft = ((trailHome ? home.ftPct : away.ftPct) || LG.ft);
      if (trailHome) {
        hPts += foulPoss * (1.15 * ft + 0.15) + Core.randn() * 0.8;
        aPts += foulPoss * 0.62 + Core.randn() * 0.7;
      } else {
        aPts += foulPoss * (1.15 * ft + 0.15) + Core.randn() * 0.8;
        hPts += foulPoss * 0.62 + Core.randn() * 0.7;
      }
      foulBoost = 1;
    } else if (absM >= 18) {
      var bleed = 2.4 + Core.random() * 2.2;
      hPts -= bleed * 0.55;
      aPts -= bleed * 0.55;
      blowoutDrag = 1;
    }

    hPts = Math.round(Math.max(38, hPts));
    aPts = Math.round(Math.max(38, aPts));

    var guard = 0;
    while (hPts === aPts && guard < 6) {
      otPeriods++;
      guard++;
      var otPoss = 8.2 + Core.randn() * 1.1;
      hPts += Math.max(4, Math.round(otPoss * (hPPP + Core.randn() * hVar) + (foulBoost ? 1.1 : 0)));
      aPts += Math.max(4, Math.round(otPoss * (aPPP + Core.randn() * aVar) + (foulBoost ? 1.1 : 0)));
    }

    return { home: hPts, away: aPts, total: hPts + aPts, ot: otPeriods, foul: foulBoost, blowout: blowoutDrag, poss: poss };
  }

  function factorBreakdown(away, home, opts, sim) {
    var rawHome = Object.assign({}, home, { adjO: home.rawO || home.adjO, adjD: home.rawD || home.adjD });
    var rawAway = Object.assign({}, away, { adjO: away.rawO || away.adjO, adjD: away.rawD || away.adjD });
    var tempo = (away.adjT + home.adjT) / 2;
    var baseTempo = tempo * 2 * (CBB_AVG_OE / 100);
    var eff = ((kenpomPPP(home, away) + kenpomPPP(away, home)) * tempo) - baseTempo;
    var hFF = fourFactorPPP(matchupRates(home, away));
    var aFF = fourFactorPPP(matchupRates(away, home));
    var ffDelta = ((hFF + aFF) / 2 - (kenpomPPP(home, away) + kenpomPPP(away, home)) / 2) * tempo * 2;
    var sos = ((home.adjO - (home.rawO || home.adjO)) + (away.adjO - (away.rawO || away.adjO))
      - (home.adjD - (home.rawD || home.adjD)) - (away.adjD - (away.rawD || away.adjD))) * tempo / 100;
    var otBoost = sim.otRate / 100 * 16.5;
    var foul = sim.foulRate / 100 * 4.2;
    var blow = -sim.blowoutRate / 100 * 2.6;
    var hca = opts.site === 'neutral' ? 0 : (opts.site === 'away' ? -0.4 : 0.4);
    return [
      { key: 'Base Tempo', value: baseTempo, note: 'AdjT → expected possessions' },
      { key: 'Efficiency Matchup', value: eff, note: 'KenPom AdjO vs AdjD' },
      { key: 'Four-Factors delta', value: ffDelta, note: 'eFG / TO / OR / FTR / 3PA' },
      { key: 'Endgame Foul/OT boost', value: foul + otBoost, note: 'Late fouls and OT tails' },
      { key: 'Blowout Drag', value: blow, note: 'Clock bleed in 18+ games' },
      { key: 'SOS Regression', value: sos, note: 'Weak-schedule stats pulled toward average' },
      { key: 'Home court', value: hca, note: opts.site || 'home' }
    ];
  }

  function altLadder(totals, market) {
    var rows = [];
    if (!(market > 0)) return rows;
    for (var d = -3; d <= 3; d++) {
      var line = market + d;
      var over = 0, under = 0;
      for (var i = 0; i < totals.length; i++) {
        if (totals[i] > line) over++;
        else if (totals[i] < line) under++;
      }
      rows.push({
        line: line,
        overPct: over / totals.length * 100,
        underPct: under / totals.length * 100
      });
    }
    return rows;
  }

  function evPct(p, odds) {
    var o = Core.num(odds, -110);
    var b = o < 0 ? 100 / (-o) : o / 100;
    return (p * b - (1 - p)) * 100;
  }

  function simulateCBBGame(away, home, opts) {
    opts = opts || {};
    applySeed(opts);
    var n = Core.clamp(opts.sims || 3000, 200, 8000);
    var site = opts.site || 'home';
    var hca = site === 'neutral' ? 0 : (site === 'away' ? -CBB_HCA : CBB_HCA);
    var totals = new Float64Array(n);
    var homeScores = new Float64Array(n);
    var awayScores = new Float64Array(n);
    var otN = 0, foulN = 0, blowN = 0, closeN = 0, closeOT = 0, blowOT = 0;
    var foulTotals = 0, blowTotals = 0;
    var ctx = { site: site, hca: hca };
    for (var i = 0; i < n; i++) {
      var g = playCBBOnce(away, home, ctx);
      homeScores[i] = g.home;
      awayScores[i] = g.away;
      totals[i] = g.total;
      if (g.ot) otN++;
      if (g.foul) { foulN++; foulTotals += g.total; }
      if (g.blowout) { blowN++; blowTotals += g.total; }
      var m = Math.abs(g.home - g.away);
      if (m <= 8) { closeN++; if (g.ot) closeOT++; }
      if (m >= 18) { if (g.ot) blowOT++; }
    }
    var out = summarizeSim(away.name, home.name, awayScores, homeScores, totals, opts, n);
    out.otRate = otN / n * 100;
    out.foulRate = foulN / n * 100;
    out.blowoutRate = blowN / n * 100;
    out.closeOTRate = closeN ? closeOT / closeN * 100 : 0;
    out.foulMean = foulN ? foulTotals / foulN : 0;
    out.blowMean = blowN ? blowTotals / blowN : 0;
    out.factors = factorBreakdown(away, home, opts, out);
    out.ladder = altLadder(out.totals, out.marketTotal);
    out.sport = 'CBB';
    return out;
  }

  function weatherAdj(opts) {
    var wind = Core.num(opts.wind, 0);
    var precip = Core.num(opts.precip, 0);
    var weather = String(opts.weather || 'clear').toLowerCase();
    var adj = { pass: 0, pace: 0, total: 0 };
    if (wind >= 20) { adj.pass -= 0.55; adj.pace -= 3.2; adj.total -= 4.8; }
    else if (wind >= 15) { adj.pass -= 0.32; adj.pace -= 1.8; adj.total -= 2.8; }
    else if (wind >= 10) { adj.pass -= 0.14; adj.pace -= 0.8; adj.total -= 1.2; }
    if (precip >= 0.3 || weather.indexOf('rain') >= 0) { adj.pass -= 0.28; adj.pace -= 1.6; adj.total -= 3.0; }
    if (weather.indexOf('snow') >= 0) { adj.pass -= 0.42; adj.pace -= 2.4; adj.total -= 4.0; }
    if (weather.indexOf('dome') >= 0) { adj.pass += 0.08; adj.total += 0.6; }
    return adj;
  }

  function cfbDrivePoints(ypp, rz, explosive, turnover, weather) {
    var y = ypp + weather.pass * 0.35 + Core.randn() * (0.55 + explosive);
    if (Core.random() < turnover) return { pts: 0, to: 1, expl: 0 };
    var expl = Core.random() < explosive ? 1 : 0;
    if (expl) y += 8 + Core.random() * 18;
    var reachRZ = y > 7.1 || Core.random() < 0.10 + (ypp - 5.4) * 0.04;
    if (!reachRZ) {
      if (y > 5.8 && Core.random() < 0.12) return { pts: 3, to: 0, expl: expl };
      return { pts: 0, to: 0, expl: expl };
    }
    if (Core.random() < rz * 0.62) return { pts: Core.random() < 0.94 ? 7 : 6, to: 0, expl: expl };
    if (Core.random() < 0.48) return { pts: 3, to: 0, expl: expl };
    return { pts: 0, to: 0, expl: expl };
  }

  function playCFBOnce(away, home, ctx) {
    var w = ctx.weather;
    var plays = Core.clamp(((away.plays || 68) + (home.plays || 68)) / 2 + w.pace + Core.randn() * 3.4, 50, 88);
    var drives = Core.clamp(Math.round(plays / 6.6 + Core.randn() * 0.7), 8, 14);
    var league = 5.6;
    var hY = (home.off || 5.8) * (league / Math.max(3.8, away.def || 5.4));
    var aY = (away.off || 5.8) * (league / Math.max(3.8, home.def || 5.4));
    var hPts = ctx.hfa / 2, aPts = -ctx.hfa / 2;
    var hTO = 0, aTO = 0;
    for (var d = 0; d < drives; d++) {
      var hd = cfbDrivePoints(hY, home.rz || 0.62, 0.11 + Math.max(0, hY - 5.6) * 0.03, 0.11, w);
      var ad = cfbDrivePoints(aY, away.rz || 0.62, 0.11 + Math.max(0, aY - 5.6) * 0.03, 0.11, w);
      hPts += hd.pts; aPts += ad.pts;
      if (hd.to) { aTO++; if (Core.random() < 0.28) aPts += Core.random() < 0.50 ? 7 : 3; }
      if (ad.to) { hTO++; if (Core.random() < 0.28) hPts += Core.random() < 0.50 ? 7 : 3; }
    }
    hPts = Math.max(0, Math.round(hPts));
    aPts = Math.max(0, Math.round(aPts));
    var ot = 0, guard = 0;
    while (hPts === aPts && guard < 5) {
      ot++; guard++;
      // College OT: each team gets a possession from the 25
      hPts += Core.random() < 0.46 ? 7 : (Core.random() < 0.42 ? 3 : 0);
      aPts += Core.random() < 0.46 ? 7 : (Core.random() < 0.42 ? 3 : 0);
      if (ot >= 3 && hPts === aPts) {
        hPts += Core.random() < 0.5 ? 2 : 0;
        aPts += hPts === aPts ? 2 : 0;
      }
    }
    return { home: hPts, away: aPts, total: hPts + aPts, ot: ot, drives: drives, plays: plays };
  }

  function simulateCFBGame(away, home, opts) {
    opts = opts || {};
    applySeed(opts);
    var n = Core.clamp(opts.sims || 3000, 200, 8000);
    var site = opts.site || 'home';
    var hfa = site === 'neutral' ? 0 : (site === 'away' ? -2.6 : 2.6);
    var w = weatherAdj(opts);
    var totals = new Float64Array(n);
    var homeScores = new Float64Array(n);
    var awayScores = new Float64Array(n);
    var otN = 0;
    var ctx = { hfa: hfa, weather: w };
    for (var i = 0; i < n; i++) {
      var g = playCFBOnce(away, home, ctx);
      homeScores[i] = g.home;
      awayScores[i] = g.away;
      totals[i] = g.total;
      if (g.ot) otN++;
    }
    var out = summarizeSim(away.name, home.name, awayScores, homeScores, totals, opts, n);
    out.otRate = otN / n * 100;
    out.factors = [
      { key: 'Base Tempo', value: ((away.plays || 68) + (home.plays || 68)), note: 'Combined plays / pace' },
      { key: 'Efficiency Matchup', value: ((home.off || 5.8) - (away.def || 5.4)) + ((away.off || 5.8) - (home.def || 5.4)), note: 'YPP offense vs defense' },
      { key: 'Red-zone conversion', value: (((home.rz || 0.62) + (away.rz || 0.62)) / 2 - 0.60) * 20, note: 'TD vs FG mix' },
      { key: 'Weather', value: w.total, note: 'Wind / rain / snow / dome' },
      { key: 'Home field', value: hfa, note: site },
      { key: 'OT boost', value: out.otRate / 100 * 7.5, note: 'College OT possessions' }
    ];
    out.ladder = altLadder(out.totals, out.marketTotal);
    out.sport = 'CFB';
    return out;
  }

  function summarizeSim(awayName, homeName, awayScores, homeScores, totals, opts, n) {
    var arr = Array.prototype.slice.call(totals);
    var market = Core.num(opts.marketTotal, 0);
    var odds = opts.odds == null ? -110 : opts.odds;
    var meanTotal = Core.mean(arr);
    var medTotal = Core.median(arr);
    var meanHome = Core.mean(Array.prototype.slice.call(homeScores));
    var meanAway = Core.mean(Array.prototype.slice.call(awayScores));
    var over = 0, under = 0, push = 0;
    if (market > 0) {
      for (var i = 0; i < n; i++) {
        if (totals[i] > market + 1e-9) over++;
        else if (totals[i] < market - 1e-9) under++;
        else push++;
      }
    }
    var overPct = market > 0 ? over / n : 0;
    var underPct = market > 0 ? under / n : 0;
    var fair = medTotal;
    var implied = Core.americanToImplied(odds);
    var pSide = overPct >= underPct ? overPct : underPct;
    var edge = market > 0 ? (pSide - implied) * 100 : 0;
    var signal = 'PASS';
    if (market > 0) {
      if (overPct >= 0.545 && (fair - market) >= 1.0) signal = 'OVER';
      else if (underPct >= 0.545 && (market - fair) >= 1.0) signal = 'UNDER';
    }
    var sideP = signal === 'OVER' ? overPct : (signal === 'UNDER' ? underPct : pSide);
    var kelly = signal === 'PASS' ? 0 : Core.kellyFraction(sideP, odds);
    var qKelly = Math.max(0, kelly / 4);
    return {
      away: awayName, home: homeName,
      projAway: meanAway, projHome: meanHome,
      projTotal: meanTotal, medianTotal: medTotal,
      marketTotal: market, spread: opts.spread,
      overPct: overPct * 100, underPct: underPct * 100, pushPct: market > 0 ? push / n * 100 : 0,
      fairLine: fair, edgePct: edge, signal: signal,
      evPct: market > 0 ? evPct(sideP, odds) : 0,
      kelly: kelly, quarterKelly: qKelly,
      units: qKelly * 100,
      sims: n,
      seed: opts.seed || null,
      totals: arr,
      p10: Core.quantile(arr, 0.10),
      p25: Core.quantile(arr, 0.25),
      p50: Core.quantile(arr, 0.50),
      p75: Core.quantile(arr, 0.75),
      p90: Core.quantile(arr, 0.90),
      stdev: Core.stdev(arr)
    };
  }

  function cfbTeam(obj) {
    return {
      name: obj.name,
      plays: Core.num(obj.plays, 68),
      off: Core.num(obj.off, 5.8),
      def: Core.num(obj.def, 5.4),
      rz: Core.num(obj.rz, 0.62)
    };
  }

  function parseBatch(text) {
    var table = Core.parseTable(text);
    var headers = table.headers.map(Core.normKey);
    function col(names) {
      for (var i = 0; i < names.length; i++) {
        var at = headers.indexOf(names[i]);
        if (at >= 0) return at;
      }
      return -1;
    }
    var iSport = col(['sport']);
    var iAway = col(['away', 'awayteam', 'visitor']);
    var iHome = col(['home', 'hometeam']);
    var iTotal = col(['markettotal', 'total', 'ou', 'line']);
    var iSpread = col(['spread', 'linehome']);
    var iSite = col(['site', 'venue']);
    if (iAway < 0 || iHome < 0) throw new Error('Batch import needs Away and Home columns.');
    return table.rows.map(function (r) {
      return {
        sport: iSport >= 0 ? String(r[iSport] || 'CBB').toUpperCase() : 'CBB',
        away: r[iAway], home: r[iHome],
        marketTotal: iTotal >= 0 ? Core.num(r[iTotal]) : 0,
        spread: iSpread >= 0 ? Core.num(r[iSpread]) : null,
        site: iSite >= 0 ? String(r[iSite] || 'home').toLowerCase() : 'home'
      };
    }).filter(function (g) { return g.away && g.home; });
  }

  function simulateBatch(games, kenpomTeams, cfbLookup, opts) {
    opts = opts || {};
    return games.map(function (g) {
      var sport = (g.sport || 'CBB').toUpperCase();
      var local = Object.assign({}, g, opts);
      if (sport === 'CFB') {
        var a = cfbLookup && cfbLookup(g.away);
        var h = cfbLookup && cfbLookup(g.home);
        if (!a || !h) {
          a = cfbTeam({ name: g.away, plays: g.awayPlays, off: g.awayOff, def: g.awayDef, rz: g.awayRZ });
          h = cfbTeam({ name: g.home, plays: g.homePlays, off: g.homeOff, def: g.homeDef, rz: g.homeRZ });
        }
        return simulateCFBGame(a, h, local);
      }
      var ak = KenPom.findTeam(kenpomTeams || [], g.away);
      var hk = KenPom.findTeam(kenpomTeams || [], g.home);
      var away = cbbTeamFromKenPom(ak, { name: g.away, adjO: g.awayOE, adjD: g.awayDE, adjT: g.awayTempo, sos: g.awaySOS });
      var home = cbbTeamFromKenPom(hk, { name: g.home, adjO: g.homeOE, adjD: g.homeDE, adjT: g.homeTempo, sos: g.homeSOS });
      return simulateCBBGame(away, home, local);
    }).sort(function (a, b) { return Math.abs(b.fairLine - b.marketTotal) - Math.abs(a.fairLine - a.marketTotal); });
  }

  return {
    CBB_AVG_OE: CBB_AVG_OE,
    cbbTeamFromKenPom: cbbTeamFromKenPom,
    simulateCBBGame: simulateCBBGame,
    simulateCFBGame: simulateCFBGame,
    playCBBOnce: playCBBOnce,
    cfbTeam: cfbTeam,
    parseBatch: parseBatch,
    simulateBatch: simulateBatch,
    weatherAdj: weatherAdj,
    regress: regress,
    fourFactorPPP: fourFactorPPP,
    matchupRates: matchupRates
  };
});
