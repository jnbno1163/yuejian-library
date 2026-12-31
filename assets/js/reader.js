/* 阅读页逻辑：进度条 / 目录高亮 / 断点续读 / 收藏 / 字号与字体 / 图片放大 / 分享
   作者：CC杰 */
(function () {
  'use strict';
  var XL = window.XL;
  var $ = XL.$, $all = XL.$all;
  var META = window.__META__ || { id: '00', title: document.title, desc: '' };
  var article = document.querySelector('.article-body');
  var progressEl = $('.read-progress');

  // ---------- 阅读进度 ----------
  var saveTimer = null, pageT0 = Date.now();
  function currentPct() {
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    if (max <= 0) return 100;
    return Math.min(100, Math.max(0, (h.scrollTop || document.body.scrollTop) / max * 100));
  }
  function saveNow() {
    var p = currentPct();
    // 刚打开页面时别用 0% 覆盖历史进度（等用户真正滚动或停留后才写）
    if (Date.now() - pageT0 < 1500 && p < 2) return;
    if (p < 2 && (document.documentElement.scrollTop || 0) < 10 && (XL.getReadMap()[META.id] || 0) > 5) return;
    XL.setRead(META.id, p);
  }
  function onScroll() {
    var pct = currentPct();
    if (progressEl) progressEl.style.width = pct + '%';
    if (window.XLStats) window.XLStats.setPct(pct);
    // 防抖保存：滚动停下后写入最终位置（平滑滚动过程中也不会丢最后一帧）
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 260);
    var topBtn = $('#dockTop');
    if (topBtn) topBtn.classList.toggle('show', (document.documentElement.scrollTop || 0) > 600);
    updateTocActive();
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) saveNow(); });
  window.addEventListener('pagehide', saveNow);
  window.addEventListener('beforeunload', saveNow);

  // ---------- 断点续读 ----------
  function initResume() {
    var saved = XL.getReadMap()[META.id] || 0;
    if (saved > 3 && saved < 92) {
      var chip = $('#resumeChip');
      if (chip) {
        chip.textContent = '⏵ 继续上次阅读 · ' + saved + '%';
        chip.style.display = 'inline-flex';
        chip.addEventListener('click', function () {
          var h = document.documentElement;
          var max = h.scrollHeight - h.clientHeight;
          window.scrollTo({ top: max * saved / 100, behavior: 'smooth' });
          chip.style.display = 'none';
        });
      }
    }
  }

  // ---------- 目录高亮 ----------
  var tocLinks = [];
  var headings = [];
  function initToc() {
    headings = $all('h2[id], h3[id]', article || document);
    tocLinks = $all('.toc a[href^="#"]');
    // 移动端抽屉：克隆桌面目录
    var mob = $('#tocMob');
    var desk = $('.toc.desk');
    if (mob && desk) {
      mob.innerHTML = desk.innerHTML;
      $all('a', mob).forEach(function (a) { a.addEventListener('click', function () { closeTocSheet(); }); });
    }
  }
  function updateTocActive() {
    if (!tocLinks.length) return;
    var y = window.scrollY + 110;
    var cur = headings[0];
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].offsetTop <= y) cur = headings[i]; else break;
    }
    if (!cur) return;
    var id = cur.id;
    $all('.toc a').forEach(function (a) {
      var on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('active', on);
    });
    var mobActive = document.querySelector('#tocMob a.active');
    if (mobActive && mobActive.scrollIntoView) {
      // 保持激活项在可见区域（仅抽屉打开时）
      var sheet = $('#tocSheet');
      if (sheet && sheet.classList.contains('open')) {
        try { mobActive.scrollIntoView({ block: 'nearest' }); } catch (e) { }
      }
    }
  }
  function openTocSheet() { var s = $('#tocSheet'); if (s) { s.classList.add('open'); updateTocActive(); } }
  function closeTocSheet() { var s = $('#tocSheet'); if (s) s.classList.remove('open'); }

  // ---------- 阅读设置 ----------
  var FSIZE_KEY = 'xl_fsize', FFONT_KEY = 'xl_font';
  function applyReadingPrefs() {
    var size = XL.load(FSIZE_KEY, 17.5);
    var font = XL.load(FFONT_KEY, 'sans');
    document.documentElement.style.setProperty('--reading-size', size + 'px');
    document.documentElement.style.setProperty('--reading-font', font === 'serif' ? 'var(--font-serif)' : 'var(--font-sans)');
    var r = $('#fsRange'); if (r) r.value = size;
    $all('#fontSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.font === font); });
  }
  function bindPrefs() {
    var panel = $('#prefsPanel');
    var btn = $('#dockPrefs');
    if (btn) btn.addEventListener('click', function (e) { e.stopPropagation(); panel.classList.toggle('open'); });
    document.addEventListener('click', function (e) { if (panel && panel.classList.contains('open') && !panel.contains(e.target) && e.target !== btn) panel.classList.remove('open'); });
    var r = $('#fsRange');
    if (r) r.addEventListener('input', function () { var v = +r.value; XL.save(FSIZE_KEY, v); document.documentElement.style.setProperty('--reading-size', v + 'px'); });
    $all('#fontSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        XL.save(FFONT_KEY, b.dataset.font); applyReadingPrefs();
      });
    });
    var minus = $('#fsMinus'), plus = $('#fsPlus');
    function step(d) { var v = XL.load(FSIZE_KEY, 17.5) + d; v = Math.max(14, Math.min(24, v)); XL.save(FSIZE_KEY, v); applyReadingPrefs(); }
    if (minus) minus.addEventListener('click', function () { step(-1); });
    if (plus) plus.addEventListener('click', function () { step(1); });
  }

  // ---------- 收藏 ----------
  function syncFavBtns() {
    var on = XL.isFav(META.id);
    $all('[data-fav-toggle]').forEach(function (b) {
      b.classList.toggle('on', on);
      var svg = b.querySelector('svg'); if (svg) svg.setAttribute('fill', on ? 'currentColor' : 'none');
      var lbl = b.querySelector('.fav-lbl'); if (lbl) lbl.textContent = on ? '已收藏' : '收藏';
    });
  }
  function bindFav() {
    $all('[data-fav-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var on = XL.toggleFav(META.id);
        syncFavBtns();
        XL.toast(on ? '已加入收藏 ★' : '已取消收藏');
        if (window.XLStats) window.XLStats.fav(META.id, on);
      });
    });
    syncFavBtns();
  }

  // ---------- 图片放大 ----------
  function bindLightbox() {
    var lb = $('#lightbox');
    if (!lb || !article) return;
    var imgEl = lb.querySelector('img');
    $all('img', article).forEach(function (im) {
      im.addEventListener('click', function () { imgEl.src = im.currentSrc || im.src; lb.classList.add('open'); });
    });
    lb.addEventListener('click', function () { lb.classList.remove('open'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') lb.classList.remove('open'); });
  }

  // ---------- 分享 ----------
  function bindShare() {
    var opts = { title: META.title, desc: META.desc, url: location.href.split('#')[0], a: META.id };
    var panelQr = $('#panelQr');
    if (panelQr) XL.drawQr(panelQr, opts.url);
    var panelShare = $('#panelShare');
    if (panelShare) panelShare.addEventListener('click', function () { XL.openShare(opts); });
    var copyBtn = $('#panelCopy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var txt = '【' + opts.title + '】' + (opts.desc ? '\n' + opts.desc : '') + '\n👉 ' + opts.url;
      Promise.resolve(XL.copyText(txt)).then(function () { XL.toast('朋友圈文案已复制'); });
    });
  }

  // ---------- 启动 ----------
  function init() {
    if (window.XLStats) window.XLStats.page({ a: META.id });
    if (article) article.addEventListener('load', onScroll, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    initToc();
    applyReadingPrefs();
    bindPrefs();
    bindFav();
    bindLightbox();
    bindShare();
    initResume();
    var dockTop = $('#dockTop'); if (dockTop) dockTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    var dockToc = $('#dockToc'); if (dockToc) dockToc.addEventListener('click', openTocSheet);
    $all('[data-close-toc]').forEach(function (b) { b.addEventListener('click', closeTocSheet); });
    var tm = $('#tocSheet'); if (tm) tm.addEventListener('click', function (e) { if (e.target === tm) closeTocSheet(); });
    // 全文搜索直达：定位到 #p-N 段落并高亮 / #sec-N 小节
    function flashHash() {
      var h = location.hash;
      if (!h || !/^#(p|sec)-\d+$/.test(h)) return;
      var el = null;
      try { el = document.querySelector(h); } catch (e) { }
      if (!el) return;
      if (h.indexOf('#p-') === 0) {
        el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
        setTimeout(function () { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 80);
        setTimeout(function () { el.classList.remove('hit'); }, 5200);
      } else {
        setTimeout(function () { el.scrollIntoView({ block: 'start' }); }, 80);
      }
    }
    flashHash();
    window.addEventListener('hashchange', flashHash);
    onScroll();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
