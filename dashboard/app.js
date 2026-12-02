// Token Radar dashboard (radar-2). Reads window.RADAR, written beside this
// page by main.ts. No network: every byte shown is already in data.js.
(function () {
  'use strict';
  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('app');
  var state = { q: '', category: 'all', chain: 'all', tab: 'pre', sort: 'value', dir: -1, selected: null };

  function money(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function pct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function age(n) {
    if (n === null || n === undefined) return 'unknown';
    if (n >= 365) return (n / 365).toFixed(1) + 'y';
    return Math.round(n) + 'd';
  }
  function catFactor(c) {
    var s = (c || '').toLowerCase();
    if (s.indexOf('risk curator') >= 0 || s.indexOf('capital allocator') >= 0) return 1.06;
    if (s.indexOf('lending') >= 0 || s.indexOf('dex') >= 0 || s.indexOf('yield') >= 0 || s.indexOf('derivative') >= 0 || s.indexOf('rwa') >= 0) return 1.04;
    if (s.indexOf('bridge') >= 0) return 0.92;
    if (s.indexOf('liquid staking') >= 0 || s.indexOf('liquid restaking') >= 0 || s.indexOf('restaked') >= 0) return 0.94;
    return 1.0;
  }
  // The page recomputes a row from the snapshot figures and checks the number
  // board.json carries, so page and board are visibly the same arithmetic.
  function recompute(row) {
    var m = DATA.model;
    var g = Math.min(m.growth_cap, Math.max(m.growth_floor, row.change_7d === null ? 0 : row.change_7d));
    var gm = 1 + (g / 100) * m.growth_weight;
    var a = row.age_days === null ? m.unknown_age_days : row.age_days;
    var mm = m.maturity_floor + m.maturity_range * Math.sqrt(Math.min(Math.max(a, 0), m.maturity_days) / m.maturity_days);
    var bm = 1 + m.chain_weight * Math.min(Math.max((row.chains || []).length - 1, 0), m.chain_cap);
    return Math.max(1, Math.round(row.tvl_usd * m.base_multiple * gm * mm * bm * catFactor(row.category)));
  }
  function chainOf(p) { return p.chains && p.chains.length ? p.chains[0] : 'its main chain'; }
  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdFor(a) { if (a === null || a === undefined) return 45; if (a < 180) return 60; if (a < 365) return 45; return 30; }
  function actionFor(p, cap, chain) {
    var c = (p.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Lend $' + cap + ' of USDC through ' + p.name + ' on ' + chain + ' and leave the position earning.';
    if (c.indexOf('dex') >= 0) return 'Add $' + cap + ' of liquidity to a main pool of ' + p.name + ' on ' + chain + ' and keep the position open.';
    if (c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Deposit $' + cap + ' of USDC into a vault of ' + p.name + ' on ' + chain + ' and hold the vault shares.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + cap + ' of USDC to ' + chain + ' through ' + p.name + ' and put the bridged funds to work in its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Stake $' + cap + ' of the staking asset of ' + chain + ' through ' + p.name + ' and keep the receipt.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + cap + ' of USDC as margin on ' + p.name + ' and open one small hedged trade.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + cap + ' and take one position on a ' + p.name + ' market that settles within the week.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('risk') >= 0) return 'Deposit $' + cap + ' of USDC into a ' + p.name + ' vault on ' + chain + ' and hold the vault shares.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + cap + ' of the stable asset through ' + p.name + ' on ' + chain + '.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + cap + ' of the tokenised yield asset ' + p.name + ' issues on ' + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + cap + ' of cover from ' + p.name + ' on ' + chain + ' and keep the policy active.';
    return 'Deposit $' + cap + ' of USDC into ' + p.name + ' on ' + chain + ' and use its main feature once.';
  }
  function farmSteps(p) {
    var chain = chainOf(p), cap = capitalFor(p), hold = holdFor(p.age_days);
    return [
      { a: 'Open a fresh wallet for this farm only, fund it with $' + cap + ' of USDC on ' + chain + ', and keep its seed phrase offline.', c: 'Cost: about $2 of gas to fund it. Time: 10 minutes to set up.' },
      { a: actionFor(p, cap, chain), c: 'Cost: $' + cap + ' of capital and about $' + (cap >= 150 ? 8 : 4) + ' of gas. Time: 15 minutes to open the position.' },
      { a: 'Return once a week and do one real action, such as adding a little capital, swapping, voting, or claiming rewards, so the wallet stays active.', c: 'Cost: about $2 of gas a week. Time: 10 minutes a week.' },
      { a: 'Hold the position for at least ' + hold + ' days and check the protocol\u2019s own rewards page each week for points or quests it publishes.', c: 'Cost: the $' + cap + ' stays in the position. Time: ' + hold + ' days.' },
      { a: 'When you leave, unwind in small steps and withdraw to the same wallet, and never click a claim link from a message or an ad, only the link the protocol itself publishes.', c: 'Cost: about $3 of gas to exit. Time: 15 minutes to unwind.' }
    ];
  }

  function h(tag, attrs) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'cls') n.className = attrs[k];
      else if (k === 'txt') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var ch = arguments[i];
      if (ch === null || ch === undefined) continue;
      if (Array.isArray(ch)) ch.forEach(function (c) { if (c) n.appendChild(c); });
      else if (typeof ch === 'string') n.appendChild(document.createTextNode(ch));
      else n.appendChild(ch);
    }
    return n;
  }
  function readHash() {
    try {
      var p = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      if (p.get('q')) state.q = p.get('q');
      if (p.get('category')) state.category = p.get('category');
      if (p.get('chain')) state.chain = p.get('chain');
      if (p.get('p')) state.selected = p.get('p');
      if (p.get('tab')) state.tab = p.get('tab');
    } catch (e) { /* file URLs may not parse a hash the same way; defaults stand */ }
  }
  function writeHash() {
    try {
      var p = new URLSearchParams();
      if (state.q) p.set('q', state.q);
      if (state.category !== 'all') p.set('category', state.category);
      if (state.chain !== 'all') p.set('chain', state.chain);
      if (state.tab !== 'pre') p.set('tab', state.tab);
      if (state.selected) p.set('p', state.selected);
      var s = p.toString();
      window.history.replaceState(null, '', s ? '#' + s : window.location.pathname);
    } catch (e) { /* ignore: hash state is a convenience, not the data */ }
  }
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (!q) return true;
      return [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }
  function sorted(list) {
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (state.sort === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (state.sort === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (state.sort === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (state.sort === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : 1;
    });
  }
  function uniq(list, key) {
    var seen = {}, out = [];
    list.forEach(function (r) { (key === 'chain' ? (r.chains || []) : [r.category || 'Other']).forEach(function (v) { if (!seen[v]) { seen[v] = 1; out.push(v); } }); });
    return out.sort();
  }
  function sortBtn(key, label) {
    return h('th', { scope: 'col' }, h('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = key === 'name' ? 1 : -1; } render(); } }, label, state.sort === key ? h('span', { 'aria-hidden': 'true', txt: state.dir < 0 ? ' \u25bc' : ' \u25b2' }) : null));
  }
  function mast() {
    return h('div', { cls: 'mast' },
      h('div', { cls: 'logo' }, h('i', {}), 'TOKEN RADAR'),
      h('div', { cls: 'mast-meta' }, h('span', { txt: 'Snapshot ' + DATA.as_of }), h('span', { txt: 'Model ' + DATA.model_version }), h('span', { txt: DATA.board_size + ' protocols ranked' })));
  }
  function hero() {
    return h('div', { cls: 'hero' },
      h('div', null,
        h('h1', { txt: 'Which pre-token protocol is worth farming next?' }),
        h('p', { txt: 'The watchlist is the floor: every protocol with at least $' + Math.round(DATA.floor_usd / 1e6) + 'M of TVL that records no token. The early radar adds ' + DATA.early_size + ' pre-token protocols below that floor. Implied value is a model of what a launch could be worth, not a promise and not a price.' })),
      h('div', { cls: 'stats' },
        h('div', { cls: 'stat' }, h('span', { txt: 'Watchlist covered' }), h('b', { txt: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        h('div', { cls: 'stat' }, h('span', { txt: 'Pre-token rows' }), h('b', { txt: String(DATA.board_size) })),
        h('div', { cls: 'stat' }, h('span', { txt: 'Early rows below floor' }), h('b', { txt: String(DATA.early_size) })),
        h('div', { cls: 'stat' }, h('span', { txt: 'Live-token set aside' }), h('b', { txt: String(DATA.live_size) }))));
  }
  function controls() {
    var cats = uniq(DATA.rows, 'category');
    var chains = uniq(DATA.rows, 'chain');
    var search = h('input', { type: 'search', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var cat = h('select', { 'aria-label': 'Filter by category' },
      h('option', { value: 'all', txt: 'All categories' }),
      cats.map(function (c) { return h('option', { value: c, txt: c, selected: c === state.category ? 'selected' : null }); }));
    cat.addEventListener('change', function () { state.category = cat.value; writeHash(); render(); });
    var chn = h('select', { 'aria-label': 'Filter by chain' },
      h('option', { value: 'all', txt: 'All chains' }),
      chains.map(function (c) { return h('option', { value: c, txt: c, selected: c === state.chain ? 'selected' : null }); }));
    chn.addEventListener('change', function () { state.chain = chn.value; writeHash(); render(); });
    var pre = h('button', { type: 'button', 'aria-pressed': state.tab === 'pre' ? 'true' : 'false', txt: 'Pre-token', onclick: function () { state.tab = 'pre'; render(); } });
    var liv = h('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', txt: 'Live token', onclick: function () { state.tab = 'live'; render(); } });
    return h('div', { cls: 'bar' },
      h('div', { cls: 'field' }, h('label', { txt: 'Search' }), search),
      h('div', { cls: 'field' }, h('label', { txt: 'Category' }), cat),
      h('div', { cls: 'field' }, h('label', { txt: 'Chain' }), chn),
      h('div', { cls: 'field' }, h('label', { txt: 'Token status' }), h('div', { cls: 'seg' }, pre, liv)),
      h('span', { cls: 'count', txt: state.tab === 'pre' ? filtered().length + ' of ' + DATA.board_size + ' rows shown' : DATA.live.length + ' live-token protocols' }));
  }
  function boardTable() {
    var list = sorted(filtered());
    if (!list.length) return h('div', { cls: 'card' }, h('div', { cls: 'empty' },
      h('h2', { txt: 'No protocol matches that filter' }),
      h('p', { txt: 'Clear the search or pick another category or chain to see the board again.' }),
      h('button', { cls: 'btn go', type: 'button', txt: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; writeHash(); render(); } })));
    var max = DATA.rows[0].implied_value_usd || 1;
    var tb = h('tbody');
    list.forEach(function (r) {
      var g = r.change_7d === null ? 'n/a' : pct(r.change_7d);
      var gc = r.change_7d === null ? '' : r.change_7d >= 0 ? 'up' : 'down';
      var dot = h('span', { cls: 'rankdot' + (r.rank <= 3 ? ' gold' : ''), txt: String(r.rank) });
      var tr = h('tr', {
        cls: state.selected === r.slug ? 'sel' : null, tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        h('td', { cls: 'num' }, dot),
        h('td', null, h('div', { cls: 'who' }, h('b', { txt: r.name }), h('span', { txt: (r.category || 'Other') + ' \u00b7 ' + (r.chains && r.chains.length ? r.chains.slice(0, 3).join(', ') : 'one chain') }))),
        h('td', { cls: 'num', txt: money(r.tvl_usd) }),
        h('td', { cls: 'num ' + gc, txt: g }),
        h('td', { cls: 'num', txt: age(r.age_days) }),
        h('td', null, h('div', { cls: 'meter' }, h('span', { cls: 'track' }, h('i', { style: 'width:' + Math.max(3, Math.round(r.implied_value_usd / max * 100)) + '%' })), h('span', { cls: 'num', txt: money(r.implied_value_usd) }))),
        h('td', null, h('span', { cls: 'tag', txt: 'records no token' })));
      tb.appendChild(tr);
    });
    return h('div', { cls: 'card' }, h('div', { cls: 'scroll' }, h('table', null,
      h('caption', { txt: 'Pre-token protocols, strongest implied value first. Select a row for its model and farm plan.' }),
      h('thead', null, h('tr', null, sortBtn('value', 'Rank'), sortBtn('name', 'Protocol'), sortBtn('tvl', 'TVL'), sortBtn('growth', '7d'), sortBtn('age', 'Age'), sortBtn('value', 'Implied value'), h('th', { scope: 'col', txt: 'Token' }))),
      tb)));
  }
  function liveTable() {
    var tb = h('tbody');
    DATA.live.forEach(function (r) {
      tb.appendChild(h('tr', null,
        h('td', null, h('span', { cls: 'tag live', txt: 'live' })),
        h('td', null, h('div', { cls: 'who' }, h('b', { txt: r.name }), h('span', { txt: (r.category || 'Other') + ' \u00b7 ' + (r.chains && r.chains.length ? r.chains.slice(0, 3).join(', ') : 'one chain') }))),
        h('td', { cls: 'num', txt: money(r.tvl_usd) }),
        h('td', { cls: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'up' : 'down'), txt: pct(r.change_7d) }),
        h('td', { cls: 'num', txt: money(r.mcap_usd) }),
        h('td', null, h('span', { cls: 'tag live', txt: 'already trades' }))));
    });
    return h('div', { cls: 'card' }, h('div', { cls: 'scroll' }, h('table', null,
      h('caption', { txt: 'These protocols already trade, so their market cap is a fact, not a model. They are set aside from the pre-token ranking.' }),
      h('thead', null, h('tr', null, h('th', { scope: 'col', txt: 'Status' }), h('th', { scope: 'col', txt: 'Protocol' }), h('th', { scope: 'col', txt: 'TVL' }), h('th', { scope: 'col', txt: '7d' }), h('th', { scope: 'col', txt: 'Market cap' }), h('th', { scope: 'col', txt: 'Token' }))),
      tb)));
  }
  function modelNote() {
    var m = DATA.model;
    return h('section', { cls: 'card note' },
      h('h2', { txt: 'How implied value is computed' }),
      h('p', null, 'One function scores every protocol, from the snapshot figures alone. No name is special-cased and no row is hand-picked.'),
      h('p', null, h('code', { txt: 'implied = round( tvl x ' + m.base_multiple + ' x growth x maturity x breadth x category )' })),
      h('ul', null,
        h('li', { txt: 'Growth: 1 + clamp(change_7d, ' + m.growth_floor + ', ' + m.growth_cap + ') / 100 x ' + m.growth_weight + '.' }),
        h('li', { txt: 'Maturity: ' + m.maturity_floor + ' + ' + m.maturity_range + ' x sqrt(min(age_days, ' + m.maturity_days + ') / ' + m.maturity_days + '), where age is the time since first listing; unknown age uses ' + m.unknown_age_days + ' days.' }),
        h('li', { txt: 'Breadth: 1 + ' + m.chain_weight + ' per extra chain, up to ' + m.chain_cap + ' extra chains.' }),
        h('li', { txt: 'Category: 1.06 for risk curators and capital allocators, 1.04 for lending, exchanges, yield, derivatives and real-world assets, 0.94 for liquid staking and restaking, 0.92 for bridges, 1.00 otherwise.' }),
        h('li', { txt: 'Wrapped, staked and bridged categories below the floor are included but counted lower by the category factor; the watchlist itself is always covered in full.' })));
  }
  var sheet = h('dialog', { cls: 'sheet', id: 'sheet', 'aria-labelledby': 'sheet-title' });
  sheet.addEventListener('close', function () { state.selected = null; writeHash(); });
  function openDetail(slug) {
    var row = null;
    DATA.rows.forEach(function (r) { if (r.slug === slug) row = r; });
    if (!row) return;
    state.selected = slug; writeHash();
    sheet.textContent = '';
    var steps = farmSteps(row);
    var again = recompute(row);
    sheet.appendChild(h('div', { cls: 'sheet-head' },
      h('div', null,
        h('span', { cls: 'kicker', txt: 'RANK ' + row.rank + ' OF ' + DATA.board_size + ' \u00b7 ' + (row.category || 'OTHER').toUpperCase() }),
        h('h2', { id: 'sheet-title', txt: row.name }),
        h('p', { cls: 'sub', txt: (row.chains || []).join(', ') || 'One chain' })),
      h('button', { cls: 'x', type: 'button', 'aria-label': 'Close details', txt: 'Close', onclick: function () { sheet.close(); } })));
    sheet.appendChild(h('div', { cls: 'sec' },
      h('h3', { txt: 'Implied value' }),
      h('div', { cls: 'grid2' },
        h('div', null, h('span', { txt: 'TVL' }), h('b', { txt: money(row.tvl_usd) })),
        h('div', null, h('span', { txt: 'Seven-day growth' }), h('b', { txt: pct(row.change_7d) })),
        h('div', null, h('span', { txt: 'Age, records no token' }), h('b', { txt: age(row.age_days) })),
        h('div', null, h('span', { txt: 'Chains' }), h('b', { txt: String((row.chains || []).length) })),
        h('div', null, h('span', { txt: 'Growth multiplier' }), h('b', { txt: String(row.growth_multiplier) })),
        h('div', null, h('span', { txt: 'Maturity multiplier' }), h('b', { txt: String(row.maturity_multiplier) })),
        h('div', null, h('span', { txt: 'Breadth multiplier' }), h('b', { txt: String(row.breadth_multiplier) })),
        h('div', null, h('span', { txt: 'Category multiplier' }), h('b', { txt: String(row.category_multiplier) })),
        h('div', null, h('span', { txt: 'Implied value' }), h('b', { txt: money(row.implied_value_usd) }))),
      h('p', { cls: 'warn', txt: 'The page recomputes this row as ' + money(again) + (again === row.implied_value_usd ? ', the same number the board carries.' : ', which differs from the board: the data would be stale.') + ' An estimate, not a price. "Records no token" is what the snapshot says, never proof that a token does not exist.' })));
    sheet.appendChild(h('div', { cls: 'sec' },
      h('h3', { txt: 'Farm plan' }),
      h('ol', { cls: 'steps' }, steps.map(function (s) { return h('li', null, h('b', { txt: s.a }), h('span', { cls: 'cost', txt: s.c })); }))));
    if (typeof sheet.showModal === 'function') { if (!sheet.open) sheet.showModal(); }
    else sheet.setAttribute('open', '');
  }
  function render() {
    app.textContent = '';
    var shell = h('div', { cls: 'wrap' });
    shell.appendChild(mast());
    shell.appendChild(hero());
    shell.appendChild(controls());
    shell.appendChild(state.tab === 'pre' ? boardTable() : liveTable());
    if (state.tab === 'pre') shell.appendChild(modelNote());
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!sheet.isConnected) app.appendChild(sheet);
    if (state.selected) openDetail(state.selected);
  }
  readHash();
  render();
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet.open) sheet.close(); });
})();
