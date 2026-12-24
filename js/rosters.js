(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CERosters = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SPORTS = ['NBA', 'CBB', 'CFB', 'NFL', 'MLB', 'NHL', 'PGA', 'MMA', 'WNBA'];

  var ROSTERS = {
    MLB:  ['P', 'P', 'C', '1B', '2B', '3B', 'SS', 'OF', 'OF', 'OF'],
    NBA:  ['PG', 'SG', 'SF', 'PF', 'C', 'G', 'F', 'UTIL'],
    WNBA: ['G', 'G', 'F', 'F', 'UTIL', 'UTIL'],
    CBB:  ['G', 'G', 'G', 'F', 'F', 'UTIL', 'UTIL', 'UTIL'],
    CFB:  ['QB', 'RB', 'RB', 'WR', 'WR', 'WR', 'FLEX', 'SFLEX'],
    NFL:  ['QB', 'RB', 'RB', 'WR', 'WR', 'WR', 'TE', 'FLEX', 'DST'],
    NHL:  ['C', 'C', 'W', 'W', 'W', 'D', 'D', 'G', 'UTIL'],
    PGA:  ['G', 'G', 'G', 'G', 'G', 'G'],
    MMA:  ['F', 'F', 'F', 'F', 'F', 'F']
  };

  var SALARY_CAP = {
    MLB: 50000, NBA: 50000, WNBA: 50000, CBB: 50000, CFB: 50000,
    NFL: 50000, NHL: 50000, PGA: 50000, MMA: 50000
  };

  var SPORT_RULES = {
    MLB:  { maxTeam: 5, noCapPos: ['P', 'SP', 'RP'], minGames: 2, gameCorr: 0.16, teamCorr: 0.34, oppCorr: 0.30, defaultStack: 4 },
    NBA:  { maxTeam: 4, noCapPos: [], minGames: 2, gameCorr: 0.22, teamCorr: 0.26, oppCorr: 0.08, defaultStack: 3 },
    WNBA: { maxTeam: 4, noCapPos: [], minGames: 2, gameCorr: 0.20, teamCorr: 0.26, oppCorr: 0.08, defaultStack: 3 },
    CBB:  { maxTeam: 4, noCapPos: [], minGames: 2, gameCorr: 0.24, teamCorr: 0.28, oppCorr: 0.08, defaultStack: 3 },
    CFB:  { maxTeam: 4, noCapPos: [], minGames: 2, gameCorr: 0.14, teamCorr: 0.36, oppCorr: 0.10, defaultStack: 3 },
    NFL:  { maxTeam: 4, noCapPos: ['DST', 'DEF'], minGames: 2, gameCorr: 0.12, teamCorr: 0.38, oppCorr: 0.22, defaultStack: 3 },
    NHL:  { maxTeam: 4, noCapPos: ['G'], minGames: 2, gameCorr: 0.16, teamCorr: 0.30, oppCorr: 0.26, defaultStack: 3 },
    PGA:  { maxTeam: 99, noCapPos: [], minGames: 1, gameCorr: 0.04, teamCorr: 0.04, oppCorr: 0, defaultStack: 0 },
    MMA:  { maxTeam: 99, noCapPos: [], minGames: 1, gameCorr: 0.02, teamCorr: 0.02, oppCorr: 0.18, defaultStack: 0 }
  };

  function hasTok(tok, set) {
    for (var i = 0; i < tok.length; i++) if (set.indexOf(tok[i]) >= 0) return true;
    return false;
  }

  function slotTest(sport, slot) {
    switch (slot) {
      case 'UTIL':
      case 'FLEX_ANY':
        return function () { return true; };
      case 'P':
        return function (t) { return hasTok(t, ['P', 'SP', 'RP']); };
      case 'OF':
        return function (t) { return hasTok(t, ['OF', 'LF', 'CF', 'RF']); };
      case 'G':
        if (sport === 'NBA' || sport === 'WNBA' || sport === 'CBB') {
          return function (t) { return hasTok(t, ['PG', 'SG', 'G']); };
        }
        if (sport === 'NHL') return function (t) { return hasTok(t, ['G']); };
        return function () { return true; };
      case 'F':
        if (sport === 'NBA' || sport === 'WNBA') return function (t) { return hasTok(t, ['SF', 'PF', 'F']); };
        if (sport === 'CBB') return function (t) { return hasTok(t, ['F', 'C', 'PF', 'SF']); };
        return function () { return true; };
      case 'WR':
        if (sport === 'CFB') return function (t) { return hasTok(t, ['WR', 'TE']); };
        return function (t) { return t.indexOf('WR') >= 0; };
      case 'FLEX':
        if (sport === 'CFB') return function (t) { return hasTok(t, ['RB', 'WR', 'TE']); };
        return function (t) { return hasTok(t, ['RB', 'WR', 'TE']); };
      case 'SFLEX':
        return function (t) { return hasTok(t, ['QB', 'RB', 'WR', 'TE']); };
      case 'W':
        return function (t) { return hasTok(t, ['W', 'LW', 'RW']); };
      case 'DST':
        return function (t) { return hasTok(t, ['DST', 'DEF', 'D/ST']); };
      case 'C':
        if (sport === 'NBA') return function (t) { return hasTok(t, ['C']); };
        return function (t) { return t.indexOf(slot) >= 0; };
      default:
        return function (t) { return t.indexOf(slot) >= 0; };
    }
  }

  var PAYOUTS = {
    gpp: {
      cashLine: 0.20,
      fn: function (f) {
        if (f <= 0.0001) return 1000; if (f <= 0.0005) return 300; if (f <= 0.001) return 120;
        if (f <= 0.005) return 40; if (f <= 0.01) return 18; if (f <= 0.02) return 9;
        if (f <= 0.04) return 5; if (f <= 0.08) return 3; if (f <= 0.14) return 2;
        if (f <= 0.20) return 1.5; return 0;
      }
    },
    single: {
      cashLine: 0.18,
      fn: function (f) {
        if (f <= 0.0005) return 200; if (f <= 0.002) return 60; if (f <= 0.01) return 15;
        if (f <= 0.03) return 6; if (f <= 0.07) return 3; if (f <= 0.12) return 2;
        if (f <= 0.18) return 1.5; return 0;
      }
    },
    double: { cashLine: 0.44, fn: function (f) { return f <= 0.44 ? 1.8 : 0; } },
    '5050': { cashLine: 0.50, fn: function (f) { return f <= 0.50 ? 1.8 : 0; } },
    showdown: {
      cashLine: 0.20,
      fn: function (f) {
        if (f <= 0.0004) return 250; if (f <= 0.002) return 70; if (f <= 0.01) return 16;
        if (f <= 0.04) return 6; if (f <= 0.10) return 2.5; if (f <= 0.20) return 1.5; return 0;
      }
    }
  };

  var CONTEST_PRESETS = {
    cash: {
      id: 'cash', label: 'Cash / 50-50 / Double-Up',
      hint: 'High floor, max 2 lineups, 100% exposure, low uniqueness',
      payout: 'double', contest: 'classic', numLineups: 2, maxExp: 100, minUnique: 1,
      stackTarget: 2, minSalPct: 98, fieldSize: 800, contestField: 2000, numCands: 150, bringBack: 0
    },
    single: {
      id: 'single', label: 'Single-Entry GPP',
      hint: 'One unique lineup, moderate stack, leverage over chalk',
      payout: 'single', contest: 'classic', numLineups: 1, maxExp: 100, minUnique: 1,
      stackTarget: 3, minSalPct: 97, fieldSize: 1500, contestField: 5000, numCands: 500, bringBack: 1
    },
    max3: {
      id: 'max3', label: '3-Max GPP',
      hint: 'Three correlated builds, 2-player uniqueness',
      payout: 'gpp', contest: 'classic', numLineups: 3, maxExp: 100, minUnique: 2,
      stackTarget: 3, minSalPct: 96, fieldSize: 1800, contestField: 8000, numCands: 500, bringBack: 1
    },
    max20: {
      id: 'max20', label: '20-Max GPP',
      hint: 'Diversified 20-pack, 40% max exposure',
      payout: 'gpp', contest: 'classic', numLineups: 20, maxExp: 40, minUnique: 2,
      stackTarget: 4, minSalPct: 96, fieldSize: 2000, contestField: 15000, numCands: 500, bringBack: 1
    },
    max150: {
      id: 'max150', label: '150-Max Large-Field GPP',
      hint: 'Wide portfolio, 25% cap, 3-player uniqueness',
      payout: 'gpp', contest: 'classic', numLineups: 150, maxExp: 25, minUnique: 3,
      stackTarget: 4, minSalPct: 95, fieldSize: 2500, contestField: 40000, numCands: 2500, bringBack: 1
    },
    showdown: {
      id: 'showdown', label: 'Showdown',
      hint: 'CPT 1.5x + 5 FLEX, single-game captain mode',
      payout: 'showdown', contest: 'showdown', numLineups: 20, maxExp: 60, minUnique: 1,
      stackTarget: 0, minSalPct: 95, fieldSize: 1500, contestField: 10000, numCands: 500, bringBack: 0
    }
  };

  function rosterFor(sport, showdown) {
    if (showdown) return ['CPT', 'FLEX', 'FLEX', 'FLEX', 'FLEX', 'FLEX'];
    return (ROSTERS[sport] || ['UTIL']).slice();
  }

  function rulesFor(sport) {
    return SPORT_RULES[sport] || { maxTeam: 99, noCapPos: [], minGames: 1, gameCorr: 0.1, teamCorr: 0.2, oppCorr: 0.1, defaultStack: 2 };
  }

  return {
    SPORTS: SPORTS,
    ROSTERS: ROSTERS,
    SALARY_CAP: SALARY_CAP,
    SPORT_RULES: SPORT_RULES,
    PAYOUTS: PAYOUTS,
    CONTEST_PRESETS: CONTEST_PRESETS,
    slotTest: slotTest,
    rosterFor: rosterFor,
    rulesFor: rulesFor
  };
});
