/* 復古版：8-bit 像素風。180×300 的低解析度畫布，放大後保持像素銳利。
 * 物理：硬派、無二段跳、重力大，跳躍手感像早期紅白機。 */
(function () {
  'use strict';
  var R = Math.round;

  var worlds = [
    { sky: ['#5c94fc', '#6c9efc', '#7ca8fd', '#8cb2fd'], hill: '#3aa83a', hill2: '#2a8a2a', top: '#58d858', topD: '#2a9a2a', brick: '#d8602c', brickD: '#8c3410', brickL: '#f8a060', cloud: '#ffffff', stars: false },
    { sky: ['#f8a868', '#f89878', '#e8808c', '#c86aa0'], hill: '#a85a7c', hill2: '#843c64', top: '#f8c858', topD: '#c8902c', brick: '#b04c4c', brickD: '#702828', brickL: '#e08080', cloud: '#ffd8c0', stars: false },
    { sky: ['#0c1440', '#142058', '#1c2c70', '#283c88'], hill: '#1c3c6c', hill2: '#142c54', top: '#68c8f8', topD: '#2c88c8', brick: '#4c5cb0', brickD: '#2a3478', brickL: '#8090e0', cloud: '#5068a8', stars: true },
    { sky: ['#f8b8e8', '#f8c8ec', '#f8d8f0', '#f8e8f4'], hill: '#78d8b8', hill2: '#50b898', top: '#f8f070', topD: '#c8b830', brick: '#58b8a8', brickD: '#307c70', brickL: '#98e8d8', cloud: '#ffffff', stars: false }
  ];

  var KID = {
    k: '#1a1030', r: '#e83828', s: '#fcd0a0', g: '#40b848', b: '#2860d8', y: '#f8d030'
  };
  var BODY = [
    '...kkkk...',
    '..krrrrk..',
    '.krrrrrrk.',
    '.kssssssk.',
    '.kskssksk.',
    '.kssssssk.',
    '..kksskk..',
    '.kggggggk.',
    'kggggggggk',
    'ksgbbbbgsk',
    '.kbbbbbbk.',
    '.kbbbbbbk.'
  ];
  var LEGS = {
    stand: ['.kbb..bbk.', '.kyk..kyk.', '.kkk..kkk.'],
    run1: ['..kbb.bbk.', '.kyyk.kyk.', '.kkkk.kkk.'],
    run2: ['.kbb.bbk..', '.kyk.kyyk.', '.kkk.kkkk.'],
    jump: ['kbbk..kbbk', 'kyyk..kyyk', 'kkkk..kkkk']
  };
  var COIN = ['..yy..', '.yyyy.', 'yyYyyy', 'yyYyyy', 'yyYyyy', 'yyYyyy', '.yyyy.', '..yy..'];
  var HEART = ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];
  var PCOL = { y: '#f8d030', Y: '#b88800', r: '#f83c3c', w: '#ffffff', k: '#1a1030' };

  function sprite(ctx, rows, pal, x, y, flipY) {
    var h = rows.length;
    for (var j = 0; j < h; j++) {
      var row = rows[flipY ? h - 1 - j : j];
      for (var i = 0; i < row.length; i++) {
        var ch = row.charAt(i);
        if (ch === '.') continue;
        ctx.fillStyle = pal[ch];
        ctx.fillRect(x + i, y + j, 1, 1);
      }
    }
  }

  var skin = {
    id: 'retro', W: 180, H: 300, scale: 0.5, pixel: true, hiDPI: false,
    worlds: worlds.length,
    particleShape: 'square',
    floaterFont: "bold 7px 'Press Start 2P', monospace", floaterStroke: 2.5,
    colors: { text: '#ffffff', perfect: '#f8d030', skip: '#58d8f8', hurt: '#f85858', stomp: '#f8d030', coin: '#f8d030', stroke: '#000000' },
    dustColors: ['#ffffff', '#d8d8d8', '#b0b0b0'],
    debrisColors: ['#d8602c', '#8c3410', '#f8a060'],
    confetti: ['#f8d030', '#f83c3c', '#58d8f8', '#58d858', '#ffffff'],
    hurtColors: ['#f83c3c', '#f8a060', '#ffffff'],
    ballColors: ['#f83c3c', '#ffffff', '#2860d8'],
    coinColors: ['#f8d030', '#ffffff'],
    config: {
      stepH: 32, gravity: 1900, jumpV: 570, cutV: 410, run: 140, airJumps: 0,
      coyote: 0.09, mantle: 9, springV: 900, hearts: 3, collapse: 50, glide: 0
    },
    music: {
      bpm: 150, div: 2, leadWave: 'square', leadVol: 0.07, bassWave: 'triangle', bassVol: 0.14,
      lead: [72, 0, 76, 0, 79, 0, 76, 0, 77, 0, 81, 0, 79, 0, 76, 0, 74, 0, 77, 0, 79, 0, 77, 0, 76, 0, 72, 0, 67, 0, 72, 0,
        72, 0, 76, 0, 79, 0, 84, 0, 83, 0, 81, 0, 79, 0, 77, 0, 76, 0, 74, 0, 72, 0, 74, 0, 72, 0, 0, 0, 0, 0, 0, 0],
      bass: [48, 0, 48, 0, 48, 0, 48, 0, 53, 0, 53, 0, 53, 0, 53, 0, 55, 0, 55, 0, 55, 0, 55, 0, 48, 0, 48, 0, 48, 0, 48, 0,
        48, 0, 48, 0, 52, 0, 52, 0, 53, 0, 53, 0, 55, 0, 55, 0, 55, 0, 55, 0, 48, 0, 48, 0, 48, 0, 0, 0, 0, 0, 0, 0],
      drums: 'k.h.s.h.k.h.s.hh'.slice(0, 16), drumVol: 0.08
    },
    sfx: {
      start: function (s) { s.tone({ f: 523, dur: 0.08, vol: 0.15 }); s.tone({ f: 784, dur: 0.12, vol: 0.15, delay: 0.08 }); },
      jump: function (s) { s.tone({ f: 300, to: 760, dur: 0.14, vol: 0.14 }); },
      airjump: function (s) { s.tone({ f: 500, to: 1000, dur: 0.12, vol: 0.12 }); },
      land: function (s) { s.noise({ dur: 0.05, vol: 0.12, f: 900 }); },
      step: function (s) { s.tone({ f: 660, dur: 0.05, vol: 0.09 }); },
      perfect: function (s, m) { s.tone({ f: 784, dur: 0.06, vol: 0.12 }); s.tone({ f: 1047, dur: 0.1, vol: 0.12, delay: 0.06 }); },
      coin: function (s) { s.tone({ f: 988, dur: 0.07, vol: 0.12 }); s.tone({ f: 1319, dur: 0.18, vol: 0.12, delay: 0.07 }); },
      heart: function (s) { [523, 659, 784, 1047].forEach(function (f, i) { s.tone({ f: f, dur: 0.08, vol: 0.12, delay: i * 0.07 }); }); },
      hit: function (s) { s.tone({ f: 400, to: 80, dur: 0.3, vol: 0.18, type: 'sawtooth' }); s.noise({ dur: 0.15, vol: 0.12 }); },
      stomp: function (s) { s.tone({ f: 200, to: 900, dur: 0.12, vol: 0.15 }); },
      spring: function (s) { s.tone({ f: 200, to: 1200, dur: 0.3, vol: 0.14, type: 'triangle' }); },
      crumble: function (s) { s.noise({ dur: 0.08, vol: 0.05, f: 500 }); },
      milestone: function (s) { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { s.tone({ f: f, dur: 0.09, vol: 0.13, delay: i * 0.08 }); }); },
      die: function (s) { [523, 466, 440, 392, 349, 262].forEach(function (f, i) { s.tone({ f: f, dur: 0.16, vol: 0.14, delay: i * 0.13 }); }); }
    },

    init: function () { /* 無 */ },

    drawBackground: function (ctx, g) {
      var w = worlds[g.world % worlds.length], W = skin.W, H = skin.H, i;
      var bandH = Math.ceil(H / 4);
      for (i = 0; i < 4; i++) { ctx.fillStyle = w.sky[i]; ctx.fillRect(0, i * bandH, W, bandH); }
      var t = g.time;
      if (w.stars) {
        ctx.fillStyle = '#ffffff';
        for (i = 0; i < 28; i++) {
          var sx = (i * 67 + 13) % W, sy = (i * 41 + 7) % 180;
          if (((i + Math.floor(t * 2)) % 5) !== 0) ctx.fillRect(sx, sy, 1, 1);
        }
        ctx.fillStyle = '#f8f8d0'; ctx.fillRect(140, 30, 8, 8); ctx.fillStyle = w.sky[0]; ctx.fillRect(143, 30, 6, 6);
      }
      // 雲（慢速視差）
      ctx.fillStyle = w.cloud;
      for (i = 0; i < 6; i++) {
        var cx = ((i * 97 - g.camX * 0.06 - t * 3) % 300 + 300) % 300 - 40;
        var cy = 30 + ((i * 53) % 110) - g.camY * 0.02 % 40;
        cy = ((cy % 200) + 200) % 200 + 10;
        ctx.fillRect(R(cx) + 4, R(cy), 20, 6);
        ctx.fillRect(R(cx), R(cy) + 3, 30, 4);
        ctx.fillRect(R(cx) + 8, R(cy) - 3, 12, 4);
      }
      // 遠山（階梯狀三角形）
      var baseY = R(220 - (g.camY * 0.05) % 30);
      for (var layer = 0; layer < 2; layer++) {
        ctx.fillStyle = layer ? w.hill2 : w.hill;
        var par = layer ? 0.18 : 0.1;
        for (i = -1; i < 5; i++) {
          var hx = R(i * 70 - ((g.camX * par) % 70) + layer * 30);
          var hh = layer ? 36 : 54;
          for (var r = 0; r < hh; r += 3) {
            var half = (hh - r) * 0.9;
            ctx.fillRect(R(hx + 35 - half), baseY + 20 - hh + r + layer * 12, R(half * 2), 3);
          }
        }
        ctx.fillRect(0, baseY + 20 + layer * 12, W, H);
      }
    },

    drawStep: function (ctx, g, s, x0, x1, y) {
      var w = worlds[g.world % worlds.length], H = skin.H;
      x0 = R(x0); x1 = R(x1); y = R(y);
      if (y > H) return;
      var wd = x1 - x0;
      // 磚塊本體
      ctx.fillStyle = w.brick; ctx.fillRect(x0, y, wd, H - y);
      ctx.fillStyle = w.brickD;
      var row = 0;
      for (var yy = y + 8; yy < H; yy += 8, row++) {
        ctx.fillRect(x0, yy, wd, 1);
        var off = (row % 2) ? 8 : 0;
        for (var xx = x0 + off; xx < x1; xx += 16) {
          if (xx > x0) ctx.fillRect(xx, yy - 8, 1, 8);
        }
      }
      ctx.fillStyle = w.brickL;
      for (yy = y + 9; yy < H; yy += 8) ctx.fillRect(x0 + 1, yy, wd - 1, 1);
      // 頂面（草地/磚面）
      ctx.fillStyle = w.top; ctx.fillRect(x0, y, wd, 5);
      ctx.fillStyle = w.topD; ctx.fillRect(x0, y + 5, wd, 2);
      for (var gx = x0 + 3; gx < x1 - 2; gx += 7) { ctx.fillStyle = w.topD; ctx.fillRect(gx, y + 5, 2, 3); }
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha *= 0.35; ctx.fillRect(x0, y, wd, 1); ctx.globalAlpha /= 0.35;
      // 左右描邊
      ctx.fillStyle = '#1a1030';
      ctx.fillRect(x0 - 1, y, 1, H - y);
      ctx.fillRect(x1, y, 1, H - y);
      // 彈簧墊
      if (s.spring) {
        var sxp = R(g.sx(s.springX)), comp = s.springT > 0 ? 3 : 0;
        ctx.fillStyle = '#1a1030'; ctx.fillRect(sxp - 7, y - 6 + comp, 14, 6 - comp);
        ctx.fillStyle = '#f83c3c'; ctx.fillRect(sxp - 6, y - 5 + comp, 12, 2);
        ctx.fillStyle = '#f8d030'; ctx.fillRect(sxp - 5, y - 3 + comp, 10, 3 - comp);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(sxp - 5, y - 5 + comp, 2, 1);
      }
    },

    drawCoin: function (ctx, g, x, y, co) {
      var f = Math.floor(co.t * 8) % 4;
      var wdt = [6, 4, 2, 4][f];
      var bob = Math.round(Math.sin(co.t * 3) * 1);
      x = R(x); y = R(y) + bob;
      ctx.fillStyle = '#1a1030'; ctx.fillRect(x - wdt / 2 - 1, y - 5, wdt + 2, 10);
      ctx.fillStyle = '#f8d030'; ctx.fillRect(x - wdt / 2, y - 4, wdt, 8);
      if (wdt > 2) { ctx.fillStyle = '#b88800'; ctx.fillRect(x - 1, y - 2, 2, 4); }
      ctx.fillStyle = '#fff'; ctx.fillRect(x - wdt / 2, y - 4, 1, 2);
    },

    drawHeart: function (ctx, g, x, y, h) {
      var bob = Math.round(Math.sin(h.t * 4) * 1.5);
      sprite(ctx, HEART, PCOL, R(x) - 3, R(y) - 3 + bob);
      ctx.fillStyle = '#fff'; ctx.fillRect(R(x) - 2, R(y) - 3 + bob, 1, 1);
    },

    drawBall: function (ctx, g, x, y, b) {
      var cx = R(x), cy = R(y - b.r * 0.5), rad = 5.5;
      var cols = ['#f83c3c', '#ffffff', '#2860d8', '#ffffff'];
      for (var j = -6; j <= 6; j++) {
        for (var i = -6; i <= 6; i++) {
          var d = Math.sqrt(i * i + j * j);
          if (d > rad) continue;
          var edge = d > rad - 1.1;
          if (edge) ctx.fillStyle = '#1a1030';
          else {
            var ang = Math.atan2(j, i) + b.rot;
            var k = ((Math.floor(ang / (Math.PI / 2)) % 4) + 4) % 4;
            ctx.fillStyle = cols[k];
          }
          ctx.fillRect(cx + i, cy + j, 1, 1);
        }
      }
    },

    drawCollapse: function (ctx, g) {
      var x = R(g.sx(g.collapseX)), H = skin.H, t = g.time;
      if (x <= 0) return;
      ctx.fillStyle = '#0a0414';
      ctx.fillRect(0, 0, x, H);
      for (var y = 0; y < H; y += 3) {
        var jag = ((y * 7 + Math.floor(t * 12) * 5) % 9) - 2;
        ctx.fillStyle = '#0a0414';
        ctx.fillRect(x, y, Math.max(0, jag), 3);
        var hot = ((y * 13 + Math.floor(t * 10) * 3) % 7);
        if (hot < 2) { ctx.fillStyle = hot ? '#f8a030' : '#f83c3c'; ctx.fillRect(x + Math.max(0, jag), y, 2, 3); }
      }
      ctx.fillStyle = '#f83c3c';
      for (y = 6; y < H; y += 22) ctx.fillRect(x - 12 - ((y * 3 + Math.floor(t * 20)) % 14), y, 2, 2);
    },

    drawChild: function (ctx, g, sx, sy) {
      var c = g.c;
      if (c.invuln > 0 && g.state === 'play' && Math.floor(g.time * 14) % 2 === 0) return;
      var legs;
      if (!c.grounded) legs = LEGS.jump;
      else if (c.blocked || g.state === 'ready') legs = LEGS.stand;
      else legs = (Math.floor(c.anim) % 2) ? LEGS.run1 : LEGS.run2;
      var rows = BODY.concat(legs);
      var dead = g.state === 'dying';
      var bob = 0;
      if (g.state === 'ready') bob = Math.floor(g.frameT * 3) % 2 ? 0 : 0;
      // 影子
      sprite(ctx, rows, KID, R(sx) - 5, R(sy) - 15 + bob, dead);
      if (c.gliding) { ctx.fillStyle = '#ffffff'; ctx.fillRect(R(sx) - 6, R(sy) - 18, 12, 1); }
    },

    drawForeground: function (ctx, g) {
      if (g.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (g.flash * 0.55) + ')'; ctx.fillRect(0, 0, skin.W, skin.H); }
      if (g.hurt > 0) { ctx.fillStyle = 'rgba(248,40,40,' + (g.hurt * 0.7) + ')'; ctx.fillRect(0, 0, skin.W, skin.H); }
    }
  };

  window.JumpEngine.launch(skin);
})();
