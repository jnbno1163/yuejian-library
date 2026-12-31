/* 我的藏书馆 + 阅读报告卡 + 金句卡 + 选句浮钮（首页与文章页共用）
   作者：CC杰 — 纯本地数据（收藏/进度在 localStorage），Canvas 1080×1440 分享卡 */
(function () {
  'use strict';
  var XL = window.XL, $ = XL.$, $all = XL.$all;
  var ARTS = window.__ARTICLES__ || [];
  var AUDIO = window.__AUDIO__ || {};
  var I = window.XLI || {};
  var ART = {};
  ARTS.forEach(function (a) { ART[a.id] = a; });
  var P = /\/article\//.test(location.pathname) ? '../' : '';   // 相对站点根前缀
  var BRAND = '阅见 · 藏书馆', BRAND_EN = 'YUEJIAN · LONGFORM ARCHIVE';
  var COLORS = { done: '#00a888', reading: '#338ced', fav: '#9887ef' };
  var tab = 'all';

  function homeUrl() { return location.href.split('#')[0].replace(/article\/[^\/]*$/, ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtNum(n) { n = +n || 0; return n >= 1e4 ? (n / 1e4).toFixed(1).replace(/\.0$/, '') + ' 万' : n.toLocaleString('en-US'); }

  // ---------- 数据 ----------
  function data() {
    var favs = XL.getFavs(), read = XL.getReadMap();
    return ARTS.map(function (a) {
      var pct = Math.min(100, +(read[a.id] || 0));
      return { id: a.id, title: a.title, cat: a.cat, color: a.color, cover: a.cover, words: a.words, mins: a.mins, url: a.url,
               fav: favs.indexOf(a.id) >= 0, pct: pct, done: pct >= 92, reading: pct >= 3 && pct < 92, audio: AUDIO[a.id] ? Math.round((AUDIO[a.id].total || 0) / 60) : 0 };
    });
  }

  // ---------- 藏书馆抽屉 ----------
  var shelfMask = $('#shelfMask');
  function renderShelf() {
    if (!shelfMask) return;
    var d = data();
    var fav = d.filter(function (x) { return x.fav; });
    var reading = d.filter(function (x) { return x.reading; });
    var done = d.filter(function (x) { return x.done; });
    var readWords = d.filter(function (x) { return x.pct >= 3; }).reduce(function (s, x) { return s + (x.words || 0); }, 0);
    $('#shelfStats').innerHTML =
      '<div class="ss"><b>' + fav.length + '</b><span>已收藏</span></div>' +
      '<div class="ss"><b>' + reading.length + '</b><span>在读</span></div>' +
      '<div class="ss"><b>' + done.length + '</b><span>已读完</span></div>' +
      '<div class="ss"><b>' + esc(fmtNum(readWords)) + '</b><span>累计阅读字数</span></div>';
    var tabs = [['all', '全部馆藏', fav.length + reading.filter(function (x) { return !x.fav; }).length + done.filter(function (x) { return !x.fav && !x.reading; }).length],
                ['shelf', '我的收藏', fav.length], ['reading', '在读', reading.length], ['done', '已读完', done.length]];
    $('#shelfTabs').innerHTML = tabs.map(function (t) {
      return '<button class="shelf-tab' + (tab === t[0] ? ' on' : '') + '" data-tab="' + t[0] + '">' + esc(t[1]) + ' <i>' + t[2] + '</i></button>';
    }).join('');
    var list;
    if (tab === 'shelf') list = fav; else if (tab === 'reading') list = reading; else if (tab === 'done') list = done;
    else list = fav.concat(reading.filter(function (x) { return !x.fav; }), done.filter(function (x) { return !x.fav && !x.reading; }));
    var box = $('#shelfList');
    if (!list.length) {
      box.innerHTML = '<div class="shelf-empty">' + (tab === 'shelf' ? '还没有收藏：在文章页点右上角 ★，或点首页卡片右下角的星标。' : (tab === 'reading' || tab === 'done' ? '读完进度会自动记在这里：打开一篇文章读几段试试。' : '你的藏书馆还是空的：去首页挑一篇开始读吧。')) + '</div>';
    } else {
      box.innerHTML = list.map(function (x) {
        var stateTxt = x.done ? '已读完' : (x.reading ? '已读 ' + Math.round(x.pct) + '%' : (x.fav ? '已收藏 · 待读' : '未开始'));
        return '<div class="shelf-row" data-go="' + esc(x.url) + '">' +
          '<div class="sr-cover"><img src="' + P + esc(x.cover) + '" alt="" loading="lazy"></div>' +
          '<div class="sr-main"><div class="sr-meta"><i style="background:' + esc(x.color) + '"></i>' + esc(x.cat) + ' · ' + esc(x.mins) + ' 分钟' + (x.audio ? ' · 听 ' + x.audio + ' 分钟' : '') + '</div>' +
          '<div class="sr-title">' + esc(x.title) + '</div>' +
          '<div class="sr-prog"><span class="sr-track"><i style="width:' + Math.round(x.pct) + '%"></i></span><span class="sr-pct">' + esc(stateTxt) + '</span></div></div>' +
          '<button class="sr-star' + (x.fav ? ' on' : '') + '" data-fav="' + esc(x.id) + '" title="收藏/取消" aria-label="收藏">' + (x.fav ? (I.starFill || '★') : (I.star || '☆')) + '</button>' +
          '</div>';
      }).join('');
    }
    $all('#shelfTabs .shelf-tab').forEach(function (b) { b.addEventListener('click', function () { tab = b.dataset.tab; renderShelf(); }); });
    $all('#shelfList .shelf-row').forEach(function (r) {
      r.addEventListener('click', function (e) { if (e.target.closest('[data-fav]')) return; location.href = P + r.dataset.go; });
    });
    $all('#shelfList [data-fav]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); XL.toggleFav(b.dataset.fav); renderShelf(); });
    });
  }
  function openShelf() { if (!shelfMask) return; renderShelf(); shelfMask.classList.add('open'); shelfMask.setAttribute('aria-hidden', 'false'); }
  function closeShelf() { if (shelfMask) { shelfMask.classList.remove('open'); shelfMask.setAttribute('aria-hidden', 'true'); } }
  if (shelfMask) {
    shelfMask.addEventListener('click', function (e) { if (e.target === shelfMask) closeShelf(); });
    $all('[data-close-shelf]', shelfMask).forEach(function (b) { b.addEventListener('click', closeShelf); });
  }
  $all('[data-open-shelf], #openShelfBtn').forEach(function (b) { b.addEventListener('click', openShelf); });

  // ---------- Canvas 基础（圆角 / 换行 / 渐变字） ----------
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function wrap(ctx, text, maxW) {
    var lines = [], cur = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (ch === '\n') { lines.push(cur); cur = ''; continue; }
      if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; }
      else cur += ch;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function drawCoverBg(ctx, W, H, accent, accent2) {
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#070a16'); g.addColorStop(0.5, '#0c1226'); g.addColorStop(1, '#0a1024');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var r1 = ctx.createRadialGradient(W * 0.88, H * 0.06, 0, W * 0.88, H * 0.06, W * 0.62);
    r1.addColorStop(0, accent + '55'); r1.addColorStop(1, accent + '00');
    ctx.fillStyle = r1; ctx.fillRect(0, 0, W, H);
    var r2 = ctx.createRadialGradient(W * 0.05, H * 0.95, 0, W * 0.05, H * 0.95, W * 0.6);
    r2.addColorStop(0, (accent2 || '#22d3ee') + '33'); r2.addColorStop(1, (accent2 || '#22d3ee') + '00');
    ctx.fillStyle = r2; ctx.fillRect(0, 0, W, H);
    // 点阵
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    for (var y = 40; y < H * 0.55; y += 34) for (var x = 40; x < W * 0.6; x += 34) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 6.3); ctx.fill(); }
    // 装饰圆环
    ctx.strokeStyle = accent + '44'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W - 60, H - 120, 230, 0, 6.3); ctx.stroke();
    ctx.strokeStyle = accent + '2a';
    ctx.beginPath(); ctx.arc(W - 60, H - 120, 150, 0, 6.3); ctx.stroke();
  }
  function drawBrandHead(ctx, W, accent, subtitle) {
    // 阅字标
    var lg = ctx.createLinearGradient(84, 68, 152, 136);
    lg.addColorStop(0, '#8b5cf6'); lg.addColorStop(1, '#22d3ee');
    rr(ctx, 84, 68, 68, 68, 18); ctx.fillStyle = lg; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 36px "Microsoft YaHei","PingFang SC",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('阅', 118, 104);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f2f4ff'; ctx.font = '800 38px "Microsoft YaHei","PingFang SC",sans-serif';
    ctx.fillText(BRAND, 168, 102);
    ctx.fillStyle = '#93a0c8'; ctx.font = '500 19px Consolas,"Courier New",monospace';
    ctx.fillText(BRAND_EN, 170, 130);
    ctx.textAlign = 'right'; ctx.fillStyle = accent; ctx.font = '700 22px Consolas,monospace';
    var d = new Date();
    ctx.fillText(d.getFullYear() + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + ('0' + d.getDate()).slice(-2), W - 84, 104);
    if (subtitle) { ctx.fillStyle = '#93a0c8'; ctx.font = '500 19px Consolas,monospace'; ctx.fillText(subtitle, W - 84, 132); }
    ctx.textAlign = 'left';
  }
  function drawQr(ctx, x, y, size, url) {
    rr(ctx, x, y, size, size, 18); ctx.fillStyle = '#fff'; ctx.fill();
    try {
      var tmp = document.createElement('canvas');
      window.QRCodeGen.toCanvas(tmp, url, size - 20);
      ctx.drawImage(tmp, x + 10, y + 10, size - 20, size - 20);
      return true;
    } catch (e) { return false; }
  }
  function download(canvas, name) {
    try {
      var a = document.createElement('a');
      a.download = name.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 48) + '.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
      XL.toast('已保存到下载目录 · 去相册/朋友圈发布吧');
    } catch (e) { XL.toast('保存失败，请长按图片保存'); }
  }
  function shareCanvas(canvas, name, text) {
    if (!navigator.share) { XL.toast('当前浏览器不支持系统分享，请先保存图片'); return; }
    canvas.toBlob(function (blob) {
      try {
        var f = new File([blob], name + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: name, text: text || '' }).catch(function () { });
        else XL.toast('请先点「保存图片」再发朋友圈');
      } catch (e) { XL.toast('请先点「保存图片」再发朋友圈'); }
    }, 'image/png');
  }

  // ---------- 阅读报告卡 ----------
  var reportMask = $('#reportMask');
  function preload(srcs) {
    return Promise.all(srcs.map(function (s) { return new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = s; }); }));
  }
  function drawReport() {
    var cv = $('#reportCanvas'); if (!cv) return;
    var W = 1080, H = 1440;
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var d = data();
    var done = d.filter(function (x) { return x.done; }), reading = d.filter(function (x) { return x.reading; }), fav = d.filter(function (x) { return x.fav; });
    var readArts = d.filter(function (x) { return x.pct >= 3; });
    var words = readArts.reduce(function (s, x) { return s + (x.words || 0); }, 0);
    var catCount = {};
    readArts.concat(fav).forEach(function (x) { catCount[x.cat] = (catCount[x.cat] || 0) + 1; });
    var cats = Object.keys(catCount).sort(function (a, b) { return catCount[b] - catCount[a]; }).slice(0, 4);
    var shelfArts = done.concat(reading, fav).filter(function (x, i, arr) { return arr.indexOf(x) === i; }).slice(0, 5);
    var covers = shelfArts.map(function (x) { return P + x.cover; });
    preload(covers).then(function (imgs) {
      drawCoverBg(ctx, W, H, '#338ced', '#9887ef');
      drawBrandHead(ctx, W, '#338ced', 'READING REPORT');
      // 标题
      ctx.fillStyle = '#f2f4ff'; ctx.font = '800 84px "Microsoft YaHei","PingFang SC",sans-serif';
      ctx.fillText('我的阅读报告', 84, 290);
      ctx.fillStyle = '#aab4d4'; ctx.font = '500 30px "Microsoft YaHei","PingFang SC",sans-serif';
      ctx.fillText('在阅见读过的每一篇，都会记在这里。', 86, 344);
      var bg = ctx.createLinearGradient(84, 0, 260, 0); bg.addColorStop(0, '#338ced'); bg.addColorStop(1, '#22d3ee');
      rr(ctx, 86, 368, 150, 6, 3); ctx.fillStyle = bg; ctx.fill();
      // KPI 三栏
      var kx = [86, 410, 734], nums = [done.length, reading.length, fav.length], labels = ['已读完（篇）', '在读（篇）', '收藏（篇）'];
      for (var i = 0; i < 3; i++) {
        ctx.fillStyle = ['#eef1ff', '#eef1ff', '#eef1ff'][i];
        ctx.font = '800 110px Consolas,"Courier New",monospace';
        ctx.fillText(String(nums[i]), kx[i], 520);
        ctx.fillStyle = '#93a0c8'; ctx.font = '500 28px "Microsoft YaHei","PingFang SC",sans-serif';
        ctx.fillText(labels[i], kx[i] + 4, 566);
      }
      // 字数面板
      rr(ctx, 84, 588, W - 168, 132, 26); ctx.fillStyle = 'rgba(255,255,255,.055)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#93a0c8'; ctx.font = '500 26px "Microsoft YaHei",sans-serif';
      ctx.fillText('累计阅读字数', 120, 636);
      ctx.fillStyle = '#f2f4ff'; ctx.font = '800 62px Consolas,"Courier New",monospace';
      ctx.fillText(fmtNum(words) + ' 字', 120, 702);
      ctx.fillStyle = '#aab4d4'; ctx.font = '500 25px "Microsoft YaHei",sans-serif'; ctx.textAlign = 'right';
      ctx.fillText('来自 ' + readArts.length + ' 篇文章', W - 120, 698);
      ctx.textAlign = 'left';
      // 分类偏好
      ctx.fillStyle = '#f2f4ff'; ctx.font = '700 32px "Microsoft YaHei",sans-serif';
      ctx.fillText('阅读偏好', 86, 772);
      var top = readArts.concat(fav); var maxC = Math.max.apply(null, cats.map(function (c) { return catCount[c]; }).concat([1]));
      var catColors = { '认知与成长': '#9887ef', 'AI 与科技': '#338ced', '深度调查': '#e76624', '工程与实践': '#00a888', '商业与宏观': '#e24d8b', '科学与人文': '#d28e05' };
      if (!cats.length) { ctx.fillStyle = '#7f8bb0'; ctx.font = '500 28px "Microsoft YaHei",sans-serif'; ctx.fillText('读一篇后，这里会出现你的阅读偏好', 86, 830); }
      cats.forEach(function (c, i) {
        var y = 816 + i * 54;
        ctx.fillStyle = '#cdd6ef'; ctx.font = '500 28px "Microsoft YaHei",sans-serif';
        ctx.fillText(c, 86, y + 6);
        rr(ctx, 300, y - 16, 560, 22, 11); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill();
        rr(ctx, 300, y - 16, Math.max(22, 560 * catCount[c] / maxC), 22, 11); ctx.fillStyle = catColors[c] || '#338ced'; ctx.fill();
        ctx.fillStyle = '#f2f4ff'; ctx.font = '700 26px Consolas,monospace'; ctx.textAlign = 'right';
        ctx.fillText(catCount[c] + ' 篇', W - 90, y + 6); ctx.textAlign = 'left';
      });
      // 书架封面
      if (imgs.length) {
        ctx.fillStyle = '#f2f4ff'; ctx.font = '700 32px "Microsoft YaHei",sans-serif';
        ctx.fillText('我的馆藏', 86, 1082);
        var cw = 152, ch = 96, gap = 16, x0 = 86, y0 = 1104;
        imgs.forEach(function (im, i) {
          var x = x0 + i * (cw + gap);
          ctx.save(); rr(ctx, x, y0, cw, ch, 16); ctx.clip();
          if (im) {
            var s = Math.max(cw / im.width, ch / im.height);
            var dw = im.width * s, dh = im.height * s;
            ctx.drawImage(im, x + (cw - dw) / 2, y0 + (ch - dh) / 2, dw, dh);
          } else { ctx.fillStyle = '#1a2140'; ctx.fillRect(x, y0, cw, ch); }
          ctx.restore();
          ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 1.5; rr(ctx, x, y0, cw, ch, 16); ctx.stroke();
        });
      }
      // 页脚：二维码 + 品牌
      var qrOk = drawQr(ctx, 86, 1236, 124, homeUrl());
      ctx.fillStyle = '#cdd6ef'; ctx.font = '600 30px "Microsoft YaHei",sans-serif';
      ctx.fillText(qrOk ? '微信扫码 · 一起读长文' : '阅见 · 藏书馆', 236, 1296);
      ctx.fillStyle = '#7f8bb0'; ctx.font = '500 22px Consolas,monospace';
      ctx.fillText('YUEJIAN · LONGFORM ARCHIVE', 238, 1336);
      ctx.textAlign = 'right'; ctx.fillStyle = '#7f8bb0'; ctx.font = '500 22px Consolas,monospace';
      ctx.fillText('READ · THINK · DECIDE', W - 84, 1336);
      ctx.textAlign = 'left';
      // 底部细线
      ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(84, H - 46, W - 168, 1);
    });
  }
  function openReport() { if (!reportMask) return; reportMask.classList.add('open'); reportMask.setAttribute('aria-hidden', 'false'); drawReport(); }
  function closeReport() { if (reportMask) { reportMask.classList.remove('open'); reportMask.setAttribute('aria-hidden', 'true'); } }
  if (reportMask) {
    reportMask.addEventListener('click', function (e) { if (e.target === reportMask) closeReport(); });
    $all('[data-close-report]', reportMask).forEach(function (b) { b.addEventListener('click', closeReport); });
  }
  var makeBtn = $('#makeReportBtn');
  if (makeBtn) makeBtn.addEventListener('click', function () { closeShelf(); openReport(); });
  var rs = $('#reportSaveBtn'); if (rs) rs.addEventListener('click', function () { var d = new Date(); download($('#reportCanvas'), '阅见_我的阅读报告_' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2)); });
  var rsh = $('#reportShareBtn'); if (rsh) rsh.addEventListener('click', function () { shareCanvas($('#reportCanvas'), '我的阅读报告', '我在阅见 · 藏书馆的阅读报告'); });

  // ---------- 金句卡 ----------
  var quoteMask = $('#quoteMask');
  var Q = { text: '', idx: 0, list: [] };
  function drawQuote() {
    var cv = $('#quoteCanvas'); if (!cv) return;
    var W = 1080, H = 1440;
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var META = window.__META__ || {};
    var art = ART[META.id] || {};
    var accent = art.color || '#338ced';
    var text = (Q.text || '').replace(/\s+/g, ' ').trim();
    if (text.length > 190) text = text.slice(0, 190) + '…';
    drawCoverBg(ctx, W, H, accent, '#22d3ee');
    drawBrandHead(ctx, W, accent, art.cat || '');
    // 巨型引号
    ctx.fillStyle = accent + '66'; ctx.font = '800 240px Georgia,serif';
    ctx.fillText('“', 56, 330);
    // 引文（自动字号 + 垂直居中）
    var size = text.length <= 30 ? 78 : (text.length <= 60 ? 64 : (text.length <= 110 ? 52 : 44));
    ctx.font = '700 ' + size + 'px "Microsoft YaHei","PingFang SC",sans-serif';
    var maxW = W - 190;
    var lines = wrap(ctx, text, maxW);
    if (lines.length > 11) { lines = lines.slice(0, 11); lines[10] = lines[10].slice(0, -1) + '…'; }
    var lh = Math.round(size * 1.62);
    var blockH = lines.length * lh;
    var y0 = Math.max(420, 300 + (760 - blockH) / 2);
    ctx.fillStyle = '#f4f6ff'; ctx.textBaseline = 'alphabetic';
    lines.forEach(function (ln, i) { ctx.fillText(ln, 96, y0 + i * lh); });
    // 分隔线 + 出处
    var divY = y0 + blockH + 46;
    var lg = ctx.createLinearGradient(96, 0, 520, 0); lg.addColorStop(0, accent); lg.addColorStop(1, accent + '00');
    ctx.fillStyle = lg; ctx.fillRect(96, divY, 120, 6);
    ctx.fillStyle = '#dfe5fb'; ctx.font = '700 40px "Microsoft YaHei","PingFang SC",sans-serif';
    var srcTitle = '《' + (META.title || '') + '》';
    while (ctx.measureText(srcTitle).width > W - 192 && srcTitle.length > 6) srcTitle = srcTitle.slice(0, -2) + '…》';
    ctx.fillText(srcTitle, 96, divY + 82);
    ctx.fillStyle = '#93a0c8'; ctx.font = '500 30px "Microsoft YaHei","PingFang SC",sans-serif';
    ctx.fillText((META.author || '') + ' · 阅见 · 藏书馆 中文精译', 96, divY + 134);
    // 页脚二维码
    var qrOk = drawQr(ctx, 86, 1232, 124, homeUrl());
    ctx.fillStyle = '#cdd6ef'; ctx.font = '600 30px "Microsoft YaHei",sans-serif';
    ctx.fillText(qrOk ? '微信扫码 · 阅读全文' : BRAND, 236, 1292);
    ctx.fillStyle = '#7f8bb0'; ctx.font = '500 22px Consolas,monospace';
    ctx.fillText('NO.' + (META.id || '') + ' · ' + BRAND_EN, 238, 1332);
    ctx.textAlign = 'right'; ctx.fillStyle = '#7f8bb0'; ctx.font = '500 22px Consolas,monospace';
    ctx.fillText('READ · THINK · DECIDE', W - 84, 1332); ctx.textAlign = 'left';
  }
  function openQuote(text) {
    if (!quoteMask) { XL.copyText(text).then(function () { XL.toast('已复制金句'); }); return; }
    var META = window.__META__ || {};
    var quotes = (META.quotes || []);
    Q.list = quotes.slice();
    if (text) { Q.text = text; Q.idx = -1; }
    else if (quotes.length) { Q.idx = 0; Q.text = quotes[0]; }
    else { Q.idx = 0; Q.text = META.desc || META.title || ''; }
    quoteMask.classList.add('open'); quoteMask.setAttribute('aria-hidden', 'false');
    drawQuote();
  }
  function closeQuote() { if (quoteMask) { quoteMask.classList.remove('open'); quoteMask.setAttribute('aria-hidden', 'true'); } }
  if (quoteMask) {
    quoteMask.addEventListener('click', function (e) { if (e.target === quoteMask) closeQuote(); });
    $all('[data-close-quote]', quoteMask).forEach(function (b) { b.addEventListener('click', closeQuote); });
  }
  var qs = $('#quoteSaveBtn'); if (qs) qs.addEventListener('click', function () { download($('#quoteCanvas'), '阅见_金句卡_' + ((window.__META__ || {}).title || '').slice(0, 16)); });
  var qsh = $('#quoteShareBtn'); if (qsh) qsh.addEventListener('click', function () { shareCanvas($('#quoteCanvas'), '阅见金句卡', Q.text); });
  var qn = $('#quoteNextBtn');
  if (qn) qn.addEventListener('click', function () {
    var META = window.__META__ || {};
    var list = META.quotes || [];
    if (list.length) { Q.idx = (Q.idx + 1) % list.length; Q.text = list[Q.idx]; drawQuote(); }
    else { XL.toast('本篇暂无馆藏金句：请在正文里选中一句'); }
  });

  // ---------- 选句浮钮（文章页） ----------
  var selTool = null;
  function hideSel() { if (selTool) selTool.hidden = true; }
  function initSelection() {
    var bodyEl = document.querySelector('.article-body');
    if (!bodyEl || !quoteMask) return;
    selTool = document.createElement('button');
    selTool.className = 'sel-tool'; selTool.hidden = true; selTool.type = 'button';
    selTool.innerHTML = (I.sparkle || '') + '<span>金句卡</span>';
    document.body.appendChild(selTool);
    selTool.addEventListener('mousedown', function (e) { e.preventDefault(); });
    selTool.addEventListener('click', function () {
      var t = (window.getSelection ? String(window.getSelection()) : '').replace(/\s+/g, ' ').trim();
      hideSel();
      if (t) openQuote(t);
    });
    function consider(e) {
      if (e && e.target === selTool) return;
      var sel = window.getSelection && window.getSelection();
      if (!sel || sel.isCollapsed) { hideSel(); return; }
      var anchor = sel.anchorNode; var node = anchor && (anchor.nodeType === 1 ? anchor : anchor.parentElement);
      if (!node || !bodyEl.contains(node)) { hideSel(); return; }
      var txt = String(sel).replace(/\s+/g, ' ').trim();
      if (txt.length < 6 || txt.length > 320) { hideSel(); return; }
      var r = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
      if (!r) { hideSel(); return; }
      selTool.style.left = Math.max(70, Math.min(window.innerWidth - 70, r.left + r.width / 2)) + 'px';
      selTool.style.top = Math.max(70, r.top - 12) + 'px';
      selTool.hidden = false;
    }
    document.addEventListener('mouseup', function (e) { setTimeout(function () { consider(e); }, 10); });
    document.addEventListener('touchend', function (e) { setTimeout(function () { consider(e); }, 60); });
    document.addEventListener('selectionchange', function () { var s = window.getSelection && window.getSelection(); if (!s || s.isCollapsed) hideSel(); });
    window.addEventListener('scroll', hideSel, { passive: true });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideSel(); });
  }
  var qBtn = $('#quoteCardBtn');
  if (qBtn) qBtn.addEventListener('click', function () {
    var sel = (window.getSelection && String(window.getSelection())) || '';
    sel = sel.replace(/\s+/g, ' ').trim();
    if (sel.length >= 6 && sel.length <= 320) openQuote(sel);
    else openQuote('');
  });

  initSelection();
  window.XLShelf = { open: openShelf, close: closeShelf, openReport: openReport, openQuote: openQuote, data: data };
})();
