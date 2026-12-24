/* CourtEdge DFS Monte Carlo worker */
importScripts('core.js', 'rosters.js', 'dfs-engine.js');

self.onmessage = function (ev) {
  var msg = ev.data || {};
  if (msg.type !== 'run') return;
  var cfg = msg.cfg;
  CEDFS.runContest(cfg, function (p, label) {
    self.postMessage({ type: 'progress', progress: p, label: label });
  }).then(function (res) {
    if (res && res.error) self.postMessage({ type: 'error', error: res.error });
    else self.postMessage({ type: 'done', result: res });
  }).catch(function (err) {
    self.postMessage({ type: 'error', error: String(err && err.message ? err.message : err) });
  });
};
