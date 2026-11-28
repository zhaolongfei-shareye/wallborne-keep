(function () {
  'use strict';

  window.createNesBoot = function (host) {
    if (!host || !host.canvas) throw new Error('createNesBoot requires host.canvas');
    var cv = host.canvas;
    var g = cv.getContext('2d', { willReadFrequently: true });
    if (!g) throw new Error('createNesBoot requires a 2D canvas context');

    var DATA = host.data || window.__NESDATA || null;
    var META = (DATA && DATA.meta) || null;
    var TEXT = (DATA && DATA.text) || { menu: {}, head: {}, glyph: null, rank: null };
    var levels = Array.isArray(host.levels) ? host.levels : [];
    var CITIES = levels.map(function (level, idx) {
      return level && !level.hidden ? { idx: idx, name: level.name || '', level: level } : null;
    }).filter(Boolean);
    var hiddenIdx = Number(host.hiddenIdx);
    if (!isFinite(hiddenIdx) || hiddenIdx < 0 || hiddenIdx >= levels.length) {
      hiddenIdx = -1;
      for (var hi = 0; hi < levels.length; hi++) if (levels[hi] && levels[hi].hidden) { hiddenIdx = hi; break; }
    }
    var assetBase = String(host.assetBase || '');
    if (assetBase && assetBase.charAt(assetBase.length - 1) !== '/') assetBase += '/';

    var ASSET = {
      heads: { stem: 'heads_kv', kind: 'pal', cells: null },
      logo: { stem: 'logo', kind: 'pal', cells: 'title' },
      eng: { stem: 'eng', kind: 'pal', cells: 'eng' },
      sub1: { stem: 'sub1', kind: 'pal', cells: 'sub' },
      sub2: { stem: 'sub2', kind: 'pal', cells: 'sub' },
      studio: { stem: 'banner_studio', kind: 'fixed', cells: 'studio' },
      press: { stem: 'press_start', kind: 'ink', cells: 'latin' },
      copyright: { stem: 'copyright', kind: 'ink', cells: 'copy' },
      menu_start: { stem: 'menu_start', kind: 'ink', cells: 'menu' },
      menu_cities: { stem: 'menu_cities', kind: 'ink', cells: 'menu' },
      menu_rank: { stem: 'menu_rank', kind: 'ink', cells: 'menu' },
      head_cities: { stem: 'head_cities', kind: 'ink', cells: 'city' },
      head_back: { stem: 'head_back', kind: 'ink', cells: 'city' },
      head_hint: { stem: 'head_hint', kind: 'ink', cells: 'city' },
      head_latest: { stem: 'head_latest', kind: 'ink', cells: 'city' },
      head_rank: { stem: 'head_rank', kind: 'ink', cells: 'city' },
      head_rank_total: { stem: 'head_rank_total', kind: 'ink', cells: 'city' },
      head_rank_hint: { stem: 'head_rank_hint', kind: 'ink', cells: 'city' },
      head_name: { stem: 'head_name', kind: 'ink', cells: 'city' },
      head_name_hint: { stem: 'head_name_hint', kind: 'ink', cells: 'city' },
      head_col_rank: { stem: 'head_col_rank', kind: 'ink', cells: 'city' },
      head_col_name: { stem: 'head_col_name', kind: 'ink', cells: 'city' },
      head_col_best: { stem: 'head_col_best', kind: 'ink', cells: 'city' },
      head_col_total: { stem: 'head_col_total', kind: 'ink', cells: 'city' }
    };
    var ALL_INK = ['gold', 'white', 'ink', 'slate'];
    var pal = 'A';
    var PAL = { A: { name: '玄夜金印', star: '#ffe9a8', text: '#fff0be' } };
    var MENU = Object.keys(TEXT.menu || {}).map(function (k) { return 'menu_' + k; });
    var NAME_SLOTS = Math.max(0, Math.min(3, (TEXT.rank && TEXT.rank.slots) | 0));

    var FLOW = [
      { a: 'heads', gap: 0 },
      { a: 'logo', gap: 12 },
      { a: 'eng', gap: 10 },
      { a: 'sub1', gap: 6 },
      { a: 'sub2', gap: 6 }
    ];
    var FLOW_GAP_MENU = 16;
    var L = { press: [0, 0], studio: [0, 415], copyright: [0, 836] };
    var WIN = { menu: { x: 32, w: 216 }, cities: { x: 14, y: 140, w: 386, h: 660 } };
    WIN.rank = WIN.cities;
    WIN.name = WIN.cities;
    var MENU_ROW = { pad: 18, gap: 14, inset: 40 };
    var STAR = { sc: 2, w: 78, h: 20 };
    var HOME = { scale: 3, cellW: 96, cellH: 45, gap: 6, cols: 4, div: 8 };
    HOME.gridW = HOME.cellW * HOME.cols + HOME.gap * (HOME.cols - 1);
    HOME.starsSc = 1;
    var WIN_BORDER = 8;
    var CHIP_PAD = WIN_BORDER + 6;
    var CENTERED = {
      heads: 1, logo: 1, eng: 1, sub1: 1, sub2: 1, studio: 1, copyright: 1,
      head_cities: 1, head_rank: 1, head_name: 1, head_hint: 1,
      head_rank_hint: 1, head_name_hint: 1, head_back: 1
    };
    var WIN_Y = {
      head_cities: 12, head_rank: 12, head_name: 12,
      head_hint: -132, head_rank_hint: -132, head_name_hint: -132, head_back: -80
    };
    var MENU_AT = {};
    MENU.forEach(function (a, i) { MENU_AT[a] = i; });

    var img = {};
    var reportedMissing = {};
    var ditherCache = {};
    var POS = {};
    var totalRect = null;
    var currentPhase = 'boot';
    var t = 0;
    var frame = 0;
    var destroyed = false;
    var pointer = null;
    var guanTaps = 0;
    var secretTaps = 0;
    var menuCursor = 0;
    var ltr = 0;
    var slot = 0;
    var nameChars = [];
    var registeredName = null;

    function notify(text) {
      if (typeof host.onToast === 'function') {
        try { host.onToast(String(text)); } catch (e) {}
      }
    }

    function reportMissing(file) {
      if (reportedMissing[file]) return;
      reportedMissing[file] = true;
      notify('素材載入失敗：' + file);
    }

    function divOf(a) {
      var c = ASSET[a] && ASSET[a].cells;
      return c ? ((TEXT.div && TEXT.div[c]) || 0) : 1;
    }

    function inkSet() {
      var m = (META && META.ink && META.ink[pal]) || {};
      return { acc: m.acc || 'gold', dim: m.dim || 'white' };
    }

    function fileOf(a, variant) {
      var s = ASSET[a];
      if (!s) return '';
      if (s.kind === 'fixed') return s.stem + '.png';
      if (s.kind === 'pal') return s.stem + '_' + pal + '.png';
      return s.stem + '_' + (variant === 'dim' ? inkSet().dim : inkSet().acc) + '.png';
    }

    function panelOf() { return META ? META.panel[pal] : null; }
    function rgb(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
    function P() { return PAL[pal]; }
    function blinkOn() { return !!((frame >> 5) & 1); }
    function readyImg(file) { var im = img[file]; return im && im.__nesLoaded ? im : null; }
    function ensure(a, variant) { return readyImg(fileOf(a, variant)); }

    function loadAll() {
      var jobs = [], inks = [inkSet().acc, inkSet().dim];
      Object.keys(ASSET).forEach(function (a) {
        jobs.push(fileOf(a));
        if (ASSET[a].kind === 'ink') {
          inks.forEach(function (v) { jobs.push(ASSET[a].stem + '_' + v + '.png'); });
        }
      });
      ['logo', 'sub1', 'sub2', 'eng', 'heads_kv'].forEach(function (a) {
        Object.keys(PAL).forEach(function (k) { jobs.push(a + '_' + k + '.png'); });
      });
      Object.keys(PAL).forEach(function (k) { jobs.push('city_plate_' + k + '.png'); });
      if (META && META.atlas) {
        Object.keys(META.atlas).forEach(function (key) {
          if (key.indexOf('_') > 0) jobs.push('cityname_' + key + '.png');
        });
      }
      if (TEXT.glyph) inks.forEach(function (v) { jobs.push('glyph_' + v + '.png'); });
      var seen = {}, queue = [], active = 0;
      jobs.forEach(function (f) {
        if (!f || seen[f]) return;
        seen[f] = true; queue.push(f);
      });
      function pump() {
        while (active < 6 && queue.length && !destroyed) {
          let f = queue.shift(), im = new Image();
          active++; img[f] = im; im.__nesLoaded = false;
          im.onload = function () { if (!destroyed) im.__nesLoaded = true; active--; pump(); };
          im.onerror = function () {
            if (destroyed) return;
            img[f] = { bad: true }; reportMissing(f); active--; pump();
          };
          im.src = (window.__NESBOOT_ASSETS && window.__NESBOOT_ASSETS[f]) || (assetBase + f);
        }
      }
      pump();
    }

    function kvTop() { return META && META.heads ? META.heads.kvTop : 0; }

    function sizeOf(a) {
      if (a === 'heads') {
        var H = META && META.heads;
        var e = H && H.sets && H.sets[pal];
        return e ? { w: H.canvasW, h: e.kvH, div: 1 } : null;
      }
      var im = ensure(a);
      if (!im || im.bad) return null;
      var d = divOf(a);
      if (!d) return null;
      return { w: im.width / d, h: im.height / d, div: d };
    }

    function cardSize(a) {
      var im = readyImg(fileOf(a));
      var d = divOf(a);
      return im && im.width && !im.bad && d ? { w: im.width / d, h: im.height / d } : null;
    }

    function flowMap() {
      var m = { bottom: null };
      var y = kvTop();
      for (var i = 0; i < FLOW.length; i++) {
        var s = sizeOf(FLOW[i].a);
        if (!s) return m;
        y += FLOW[i].gap;
        m[FLOW[i].a] = y;
        y += s.h;
      }
      m.bottom = y;
      return m;
    }

    function menuHeights() {
      var out = [];
      for (var i = 0; i < MENU.length; i++) {
        var s = sizeOf(MENU[i]);
        if (!s) return null;
        out.push(s.h);
      }
      return out;
    }

    function menuWin() {
      var f = flowMap();
      var hs = menuHeights();
      if (f.bottom == null || !hs || !hs.length) return null;
      var h = MENU_ROW.pad * 2 + hs.reduce(function (a, b) { return a + b; }, 0) + MENU_ROW.gap * (hs.length - 1);
      return { x: WIN.menu.x, y: f.bottom + FLOW_GAP_MENU, w: WIN.menu.w, h: h };
    }

    function menuRowY(i) {
      var w = menuWin();
      var hs = menuHeights();
      if (!w || !hs || i >= hs.length) return null;
      var y = w.y + MENU_ROW.pad;
      for (var k = 0; k < i; k++) y += hs[k] + MENU_ROW.gap;
      return y;
    }

    function activeWin() {
      return currentPhase === 'rank' || currentPhase === 'name' ? WIN.cities : menuWin();
    }

    function placeOf(a, dw, dh) {
      if (POS[a]) return [POS[a][0], POS[a][1]];
      var f = flowMap();
      if (f[a] != null) return [Math.round((cv.width - dw) / 2), f[a]];
      if (MENU_AT[a] != null) {
        var my = menuRowY(MENU_AT[a]);
        return my == null ? null : [WIN.menu.x + MENU_ROW.inset, my];
      }
      if (a === 'press') {
        var mw = menuWin();
        return mw ? [Math.round(mw.x + (mw.w - dw) / 2), Math.round(mw.y + (mw.h - dh) / 2)] : null;
      }
      if (WIN_Y[a] != null) {
        var w = activeWin();
        if (!w) return null;
        return [Math.round((cv.width - dw) / 2), (WIN_Y[a] < 0 ? w.y + w.h : w.y) + WIN_Y[a]];
      }
      var l = L[a];
      if (!l) return null;
      return [CENTERED[a] ? Math.round((cv.width - dw) / 2) : l[0], l[1]];
    }

    function geom(a, variant) {
      var im = ensure(a, variant);
      if (!im || im.bad) return null;
      var div = divOf(a);
      if (!div) return null;
      var dw = im.width / div;
      var dh = im.height / div;
      var p = placeOf(a, dw, dh);
      if (!p) return null;
      return { x: p[0], y: p[1], w: dw, h: dh, div: div, im: im };
    }

    var BAYER4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map(function (r) {
      return r.map(function (v) { return v + 1; });
    });

    function ditherFrame(a, im, dw, dh, lv) {
      var key = a + ':' + im.src + ':' + dw + 'x' + dh;
      var frames = ditherCache[key] || (ditherCache[key] = []);
      if (frames[lv]) return frames[lv];
      var off = document.createElement('canvas');
      off.width = dw;
      off.height = dh;
      var og = off.getContext('2d', { willReadFrequently: true });
      if (!og) return null;
      og.imageSmoothingEnabled = false;
      og.drawImage(im, 0, 0, dw, dh);
      var d = og.getImageData(0, 0, dw, dh);
      for (var py = 0; py < dh; py++) {
        for (var px = 0; px < dw; px++) {
          var at = (py * dw + px) * 4 + 3;
          if (d.data[at] > 8 && BAYER4[py % 4][px % 4] >= lv) d.data[at] = 0;
        }
      }
      og.putImageData(d, 0, 0);
      frames[lv] = off;
      return off;
    }

    function blit(a, opts) {
      var o = opts || {};
      var r = geom(a, o.variant);
      if (!r) return null;
      var im = r.im;
      if (im.width % r.div || im.height % r.div) return null;
      g.imageSmoothingEnabled = false;
      if (o.dither != null) {
        var lv = Math.max(0, Math.min(16, o.dither | 0));
        var off = null;
        try { off = ditherFrame(a, im, r.w, r.h, lv); } catch (e) {}
        if (off) {
          g.drawImage(off, r.x, r.y);
        } else {
          g.save();
          g.globalAlpha = lv / 16;
          g.drawImage(im, r.x, r.y, r.w, r.h);
          g.restore();
        }
      } else if (o.alpha != null) {
        g.save();
        g.globalAlpha = o.alpha;
        g.drawImage(im, r.x, r.y, r.w, r.h);
        g.restore();
      } else {
        g.drawImage(im, r.x, r.y, r.w, r.h);
      }
      return [r.x, r.y, r.w, r.h];
    }

    function rectOf(a) {
      var r = geom(a);
      return r ? { x: r.x, y: r.y, w: r.w, h: r.h } : null;
    }

    function drawPlate() {
      var im = readyImg('city_plate_' + pal + '.png');
      g.imageSmoothingEnabled = false;
      if (!im || im.bad) {
        g.fillStyle = '#000';
        g.fillRect(0, 0, cv.width, cv.height);
        return;
      }
      g.drawImage(im, 0, 0);
    }

    function kvRect() {
      var s = sizeOf('heads');
      return s ? { x: Math.round((cv.width - s.w) / 2), y: kvTop(), w: s.w, h: s.h } : null;
    }

    function kvUnderWin() {
      if (currentPhase !== 'rank' && currentPhase !== 'name') return false;
      var r = kvRect();
      var w = WIN.cities;
      if (!r) return false;
      var ix = Math.max(0, Math.min(r.x + r.w, w.x + w.w) - Math.max(r.x, w.x));
      var iy = Math.max(0, Math.min(r.y + r.h, w.y + w.h) - Math.max(r.y, w.y));
      return (ix * iy) / (r.w * r.h) > 0.02;
    }

    function drawKv() {
      if (kvUnderWin()) return;
      var r = kvRect();
      var im = readyImg(fileOf('heads'));
      if (!r || !im || im.bad) return;
      g.imageSmoothingEnabled = false;
      g.drawImage(im, r.x, r.y);
    }

    function drawBg() {
      drawPlate();
      drawKv();
    }

    function drawTitleHero() {
      if (typeof host.drawTitleHero === 'function') {
        try { host.drawTitleHero(g, frame); } catch (e) {}
      }
    }

    function innerOf(w) { return { x: w.x + 8, y: w.y + 8, w: w.w - 16, h: w.h - 16 }; }

    function drawWin(w) {
      var C = panelOf();
      if (!C || !w) return;
      var b = WIN_BORDER / 2;
      g.fillStyle = rgb(C.border);
      g.fillRect(w.x, w.y, w.w, w.h);
      g.fillStyle = rgb(C.edge);
      g.fillRect(w.x + b, w.y + b, w.w - b * 2, w.h - b * 2);
      g.fillStyle = rgb(C.fill);
      g.fillRect(w.x + b * 2, w.y + b * 2, w.w - b * 4, w.h - b * 4);
    }

    function chipRect(a) {
      var r = rectOf(a);
      return r ? { x: r.x - CHIP_PAD, y: r.y - CHIP_PAD, w: r.w + CHIP_PAD * 2, h: r.h + CHIP_PAD * 2, inner: r } : null;
    }

    function chipFor(a) {
      var c = chipRect(a);
      if (c) drawWin(c);
    }

    var STAR_ROWS = [[5, 1], [4, 3], [4, 3], [3, 5], [0, 11], [1, 9], [2, 7], [2, 3, 6, 3], [2, 2, 7, 2], [3, 2, 6, 2]];
    var STAR_HI = [[0, 5, 1], [1, 4, 1], [2, 4, 1], [3, 3, 2], [4, 0, 2], [5, 1, 2], [7, 2, 1], [8, 2, 1]];
    var STAR_LO = [[4, 9, 2], [5, 8, 2], [6, 6, 3], [7, 6, 3], [8, 7, 2], [9, 6, 2]];

    function px(x, y, w, h, c) {
      g.fillStyle = c;
      g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }

    function drawStars(x0, y0, n, sc) {
      sc = sc || STAR.sc;
      for (var i = 0; i < 3; i++) {
        var on = i < n;
        var sx = x0 + i * 14 * sc;
        if (on) for (var r = 0; r < STAR_ROWS.length; r++) {
          var q = STAR_ROWS[r];
          px(sx + (q[0] - 1) * sc, y0 + r * sc, (q[1] + 2) * sc, sc, '#6b3c12');
          if (q.length > 2) px(sx + (q[2] - 1) * sc, y0 + r * sc, (q[3] + 2) * sc, sc, '#6b3c12');
        }
        for (var r2 = 0; r2 < STAR_ROWS.length; r2++) {
          var q2 = STAR_ROWS[r2];
          px(sx + q2[0] * sc, y0 + r2 * sc, q2[1] * sc, sc, on ? '#e8b545' : '#4a5568');
          if (q2.length > 2) px(sx + q2[2] * sc, y0 + r2 * sc, q2[3] * sc, sc, on ? '#e8b545' : '#4a5568');
        }
        if (!on) {
          px(sx + 5 * sc, y0 + 4 * sc, sc, sc, '#2b323f');
          continue;
        }
        for (var k = 0; k < STAR_HI.length; k++) px(sx + STAR_HI[k][1] * sc, y0 + STAR_HI[k][0] * sc, STAR_HI[k][2] * sc, sc, '#fbe49a');
        px(sx + 5 * sc, y0, sc, sc, '#fff8d8');
        for (var k2 = 0; k2 < STAR_LO.length; k2++) px(sx + STAR_LO[k2][1] * sc, y0 + STAR_LO[k2][0] * sc, STAR_LO[k2][2] * sc, sc, '#b8862a');
      }
    }

    function nameSize(div) {
      if (!META) return { w: 0, h: 0, div: 4, slot: 0, slotW: 0 };
      var e = META.atlas[pal + '_bright'];
      var d = div || META.atlas.div;
      return { w: e.slotW / d, h: e.slotH / d, div: d, slot: e.slotH, slotW: e.slotW };
    }

    function drawCityName(idx, variant, x, y, div) {
      if (!META || !META.atlas) return null;
      var key = pal + '_' + variant;
      var A = META.atlas[key];
      var N = nameSize(div);
      var im = readyImg('cityname_' + key + '.png');
      if (!A || !im || im.bad) return null;
      var sy = idx * N.slot;
      if (idx < 0 || sy + N.slot > im.height) return null;
      if (A.slotW % N.div || N.slot % N.div) return null;
      g.imageSmoothingEnabled = false;
      g.drawImage(im, 0, sy, N.slotW, N.slot, x, y, N.w, N.h);
      return { x: x, y: y, w: N.w, h: N.h };
    }

    function save() {
      try { return host.getSave() || {}; } catch (e) { return {}; }
    }

    function unlocked() {
      var n = Number(save().unlocked);
      if (!isFinite(n)) n = 1;
      return Math.max(1, Math.min(CITIES.length || 1, Math.floor(n)));
    }

    function starsAt(idx) {
      var stars = save().stars || {};
      var n = Number(stars[idx]);
      if (!isFinite(n)) n = 0;
      return Math.max(0, Math.min(3, Math.floor(n)));
    }

    function starsOf(i) {
      var c = CITIES[i];
      return c ? starsAt(c.idx) : 0;
    }

    function reachable(i) {
      var c = CITIES[i];
      if (!c) return false;
      if (typeof host.isReachable === 'function') {
        try { return !!host.isReachable(c.idx); } catch (e) {}
      }
      return c.idx < unlocked();
    }

    function hiddenOpen() {
      if (hiddenIdx < 0 || typeof host.isHiddenOpen !== 'function') return false;
      try { return !!host.isHiddenOpen(); } catch (e) { return false; }
    }

    function latestIdx() {
      var n = Math.max(0, Math.min(CITIES.length - 1, unlocked() - 1));
      if (CITIES.length && !reachable(n)) {
        while (n > 0 && !reachable(n)) n--;
      }
      return n;
    }

    function starBox(sc) {
      sc = sc || STAR.sc;
      return { w: 39 * sc, h: 10 * sc };
    }

    function homeGeom() {
      var f = flowMap();
      var bottom = f && f.bottom;
      var C = panelOf();
      if (bottom == null || !META || !C || !CITIES.length) return null;
      var rows = Math.ceil(CITIES.length / HOME.cols);
      var G = {
        x0: Math.round((cv.width - HOME.gridW) / 2),
        y0: bottom + FLOW_GAP_MENU,
        w: HOME.cellW,
        h: HOME.cellH,
        gap: HOME.gap,
        cols: HOME.cols,
        rows: rows,
        pitch: HOME.cellH + HOME.gap
      };
      G.gridH = G.h * rows + G.gap * (rows - 1);
      G.bottom = G.y0 + G.gridH;
      G.div = HOME.div;
      G.starsSc = HOME.starsSc;
      G.scale = HOME.scale;
      var card = cardSize('menu_start');
      if (card) {
        var bw = card.w + 24;
        var bh = card.h + 20;
        G.btn = { x: Math.round((cv.width - bw) / 2), y: G.bottom + HOME.gap, w: bw, h: bh };
        G.cta = { x: Math.round((cv.width - card.w) / 2), y: G.btn.y + 10, w: card.w, h: card.h };
        G.barBottom = G.btn.y + G.btn.h;
        if (hiddenOpen()) {
          G.hidden = { x: G.btn.x, y: G.btn.y + G.btn.h + G.gap, w: G.btn.w, h: G.h };
          G.hiddenBottom = G.hidden.y + G.hidden.h;
        }
      }
      return G;
    }

    function homeCellRect(i) {
      var G = homeGeom();
      if (!G || i >= CITIES.length) return null;
      var col = i % G.cols;
      var row = Math.floor(i / G.cols);
      return { x: G.x0 + col * (G.w + G.gap), y: G.y0 + row * G.pitch, w: G.w, h: G.h };
    }

    function cellInner(r) {
      if (!r) return null;
      var N = nameSize(HOME.div);
      var S = starBox(HOME.starsSc);
      var ny = r.y + Math.round((r.h - N.h - S.h - 4) / 2);
      return {
        cell: r,
        name: { x: Math.round(r.x + (r.w - N.w) / 2), y: ny, w: N.w, h: N.h },
        stars: { x: Math.round(r.x + (r.w - S.w) / 2), y: ny + N.h + 4, w: S.w, h: S.h },
        cursor: { x: r.x + 5, y: r.y + Math.round(r.h / 2) - 6, w: 9, h: 12 }
      };
    }

    function homeInner(i) { return cellInner(homeCellRect(i)); }

    function drawCell(H, idx, reach, n, isLatest) {
      if (!H || !panelOf()) return;
      if (reach) {
        drawCityName(idx, 'bright', H.name.x, H.name.y, HOME.div);
        drawStars(H.stars.x, H.stars.y, n, HOME.starsSc);
      } else {
        drawCityName(idx, 'dim', H.name.x, H.name.y, HOME.div);
      }
      if (reach && isLatest) {
        g.fillStyle = P().star;
        var cx = H.cell.x + 5;
        var cy = H.cell.y + Math.round(H.cell.h / 2);
        g.beginPath();
        g.moveTo(cx, cy - 6);
        g.lineTo(cx + 9, cy);
        g.lineTo(cx, cy + 6);
        g.closePath();
        g.fill();
      }
    }

    function paintCellFrame(H, C) {
      g.fillStyle = rgb(C.fill);
      g.fillRect(H.cell.x, H.cell.y, H.cell.w, H.cell.h);
      g.fillStyle = rgb(C.border);
      g.fillRect(H.cell.x, H.cell.y, H.cell.w, 2);
      g.fillRect(H.cell.x, H.cell.y + H.cell.h - 2, H.cell.w, 2);
      g.fillRect(H.cell.x, H.cell.y, 2, H.cell.h);
      g.fillRect(H.cell.x + H.cell.w - 2, H.cell.y, 2, H.cell.h);
    }

    function drawHomeCell(i) {
      var H = homeInner(i);
      var C = panelOf();
      if (!H || !C) return;
      paintCellFrame(H, C);
      drawCell(H, CITIES[i].idx, reachable(i), starsOf(i), reachable(i) && i === latestIdx());
    }

    function drawHiddenCell() {
      var G = homeGeom();
      var C = panelOf();
      if (!G || !G.hidden || !C || hiddenIdx < 0) return;
      var H = cellInner(G.hidden);
      paintCellFrame(H, C);
      drawCell(H, hiddenIdx, true, starsAt(hiddenIdx), false);
    }

    function drawHome() {
      var G = homeGeom();
      blit('logo');
      blit('eng');
      blit('sub1');
      blit('sub2');
      if (!G) return;
      for (var i = 0; i < CITIES.length; i++) drawHomeCell(i);
      if (G.btn) {
        drawWin(G.btn);
        POS.menu_start = [G.cta.x, G.cta.y];
        blit('menu_start');
      }
      drawHiddenCell();
      var back = homeBackRect();
      drawWin({ x: back.x - 4, y: back.y - 6, w: back.w + 8, h: back.h + 12 });
      var backImg = ensure('head_back');
      if (backImg) g.drawImage(backImg, 0, 0, backImg.width, backImg.height, back.x, back.y, back.w, back.h);
    }

    function GL() { return TEXT.glyph || null; }

    function glyphRect(ch, div) {
      var G = GL();
      var s = G && G.slots && G.slots[ch];
      if (!s || s[2] % div || s[3] % div) return null;
      return { sx: s[0], sy: s[1], sw: s[2], sh: s[3], w: s[2] / div, h: s[3] / div };
    }

    function glyphW(ch, div) {
      var r = glyphRect(ch, div);
      return r ? r.w : 0;
    }

    function glyphTextW(s, div) {
      var n = 0;
      s = String(s == null ? '' : s);
      for (var i = 0; i < s.length; i++) n += glyphW(s.charAt(i), div);
      return Math.round(n);
    }

    function glyphH(div) {
      var G = GL();
      return G && div ? Math.round(G.cell[1] / div) : 0;
    }

    function drawGlyph(s, x, y, div, ink) {
      var G = GL();
      if (!G) return null;
      var f = 'glyph_' + (ink || inkSet().acc) + '.png';
      var im = readyImg(f);
      if (!im || im.bad) return null;
      g.imageSmoothingEnabled = false;
      s = String(s == null ? '' : s);
      for (var i = 0; i < s.length; i++) {
        var r = glyphRect(s.charAt(i), div);
        if (!r) continue;
        g.drawImage(im, r.sx, r.sy, r.sw, r.sh, Math.round(x), Math.round(y), r.w, r.h);
        x += r.w;
      }
      return Math.round(x);
    }

    function providerReady() {
      var p = host.rankProvider;
      return !!p && typeof p.available === 'function' && typeof p.getRows === 'function' &&
        typeof p.getTotalAll === 'function' && typeof p.registerName === 'function';
    }

    function isRankAvailable() {
      if (destroyed || !providerReady()) return false;
      try { return !!host.rankProvider.available(); } catch (e) { return false; }
    }

    function canRegisterRank() {
      if (!isRankAvailable()) return false;
      try {
        return typeof host.rankProvider.canRegister !== 'function' || !!host.rankProvider.canRegister();
      } catch (e) { return false; }
    }

    function rankValue(row, c) {
      var v;
      if (Array.isArray(row)) v = row[c];
      else if (row && typeof row === 'object') {
        var keys = c === 0 ? ['rank', 'place'] : c === 1 ? ['name', 'player'] : c === 2 ? ['best', 'time'] : ['total', 'totalAll'];
        for (var i = 0; i < keys.length; i++) {
          if (row[keys[i]] != null) { v = row[keys[i]]; break; }
        }
      }
      if (v == null) return '';
      if (c === 0 && typeof v === 'number' && v >= 0 && v < 10) v = '0' + v;
      return String(v).toUpperCase();
    }

    function rankRows() {
      if (!isRankAvailable()) return [];
      try {
        var rows = host.rankProvider.getRows();
        return Array.isArray(rows) ? rows.slice(0, 8) : [];
      } catch (e) { return []; }
    }

    function rankTotal() {
      if (!isRankAvailable()) return '';
      try {
        var total = host.rankProvider.getTotalAll();
        return total == null ? '' : String(total).toUpperCase();
      } catch (e) { return ''; }
    }

    var RANK_AT = { col: 56, row0: 100, pitch: 48, total: 484, colGap: 8 };
    var RANK_COLS = ['col_rank', 'col_name', 'col_best', 'col_total'];

    function rankWin() { return WIN.cities; }

    function rankCols(rows) {
      var w = rankWin();
      var I = innerOf(w);
      var G = GL();
      if (!G) return null;
      rows = rows || [];
      var cols = [];
      var x = I.x + 4;
      for (var c = 0; c < RANK_COLS.length; c++) {
        var hs = sizeOf('head_' + RANK_COLS[c]);
        if (!hs) return null;
        var fw = 0;
        for (var k = 0; k < rows.length; k++) fw = Math.max(fw, glyphTextW(rankValue(rows[k], c), G.div));
        cols.push({ x: x, labelW: Math.round(hs.w), fieldW: fw, key: RANK_COLS[c] });
        x += Math.max(Math.round(hs.w), fw) + RANK_AT.colGap;
      }
      if (x - RANK_AT.colGap > I.x + I.w) return null;
      return { x0: cols[0].x, pitch: 0, cols: cols, div: G.div };
    }

    function rankRowY(i) { return rankWin().y + RANK_AT.row0 + i * RANK_AT.pitch; }

    function registeredRow(rows) {
      if (!registeredName) return rows.length === 1 ? 0 : -1;
      for (var i = 0; i < rows.length; i++) if (rankValue(rows[i], 1) === registeredName) return i;
      return -1;
    }

    function rankRects(rows) {
      var C = rankCols(rows);
      var G = GL();
      if (!C || !G) return [];
      var out = [];
      var mine = registeredRow(rows);
      for (var i = 0; i < rows.length && i < 8; i++) {
        var y = rankRowY(i);
        var cells = [];
        for (var c = 0; c < 4; c++) {
          var txt = rankValue(rows[i], c);
          cells.push({ x: C.cols[c].x, y: y, w: glyphTextW(txt, C.div), h: glyphH(C.div), text: txt });
        }
        out.push({ y: y, h: glyphH(C.div), cells: cells, band: i === mine });
      }
      return out;
    }

    function drawRankUnavailable() {
      drawWin(rankWin());
      blit('head_rank');
      blit('head_back');
    }

    function drawRank() {
      if (!isRankAvailable()) {
        drawRankUnavailable();
        return;
      }
      var w = rankWin();
      var rows = rankRows();
      var C = rankCols(rows);
      var G = GL();
      drawWin(w);
      blit('head_rank');
      if (!C || !G) {
        blit('head_back');
        return;
      }
      for (var h = 0; h < RANK_COLS.length; h++) {
        POS['head_' + RANK_COLS[h]] = [C.cols[h].x, w.y + RANK_AT.col];
        blit('head_' + RANK_COLS[h]);
      }
      var I = innerOf(w);
      var mine = registeredRow(rows);
      for (var i = 0; i < rows.length && i < 8; i++) {
        var y = rankRowY(i);
        if (i === mine) {
          g.fillStyle = rgb(panelOf().sel);
          g.fillRect(I.x, y - 6, I.w - 12, glyphH(C.div) + 12);
        }
        for (var c = 0; c < 4; c++) {
          drawGlyph(rankValue(rows[i], c), C.cols[c].x, y, C.div, i === mine ? inkSet().acc : inkSet().dim);
        }
      }
      var ty = w.y + RANK_AT.total;
      POS.head_rank_total = [C.x0, ty];
      blit('head_rank_total');
      var lw = rectOf('head_rank_total');
      var tv = rankTotal();
      totalRect = null;
      if (tv && lw) {
        var tx = C.cols[3].x;
        var ty2 = ty + Math.round((lw.h - glyphH(C.div)) / 2);
        drawGlyph(tv, tx, ty2, C.div, inkSet().acc);
        totalRect = { x: tx, y: ty2, w: glyphTextW(tv, C.div), h: glyphH(C.div) };
      }
      blit('head_rank_hint');
      blit('head_back');
    }

    var NAME_AT = { slots: 96, slotBox: 56, slotGap: 20, roller0: 320, rollerPitch: 48, rollerRows: 7 };

    function nameLetters() {
      var G = GL();
      return G && G.chars ? G.chars.split('').filter(function (ch) { return ch >= 'A' && ch <= 'Z'; }) : [];
    }

    function nameDiv() {
      var G = GL();
      return G && G.divBig ? G.divBig : 4;
    }

    function nameSlotRects() {
      var G = GL();
      if (!G || !NAME_SLOTS) return null;
      var d = nameDiv();
      var cw = glyphW('A', d);
      var ch = glyphH(d);
      if (!cw) return null;
      var bw = NAME_AT.slotBox;
      var total = NAME_SLOTS * bw + (NAME_SLOTS - 1) * NAME_AT.slotGap;
      var x0 = Math.round((cv.width - total) / 2);
      var out = [];
      for (var i = 0; i < NAME_SLOTS; i++) {
        out.push({ x: x0 + i * (bw + NAME_AT.slotGap), y: rankWin().y + NAME_AT.slots, w: bw, h: ch + 10, cw: cw, ch: ch });
      }
      return out;
    }

    function nameWheel() {
      var G = GL();
      var letters = nameLetters();
      if (!G || !letters.length) return null;
      var d = nameDiv();
      var n = Math.min(NAME_AT.rollerRows, letters.length);
      var half = (n - 1) / 2;
      ltr = Math.max(0, Math.min(letters.length - 1, ltr));
      var start = Math.max(0, Math.min(ltr - half, letters.length - n));
      var cy0 = rankWin().y + NAME_AT.roller0;
      var rows = [];
      for (var k = 0; k < n; k++) {
        var idx = start + k;
        var gw = glyphW(letters[idx], d);
        rows.push({
          idx: idx,
          letter: letters[idx],
          x: Math.round((cv.width - gw) / 2),
          y: Math.round(cy0 + (k - half) * NAME_AT.rollerPitch),
          w: gw,
          h: glyphH(d),
          on: idx === ltr
        });
      }
      return { div: d, start: start, rows: rows };
    }

    function drawNameUnavailable() {
      drawWin(rankWin());
      blit('head_name');
      blit('head_back');
    }

    function drawName() {
      if (!isRankAvailable()) {
        drawNameUnavailable();
        return;
      }
      var w = rankWin();
      var G = GL();
      var letters = nameLetters();
      var R = nameSlotRects();
      var W = nameWheel();
      drawWin(w);
      if (!G || !R || !W || !letters.length) {
        blit('head_back');
        return;
      }
      blit('head_name');
      var I = innerOf(w);
      var C = panelOf();
      var d = W.div;
      for (var i = 0; i < R.length; i++) {
        var s = R[i];
        var on = i === slot;
        var filled = nameChars[i];
        g.fillStyle = rgb(on ? C.sel : C.border);
        g.fillRect(s.x, s.y, s.w, s.h);
        g.fillStyle = rgb(C.fill);
        g.fillRect(s.x + 4, s.y + 4, s.w - 8, s.h - 8);
        var show = filled || (on ? letters[ltr] : null);
        if (show) drawGlyph(show, Math.round(s.x + (s.w - s.cw) / 2), Math.round(s.y + (s.h - s.ch) / 2), d, filled ? inkSet().acc : inkSet().dim);
      }
      for (var k = 0; k < W.rows.length; k++) {
        var r = W.rows[k];
        if (r.on) {
          g.fillStyle = rgb(C.sel);
          g.fillRect(I.x + 40, r.y - 6, I.w - 80, r.h + 12);
        }
        drawGlyph(r.letter, r.x, r.y, d, r.on ? inkSet().acc : inkSet().dim);
      }
      blit('head_name_hint');
      blit('head_back');
    }

    function drawPress() {
      blit('logo');
      blit('eng');
      blit('sub1');
      blit('sub2');
      var mw = menuWin();
      if (mw) drawWin(mw);
      if (blinkOn()) blit('press');
      chipFor('copyright');
      blit('copyright');
      drawTitleHero();
    }

    function drawMenu() {
      blit('logo');
      blit('eng');
      blit('sub1');
      blit('sub2');
      var mw = menuWin();
      if (mw) drawWin(mw);
      for (var i = 0; i < MENU.length; i++) {
        var a = MENU[i], r = geom(a);
        if (!r) continue;
        if (i === menuCursor) {
          blit(a);
          g.fillStyle = P().star;
          var cx = r.x - 22, cy = r.y + r.h / 2;
          g.beginPath();
          g.moveTo(cx, cy - 9);
          g.lineTo(cx + 13, cy);
          g.lineTo(cx, cy + 9);
          g.closePath();
          g.fill();
        } else {
          blit(a, { alpha: 0.8, variant: 'dim' });
        }
      }
      chipFor('copyright');
      blit('copyright');
      drawTitleHero();
    }

    function drawBoot() {
      g.fillStyle = '#000';
      g.fillRect(0, 0, cv.width, cv.height);
      if (t < 0.30) return;
      var lv = t < 1.0 ? Math.min(16, Math.floor((t - 0.30) / 0.7 * 17)) : 16;
      if (t > 2.0) lv = Math.max(0, 16 - Math.floor((t - 2.0) / 0.55 * 17));
      blit('studio', { dither: lv });
      if (t > 1.1 && blinkOn()) {
        g.fillStyle = '#5a5a5a';
        g.fillRect(189, 500, 36, 4);
      }
    }

    function render() {
      if (destroyed) return;
      POS = {};
      totalRect = null;
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.imageSmoothingEnabled = false;
      if (currentPhase === 'boot') drawBoot();
      else {
        drawBg();
        if (currentPhase === 'press') drawPress();
        else if (currentPhase === 'menu') drawMenu();
        else if (currentPhase === 'home') drawHome();
        else if (currentPhase === 'rank') drawRank();
        else if (currentPhase === 'name') drawName();
      }
      g.restore();
    }

    function update(dt) {
      if (destroyed) return;
      var d = Number(dt);
      if (!isFinite(d) || d < 0) d = 0;
      frame++;
      t += d;
      if (pointer && pointer.target === 'cta' && pointer.holdOk && !pointer.long && !pointer.moved) {
        pointer.hold += d;
        if (pointer.hold >= 0.65) {
          pointer.long = true;
          openRank();
        }
      }
      if (currentPhase === 'boot' && t >= 2.55) {
        showMenu();
      }
    }

    function inRect(x, y, r) {
      return !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    }

    function muteRect() { return { x: 8, y: cv.height - 42, w: 40, h: 34 }; }
    function homeBackRect() { return { x: cv.width - 84, y: cv.height - 36, w: 76, h: 19 }; }
    function secretRect() { return chipRect('copyright'); }

    function guanRect() {
      var kv = kvRect();
      if (!kv) return null;
      var H = META && META.heads;
      var set = H && H.sets && H.sets[pal];
      var raw = (set && set.guan) || (set && set.heads && set.heads.guan) || (H && H.heads && H.heads.guan) || (H && H.guan);
      var r;
      if (raw && isFinite(Number(raw.x)) && isFinite(Number(raw.y)) && Number(raw.w) > 0 && Number(raw.h) > 0) {
        r = { x: kv.x + Number(raw.x), y: kv.y + Number(raw.y), w: Number(raw.w), h: Number(raw.h) };
      } else {
        var third = Math.floor(kv.w / 3);
        r = { x: kv.x, y: kv.y, w: third, h: kv.h };
      }
      var x0 = Math.max(kv.x, r.x);
      var y0 = Math.max(kv.y, r.y);
      var x1 = Math.min(kv.x + kv.w, r.x + r.w);
      var y1 = Math.min(kv.y + kv.h, r.y + r.h);
      return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
    }

    function resetGuan() {
      guanTaps = 0;
      if (typeof host.onGuanTap === 'function') {
        try { host.onGuanTap(0); } catch (e) {}
      }
    }

    function resetSecret() {
      secretTaps = 0;
      if (typeof host.onSecretTap === 'function') {
        try { host.onSecretTap(0); } catch (e) {}
      }
    }

    function startLatest() {
      var i = latestIdx();
      if (CITIES[i] && typeof host.onStartLevel === 'function') host.onStartLevel(CITIES[i].idx);
    }

    function lockMessage(i) {
      var c = CITIES[i];
      return '〈' + (c ? c.name : '') + '〉尚未開放：先守住前面最新那一城。';
    }

    function openRank() {
      resetSecret();
      currentPhase = 'rank';
      t = 0;
      pointer = null;
      if (!isRankAvailable()) notify('世界排名目前無法使用，請稍後再試。');
      else if (!canRegisterRank()) notify('完成全部二十關後可輸入名字');
    }

    function resetName() {
      ltr = 0;
      slot = 0;
      nameChars = [];
    }

    function openName() {
      if (!isRankAvailable()) {
        openRank();
        return;
      }
      if (!canRegisterRank()) {
        notify('完成全部二十關後可輸入名字');
        return;
      }
      resetName();
      currentPhase = 'name';
      t = 0;
      pointer = null;
    }

    function showMenu() {
      currentPhase = 'menu';
      t = 0;
      pointer = null;
      guanTaps = 0;
      secretTaps = 0;
      if (typeof host.onGuanTap === 'function') {
        try { host.onGuanTap(0); } catch (e) {}
      }
      if (typeof host.onSecretTap === 'function') {
        try { host.onSecretTap(0); } catch (e) {}
      }
    }

    function showHome() {
      currentPhase = 'home';
      t = 0;
      pointer = null;
      guanTaps = 0;
      secretTaps = 0;
      if (typeof host.onGuanTap === 'function') {
        try { host.onGuanTap(0); } catch (e) {}
      }
      if (typeof host.onSecretTap === 'function') {
        try { host.onSecretTap(0); } catch (e) {}
      }
    }

    function actMenu(i) {
      menuCursor = Math.max(0, Math.min(MENU.length - 1, i | 0));
      var a = MENU[menuCursor];
      if (a === 'menu_start') {
        resetSecret();
        startLatest();
      } else if (a === 'menu_cities') {
        if (secretTaps >= 10 && hiddenIdx >= 0) {
          try { if (typeof host.onStartLevel === 'function') host.onStartLevel(hiddenIdx); } finally { resetSecret(); }
        } else {
          resetSecret();
          showHome();
        }
      } else if (a === 'menu_rank') {
        resetSecret();
        openRank();
      }
    }

    function commitName() {
      if (!isRankAvailable()) {
        openRank();
        return;
      }
      if (!canRegisterRank()) {
        notify('完成全部二十關後可輸入名字');
        return;
      }
      var nm = nameChars.join('');
      if (nm.length < NAME_SLOTS) return;
      var ok = false;
      try { ok = !!host.rankProvider.registerName(nm, { name: nm }); } catch (e) {}
      if (!ok) {
        notify('名字註冊失敗，請稍後再試。');
        return;
      }
      registeredName = nm;
      currentPhase = 'rank';
      t = 0;
      pointer = null;
      notify('〈' + nm + '〉已註冊入榜。');
    }

    function actName() {
      if (!isRankAvailable()) {
        openRank();
        return;
      }
      if (!canRegisterRank()) {
        notify('完成全部二十關後可輸入名字');
        return;
      }
      var letters = nameLetters();
      var ch = letters[ltr];
      if (!ch) return;
      nameChars[slot] = ch;
      if (slot + 1 >= NAME_SLOTS) commitName();
      else slot++;
    }

    function backName() {
      if (!isRankAvailable()) {
        openRank();
        return;
      }
      if (slot > 0) {
        nameChars.length = Math.min(nameChars.length, slot);
        slot--;
      } else openRank();
    }

    function moveName(d) {
      var letters = nameLetters();
      if (!letters.length) return;
      ltr = Math.max(0, Math.min(letters.length - 1, ltr + d));
    }

    function rankTarget(x, y) {
      var back = rectOf('head_back');
      if (inRect(x, y, back)) return { kind: 'back', rect: back };
      var hint = rectOf('head_rank_hint');
      if (inRect(x, y, hint)) return { kind: 'hint', rect: hint };
      return { kind: 'other' };
    }

    function nameTarget(x, y) {
      var back = rectOf('head_back');
      if (inRect(x, y, back)) return { kind: 'back', rect: back };
      var hint = rectOf('head_name_hint');
      if (inRect(x, y, hint)) return { kind: 'hint', rect: hint };
      var slots = nameSlotRects();
      if (slots) {
        for (var i = 0; i < slots.length; i++) {
          if (inRect(x, y, slots[i])) return { kind: 'slot', rect: slots[i], index: i };
        }
      }
      var wheel = nameWheel();
      if (wheel) {
        for (var k = 0; k < wheel.rows.length; k++) {
          var row = wheel.rows[k];
          var hit = { x: row.x - 12, y: row.y - 6, w: row.w + 24, h: row.h + 12 };
          if (inRect(x, y, hit)) return { kind: 'letter', rect: hit, index: row.idx };
        }
      }
      return { kind: 'other' };
    }

    function pointerDown(x, y) {
      if (destroyed) return;
      x = Number(x);
      y = Number(y);
      if (!isFinite(x) || !isFinite(y)) return;
      pointer = { x0: x, y0: y, x: x, y: y, phase: currentPhase, target: 'other', hold: 0, holdOk: false, long: false, moved: false };
      if (currentPhase === 'boot') {
        pointer.target = 'boot';
        return;
      }
      if (currentPhase === 'press') {
        pointer.target = 'press';
        return;
      }
      if (currentPhase === 'menu') {
        var sr = secretRect();
        if (inRect(x, y, sr)) {
          pointer.target = 'secret';
          pointer.rect = sr;
          return;
        }
        for (var mi = 0; mi < MENU.length; mi++) {
          var mr = rectOf(MENU[mi]);
          if (inRect(x, y, mr)) {
            pointer.target = 'menu';
            pointer.index = mi;
            pointer.rect = mr;
            menuCursor = mi;
            return;
          }
        }
        resetSecret();
        return;
      }
      if (currentPhase === 'rank' || currentPhase === 'name') {
        pointer.target = currentPhase === 'rank' ? rankTarget(x, y) : nameTarget(x, y);
        return;
      }
      if (currentPhase !== 'home') return;
      if (inRect(x, y, muteRect())) {
        pointer.target = 'mute';
        resetGuan();
        return;
      }
      var G = homeGeom();
      if (inRect(x, y, homeBackRect())) {
        pointer.target = 'back';
        pointer.rect = homeBackRect();
        resetGuan();
        return;
      }
      if (G && G.btn && inRect(x, y, G.btn)) {
        pointer.target = 'cta';
        pointer.holdOk = true;
        resetGuan();
        return;
      }
      if (G && G.hidden && inRect(x, y, G.hidden)) {
        pointer.target = 'hidden';
        return;
      }
      for (var i = 0; i < CITIES.length; i++) {
        var cell = homeCellRect(i);
        if (inRect(x, y, cell)) {
          pointer.target = 'city';
          pointer.index = i;
          pointer.rect = cell;
          resetGuan();
          return;
        }
      }
      if (inRect(x, y, guanRect())) pointer.target = 'guan';
      else resetGuan();
    }

    function pointerMove(x, y) {
      if (!pointer || destroyed) return;
      x = Number(x);
      y = Number(y);
      if (!isFinite(x) || !isFinite(y)) return;
      pointer.x = x;
      pointer.y = y;
      var dx = x - pointer.x0;
      var dy = y - pointer.y0;
      if (pointer.target === 'cta' && dx * dx + dy * dy > 144) pointer.holdOk = false;
      if (dx * dx + dy * dy > 324) pointer.moved = true;
    }

    function pointerUp(x, y) {
      if (!pointer || destroyed) return;
      var p = pointer;
      pointer = null;
      x = Number(x);
      y = Number(y);
      if (!isFinite(x) || !isFinite(y)) {
        if (p.target === 'guan') resetGuan();
        return;
      }
      if (p.long || p.moved || currentPhase !== p.phase) {
        if (p.target === 'guan') resetGuan();
        return;
      }
      if (p.phase === 'boot') {
        if (p.target === 'boot' && inRect(x, y, { x: 0, y: 0, w: cv.width, h: cv.height })) showMenu();
        return;
      }
      if (p.phase === 'press') {
        if (p.target === 'press' && inRect(x, y, { x: 0, y: 0, w: cv.width, h: cv.height })) showMenu();
        return;
      }
      if (p.phase === 'menu') {
        if (p.target === 'secret' && inRect(x, y, p.rect)) {
          secretTaps++;
          if (typeof host.onSecretTap === 'function') {
            try { host.onSecretTap(secretTaps); } catch (e) {}
          }
        } else if (p.target === 'menu' && inRect(x, y, p.rect)) actMenu(p.index);
        return;
      }
      if (p.phase === 'rank') {
        if (!inRect(x, y, p.target.rect)) return;
        if (p.target.kind === 'back') showMenu();
        else if (p.target.kind === 'hint') openName();
        return;
      }
      if (p.phase === 'name') {
        if (!inRect(x, y, p.target.rect)) return;
        if (p.target.kind === 'back') backName();
        else if (p.target.kind === 'hint') actName();
        else if (p.target.kind === 'slot') {
          slot = p.target.index;
          nameChars.length = Math.min(nameChars.length, slot);
        } else if (p.target.kind === 'letter') ltr = p.target.index;
        return;
      }
      if (p.phase !== 'home') return;
      if (p.target === 'back') {
        if (inRect(x, y, p.rect)) showMenu();
      } else if (p.target === 'cta') {
        var G = homeGeom();
        if (G && G.btn && inRect(x, y, G.btn)) startLatest();
      } else if (p.target === 'mute') {
        if (inRect(x, y, muteRect()) && typeof host.onToggleMute === 'function') host.onToggleMute();
      } else if (p.target === 'hidden') {
        var GH = homeGeom();
        if (GH && GH.hidden && inRect(x, y, GH.hidden) && hiddenIdx >= 0) {
          try { if (typeof host.onStartLevel === 'function') host.onStartLevel(hiddenIdx); } finally { resetGuan(); }
        }
      } else if (p.target === 'city') {
        if (inRect(x, y, p.rect)) {
          if (reachable(p.index) && typeof host.onStartLevel === 'function') host.onStartLevel(CITIES[p.index].idx);
          else notify(lockMessage(p.index));
        }
      } else if (p.target === 'guan') {
        if (inRect(x, y, guanRect())) {
          guanTaps++;
          if (typeof host.onGuanTap === 'function') host.onGuanTap(guanTaps);
        } else resetGuan();
      }
    }

    function pointerCancel() {
      if (pointer && pointer.target === 'guan') resetGuan();
      pointer = null;
    }

    function keyDown(key) {
      if (destroyed) return false;
      var k = String(key == null ? '' : key);
      var low = k.toLowerCase();
      if (low === 'r') {
        openRank();
        return true;
      }
      if (currentPhase === 'boot') {
        if (k === 'Enter' || low === 'z' || k === ' ') { showMenu(); return true; }
        return false;
      }
      if (currentPhase === 'press') {
        if (k === 'Enter' || low === 'z' || k === ' ') {
          showMenu();
          return true;
        }
        return false;
      }
      if (currentPhase === 'menu') {
        if (k === 'ArrowUp' || k === 'ArrowLeft') {
          menuCursor = (menuCursor - 1 + MENU.length) % MENU.length;
          return true;
        }
        if (k === 'ArrowDown' || k === 'ArrowRight') {
          menuCursor = (menuCursor + 1) % MENU.length;
          return true;
        }
        if (k === 'Enter' || low === 'z' || k === ' ') { actMenu(menuCursor); return true; }
        if (k === 'Escape' || low === 'x' || k === 'Backspace') return true;
        return false;
      }
      if (currentPhase === 'home') {
        if (k === 'Enter' || low === 'z' || k === ' ') {
          startLatest();
          return true;
        }
        return false;
      }
      if (currentPhase === 'rank') {
        if (k === 'Enter' || low === 'z' || k === ' ') {
          openName();
          return true;
        }
        if (k === 'Escape' || low === 'x' || k === 'Backspace') {
          showMenu();
          return true;
        }
        return false;
      }
      if (currentPhase === 'name') {
        if (k === 'ArrowUp' || k === 'ArrowLeft') { moveName(-1); return true; }
        if (k === 'ArrowDown' || k === 'ArrowRight') { moveName(1); return true; }
        if (k === 'Enter' || low === 'z' || k === ' ') { actName(); return true; }
        if (k === 'Escape' || low === 'x' || k === 'Backspace') { backName(); return true; }
      }
      return false;
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      pointer = null;
      Object.keys(ditherCache).forEach(function (k) { delete ditherCache[k]; });
      img = {};
    }

    loadAll();

    return {
      update: update,
      render: render,
      pointerDown: pointerDown,
      pointerMove: pointerMove,
      pointerUp: pointerUp,
      pointerCancel: pointerCancel,
      keyDown: keyDown,
      showHome: showHome,
      showMenu: showMenu,
      openRank: openRank,
      phase: function () { return currentPhase; },
      isRankAvailable: isRankAvailable,
      rects: function () {
        return {
          home: homeGeom(),
          menu: MENU.map(function (a) { return rectOf(a); }),
          menuWin: menuWin(),
          secret: secretRect(),
          back: homeBackRect(),
          guan: guanRect(),
          mute: muteRect()
        };
      },
      destroy: destroy
    };
  };
})();
