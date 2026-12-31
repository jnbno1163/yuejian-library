/* 公共交互：主题 / Toast / 复制 / 分享抽屉（二维码+朋友圈）/ 微信 JS-SDK 分享定制
   作者：CC杰 */
(function (global) {
  'use strict';
  var doc = document;
  var THEME_KEY = 'xl_theme';
  var FAV_KEY = 'xl_favs';
  var READ_KEY = 'xl_read';

  function $(sel, root) { return (root || doc).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }

  // ---------- 本地存储 ----------
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }

  // ---------- 主题 ----------
  function getTheme() { return load(THEME_KEY, 'dark'); }
  function applyTheme(t) {
    doc.documentElement.setAttribute('data-theme', t);
    save(THEME_KEY, t);
    $all('[data-theme-toggle]').forEach(function (b) {
      var sun = b.querySelector('.ic-sun'), moon = b.querySelector('.ic-moon');
      if (sun && moon) { sun.style.display = t === 'dark' ? 'block' : 'none'; moon.style.display = t === 'dark' ? 'none' : 'block'; }
    });
  }
  function toggleTheme() { applyTheme(getTheme() === 'dark' ? 'light' : 'dark'); }
  applyTheme(getTheme());

  // ---------- 收藏 ----------
  function getFavs() { return load(FAV_KEY, []); }
  function isFav(id) { return getFavs().indexOf(id) >= 0; }
  function toggleFav(id) {
    var f = getFavs(); var i = f.indexOf(id);
    if (i >= 0) f.splice(i, 1); else f.push(id);
    save(FAV_KEY, f);
    return i < 0;
  }

  // ---------- 阅读进度 ----------
  function getReadMap() { return load(READ_KEY, {}); }
  function setRead(id, pct) { var m = getReadMap(); m[id] = Math.round(pct); save(READ_KEY, m); }

  // ---------- 工具 ----------
  function toast(msg) {
    var t = $('#toast');
    if (!t) { t = doc.createElement('div'); t.id = 'toast'; t.className = 'toast'; doc.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function copyText(text) {
    if (navigator.clipboard && global.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = doc.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    doc.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = doc.execCommand('copy'); } catch (e) { }
    doc.body.removeChild(ta);
    return ok;
  }
  function fmtNum(n) {
    if (!n) return '—';
    if (n >= 1e8) return (n / 1e8).toFixed(1).replace(/\.0$/, '') + '亿';
    if (n >= 1e4) return (n / 1e4).toFixed(n >= 1e6 ? 0 : 1).replace(/\.0$/, '') + '万';
    return String(n);
  }
  function siteUrl() {
    // 优先公开部署地址（若在 build 时配置了 PUBLIC_URL），否则当前地址
    if (global.__PUBLIC_URL__) return global.__PUBLIC_URL__.replace(/\/$/, '') + location.pathname.replace(/^.*\/site\//, '/').replace(/^\/+/, '/');
    return location.href.split('#')[0];
  }

  // ---------- 分享抽屉 ----------
  var shareCtx = { title: '', desc: '', url: '', a: '' };
  function trackShare(ch) {
    try { if (global.XLStats) global.XLStats.share(shareCtx.a || '', ch); } catch (e) { }
  }
  function drawQr(canvas, url) {
    if (!canvas) return false;
    try { global.QRCodeGen.toCanvas(canvas, url, canvas.dataset.px ? +canvas.dataset.px : 200); return true; }
    catch (e) { toast(e.message || '二维码生成失败'); return false; }
  }
  function metaDesc() { var m = doc.querySelector('meta[name="description"]'); return m ? m.content : ''; }
  function openShare(opts) {
    var curA = (global.__META__ && global.__META__.id) || '';
    shareCtx = Object.assign({ title: doc.title, desc: metaDesc(), url: location.href.split('#')[0], a: curA }, opts || {});
    if (opts && !('a' in opts)) shareCtx.a = curA;
    var mask = $('#shareMask');
    if (!mask) return;
    mask.classList.add('open');
    mask.setAttribute('aria-hidden', 'false');
    drawQr($('#shareQr'), shareCtx.url);
  }
  function closeShare() {
    var mask = $('#shareMask');
    if (mask) { mask.classList.remove('open'); mask.setAttribute('aria-hidden', 'true'); }
  }
  function bindShareSheet() {
    var mask = $('#shareMask');
    if (!mask) return;
    mask.addEventListener('click', function (e) { if (e.target === mask) closeShare(); });
    $all('[data-close]', mask).forEach(function (b) { b.addEventListener('click', closeShare); });
    var b1 = $('#shCopyLink'), b2 = $('#shCopyPyq'), b3 = $('#shNative'), b4 = $('#shSaveQr');
    if (b1) b1.addEventListener('click', function () {
      Promise.resolve(copyText(shareCtx.url)).then(function () { toast('链接已复制，去微信粘贴给好友吧'); trackShare('link'); });
    });
    if (b2) b2.addEventListener('click', function () {
      var txt = '【' + shareCtx.title + '】' + (shareCtx.desc ? '\n' + shareCtx.desc : '') + '\n👉 ' + shareCtx.url;
      Promise.resolve(copyText(txt)).then(function () { toast('朋友圈文案已复制，可配二维码图片一起发'); trackShare('pyq'); });
    });
    if (b3) b3.addEventListener('click', function () {
      if (navigator.share) {
        navigator.share({ title: shareCtx.title, text: shareCtx.desc, url: shareCtx.url }).then(function () { trackShare('native'); }).catch(function () { });
      } else {
        toast('当前浏览器不支持系统分享，请用「复制链接」或扫码');
      }
    });
    if (b4) b4.addEventListener('click', function () { saveQr($('#shareQr'), shareCtx.title); trackShare('qr'); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeShare(); });
  }
  function saveQr(canvas, name) {
    if (!canvas || !canvas.width) return;
    try {
      var a = doc.createElement('a');
      a.download = (name || '二维码').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) + '_二维码.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
      toast('二维码已保存到下载目录');
    } catch (e) { toast('请长按二维码图片保存'); }
  }

  // ---------- 微信 JS-SDK 分享卡片定制（可选） ----------
  // 当 serve.py 配置了公众号 WX_APPID/WX_APPSECRET 时，/api/wx-sign 可用，自动接管分享卡片标题/摘要/缩略图
  var wxReady = false;
  function initWxShare() {
    // GitHub Pages 等纯静态托管没有 /api/wx-sign，直接跳过（避免 404 请求与报错）
    if (/\.github\.io$/i.test(location.hostname)) return;
    fetch('/api/wx-sign?url=' + encodeURIComponent(location.href.split('#')[0]), { cache: 'no-store' }).then(function (r) {
      return r.json().catch(function () { return null; });   // 始终读完响应体，避免连接悬挂
    }).then(function (cfg) {
      if (!cfg || cfg.configured === false || !cfg.appId || !cfg.signature) throw 0;
      var s = doc.createElement('script');
      s.src = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js';
      s.onload = function () {
        if (!global.wx) return;
        global.wx.config({
          debug: false, appId: cfg.appId, timestamp: cfg.timestamp, nonceStr: cfg.nonceStr,
          signature: cfg.signature, jsApiList: ['updateAppMessageShareData', 'updateTimelineShareData']
        });
        global.wx.ready(function () {
          wxReady = true;
          var meta = (global.__SHARE_META__ || {});
          var data = {
            title: meta.title || doc.title,
            desc: meta.desc || '',
            link: location.href.split('#')[0],
            imgUrl: meta.img || (doc.querySelector('.article-body img, .card-media img, .sp-qr') || {}).src || ''
          };
          if (global.wx.updateAppMessageShareData) global.wx.updateAppMessageShareData(data);
          if (global.wx.updateTimelineShareData) global.wx.updateTimelineShareData(data);
          var g = $('#wxGuide');
          if (g) g.innerHTML = '分享卡片已就绪：点击右上角 <b>···</b> → <b>分享给朋友</b> 或 <b>分享到朋友圈</b>，标题与首图会自动带出。';
        });
        global.wx.error(function () { });
      };
      doc.head.appendChild(s);
    }).catch(function () { /* 未配置公众号：使用微信原生右上角分享 */ });
  }

  // ---------- 初始化 ----------
  function initCommon() {
    $all('[data-theme-toggle]').forEach(function (b) { b.addEventListener('click', toggleTheme); });
    bindShareSheet();
    $all('[data-open-share]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.dataset.openShare, opts = null;
        try { opts = v && v !== 'auto' ? JSON.parse(v) : null; } catch (e) { opts = null; }
        openShare(opts || {});
      });
    });
    if (/^https?:/.test(location.protocol)) initWxShare();
  }

  global.XL = {
    $: $, $all: $all, load: load, save: save,
    toast: toast, copyText: copyText, fmtNum: fmtNum, siteUrl: siteUrl,
    getFavs: getFavs, isFav: isFav, toggleFav: toggleFav,
    getReadMap: getReadMap, setRead: setRead,
    openShare: openShare, closeShare: closeShare, drawQr: drawQr, saveQr: saveQr,
    get wxReady() { return wxReady; }
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', initCommon);
  else initCommon();
})(window);
