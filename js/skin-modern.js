/* 現代版：柔和向量畫風、視差背景、擠壓拉伸動畫。
 * 物理：重力適中，可以空中二段跳，落地與起跳都有彈性手感。 */
(function () {
  'use strict';
  var TAU = Math.PI * 2;

  var worlds = [
    { top: '#8fd3ff', bot: '#e9f8ff', sun: '#fff3b0', hill: ['#b6e3c4', '#8fd0a8', '#6bbd8d'], face: '#f3c58b', slab: '#8ad46a', slabD: '#5fb04a', side: '#d9a56a', plank: 'rgba(120,70,30,.14)', cloud: '#ffffff', stars: false },
    { top: '#ff9a8b', bot: '#ffe0a3', sun: '#fff0c8', hill: ['#e7a6a0', '#cf8a94', '#b0708a'], face: '#e8a98c', slab: '#ffcf70', slabD: '#e0a540', side: '#c9826f', plank: 'rgba(90,30,40,.15)', cloud: '#ffe9dd', stars: false },
    { top: '#14183f', bot: '#3b3f86', sun: '#f7f3d6', hill: ['#2b3470', '#222a5c', '#1a2148'], face: '#6e78c9', slab: '#8fe0ff', slabD: '#53b4e0', side: '#4c569f', plank: 'rgba(10,10,50,.22)', cloud: '#4e5aa8', stars: true },
    { top: '#ffb8e1', bot: '#d9f3ff', sun: '#ffffff', hill: ['#e6c8f5', '#cfa8ec', '#b88ae0'], face: '#f0a8d0', slab: '#a8f0d0', slabD: '#6cd0a8', side: '#d890b8', plank: 'rgba(120,30,90,.14)', cloud: '#ffffff', stars: false }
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

  function heartPath(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.9);
    ctx.bezierCurveTo(-s * 1.4, -s * 0.1, -s * 0.8, -s * 1.1, 0, -s * 0.4);
    ctx.bezierCurveTo(s * 0.8, -s * 1.1, s * 1.4, -s * 0.1, 0, s * 0.9);
    ctx.closePath();
  }

  var skin = {
    id: 'modern', W: 360, H: 600, scale: 1, pixel: false, hiDPI: true,
    worlds: worlds.length,
    particleShape: 'circle',
    floaterFont: "800 17px 'Nunito', 'PingFang TC', 'Noto Sans TC', system-ui, sans-serif", floaterStroke: 4,
    colors: { text: '#ffffff', perfect: '#ffd84a', skip: '#6fe3ff', hurt: '#ff6b81', stomp: '#ffd84a', coin: '#ffd84a', stroke: 'rgba(40,40,80,.55)' },
    dustColors: ['#ffffff', '#f2e6d0', '#e8d5b0'],
    debrisColors: ['#d9a56a', '#b9854a', '#f3c58b'],
    confetti: ['#ff6b81', '#ffd84a', '#6fe3ff', '#8ad46a', '#c58bff'],
    hurtColors: ['#ff6b81', '#ff9aa8', '#ffffff'],
    ballColors: ['#ff6b81', '#ffd84a', '#6fe3ff'],
    coinColors: ['#ffd84a', '#fff3b0', '#ffffff'],
    config: {
      stepH: 36, gravity: 1700, jumpV: 590, cutV: 400, run: 150, airJumps: 1, airV: 480,
      coyote: 0.1, mantle: 10, springV: 960, hearts: 3, collapse: 52, glide: 0
    },
    music: {
      bpm: 112, div: 2, leadWave: 'triangle', leadVol: 0.12, leadLen: 2.2, bassWave: 'sine', bassVol: 0.2, bassLen: 3.5,
      lead: [76, 0, 79, 0, 81, 79, 76, 0, 74, 0, 76, 0, 79, 0, 0, 0, 72, 0, 74, 76, 79, 0, 76, 0, 74, 0, 72, 0, 67, 0, 0, 0,
        76, 0, 79, 0, 84, 0, 81, 79, 76, 0, 74, 0, 76, 0, 0, 0, 79, 0, 76, 74, 72, 0, 74, 0, 72, 0, 0, 0, 0, 0, 0, 0],
      bass: [48, 0, 0, 0, 55, 0, 0, 0, 45, 0, 0, 0, 52, 0, 0, 0, 41, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 50, 0, 0, 0,
        48, 0, 0, 0, 55, 0, 0, 0, 45, 0, 0, 0, 52, 0, 0, 0, 41, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 43, 0, 0, 0],
      drums: 'k...h...s...h...'.replace('k', 'k'), drumVol: 0.05
    },
    sfx: {
      start: function (s) { s.tone({ f: 523, dur: 0.15, vol: 0.12, type: 'triangle' }); s.tone({ f: 784, dur: 0.2, vol: 0.12, type: 'triangle', delay: 0.1 }); },
      jump: function (s) { s.tone({ f: 380, to: 760, dur: 0.16, vol: 0.14, type: 'sine' }); },
      airjump: function (s) { s.tone({ f: 600, to: 1200, dur: 0.15, vol: 0.12, type: 'sine' }); s.tone({ f: 900, to: 1500, dur: 0.1, vol: 0.06, type: 'triangle', delay: 0.04 }); },
      land: function (s) { s.noise({ dur: 0.06, vol: 0.1, f: 700 }); },
      step: function (s) { s.tone({ f: 700, dur: 0.08, vol: 0.07, type: 'sine' }); },
      perfect: function (s) { s.tone({ f: 880, dur: 0.1, vol: 0.12, type: 'triangle' }); s.tone({ f: 1320, dur: 0.18, vol: 0.12, type: 'triangle', delay: 0.07 }); },
      coin: function (s) { s.tone({ f: 1175, dur: 0.08, vol: 0.12, type: 'sine' }); s.tone({ f: 1568, dur: 0.22, vol: 0.12, type: 'sine', delay: 0.07 }); },
      heart: function (s) { [523, 659, 784, 1047].forEach(function (f, i) { s.tone({ f: f, dur: 0.14, vol: 0.12, type: 'triangle', delay: i * 0.08 }); }); },
      hit: function (s) { s.tone({ f: 300, to: 90, dur: 0.3, vol: 0.18, type: 'sawtooth' }); s.noise({ dur: 0.12, vol: 0.1 }); },
      stomp: function (s) { s.tone({ f: 250, to: 800, dur: 0.14, vol: 0.14, type: 'triangle' }); s.noise({ dur: 0.05, vol: 0.08, f: 1500 }); },
      spring: function (s) { s.tone({ f: 220, to: 1100, dur: 0.35, vol: 0.14, type: 'sine' }); },
      crumble: function (s) { s.noise({ dur: 0.1, vol: 0.05, f: 400 }); },
      milestone: function (s) { [523, 659, 784, 1047, 1319].forEach(function (f, i) { s.tone({ f: f, dur: 0.22, vol: 0.12, type: 'triangle', delay: i * 0.09 }); }); },
      die: function (s) { [523, 440, 349, 262].forEach(function (f, i) { s.tone({ f: f, dur: 0.3, vol: 0.14, type: 'triangle', delay: i * 0.18 }); }); }
    },

    init: function () {},

    drawBackground: function (ctx, g) {
      var w = worlds[g.world % worlds.length], W = skin.W, H = skin.H, i;
      var gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, w.top); gr.addColorStop(1, w.bot);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      var t = g.time;
      // 太陽 / 月亮
      var sunY = 120 - (g.camY * 0.03) % 60;
      var glow = ctx.createRadialGradient(270, sunY, 6, 270, sunY, 90);
      glow.addColorStop(0, w.stars ? 'rgba(247,243,214,.5)' : 'rgba(255,248,200,.7)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow; ctx.fillRect(150, sunY - 100, 220, 200);
      ctx.fillStyle = w.sun; ctx.beginPath(); ctx.arc(270, sunY, 26, 0, TAU); ctx.fill();
      if (w.stars) {
        for (i = 0; i < 40; i++) {
          var sx = (i * 83 + 11) % W, sy = (i * 47 + 5) % 380;
          ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i));
          ctx.fillStyle = '#fff'; ctx.fillRect(sx, sy, 2, 2);
        }
        ctx.globalAlpha = 1;
      }
      // 雲
      ctx.fillStyle = w.cloud; ctx.globalAlpha = 0.85;
      for (i = 0; i < 6; i++) {
        var cx = ((i * 170 - g.camX * 0.08 - t * 5) % 700 + 700) % 700 - 140;
        var cy = 50 + (i * 71) % 230 + ((-g.camY * 0.03) % 30);
        ctx.beginPath();
        ctx.arc(cx, cy, 16, 0, TAU); ctx.arc(cx + 18, cy - 8, 20, 0, TAU);
        ctx.arc(cx + 40, cy - 2, 17, 0, TAU); ctx.arc(cx + 56, cy + 4, 12, 0, TAU);
        ctx.rect(cx, cy, 56, 14);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // 三層山丘
      for (var L = 0; L < 3; L++) {
        var par = 0.1 + L * 0.12, base = 360 + L * 70 - ((g.camY * (0.05 + L * 0.04)) % 60);
        ctx.fillStyle = w.hill[L];
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (var x = 0; x <= W + 20; x += 20) {
          var wx = x + g.camX * par;
          var y = base + Math.sin(wx * 0.011 + L * 2) * 26 + Math.sin(wx * 0.027 + L) * 10;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath(); ctx.fill();
      }
    },

    drawStep: function (ctx, g, s, x0, x1, y) {
      var w = worlds[g.world % worlds.length], H = skin.H;
      if (y > H + 10) return;
      var wd = x1 - x0;
      // 陰影
      ctx.fillStyle = 'rgba(0,0,0,.12)';
      ctx.fillRect(x1, y + 6, 6, H - y);
      // 本體
      var gr = ctx.createLinearGradient(x0, y, x0 + wd, y);
      gr.addColorStop(0, w.face); gr.addColorStop(1, w.side);
      ctx.fillStyle = gr;
      ctx.fillRect(x0, y + 8, wd, H - y);
      // 木板線
      ctx.fillStyle = w.plank;
      for (var yy = y + 30; yy < H; yy += 26) ctx.fillRect(x0, yy, wd, 2);
      for (var xx = x0 + 22 + (s.id * 7) % 20; xx < x1 - 6; xx += 46) ctx.fillRect(xx, y + 12, 2, 18);
      // 頂板
      ctx.fillStyle = w.slabD; rr(ctx, x0 - 2, y - 1, wd + 4, 16, 7); ctx.fill();
      ctx.fillStyle = w.slab; rr(ctx, x0 - 2, y - 3, wd + 4, 13, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.4)'; rr(ctx, x0 + 3, y - 1, wd - 6, 3, 1.5); ctx.fill();
      // 小草
      ctx.strokeStyle = w.slabD; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (var gx = x0 + 10 + (s.id * 13) % 14; gx < x1 - 8; gx += 24) {
        ctx.beginPath(); ctx.moveTo(gx, y - 2); ctx.lineTo(gx - 2, y - 8); ctx.moveTo(gx, y - 2); ctx.lineTo(gx + 3, y - 7); ctx.stroke();
      }
      // 彈簧
      if (s.spring) {
        var sxp = g.sx(s.springX), comp = s.springT > 0 ? 7 : 0;
        ctx.strokeStyle = '#c4c9d8'; ctx.lineWidth = 3;
        ctx.beginPath();
        var top = y - 16 + comp, k;
        ctx.moveTo(sxp - 8, y - 3);
        for (k = 0; k < 4; k++) { ctx.lineTo(sxp + (k % 2 ? -8 : 8), y - 3 - (k + 1) * (13 - comp) / 4); }
        ctx.stroke();
        ctx.fillStyle = '#ff6b81'; rr(ctx, sxp - 14, top - 5, 28, 7, 3.5); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.5)'; rr(ctx, sxp - 11, top - 4, 14, 2.5, 1.2); ctx.fill();
      }
    },

    drawCoin: function (ctx, g, x, y, co) {
      var bob = Math.sin(co.t * 3) * 3;
      var sxw = Math.abs(Math.cos(co.t * 4)) * 0.8 + 0.2;
      ctx.save(); ctx.translate(x, y + bob); ctx.scale(sxw, 1);
      ctx.fillStyle = '#e0a800'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(0, 0, 8.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#e8b400'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(-3, -3, 2, 0, TAU); ctx.fill();
      ctx.restore();
    },

    drawHeart: function (ctx, g, x, y, h) {
      var bob = Math.sin(h.t * 3) * 3, sc = 1 + Math.sin(h.t * 6) * 0.07;
      ctx.save(); ctx.translate(x, y + bob); ctx.scale(sc, sc);
      ctx.shadowColor = 'rgba(255,107,129,.7)'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff6b81'; heartPath(ctx, 11); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(-5, -5, 3, 2, -0.6, 0, TAU); ctx.fill();
      ctx.restore();
    },

    drawBall: function (ctx, g, x, y, b) {
      var r = b.r + 1;
      ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.ellipse(x, y + 1, r * 0.9, 3, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(x, y - b.r); ctx.rotate(b.rot);
      var cols = ['#ff6b81', '#ffffff', '#6fe3ff', '#ffffff', '#ffd84a', '#ffffff'];
      for (var i = 0; i < 6; i++) {
        ctx.fillStyle = cols[i];
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, i * TAU / 6, (i + 1) * TAU / 6); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(40,40,80,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y - b.r, r, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(x - 4, y - b.r - 5, 3.5, 2.2, -0.7, 0, TAU); ctx.fill();
    },

    drawCollapse: function (ctx, g) {
      var x = g.sx(g.collapseX), H = skin.H, t = g.time;
      if (x <= -20) return;
      var gr = ctx.createLinearGradient(x - 90, 0, x + 40, 0);
      gr.addColorStop(0, 'rgba(26,12,48,1)'); gr.addColorStop(0.7, 'rgba(26,12,48,.96)'); gr.addColorStop(1, 'rgba(26,12,48,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(-5, 0);
      for (var y = 0; y <= H; y += 14) {
        ctx.lineTo(x + Math.sin(y * 0.05 + t * 6) * 8 + Math.sin(y * 0.13 - t * 4) * 5, y);
      }
      ctx.lineTo(-5, H); ctx.closePath(); ctx.fill();
      var glow = ctx.createLinearGradient(x - 10, 0, x + 50, 0);
      glow.addColorStop(0, 'rgba(255,90,110,.35)'); glow.addColorStop(1, 'rgba(255,90,110,0)');
      ctx.fillStyle = glow; ctx.fillRect(x - 10, 0, 60, H);
      // 小幽靈眼睛
      ctx.fillStyle = '#ffd1d9';
      for (var k = 0; k < 6; k++) {
        var ey = 40 + k * 95 + Math.sin(t * 2 + k) * 10, ex = x - 24 - (k % 3) * 18;
        ctx.beginPath(); ctx.arc(ex, ey, 3.2, 0, TAU); ctx.arc(ex + 11, ey, 3.2, 0, TAU); ctx.fill();
      }
    },

    drawChild: function (ctx, g, sx, sy) {
      var c = g.c, t = g.time;
      if (c.invuln > 0 && g.state === 'play' && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.35;
      var sq = c.sq, scX = 1 + sq * 0.5, scY = 1 - sq * 0.6;
      if (sq < 0) { scX = 1 + sq * 0.45; scY = 1 - sq * 0.55; }
      ctx.save();
      ctx.translate(sx, sy);
      if (g.state === 'dying') { ctx.translate(0, -14); ctx.rotate(g.deathT * 9); ctx.translate(0, 14); }
      // 影子
      ctx.fillStyle = 'rgba(0,0,0,.15)';
      if (c.grounded) { ctx.beginPath(); ctx.ellipse(0, 1, 11, 3, 0, 0, TAU); ctx.fill(); }
      ctx.scale(scX, scY);
      var run = c.grounded && !c.blocked && g.state === 'play';
      var ph = c.anim * 1.5;
      var l1 = run ? Math.sin(ph) * 6 : (c.grounded ? 0 : 5);
      var l2 = run ? -Math.sin(ph) * 6 : (c.grounded ? 0 : -4);
      var bob = run ? Math.abs(Math.sin(ph)) * -1.6 : 0;
      ctx.translate(0, bob);
      // 背包
      ctx.fillStyle = '#ff9f43'; rr(ctx, -13, -21, 8, 13, 3); ctx.fill();
      ctx.fillStyle = '#e5812a'; rr(ctx, -13, -14, 8, 3, 1); ctx.fill();
      // 腿
      ctx.fillStyle = '#4a6fe0';
      rr(ctx, -5 + l2 * 0.4, -10, 5, 8, 2); ctx.fill();
      rr(ctx, 1 + l1 * 0.4, -10, 5, 8, 2); ctx.fill();
      ctx.fillStyle = '#ff6b81';
      rr(ctx, -6 + l2, -3.5, 8, 3.5, 1.7); ctx.fill();
      rr(ctx, 0 + l1, -3.5, 8, 3.5, 1.7); ctx.fill();
      // 身體
      ctx.fillStyle = '#ffd84a'; rr(ctx, -7, -20, 14, 12, 5); ctx.fill();
      ctx.fillStyle = '#4a6fe0'; rr(ctx, -7, -13, 14, 6, 3); ctx.fill();
      // 手
      var arm = run ? Math.sin(ph + Math.PI) * 5 : (c.grounded ? 0 : -6);
      ctx.fillStyle = '#ffd9b3'; ctx.beginPath(); ctx.arc(7 + arm * 0.3, -14 - (c.grounded ? 0 : 3), 2.6, 0, TAU); ctx.fill();
      // 頭
      ctx.fillStyle = '#ffd9b3'; ctx.beginPath(); ctx.arc(0.5, -26, 8.6, 0, TAU); ctx.fill();
      // 頭髮 / 帽
      ctx.fillStyle = '#ff6b81'; ctx.beginPath(); ctx.arc(0.5, -27.5, 8.8, Math.PI * 1.02, Math.PI * 2 - 0.02); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(0.5, -35.5, 2.4, 0, TAU); ctx.fill();
      // 竹蜻蜓
      var pa = t * (c.grounded ? 8 : 26);
      ctx.strokeStyle = '#6fe3ff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0.5 - Math.cos(pa) * 8, -38); ctx.lineTo(0.5 + Math.cos(pa) * 8, -38); ctx.stroke();
      // 臉
      ctx.fillStyle = '#2b2d42'; ctx.beginPath(); ctx.arc(4.2, -25.5, 1.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(-1.4, -25.5, 1.4, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,120,140,.55)'; ctx.beginPath(); ctx.arc(6, -22.5, 1.9, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2b2d42'; ctx.lineWidth = 1; ctx.beginPath();
      ctx.arc(2.2, -22.6, 1.6, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    },

    drawForeground: function (ctx, g) {
      var W = skin.W, H = skin.H;
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.8);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,20,60,.22)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      if (g.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + g.flash * 0.5 + ')'; ctx.fillRect(0, 0, W, H); }
      if (g.hurt > 0) { ctx.fillStyle = 'rgba(255,60,80,' + g.hurt * 0.55 + ')'; ctx.fillRect(0, 0, W, H); }
    }
  };

  window.JumpEngine.launch(skin);
})();
