/* 图集切片器 v3：原画 512×512 → 每格 128×128（与 v2 同一套原画，只改切法，不换画风）。
   ①抠底判据从"够暗就抠"换成"与四角中位底色的色距 ≤20"：旧判据把深绿甲缝、腰带下沿
   一起当背景抠穿（张飞胸口透底＝它干的，实测整套 4222 个内洞）；甲片本体离底色色距 ~40，
   一根毛都不咬。容差取 20 而不是更小，是因为原画底色带噪点/渐变（实测大部分底色像素离
   角点色距 6~20），容差太小会留下成片黑底。误抠进的暗部都是封闭的，由②③兜回来。
   ②封闭区回收：两路并一族。洪水孤岛（顺暗缝吃进身体、又被缝线封堵＋细缝封堵切断的透明区，
   张飞胸口透底＝这一类）与封闭 cand（AI 把缝隙画成不透明底色/真透明像素）都翻成
   实体色、从邻实体扩散取均值；对外开口连着格边，不会误补。细缝封堵专杀 2~3px 的
   底色缝（1px 由缝线封堵杀），缝那头的身内洞断粮成孤岛。
   ③尺寸归一：draw() 的缩放基准从"每帧内容高"换成"整表中位内容高"（norm='sheet'，
   NPC 这类一表多角色的用 'row4' 按 4 格一组）——举刀帧内容变高只让刀伸出格外，
   身体不再被压小（关羽走路忽大忽小＝旧算法按每帧缩放干的）。
   每格仍记录内容包围盒，绘制一律"底边中心＝脚底"对齐。任何一步失败只置 ok=false，
   游戏退回程序化画法。 */
var PIX = (function () {
  var CELL = 128, GRID = 4, TOTAL = GRID * GRID;
  var sets = {}, pending = 0, done = 0, ok = true, holeStats = {};

  function load(key, url, opaque, grid, norm, trustAlpha) {
    pending++;
    var im = new Image();
    im.onload = function () {
      try { build(key, im, opaque, grid, norm, trustAlpha); } catch (e) { sets[key] = null; ok = false; }
      done++;
    };
    im.onerror = function () { sets[key] = null; ok = false; done++; };
    im.src = url;
  }
  function ready() { return pending > 0 && done >= pending; }
  function enabled() { return ready() && ok; }

  /* grid＝这张图横竖各切几格（默认 4）。头像这类"一格就要 256 px"的用 2，
     不然 512 的图被切成 128 的格，一张脸只占半格，放大到弹窗里就是糊的。 */
  function build(key, im, opaque, grid, norm, trustAlpha) {
    var GR = grid || GRID, TOT = GR * GR;
    var cw = Math.floor(im.width / GR), ch = Math.floor(im.height / GR);
    var tmp = document.createElement('canvas');
    tmp.width = im.width; tmp.height = im.height;
    var tg = tmp.getContext('2d');
    tg.drawImage(im, 0, 0);
    var out = [];
    for (var i = 0; i < TOT; i++) {
      var col = i % GR, row = Math.floor(i / GR);
      var sx = col * cw, sy = row * ch;
      var sd = tg.getImageData(sx, sy, cw, ch).data;
      /* 抠背景＝只抠"色距贴近四角中位底色、且能从格子四边走到的"像素（洪水填充）。
         甲片／马身这类实体离底色色距 ~40，不会被误判；贴着底色的暗描边、深甲缝会被
         抠进候选，但它们是封闭的，由下面的缝线封堵＋补洞兜底翻回实体。 */
      var np = cw * ch, cand = new Uint8Array(np), j, o, x, y;
      if (!opaque) {
        if (trustAlpha) {
          for (j = 0; j < np; j++) { o = j * 4; cand[j] = sd[o + 3] <= 40 ? 1 : 0; }
        } else {
          var ar = [], ag = [], ab = [], cs4 = [0, cw - 1, (ch - 1) * cw, np - 1];
          for (var ci = 0; ci < 4; ci++) { o = cs4[ci] * 4; ar.push(sd[o]); ag.push(sd[o + 1]); ab.push(sd[o + 2]); }
          ar.sort(function (a, b) { return a - b; }); ag.sort(function (a, b) { return a - b; }); ab.sort(function (a, b) { return a - b; });
          var cr = (ar[1] + ar[2]) / 2, cgn = (ag[1] + ag[2]) / 2, cb = (ab[1] + ab[2]) / 2, tol2 = 400;
          for (j = 0; j < np; j++) {
            o = j * 4;
            var dr = sd[o] - cr, dg2 = sd[o + 1] - cgn, db = sd[o + 2] - cb;
            cand[j] = (sd[o + 3] <= 40 || dr * dr + dg2 * dg2 + db * db <= tol2) ? 1 : 0;
          }
        }
      }
      var bg = new Uint8Array(np), st = new Int32Array(np), top = 0, ix, iy;
      for (x = 0; x < cw; x++) { for (y = 0; y < ch; y += ch - 1) { j = y * cw + x; if (cand[j] && !bg[j]) { bg[j] = 1; st[top++] = j; } } }
      for (y = 0; y < ch; y++) { for (x = 0; x < cw; x += cw - 1) { j = y * cw + x; if (cand[j] && !bg[j]) { bg[j] = 1; st[top++] = j; } } }
      while (top) {
        j = st[--top]; ix = j % cw; iy = (j - ix) / cw;
        if (ix > 0 && cand[j - 1] && !bg[j - 1]) { bg[j - 1] = 1; st[top++] = j - 1; }
        if (ix < cw - 1 && cand[j + 1] && !bg[j + 1]) { bg[j + 1] = 1; st[top++] = j + 1; }
        if (iy > 0 && cand[j - cw] && !bg[j - cw]) { bg[j - cw] = 1; st[top++] = j - cw; }
        if (iy < ch - 1 && cand[j + cw] && !bg[j + cw]) { bg[j + cw] = 1; st[top++] = j + cw; }
      }
      /* 缝线封堵：原画给人物勾的深色描边沿着轮廓走，甲缝／衣褶那条线只要碰到外圈轮廓，
         洪水填充就顺着它一路吃到身体内部——甲片之间、腰带下沿全是透明缝（屏上"身体还有
         透明部分"就是它们）。只补不削：一个背景像素若八邻域里 ≥5 个是实体（两壁贴得很近
         的缝才算），翻回实体；外圈开阔背景八邻域实体数远低于 5，轮廓一根毛都不动。
         跑两轮，1px 缝第一轮封死、2px 缝两轮合拢。 */
      for (var pass = 0; pass < 2; pass++) {
        var flip = null, nb;
        for (y = 1; y < ch - 1; y++) for (x = 1; x < cw - 1; x++) {
          j = y * cw + x;
          if (!bg[j]) continue;
          nb = 0;
          if (!bg[j - 1]) nb++; if (!bg[j + 1]) nb++;
          if (!bg[j - cw]) nb++; if (!bg[j + cw]) nb++;
          if (!bg[j - cw - 1]) nb++; if (!bg[j - cw + 1]) nb++;
          if (!bg[j + cw - 1]) nb++; if (!bg[j + cw + 1]) nb++;
          if (nb >= 5) { (flip || (flip = [])).push(j); }
        }
        if (!flip) break;
        for (j = 0; j < flip.length; j++) bg[flip[j]] = 0;
      }
      /* 细缝封堵：上面的封堵按八邻域实体数≥5判，只能杀 1px 缝；2~3px 宽的底色缝
         （洪水顺缝吃进身体的通道，缝里像素八邻域实体只有 3 个）会活下来——屏上就是
         身上的品红针孔/水道（e_gen 甲片针孔、h_fei 举刀帧脸膛透底＝这一类；它们连着
         格边，封闭洞尺也读不到）。判据改按"细"：背景像素若左右各 ≤2px 内都贴实体、
         或上下各 ≤2px 内都贴实体，翻回实体（颜色留给下面的封闭回收按邻域扩散），
         跑 4 轮让 3px 缝两侧也合拢。开阔背景只有一侧贴壁、对外宽湾（6px）够不着
         两壁，都不中招；缝封死后缝那头的身内大洞就断了粮，被 reach 判成孤岛回收。 */
      for (var sp = 0; sp < 4; sp++) {
        var flip2 = null, hl, hr, vu, vd, kk;
        for (y = 1; y < ch - 1; y++) for (x = 1; x < cw - 1; x++) {
          j = y * cw + x;
          if (!bg[j]) continue;
          hl = hr = vu = vd = 0;
          for (kk = 1; kk <= 2; kk++) {
            if (!hl && x - kk >= 0 && !bg[j - kk]) hl = kk;
            if (!hr && x + kk < cw && !bg[j + kk]) hr = kk;
            if (!vu && y - kk >= 0 && !bg[j - kk * cw]) vu = kk;
            if (!vd && y + kk < ch && !bg[j + kk * cw]) vd = kk;
          }
          if ((hl && hr) || (vu && vd)) (flip2 || (flip2 = [])).push(j);
        }
        if (!flip2) break;
        for (j = 0; j < flip2.length; j++) bg[flip2[j]] = 0;
      }
      /* 封闭区回收（两路并一族，一次收敛）：
         A. 洪水孤岛——外场洪水顺着暗缝吃进身体、随后被缝线封堵切断的透明区。它们
            bg=1 却已不与格边连通，输出里就是身上的透明洞（张飞胸口透底＝这一类，
            旧切片器也同样在犯）。判据：bg=1 且最终 bg 泛洪从格边到不了。
         B. 封闭 cand——从没被洪水到过、被实体围住的"该抠没抠"区：AI 把身体缝隙画成
            不透明底色（输出＝贴身暗斑）、或留了真透明像素（输出＝黑点）。判据：
            cand=1、bg=0，且本身真透明或色距 ≤6。色距 7~20 的暗色装饰（深甲纹、描边）
            是原画故意画的，不回收。
         两路都翻成实体色，颜色从"非 cand 或已回收"的邻域逐圈扩散取均值；对外开口
         （宽的、连着格边的底色）reach 标记得到，不动。 */
      if (!opaque) {
        var reach = new Uint8Array(np), rq = new Int32Array(np), rt = 0;
        for (x = 0; x < cw; x++) { for (y = 0; y < ch; y += ch - 1) { j = y * cw + x; if (bg[j] && !reach[j]) { reach[j] = 1; rq[rt++] = j; } } }
        for (y = 0; y < ch; y++) { for (x = 0; x < cw; x += cw - 1) { j = y * cw + x; if (bg[j] && !reach[j]) { reach[j] = 1; rq[rt++] = j; } } }
        while (rt) {
          j = rq[--rt]; ix = j % cw; iy = (j - ix) / cw;
          if (ix > 0 && bg[j - 1] && !reach[j - 1]) { reach[j - 1] = 1; rq[rt++] = j - 1; }
          if (ix < cw - 1 && bg[j + 1] && !reach[j + 1]) { reach[j + 1] = 1; rq[rt++] = j + 1; }
          if (iy > 0 && bg[j - cw] && !reach[j - cw]) { reach[j - cw] = 1; rq[rt++] = j - cw; }
          if (iy < ch - 1 && bg[j + cw] && !reach[j + cw]) { reach[j + cw] = 1; rq[rt++] = j + cw; }
        }
        var done = new Uint8Array(np);
        for (;;) {
          var ring = [], nb2, dj, dx, dy, sr, sg, sb2;
          for (y = 1; y < ch - 1; y++) for (x = 1; x < cw - 1; x++) {
            j = y * cw + x;
            if (done[j] || reach[j]) continue;
            o = j * 4;
            var isl = bg[j];
            var enc = cand[j] && !bg[j] && (sd[o + 3] <= 40 ||
              (sd[o] - cr) * (sd[o] - cr) + (sd[o + 1] - cgn) * (sd[o + 1] - cgn) + (sd[o + 2] - cb) * (sd[o + 2] - cb) <= 36);
            if (!isl && !enc) continue;
            nb2 = 0; sr = 0; sg = 0; sb2 = 0;
            for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) {
              if (!dy && !dx) continue;
              dj = j + dy * cw + dx;
              if (!cand[dj] || done[dj]) { o = dj * 4; sr += sd[o]; sg += sd[o + 1]; sb2 += sd[o + 2]; nb2++; }
            }
            if (nb2) ring.push(j, sr / nb2, sg / nb2, sb2 / nb2);
          }
          if (!ring.length) break;
          for (j = 0; j < ring.length; j += 4) {
            dj = ring[j]; o = dj * 4;
            sd[o] = ring[j + 1]; sd[o + 1] = ring[j + 2]; sd[o + 2] = ring[j + 3]; sd[o + 3] = 255;
            bg[dj] = 0; done[dj] = 1;
          }
        }
      }
      /* 目标 128×128：源格可能 128 或 256，按整数倍盒式平均降采样（不是最近邻，避免碎屑） */
      var step = cw / CELL, buf = document.createElement('canvas');
      buf.width = CELL; buf.height = CELL;
      var bgc = buf.getContext('2d');
      var img = bgc.createImageData(CELL, CELL);
      var x0, y0, x1, y1, xx, yy, k, n, tot, R, G, B;
      var minX = CELL, minY = CELL, maxX = -1, maxY = -1;
      for (var py = 0; py < CELL; py++) {
        for (var pxx = 0; pxx < CELL; pxx++) {
          x0 = Math.floor(pxx * step); x1 = Math.max(x0 + 1, Math.floor((pxx + 1) * step));
          y0 = Math.floor(py * step); y1 = Math.max(y0 + 1, Math.floor((py + 1) * step));
          n = 0; tot = (x1 - x0) * (y1 - y0); R = 0; G = 0; B = 0;
          for (yy = y0; yy < y1; yy++) {
            for (xx = x0; xx < x1; xx++) {
              o = yy * cw + xx;
              if (bg[o]) continue;
              n++; o *= 4; R += sd[o]; G += sd[o + 1]; B += sd[o + 2];
            }
          }
          k = (py * CELL + pxx) * 4;
          if (n < tot * 0.2) { img.data[k + 3] = 0; continue; }
          img.data[k] = R / n; img.data[k + 1] = G / n; img.data[k + 2] = B / n; img.data[k + 3] = 255;
          if (pxx < minX) minX = pxx; if (pxx > maxX) maxX = pxx;
          if (py < minY) minY = py; if (py > maxY) maxY = py;
        }
      }
      bgc.putImageData(img, 0, 0);
      /* 体检：输出里的透明必然连着格边（bg 只标记外场可达像素），封闭透明洞结构上
         不可能出现；这里兜的是降采样（step>1 的表）万一造出的封闭透明，读到非零＝
         管线被改坏，暴露在 holes() 里给探针抓。真正的病（顺暗缝从边上吃进身体的
         透明水道）是边连通的，这把尺读不到——由验证页的"透明深度尺"盯。 */
      var a0 = new Uint8Array(CELL * CELL), seen = new Uint8Array(CELL * CELL), q = new Int32Array(CELL * CELL), qt = 0, p;
      for (p = 0; p < CELL * CELL; p++) a0[p] = img.data[p * 4 + 3] === 0 ? 1 : 0;
      for (x = 0; x < CELL; x++) { for (y = 0; y < CELL; y += CELL - 1) { p = y * CELL + x; if (a0[p] && !seen[p]) { seen[p] = 1; q[qt++] = p; } } }
      for (y = 0; y < CELL; y++) { for (x = 0; x < CELL; x += CELL - 1) { p = y * CELL + x; if (a0[p] && !seen[p]) { seen[p] = 1; q[qt++] = p; } } }
      while (qt) {
        p = q[--qt]; ix = p % CELL; iy = (p - ix) / CELL;
        if (ix > 0 && a0[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; q[qt++] = p - 1; }
        if (ix < CELL - 1 && a0[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; q[qt++] = p + 1; }
        if (iy > 0 && a0[p - CELL] && !seen[p - CELL]) { seen[p - CELL] = 1; q[qt++] = p - CELL; }
        if (iy < CELL - 1 && a0[p + CELL] && !seen[p + CELL]) { seen[p + CELL] = 1; q[qt++] = p + CELL; }
      }
      for (p = 0; p < CELL * CELL; p++) if (a0[p] && !seen[p]) holeStats[key] = (holeStats[key] || 0) + 1;
      var fl = document.createElement('canvas');
      fl.width = CELL; fl.height = CELL;
      var fg = fl.getContext('2d');
      fg.drawImage(buf, 0, 0);
      fg.globalCompositeOperation = 'source-atop';
      fg.fillStyle = '#f4efe2';
      fg.fillRect(0, 0, CELL, CELL);
      out.push({
        cv: buf, flash: fl,
        bx: maxX < 0 ? 0 : minX, by: maxY < 0 ? 0 : minY,
        bw: maxX < 0 ? CELL : maxX - minX + 1, bh: maxY < 0 ? CELL : maxY - minY + 1
      });
    }
    /* 尺寸归一基准：norm='sheet'＝整表中位内容高；'row4'＝每 4 格一组（NPC 一张表
       装四个角色，各自算各自的中位）。空格（bh≤1）不进中位。没传 norm 的表不挂
       med，draw() 退回每帧内容高（宝箱/道具本来就是"每种固定显示高"，不动）。 */
    if (norm) {
      function med(a) {
        var v = a.filter(function (t) { return t > 1; }).sort(function (p, q) { return p - q; });
        if (!v.length) return 0;
        var m = v.length >> 1;
        return v.length & 1 ? v[m] : (v[m - 1] + v[m]) / 2;
      }
      var gn = norm === 'row4' ? 4 : out.length;
      for (var gi = 0; gi < out.length; gi += gn) {
        var gm = med(out.slice(gi, gi + gn).map(function (c) { return c.bh; }));
        for (var gj = gi; gj < Math.min(gi + gn, out.length); gj++) out[gj].med = gm || out[gj].bh;
      }
    }
    sets[key] = out;
  }

  function get(key, idx) { var s = sets[key]; return s && s[idx] ? s[idx] : null; }
  /* x,y＝脚底中心；h＝内容显示高（逻辑 px）；opts={flip:左右镜像, flash:受击白闪}。
     锚点用"整格中心"而不是"内容包围盒中心"：AI 把一格里的人物画得偏左偏右、长矛朝哪边伸，
     都是它自己构图的一部分。按内容盒居中的话，蓄力帧里长矛一横，整格中心右移，身体就被推左——
     逐帧看就是人在原地左右抽风。按整格中心锚，帧间抖动从 ~1.9 逻辑 px 降到 ~0.9。
     缩放基准挂 med（整表中位内容高）：举刀帧内容变高只让刀伸出格外，身体不再被压小；
     没挂 med 的表退回每帧内容高（老行为）。 */
  function draw(g, key, idx, x, y, h, opts) {
    var s = get(key, idx);
    if (!s || s.bh < 2) return false;
    var o = opts || {}, k = h / (s.med || s.bh), dw = CELL * k;
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (o.flip) g.scale(-1, 1);
    g.imageSmoothingEnabled = false;
    /* 受击白闪按 40% 叠在本质上：整块剪影贴上去时人直接变成一个白幽灵，
       半叠才有"被打到亮了一下"的感觉，四肢仍然读得出来。 */
    if (o.flash) g.globalAlpha = .4;
    g.drawImage(o.flash ? s.flash : s.cv, 0, 0, CELL, CELL,
      Math.round(-CELL / 2 * k), Math.round(-(s.by + s.bh) * k), Math.round(dw), Math.round(dw));
    g.restore();
    return true;
  }
  /* 地形/道具这类"要占满一格"的：给宽和高，仍按底边中心对齐 */
  function drawBox(g, key, idx, x, y, w, h, opts) {
    var s = get(key, idx);
    if (!s || s.bh < 2) return false;
    var o = opts || {};
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (o.flip) g.scale(-1, 1);
    g.imageSmoothingEnabled = false;
    g.drawImage(o.flash ? s.flash : s.cv, s.bx, s.by, s.bw, s.bh,
      Math.round(-w / 2), Math.round(-h), Math.round(w), Math.round(h));
    g.restore();
    return true;
  }
  /* 满格平铺（城墙这类"必须和邻居严丝合缝"的）：整格原样铺进 size×size，
     不裁内容包围盒、不锚脚底。rot＝90° 步进＋flip＝镜像，由格子哈希挑，
     破掉同一张砖面连续重复五次的印刷感；旋转对满格纹理不产生缝。 */
  function drawCell(g, key, idx, x, y, size, opts) {
    var s = get(key, idx);
    if (!s) return false;
    var o = opts || {}, rot = (o.rot | 0) & 3, half = Math.round(size / 2);
    g.save();
    g.translate(Math.round(x) + half, Math.round(y) + half);
    if (rot) g.rotate(rot * Math.PI / 2);
    if (o.flip) g.scale(-1, 1);
    g.imageSmoothingEnabled = false;
    g.drawImage(s.cv, 0, 0, CELL, CELL, -half, -half, Math.round(size), Math.round(size));
    g.restore();
    return true;
  }
  function has(key, idx) { var s = get(key, idx); return !!s && s.bh >= 2; }
  function aspect(key, idx) { var s = get(key, idx); return s && s.bh >= 2 ? s.bw / s.bh : 1; }
  return {
    load: load, ready: ready, enabled: enabled, draw: draw, drawBox: drawBox,
    has: has, aspect: aspect, CELL: CELL, drawCell: drawCell, holes: function () { return holeStats; }
  };
})();
