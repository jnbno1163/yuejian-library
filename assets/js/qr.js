/* 纯 JS 二维码生成器（Byte 模式 / 纠错等级 M / 版本 1-10，容量 213 字节）
   来源：CC杰自研（无外部依赖，离线可用）。API: QRCodeGen.toCanvas(canvas, text, px)
   算法依据 ISO/IEC 18004 标准：Reed-Solomon GF(256) / 掩码评分 / 格式与版本信息 BCH。 */
(function (global) {
  'use strict';
  // ===== GF(256) 指数/对数表（本原多项式 0x11D）=====
  var EXP = new Array(512), LOG = new Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function gmul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }

  // ===== 版本参数（纠错等级 M，版本 1-10）=====
  var ECC_LEN = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];       // 每块纠错码字数
  var NUM_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];                // 块数
  var ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  var REMAINDER = [0, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0];                  // 版本 1-10 的余数位

  function numRawDataModules(ver) {
    var result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var numAlign = Math.floor(ver / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (ver >= 7) result -= 36;
    }
    return result;
  }
  function dataCapacityBytes(ver) {
    var raw = Math.floor(numRawDataModules(ver) / 8);
    var dataCw = raw - ECC_LEN[ver] * NUM_BLOCKS[ver];
    var countBits = ver < 10 ? 8 : 16;
    return Math.floor((dataCw * 8 - 4 - countBits) / 8);
  }
  function pickVersion(byteLen) {
    for (var v = 1; v <= 10; v++) if (dataCapacityBytes(v) >= byteLen) return v;
    throw new Error('QR 内容过长（' + byteLen + ' 字节 > 213 字节），请缩短链接');
  }

  // ===== Reed-Solomon =====
  function rsGenerator(deg) {
    var p = [1];
    for (var i = 0; i < deg; i++) {
      var np = new Array(p.length + 1).fill(0);
      for (var j = 0; j < p.length; j++) {
        np[j] ^= p[j];                       // * x
        np[j + 1] ^= gmul(p[j], EXP[i]);     // * α^i
      }
      p = np;
    }
    return p; // 长度 deg+1，首项为 1
  }
  function rsRemainder(data, deg) {
    var gen = rsGenerator(deg);
    var rem = new Array(deg).fill(0);
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ rem.shift();
      rem.push(0);
      if (factor !== 0) for (var j = 0; j < deg; j++) rem[j] ^= gmul(gen[j + 1], factor);
    }
    return rem;
  }

  // ===== 数据码字构造 =====
  function buildCodewords(bytes, ver) {
    var rawCw = Math.floor(numRawDataModules(ver) / 8);
    var ecLen = ECC_LEN[ver], blocks = NUM_BLOCKS[ver];
    var dataCw = rawCw - ecLen * blocks;
    var bits = [];
    function push(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    push(0x4, 4);                                  // 模式：Byte
    push(bytes.length, ver < 10 ? 8 : 16);         // 字符计数
    for (var i = 0; i < bytes.length; i++) push(bytes[i], 8);
    var capBits = dataCw * 8;
    for (var t = 0; t < 4 && bits.length < capBits; t++) bits.push(0); // 终止符
    while (bits.length % 8 !== 0) bits.push(0);
    var pad = 0xEC;
    while (bits.length < capBits) { push(pad, 8); pad = pad === 0xEC ? 0x11 : 0xEC; }
    var data = [];
    for (var b = 0; b < dataCw; b++) {
      var v = 0;
      for (var k = 0; k < 8; k++) v = (v << 1) | bits[b * 8 + k];
      data.push(v);
    }
    // 分块 + 纠错 + 交织
    var shortLen = Math.floor(rawCw / blocks);
    var numShort = blocks - (rawCw % blocks);
    var blocksData = [], blocksEcc = [], pos = 0;
    for (var bi = 0; bi < blocks; bi++) {
      var dl = shortLen - ecLen + (bi < numShort ? 0 : 1);
      var blk = data.slice(pos, pos + dl); pos += dl;
      blocksData.push(blk);
      blocksEcc.push(rsRemainder(blk, ecLen));
    }
    var out = [];
    var maxD = shortLen - ecLen + 1;
    for (var c = 0; c < maxD; c++) for (var j = 0; j < blocks; j++) if (c < blocksData[j].length) out.push(blocksData[j][c]);
    for (var c2 = 0; c2 < ecLen; c2++) for (var j2 = 0; j2 < blocks; j2++) out.push(blocksEcc[j2][c2]);
    return out; // 总码字数 = rawCw
  }

  // ===== 矩阵构造 =====
  function buildMatrix(text) {
    var bytes = [];
    for (var i = 0; i < text.length; i++) {
      var cc = text.charCodeAt(i);
      if (cc < 0x80) bytes.push(cc);
      else if (cc < 0x800) { bytes.push(0xC0 | (cc >> 6)); bytes.push(0x80 | (cc & 0x3F)); }
      else if (cc < 0x10000) { bytes.push(0xE0 | (cc >> 12)); bytes.push(0x80 | ((cc >> 6) & 0x3F)); bytes.push(0x80 | (cc & 0x3F)); }
      else { bytes.push(0xF0 | (cc >> 18)); bytes.push(0x80 | ((cc >> 12) & 0x3F)); bytes.push(0x80 | ((cc >> 6) & 0x3F)); bytes.push(0x80 | (cc & 0x3F)); }
    }
    var ver = pickVersion(bytes.length);
    var size = 17 + 4 * ver;
    var modules = [], isFn = [];
    for (var r = 0; r < size; r++) { modules.push(new Array(size).fill(false)); isFn.push(new Array(size).fill(false)); }
    function setFn(x, y, dark) { modules[y][x] = dark; isFn[y][x] = true; } // x=列 y=行

    // 定时图案
    for (var ti = 0; ti < size; ti++) { setFn(6, ti, ti % 2 === 0); setFn(ti, 6, ti % 2 === 0); }
    // 定位图案（含分隔符）
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var x = cx + dx, y = cy + dy;
        if (x < 0 || x >= size || y < 0 || y >= size) continue;
        var dist = Math.max(Math.abs(dx), Math.abs(dy));
        setFn(x, y, dist !== 2 && dist !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    // 校正图案
    var pos = ALIGN[ver];
    if (pos.length) {
      for (var ii = 0; ii < pos.length; ii++) for (var jj = 0; jj < pos.length; jj++) {
        if ((ii === 0 && jj === 0) || (ii === 0 && jj === pos.length - 1) || (ii === pos.length - 1 && jj === 0)) continue;
        var cx = pos[ii], cy = pos[jj];
        for (var dy2 = -2; dy2 <= 2; dy2++) for (var dx2 = -2; dx2 <= 2; dx2++)
          setFn(cx + dx2, cy + dy2, Math.max(Math.abs(dx2), Math.abs(dy2)) !== 1);
      }
    }
    // 格式信息（先占位）
    drawFormat(0);
    // 版本信息
    if (ver >= 7) {
      var rem = ver;
      for (var vi = 0; vi < 12; vi++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      var vbits = (ver << 12) | rem;
      for (var vk = 0; vk < 18; vk++) {
        var bit = ((vbits >>> vk) & 1) === 1;
        var a = size - 11 + (vk % 3), b = Math.floor(vk / 3);
        setFn(a, b, bit); setFn(b, a, bit);
      }
    }
    function drawFormat(mask) {
      var data = (0 << 3) | mask;           // 纠错等级 M = 0b00
      var r2 = data;
      for (var f = 0; f < 10; f++) r2 = (r2 << 1) ^ ((r2 >>> 9) * 0x537);
      var bits = ((data << 10) | r2) ^ 0x5412;
      function gb(i) { return ((bits >>> i) & 1) !== 0; }
      for (var i = 0; i <= 5; i++) setFn(8, i, gb(i));
      setFn(8, 7, gb(6)); setFn(8, 8, gb(7)); setFn(7, 8, gb(8));
      for (var i2 = 9; i2 < 15; i2++) setFn(14 - i2, 8, gb(i2));
      for (var i3 = 0; i3 < 8; i3++) setFn(size - 1 - i3, 8, gb(i3));
      for (var i4 = 8; i4 < 15; i4++) setFn(8, size - 15 + i4, gb(i4));
      setFn(8, size - 8, true);             // 固定暗模块
    }
    // 放置数据
    var cw = buildCodewords(bytes, ver);
    var totalBits = (cw.length * 8) + REMAINDER[ver];
    var idx = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j3 = 0; j3 < 2; j3++) {
          var x = right - j3;
          var upward = ((right + 1) & 2) === 0;
          var y = upward ? size - 1 - vert : vert;
          if (!isFn[y][x]) {
            var bitv = false;
            if (idx < cw.length * 8) bitv = ((cw[idx >>> 3] >>> (7 - (idx & 7))) & 1) !== 0;
            modules[y][x] = bitv;
            idx++;
          }
        }
      }
    }
    // 掩码选择
    function maskFn(m, x, y) {
      switch (m) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
        case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
        case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
        case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
      }
      return false;
    }
    function penalty(mat) {
      var score = 0, s = mat.length;
      // 规则1：同色连行/列 ≥5
      for (var yy = 0; yy < s; yy++) {
        var runC = 1, runR = 1;
        for (var xx = 1; xx < s; xx++) {
          if (mat[yy][xx] === mat[yy][xx - 1]) { runC++; if (runC === 5) score += 3; else if (runC > 5) score += 1; } else runC = 1;
          if (mat[xx][yy] === mat[xx - 1][yy]) { runR++; if (runR === 5) score += 3; else if (runR > 5) score += 1; } else runR = 1;
        }
      }
      // 规则2：2x2 同色块
      for (var y2 = 0; y2 < s - 1; y2++) for (var x2 = 0; x2 < s - 1; x2++) {
        var c = mat[y2][x2];
        if (c === mat[y2][x2 + 1] && c === mat[y2 + 1][x2] && c === mat[y2 + 1][x2 + 1]) score += 3;
      }
      // 规则3：类定位图案 1:1:3:1:1 前后带 4 个浅色
      var pat1 = [true, false, true, true, true, false, true, false, false, false, false];
      var pat2 = pat1.slice().reverse();
      for (var y3 = 0; y3 < s; y3++) for (var x3 = 0; x3 <= s - 11; x3++) {
        var m1 = true, m2 = true;
        for (var k = 0; k < 11; k++) {
          if (mat[y3][x3 + k] !== pat1[k]) m1 = false;
          if (mat[y3][x3 + k] !== pat2[k]) m2 = false;
          if (mat[x3 + k][y3] !== pat1[k]) m1 = false;
          if (mat[x3 + k][y3] !== pat2[k]) m2 = false;
        }
        if (m1) score += 40; if (m2) score += 40;
      }
      // 规则4：暗模块比例
      var dark = 0;
      for (var y4 = 0; y4 < s; y4++) for (var x4 = 0; x4 < s; x4++) if (mat[y4][x4]) dark++;
      var total = s * s;
      var k2 = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
      score += Math.max(0, k2) * 10;
      return score;
    }
    var bestMask = 0, bestScore = Infinity;
    for (var m = 0; m < 8; m++) {
      for (var yy2 = 0; yy2 < size; yy2++) for (var xx2 = 0; xx2 < size; xx2++)
        if (!isFn[yy2][xx2] && maskFn(m, xx2, yy2)) modules[yy2][xx2] = !modules[yy2][xx2];
      drawFormat(m);
      var sc = penalty(modules);
      if (sc < bestScore) { bestScore = sc; bestMask = m; }
      for (var yy3 = 0; yy3 < size; yy3++) for (var xx3 = 0; xx3 < size; xx3++)
        if (!isFn[yy3][xx3] && maskFn(m, xx3, yy3)) modules[yy3][xx3] = !modules[yy3][xx3];
    }
    // 应用最优掩码
    for (var yy4 = 0; yy4 < size; yy4++) for (var xx4 = 0; xx4 < size; xx4++)
      if (!isFn[yy4][xx4] && maskFn(bestMask, xx4, yy4)) modules[yy4][xx4] = !modules[yy4][xx4];
    drawFormat(bestMask);
    return { modules: modules, size: size, version: ver };
  }

  // ===== 渲染到 canvas =====
  function toCanvas(canvas, text, cssPx) {
    cssPx = cssPx || 220;
    var qr = buildMatrix(text);
    var quiet = 4, total = qr.size + quiet * 2;
    var dpr = Math.max(2, global.devicePixelRatio || 1);
    var px = Math.round(cssPx * dpr);
    var scale = Math.max(1, Math.floor(px / total));
    var dim = scale * total;
    canvas.width = dim; canvas.height = dim;
    canvas.style.width = cssPx + 'px'; canvas.style.height = cssPx + 'px';
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = '#0b0d17';
    for (var y = 0; y < qr.size; y++) for (var x = 0; x < qr.size; x++) {
      if (qr.modules[y][x]) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
    }
    return qr.version;
  }
  global.QRCodeGen = { toCanvas: toCanvas, buildMatrix: buildMatrix };
})(window);
