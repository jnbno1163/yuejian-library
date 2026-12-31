/* 首页逻辑：分类筛选 / 搜索 / 排序 / 收藏 / 阅读进度 / 站点二维码
   作者：CC杰 */
(function () {
  'use strict';
  var XL = window.XL;
  var $ = XL.$, $all = XL.$all;
  var list = window.__ARTICLES__ || [];
  var state = { cat: 'all', q: '', sort: 'order', favOnly: false };

  var CAT_COLOR = {};
  list.forEach(function (a) { if (!CAT_COLOR[a.cat]) CAT_COLOR[a.cat] = a.color || '#8b5cf6'; });
  var ART = {};
  list.forEach(function (a) { ART[a.id] = a; });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function renderChips() {
    var box = $('#chips');
    if (!box) return;
    var counts = { all: list.length };
    list.forEach(function (a) { counts[a.cat] = (counts[a.cat] || 0) + 1; });
    var html = '<button class="chip' + (state.cat === 'all' ? ' active' : '') + '" data-cat="all">全部<span class="n">' + counts.all + '</span></button>';
    Object.keys(CAT_COLOR).forEach(function (c) {
      html += '<button class="chip' + (state.cat === c ? ' active' : '') + '" data-cat="' + esc(c) + '" style="--cc:' + CAT_COLOR[c] + '">' +
        '<span class="cdot" style="background:' + CAT_COLOR[c] + ';box-shadow:0 0 8px ' + CAT_COLOR[c] + '"></span>' +
        esc(c) + '<span class="n">' + (counts[c] || 0) + '</span></button>';
    });
    if (XL.getFavs().length) {
      html += '<button class="chip' + (state.favOnly ? ' active' : '') + '" data-cat="__fav">★ 我的收藏<span class="n">' + XL.getFavs().length + '</span></button>';
    }
    box.innerHTML = html;
    $all('.chip', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var c = b.dataset.cat;
        if (c === '__fav') { state.favOnly = !state.favOnly; }
        else { state.cat = c; state.favOnly = false; }
        renderChips(); renderCards();
      });
    });
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var favs = XL.getFavs();
    var arr = list.filter(function (a) {
      if (state.cat !== 'all' && a.cat !== state.cat) return false;
      if (state.favOnly && favs.indexOf(a.id) < 0) return false;
      if (q) {
        var hay = [a.title, a.title_orig, a.author, a.handle, a.summary, a.cat, a.platform || '', (a.tags || []).join(' ')].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    if (state.sort === 'hot') arr.sort(function (x, y) { return (y.views || 0) - (x.views || 0); });
    else if (state.sort === 'new') arr.sort(function (x, y) { return (y.date || '').localeCompare(x.date || ''); });
    else arr.sort(function (x, y) { return (x.order || 0) - (y.order || 0); });
    return arr;
  }

  function renderCards() {
    var grid = $('#grid');
    if (!grid) return;
    var arr = filtered();
    var readMap = XL.getReadMap();
    var favs = XL.getFavs();
    if (!arr.length) {
      grid.innerHTML = '<div class="empty">没有找到匹配的文章，换个关键词试试～</div>';
      return;
    }
    grid.innerHTML = arr.map(function (a) {
      var cc = a.color || CAT_COLOR[a.cat] || '#8b5cf6';
      var pct = Math.min(100, readMap[a.id] || 0);
      var fav = favs.indexOf(a.id) >= 0;
      var media = a.cover
        ? '<img src="' + esc(a.cover) + '" alt="' + esc(a.title) + '" loading="lazy">'
        : '<div class="fallback">' + esc(a.id) + '</div>';
      var status = pct >= 92 ? '<span class="badge-read">✓ 已读完</span>' : (pct > 2 ? '<span>已读 ' + pct + '%</span>' : '<span>中文精译 · ' + a.mins + ' 分钟</span>');
      return '<article class="card" style="--cc:' + cc + '">' +
        '<a class="card-media" href="' + esc(a.url) + '" aria-label="' + esc(a.title) + '">' + media +
        '<span class="card-no">NO.' + esc(a.id) + '</span>' +
        '<span class="cat-pill"><i></i>' + esc(a.cat) + '</span></a>' +
        '<div class="card-body">' +
        '<a href="' + esc(a.url) + '"><h3 class="card-title">' + esc(a.title) + '</h3></a>' +
        '<p class="card-desc">' + esc(a.summary) + '</p>' +
        '<div class="card-meta">' +
        (a.avatar ? '<img class="avatar" src="' + esc(a.avatar) + '" alt="" loading="lazy">' : '') +
        '<span class="who">' + esc(a.author) + '</span><span class="sep">·</span><span>' + esc(a.date) + '</span>' +
        (a.platform ? '<span class="plat" title="原文来源">' + esc(a.platform) + '</span>' : '') +
        '</div>' +
        '<div class="card-foot">' +
        '<div class="card-stats">' +
        '<span title="原帖浏览量"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' + XL.fmtNum(a.views) + '</span>' +
        '<span title="中文全文字数">' + XL.fmtNum(a.words) + '字</span>' +
        (window.__AUDIO__ && window.__AUDIO__[a.id] ? '<span title="语音听书（晓晓朗读）">' + (window.XLI ? XLI.headphones : '') + Math.round((window.__AUDIO__[a.id].total || 0) / 60) + '分</span>' : '') +
        '</div>' + status +
        '<button class="fav-btn' + (fav ? ' on' : '') + '" data-fav="' + esc(a.id) + '" title="收藏" aria-label="收藏">' +
        '<svg viewBox="0 0 24 24" fill="' + (fav ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg></button>' +
        '</div></div>' +
        '<div class="card-progress"><i style="width:' + pct + '%"></i></div>' +
        '</article>';
    }).join('');
    $all('[data-fav]', grid).forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var on = XL.toggleFav(b.dataset.fav);
        b.classList.toggle('on', on);
        var svg = b.querySelector('svg'); if (svg) svg.setAttribute('fill', on ? 'currentColor' : 'none');
        XL.toast(on ? '已加入收藏 ★' : '已取消收藏');
        renderChips();
      });
    });
  }

  // ---------- 全文搜索（命中正文段落 → 直达 + 高亮） ----------
  var IDX = window.__SEARCH_INDEX__ || {};
  function renderSearchHits(qRaw) {
    var box = $('#searchHits');
    if (!box) return;
    var q = String(qRaw || '').trim().toLowerCase();
    if (q.length < 2) { box.hidden = true; box.innerHTML = ''; return; }
    var hits = [], total = 0;
    Object.keys(IDX).forEach(function (id) {
      var per = 0, blocks = IDX[id];
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        var pos = b.t.toLowerCase().indexOf(q);
        if (pos >= 0) {
          total++;
          if (per < 3 && hits.length < 18) { per++; hits.push({ id: id, a: b.a, t: b.t, pos: pos, len: q.length, h: b.h }); }
        }
      }
    });
    box.innerHTML = '';
    box.hidden = false;
    if (!total) {
      var e = document.createElement('div');
      e.className = 'sh-empty';
      e.textContent = '正文未命中「' + qRaw.trim() + '」';
      box.appendChild(e);
      return;
    }
    var head = document.createElement('div');
    head.className = 'sh-head';
    head.textContent = '全文命中 ' + total + ' 处 · 点击直达段落并高亮';
    box.appendChild(head);
    hits.forEach(function (hit) {
      var art = ART[hit.id] || {};
      var a = document.createElement('a');
      a.className = 'sh-row';
      a.href = 'article/' + hit.id + '.html#' + hit.a;
      var meta = document.createElement('span');
      meta.className = 'sh-meta';
      meta.textContent = (art.cat || '') + ' · ' + (art.title || ('NO.' + hit.id)) + (hit.h ? ' · 小节' : '');
      var sn = document.createElement('span');
      sn.className = 'sh-sn';
      var s0 = Math.max(0, hit.pos - 26), s1 = Math.min(hit.t.length, hit.pos + hit.len + 38);
      sn.appendChild(document.createTextNode((s0 > 0 ? '…' : '') + hit.t.slice(s0, hit.pos)));
      var mk = document.createElement('mark');
      mk.textContent = hit.t.slice(hit.pos, hit.pos + hit.len);
      sn.appendChild(mk);
      sn.appendChild(document.createTextNode(hit.t.slice(hit.pos + hit.len, s1) + (s1 < hit.t.length ? '…' : '')));
      a.appendChild(meta);
      a.appendChild(sn);
      box.appendChild(a);
    });
  }

  function bind() {
    var s = $('#search');
    if (s) s.addEventListener('input', function () { state.q = s.value; renderCards(); renderSearchHits(s.value); });
    var sel = $('#sort');
    if (sel) sel.addEventListener('change', function () { state.sort = sel.value; renderCards(); });
    var t = $('[data-theme-toggle]'); // 由 share.js 绑定
    var topQr = $('#heroQr');
    if (topQr) {
      if (/^https?:/.test(location.protocol)) XL.drawQr(topQr, location.href.split('#')[0]);
      else {
        var box = topQr.parentElement;
        topQr.style.display = 'none';
        var tip = document.createElement('div');
        tip.className = 'qr-url';
        tip.textContent = '请通过下方 serve.py 启动的 http 地址访问本页，二维码才会指向手机可访问的局域网地址';
        box.appendChild(tip);
      }
    }
    var saveBtn = $('#saveSiteQr');
    if (saveBtn) saveBtn.addEventListener('click', function () {
      XL.saveQr($('#heroQr'), 'X年度长文库');
      if (window.XLStats) window.XLStats.share('', 'qr');
    });
    // 名片二维码（vCard：扫码存联系人）
    var vc = $('#vcardQr');
    if (vc) {
      var vfull = 'BEGIN:VCARD\nVERSION:3.0\nFN:廖洲萍\nTITLE:创始人·AI转型顾问\nORG:赣州市范式序合科技有限公司\nTEL:+8615297835569\nEMAIL:Jnbno1@163.com\nEND:VCARD';
      try { QRCodeGen.toCanvas(vc, vfull, 108); }
      catch (e) {
        try { QRCodeGen.toCanvas(vc, 'BEGIN:VCARD\nVERSION:3.0\nFN:廖洲萍\nTEL:+8615297835569\nEND:VCARD', 108); } catch (e2) { }
      }
    }
    var sc = window.__SITE_CONFIG__ || {};
    var shareOpts = {
      title: (sc.site_name || '阅见 · 藏书馆') + '｜2026 年度精选长文 · 中文精译',
      desc: '从 X、Substack、独立研究机构精选的全球长文，本地 AI 中文精译，微信扫码即读',
      url: location.href.split('#')[0]
    };
    ['#shareSiteBtn', '#shareSiteBtn2', '#shareSiteBtn3'].forEach(function (sel) {
      var b = $(sel);
      if (b) b.addEventListener('click', function () { XL.openShare(shareOpts); });
    });
    var copyBtn = $('#copySiteLink');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      Promise.resolve(XL.copyText(location.href.split('#')[0])).then(function () { XL.toast('本站链接已复制'); });
    });
    var urlText = $('#siteUrlText');
    if (urlText && /^https?:/.test(location.protocol)) urlText.textContent = location.href.split('#')[0];
  }

  // ---------- Live 台账卡片：迷你趋势（近 14 日浏览） ----------
  var lastSnap = null;
  function drawSpark(snap) {
    var cv = $('#heroSpark');
    if (!cv || !snap) return;
    lastSnap = snap;
    var days = (snap.daily || []).slice(-14);
    while (days.length < 14) days.unshift({ d: '', pv: 0, uv: 0 });
    var dpr = Math.max(2, window.devicePixelRatio || 1);
    var w = cv.clientWidth || 300, h = 58;
    cv.width = w * dpr; cv.height = h * dpr;
    var ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    var cs = getComputedStyle(document.documentElement);
    var blue = (cs.getPropertyValue('--viz-blue') || '#338ced').trim();
    var grid = (cs.getPropertyValue('--viz-grid') || '#222a47').trim();
    var max = Math.max.apply(null, days.map(function (d) { return d.pv || 0; }).concat([1]));
    var padT = 6, padB = 4, n = days.length;
    var X = function (i) { return n === 1 ? w / 2 : (i / (n - 1)) * (w - 8) + 4; };
    var Y = function (v) { return padT + (1 - v / max) * (h - padT - padB); };
    // 基线
    ctx.strokeStyle = grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, h - 0.5); ctx.lineTo(w, h - 0.5); ctx.stroke();
    var any = days.some(function (d) { return d.pv > 0; });
    if (!any) {
      ctx.fillStyle = (cs.getPropertyValue('--text-3') || '#6f7899').trim();
      ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('暂无浏览记录，访问会实时记入台账', w / 2, h / 2 - 2);
      return;
    }
    // 面积
    ctx.beginPath();
    ctx.moveTo(X(0), h);
    days.forEach(function (d, i) { ctx.lineTo(X(i), Y(d.pv || 0)); });
    ctx.lineTo(X(n - 1), h); ctx.closePath();
    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, blue + '55'); grad.addColorStop(1, blue + '05');
    ctx.fillStyle = grad; ctx.fill();
    // 折线
    ctx.beginPath();
    days.forEach(function (d, i) { var x = X(i), y = Y(d.pv || 0); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.strokeStyle = blue; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    // 末端圆点
    var lx = X(n - 1), ly = Y(days[n - 1].pv || 0);
    ctx.beginPath(); ctx.arc(lx, ly, 4, 0, Math.PI * 2); ctx.fillStyle = blue; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = (cs.getPropertyValue('--surface-solid') || '#10142a').trim(); ctx.stroke();
  }
  if (window.XLStats) window.XLStats.page({ a: '' });
  document.addEventListener('xl-snap', function (e) { drawSpark(e.detail); });
  if (window.XLStats) window.XLStats.ticker().then(function (s) { if (s) drawSpark(s); });
  try {
    new MutationObserver(function () { if (lastSnap) drawSpark(lastSnap); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  } catch (e) { }

  renderChips();
  renderCards();
  bind();
  // 从阅读页返回时刷新进度
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { renderChips(); renderCards(); } });
})();
