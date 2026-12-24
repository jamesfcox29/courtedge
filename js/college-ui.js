(function () {
  'use strict';
  var $ = CECore.$;
  var TEAMS = [];
  var LAST = null;
  var BATCH = [];

  function setStatus(s) { $('status').textContent = s; }

  function fillTeamSelects() {
    var opts = TEAMS.map(function (t) { return '<option value="' + t.team.replace(/"/g, '') + '">' + t.team + (t.adjEM != null ? ' (' + (t.adjEM > 0 ? '+' : '') + Number(t.adjEM).toFixed(1) + ')' : '') + '</option>'; }).join('');
    $('awayTeam').innerHTML = opts;
    $('homeTeam').innerHTML = opts;
    if (TEAMS.length > 1) { $('awayTeam').selectedIndex = 1; $('homeTeam').selectedIndex = 0; }
    $('teamCount').textContent = TEAMS.length ? TEAMS.length + ' teams loaded' : 'No KenPom teams loaded';
    renderTeamTable();
  }

  function renderTeamTable() {
    var q = ($('teamSearch').value || '').toLowerCase();
    var rows = TEAMS.filter(function (t) { return !q || t.team.toLowerCase().indexOf(q) >= 0; }).slice(0, 80);
    if (!rows.length) { $('teamTable').innerHTML = '<div class="empty">Import a KenPom table to populate teams.</div>'; return; }
    var html = '<div class="tbl-scroll short"><table><thead><tr><th>Team</th><th class="num">AdjEM</th><th class="num">AdjO</th><th class="num">AdjD</th><th class="num">AdjT</th><th class="num">SOS</th><th class="num">eFG%</th><th class="num">3PA rate</th></tr></thead><tbody>';
    rows.forEach(function (t) {
      html += '<tr><td>' + t.team + '</td><td class="num">' + CECore.fmt(t.adjEM, 2) + '</td><td class="num">' + CECore.fmt(t.adjO, 1) +
        '</td><td class="num">' + CECore.fmt(t.adjD, 1) + '</td><td class="num">' + CECore.fmt(t.adjT, 1) +
        '</td><td class="num">' + CECore.fmt(t.sos, 2) + '</td><td class="num">' + (t.offEFG != null ? CECore.fmt(t.offEFG > 1 ? t.offEFG : t.offEFG * 100, 1) : '—') +
        '</td><td class="num">' + (t.threePARate != null ? CECore.fmt(t.threePARate > 1 ? t.threePARate : t.threePARate * 100, 1) : '—') + '</td></tr>';
    });
    html += '</tbody></table></div>';
    $('teamTable').innerHTML = html;
  }

  function importKenPom(text, merge) {
    try {
      var parsed = CEKenPom.parseKenPom(text);
      TEAMS = merge ? CEKenPom.mergeTeams(TEAMS, parsed.teams) : parsed.teams;
      fillTeamSelects();
      var cols = parsed.mapping.columns || {};
      var mapped = Object.keys(cols).join(', ') || 'positional KenPom layout';
      $('kpFeedback').innerHTML = '<div class="banner"><b>KenPom import ok.</b> ' + parsed.count + ' rows · ' + parsed.mapping.kind +
        ' · delimiter ' + parsed.mapping.delimiter + '. Mapped: ' + mapped + '.</div>';
      applyPresetMatchup();
      setStatus('Imported ' + TEAMS.length + ' teams. Pick a matchup or batch-run tonight’s slate.');
    } catch (e) {
      setStatus('KenPom import error: ' + e.message);
    }
  }

  function currentSport() { return $('cSport').value; }

  function applyPresetMatchup() {
    var sport = currentSport();
    var list = sport === 'CFB' ? CESamples.CFB_GAMES : CESamples.CBB_GAMES;
    var g = list[0];
    $('marketTotal').value = g.marketTotal;
    $('spread').value = g.spread;
    $('site').value = g.site;
    if (sport === 'CBB' && TEAMS.length) {
      var away = CEKenPom.findTeam(TEAMS, g.away);
      var home = CEKenPom.findTeam(TEAMS, g.home);
      if (away) $('awayTeam').value = away.team;
      if (home) $('homeTeam').value = home.team;
    }
    if (sport === 'CFB') {
      $('awayName').value = g.away; $('homeName').value = g.home;
      $('awayPlays').value = g.awayPlays; $('homePlays').value = g.homePlays;
      $('awayOff').value = g.awayOff; $('homeOff').value = g.homeOff;
      $('awayDef').value = g.awayDef; $('homeDef').value = g.homeDef;
      $('awayRZ').value = g.awayRZ; $('homeRZ').value = g.homeRZ;
      $('weather').value = g.weather; $('wind').value = g.wind; $('precip').value = g.precip;
    }
  }

  function drawChart(result) {
    var canvas = $('distChart');
    var ctx = canvas.getContext('2d');
    var w = canvas.width = canvas.clientWidth * 2;
    var h = canvas.height = 240 * 2;
    ctx.clearRect(0, 0, w, h);
    var totals = result.totals;
    var min = Math.min.apply(null, totals.concat([result.marketTotal || Infinity]));
    var max = Math.max.apply(null, totals.concat([result.marketTotal || -Infinity]));
    min = Math.floor(min - 2); max = Math.ceil(max + 2);
    var bins = 28;
    var counts = new Array(bins).fill(0);
    totals.forEach(function (t) {
      var b = Math.min(bins - 1, Math.max(0, Math.floor((t - min) / (max - min) * bins)));
      counts[b]++;
    });
    var peak = Math.max.apply(null, counts) || 1;
    var pad = 28;
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, w, h);
    for (var i = 0; i < bins; i++) {
      var bh = (counts[i] / peak) * (h - pad * 2);
      var x = pad + i * ((w - pad * 2) / bins);
      var bw = (w - pad * 2) / bins - 3;
      var mid = min + (i + 0.5) / bins * (max - min);
      ctx.fillStyle = result.marketTotal && mid >= result.marketTotal ? '#34d399' : '#38bdf8';
      ctx.fillRect(x, h - pad - bh, bw, bh);
    }
    if (result.marketTotal) {
      var mx = pad + (result.marketTotal - min) / (max - min) * (w - pad * 2);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(mx, pad / 2); ctx.lineTo(mx, h - pad); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.font = '22px sans-serif';
      ctx.fillText('Market ' + result.marketTotal, Math.min(w - 180, mx + 8), pad);
    }
    ctx.fillStyle = '#94a3b8'; ctx.font = '20px sans-serif';
    ctx.fillText(String(min), pad, h - 6);
    ctx.fillText(String(max), w - pad - 30, h - 6);
  }

  function renderResult(r) {
    LAST = r;
    $('summary').innerHTML =
      stat('Proj score', r.projAway.toFixed(1) + '–' + r.projHome.toFixed(1)) +
      stat('Proj total', r.projTotal.toFixed(1)) +
      stat('Median', r.medianTotal.toFixed(1)) +
      stat('Fair line', r.fairLine.toFixed(1)) +
      stat('Over %', r.overPct.toFixed(1) + '%') +
      stat('Under %', r.underPct.toFixed(1) + '%') +
      stat('Edge', r.edgePct.toFixed(1) + '%') +
      stat('EV %', (r.evPct || 0).toFixed(1) + '%') +
      stat('OT rate', (r.otRate || 0).toFixed(1) + '%') +
      stat('Signal', r.signal) +
      stat('¼ Kelly', r.units.toFixed(2) + 'u');
    $('signalLine').innerHTML = '<span class="sig-' + r.signal.toLowerCase() + '">' + r.signal + '</span> · ' +
      r.away + ' @ ' + r.home + ' · market ' + (r.marketTotal || '—') + ' · fair ' + r.fairLine.toFixed(1) +
      ' · P10/P25/P50/P75/P90 ' + [r.p10, r.p25, r.p50, r.p75, r.p90].map(function (x) { return (x || 0).toFixed(1); }).join(' / ');
    drawChart(r);
    var fh = '<h2>Factor breakdown</h2><div class="tbl-scroll short"><table><thead><tr><th>Factor</th><th class="num">Points</th><th>Why</th></tr></thead><tbody>';
    (r.factors || []).forEach(function (f) {
      fh += '<tr><td>' + f.key + '</td><td class="num">' + (f.value >= 0 ? '+' : '') + Number(f.value).toFixed(2) + '</td><td>' + f.note + '</td></tr>';
    });
    fh += '</tbody></table></div>';
    $('factorArea').innerHTML = fh;
    var lh = '<h2>Alternate totals ladder</h2><div class="tbl-scroll short"><table><thead><tr><th class="num">Line</th><th class="num">Over %</th><th class="num">Under %</th></tr></thead><tbody>';
    (r.ladder || []).forEach(function (row) {
      lh += '<tr><td class="num">' + row.line.toFixed(1) + '</td><td class="num">' + row.overPct.toFixed(1) + '</td><td class="num">' + row.underPct.toFixed(1) + '</td></tr>';
    });
    lh += '</tbody></table></div>';
    $('ladderArea').innerHTML = lh;
  }

  function stat(k, v) { return '<div class="stat"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; }

  function runSingle() {
    var sport = currentSport();
    var sims = CECore.int($('sims').value, 3000);
    var opts = {
      sims: sims,
      marketTotal: CECore.num($('marketTotal').value),
      spread: CECore.num($('spread').value),
      site: $('site').value,
      odds: CECore.num($('odds').value, -110),
      seed: $('useSeed').checked ? CECore.int($('seed').value, 2026) : null
    };
    var result;
    if (sport === 'CFB') {
      var away = CECollege.cfbTeam({
        name: $('awayName').value || 'Away', plays: $('awayPlays').value, off: $('awayOff').value, def: $('awayDef').value, rz: $('awayRZ').value
      });
      var home = CECollege.cfbTeam({
        name: $('homeName').value || 'Home', plays: $('homePlays').value, off: $('homeOff').value, def: $('homeDef').value, rz: $('homeRZ').value
      });
      opts.weather = $('weather').value; opts.wind = $('wind').value; opts.precip = $('precip').value;
      result = CECollege.simulateCFBGame(away, home, opts);
    } else {
      if (!TEAMS.length) { setStatus('Import KenPom data first, or load the sample KenPom table.'); return; }
      var ak = CEKenPom.findTeam(TEAMS, $('awayTeam').value);
      var hk = CEKenPom.findTeam(TEAMS, $('homeTeam').value);
      if (!ak || !hk) { setStatus('Pick two imported teams.'); return; }
      var a = CECollege.cbbTeamFromKenPom(ak, { injuryAdj: CECore.num($('awayInj').value) / 100, restDays: CECore.num($('awayRest').value, 2) });
      var h = CECollege.cbbTeamFromKenPom(hk, { injuryAdj: CECore.num($('homeInj').value) / 100, restDays: CECore.num($('homeRest').value, 2) });
      result = CECollege.simulateCBBGame(a, h, opts);
    }
    renderResult(result);
    setStatus('Simulated ' + result.sims.toLocaleString() + ' games.');
  }

  function runBatch() {
    var text = $('batchInput').value;
    var games;
    try { games = CECollege.parseBatch(text); }
    catch (e) { setStatus(e.message); return; }
    var sport = currentSport();
    games.forEach(function (g) { if (!g.sport) g.sport = sport; });
    var cfbMap = {};
    CESamples.CFB_GAMES.forEach(function (g) {
      cfbMap[g.away] = CECollege.cfbTeam({ name: g.away, plays: g.awayPlays, off: g.awayOff, def: g.awayDef, rz: g.awayRZ });
      cfbMap[g.home] = CECollege.cfbTeam({ name: g.home, plays: g.homePlays, off: g.homeOff, def: g.homeDef, rz: g.homeRZ });
    });
    BATCH = CECollege.simulateBatch(games, TEAMS, function (name) { return cfbMap[name]; }, { sims: CECore.int($('sims').value, 2000), seed: $('useSeed').checked ? CECore.int($('seed').value, 2026) : null, odds: CECore.num($('odds').value, -110) });
    var html = '<div class="tbl-scroll"><table><thead><tr><th>Matchup</th><th class="num">Market</th><th class="num">Fair</th><th class="num">Over %</th><th class="num">Under %</th><th class="num">Edge</th><th>Signal</th><th class="num">¼ Kelly</th></tr></thead><tbody>';
    BATCH.forEach(function (r, i) {
      html += '<tr data-i="' + i + '" style="cursor:pointer"><td>' + r.away + ' @ ' + r.home + '</td><td class="num">' + (r.marketTotal || '—') +
        '</td><td class="num">' + r.fairLine.toFixed(1) + '</td><td class="num">' + r.overPct.toFixed(1) +
        '</td><td class="num">' + r.underPct.toFixed(1) + '</td><td class="num">' + r.edgePct.toFixed(1) +
        '</td><td class="sig-' + r.signal.toLowerCase() + '">' + r.signal + '</td><td class="num">' + r.units.toFixed(2) + 'u</td></tr>';
    });
    html += '</tbody></table></div>';
    $('batchArea').innerHTML = html;
    $('batchArea').querySelectorAll('tr[data-i]').forEach(function (tr) {
      tr.onclick = function () { renderResult(BATCH[+tr.getAttribute('data-i')]); };
    });
    if (BATCH[0]) renderResult(BATCH[0]);
    setStatus('Batch simulated ' + BATCH.length + ' games, ranked by total edge.');
  }

  function sampleBatch() {
    var sport = currentSport();
    var rows = sport === 'CFB' ? CESamples.CFB_GAMES : CESamples.CBB_GAMES;
    var lines = ['sport,away,home,marketTotal,spread,site'];
    rows.forEach(function (g) { lines.push([g.sport, g.away, g.home, g.marketTotal, g.spread, g.site].join(',')); });
    $('batchInput').value = lines.join('\n');
  }

  function toggleSport() {
    var cfb = currentSport() === 'CFB';
    $('cbbFields').classList.toggle('hidden', cfb);
    $('cfbFields').classList.toggle('hidden', !cfb);
    applyPresetMatchup();
  }

  function init() {
    CENav.mount('totals');
    $('cSport').onchange = toggleSport;
    $('kpFile').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var r = new FileReader(); r.onload = function () { $('kpPaste').value = r.result; importKenPom(r.result, $('kpMerge').checked); }; r.readAsText(f);
    };
    $('kpImport').onclick = function () { importKenPom($('kpPaste').value, $('kpMerge').checked); };
    $('kpSample').onclick = function () { $('kpPaste').value = CEKenPom.sampleKenPomPaste(); importKenPom($('kpPaste').value, false); };
    $('teamSearch').oninput = renderTeamTable;
    $('runGame').onclick = runSingle;
    $('runBatch').onclick = runBatch;
    $('loadBatch').onclick = sampleBatch;
    $('loadPreset').onclick = function () {
      if (currentSport() === 'CBB' && !TEAMS.length) $('kpSample').click();
      applyPresetMatchup();
      runSingle();
    };
    toggleSport();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
