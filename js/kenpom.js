(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.CEKenPom = factory(root.CECore);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';

  var ALIASES = {
    uconn: 'connecticut',
    'u conn': 'connecticut',
    unc: 'north carolina',
    'n carolina': 'north carolina',
    'nc state': 'n.c. state',
    'north carolina st': 'n.c. state',
    'nc st': 'n.c. state',
    olemiss: 'mississippi',
    'ole miss': 'mississippi',
    pitt: 'pittsburgh',
    vandy: 'vanderbilt',
    'miami fl': 'miami fl',
    miami: 'miami fl',
    'miami florida': 'miami fl',
    usc: 'usc',
    ucla: 'ucla',
    lsu: 'lsu',
    smu: 'smu',
    tcu: 'tcu',
    ucf: 'ucf',
    byu: 'byu',
    unlv: 'unlv',
    vcu: 'vcu',
    'st johns': "st. john's",
    "st john's": "st. john's",
    'saint johns': "st. john's",
    'saint marys': "saint mary's",
    'st marys': "saint mary's",
    'ohio state': 'ohio st.',
    'michigan state': 'michigan st.',
    'mississippi state': 'mississippi st.',
    'iowa state': 'iowa st.',
    'kansas state': 'kansas st.',
    'oklahoma state': 'oklahoma st.',
    'utah state': 'utah st.',
    'san diego state': 'san diego st.',
    'penn state': 'penn st.',
    'florida state': 'florida st.',
    'arizona state': 'arizona st.',
    'wichita state': 'wichita st.'
  };

  function teamKey(name) {
    var s = String(name || '')
      .replace(/^\uFEFF/, '')
      .replace(/\s+\d{1,2}$/, '')
      .replace(/\s+\(\d+\)$/, '')
      .replace(/[^a-zA-Z0-9.&' ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    s = s.replace(/\bst\b/g, 'st.').replace(/\s+/g, ' ').trim();
    if (ALIASES[s]) return ALIASES[s];
    return s;
  }

  function looksLikeRank(v) {
    return /^\d{1,3}$/.test(String(v || '').trim());
  }
  function looksLikeRecord(v) {
    return /^\d{1,2}\s*-\s*\d{1,2}$/.test(String(v || '').trim());
  }
  function looksLikeTeam(v) {
    var s = String(v || '').trim();
    if (!s || looksLikeRank(s) || looksLikeRecord(s)) return false;
    if (/^[+-]?\d+(\.\d+)?$/.test(s)) return false;
    return /[A-Za-z]/.test(s);
  }
  function parseNum(v) {
    if (v == null) return null;
    var s = String(v).replace(/[%+,]/g, '').trim();
    if (!s || s === '-' || s === '—') return null;
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  function headerIndex(headers) {
    var idx = {};
    var seenAdjD = false;
    var seenLuck = false;
    headers.forEach(function (h, i) {
      var k = Core.normKey(h);
      if (!k) return;
      if ((k === 'rk' || k === 'rank' || k === 'rnk') && idx.rank == null) idx.rank = i;
      else if ((k === 'team' || k === 'teamname' || k === 'school' || k === 'name') && idx.team == null) idx.team = i;
      else if ((k === 'conf' || k === 'conference' || k === 'confshort') && idx.conf == null) idx.conf = i;
      else if ((k === 'wl' || k === 'record') && idx.record == null) idx.record = i;
      else if (k === 'adjem' || k === 'netrtg' || k === 'em' || k === 'adjeffmargin') {
        if (idx.adjEM == null) idx.adjEM = i;
        else if (idx.sos == null) idx.sos = i;
        else if (idx.ncsos == null) idx.ncsos = i;
      } else if (k === 'adjo' || k === 'adjoe' || k === 'ortg' || k === 'adjoff' || k === 'adjoffeff' || k === 'oe') {
        if (idx.adjO == null) idx.adjO = i;
        else if (idx.sosO == null) idx.sosO = i;
      } else if (k === 'adjd' || k === 'adjde' || k === 'drtg' || k === 'adjdef' || k === 'adjdefeff' || k === 'de') {
        if (idx.adjD == null) { idx.adjD = i; seenAdjD = true; }
        else if (idx.sosD == null) idx.sosD = i;
      } else if ((k === 'adjt' || k === 'adjtempo' || k === 'tempo') && idx.adjT == null) idx.adjT = i;
      else if (k === 'luck' && idx.luck == null) { idx.luck = i; seenLuck = true; }
      else if ((k === 'sos' || k === 'sosadjem' || k === 'sosnetrtg' || k === 'strengthofschedule') && idx.sos == null) idx.sos = i;
      else if ((k === 'soso' || k === 'sosoppo' || k === 'sosortg' || k === 'oppo') && idx.sosO == null) idx.sosO = i;
      else if ((k === 'sosd' || k === 'sosoppd' || k === 'sosdrtg' || k === 'oppd') && idx.sosD == null) idx.sosD = i;
      else if ((k === 'ncsos' || k === 'ncsosadjem' || k === 'ncsosnetrtg') && idx.ncsos == null) idx.ncsos = i;
      else if (k === 'efg' || k === 'efgpct' || k === 'offefg' || k === 'offefgpct') {
        if (!seenAdjD && idx.offEFG == null) idx.offEFG = i;
        else if (idx.defEFG == null) idx.defEFG = i;
      } else if (k === 'to' || k === 'topct' || k === 'offto' || k === 'offtopct') {
        if (!seenAdjD && idx.offTO == null) idx.offTO = i;
        else if (idx.defTO == null) idx.defTO = i;
      } else if (k === 'or' || k === 'orpct' || k === 'offor' || k === 'offorpct' || k === 'orb' || k === 'orbpct') {
        if (!seenAdjD && idx.offOR == null) idx.offOR = i;
        else if (idx.defOR == null) idx.defOR = i;
      } else if (k === 'ftr' || k === 'ftrate' || k === 'offftr' || k === 'offftrate' || k === 'ftratepct') {
        if (!seenAdjD && idx.offFTR == null) idx.offFTR = i;
        else if (idx.defFTR == null) idx.defFTR = i;
      } else if ((k === 'defefg' || k === 'defefgpct') && idx.defEFG == null) idx.defEFG = i;
      else if ((k === 'defto' || k === 'deftopct') && idx.defTO == null) idx.defTO = i;
      else if ((k === 'defor' || k === 'deforpct') && idx.defOR == null) idx.defOR = i;
      else if ((k === 'defftr' || k === 'defftrate') && idx.defFTR == null) idx.defFTR = i;
      else if ((k === '3pafga' || k === '3par' || k === '3prate' || k === 'fg3a' || k === 'threepa' || k === '3pa') && idx.threePARate == null) idx.threePARate = i;
    });
    return idx;
  }

  function findHeaderRow(allRows) {
    for (var i = 0; i < Math.min(allRows.length, 12); i++) {
      var joined = allRows[i].map(Core.normKey).join(' ');
      if (joined.indexOf('team') >= 0 && (joined.indexOf('adjo') >= 0 || joined.indexOf('ortg') >= 0 || joined.indexOf('adjoe') >= 0 || joined.indexOf('adjem') >= 0 || joined.indexOf('netrtg') >= 0 || joined.indexOf('efg') >= 0)) {
        return i;
      }
    }
    return -1;
  }

  function skipRankAfter(row, i, valueLooksLikeRating) {
    if (i + 1 < row.length && looksLikeRank(row[i + 1]) && valueLooksLikeRating) return i + 2;
    return i + 1;
  }

  function parsePositionalRatings(row) {
    // KenPom copy/paste without reliable headers:
    // Rk Team Conf W-L AdjEM AdjO Rk AdjD Rk AdjT Rk Luck Rk SOS ...
    if (row.length < 8) return null;
    var i = 0;
    var rank = null;
    if (looksLikeRank(row[0])) { rank = parseInt(row[0], 10); i = 1; }
    if (!looksLikeTeam(row[i])) return null;
    var team = row[i++];
    var conf = '';
    if (row[i] && !looksLikeRecord(row[i]) && !/^[+-]?\d/.test(row[i])) conf = row[i++];
    var record = '';
    if (looksLikeRecord(row[i])) record = row[i++];
    var adjEM = parseNum(row[i++]);
    var adjO = parseNum(row[i]);
    if (adjO == null) return null;
    i = skipRankAfter(row, i, adjO > 70 && adjO < 160);
    var adjD = parseNum(row[i]);
    if (adjD == null) return null;
    i = skipRankAfter(row, i, adjD > 70 && adjD < 160);
    var adjT = parseNum(row[i]);
    if (adjT != null) i = skipRankAfter(row, i, adjT > 50 && adjT < 90);
    var luck = parseNum(row[i]);
    if (luck != null && Math.abs(luck) < 1) i = skipRankAfter(row, i, true);
    var sos = parseNum(row[i]);
    if (sos != null) i = skipRankAfter(row, i, Math.abs(sos) < 40);
    var sosO = parseNum(row[i]);
    if (sosO != null) i = skipRankAfter(row, i, sosO > 70);
    var sosD = parseNum(row[i]);
    if (sosD != null) i = skipRankAfter(row, i, sosD > 70);
    var ncsos = parseNum(row[i]);
    if (adjO == null || adjD == null) return null;
    return {
      rank: rank, team: team, conf: conf, record: record,
      adjEM: adjEM, adjO: adjO, adjD: adjD, adjT: adjT,
      luck: luck, sos: sos, sosO: sosO, sosD: sosD, ncsos: ncsos
    };
  }

  function parsePositionalFourFactors(row) {
    // Team Conf AdjT AdjO eFG TO OR FTR AdjD eFG TO OR FTR
    if (row.length < 8) return null;
    var i = 0;
    if (looksLikeRank(row[0])) i = 1;
    if (!looksLikeTeam(row[i])) return null;
    var team = row[i++];
    var conf = '';
    if (row[i] && parseNum(row[i]) == null) conf = row[i++];
    var adjT = parseNum(row[i++]);
    var adjO = parseNum(row[i++]);
    var offEFG = parseNum(row[i++]);
    var offTO = parseNum(row[i++]);
    var offOR = parseNum(row[i++]);
    var offFTR = parseNum(row[i++]);
    var adjD = parseNum(row[i++]);
    var defEFG = parseNum(row[i++]);
    var defTO = parseNum(row[i++]);
    var defOR = parseNum(row[i++]);
    var defFTR = parseNum(row[i++]);
    if (offEFG == null && offTO == null) return null;
    return {
      team: team, conf: conf, adjT: adjT, adjO: adjO, adjD: adjD,
      offEFG: offEFG, offTO: offTO, offOR: offOR, offFTR: offFTR,
      defEFG: defEFG, defTO: defTO, defOR: defOR, defFTR: defFTR
    };
  }

  function rowFromHeader(row, idx) {
    if (idx.team == null) return null;
    var team = (row[idx.team] || '').trim();
    if (!looksLikeTeam(team)) return null;
    function g(key) { return idx[key] != null ? parseNum(row[idx[key]]) : null; }
    return {
      rank: idx.rank != null ? parseInt(row[idx.rank], 10) || null : null,
      team: team,
      conf: idx.conf != null ? (row[idx.conf] || '').trim() : '',
      record: idx.record != null ? (row[idx.record] || '').trim() : '',
      adjEM: g('adjEM'), adjO: g('adjO'), adjD: g('adjD'), adjT: g('adjT'),
      luck: g('luck'), sos: g('sos'), sosO: g('sosO'), sosD: g('sosD'), ncsos: g('ncsos'),
      offEFG: g('offEFG'), offTO: g('offTO'), offOR: g('offOR'), offFTR: g('offFTR'),
      defEFG: g('defEFG'), defTO: g('defTO'), defOR: g('defOR'), defFTR: g('defFTR'),
      threePARate: g('threePARate')
    };
  }

  function detectKind(headers, sampleRow) {
    var joined = (headers || []).map(Core.normKey).join(' ');
    if (joined.indexOf('efg') >= 0 || joined.indexOf('ftrate') >= 0 || joined.indexOf('ftr') >= 0) return 'fourfactors';
    if (joined.indexOf('adjo') >= 0 || joined.indexOf('ortg') >= 0 || joined.indexOf('adjoe') >= 0 || joined.indexOf('netrtg') >= 0 || joined.indexOf('adjem') >= 0) return 'ratings';
    if (sampleRow && parsePositionalFourFactors(sampleRow) && sampleRow.length >= 12 && sampleRow.length <= 18) {
      var ff = parsePositionalFourFactors(sampleRow);
      if (ff && ff.offEFG != null && ff.offEFG < 80) return 'fourfactors';
    }
    return 'ratings';
  }

  function parseKenPom(text) {
    var table = Core.parseTable(text);
    var allRows = table.allRows || [];
    if (!allRows.length) throw new Error('Nothing to parse. Paste a KenPom table or upload a CSV.');
    var headerAt = findHeaderRow(allRows);
    var headers = headerAt >= 0 ? allRows[headerAt] : [];
    var dataRows = headerAt >= 0 ? allRows.slice(headerAt + 1) : allRows;
    var idx = headerAt >= 0 ? headerIndex(headers) : {};
    var kind = detectKind(headers, dataRows[0] || []);
    var teams = [];
    var skipped = 0;
    dataRows.forEach(function (row) {
      if (!row || !row.length) return;
      var joined = row.map(Core.normKey).join('');
      if (!joined || joined.indexOf('strengthofschedule') >= 0 || joined === 'rkteamconfwlnetrtgortgdrtgadjt') { skipped++; return; }
      if (Core.normKey(row[0]) === 'rk' || Core.normKey(row[1]) === 'team') { skipped++; return; }
      var parsed = null;
      if (headerAt >= 0 && idx.team != null) parsed = rowFromHeader(row, idx);
      if (!parsed) parsed = kind === 'fourfactors' ? parsePositionalFourFactors(row) : parsePositionalRatings(row);
      if (!parsed && kind !== 'fourfactors') parsed = parsePositionalFourFactors(row);
      if (!parsed) { skipped++; return; }
      parsed.key = teamKey(parsed.team);
      parsed.source = kind;
      teams.push(parsed);
    });
    if (!teams.length) throw new Error('Could not find KenPom team rows. Copy the ratings table including the Team column.');
    var mapping = {
      kind: kind,
      delimiter: table.delimiter,
      headerRow: headerAt,
      columns: idx,
      headers: headers
    };
    return { teams: teams, mapping: mapping, skipped: skipped, count: teams.length };
  }

  function mergeTeams(base, extra) {
    var map = {};
    (base || []).forEach(function (t) { map[t.key] = Object.assign({}, t); });
    (extra || []).forEach(function (t) {
      var cur = map[t.key] || { team: t.team, key: t.key };
      Object.keys(t).forEach(function (k) {
        if (t[k] != null && t[k] !== '') cur[k] = t[k];
      });
      map[t.key] = cur;
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
      return (a.rank || 999) - (b.rank || 999) || a.team.localeCompare(b.team);
    });
  }

  function findTeam(teams, name) {
    var key = teamKey(name);
    for (var i = 0; i < teams.length; i++) if (teams[i].key === key) return teams[i];
    for (var j = 0; j < teams.length; j++) {
      if (teams[j].key.indexOf(key) >= 0 || key.indexOf(teams[j].key) >= 0) return teams[j];
    }
    return null;
  }

  function sampleKenPomPaste() {
    return [
      'Rk\tTeam\tConf\tW-L\tNetRtg\tORtg\t\tDRtg\t\tAdjT\t\tLuck\t\tNetRtg\t\tORtg\t\tDRtg',
      '1\tIllinois\tB10\t11-1\t+38.43\t133.5\t1\t95.1\t20\t75.9\t5\t+.000\t187\t+6.26\t41\t111.2\t46\t105.0',
      '2\tHouston\tB12\t12-1\t+34.35\t124.5\t7\t90.1\t3\t66.1\t296\t+.044\t108\t+9.28\t26\t115.7\t9\t106.5',
      '4\tDuke\tACC\t11-2\t+32.11\t121.8\t20\t89.7\t2\t69.6\t112\t+.011\t168\t+5.50\t50\t110.6\t60\t105.1',
      '5\tKansas\tB12\t11-2\t+31.76\t124.8\t5\t93.0\t9\t72.3\t33\t-.026\t247\t+9.76\t24\t113.8\t23\t104.0',
      '8\tFlorida\tSEC\t11-2\t+29.03\t128.3\t2\t99.3\t49\t66.6\t275\t+.057\t83\t+7.92\t33\t112.5\t33\t104.6',
      '17\tConnecticut\tBE\t9-4\t+26.40\t122.4\t14\t96.0\t22\t65.5\t324\t-.052\t290\t+8.50\t31\t112.5\t34\t104.0',
      '22\tGonzaga\tP12\t7-5\t+25.11\t119.9\t32\t94.8\t19\t70.4\t83\t-.177\t364\t+14.30\t10\t114.8\t15\t100.5',
      '37\tKentucky\tSEC\t10-3\t+19.82\t121.2\t23\t101.4\t72\t67.2\t242\t+.037\t118\t+3.49\t83\t110.5\t63\t107.0',
      '50\tN.C. State\tACC\t10-4\t+17.44\t123.8\t8\t106.4\t134\t65.8\t310\t-.063\t301\t-0.50\t184\t107.6\t183\t108.1',
      '62\tMississippi St.\tSEC\t9-4\t+14.95\t116.0\t66\t101.0\t65\t68.5\t160\t-.024\t238\t+3.36\t87\t109.3\t112\t105.9'
    ].join('\n');
  }

  return {
    teamKey: teamKey,
    parseKenPom: parseKenPom,
    mergeTeams: mergeTeams,
    findTeam: findTeam,
    sampleKenPomPaste: sampleKenPomPaste
  };
});
