/* 数据台账采集：匿名访客ID / 事件上报 / 本地回退 / 标题栏台账滚动条 / 阅读进度里程碑
   作者：CC杰  —  依赖 share.js 的 XL 工具。隐私：仅随机访客ID + 设备类型，不采集 IP/姓名/手机号 */
(function (global) {
  'use strict';
  var doc = document;
  var XL = global.XL;
  var VID_KEY = 'xl_vid';
  var LOCAL_KEY = 'xl_ledger_local';
  var state = { a: '', t0: Date.now(), maxPct: 0, sent: {}, readSent: false, serverOk: null };
  var isHttp = /^https?:/.test(location.protocol);

  // ---------- 统计后端选择（本地 serve.py / 云端 Worker / 纯静态本地模式） ----------
  function cfg() { return global.__SITE_CONFIG__ || {}; }
  function apiBase() { return String(cfg().stats_endpoint || '').replace(/\/+$/, ''); }
  function hasBackend() {
    if (apiBase()) return true;                       // 配置了云端统计 Worker
    if (!isHttp) return false;                        // file:// 离线
    if (/\.github\.io$/i.test(location.hostname)) return false;  // GitHub Pages 纯静态
    return true;                                      // 本机 serve.py（/api/track /api/stats）
  }

  function vid() {
    var v = XL.load(VID_KEY, '');
    if (!v) {
      v = 'v' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      XL.save(VID_KEY, v);
    }
    return v;
  }
  function device() { return /Mobi|Android|iPhone|iPad|iPod|MicroMessenger/i.test(navigator.userAgent) ? 'm' : 'd'; }
  function hash4(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return ('000' + h.toString(16)).slice(-4); }

  function localPush(ev) {
    try {
      var arr = XL.load(LOCAL_KEY, []);
      arr.push(ev);
      if (arr.length > 600) arr = arr.slice(-600);
      XL.save(LOCAL_KEY, arr);
    } catch (e) { }
  }

  function send(payload) {
    var v = vid();
    var p = {
      ev: payload.ev, a: payload.a || '', v: v, dev: device(), vs: hash4(v),
      ch: payload.ch || '', pct: payload.pct || 0, secs: payload.secs || 0, t: payload.t || Date.now()
    };
    // 本地台账始终留痕（离线/静态托管时作为数据源；服务端可用时以服务端为准）
    if (!hasBackend()) { localPush(p); state.serverOk = false; return Promise.resolve(false); }
    if (state.serverOk === false) localPush(p);
    return fetch(apiBase() + '/api/track', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(p), keepalive: true
    }).then(function (r) { return r.json().catch(function () { return null; }); })
      .then(function (j) {
        if (j && j.ok) { state.serverOk = true; return true; }
        state.serverOk = false; localPush(p); return false;
      })
      .catch(function () { state.serverOk = false; localPush(p); return false; });
  }

  // ---------- 对外事件 API ----------
  function page(opts) {
    opts = opts || {};
    state.a = opts.a || '';
    state.t0 = Date.now();
    state.maxPct = 0; state.sent = {}; state.readSent = false;
    send({ ev: 'view', a: state.a }).then(function () { ticker(); });
    window.addEventListener('pagehide', flushRead);
    window.addEventListener('beforeunload', flushRead);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) flushRead(); });
  }
  function flushRead() {
    if (!state.a || state.readSent) return;
    state.readSent = true;
    var secs = Math.min(3600, Math.round((Date.now() - state.t0) / 1000));
    send({ ev: 'read', a: state.a, pct: Math.round(state.maxPct), secs: secs });
  }
  function setPct(pct) {
    if (!state.a) return;
    if (pct > state.maxPct) state.maxPct = pct;
    [25, 50, 75, 90].forEach(function (m) {
      if (pct >= m && !state.sent[m]) {
        state.sent[m] = 1;
        send({ ev: 'progress', a: state.a, pct: m });
      }
    });
  }
  function share(a, ch) { send({ ev: 'share', a: a || '', ch: ch || 'other' }); }
  function fav(a, on) { send({ ev: on ? 'fav' : 'unfav', a: a || '' }); }

  // ---------- 数据读取 ----------
  function fetchStats(lite) {
    if (!hasBackend()) return Promise.resolve(null);
    return fetch(apiBase() + '/api/stats' + (lite ? '?lite=1' : ''), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  function backendMode() { return hasBackend() ? (apiBase() ? 'cloud' : 'server') : 'local'; }

  function computeLocal(events) {
    var out = {
      mode: 'local', now: Date.now() / 1000, online: 1,
      totals: { pv: 0, uv: 0, shares: 0, completes: 0, favs: 0, read_n: 0, pct_sum: 0, secs_sum: 0 },
      today: { pv: 0, uv: 0, shares: 0, completes: 0 },
      articles: {}, daily: [], channels: { link: 0, pyq: 0, qr: 0, native: 0, wx: 0, other: 0 },
      hourly: new Array(24).fill(0), recent: [], shares_log: []
    };
    var visitors = {}, dayMap = {}, todayStr = new Date().toISOString().slice(0, 10);
    var artVids = {};
    events.forEach(function (e) {
      var tsMs = e.t || Date.now();
      var tsSec = tsMs / 1000;
      var d = new Date(tsMs);
      var ds = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      var day = dayMap[ds] || (dayMap[ds] = { d: ds, pv: 0, uv: 0, shares: 0, completes: 0, _v: {} });
      var hour = d.getHours();
      var aid = e.a || '';
      function art() { return out.articles[aid] || (out.articles[aid] = { views: 0, uv: 0, shares: 0, completes: 0, favs: 0, read_n: 0, avg_pct: 0, avg_secs: 0, last: 0, _pct: 0, _secs: 0, _v: {} }); }
      if (e.ev === 'view') {
        out.totals.pv++; day.pv++; out.hourly[hour]++;
        visitors[e.v] = 1;
        if (!day._v[e.v]) { day._v[e.v] = 1; day.uv++; }
        if (aid) {
          var a1 = art(); a1.views++; a1.last = tsSec;
          if (!artVids[aid]) artVids[aid] = {};
          if (!artVids[aid][e.v]) { artVids[aid][e.v] = 1; a1.uv++; }
        }
      } else if (e.ev === 'share') {
        out.totals.shares++; day.shares++; out.hourly[hour]++;
        var ch = e.ch || 'other';
        out.channels[ch] = (out.channels[ch] || 0) + 1;
        var a2 = art(); a2.shares++; a2.last = tsSec;
        out.shares_log.push({ t: tsSec, a: aid, ch: ch, dev: e.dev, vs: e.vs || 'anon' });
      } else if (e.ev === 'read') {
        var pct = Math.min(100, Math.max(0, e.pct || 0)), secs = Math.max(0, Math.min(3600, e.secs || 0));
        out.totals.read_n++; out.totals.pct_sum += pct; out.totals.secs_sum += secs;
        var a3 = art(); a3.read_n++; a3._pct += pct; a3._secs += secs; a3.last = tsSec;
        out.recent.push({ t: tsSec, ev: pct >= 90 ? 'complete' : 'read', a: aid, ch: '', dev: e.dev, vs: e.vs || 'anon', pct: Math.round(pct) });
        if (pct >= 90) { out.totals.completes++; day.completes++; a3.completes++; }
      } else if (e.ev === 'progress') {
        out.hourly[hour]++;
        out.recent.push({ t: tsSec, ev: 'progress', a: aid, ch: '', dev: e.dev, vs: e.vs || 'anon', pct: e.pct || 0 });
      } else if (e.ev === 'fav' || e.ev === 'unfav') {
        var delta = e.ev === 'fav' ? 1 : -1;
        out.totals.favs = Math.max(0, out.totals.favs + delta);
        var a4 = art(); a4.favs = Math.max(0, a4.favs + delta); a4.last = tsSec;
        out.hourly[hour]++;
      }
      if (e.ev === 'view') out.recent.push({ t: tsSec, ev: 'view', a: aid, ch: '', dev: e.dev, vs: e.vs || 'anon', pct: 0 });
    });
    out.totals.uv = Object.keys(visitors).length;
    out.totals.avg_pct = out.totals.read_n ? Math.round(out.totals.pct_sum / out.totals.read_n * 10) / 10 : 0;
    out.totals.avg_secs = out.totals.read_n ? Math.round(out.totals.secs_sum / out.totals.read_n) : 0;
    Object.keys(out.articles).forEach(function (k) {
      var a = out.articles[k];
      a.avg_pct = a.read_n ? Math.round(a._pct / a.read_n * 10) / 10 : 0;
      a.avg_secs = a.read_n ? Math.round(a._secs / a.read_n) : 0;
      delete a._pct; delete a._secs; delete a._v;
    });
    out.daily = Object.keys(dayMap).sort().map(function (k) { var x = dayMap[k]; return { d: x.d, pv: x.pv, uv: x.uv, shares: x.shares, completes: x.completes }; });
    var td = dayMap[todayStr] || { pv: 0, uv: 0, shares: 0, completes: 0 };
    out.today = { pv: td.pv, uv: td.uv, shares: td.shares, completes: td.completes };
    out.recent = out.recent.slice(-30).reverse();
    out.shares_log = out.shares_log.slice(-24).reverse();
    return out;
  }
  function localSnapshot() {
    var arr = XL.load(LOCAL_KEY, []);
    return computeLocal(arr);
  }

  function fmt(n) {
    n = +n || 0;
    if (n >= 1e8) return (n / 1e8).toFixed(1).replace(/\.0$/, '') + '亿';
    if (n >= 1e5) return (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万';
    return n.toLocaleString('en-US');
  }

  // ---------- 标题栏台账滚动条 ----------
  var lastVals = {};
  function paintTicker(snap) {
    var cur = state.a;
    var art = (snap.articles || {})[cur] || {};
    var map = {
      pv: snap.totals.pv, uv: snap.totals.uv, today: snap.today.pv,
      shares: snap.totals.shares, online: snap.online,
      artviews: art.views || 0, artuv: art.uv || 0
    };
    document.querySelectorAll('[data-tk]').forEach(function (el) {
      var k = el.getAttribute('data-tk');
      if (!(k in map)) return;
      var val = map[k];
      var txt = fmt(val);
      if (el.textContent !== txt) {
        el.textContent = txt;
        if (lastVals[k] !== undefined && val > lastVals[k]) {
          el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
        }
      }
      lastVals[k] = val;
    });
    document.querySelectorAll('.ledger-bar').forEach(function (bar) {
      bar.classList.toggle('local', snap.mode === 'local');
    });
    global.__LAST_SNAP__ = snap;
    try { doc.dispatchEvent(new CustomEvent('xl-snap', { detail: snap })); } catch (e) { }
  }
  function ticker() {
    if (!doc.querySelector('.ledger-bar')) return Promise.resolve(null);
    return fetchStats(false).then(function (snap) {
      if (!snap) snap = localSnapshot();
      paintTicker(snap);
      return snap;
    });
  }

  // ---------- 通用 reveal 动效 ----------
  function initReveal() {
    var els = doc.querySelectorAll('.reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in global)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    els.forEach(function (e) { io.observe(e); });
  }

  // ---------- 启动 ----------
  function init() {
    ticker();
    setInterval(function () { if (!doc.hidden) ticker(); }, 20000);
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden) ticker(); });
    initReveal();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();

  global.XLStats = {
    page: page, setPct: setPct, share: share, fav: fav,
    fetchStats: fetchStats, localSnapshot: localSnapshot, computeLocal: computeLocal,
    fmt: fmt, ticker: ticker, vid: vid, device: device, backendMode: backendMode
  };
})(window);
