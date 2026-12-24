(function () {
  'use strict';
  function pathPrefix() {
    var p = location.pathname || '';
    if (p.indexOf('/labs/') >= 0) return '..';
    return '.';
  }
  window.CENav = {
    mount: function (active) {
      var el = document.getElementById('topnav');
      if (!el) return;
      var pre = pathPrefix();
      el.innerHTML =
        '<a class="brand" href="' + pre + '/index.html"><span class="mark">◆</span> CourtEdge</a>' +
        '<nav class="navlinks">' +
          '<a href="' + pre + '/index.html"' + (active === 'hub' ? ' class="active"' : '') + '>Hub</a>' +
          '<a href="' + pre + '/labs/dfs-simulator.html"' + (active === 'dfs' ? ' class="active"' : '') + '>DFS Simulator</a>' +
          '<a href="' + pre + '/labs/college-totals.html"' + (active === 'totals' ? ' class="active"' : '') + '>College Totals</a>' +
          '<a href="' + pre + '/labs/tests.html"' + (active === 'tests' ? ' class="active"' : '') + '>Checks</a>' +
        '</nav>';
    }
  };
})();
