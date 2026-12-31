/* 数据台账页：KPI / 趋势面积图 / 分类环图 / 热度排行 / 24h 热力 / 明细表 / 分享台账 / 实时动态
   作者：CC杰 — 零依赖手写 SVG，配色经 dataviz 校验（深/浅双主题 CSS 变量） */
(function () {
  'use strict';
  var doc = document;
  var XL = window.XL, S = window.XLStats;
  var $ = XL.$, $all = XL.$all;
  var ARTICLES = window.__ARTICLES__ || [];
  var CATS = window.__CATS__ || [];
  var ART = {};
  ARTICLES.forEach(function (a) { ART[a.id] = a; });
  // 环图顺序：violet→orange→blue→aqua（相邻色对已过色盲校验；尾首 aqua↔violet 同样通过）
  var DONUT_ORDER = ['认知与成长', '深度调查', 'AI 与科技', '工程与实践', '商业与宏观', '科学与人文'];
  var CAT_COLOR = {};
  ARTICLES.forEach(function (a) { CAT_COLOR[a.cat] = a.color || '#338ced'; });
  CATS.forEach(function (c) { if (!CAT_COLOR[c.name]) CAT_COLOR[c.name] = c.color; });

  var state = { snap: null, range: '14', sortKey: 'views', sortDir: -1, trendTable: false };
  var CH_META = {
    link: { name: '复制链接', color: 'var(--viz-blue)' },
    pyq: { name: '朋友圈文案', color: 'var(--viz-aqua)' },
    qr: { name: '保存二维码', color: 'var(--viz-orange)' },
    native: { name: '系统分享', color: 'var(--viz-violet)' },
    wx: { name: '微信卡片', color: '#0aac23' },
    other: { name: '其他', color: '#8a90a8' }
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function n0(n) { return (+n || 0).toLocaleString('en-US'); }
  function artTitle(id) { return (ART[id] || {}).title || (id ? ('文章 ' + id) : '首页'); }
  function artCat(id) { return (ART[id] || {}).cat || ''; }
  function artColor(id) { return (ART[id] || {}).color || '#8a90a8'; }
  function artUrl(id) { return (ART[id] || {}).url || ('article/' + id + '.html'); }
  function fmtSecs(s) {
    s = Math.round(+s || 0);
    if (s <= 0) return '—';
    if (s < 60) return s + ' 秒';
    var m = Math.floor(s / 60), r = s % 60;
    if (m < 60) return m + ' 分' + (r ? ' ' + r + ' 秒' : '');
    return Math.floor(m / 60) + ' 时 ' + (m % 60) + ' 分';
  }
  function fmtAgo(ts) {
    if (!ts) return '—';
    var d = Date.now() / 1000 - ts;
    if (d < 0) d = 0;
    if (d < 60) return '刚刚';
    if (d < 3600) return Math.floor(d / 60) + ' 分钟前';
    if (d < 86400) return Math.floor(d / 3600) + ' 小时前';
    if (d < 86400 * 30) return Math.floor(d / 86400) + ' 天前';
    var dt = new Date(ts * 1000);
    return (dt.getMonth() + 1) + '-' + ('0' + dt.getDate()).slice(-2);
  }
  function clock(ts) { var d = new Date((ts || Date.now() / 1000) * 1000); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (x) { return ('0' + x).slice(-2); }).join(':'); }
  function niceStep(x) {
    if (x <= 0) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(x)));
    var f = x / p;
    var nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return nf * p;
  }
  function niceScale(maxV) {
    // 计数型数据：步长至少为 1，避免出现 0.5 人这种刻度
    var step = Math.max(1, niceStep(Math.max(1, maxV) / 5));
    return { step: step, max: step * 5, n: 5 };
  }
  function fmtTick(v) { return (v % 1 === 0) ? n0(v) : (Math.round(v * 10) / 10).toString(); }

  // ---------------- 共享 tooltip ----------------
  var tipEl = null;
  function tip() {
    if (!tipEl) { tipEl = doc.createElement('div'); tipEl.className = 'viz-tip'; tipEl.id = 'vizTip'; doc.body.appendChild(tipEl); }
    return tipEl;
  }
  function showTip(html, x, y) {
    var t = tip();
    t.innerHTML = html;
    var w = t.offsetWidth || 160;
    var px = Math.max(w / 2 + 8, Math.min(window.innerWidth - w / 2 - 8, x));
    t.style.left = px + 'px';
    t.style.top = Math.max(80, y) + 'px';
    t.classList.add('show');
  }
  function hideTip() { if (tipEl) tipEl.classList.remove('show'); }
  function tipRow(color, key, val) {
    return '<div class="tt-r"><span class="tt-k"><i style="background:' + color + '"></i>' + esc(key) + '</span><b>' + esc(val) + '</b></div>';
  }
  function tipHead(txt) { return '<div class="tt-h">' + esc(txt) + '</div>'; }

  // ---------------- KPI ----------------
  function numEl(el, to, fmtFn) {
    var from = +(el.dataset.v || 0);
    el.dataset.v = to;
    if (from === to) { el.textContent = fmtFn(to); return; }
    var t0 = performance.now(), dur = 600;
    function step(now) {
      var k = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmtFn(Math.round(from + (to - from) * e));
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function kpi(label, dotColor, value, sub, opts) {
    opts = opts || {};
    return '<div class="kpi' + (opts.hero ? ' hero-kpi' : '') + '" style="--k-glow:' + (opts.glow || 'rgba(51,140,237,.22)') + '">' +
      '<div class="k-label">' + (dotColor ? '<span class="k-dot" style="background:' + dotColor + '"></span>' : '') + esc(label) + '</div>' +
      '<div class="k-val" data-kpi="' + esc(opts.key || '') + '">' + esc(value) + '</div>' +
      '<div class="k-sub">' + esc(sub) + '</div></div>';
  }
  function renderKpi(s) {
    var t = s.totals, td = s.today;
    var html = '';
    html += kpi('总浏览量 PV', 'var(--viz-blue)', n0(t.pv), '今日 +' + n0(td.pv) + ' · 独立访客 ' + n0(td.uv), { hero: true, key: 'pv', glow: 'rgba(51,140,237,.3)' });
    html += kpi('独立访客 UV', 'var(--viz-violet)', n0(t.uv), '今日 +' + n0(td.uv) + ' 位', { key: 'uv', glow: 'rgba(152,135,239,.26)' });
    html += kpi('分享次数', 'var(--viz-orange)', n0(t.shares), '今日 +' + n0(td.shares) + ' 次', { key: 'shares', glow: 'rgba(231,102,36,.24)' });
    html += kpi('读完次数', 'var(--viz-aqua)', n0(t.completes), '读完 = 进度 ≥ 90% · 平均进度 ' + (t.avg_pct || 0) + '%', { key: 'completes', glow: 'rgba(0,168,136,.24)' });
    html += kpi('平均阅读时长', 'var(--viz-violet)', fmtSecs(t.avg_secs), '有效样本 ' + n0(t.read_n) + ' 次', { key: 'secs' });
    html += kpi('收藏数', '#8a90a8', n0(t.favs), '文章页 ★ 按钮累计', { key: 'favs' });
    html += kpi((s.mode === 'server' ? '当前在线' : '本机台账'), '#22c55e', n0(s.online || 0), (s.mode === 'server' ? '近 120 秒有活动的访客' : '离线/静态模式 · 仅本机数据'), { key: 'online', glow: 'rgba(34,197,94,.22)' });
    $('#kpiGrid').innerHTML = html;
  }

  // ---------------- 趋势图（面积 + 双系列折线，单轴，十字准星） ----------------
  var trendFocus = null;
  function renderTrend() {
    var s = state.snap; var box = $('#trendChart');
    if (!s) return;
    var all = s.daily || [];
    var days = state.range === 'all' ? all : all.slice(-parseInt(state.range, 10));
    $('#trendLegend').innerHTML =
      '<span class="lg-item"><i class="lg-line" style="background:var(--viz-blue)"></i>浏览 PV</span>' +
      '<span class="lg-item"><i class="lg-line" style="background:var(--viz-orange)"></i>独立访客 UV</span>';
    if (!days.length) {
      box.innerHTML = '<div class="viz-empty">暂无访问数据。<br>打开首页或任意文章后，这里会按天累计浏览与访客。</div>';
      return;
    }
    var W = Math.max(320, box.clientWidth || 600), H = 248;
    var L = 46, R = 62, T = 16, B = 30;
    var pw = W - L - R, ph = H - T - B;
    var maxV = Math.max.apply(null, days.map(function (d) { return Math.max(d.pv || 0, d.uv || 0); }).concat([1]));
    var sc = niceScale(maxV * 1.05), yMax = sc.max, nT = sc.n;
    var n = days.length;
    var X = function (i) { return n === 1 ? L + pw / 2 : L + (i / (n - 1)) * pw; };
    var Y = function (v) { return T + (1 - v / yMax) * ph; };
    var svg = [];
    svg.push('<svg class="viz-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="访问趋势：每日浏览与独立访客">');
    svg.push('<defs><linearGradient id="pvFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--viz-blue);stop-opacity:.26"/><stop offset="1" style="stop-color:var(--viz-blue);stop-opacity:.02"/></linearGradient></defs>');
    // 网格与 Y 轴刻度（整齐步长）
    for (var k = 0; k <= nT; k++) {
      var yv = sc.step * k, yy = Y(yv);
      svg.push('<line x1="' + L + '" y1="' + yy + '" x2="' + (L + pw) + '" y2="' + yy + '" stroke="' + (k === 0 ? 'var(--viz-axis)' : 'var(--viz-grid)') + '" stroke-width="1"/>');
      svg.push('<text x="' + (L - 8) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" font-family="Consolas,monospace" style="fill:var(--text-3)">' + esc(fmtTick(yv)) + '</text>');
    }
    // X 轴标签（≤7 个）
    var stepX = Math.max(1, Math.ceil(n / 7));
    for (var i = 0; i < n; i++) {
      if (i % stepX === 0 || i === n - 1) {
        var lb = days[i].d.slice(5);
        svg.push('<text x="' + X(i) + '" y="' + (H - 8) + '" text-anchor="' + (i === n - 1 && n > 1 ? 'end' : 'middle') + '" font-size="10.5" font-family="Consolas,monospace" style="fill:var(--text-3)">' + esc(lb) + '</text>');
      }
    }
    // PV 面积 + 线
    var pPath = '', aPath = '';
    days.forEach(function (d, idx) {
      var x = X(idx), y = Y(d.pv || 0);
      pPath += (idx ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
      aPath += (idx ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
    });
    if (n > 1) svg.push('<path d="' + aPath + 'L' + X(n - 1).toFixed(1) + ' ' + (T + ph) + ' L' + X(0).toFixed(1) + ' ' + (T + ph) + ' Z" fill="url(#pvFill)"/>');
    if (n > 1) svg.push('<path d="' + pPath + '" fill="none" stroke="var(--viz-blue)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>');
    // UV 线
    var uPath = '';
    days.forEach(function (d, idx) {
      uPath += (idx ? 'L' : 'M') + X(idx).toFixed(1) + ' ' + Y(d.uv || 0).toFixed(1) + ' ';
    });
    if (n > 1) svg.push('<path d="' + uPath + '" fill="none" stroke="var(--viz-orange)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="0"/>');
    // 末端点 + 末端直接标注（数值在前，冲突时上下错开）
    var last = days[n - 1], lx = X(n - 1), lyP = Y(last.pv || 0), lyU = Y(last.uv || 0);
    svg.push('<circle cx="' + lx + '" cy="' + lyP + '" r="4" fill="var(--viz-blue)" stroke="var(--bg-2)" stroke-width="2"/>');
    svg.push('<circle cx="' + lx + '" cy="' + lyU + '" r="4" fill="var(--viz-orange)" stroke="var(--bg-2)" stroke-width="2"/>');
    var collide = Math.abs(lyP - lyU) < 13;
    var pLabelY = collide && lyP <= lyU ? lyP - 8 : lyP + 4;
    var uLabelY = collide && lyU > lyP ? lyU + 12 : lyU + 4;
    if (collide && lyU < lyP) { uLabelY = lyU - 8; pLabelY = lyP + 4; }
    svg.push('<text x="' + (lx + 9) + '" y="' + pLabelY + '" font-size="11" font-weight="700" font-family="Consolas,monospace" style="fill:var(--text-2)">' + esc(n0(last.pv || 0)) + '</text>');
    svg.push('<text x="' + (lx + 9) + '" y="' + uLabelY + '" font-size="11" font-weight="700" font-family="Consolas,monospace" style="fill:var(--text-2)">' + esc(n0(last.uv || 0)) + '</text>');
    // 交互层
    svg.push('<g id="trendFocus"></g>');
    svg.push('<line id="trendCross" x1="0" x2="0" y1="' + T + '" y2="' + (T + ph) + '" stroke="var(--text-3)" stroke-width="1" opacity="0"/>');
    svg.push('<rect id="trendHit" x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" fill="transparent" style="cursor:crosshair"/>');
    svg.push('</svg>');
    var tableHtml = '';
    if (state.trendTable) {
      tableHtml = '<div class="ledger-table-wrap" style="margin-top:10px"><table class="ledger" style="min-width:360px"><thead><tr><th>日期</th><th class="num">浏览 PV</th><th class="num">独立访客 UV</th><th class="num">分享</th><th class="num">读完</th></tr></thead><tbody>' +
        days.slice().reverse().map(function (d) { return '<tr><td>' + esc(d.d) + '</td><td class="num">' + n0(d.pv) + '</td><td class="num">' + n0(d.uv) + '</td><td class="num">' + n0(d.shares) + '</td><td class="num">' + n0(d.completes) + '</td></tr>'; }).join('') +
        '</tbody></table></div>';
    }
    box.innerHTML = svg.join('') + '<div id="trendTable">' + tableHtml + '</div>';
    trendFocus = { days: days, X: X, Y: Y, L: L, pw: pw, T: T, ph: ph, W: W, H: H, n: n };
    bindTrendHover();
  }
  function bindTrendHover() {
    var hit = $('#trendHit'); if (!hit || !trendFocus) return;
    var f = trendFocus;
    function move(ev) {
      var rect = hit.ownerSVGElement.getBoundingClientRect();
      var sx = (ev.clientX - rect.left) * (f.W / rect.width);
      var idx = f.n === 1 ? 0 : Math.round((sx - f.L) / f.pw * (f.n - 1));
      idx = Math.max(0, Math.min(f.n - 1, idx));
      var d = f.days[idx];
      var x = f.X(idx);
      var g = $('#trendFocus'); var cross = $('#trendCross');
      if (cross) { cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('opacity', '1'); }
      if (g) {
        g.innerHTML = '<circle cx="' + x + '" cy="' + f.Y(d.pv || 0) + '" r="5" fill="var(--viz-blue)" stroke="var(--bg-2)" stroke-width="2"/>' +
          '<circle cx="' + x + '" cy="' + f.Y(d.uv || 0) + '" r="5" fill="var(--viz-orange)" stroke="var(--bg-2)" stroke-width="2"/>';
      }
      var tipHtml = tipHead(d.d) + tipRow('var(--viz-blue)', '浏览 PV', n0(d.pv)) + tipRow('var(--viz-orange)', '独立访客 UV', n0(d.uv)) +
        tipRow('var(--viz-aqua)', '分享', n0(d.shares)) + tipRow('var(--viz-violet)', '读完', n0(d.completes));
      showTip(tipHtml, ev.clientX, rect.top + f.Y(Math.max(d.pv || 0, d.uv || 0)) * (rect.height / f.H));
    }
    function leave() {
      var g = $('#trendFocus'); if (g) g.innerHTML = '';
      var cross = $('#trendCross'); if (cross) cross.setAttribute('opacity', '0');
      hideTip();
    }
    hit.addEventListener('pointermove', move);
    hit.addEventListener('pointerdown', move);
    hit.addEventListener('pointerleave', leave);
  }

  // ---------------- 分类环图 ----------------
  function renderDonut() {
    var s = state.snap; var box = $('#donutChart');
    var totals = {}; var grand = 0;
    ARTICLES.forEach(function (a) {
      var v = ((s.articles || {})[a.id] || {}).views || 0;
      totals[a.cat] = (totals[a.cat] || 0) + v; grand += v;
    });
    if (!grand) {
      box.innerHTML = '<div class="viz-empty" style="padding:30px 8px">暂无浏览数据<br>有访问后这里显示各分类占比</div>';
      return;
    }
    var order = DONUT_ORDER.filter(function (c) { return totals[c] !== undefined; })
      .concat(Object.keys(totals).filter(function (c) { return DONUT_ORDER.indexOf(c) < 0; }));
    var size = 186, cx = 93, cy = 93, r = 62, sw = 22, C = 2 * Math.PI * r;
    var segs = [], acc = 0;
    order.forEach(function (cat) {
      var v = totals[cat] || 0; if (!v) return;
      var frac = v / grand, len = Math.max(0, frac * C - 2);
      segs.push({ cat: cat, v: v, frac: frac, len: len, off: acc, color: CAT_COLOR[cat] || '#8a90a8' });
      acc += frac * C;
    });
    var svg = ['<svg class="donut-svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="分类浏览占比">'];
    svg.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="var(--viz-track)" stroke-width="' + sw + '"/>');
    svg.push('<g transform="rotate(-90 ' + cx + ' ' + cy + ')">');
    segs.forEach(function (g, idx) {
      svg.push('<circle class="donut-seg" data-idx="' + idx + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + g.color + '" stroke-width="' + sw + '" stroke-dasharray="' + g.len.toFixed(2) + ' ' + (C - g.len).toFixed(2) + '" stroke-dashoffset="' + (-g.off).toFixed(2) + '"/>');
    });
    svg.push('</g>');
    svg.push('<text class="donut-c1" x="' + cx + '" y="' + (cy + 2) + '" text-anchor="middle" id="donutBig">' + esc(n0(grand)) + '</text>');
    svg.push('<text class="donut-c2" x="' + cx + '" y="' + (cy + 20) + '" text-anchor="middle" id="donutSmall">文章总浏览</text>');
    svg.push('</svg>');
    var legend = '<div class="dl">' + segs.map(function (g, idx) {
      return '<div class="dl-row" data-idx="' + idx + '"><span class="lg-dot" style="background:' + g.color + '"></span>' +
        '<span class="nm">' + esc(g.cat) + '</span><span class="v">' + esc(n0(g.v)) + '</span><span class="p">' + (g.frac * 100).toFixed(1) + '%</span></div>';
    }).join('') + '</div>';
    box.innerHTML = '<div class="donut-wrap">' + svg.join('') + legend + '</div>';
    function focus(idx) {
      $all('.donut-seg', box).forEach(function (c) { c.style.opacity = (idx === null || +c.dataset.idx === idx) ? '1' : '.3'; c.style.strokeWidth = (+c.dataset.idx === idx) ? (sw + 4) + 'px' : sw + 'px'; });
      $all('.dl-row', box).forEach(function (r2) { r2.classList.toggle('hot', idx !== null && +r2.dataset.idx === idx); });
      var big = $('#donutBig'), small = $('#donutSmall');
      if (!big) return;
      if (idx === null) { big.textContent = n0(grand); small.textContent = '文章总浏览'; }
      else { big.textContent = n0(segs[idx].v); small.textContent = segs[idx].cat + ' · ' + (segs[idx].frac * 100).toFixed(1) + '%'; }
    }
    $all('.donut-seg', box).forEach(function (c) { c.addEventListener('pointerenter', function () { focus(+c.dataset.idx); }); c.addEventListener('pointerleave', function () { focus(null); }); });
    $all('.dl-row', box).forEach(function (r2) { r2.addEventListener('pointerenter', function () { focus(+r2.dataset.idx); }); r2.addEventListener('pointerleave', function () { focus(null); }); });
  }

  // ---------------- 文章热度排行 ----------------
  function renderRank() {
    var s = state.snap; var box = $('#rankChart');
    var rows = ARTICLES.map(function (a) {
      var x = (s.articles || {})[a.id] || {};
      return { id: a.id, title: a.title, views: x.views || 0, uv: x.uv || 0, shares: x.shares || 0, favs: x.favs || 0, avg_pct: x.avg_pct || 0, avg_secs: x.avg_secs || 0 };
    }).sort(function (a, b) { return b.views - a.views || a.id.localeCompare(b.id); }).slice(0, 10);
    var max = Math.max.apply(null, rows.map(function (r) { return r.views; }).concat([1]));
    if (!rows.some(function (r) { return r.views > 0; })) {
      box.innerHTML = '<div class="viz-empty" style="padding:30px 8px">暂无浏览数据<br>访问文章后这里按浏览量排行</div>';
      return;
    }
    box.innerHTML = '<div class="rank">' + rows.map(function (r, i) {
      var pct = Math.max(2, r.views / max * 100);
      return '<div class="rank-row" data-id="' + esc(r.id) + '" tabindex="0" role="link" aria-label="' + esc(r.title) + ' 浏览 ' + r.views + '">' +
        '<span class="rk">' + ('0' + (i + 1)).slice(-2) + '</span>' +
        '<span class="rt">' + esc(r.title) + '</span>' +
        '<span class="bar"><i style="width:' + pct.toFixed(1) + '%"></i></span>' +
        '<span class="rv">' + esc(n0(r.views)) + '</span></div>';
    }).join('') + '</div>';
    $all('.rank-row', box).forEach(function (el) {
      var r = rows.filter(function (x) { return x.id === el.dataset.id; })[0];
      function show(ev) {
        var html = tipHead(r.title) + tipRow('var(--viz-blue)', '浏览', n0(r.views)) + tipRow('var(--viz-violet)', '独立访客', n0(r.uv)) +
          tipRow('var(--viz-aqua)', '读完率', (r.avg_pct || 0) + '%') + tipRow('var(--viz-orange)', '分享', n0(r.shares));
        var rect = el.getBoundingClientRect();
        showTip(html, ev.clientX || rect.left + rect.width / 2, rect.top);
      }
      el.addEventListener('pointerenter', show);
      el.addEventListener('pointermove', show);
      el.addEventListener('pointerleave', hideTip);
      el.addEventListener('click', function () { location.href = artUrl(el.dataset.id); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.href = artUrl(el.dataset.id); } });
    });
  }

  // ---------------- 24 小时热力 ----------------
  function renderHeat() {
    var s = state.snap; var box = $('#heatChart');
    var h = (s.hourly || new Array(24).fill(0)).map(function (x) { return +x || 0; });
    var max = Math.max.apply(null, h.concat([1]));
    var total = h.reduce(function (a, b) { return a + b; }, 0);
    if (!total) {
      box.innerHTML = '<div class="viz-empty" style="padding:30px 8px">暂无事件数据<br>浏览、分享、阅读会累计到对应时段</div>';
      return;
    }
    var peak = h.indexOf(max);
    var cells = '';
    for (var i = 0; i < 24; i++) {
      var lvl = h[i] ? Math.max(1, Math.min(5, Math.ceil(h[i] / max * 5))) : 0;
      cells += '<div class="cell" data-h="' + i + '" data-l="' + lvl + '" aria-label="' + i + ' 时 ' + h[i] + ' 次事件"></div>';
    }
    var axis = '';
    for (var j = 0; j < 12; j++) axis += '<span>' + (j % 2 === 0 ? j + '时' : '') + '</span>';
    var scale = '<div class="heat-scale">少 <i style="background:var(--surface-2);border:1px solid var(--border)"></i>' +
      [1, 2, 3, 4, 5].map(function (l) { return '<i style="background:var(--heat-' + l + ')"></i>'; }).join('') +
      ' 多 <span style="margin-left:auto;font-family:Consolas,monospace">上排 0–11 时 · 下排 12–23 时 · 高峰 ' + ('0' + peak).slice(-2) + ':00–' + ('0' + ((peak + 1) % 24)).slice(-2) + ':00（' + n0(max) + ' 次）</span></div>';
    box.innerHTML = '<div class="heat">' + cells + '</div><div class="heat-axis">' + axis + '</div>' + scale;
    $all('.cell', box).forEach(function (c) {
      c.addEventListener('pointerenter', function (ev) {
        var hh = +c.dataset.h; var rect = c.getBoundingClientRect();
        showTip(tipHead(('0' + hh).slice(-2) + ':00 – ' + ('0' + ((hh + 1) % 24)).slice(-2) + ':00') + tipRow('var(--heat-4)', '事件量', n0(h[hh])), ev.clientX, rect.top);
      });
      c.addEventListener('pointerleave', hideTip);
    });
  }

  // ---------------- 明细表（可排序） ----------------
  var COLS = [
    { k: 'id', t: '序号', num: false }, { k: 'title', t: '文章' }, { k: 'cat', t: '分类' },
    { k: 'views', t: '浏览', num: true }, { k: 'uv', t: '独立访客', num: true }, { k: 'avg_pct', t: '读完率', num: true },
    { k: 'avg_secs', t: '平均时长', num: true }, { k: 'favs', t: '收藏', num: true }, { k: 'shares', t: '分享', num: true }, { k: 'last', t: '最近访问', num: false }
  ];
  function renderTable() {
    var s = state.snap;
    var rows = ARTICLES.map(function (a) {
      var x = (s.articles || {})[a.id] || {};
      return {
        id: a.id, title: a.title, cat: a.cat, color: a.color, url: a.url, order: a.order,
        views: x.views || 0, uv: x.uv || 0, avg_pct: x.avg_pct || 0, avg_secs: x.avg_secs || 0, favs: x.favs || 0, shares: x.shares || 0, last: x.last || 0
      };
    });
    var key = state.sortKey, dir = state.sortDir;
    rows.sort(function (a, b) {
      var va = a[key], vb = b[key];
      if (typeof va === 'string') return va.localeCompare(vb, 'zh') * dir;
      if (key === 'id') return (parseInt(a.id, 10) - parseInt(b.id, 10)) * dir;
      return ((va || 0) - (vb || 0)) * dir;
    });
    var thead = '<thead><tr>' + COLS.map(function (c) {
      var act = c.k === state.sortKey;
      return '<th class="' + (c.num ? 'num ' : '') + '" data-k="' + c.k + '">' + esc(c.t) + (act ? '<span class="arrow">' + (state.sortDir > 0 ? '▲' : '▼') + '</span>' : '') + '</th>';
    }).join('') + '</tr></thead>';
    var tbody = '<tbody>' + rows.map(function (r) {
      var pct = Math.max(0, Math.min(100, +r.avg_pct || 0));
      return '<tr data-id="' + esc(r.id) + '" data-url="' + esc(r.url) + '">' +
        '<td class="num t-no">' + esc(r.id) + '</td>' +
        '<td class="t-title"><b>' + esc(r.title) + '</b></td>' +
        '<td><span class="t-cat"><i style="background:' + esc(r.color) + '"></i>' + esc(r.cat) + '</span></td>' +
        '<td class="num">' + n0(r.views) + '</td>' +
        '<td class="num">' + n0(r.uv) + '</td>' +
        '<td><div class="meter" title="平均读完进度 ' + pct + '%"><span class="track"><i class="fill" style="width:' + pct + '%"></i></span><b>' + pct.toFixed(0) + '%</b></div></td>' +
        '<td class="num">' + esc(fmtSecs(r.avg_secs)) + '</td>' +
        '<td class="num">' + n0(r.favs) + '</td>' +
        '<td class="num">' + n0(r.shares) + '</td>' +
        '<td class="num" style="color:var(--text-3)">' + esc(fmtAgo(r.last)) + '</td></tr>';
    }).join('') + '</tbody>';
    var tb = $('#ledgerTable');
    tb.innerHTML = thead + tbody;
    $('#tableCount').textContent = ARTICLES.length + ' 篇 · 按「' + (COLS.filter(function (c) { return c.k === state.sortKey; })[0] || {}).t + '」' + (state.sortDir > 0 ? '升序' : '降序');
    $all('th', tb).forEach(function (th) {
      th.addEventListener('click', function () {
        var k = th.dataset.k;
        if (state.sortKey === k) state.sortDir = -state.sortDir;
        else { state.sortKey = k; state.sortDir = (k === 'title' || k === 'cat' || k === 'id') ? 1 : -1; }
        renderTable();
      });
    });
    $all('tbody tr', tb).forEach(function (tr) {
      tr.addEventListener('click', function () { location.href = tr.dataset.url; });
    });
  }

  // ---------------- 分享台账 ----------------
  function renderShareState() {
    var s = state.snap; var box = $('#shareLedger');
    var ch = s.channels || {};
    var keys = Object.keys(CH_META).filter(function (k) { return (ch[k] || 0) > 0 || ['link', 'pyq', 'qr', 'native'].indexOf(k) >= 0; });
    var grid = '<div class="chan-grid">' + keys.map(function (k) {
      var m = CH_META[k];
      return '<div class="chan"><span><i style="background:' + m.color + '"></i>' + esc(m.name) + '</span><b>' + esc(n0(ch[k] || 0)) + '</b></div>';
    }).join('') + '</div>';
    var log = s.shares_log || [];
    var logHtml = log.length ? ('<div class="shares-log"><h5>最近分享记录</h5>' + log.map(function (r) {
      var m = CH_META[r.ch] || CH_META.other;
      return '<div class="sl-row"><span class="chip-sm">' + esc(m.name) + '</span><span class="sl-t">' + esc(artTitle(r.a)) + '</span>' +
        '<span class="sl-m">' + (r.dev === 'm' ? '手机' : '电脑') + ' · ' + esc(fmtAgo(r.t)) + '</span></div>';
    }).join('') + '</div>') : '<div class="stats-foot-note" style="margin-top:12px">还没有分享记录。打开任意文章 → 点「分享」→ 复制链接 / 朋友圈文案 / 保存二维码，都会记入这份台账。</div>';
    box.innerHTML = grid + logHtml;
  }

  // ---------------- 实时动态 ----------------
  function renderFeed() {
    var s = state.snap; var box = $('#feed');
    var ev = s.recent || [];
    if (!ev.length) { box.innerHTML = '<div class="viz-empty" style="padding:30px 8px">暂无动态<br>打开首页或文章后，这里会实时滚动</div>'; return; }
    box.innerHTML = '';
    ev.forEach(function (e) {
      var row = doc.createElement('div'); row.className = 'feed-row';
      var ic = doc.createElement('span'); ic.className = 'feed-ic';
      var txt = doc.createElement('span'); txt.className = 'feed-txt';
      var who = '访客 #' + (e.vs || 'anon');
      var t = ART[e.a] ? '《' + ART[e.a].title + '》' : '首页';
      function b(s2) { var el = doc.createElement('b'); el.textContent = s2; return el; }
      function tn(s2) { return doc.createTextNode(s2); }
      if (e.ev === 'view') {
        ic.classList.add('v'); ic.textContent = '阅';
        txt.appendChild(b(who)); txt.appendChild(tn(' 浏览了 ')); txt.appendChild(b(t)); 
      } else if (e.ev === 'progress') {
        ic.classList.add('p'); ic.textContent = '读';
        txt.appendChild(b(who)); txt.appendChild(tn(' 读到 ')); txt.appendChild(b('《' + artTitle(e.a) + '》' + (e.pct || 0) + '%'));
      } else if (e.ev === 'read') {
        ic.classList.add('p'); ic.textContent = '读';
        txt.appendChild(b(who)); txt.appendChild(tn(' 阅读 ')); txt.appendChild(b('《' + artTitle(e.a) + '》 ' + (e.pct || 0) + '%'));
      } else if (e.ev === 'complete') {
        ic.classList.add('c'); ic.textContent = '✓';
        txt.appendChild(b(who)); txt.appendChild(tn(' 读完了 ')); txt.appendChild(b(t));
      } else if (e.ev === 'share') {
        ic.classList.add('s'); ic.textContent = '享';
        var m = CH_META[e.ch] || CH_META.other;
        txt.appendChild(b(who)); txt.appendChild(tn(' 分享了 ')); txt.appendChild(b(t)); txt.appendChild(tn(' · ' + m.name));
      } else if (e.ev === 'fav') {
        ic.classList.add('f'); ic.textContent = '★';
        txt.appendChild(b(who)); txt.appendChild(tn(' 收藏了 ')); txt.appendChild(b(t));
      } else if (e.ev === 'unfav') {
        ic.classList.add('f'); ic.textContent = '☆';
        txt.appendChild(b(who)); txt.appendChild(tn(' 取消收藏 ')); txt.appendChild(b(t));
      } else { ic.textContent = '·'; txt.appendChild(tn(JSON.stringify(e))); }
      var time = doc.createElement('span'); time.className = 'feed-time'; time.textContent = fmtAgo(e.t);
      row.appendChild(ic); row.appendChild(txt); row.appendChild(time);
      box.appendChild(row);
    });
  }

  // ---------------- 渲染总入口 ----------------
  function render(s) {
    state.snap = s;
    renderKpi(s);
    renderTrend();
    renderDonut();
    renderRank();
    renderHeat();
    renderTable();
    renderShareState();
    renderFeed();
    // 状态栏
    var pill = $('#livePill'), txt = $('#liveTxt'), banner = $('#modeBanner');
    if (s.mode === 'server') {
      pill.classList.remove('off');
      txt.textContent = 'LIVE · 在线 ' + (s.online || 0);
      pill.title = '服务端台账 · 更新于 ' + clock();
      banner.classList.remove('show');
    } else {
      pill.classList.add('off');
      txt.textContent = '本地台账模式';
      pill.title = '离线/静态模式 · 仅显示本机浏览器记录';
      banner.classList.add('show');
    }
  }

  function load(showToast) {
    return S.fetchStats(false).then(function (snap) {
      if (!snap) snap = S.localSnapshot();
      render(snap);
      if (showToast) XL.toast('台账已刷新 · ' + clock());
      return snap;
    });
  }

  // ---------------- 导出 / 分享 ----------------
  function exportCsv() {
    var s = state.snap; if (!s) return;
    var t = s.totals;
    var lines = [];
    lines.push(['X年度长文库 · 数据台账导出', '时间 ' + new Date().toLocaleString('zh-CN')]);
    lines.push(['总浏览 PV', t.pv, '独立访客 UV', t.uv, '分享', t.shares, '读完', t.completes, '平均读完率', t.avg_pct + '%', '平均时长秒', t.avg_secs, '收藏', t.favs, '在线', s.online]);
    lines.push([]);
    lines.push(['序号', '标题', '分类', '浏览量', '独立访客', '读完次数', '读完率%', '平均阅读时长秒', '收藏', '分享', '最近访问']);
    var rows = ARTICLES.map(function (a) {
      var x = (s.articles || {})[a.id] || {};
      return [a.id, a.title, a.cat, x.views || 0, x.uv || 0, x.completes || 0, x.avg_pct || 0, x.avg_secs || 0, x.favs || 0, x.shares || 0, x.last ? new Date(x.last * 1000).toLocaleString('zh-CN') : ''];
    });
    rows.forEach(function (r) { lines.push(r); });
    lines.push([]);
    lines.push(['每日趋势', '日期', '浏览PV', '独立访客UV', '分享', '读完']);
    (s.daily || []).forEach(function (d) { lines.push(['', d.d, d.pv, d.uv, d.shares, d.completes]); });
    var csv = '\ufeff' + lines.map(function (r) { return r.map(function (c) {
      c = c == null ? '' : String(c);
      return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
    }).join(','); }).join('\r\n');
    try {
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      var a = doc.createElement('a');
      var d = new Date();
      var sn = ((window.__SITE_CONFIG__ || {}).site_name || '阅见').replace(/[\\/:*?"<>|\s·]+/g, '_');
      a.download = sn + '_数据台账_' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '.csv';
      a.href = URL.createObjectURL(blob);
      doc.body.appendChild(a); a.click(); doc.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
      XL.toast('CSV 已导出到下载目录');
    } catch (e) { XL.toast('导出失败：' + e.message); }
  }
  function shareStats() {
    var s = state.snap; if (!s) return;
    var t = s.totals;
    XL.openShare({
      title: ((window.__SITE_CONFIG__ || {}).site_name || '阅见 · 藏书馆') + ' · 阅读数据台账',
      desc: '累计浏览 ' + n0(t.pv) + ' · 独立访客 ' + n0(t.uv) + ' · 分享 ' + n0(t.shares) + ' · 读完 ' + n0(t.completes),
      url: location.href.split('#')[0], a: ''
    });
  }

  // ---------------- 绑定 ----------------
  function bind() {
    $all('#trendCtl button').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = b.dataset.range;
        if (r === 'table') { state.trendTable = !state.trendTable; b.classList.toggle('on', state.trendTable); renderTrend(); return; }
        state.range = r;
        $all('#trendCtl button').forEach(function (x) { if (x.dataset.range !== 'table') x.classList.toggle('on', x === b); });
        renderTrend();
      });
    });
    $('#statsRefresh').addEventListener('click', function () { load(true); });
    $('#statsCsv').addEventListener('click', exportCsv);
    $('#statsShare').addEventListener('click', shareStats);
    var rt = null;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { if (state.snap) renderTrend(); }, 180);
    });
  }

  // ---------------- 启动 ----------------
  function start() {
    // 趋势卡控制条补充「数据表」开关
    var ctl = $('#trendCtl');
    if (ctl && !ctl.querySelector('[data-range="table"]')) {
      var b = doc.createElement('button');
      b.dataset.range = 'table'; b.textContent = '数据表'; b.title = '切换表格视图';
      ctl.appendChild(b);
    }
    bind();
    load();
    setInterval(function () { if (!doc.hidden) load(); }, 20000);
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden) load(); });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start);
  else start();
})();
