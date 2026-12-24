(function () {
  'use strict';
  var $ = CECore.$;
  var POOL = [];
  var GAMES = [];
  var REPORT = null;
  var RESULTS = null;
  var FINAL = [];
  var GROUPS = [];
  var CFG = null;
  var sortKey = 'proj';
  var sortDir = -1;
  var worker = null;

  function setStatus(s) { $('status').textContent = s; }
  function setProgress(p) {
    var el = $('progress');
    el.classList.add('on');
    el.firstElementChild.style.width = Math.round(p * 100) + '%';
  }

  function currentSport() { return $('sport').value; }
  function isShowdown() { return $('contest').value === 'showdown'; }

  function applySportDefaults() {
    var sport = currentSport();
    $('salCap').value = CERosters.SALARY_CAP[sport] || 50000;
    var rules = CERosters.rulesFor(sport);
    $('stackTarget').value = rules.defaultStack;
    $('maxPerTeam').value = rules.maxTeam > 20 ? 6 : rules.maxTeam;
    $('gameCorr').value = rules.gameCorr;
    $('teamCorr').value = rules.teamCorr;
  }

  function applyPreset(id) {
    var p = CERosters.CONTEST_PRESETS[id];
    if (!p) return;
    document.querySelectorAll('.preset').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-id') === id); });
    $('payout').value = p.payout;
    $('contest').value = p.contest;
    $('numLineups').value = p.numLineups;
    $('maxExp').value = p.maxExp;
    $('minUnique').value = p.minUnique;
    $('stackTarget').value = p.stackTarget;
    $('minSalPct').value = p.minSalPct;
    $('fieldSize').value = p.fieldSize;
    $('contestField').value = p.contestField;
    var poolSel = $('numCands');
    var want = String(p.numCands);
    var has = Array.prototype.some.call(poolSel.options, function (o) { return o.value === want; });
    if (has) { poolSel.value = want; $('customCands').value = ''; }
    else { $('customCands').value = p.numCands; }
    $('bringBack').checked = !!p.bringBack;
    $('presetHint').textContent = p.hint;
  }

  function renderMapping(report) {
    var el = $('mapFeedback');
    if (!report) { el.innerHTML = ''; return; }
    var src = report.source === 'linestar' ? 'LineStar CSV' : (report.source === 'draftkings' ? 'DraftKings CSV' : 'Generic CSV');
    var html = '<div class="banner"><b>' + src + ' detected.</b> Mapped ' + report.mapped.length + ' columns.';
    html += '<div class="chips" style="margin-top:8px">' + report.mapped.map(function (m) {
      return '<span class="chip">' + m.label + ' → <b>' + m.header + '</b></span>';
    }).join('') + '</div>';
    if (report.warnings.length) html += '<p class="hint">' + report.warnings.join(' ') + '</p>';
    if (report.unused.length) html += '<p class="hint">Unused headers: ' + report.unused.join(', ') + '</p>';
    html += '</div>';
    if (report.missing.length) {
      html += '<p class="hint">Missing required fields. Override mapping:</p><div class="row2">';
      ['name', 'salary', 'proj', 'pos', 'team', 'own', 'id'].forEach(function (f) {
        html += '<div><label class="fld">' + f + '</label><select data-map="' + f + '"><option value="">—</option>' +
          report.headers.map(function (h, i) { return '<option value="' + i + '">' + h + '</option>'; }).join('') +
          '</select></div>';
      });
      html += '</div><button class="btn ghost mini" id="applyMap" type="button" style="margin-top:8px">Apply mapping</button>';
    }
    el.innerHTML = html;
    var btn = $('applyMap');
    if (btn) btn.onclick = function () {
      var idx = Object.assign({}, report.index);
      el.querySelectorAll('select[data-map]').forEach(function (sel) {
        if (sel.value !== '') idx[sel.getAttribute('data-map')] = parseInt(sel.value, 10);
      });
      doParse($('csvInput').value, idx);
    };
  }

  function renderPoolChips() {
    var chips = $('poolChips');
    if (!POOL.length) { chips.innerHTML = ''; return; }
    var withProj = POOL.filter(function (p) { return p.proj > 0; }).length;
    var withId = POOL.filter(function (p) { return p.id; }).length;
    chips.innerHTML =
      '<span class="chip"><b>' + POOL.length + '</b> players</span>' +
      '<span class="chip"><b>' + withProj + '</b> projected</span>' +
      '<span class="chip"><b>' + GAMES.length + '</b> games</span>' +
      '<span class="chip">DK IDs: <b>' + (withId === POOL.length ? 'all' : withId + '/' + POOL.length) + '</b></span>';
  }

  function renderGames() {
    var el = $('gameList');
    if (!GAMES.length) { el.innerHTML = '<div class="hint" style="padding:8px">Parse a slate to see games.</div>'; return; }
    el.innerHTML = '';
    GAMES.forEach(function (g, i) {
      var row = document.createElement('label');
      row.className = 'game';
      row.innerHTML = '<input type="checkbox" class="fadeGame" data-i="' + i + '"> <span>' + g.label + '</span>' +
        (g.total ? '<span class="tot">O/U ' + g.total.toFixed(1) + '</span>' : '');
      el.appendChild(row);
    });
    el.querySelectorAll('.fadeGame').forEach(function (cb) {
      cb.addEventListener('change', function () { this.closest('.game').classList.toggle('fade-on', this.checked); });
    });
  }

  function fadedGameKeys() {
    var keys = [];
    document.querySelectorAll('.fadeGame').forEach(function (cb) {
      if (cb.checked) keys.push(GAMES[+cb.getAttribute('data-i')].key);
    });
    return keys;
  }

  function filteredPool() {
    var q = ($('poolSearch').value || '').toLowerCase();
    var team = $('poolTeam').value;
    var pos = $('poolPos').value;
    return POOL.filter(function (p) {
      if (q && p.name.toLowerCase().indexOf(q) < 0 && p.team.toLowerCase().indexOf(q) < 0) return false;
      if (team && p.team !== team) return false;
      if (pos && p.pos.indexOf(pos) < 0) return false;
      return true;
    }).sort(function (a, b) {
      var av = a[sortKey], bv = b[sortKey];
      if (typeof av === 'string') return sortDir * av.localeCompare(bv);
      return sortDir * ((av || 0) - (bv || 0));
    });
  }

  function renderPoolTable() {
    var wrap = $('poolTable');
    if (!POOL.length) { wrap.innerHTML = '<div class="empty">Load a sample slate or upload a LineStar / DraftKings CSV.</div>'; return; }
    var teams = {};
    var poss = {};
    POOL.forEach(function (p) { teams[p.team] = 1; p.pos.forEach(function (x) { poss[x] = 1; }); });
    var teamSel = $('poolTeam');
    var posSel = $('poolPos');
    var curT = teamSel.value, curP = posSel.value;
    teamSel.innerHTML = '<option value="">All teams</option>' + Object.keys(teams).sort().map(function (t) { return '<option>' + t + '</option>'; }).join('');
    posSel.innerHTML = '<option value="">All pos</option>' + Object.keys(poss).sort().map(function (t) { return '<option>' + t + '</option>'; }).join('');
    teamSel.value = curT; posSel.value = curP;

    var rows = filteredPool();
    var html = '<div class="tbl-scroll short"><table><thead><tr>' +
      '<th>L</th><th>X</th><th data-k="name">Player</th><th data-k="team">Team</th><th>Pos</th>' +
      '<th class="num" data-k="salary">Sal</th><th class="num" data-k="proj">Proj</th><th class="num" data-k="own">Own%</th>' +
      '<th class="num">Min%</th><th class="num">Max%</th></tr></thead><tbody>';
    rows.forEach(function (p) {
      var i = POOL.indexOf(p);
      html += '<tr>' +
        '<td><button class="lockbtn' + (p.lock ? ' on' : '') + '" data-i="' + i + '" data-act="lock" type="button">L</button></td>' +
        '<td><button class="exclbtn' + (p.exclude ? ' on' : '') + '" data-i="' + i + '" data-act="excl" type="button">X</button></td>' +
        '<td>' + p.name + '</td><td>' + p.team + '</td><td>' + p.pos.join('/') + '</td>' +
        '<td class="num">$' + p.salary.toLocaleString() + '</td>' +
        '<td class="num"><input class="inline-num" data-i="' + i + '" data-f="proj" type="number" step="0.1" value="' + p.proj + '"></td>' +
        '<td class="num"><input class="inline-num" data-i="' + i + '" data-f="ownpct" type="number" step="0.1" value="' + (p.own * 100).toFixed(1) + '"></td>' +
        '<td class="num"><input class="inline-num" data-i="' + i + '" data-f="minExp" type="number" min="0" max="100" value="' + (p.minExp || 0) + '"></td>' +
        '<td class="num"><input class="inline-num" data-i="' + i + '" data-f="maxExp" type="number" min="0" max="100" value="' + (p.maxExp == null ? 100 : p.maxExp) + '"></td>' +
        '</tr>';
    });
    html += '</tbody></table></div>';
    wrap.innerHTML = html;
    wrap.querySelectorAll('th[data-k]').forEach(function (th) {
      th.onclick = function () {
        var k = th.getAttribute('data-k');
        if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = k === 'name' || k === 'team' ? 1 : -1; }
        renderPoolTable();
      };
    });
    wrap.querySelectorAll('button[data-act]').forEach(function (btn) {
      btn.onclick = function () {
        var p = POOL[+btn.getAttribute('data-i')];
        if (btn.getAttribute('data-act') === 'lock') { p.lock = !p.lock; if (p.lock) p.exclude = false; }
        else { p.exclude = !p.exclude; if (p.exclude) p.lock = false; }
        renderPoolTable();
      };
    });
    wrap.querySelectorAll('input[data-f]').forEach(function (inp) {
      inp.onchange = function () {
        var p = POOL[+inp.getAttribute('data-i')];
        var f = inp.getAttribute('data-f');
        var v = CECore.num(inp.value);
        if (f === 'ownpct') p.own = Math.max(0, v) / 100;
        else p[f] = v;
      };
    });
  }

  function renderGroups() {
    var el = $('groupList');
    if (!GROUPS.length) { el.innerHTML = '<p class="hint">No group rules yet. Example: at most 2 from a fade list, or if Player A then Player B.</p>'; return; }
    el.innerHTML = GROUPS.map(function (g, i) {
      return '<div class="chip" style="margin:4px 0">' + g.label + ' <button class="btn ghost mini" data-g="' + i + '" type="button">remove</button></div>';
    }).join('');
    el.querySelectorAll('button[data-g]').forEach(function (b) {
      b.onclick = function () { GROUPS.splice(+b.getAttribute('data-g'), 1); renderGroups(); };
    });
  }

  function doParse(text, overrideIdx) {
    try {
      var parsed = CEDFS.parseSlate(text, overrideIdx);
      POOL = parsed.players;
      REPORT = parsed.report;
      if (!POOL.length) throw new Error('No valid players found.');
      GAMES = CEDFS.buildGames(POOL);
      var guess = CEDFS.autoSport(POOL, GAMES);
      if (guess) {
        $('sport').value = guess;
        document.querySelectorAll('.sport-pills button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-sport') === guess); });
        applySportDefaults();
      }
      if (GAMES.length === 1) applyPreset('showdown');
      renderMapping(REPORT);
      renderPoolChips();
      renderGames();
      renderPoolTable();
      $('runBtn').disabled = false;
      setStatus('Parsed ' + POOL.length + ' players across ' + GAMES.length + ' games from ' + REPORT.source + '.');
    } catch (e) {
      if (e.report) renderMapping(e.report);
      setStatus('Parse error: ' + e.message);
      $('runBtn').disabled = true;
    }
  }

  function readConfig() {
    var sport = currentSport();
    var showdown = isShowdown();
    var cap = CECore.int($('salCap').value, 50000);
    var slots = CERosters.rosterFor(sport, showdown);
    var faded = fadedGameKeys();
    var onlyProj = $('onlyProjected').checked;
    var active = POOL.filter(function (p) {
      if (p.exclude) return false;
      if (onlyProj && !(p.proj > 0) && !p.lock) return false;
      var gk = p.opp ? [p.team, p.opp].sort().join('@') : p.team;
      if (faded.indexOf(gk) >= 0 && !p.lock) return false;
      return true;
    });
    var locks = POOL.filter(function (p) { return p.lock && !p.exclude; });
    var playerMax = {}, playerMin = {};
    POOL.forEach(function (p) {
      if (p.maxExp != null && p.maxExp < 100) playerMax[p.name] = p.maxExp;
      if (p.minExp) playerMin[p.name] = p.minExp;
    });
    var groups = GROUPS.map(function (g) {
      var names = {};
      (g.players || []).forEach(function (n) { names[n] = 1; });
      return { type: g.type, n: g.n, names: names, a: g.a, b: g.b };
    });
    return {
      sport: sport, contest: showdown ? 'showdown' : 'classic', showdown: showdown, slots: slots, cap: cap,
      minSal: Math.round(cap * (CECore.int($('minSalPct').value, 96) / 100)),
      numLineups: Math.max(1, Math.min(2500, CECore.int($('numLineups').value, 20))),
      maxExp: Math.max(5, CECore.int($('maxExp').value, 60)),
      minUnique: Math.max(1, CECore.int($('minUnique').value, 1)),
      numSims: CECore.int($('numSims').value, 2000),
      numCands: Math.max(20, Math.min(2500, ($('customCands').value !== '' ? CECore.int($('customCands').value, 500) : CECore.int($('numCands').value, 500)))),
      fieldSize: Math.max(500, Math.min(8000, CECore.int($('fieldSize').value, 2000))),
      seed: $('useSeed').checked ? CECore.int($('seed').value, 2026) : null,
      contestField: Math.max(100, CECore.int($('contestField').value, 8000)),
      teamCorr: CECore.num($('teamCorr').value, 0.32),
      gameCorr: CECore.num($('gameCorr').value, 0.16),
      stackTarget: Math.max(0, CECore.int($('stackTarget').value, 0)),
      bringBack: $('bringBack').checked,
      maxPerTeam: CECore.int($('maxPerTeam').value, 4),
      minGames: CECore.int($('minGames').value, 2),
      payout: $('payout').value,
      active: active, locks: locks, faded: faded,
      playerMax: playerMax, playerMin: playerMin, groups: groups
    };
  }

  function runWithWorker(cfg) {
    return new Promise(function (resolve, reject) {
      try {
        worker = new Worker('../js/dfs-worker.js');
      } catch (e) {
        worker = null;
      }
      if (!worker) {
        CEDFS.runContest(cfg, function (p, label) { setProgress(p); setStatus(label); }).then(resolve);
        return;
      }
      worker.onmessage = function (ev) {
        var m = ev.data || {};
        if (m.type === 'progress') { setProgress(m.progress); setStatus(m.label); }
        else if (m.type === 'done') { worker.terminate(); worker = null; resolve(m.result); }
        else if (m.type === 'error') { worker.terminate(); worker = null; reject(new Error(m.error)); }
      };
      worker.onerror = function () {
        try { worker.terminate(); } catch (e) {}
        worker = null;
        CEDFS.runContest(cfg, function (p, label) { setProgress(p); setStatus(label); }).then(resolve, reject);
      };
      worker.postMessage({ type: 'run', cfg: cfg });
    });
  }

  function stat(k, v) { return '<div class="stat"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; }

  function renderResults(res, cfg) {
    FINAL = res.selected && res.selected.length ? res.selected : CEDFS.selectFinal(res.lineups, cfg);
    var avgRoi = FINAL.reduce(function (a, l) { return a + l.roi; }, 0) / FINAL.length;
    var port = res.portfolio || {};
    $('summary').innerHTML =
      stat('Pool', res.nCand.toLocaleString()) +
      stat('Portfolio', FINAL.length) +
      stat('Best ROI', CECore.pct(res.lineups[0].roi)) +
      stat('Port ROI', CECore.pct(port.roi || avgRoi)) +
      stat('P(profit)', (port.profitProb || 0).toFixed(1) + '%') +
      stat('Top-1% bink', (port.bink || 0).toFixed(1) + '%') +
      stat('P10 return', CECore.pct(port.p10 || 0)) +
      stat('Sharpe', (port.sharpe || 0).toFixed(2)) +
      stat('Field own r', (res.fieldOwnCorr || 0).toFixed(2)) +
      stat('Sims', res.sims.toLocaleString()) +
      stat('Mock field', res.nField.toLocaleString());
    $('toolbar').style.display = 'flex';
    var show = res.lineups.slice(0, Math.min(res.lineups.length, 250));
    var html = '<p class="hint">Showing top ' + show.length + ' of ' + res.lineups.length + ' ranked candidates. Final portfolio below uses exposure and min-unique rules.</p>' +
      '<div class="tbl-scroll"><table><thead><tr>' +
      '<th>#</th><th>Lineup</th><th class="num">Salary</th><th class="num">Proj</th>' +
      '<th class="num">Sim Pts</th><th class="num">P50</th><th class="num">P90</th><th class="num">P99</th>' +
      '<th class="num">Own %</th><th class="num">Dups</th><th class="num">Sharpe</th>' +
      '<th class="num">ROI</th><th class="num">Cash %</th><th class="num">Top 10%</th><th class="num">Top 1%</th><th class="num">Win %</th>' +
      '</tr></thead><tbody>';
    show.forEach(function (l, i) {
      var names = l.players.map(function (p, ix) {
        var tag = cfg.showdown ? (ix === l.cpt ? 'CPT' : 'FLEX') : cfg.slots[ix];
        return '<span class="pos-tag">' + tag + '</span>' + (l.cpt === ix ? '★' : '') + p.name;
      }).join(' &nbsp;');
      html += '<tr><td class="num">' + (i + 1) + '</td>' +
        '<td style="white-space:normal;min-width:340px">' + names + '</td>' +
        '<td class="num">$' + l.sal.toLocaleString() + '</td>' +
        '<td class="num">' + l.proj.toFixed(1) + '</td>' +
        '<td class="num">' + l.simPts.toFixed(1) + '</td>' +
        '<td class="num">' + (l.p50 || 0).toFixed(1) + '</td>' +
        '<td class="num">' + (l.p90 || 0).toFixed(1) + '</td>' +
        '<td class="num">' + (l.p99 || 0).toFixed(1) + '</td>' +
        '<td class="num">' + l.own.toFixed(1) + '</td>' +
        '<td class="num">' + (l.dups || 0).toFixed(2) + '</td>' +
        '<td class="num">' + (l.sharpe || 0).toFixed(2) + '</td>' +
        '<td class="num ' + (l.roi >= 0 ? 'roi-pos' : 'roi-neg') + '">' + CECore.pct(l.roi) + '</td>' +
        '<td class="num">' + l.cash.toFixed(1) + '</td>' +
        '<td class="num">' + l.top10.toFixed(1) + '</td>' +
        '<td class="num">' + l.top1.toFixed(2) + '</td>' +
        '<td class="num">' + l.win.toFixed(2) + '</td></tr>';
    });
    html += '</tbody></table></div>';
    html += '<h2 style="margin-top:16px">Selected portfolio</h2><div class="tbl-scroll short"><table><thead><tr><th>#</th><th>Lineup</th><th class="num">ROI</th><th class="num">Cash %</th><th class="num">Sharpe</th></tr></thead><tbody>';
    FINAL.forEach(function (l, i) {
      var names = l.players.map(function (p) { return p.name; }).join(', ');
      html += '<tr><td>' + (i + 1) + '</td><td style="white-space:normal">' + names + '</td><td class="num">' + CECore.pct(l.roi) + '</td><td class="num">' + l.cash.toFixed(1) + '</td><td class="num">' + (l.sharpe || 0).toFixed(2) + '</td></tr>';
    });
    html += '</tbody></table></div>';
    $('resultArea').innerHTML = html;

    var exp = CEDFS.exposureSummary(FINAL, POOL);
    var eh = '<h2 style="margin-top:16px">Exposure & leverage</h2><div class="tbl-scroll short"><table><thead><tr>' +
      '<th>Player</th><th>Team</th><th class="num">Own %</th><th class="num">Exposure %</th><th class="num">Leverage</th></tr></thead><tbody>';
    exp.forEach(function (r) {
      eh += '<tr><td>' + r.name + '</td><td>' + r.team + '</td><td class="num">' + r.own.toFixed(1) +
        '</td><td class="num">' + r.exposure.toFixed(1) + '</td><td class="num ' + (r.leverage >= 0 ? 'roi-pos' : 'roi-neg') + '">' +
        (r.leverage >= 0 ? '+' : '') + r.leverage.toFixed(1) + '</td></tr>';
    });
    eh += '</tbody></table></div>';
    $('exposureArea').innerHTML = eh;
    window.__expRows = exp;
  }

  function bindDrop() {
    var drop = $('dropZone');
    ;['dragenter', 'dragover'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('drag'); });
    });
    ;['dragleave', 'drop'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('drag'); });
    });
    drop.addEventListener('drop', function (e) {
      var f = e.dataTransfer.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () { $('csvInput').value = r.result; doParse(r.result); };
      r.readAsText(f);
    });
    drop.addEventListener('click', function () { $('fileInput').click(); });
  }

  function init() {
    CENav.mount('dfs');
    var pills = $('sportPills');
    CERosters.SPORTS.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = s; b.setAttribute('data-sport', s);
      if (s === 'NBA') b.classList.add('on');
      b.onclick = function () {
        $('sport').value = s;
        pills.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
        applySportDefaults();
      };
      pills.appendChild(b);
    });
    var presets = $('presetGrid');
    Object.keys(CERosters.CONTEST_PRESETS).forEach(function (id) {
      var p = CERosters.CONTEST_PRESETS[id];
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'preset'; b.setAttribute('data-id', id);
      b.innerHTML = '<span class="t">' + p.label + '</span><span class="d">' + p.hint + '</span>';
      b.onclick = function () { applyPreset(id); };
      presets.appendChild(b);
    });
    applyPreset('max20');
    $('numCands').onchange = function () { $('customCands').value = ''; };
    applySportDefaults();
    bindDrop();
    renderGroups();

    $('fileInput').addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return;
      var r = new FileReader(); r.onload = function () { $('csvInput').value = r.result; doParse(r.result); }; r.readAsText(f);
    });
    $('parseBtn').onclick = function () { doParse($('csvInput').value); };
    $('loadSample').onclick = function () {
      var sport = currentSport();
      var csv = isShowdown() ? CESamples.sampleShowdownCSV() : CESamples.sampleCSV(sport);
      $('csvInput').value = csv; doParse(csv);
    };
    $('quickRun').onclick = function () {
      $('loadSample').click();
      setTimeout(function () { $('runBtn').click(); }, 50);
    };
    $('fadeFirst3').onclick = function () {
      document.querySelectorAll('.fadeGame').forEach(function (cb, i) { cb.checked = i < 3; cb.dispatchEvent(new Event('change')); });
      setStatus('Faded the first 3 listed games. Confirm those are the earliest starts.');
    };
    $('poolSearch').oninput = renderPoolTable;
    $('poolTeam').onchange = renderPoolTable;
    $('poolPos').onchange = renderPoolTable;
    $('addGroup').onclick = function () {
      var type = $('groupType').value;
      var names = ($('groupPlayers').value || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      if (type === 'pair') {
        if (names.length < 2) { setStatus('Pair rules need two player names.'); return; }
        GROUPS.push({ type: 'pair', a: names[0], b: names[1], label: 'If ' + names[0] + ' then ' + names[1] });
      } else {
        var n = CECore.int($('groupN').value, 2);
        if (!names.length) { setStatus('Add player names for the group.'); return; }
        GROUPS.push({ type: type, n: n, players: names, label: (type === 'max' ? 'At most ' : 'At least ') + n + ' from [' + names.join(', ') + ']' });
      }
      renderGroups();
    };
    $('runBtn').onclick = function () {
      var cfg = readConfig();
      CFG = cfg;
      if (cfg.active.length < cfg.slots.length) {
        setStatus('Only ' + cfg.active.length + ' players left after filters — need at least ' + cfg.slots.length + '.');
        return;
      }
      $('runBtn').disabled = true;
      setStatus('Building lineups in a background worker…');
      setProgress(0.02);
      var t0 = performance.now();
      runWithWorker(cfg).then(function (res) {
        $('runBtn').disabled = false;
        if (res.error) { setStatus('Error: ' + res.error); return; }
        RESULTS = res;
        renderResults(res, cfg);
        setStatus('Done in ' + ((performance.now() - t0) / 1000).toFixed(1) + 's · ' + res.nCand + ' candidates × ' + res.sims.toLocaleString() + ' sims.');
        $('progress').classList.remove('on');
        if (cfg.faded.length) {
          $('playbookBanner').style.display = 'block';
          var labels = GAMES.filter(function (g) { return cfg.faded.indexOf(g.key) >= 0; }).map(function (g) { return g.label; });
          $('playbookBanner').innerHTML = '<b>PLAYBOOK ACTIVE.</b> Faded ' + cfg.faded.length + ' game(s): ' + labels.join(' · ') + '.';
        } else $('playbookBanner').style.display = 'none';
      }).catch(function (err) {
        $('runBtn').disabled = false;
        setStatus('Error: ' + err.message);
      });
    };
    $('dlUpload').onclick = function () {
      if (!FINAL.length || !CFG) return;
      CECore.download('courtedge_' + CFG.sport.toLowerCase() + '_upload.csv', CEDFS.exportUpload(FINAL, CFG, false));
    };
    $('dlIds').onclick = function () {
      if (!FINAL.length || !CFG) return;
      CECore.download('courtedge_' + CFG.sport.toLowerCase() + '_ids.csv', CEDFS.exportUpload(FINAL, CFG, true));
    };
    $('dlExposure').onclick = function () {
      if (!window.__expRows) return;
      CECore.download('courtedge_exposure.csv', CEDFS.exportExposure(window.__expRows));
    };
  }

  document.addEventListener('DOMContentLoaded', init);
})();
