/* 语音听书播放器（仅文章页）：章节播放 / 倍速 / ±15s / 自动连播 / 进度记忆 / 锁屏 MediaSession
   作者：CC杰 — 数据来自 window.__AUDIO__[id]，文案“晓晓”（edge-tts 预生成） */
(function () {
  'use strict';
  var XL = window.XL, $ = XL.$, $all = XL.$all;
  var META = window.__META__ || { id: '00', title: document.title };
  var AUDIO = ((window.__AUDIO__ || {})[META.id]) || null;
  var I = window.XLI || {};
  var listenBtn = $('#listenBtn');
  var bar = $('#audioBar');

  function fmt(s) {
    s = Math.max(0, Math.floor(s || 0));
    var m = Math.floor(s / 60), r = s % 60;
    return ('0' + m).slice(-2) + ':' + ('0' + r).slice(-2);
  }
  if (!AUDIO || !AUDIO.sections || !AUDIO.sections.length) {
    // 暂无音频：按钮降级为提示
    if (listenBtn) { listenBtn.classList.add('disabled'); listenBtn.title = '本篇音频待生成（新增文章后运行 pipeline.py run audio）'; listenBtn.addEventListener('click', function () { XL.toast('本篇音频待生成，敬请期待'); }); }
    return;
  }
  var SEC = AUDIO.sections;
  var KEY_POS = 'xl_audio_' + META.id, KEY_SPEED = 'xl_audio_speed';
  var SPEEDS = [1, 1.25, 1.5, 2];
  var state = { i: 0, speed: +(XL.load(KEY_SPEED, 1)) || 1, started: false, dur: 0 };
  var el = new Audio();
  el.preload = 'metadata';
  el.setAttribute('playsinline', '');
  var saveTimer = null;

  // 播控按钮图标（苹果风格）
  $('#abPrev').innerHTML = I.prev || '⇤';
  $('#abNext').innerHTML = I.next || '⇥';
  $('#abBack').innerHTML = I.back || '«';
  $('#abFwd').innerHTML = I.fwd || '»';
  $('#abPlay').innerHTML = I.play || '▶';
  if (listenBtn) { listenBtn.querySelector('span').textContent = '听全文 · ' + Math.round(AUDIO.total / 60) + ' 分钟'; }

  function setPlayIcon() { $('#abPlay').innerHTML = el.paused ? (I.play || '▶') : (I.pause || '❚❚'); }
  function savePos() {
    if (!state.started) return;
    XL.save(KEY_POS, { i: state.i, t: el.currentTime || 0, ts: Date.now() });
  }
  function markToc() {
    var sec = SEC[state.i] || {};
    $all('.toc a, .toc-mob a').forEach(function (a) { a.classList.toggle('playing', a.getAttribute('href') === '#' + sec.anchor); });
  }
  function paint() {
    var sec = SEC[state.i] || {};
    $('#abTitle').textContent = (state.i + 1) + '/' + SEC.length + ' · ' + sec.title;
    var d = isFinite(el.duration) && el.duration > 0 ? el.duration : (sec.dur || 0);
    state.dur = d;
    $('#abTime').textContent = fmt(el.currentTime);
    $('#abDur').textContent = '/ ' + fmt(d);
    var pct = d ? Math.min(100, (el.currentTime || 0) / d * 100) : 0;
    $('#abProgressFill').style.width = pct + '%';
    $('#abSpeed').textContent = state.speed + '×';
    setPlayIcon();
    markToc();
  }
  function mediaMeta() {
    if (!('mediaSession' in navigator)) return;
    try {
      var sec = SEC[state.i] || {};
      var art = window.__ARTICLES__ ? (window.__ARTICLES__.filter(function (a) { return a.id === META.id; })[0] || {}) : {};
      navigator.mediaSession.metadata = new MediaMetadata({
        title: META.title + ' · ' + sec.title, artist: '阅见 · 藏书馆 · 晓晓朗读', album: '阅见 · 藏书馆', artwork: art.cover ? [{ src: '../' + art.cover, sizes: '512x512', type: 'image/jpeg' }] : []
      });
      if (navigator.mediaSession.setActionHandler) {
        navigator.mediaSession.setActionHandler('play', function () { el.play(); });
        navigator.mediaSession.setActionHandler('pause', function () { el.pause(); });
        navigator.mediaSession.setActionHandler('seekbackward', function () { seekBy(-15); });
        navigator.mediaSession.setActionHandler('seekforward', function () { seekBy(15); });
        navigator.mediaSession.setActionHandler('previoustrack', function () { go(state.i - 1); });
        navigator.mediaSession.setActionHandler('nexttrack', function () { go(state.i + 1); });
      }
    } catch (e) { }
  }
  function load(i, startT, autoplay) {
    i = Math.max(0, Math.min(SEC.length - 1, i));
    state.i = i; state.started = true;
    var sec = SEC[i];
    if (bar) bar.hidden = false;
    document.body.classList.add('has-audio-bar');
    el.src = '../' + sec.file;
    el.playbackRate = state.speed;
    el.currentTime = 0;
    el.onloadedmetadata = function () {
      if (startT > 0 && startT < (el.duration || 1e9) - 2) el.currentTime = startT;
      el.playbackRate = state.speed;
      paint();
      if (autoplay !== false) el.play().catch(function () { });
    };
    paint();
    mediaMeta();
    savePos();
  }
  function go(i) {
    if (i < 0) { el.currentTime = 0; return; }
    if (i >= SEC.length) { el.pause(); paint(); XL.toast('已听完本篇 · 感谢收听'); return; }
    load(i, 0, true);
  }
  function seekBy(dt) {
    var t = Math.max(0, Math.min((el.duration || 1e9), (el.currentTime || 0) + dt));
    el.currentTime = t;
    if (el.paused === false) el.play().catch(function () { });
    paint();
  }
  function cycleSpeed() {
    var k = SPEEDS.indexOf(state.speed); state.speed = SPEEDS[(k + 1) % SPEEDS.length];
    el.playbackRate = state.speed;
    XL.save(KEY_SPEED, state.speed);
    paint();
    XL.toast('语速 ' + state.speed + '×');
  }

  // ---------- 事件 ----------
  el.addEventListener('play', paint);
  el.addEventListener('pause', function () { paint(); savePos(); });
  el.addEventListener('timeupdate', function () {
    paint();
    if (!saveTimer) { saveTimer = setTimeout(function () { saveTimer = null; savePos(); }, 2500); }
  });
  el.addEventListener('ended', function () { go(state.i + 1); });
  el.addEventListener('error', function () { XL.toast('音频加载失败，请检查网络'); });

  $('#abPlay').addEventListener('click', function () { if (el.paused) el.play().catch(function () { }); else el.pause(); });
  $('#abPrev').addEventListener('click', function () { if ((el.currentTime || 0) > 3) { el.currentTime = 0; paint(); if (el.paused) el.play().catch(function () { }); } else go(state.i - 1); });
  $('#abNext').addEventListener('click', function () { go(state.i + 1); });
  $('#abBack').addEventListener('click', function () { seekBy(-15); });
  $('#abFwd').addEventListener('click', function () { seekBy(15); });
  $('#abSpeed').addEventListener('click', cycleSpeed);
  $('#abClose').addEventListener('click', function () { savePos(); el.pause(); el.removeAttribute('src'); el.load(); if (bar) bar.hidden = true; document.body.classList.remove('has-audio-bar'); state.started = false; $all('.toc a.playing').forEach(function (a) { a.classList.remove('playing'); }); });
  // 进度条点击/拖动跳转
  var prog = $('#abProgress'), dragging = false;
  function seekAt(ev) {
    var r = prog.getBoundingClientRect();
    var k = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
    if (state.dur) { el.currentTime = k * state.dur; paint(); }
  }
  prog.addEventListener('pointerdown', function (ev) { dragging = true; prog.setPointerCapture && prog.setPointerCapture(ev.pointerId); seekAt(ev); });
  prog.addEventListener('pointermove', function (ev) { if (dragging) seekAt(ev); });
  prog.addEventListener('pointerup', function () { dragging = false; });
  // 听全文按钮：恢复上次位置
  if (listenBtn) listenBtn.addEventListener('click', function () {
    if (state.started && bar && !bar.hidden) { if (el.paused) el.play().catch(function () { }); else el.pause(); return; }
    var saved = XL.load(KEY_POS, null);
    if (saved && saved.i < SEC.length && (saved.t > 3 || saved.i > 0)) {
      load(saved.i, saved.t || 0, true);
      XL.toast('已从上次收听位置继续（第 ' + (saved.i + 1) + ' 节 ' + fmt(saved.t || 0) + '）');
    } else load(0, 0, true);
  });
  window.addEventListener('pagehide', savePos);
  document.addEventListener('visibilitychange', function () { if (document.hidden) savePos(); });
  // 初始只预绘 UI（不加载音频，省流量）
  paint();
})();
