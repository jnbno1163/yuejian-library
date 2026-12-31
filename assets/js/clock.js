/* 实时时钟 & 人性化此刻体感：年月日时分秒 · 星期 · 农历（浏览器原生 Intl，无外部请求）
   + 时段问候 + 新年倒计时 + 今日金句（按日轮换） + 此刻推荐（时段 × 本地阅读记录的规则智能）
   作者：CC杰 — 零外部 API / 零密钥 / 完全本地，符合 CSP 'self' */
(function () {
  'use strict';
  var XL = window.XL, $ = XL.$, $all = XL.$all;
  var P = /\/article\//.test(location.pathname) ? '../' : '';
  var WD_SHORT = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  var WD_LONG = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  var LUNAR_DAYS = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
  var lunarFmt = null;
  try { lunarFmt = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'long', day: 'numeric' }); } catch (e) { lunarFmt = null; }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function lunarText(d) {
    if (!lunarFmt) return '';
    try {
      var m = '', day = '';
      lunarFmt.formatToParts(d).forEach(function (p) { if (p.type === 'month') m = p.value; if (p.type === 'day') day = p.value; });
      var n = parseInt(day, 10);
      var dz = (n >= 1 && n <= 30) ? LUNAR_DAYS[n - 1] : day;
      return '农历 ' + m + dz;
    } catch (e) { return ''; }
  }
  function greet(h) {
    if (h < 5) return '夜深了';
    if (h < 8) return '清晨好';
    if (h < 11) return '早上好';
    if (h < 13) return '中午好';
    if (h < 17) return '下午好';
    if (h < 19) return '傍晚好';
    if (h < 23) return '晚上好';
    return '夜深了';
  }
  function fullText(d) {
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WD_LONG[d.getDay()] + ' '
      + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }
  function shortText(d) {
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WD_SHORT[d.getDay()] + ' '
      + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }
  function countdownText(d) {
    var y = d.getFullYear() + 1;
    var target = new Date(y, 0, 1, 0, 0, 0);
    var days = Math.max(0, Math.ceil((target - d) / 86400000));
    return '距 ' + y + ' 年还有 ' + days + ' 天';
  }

  // ---------- 每秒钟表 ----------
  var nodes = {};
  function paint() {
    var d = new Date();
    ['full', 'short', 'greet', 'lunar', 'countdown'].forEach(function (k) {
      if (!nodes[k]) nodes[k] = $all('[data-live-clock="' + k + '"]');
    });
    nodes.full.forEach(function (el) { el.textContent = fullText(d); });
    nodes.short.forEach(function (el) { el.textContent = shortText(d); });
    nodes.greet.forEach(function (el) { el.textContent = greet(d.getHours()); });
    nodes.lunar.forEach(function (el) { var t = lunarText(d); el.textContent = t || '农历'; if (!t) el.style.display = 'none'; });
    nodes.countdown.forEach(function (el) { el.textContent = countdownText(d); });
    // 站点抬头年份：跨年零点自动滚动（如 2026 → 2027），永不陈旧
    if (!nodes.year) nodes.year = $all('[data-live-year]');
    nodes.year.forEach(function (el) { el.textContent = String(d.getFullYear()); });
  }
  paint();
  setInterval(paint, 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) paint(); });

  // ---------- 今日金句（按日期轮换，来自 curation.quotes） ----------
  var DQ = window.__DAILY_QUOTES__ || [];
  var dqBox = $('#dailyQuote');
  if (dqBox && DQ.length) {
    var now = new Date();
    var dayNo = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    var item = DQ[dayNo % DQ.length];
    var a = $('#dailyQuoteTxt');
    a.textContent = '“' + item.q + '”';
    a.setAttribute('href', P + 'article/' + item.id + '.html');
    $('#dailyQuoteSrc').textContent = '—— 《' + item.title + '》 · ' + item.author;
    dqBox.hidden = false;
  }

  // ---------- 此刻推荐（时段 × 本地阅读记录，规则智能，纯本地） ----------
  var ARTS = window.__ARTICLES__ || [];
  var pickTxt = $('#nowPickTxt'), pickA = $('#nowPick');
  function pickNow() {
    if (!pickTxt || !ARTS.length) return;
    var d = new Date(), h = d.getHours();
    var read = XL.getReadMap();
    var pool = ARTS.filter(function (a) { return (read[a.id] || 0) < 3; });
    if (!pool.length) pool = ARTS.slice();
    function pick(list) {
      if (!list.length) return null;
      var n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
      return list[n % list.length];
    }
    var chosen = null;
    if (h < 5) {                       // 深夜：最短的一篇
      var s = pool.slice().sort(function (x, y) { return x.mins - y.mins; });
      chosen = s[0];
    } else if (h < 12) {               // 早间：认知与成长
      chosen = pick(pool.filter(function (a) { return a.cat === '认知与成长'; }));
    } else if (h < 14) {               // 午间：短篇轻读
      chosen = pick(pool.filter(function (a) { return a.mins <= 12; }));
    } else if (h < 18) {               // 下午：AI 与科技
      chosen = pick(pool.filter(function (a) { return a.cat === 'AI 与科技'; }));
    } else if (h < 23) {               // 晚间：深度调查 / 长文
      chosen = pick(pool.filter(function (a) { return a.cat === '深度调查' || a.mins >= 20; }));
    } else {                           // 深夜前：工程与实践
      chosen = pick(pool.filter(function (a) { return a.cat === '工程与实践'; }));
    }
    if (!chosen) chosen = pick(pool) || ARTS[0];
    pickTxt.textContent = '《' + chosen.title + '》 · ' + chosen.mins + ' 分钟';
    pickA.setAttribute('href', P + 'article/' + chosen.id + '.html');
    pickA.title = '基于当前时段（' + greet(h) + '）与你本机的阅读记录智能挑选 · 不读取任何个人身份信息';
  }
  pickNow();
  setInterval(pickNow, 60000);
})();
