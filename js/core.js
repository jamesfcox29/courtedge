(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CECore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function num(v, d) {
    var n = parseFloat(v);
    return isFinite(n) ? n : (d == null ? 0 : d);
  }
  function int(v, d) {
    var n = parseInt(v, 10);
    return isFinite(n) ? n : (d == null ? 0 : d);
  }
  function fmt(n, d) {
    if (!isFinite(n)) return '—';
    return Number(n).toFixed(d == null ? 1 : d);
  }
  function pct(n, d) {
    if (!isFinite(n)) return '—';
    return (n >= 0 ? '+' : '') + Number(n).toFixed(d == null ? 1 : d) + '%';
  }

  var _spare = null;
  var _rng = Math.random;
  var _seed = null;
  function setSeed(seed) {
    _spare = null;
    if (seed == null || seed === '' || seed === false) {
      _rng = Math.random;
      _seed = null;
      return null;
    }
    var s = (typeof seed === 'number' ? seed : parseInt(seed, 10)) >>> 0;
    if (!s) s = 1;
    _seed = s;
    _rng = function () {
      s |= 0;
      s = s + 0x6D2B79F5 | 0;
      var t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    return _seed;
  }
  function random() { return _rng(); }
  function randn() {
    if (_spare !== null) { var s = _spare; _spare = null; return s; }
    var u = 0, v = 0;
    while (u === 0) u = _rng();
    while (v === 0) v = _rng();
    var m = Math.sqrt(-2 * Math.log(u));
    _spare = m * Math.sin(2 * Math.PI * v);
    return m * Math.cos(2 * Math.PI * v);
  }
  function randnClip(lo, hi) {
    var z = randn();
    if (z < lo) z = lo;
    if (z > hi) z = hi;
    return z;
  }

  function splitCSVLine(line) {
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (q) {
        if (c === '"') {
          if (line[i + 1] === '"') { cur += '"'; i++; }
          else q = false;
        } else cur += c;
      } else {
        if (c === '"') q = true;
        else if (c === ',') { out.push(cur); cur = ''; }
        else cur += c;
      }
    }
    out.push(cur);
    return out;
  }

  function detectDelimiter(text) {
    var sample = String(text || '').split(/\r?\n/).slice(0, 12).join('\n');
    var tabs = (sample.match(/\t/g) || []).length;
    var commas = (sample.match(/,/g) || []).length;
    if (tabs >= 3 && tabs >= commas) return '\t';
    if (commas >= 2) return ',';
    if (/\s{2,}/.test(sample)) return 'spaces';
    return ',';
  }

  function splitTableLine(line, delim) {
    if (delim === '\t') return String(line).split('\t').map(function (c) { return c.trim(); });
    if (delim === 'spaces') return String(line).trim().split(/\s{2,}/).map(function (c) { return c.trim(); });
    return splitCSVLine(line).map(function (c) { return c.trim(); });
  }

  function parseCSVRows(text) {
    var parsed = parseTable(text, ',');
    return { headers: parsed.headers, rows: parsed.rows };
  }

  function parseTable(text, delim) {
    var d = delim || detectDelimiter(text);
    var lines = String(text || '').replace(/^\uFEFF/, '').replace(/\r/g, '').split('\n').filter(function (l) {
      return l.trim().length;
    });
    if (!lines.length) return { headers: [], rows: [], delimiter: d, rawLines: [] };
    var rows = lines.map(function (l) { return splitTableLine(l, d); });
    return { headers: rows[0], rows: rows.slice(1), delimiter: d, allRows: rows, rawLines: lines };
  }

  function normKey(s) {
    return String(s || '').replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function csvEscape(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function download(filename, text, mime) {
    if (typeof document === 'undefined') return;
    var blob = new Blob([text], { type: mime || 'text/csv' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }

  function median(arr) {
    if (!arr.length) return 0;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  function mean(arr) {
    if (!arr.length) return 0;
    var s = 0;
    for (var i = 0; i < arr.length; i++) s += arr[i];
    return s / arr.length;
  }

  function stdev(arr) {
    if (arr.length < 2) return 0;
    var m = mean(arr), s = 0;
    for (var i = 0; i < arr.length; i++) s += (arr[i] - m) * (arr[i] - m);
    return Math.sqrt(s / (arr.length - 1));
  }

  function quantile(arr, q) {
    if (!arr.length) return 0;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var pos = (a.length - 1) * q;
    var lo = Math.floor(pos), hi = Math.ceil(pos);
    if (lo === hi) return a[lo];
    return a[lo] * (hi - pos) + a[hi] * (pos - lo);
  }

  function americanToImplied(odds) {
    var o = num(odds, -110);
    if (o < 0) return (-o) / ((-o) + 100);
    return 100 / (o + 100);
  }

  function kellyFraction(p, odds) {
    var o = num(odds, -110);
    var b = o < 0 ? 100 / (-o) : o / 100;
    var q = 1 - p;
    var k = (b * p - q) / b;
    return k;
  }

  return {
    $: $,
    clamp: clamp,
    num: num,
    int: int,
    fmt: fmt,
    pct: pct,
    randn: randn,
    random: random,
    setSeed: setSeed,
    getSeed: function () { return _seed; },
    randnClip: randnClip,
    splitCSVLine: splitCSVLine,
    parseCSVRows: parseCSVRows,
    parseTable: parseTable,
    detectDelimiter: detectDelimiter,
    splitTableLine: splitTableLine,
    normKey: normKey,
    csvEscape: csvEscape,
    download: download,
    median: median,
    mean: mean,
    stdev: stdev,
    quantile: quantile,
    americanToImplied: americanToImplied,
    kellyFraction: kellyFraction
  };
});
