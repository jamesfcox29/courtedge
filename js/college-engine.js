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

  function sosStrength(sos) {
    if (sos == null || !isFinite(sos)) return 0.72;
    // KenPom SOS AdjEM typically ranges about -12 to +14
    return Core.clamp((sos + 12) / 26, 0.15, 1);
  }

  function regress(value, league, sos) {
    if (value == null || !isFinite(value)) return league;
    var w = 0.52 + 0.48 * sosStrength(sos);
    return league + (value - league) * w;
  }

  function pct01(v, fallback) {
    if (v == null || !isFinite(v)) return fallback;
    return v > 1.5 ? v / 100 : v;
  }

  function cbbTeamFromKenPom(kp, extras) {
    extras = extras || {};
    var sos = kp && kp.sos != null ? kp.sos : extras.sos;
    return {
      name: (kp && kp.team) || extras.name || 'Team',
      adjO: regress(kp && kp.adjO != null ? kp.adjO : extras.adjO, CBB_AVG_OE, sos),
      adjD: regress(kp && kp.adjD != null ? kp.adjD : extras.adjD, CBB_AVG_OE, sos),
      adjT: kp && kp.adjT != null ? kp.adjT : (extras.adjT || CBB_AVG_TEMPO),
      adjEM: kp && kp.adjEM != null ? kp.adjEM : ((kp && kp.adjO && kp.adjD) ? kp.adjO - kp.adjD : 0),
      sos: sos,
      offEFG: pct01(kp && kp.offEFG, extras.offEFG || 0.51),
      defEFG: pct01(kp && kp.defEFG, extras.defEFG || 0.50),
      offTO: pct01(kp && kp.offTO, extras.offTO || 0.17),
      defTO: pct01(kp && kp.defTO, extras.defTO || 0.17),
      offOR: pct01(kp && kp.offOR, extras.offOR || 0.29),
      defOR: pct01(kp && kp.defOR, extras.defOR || 0.28),
      offFTR: pct01(kp && kp.offFTR, extras.offFTR || 0.32),
      defFTR: pct01(kp && kp.defFTR, extras.defFTR || 0.31),
      threePARate: pct01(kp && kp.threePARate, extras.threePARate || 0.38),
      injuryAdj: extras.injuryAdj || 0,
      raw: kp || null
    };
  }

  function simulateCBBGame(away, home, opts) {
    opts = opts || {};
    var n = Core.clamp(opts.sims || 3000, 500, 8000);
    var site = opts.site || 'home';
    var hca = site === 'neutral' ? 0 : (site === 'away' ? -CBB_HCA : CBB_HCA);
    var totals = new Float64Array(n);
    var homeScores = new Float64Array(n);
    var awayScores = new Float64Array(n);
    var i, p;

    var tempo = (away.adjT + home.adjT) / 2;
    var homePPP = ((home.adjO * away.adjD / CBB_AVG_OE) / 100) * (1 + (home.injuryAdj || 0));
    var awayPPP = ((away.adjO * home.adjD / CBB_AVG_OE) / 100) * (1 + (away.injuryAdj || 0));
    var threeVar = 0.045 + 0.08 * (((away.threePARate || 0.38) + (home.threePARate || 0.38)) / 2);
    var ftBoost = ((away.offFTR || 0.32) + (home.offFTR || 0.32)) / 2;

    for (i = 0; i < n; i++) {
      var poss = tempo + Core.randn() * 3.4;
      poss = Core.clamp(poss, 56, 84);
      var paceShock = Core.randn() * 0.035;
      var hPts = poss * (homePPP + paceShock + Core.randn() * threeVar) + hca / 2;
      var aPts = poss * (awayPPP + paceShock + Core.randn() * threeVar) - hca / 2;

      // Late-game fouling in close games: extra FT possessions, more variance, slight total lift
      var margin = hPts - aPts;
      if (Math.abs(margin) <= 6) {
        var foulPoss = 2 + Math.random() * 3;
        var trailHome = margin < 0;
        if (trailHome) {
          hPts += foulPoss * (0.72 + ftBoost * 0.4) + Core.randn() * 1.1;
          aPts += foulPoss * 0.55 + Core.randn() * 0.9;
        } else {
          aPts += foulPoss * (0.72 + ftBoost * 0.4) + Core.randn() * 1.1;
          hPts += foulPoss * 0.55 + Core.randn() * 0.9;
        }
      }

      // Occasional overtime
      if (Math.abs(hPts - aPts) < 0.6 && Math.random() < 0.55) {
        hPts += 8 + Core.randn() * 2.2;
        aPts += 8 + Core.randn() * 2.2;
      }

      hPts = Math.max(40, hPts);
      aPts = Math.max(40, aPts);
      homeScores[i] = hPts;
      awayScores[i] = aPts;
      totals[i] = hPts + aPts;
    }

    return summarizeSim(away.name, home.name, awayScores, homeScores, totals, opts, n);
  }

  function weatherAdj(opts) {
    var wind = Core.num(opts.wind, 0);
    var precip = Core.num(opts.precip, 0);
    var weather = String(opts.weather || 'clear').toLowerCase();
    var adj = 0;
    if (wind >= 20) adj -= 4.5;
    else if (wind >= 15) adj -= 2.8;
    else if (wind >= 10) adj -= 1.2;
    if (precip >= 0.3 || weather.indexOf('rain') >= 0 || weather.indexOf('snow') >= 0) adj -= 3.2;
    if (weather.indexOf('dome') >= 0) adj += 0.6;
    return adj;
  }

  function simulateCFBGame(away, home, opts) {
    opts = opts || {};
    var n = Core.clamp(opts.sims || 3000, 500, 8000);
    var site = opts.site || 'home';
    var hfa = site === 'neutral' ? 0 : (site === 'away' ? -2.6 : 2.6);
    var wAdj = weatherAdj(opts);
    var totals = new Float64Array(n);
    var homeScores = new Float64Array(n);
    var awayScores = new Float64Array(n);

    var plays = ((away.plays || 68) + (home.plays || 68)) / 2;
    var leagueYpp = 5.6;
    var homeYpp = ((home.off || 5.8) * (leagueYpp / Math.max(3.8, away.def || 5.4)));
    var awayYpp = ((away.off || 5.8) * (leagueYpp / Math.max(3.8, home.def || 5.4)));
    var homeRZ = home.rz || 0.62;
    var awayRZ = away.rz || 0.62;

    for (var i = 0; i < n; i++) {
      var p = Core.clamp(plays + Core.randn() * 4.2, 52, 88);
      var hYards = p * (homeYpp + Core.randn() * 0.55);
      var aYards = p * (awayYpp + Core.randn() * 0.55);
      var hDrives = 10.5 + Core.randn() * 1.3;
      var aDrives = 10.5 + Core.randn() * 1.3;
      var hPts = hYards / 23.2 + hDrives * homeRZ * 1.28 + Core.randn() * 4.1 + hfa / 2 + wAdj / 2;
      var aPts = aYards / 23.2 + aDrives * awayRZ * 1.28 + Core.randn() * 4.1 - hfa / 2 + wAdj / 2;
      if (Math.abs(hPts - aPts) < 0.4 && Math.random() < 0.4) {
        hPts += 3 + Math.round(Math.random()) * 4;
        aPts += 3 + Math.round(Math.random()) * 3;
      }
      hPts = Math.max(3, hPts);
      aPts = Math.max(3, aPts);
      homeScores[i] = hPts;
      awayScores[i] = aPts;
      totals[i] = hPts + aPts;
    }
    return summarizeSim(away.name, home.name, awayScores, homeScores, totals, opts, n);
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
    var kelly = 0;
    if (signal === 'OVER') kelly = Core.kellyFraction(overPct, odds);
    if (signal === 'UNDER') kelly = Core.kellyFraction(underPct, odds);
    var qKelly = Math.max(0, kelly / 4);
    return {
      away: awayName, home: homeName,
      projAway: meanAway, projHome: meanHome,
      projTotal: meanTotal, medianTotal: medTotal,
      marketTotal: market, spread: opts.spread,
      overPct: overPct * 100, underPct: underPct * 100, pushPct: market > 0 ? push / n * 100 : 0,
      fairLine: fair, edgePct: edge, signal: signal,
      kelly: kelly, quarterKelly: qKelly,
      units: qKelly * 100,
      sims: n,
      totals: arr,
      p10: Core.quantile(arr, 0.10),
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
      if (sport === 'CFB') {
        var a = cfbLookup && cfbLookup(g.away);
        var h = cfbLookup && cfbLookup(g.home);
        if (!a || !h) {
          a = cfbTeam({ name: g.away, plays: g.awayPlays, off: g.awayOff, def: g.awayDef, rz: g.awayRZ });
          h = cfbTeam({ name: g.home, plays: g.homePlays, off: g.homeOff, def: g.homeDef, rz: g.homeRZ });
        }
        return simulateCFBGame(a, h, Object.assign({}, g, opts));
      }
      var ak = KenPom.findTeam(kenpomTeams || [], g.away);
      var hk = KenPom.findTeam(kenpomTeams || [], g.home);
      var away = cbbTeamFromKenPom(ak, { name: g.away, adjO: g.awayOE, adjD: g.awayDE, adjT: g.awayTempo, sos: g.awaySOS });
      var home = cbbTeamFromKenPom(hk, { name: g.home, adjO: g.homeOE, adjD: g.homeDE, adjT: g.homeTempo, sos: g.homeSOS });
      return simulateCBBGame(away, home, Object.assign({}, g, opts));
    }).sort(function (a, b) { return Math.abs(b.fairLine - b.marketTotal) - Math.abs(a.fairLine - a.marketTotal); });
  }

  return {
    CBB_AVG_OE: CBB_AVG_OE,
    cbbTeamFromKenPom: cbbTeamFromKenPom,
    simulateCBBGame: simulateCBBGame,
    simulateCFBGame: simulateCFBGame,
    cfbTeam: cfbTeam,
    parseBatch: parseBatch,
    simulateBatch: simulateBatch,
    weatherAdj: weatherAdj,
    regress: regress
  };
});
