/* 未來復古版：合成波（Synthwave）霓虹風格。
 * 物理：低重力、長按在下落時可以滑翔（有能量條，落地回滿），
 * 掉進「資料崩壞」的故障牆會失去生命。 */
(function () {
  'use strict';
  var TAU = Math.PI * 2;

  var worlds = [
    { top: '#07001a', bot: '#4a0f6e', sunA: '#ffe14a', sunB: '#ff2bd6', grid: '#ff2bd6', acc: '#2bf0ff', acc2: '#ff2bd6', fill: '#12072e' },
    { top: '#00131f', bot: '#003f5c', sunA: '#9bffe0', sunB: '#2bf0ff', grid: '#2bf0ff', acc: '#b6ff3b', acc2: '#2bf0ff', fill: '#04202c' },
    { top: '#180008', bot: '#5c0a1e', sunA: '#ffe14a', sunB: '#ff4a3b', grid: '#ff6a2b', acc: '#ffe14a', acc2: '#ff4a3b', fill: '#2a0812' },
    { top: '#050028', bot: '#1b1a7a', sunA: '#d7c2ff', sunB: '#4a7bff', grid: '#6a8bff', acc: '#ff6ad5', acc2: '#6a8bff', fill: '#0c0a3a' }
  ];

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // 合成波配樂
  var chords = [{ r: 45, n: [57, 60, 64] }, { r: 41, n: [53, 57, 60] }, { r: 48, n: [60, 64, 67] }, { r: 43, n: [55, 59, 62] }];
  var lead = [], bass = [], arp = [];
  chords.forEach(function (ch) {
    for (var i = 0; i < 16; i++) {
      bass.push(i % 2 === 0 ? ch.r : 0);
      arp.push(ch.n[[0, 1, 2, 1][i % 4]] + (((i >> 2) % 2) ? 12 : 0));
      lead.push(i === 0 ? ch.n[2] + 12 : i === 6 ? ch.n[1] + 12 : i === 10 ? ch.n[2] + 12 : i === 12 ? ch.n[0] + 24 : 0);
    }
  });

  var scan = null;
  function scanPattern(ctx) {
    if (scan) return scan;
    var c = document.createElement('canvas');
    c.width = 4; c.height = 3;
    var x = c.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 2, 4, 1);
    scan = ctx.createPattern(c, 'repeat');
    return scan;
  }

  var skin = {
    id: 'future', W: 360, H: 600, scale: 1, pixel: false, hiDPI: true,
    worlds: worlds.length,
    particleShape: 'circle',
    floaterFont: "bold 16px 'Orbitron', 'Share Tech Mono', monospace", floaterStroke: 3,
    colors: { text: '#2bf0ff', perfect: '#ffe14a', skip: '#b6ff3b', hurt: '#ff4a6b', stomp: '#ff2bd6', coin: '#ffe14a', stroke: 'rgba(5,0,20,.85)' },
    dustColors: ['#2bf0ff', '#ff2bd6', '#ffffff'],
    debrisColors: ['#ff2bd6', '#2bf0ff', '#12072e'],
    confetti: ['#2bf0ff', '#ff2bd6', '#ffe14a', '#b6ff3b', '#ffffff'],
    hurtColors: ['#ff4a6b', '#ff2bd6', '#ffffff'],
    ballColors: ['#ff2bd6', '#2bf0ff', '#ffffff'],
    coinColors: ['#ffe14a', '#2bf0ff', '#ffffff'],
    config: {
      stepH: 36, gravity: 1250, jumpV: 520, cutV: 370, run: 160, airJumps: 0,
      coyote: 0.11, mantle: 10, springV: 820, hearts: 3, collapse: 56, glide: 0.9
    },
    music: {
      bpm: 104, div: 4, leadWave: 'square', leadVol: 0.05, leadLen: 5, bassWave: 'sawtooth', bassVol: 0.1, bassLen: 1.6,
      arpWave: 'sawtooth', arpVol: 0.035, lead: lead, bass: bass, arp: arp,
      drums: 'k.h.s.h.k.h.s.hh'.slice(0, 16), drumVol: 0.1
    },
    sfx: {
      start: function (s) { s.tone({ f: 220, to: 880, dur: 0.3, vol: 0.12, type: 'sawtooth' }); },
      jump: function (s) { s.tone({ f: 260, to: 900, dur: 0.18, vol: 0.1, type: 'sawtooth' }); s.tone({ f: 130, to: 450, dur: 0.18, vol: 0.08, type: 'square' }); },
      airjump: function (s) { s.tone({ f: 500, to: 1400, dur: 0.14, vol: 0.1, type: 'sawtooth' }); },
      land: function (s) { s.noise({ dur: 0.07, vol: 0.1, f: 600 }); s.tone({ f: 110, to: 60, dur: 0.1, vol: 0.12, type: 'sine' }); },
      step: function (s) { s.tone({ f: 880, dur: 0.05, vol: 0.06, type: 'square' }); },
      perfect: function (s) { s.tone({ f: 988, dur: 0.07, vol: 0.1, type: 'square' }); s.tone({ f: 1480, dur: 0.14, vol: 0.1, type: 'square', delay: 0.06 }); },
      coin: function (s) { s.tone({ f: 1318, dur: 0.06, vol: 0.09, type: 'square' }); s.tone({ f: 1976, dur: 0.16, vol: 0.09, type: 'square', delay: 0.06 }); },
      heart: function (s) { [392, 523, 659, 784, 1047].forEach(function (f, i) { s.tone({ f: f, dur: 0.1, vol: 0.09, type: 'sawtooth', delay: i * 0.06 }); }); },
      hit: function (s) { s.tone({ f: 600, to: 40, dur: 0.4, vol: 0.16, type: 'sawtooth' }); s.noise({ dur: 0.25, vol: 0.14, f: 4000, hp: true }); },
      stomp: function (s) { s.tone({ f: 150, to: 1000, dur: 0.15, vol: 0.12, type: 'sawtooth' }); s.noise({ dur: 0.06, vol: 0.1, f: 3000, hp: true }); },
      spring: function (s) { s.tone({ f: 150, to: 1500, dur: 0.4, vol: 0.12, type: 'sawtooth' }); },
      crumble: function (s) { s.noise({ dur: 0.06, vol: 0.04, f: 5000, hp: true }); },
      milestone: function (s) { [440, 554, 659, 880, 1108, 1318].forEach(function (f, i) { s.tone({ f: f, dur: 0.18, vol: 0.1, type: 'sawtooth', delay: i * 0.07 }); }); },
      die: function (s) { s.tone({ f: 800, to: 30, dur: 1.0, vol: 0.16, type: 'sawtooth' }); s.noise({ dur: 0.8, vol: 0.1, f: 3000, hp: true }); }
    },

    init: function (g) { g.trail = []; g.trailT = 0; },
    reset: function (g) { g.trail = []; g.trailT = 0; },
    update: function (g, dt) {
      g.trailT -= dt;
      if (g.trailT <= 0) {
        g.trailT = 0.035;
        g.trail.push({ x: g.c.x, y: g.c.y, t: g.time });
      }
      while (g.trail.length && g.time - g.trail[0].t > 0.28) g.trail.shift();
    },

    drawBackground: function (ctx, g) {
      var w = worlds[g.world % worlds.length], W = skin.W, H = skin.H, i;
      var t = g.time;
      var gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, w.top); gr.addColorStop(0.55, w.bot); gr.addColorStop(1, w.top);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      // 星星
      for (i = 0; i < 50; i++) {
        var sx = (i * 89 + 17) % W, sy = (i * 53 + 9) % 300;
        ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.2 + i * 1.7));
        ctx.fillStyle = '#fff'; ctx.fillRect(sx, sy, 1.6, 1.6);
      }
      ctx.globalAlpha = 1;
      var hz = 330 - (g.camY * 0.02) % 24;
      // 條紋太陽
      var sunX = 250, sunY = hz - 70, R = 62;
      var sg = ctx.createLinearGradient(0, sunY - R, 0, sunY + R);
      sg.addColorStop(0, w.sunA); sg.addColorStop(1, w.sunB);
      ctx.save();
      ctx.beginPath(); ctx.arc(sunX, sunY, R, 0, TAU); ctx.clip();
      ctx.fillStyle = sg; ctx.fillRect(sunX - R, sunY - R, R * 2, R * 2);
      ctx.fillStyle = w.bot;
      for (i = 0; i < 7; i++) {
        var by = sunY + 6 + i * 9 + ((t * 4) % 9) * 0, bh = 1.2 + i * 0.9;
        ctx.fillRect(sunX - R, by, R * 2, bh);
      }
      ctx.restore();
      // 山脈（線框）
      ctx.strokeStyle = w.acc2; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.85;
      ctx.fillStyle = w.top;
      ctx.beginPath(); ctx.moveTo(0, hz);
      for (var x = 0; x <= W + 30; x += 30) {
        var wx = x + g.camX * 0.12;
        var hh = 24 + Math.abs(Math.sin(wx * 0.013)) * 40 + Math.abs(Math.sin(wx * 0.041)) * 14;
        ctx.lineTo(x, hz - hh);
      }
      ctx.lineTo(W, hz); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1;
      // 地平線以下的透視網格
      var gh = H - hz;
      var g2 = ctx.createLinearGradient(0, hz, 0, H);
      g2.addColorStop(0, w.bot); g2.addColorStop(1, w.top);
      ctx.fillStyle = g2; ctx.fillRect(0, hz, W, gh);
      ctx.strokeStyle = w.grid; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.6;
      var off = ((g.camX * 0.35) % 60 + 60) % 60;
      ctx.beginPath();
      for (i = -12; i <= 14; i++) {
        var gxx = i * 60 - off + W * 0.5;
        ctx.moveTo(W * 0.5 + (gxx - W * 0.5) * 0.05, hz);
        ctx.lineTo(W * 0.5 + (gxx - W * 0.5) * 3.2, H);
      }
      var k;
      for (k = 0; k < 10; k++) {
        var p = ((k + ((-g.camY * 0.01 + t * 0.4) % 1 + 1) % 1) / 10);
        var yy = hz + Math.pow(p, 2.2) * gh;
        ctx.moveTo(0, yy); ctx.lineTo(W, yy);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = w.grid; ctx.globalAlpha = 0.9; ctx.fillRect(0, hz - 1, W, 2); ctx.globalAlpha = 1;
    },

    drawStep: function (ctx, g, s, x0, x1, y) {
      var w = worlds[g.world % worlds.length], H = skin.H;
      if (y > H + 10) return;
      var wd = x1 - x0;
      var gr = ctx.createLinearGradient(0, y, 0, H);
      gr.addColorStop(0, w.fill); gr.addColorStop(1, '#030010');
      ctx.fillStyle = gr; ctx.fillRect(x0, y, wd, H - y);
      // 內部網格
      ctx.strokeStyle = w.acc2; ctx.globalAlpha = 0.18; ctx.lineWidth = 1;
      ctx.beginPath();
      for (var xx = x0 + 12; xx < x1; xx += 24) { ctx.moveTo(xx, y); ctx.lineTo(xx, H); }
      for (var yy = y + 22; yy < H; yy += 22) { ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); }
      ctx.stroke();
      ctx.globalAlpha = 1;
      // 側邊霓虹
      ctx.strokeStyle = w.acc2; ctx.lineWidth = 2; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0, H); ctx.moveTo(x1, y); ctx.lineTo(x1, H); ctx.stroke();
      ctx.globalAlpha = 1;
      // 頂部霓虹光條
      ctx.shadowColor = w.acc; ctx.shadowBlur = 14;
      ctx.fillStyle = w.acc; ctx.fillRect(x0, y - 1.5, wd, 3.5);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.7; ctx.fillRect(x0 + 2, y - 0.5, wd - 4, 1); ctx.globalAlpha = 1;
      // 跑道指示燈
      ctx.fillStyle = w.acc2;
      for (var lx = x0 + 10; lx < x1 - 6; lx += 20) {
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(g.time * 5 - lx * 0.05);
        ctx.fillRect(lx, y + 6, 8, 2);
      }
      ctx.globalAlpha = 1;
      if (s.spring) {
        var sxp = g.sx(s.springX), comp = s.springT > 0 ? 6 : 0;
        ctx.shadowColor = '#ffe14a'; ctx.shadowBlur = 12;
        ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(sxp - 12, y - 6 + comp * 0.5); ctx.lineTo(sxp, y - 14 + comp); ctx.lineTo(sxp + 12, y - 6 + comp * 0.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sxp - 12, y - 2 + comp * 0.3); ctx.lineTo(sxp, y - 10 + comp); ctx.lineTo(sxp + 12, y - 2 + comp * 0.3); ctx.stroke();
        ctx.shadowBlur = 0;
      }
    },

    drawCoin: function (ctx, g, x, y, co) {
      var bob = Math.sin(co.t * 3) * 3;
      var sxw = Math.abs(Math.cos(co.t * 3.5)) * 0.85 + 0.15;
      ctx.save(); ctx.translate(x, y + bob); ctx.scale(sxw, 1);
      ctx.shadowColor = '#ffe14a'; ctx.shadowBlur = 12;
      ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff6a8'; ctx.fillRect(-1.5, -4.5, 3, 9);
      ctx.restore();
    },

    drawHeart: function (ctx, g, x, y, h) {
      var bob = Math.sin(h.t * 3) * 3;
      ctx.save(); ctx.translate(x, y + bob);
      ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 14;
      ctx.strokeStyle = '#ff2bd6'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 9); ctx.lineTo(-11, -1); ctx.lineTo(-11, -6); ctx.lineTo(-6, -10); ctx.lineTo(0, -5);
      ctx.lineTo(6, -10); ctx.lineTo(11, -6); ctx.lineTo(11, -1); ctx.closePath(); ctx.stroke();
      ctx.restore();
    },

    drawBall: function (ctx, g, x, y, b) {
      var cx = x, cy = y - b.r, r = b.r + 1;
      ctx.save();
      ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 12;
      ctx.strokeStyle = '#ff2bd6'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#2bf0ff'; ctx.lineWidth = 1.4;
      var sw = Math.abs(Math.cos(b.rot)) * r;
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(1, sw), r, 0, 0, TAU); ctx.stroke();
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(b.rot);
      ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
      ctx.restore();
      ctx.restore();
    },

    drawCollapse: function (ctx, g) {
      var x = g.sx(g.collapseX), H = skin.H, t = g.time;
      if (x <= -20) return;
      ctx.fillStyle = 'rgba(3,0,12,.97)';
      ctx.fillRect(-5, 0, x + 5, H);
      var seed = Math.floor(t * 18), i;
      for (i = 0; i < 22; i++) {
        var n = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; n -= Math.floor(n);
        var yy = n * H, hh = 2 + ((n * 977) % 1) * 10, len = 20 + ((n * 313) % 1) * 90;
        ctx.fillStyle = i % 2 ? 'rgba(255,43,214,.75)' : 'rgba(43,240,255,.75)';
        ctx.fillRect(x - len + (i % 2 ? 3 : -3), yy, len + 8, hh);
      }
      var gl = ctx.createLinearGradient(x - 6, 0, x + 40, 0);
      gl.addColorStop(0, 'rgba(255,74,107,.8)'); gl.addColorStop(1, 'rgba(255,74,107,0)');
      ctx.fillStyle = gl; ctx.fillRect(x - 6, 0, 46, H);
      ctx.fillStyle = '#ff4a6b'; ctx.fillRect(x - 2, 0, 3, H);
    },

    drawChild: function (ctx, g, sx, sy) {
      var c = g.c, t = g.time, i;
      var w = worlds[g.world % worlds.length];
      // 殘影
      for (i = 0; i < g.trail.length; i++) {
        var tr = g.trail[i], a = 1 - (g.time - tr.t) / 0.28;
        ctx.globalAlpha = Math.max(0, a * 0.35);
        ctx.fillStyle = w.acc2;
        rr(ctx, g.sx(tr.x) - 6, g.sy(tr.y) - 28, 12, 24, 5); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (c.invuln > 0 && g.state === 'play' && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.3;
      var sq = c.sq, scX = 1 + sq * 0.45, scY = 1 - sq * 0.55;
      ctx.save();
      ctx.translate(sx, sy);
      if (g.state === 'dying') { ctx.translate(0, -14); ctx.rotate(g.deathT * 8); ctx.translate(0, 14); }
      // 滑翔光環
      if (c.gliding) {
        ctx.strokeStyle = w.acc; ctx.shadowColor = w.acc; ctx.shadowBlur = 14; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 4, 16 + Math.sin(t * 30) * 2, 4, 0, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 9, 11, 2.5, 0, 0, TAU); ctx.stroke();
        ctx.shadowBlur = 0;
      }
      ctx.scale(scX, scY);
      var run = c.grounded && !c.blocked && g.state === 'play';
      var ph = c.anim * 1.5;
      var l1 = run ? Math.sin(ph) * 6 : (c.grounded ? 0 : 5);
      var l2 = run ? -Math.sin(ph) * 6 : (c.grounded ? 0 : -4);
      ctx.shadowColor = w.acc; ctx.shadowBlur = 10;
      ctx.lineWidth = 2; ctx.lineJoin = 'round';
      // 噴射背包
      ctx.fillStyle = '#10062a'; ctx.strokeStyle = w.acc2;
      rr(ctx, -14, -22, 8, 14, 3); ctx.fill(); ctx.stroke();
      if (!c.grounded) {
        ctx.fillStyle = w.acc2; ctx.globalAlpha *= 0.85;
        ctx.beginPath(); ctx.moveTo(-13, -8); ctx.lineTo(-7, -8); ctx.lineTo(-10, -8 + 6 + Math.random() * 5); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = c.invuln > 0 ? 0.3 : 1;
      }
      // 腿
      ctx.strokeStyle = w.acc; ctx.fillStyle = '#10062a';
      rr(ctx, -5 + l2 * 0.4, -10, 5, 8, 2); ctx.fill(); ctx.stroke();
      rr(ctx, 1 + l1 * 0.4, -10, 5, 8, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = w.acc2;
      rr(ctx, -6 + l2, -3.5, 8, 3.5, 1.7); ctx.fill();
      rr(ctx, 0 + l1, -3.5, 8, 3.5, 1.7); ctx.fill();
      // 身體
      ctx.fillStyle = '#10062a'; ctx.strokeStyle = w.acc;
      rr(ctx, -7, -21, 14, 13, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = w.acc2; ctx.fillRect(-3, -17, 6, 2);
      // 頭盔
      ctx.fillStyle = '#10062a';
      ctx.beginPath(); ctx.arc(0.5, -27, 9, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      var vg = ctx.createLinearGradient(0, -33, 0, -22);
      vg.addColorStop(0, w.acc); vg.addColorStop(1, w.acc2);
      ctx.fillStyle = vg;
      rr(ctx, -2.5, -31, 12, 8, 3.5); ctx.fill();
      ctx.fillStyle = '#10062a'; ctx.fillRect(2.5, -28.5, 2, 2.6); ctx.fillRect(6.2, -28.5, 2, 2.6);
      // 天線
      ctx.strokeStyle = w.acc2; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0.5, -36); ctx.lineTo(0.5, -41); ctx.stroke();
      ctx.fillStyle = Math.floor(t * 4) % 2 ? '#fff' : w.acc2; ctx.beginPath(); ctx.arc(0.5, -42, 2, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    },

    drawForeground: function (ctx, g) {
      var W = skin.W, H = skin.H;
      ctx.fillStyle = scanPattern(ctx); ctx.fillRect(0, 0, W, H);
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.82);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,10,.5)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      if (g.flash > 0) { ctx.fillStyle = 'rgba(43,240,255,' + g.flash * 0.45 + ')'; ctx.fillRect(0, 0, W, H); }
      if (g.hurt > 0) {
        ctx.fillStyle = 'rgba(255,43,107,' + g.hurt * 0.5 + ')'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(43,240,255,.5)';
        for (var i = 0; i < 5; i++) ctx.fillRect(0, Math.random() * H, W, 2 + Math.random() * 6);
      }
    }
  };

  window.JumpEngine.launch(skin);
})();
