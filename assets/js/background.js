/*
 * DEVS — fundo animado "circuito"
 * Trilhas no estilo PCB desenhadas uma vez em uma camada estática
 * e pulsos de luz que percorrem as trilhas. Leve, pausa quando a aba
 * não está visível e respeita prefers-reduced-motion.
 */
(function () {
  "use strict";

  var canvas = document.getElementById("bg");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");

  var reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  var INK = "11, 12, 14";
  var ACCENT = "31, 107, 255";

  // direções em passos de 45° (dx, dy)
  var DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

  var W, H, DPR, G, cols, rows;
  var traces = [];
  var pulses = [];
  var staticLayer = document.createElement("canvas");
  var sctx = staticLayer.getContext("2d");
  var running = false, rafId = 0, lastT = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function randi(a, b) { return Math.floor(rand(a, b + 1)); }

  function build() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = staticLayer.width = Math.round(W * DPR);
    canvas.height = staticLayer.height = Math.round(H * DPR);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";

    G = W < 720 ? 22 : 28;
    cols = Math.ceil(W / G) + 1;
    rows = Math.ceil(H / G) + 1;

    generateTraces();
    drawStatic();
    initPulses();
  }

  // Peso que reduz a densidade de trilhas no centro (área do conteúdo)
  function centerWeight(cx, cy) {
    var nx = (cx * G - W / 2) / (W / 2);
    var ny = (cy * G - H / 2) / (H / 2);
    var d = Math.sqrt(nx * nx * 0.9 + ny * ny * 0.6);
    return Math.min(1, Math.max(0.08, (d - 0.25) * 1.4));
  }

  function generateTraces() {
    traces = [];
    var used = new Set();
    var key = function (x, y) { return x + "," + y; };
    var target = Math.round((cols * rows) / (W < 720 ? 34 : 26));
    var attempts = 0;

    while (traces.length < target && attempts < target * 12) {
      attempts++;
      var x = randi(0, cols - 1), y = randi(0, rows - 1);
      if (used.has(key(x, y))) continue;
      if (Math.random() > centerWeight(x, y)) continue;

      var dir = randi(0, 3) * 2; // começa ortogonal
      var len = randi(4, 16);
      var pts = [[x, y]];
      var cells = [key(x, y)];
      var ok = true;

      for (var i = 0; i < len; i++) {
        if (i > 1 && Math.random() < 0.22) {
          dir = (dir + (Math.random() < 0.5 ? 1 : 7)) % 8; // gira 45°
        }
        var nx = x + DIRS[dir][0], ny = y + DIRS[dir][1];
        var k = key(nx, ny);
        if (nx < -1 || ny < -1 || nx > cols || ny > rows || used.has(k) || cells.indexOf(k) !== -1) {
          if (i < 3) ok = false;
          break;
        }
        x = nx; y = ny;
        pts.push([x, y]);
        cells.push(k);
      }
      if (!ok || pts.length < 4) continue;

      cells.forEach(function (c) { used.add(c); });
      var simplified = simplify(pts);
      var poly = simplified.map(function (p) { return [p[0] * G, p[1] * G]; });
      traces.push({ pts: poly, len: polyLength(poly), w: centerWeight(pts[0][0], pts[0][1]) });
    }
  }

  // remove pontos colineares
  function simplify(pts) {
    var out = [pts[0]];
    for (var i = 1; i < pts.length - 1; i++) {
      var a = out[out.length - 1], b = pts[i], c = pts[i + 1];
      var d1x = Math.sign(b[0] - a[0]), d1y = Math.sign(b[1] - a[1]);
      var d2x = Math.sign(c[0] - b[0]), d2y = Math.sign(c[1] - b[1]);
      if (d1x !== d2x || d1y !== d2y) out.push(b);
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function polyLength(p) {
    var l = 0;
    for (var i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    return l;
  }

  function pointAt(t, s) {
    var p = t.pts;
    if (s <= 0) return p[0];
    for (var i = 1; i < p.length; i++) {
      var seg = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (s <= seg) {
        var r = s / seg;
        return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * r, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * r];
      }
      s -= seg;
    }
    return p[p.length - 1];
  }

  function drawStatic() {
    sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    sctx.clearRect(0, 0, W, H);

    // grade de pontos muito sutil
    sctx.fillStyle = "rgba(" + INK + ", 0.05)";
    for (var gx = 0; gx < cols; gx += 2) {
      for (var gy = 0; gy < rows; gy += 2) {
        sctx.fillRect(gx * G - 0.5, gy * G - 0.5, 1, 1);
      }
    }

    sctx.lineCap = "round";
    sctx.lineJoin = "round";
    traces.forEach(function (t) {
      var a = 0.05 + 0.05 * t.w;
      sctx.strokeStyle = "rgba(" + INK + "," + a.toFixed(3) + ")";
      sctx.lineWidth = 1;
      sctx.beginPath();
      sctx.moveTo(t.pts[0][0], t.pts[0][1]);
      for (var i = 1; i < t.pts.length; i++) sctx.lineTo(t.pts[i][0], t.pts[i][1]);
      sctx.stroke();

      // pads nas extremidades
      sctx.fillStyle = "#fff";
      sctx.strokeStyle = "rgba(" + INK + "," + (a + 0.05).toFixed(3) + ")";
      [t.pts[0], t.pts[t.pts.length - 1]].forEach(function (p, idx) {
        sctx.beginPath();
        sctx.arc(p[0], p[1], idx === 0 ? 2.6 : 2, 0, Math.PI * 2);
        sctx.fill();
        sctx.stroke();
      });
    });
  }

  function newPulse(delayed) {
    // prefere trilhas longas e afastadas do centro
    var t, tries = 0;
    do { t = traces[randi(0, traces.length - 1)]; tries++; }
    while (tries < 6 && (t.len < G * 4 || Math.random() > t.w));
    return {
      t: t,
      s: 0,
      speed: rand(55, 120),           // px/s
      tail: rand(50, 110),
      wait: delayed ? rand(0, 4) : rand(0.4, 2.5),
      dir: Math.random() < 0.5 ? 1 : -1
    };
  }

  function initPulses() {
    pulses = [];
    if (!traces.length) return;
    var n = Math.max(6, Math.min(26, Math.round(traces.length / 7)));
    for (var i = 0; i < n; i++) pulses.push(newPulse(true));
  }

  function drawPulse(p) {
    var t = p.t;
    var head = p.s;
    var SL = 12;
    for (var i = 0; i < SL; i++) {
      var s0 = head - (p.tail * i) / SL;
      var s1 = head - (p.tail * (i + 1)) / SL;
      if (s0 < 0) break;
      s1 = Math.max(0, s1);
      var a = Math.min(head, t.len) >= s0 ? 1 : 0;
      if (!a) continue;
      var A = pointAt(t, p.dir > 0 ? s0 : t.len - s0);
      var B = pointAt(t, p.dir > 0 ? s1 : t.len - s1);
      ctx.strokeStyle = "rgba(" + ACCENT + "," + (0.55 * (1 - i / SL)).toFixed(3) + ")";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(A[0], A[1]);
      ctx.lineTo(B[0], B[1]);
      ctx.stroke();
    }
    if (head <= t.len) {
      var H0 = pointAt(t, p.dir > 0 ? head : t.len - head);
      var g = ctx.createRadialGradient(H0[0], H0[1], 0, H0[0], H0[1], 9);
      g.addColorStop(0, "rgba(" + ACCENT + ",0.55)");
      g.addColorStop(1, "rgba(" + ACCENT + ",0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(H0[0], H0[1], 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(" + ACCENT + ",0.95)";
      ctx.beginPath();
      ctx.arc(H0[0], H0[1], 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render(dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(staticLayer, 0, 0);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.lineCap = "round";

    for (var i = 0; i < pulses.length; i++) {
      var p = pulses[i];
      if (p.wait > 0) { p.wait -= dt; continue; }
      p.s += p.speed * dt;
      if (p.s - p.tail > p.t.len) { pulses[i] = newPulse(false); continue; }
      drawPulse(p);
    }
  }

  function frame(now) {
    if (!running) return;
    var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016;
    lastT = now;
    render(dt);
    rafId = requestAnimationFrame(frame);
  }

  function drawStill() {
    // versão estática: trilhas + alguns segmentos destacados
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(staticLayer, 0, 0);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.lineCap = "round";
    pulses.slice(0, 8).forEach(function (p) { p.s = p.t.len * rand(0.4, 0.9); drawPulse(p); });
  }

  function start() {
    if (running || reduceMQ.matches) return;
    running = true;
    lastT = 0;
    rafId = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  function refresh() {
    stop();
    build();
    if (reduceMQ.matches) drawStill(); else start();
  }

  var resizeTimer, lastW = window.innerWidth;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      // ignora mudanças só de altura em mobile (barra de endereço)
      if (window.innerWidth === lastW && Math.abs(window.innerHeight - H) < 140) return;
      lastW = window.innerWidth;
      refresh();
    }, 180);
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop(); else if (!reduceMQ.matches) start();
  });

  if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", refresh);

  refresh();
})();
