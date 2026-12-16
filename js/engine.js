/* 小朋友上樓梯 — 共用遊戲引擎
 * 三個版本（復古 / 現代 / 未來復古）共用同一套物理與計分，
 * 各自的 skin 負責繪圖、音效、物理參數。
 */
(function (global) {
  'use strict';

  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------------ */
  /* 音效 / 音樂                                                         */
  /* ------------------------------------------------------------------ */
  function Sound() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    try { this.muted = localStorage.getItem('jumpUpstairs.muted') === '1'; } catch (e) { /* ignore */ }
    this.music = null;
    this.timer = null;
    this.tempoMul = 1;
  }
  Sound.prototype.unlock = function () {
    if (!this.ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  };
  Sound.prototype.setMuted = function (m) {
    this.muted = m;
    try { localStorage.setItem('jumpUpstairs.muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  };
  Sound.prototype.tone = function (o) {
    if (!this.ctx || this.muted) return;
    var t = this.ctx.currentTime + (o.delay || 0);
    var osc = this.ctx.createOscillator();
    var g = this.ctx.createGain();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + o.dur);
    var v = o.vol == null ? 0.2 : o.vol;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + o.dur + 0.03);
  };
  Sound.prototype.noise = function (o) {
    if (!this.ctx || this.muted) return;
    var t = this.ctx.currentTime + (o.delay || 0);
    var len = Math.max(1, Math.floor(this.ctx.sampleRate * o.dur));
    var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = this.ctx.createBufferSource();
    src.buffer = buf;
    var filt = this.ctx.createBiquadFilter();
    filt.type = o.hp ? 'highpass' : 'lowpass';
    filt.frequency.value = o.f || 3000;
    var g = this.ctx.createGain();
    g.gain.setValueAtTime(o.vol == null ? 0.2 : o.vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(filt); filt.connect(g); g.connect(this.master);
    src.start(t);
  };
  Sound.prototype.note = function (midi, time, dur, wave, vol) {
    if (!this.ctx || this.muted) return;
    var osc = this.ctx.createOscillator();
    var g = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(time); osc.stop(time + dur + 0.03);
  };
  Sound.prototype.drum = function (kind, time, vol) {
    if (!this.ctx || this.muted) return;
    if (kind === 'k') {
      var osc = this.ctx.createOscillator();
      var g = this.ctx.createGain();
      osc.frequency.setValueAtTime(150, time);
      osc.frequency.exponentialRampToValueAtTime(40, time + 0.12);
      g.gain.setValueAtTime(vol, time);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.15);
      osc.connect(g); g.connect(this.master);
      osc.start(time); osc.stop(time + 0.18);
    } else {
      var len = Math.floor(this.ctx.sampleRate * (kind === 's' ? 0.1 : 0.04));
      var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var src = this.ctx.createBufferSource();
      src.buffer = buf;
      var f = this.ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = kind === 's' ? 1500 : 6000;
      var g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(vol * (kind === 's' ? 1 : 0.6), time);
      g2.gain.exponentialRampToValueAtTime(0.0001, time + (kind === 's' ? 0.1 : 0.04));
      src.connect(f); f.connect(g2); g2.connect(this.master);
      src.start(time);
    }
  };
  Sound.prototype.startMusic = function (m) {
    var self = this;
    this.stopMusic();
    if (!this.ctx || !m) return;
    this.music = m;
    this.mi = 0;
    this.mnext = this.ctx.currentTime + 0.1;
    this.timer = setInterval(function () { self.tick(); }, 40);
  };
  Sound.prototype.stopMusic = function () {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  };
  Sound.prototype.tick = function () {
    var m = this.music;
    if (!m || !this.ctx) return;
    var dur = 60 / m.bpm / (m.div || 2) / this.tempoMul;
    while (this.mnext < this.ctx.currentTime + 0.2) {
      var i = this.mi;
      var l = m.lead[i % m.lead.length];
      var b = m.bass[i % m.bass.length];
      if (l) this.note(l, this.mnext, dur * (m.leadLen || 1.6), m.leadWave, m.leadVol);
      if (b) this.note(b, this.mnext, dur * (m.bassLen || 1.8), m.bassWave, m.bassVol);
      if (m.arp) {
        var a = m.arp[i % m.arp.length];
        if (a) this.note(a, this.mnext, dur * 0.9, m.arpWave || 'sawtooth', m.arpVol || 0.04);
      }
      if (m.drums) {
        var dch = m.drums[i % m.drums.length];
        if (dch !== '.') this.drum(dch, this.mnext, m.drumVol || 0.12);
      }
      this.mnext += dur;
      this.mi++;
    }
  };

  /* ------------------------------------------------------------------ */
  /* 遊戲主體                                                            */
  /* ------------------------------------------------------------------ */
  function Game(skin) {
    var self = this;
    this.skin = skin;
    this.cfg = skin.config;
    this.S = skin.scale;
    this.W = skin.W;
    this.H = skin.H;
    this.viewW = this.W / this.S;
    this.viewH = this.H / this.S;
    this.stepH = this.cfg.stepH;

    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    var dpr = skin.hiDPI ? Math.min(global.devicePixelRatio || 1, 2.5) : 1;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = !skin.pixel;

    this.snd = new Sound();
    this.el = {};
    ['score', 'floor', 'best', 'hearts', 'combo', 'energy', 'energyWrap', 'toast', 'stage',
     'overlayStart', 'overlayOver', 'overlayPause', 'finalScore', 'finalFloor', 'finalBest',
     'newRecord', 'btnMute', 'btnPause', 'btnTilt', 'tiltWrap', 'tiltDot', 'startBest', 'finalCoins', 'finalStomp'
    ].forEach(function (k) { self.el[k] = document.getElementById(k); });

    this.best = 0;
    try { this.best = parseInt(localStorage.getItem('jumpUpstairs.best.' + skin.id) || '0', 10) || 0; } catch (e) { /* ignore */ }

    this.state = 'ready';
    this.held = false;
    this.buffer = 0;
    this._hud = {};
    // 傾斜控制（陀螺儀 / 鍵盤 ←→）：影響跑步速度
    this.tiltOn = false;
    try { this.tiltOn = localStorage.getItem('jumpUpstairs.tilt') === '1'; } catch (e) { /* ignore */ }
    this.gyro = 0; this.keyTilt = 0; this.tiltSm = 0; this.tiltBase = null;
    this.gyroSeen = false; this.gyroListening = false; this.wakeLock = null;
    this.reset();
    this.bindInput();
    if (skin.init) skin.init(this);
    this.updateHud(true);
    this.updateMuteBtn();
    if (this.tiltOn) this.enableTilt(true, true);
    this.updateTiltBtn();
    if (this.el.startBest) this.el.startBest.textContent = this.best;

    this.last = performance.now();
    this.acc = 0;
    this.frameT = 0;
    var loop = function (now) {
      var dt = Math.min(0.1, (now - self.last) / 1000);
      self.last = now;
      self.frame(dt);
      global.requestAnimationFrame(loop);
    };
    global.requestAnimationFrame(loop);
  }

  Game.prototype.reset = function () {
    this.rand = mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    this.steps = [];
    this.balls = [];
    this.coins = [];
    this.hearts_ = [];
    this.particles = [];
    this.floaters = [];
    this.time = 0;
    this.score = 0;
    this.maxLevel = 0;
    this.chain = 0;
    this.mult = 1;
    this.lastGainT = -99;
    this.hearts = this.cfg.hearts || 3;
    this.coinsGot = 0;
    this.stomps = 0;
    this.shake = 0;
    this.flash = 0;
    this.hurt = 0;
    this.world = 0;
    this.ballT = 5;
    this.deathT = 0;
    this.buffer = 0;
    this.held = false;

    var first = { x0: -140, x1: 130, level: 0, top: 0, spring: false, dead: false, fall: 0, vfall: 0, id: 0 };
    this.steps.push(first);
    this.stepId = 1;
    this.c = {
      x: 0, y: 0, vx: 0, vy: 0, hw: 9, h: 30,
      grounded: true, coyote: 0, airJumps: 0, jumpUp: false, gliding: false, glideE: this.cfg.glide || 0,
      anim: 0, sq: 0, invuln: 0, lastStep: first, takeoff: 999, blocked: false, face: 1, landVy: 0
    };
    this.collapseX = -420;
    this.lastGroundY = 0;
    this.refY = 0;
    while (this.steps[this.steps.length - 1].x1 < this.c.x + this.viewW * 2.2) this.genStep();
    this.camX = this.c.x - this.viewW * 0.3;
    this.camY = this.refY - this.viewH * 0.64;
    if (this.skin.reset) this.skin.reset(this);
  };

  Game.prototype.runSpeed = function () {
    return this.cfg.run * (1 + Math.min(this.maxLevel, 120) * 0.004);
  };

  Game.prototype.reach = function (dH) {
    var v = this.cfg.jumpV, g = this.cfg.gravity;
    var disc = v * v - 2 * g * dH;
    if (disc < 0) return 0;
    return this.cfg.run * (v + Math.sqrt(disc)) / g;
  };

  Game.prototype.genStep = function () {
    var r = this.rand;
    var last = this.steps[this.steps.length - 1];
    var n = this.stepId;
    var d = Math.min(1, last.level / 90);
    var delta, gap, w;
    if (n < 5) { delta = 1; gap = 0; w = 84; }
    else {
      var p = r();
      var p0 = 0.08 + 0.10 * d;
      var p2 = 0.10 + 0.22 * d;
      delta = p < p0 ? 0 : (p < p0 + p2 ? 2 : 1);
      var mg = this.reach(delta * this.stepH) * 0.62;
      gap = r() < 0.10 + 0.40 * d ? Math.round(10 + Math.max(0, mg - 10) * r() * (0.45 + 0.55 * d)) : 0;
      w = Math.round(lerp(92, 62, d) + r() * 28);
    }
    var level = last.level + delta;
    var s = {
      x0: last.x1 + gap, x1: last.x1 + gap + w, level: level, top: -level * this.stepH,
      spring: false, dead: false, fall: 0, vfall: 0, id: n
    };
    if (n > 8 && delta >= 1 && w >= 70 && r() < 0.07) {
      s.spring = true;
      s.springX = s.x0 + w * 0.55;
    } else {
      if (r() < 0.55) {
        this.coins.push({ x: s.x0 + w * (0.35 + r() * 0.3), y: s.top - (38 + r() * 42), got: false, t: r() * 6 });
      }
      if (n > 12 && r() < 0.03) {
        this.hearts_.push({ x: s.x0 + w * 0.5, y: s.top - 52, got: false, t: 0 });
      }
    }
    this.steps.push(s);
    this.stepId++;
  };

  /* ---------------- 輸入 ---------------- */
  Game.prototype.bindInput = function () {
    var self = this;
    var isJumpKey = function (e) {
      return e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyZ';
    };
    global.addEventListener('keydown', function (e) {
      if (e.repeat) { if (isJumpKey(e)) e.preventDefault(); return; }
      if (isJumpKey(e)) { e.preventDefault(); self.press(); }
      else if (e.code === 'Enter') { e.preventDefault(); self.primary(); }
      else if (e.code === 'Escape' || e.code === 'KeyP') { self.togglePause(); }
      else if (e.code === 'KeyM') { self.toggleMute(); }
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { self.keyTilt = -1; }
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') { self.keyTilt = 1; }
    });
    global.addEventListener('keyup', function (e) {
      if (isJumpKey(e)) self.release();
      else if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && self.keyTilt < 0) self.keyTilt = 0;
      else if ((e.code === 'ArrowRight' || e.code === 'KeyD') && self.keyTilt > 0) self.keyTilt = 0;
    });
    var stage = this.el.stage || this.canvas;
    stage.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('button, a')) return;
      e.preventDefault();
      self.press();
    });
    global.addEventListener('pointerup', function () { self.release(); });
    global.addEventListener('pointercancel', function () { self.release(); });
    stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && self.state === 'play') self.togglePause(true);
    });
    var bind = function (id, fn) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', function (e) { e.stopPropagation(); fn(); });
    };
    bind('btnStart', function () { self.start(); });
    bind('btnRestart', function () { self.start(); });
    bind('btnResume', function () { self.togglePause(false); });
    bind('btnMute', function () { self.toggleMute(); });
    bind('btnPause', function () { self.togglePause(); });
    bind('btnTilt', function () { self.toggleTilt(); });
  };

  Game.prototype.primary = function () {
    this.snd.unlock();
    if (this.state === 'ready') this.start();
    else if (this.state === 'over' && performance.now() - this.overAt > 500) this.start();
    else if (this.state === 'paused') this.togglePause(false);
  };

  Game.prototype.press = function () {
    this.snd.unlock();
    if (this.state === 'ready') { this.start(); return; }
    if (this.state === 'over') { if (performance.now() - this.overAt > 600) this.start(); return; }
    if (this.state === 'paused') { return; }
    this.held = true;
    this.buffer = 0.13;
  };

  Game.prototype.release = function () { this.held = false; };

  Game.prototype.start = function () {
    this.snd.unlock();
    this.reset();
    this.state = 'play';
    this.tiltBase = null; this.tiltSm = 0;
    if (this.tiltOn) this.enableTilt(true, true);
    this.requestWake();
    try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('portrait').catch(function () {}); } catch (e) { /* ignore */ }
    this.setOverlay(false, false, false);
    this.snd.tempoMul = 1;
    this.snd.startMusic(this.skin.music);
    this.updateHud(true);
    this.sfx('start');
  };

  Game.prototype.togglePause = function (force) {
    if (this.state !== 'play' && this.state !== 'paused') return;
    var want = force === undefined ? this.state === 'play' : !!force;
    if (want && this.state === 'play') {
      this.state = 'paused';
      this.snd.stopMusic();
      this.setOverlay(false, false, true);
    } else if (!want && this.state === 'paused') {
      this.state = 'play';
      this.tiltBase = null;
      this.snd.startMusic(this.skin.music);
      this.setOverlay(false, false, false);
      this.last = performance.now();
    }
  };

  Game.prototype.requestWake = function () {
    var self = this;
    try {
      if (navigator.wakeLock && !this.wakeLock) {
        navigator.wakeLock.request('screen').then(function (l) {
          self.wakeLock = l;
          l.addEventListener('release', function () { self.wakeLock = null; });
        }).catch(function () {});
      }
    } catch (e) { /* ignore */ }
  };

  Game.prototype.onOrient = function (e) {
    if (e.gamma == null && e.beta == null) return;
    this.gyroSeen = true;
    var ang = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (global.orientation || 0);
    var raw;
    if (ang === 90) raw = -(e.beta || 0);
    else if (ang === 270 || ang === -90) raw = (e.beta || 0);
    else if (ang === 180) raw = -(e.gamma || 0);
    else raw = e.gamma || 0;
    if (this.tiltBase === null) this.tiltBase = raw;
    var d = (raw - this.tiltBase) / 22;
    if (Math.abs(d) < 0.12) d = 0;
    this.gyro = clamp(d, -1, 1);
  };

  // 開啟 / 關閉傾斜控制；iOS 需要在使用者手勢內取得動作感應權限
  Game.prototype.enableTilt = function (on, quiet) {
    var self = this;
    var done = function (granted) {
      self.tiltOn = !!(on && granted);
      if (self.tiltOn && !self.gyroListening) {
        global.addEventListener('deviceorientation', function (e) { self.onOrient(e); });
        self.gyroListening = true;
      }
      self.tiltBase = null;
      try { localStorage.setItem('jumpUpstairs.tilt', self.tiltOn ? '1' : '0'); } catch (e) { /* ignore */ }
      self.updateTiltBtn();
      if (self.tiltOn && !quiet) {
        self.toast('傾斜控制開啟：左傾減速、右傾加速');
        setTimeout(function () {
          if (self.tiltOn && !self.gyroSeen) self.toast('沒有偵測到陀螺儀（電腦可用 ←/→ 鍵）');
        }, 2200);
      }
    };
    if (!on) { done(false); return; }
    var DOE = global.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      DOE.requestPermission().then(function (r) {
        if (r === 'denied' && !quiet) self.toast('未取得動作感應權限，請到瀏覽器設定允許');
        done(r !== 'denied');
      }).catch(function () { done(false); });
    } else done(true);
  };

  Game.prototype.toggleTilt = function () { this.enableTilt(!this.tiltOn, false); };

  Game.prototype.updateTiltBtn = function () {
    if (this.el.btnTilt) this.el.btnTilt.classList.toggle('on', this.tiltOn);
    if (this.el.tiltWrap) this.el.tiltWrap.classList.toggle('hidden', !this.tiltOn);
  };

  Game.prototype.toggleMute = function () {
    this.snd.unlock();
    this.snd.setMuted(!this.snd.muted);
    this.updateMuteBtn();
  };
  Game.prototype.updateMuteBtn = function () {
    if (this.el.btnMute) this.el.btnMute.textContent = this.snd.muted ? '🔇' : '🔊';
  };

  Game.prototype.setOverlay = function (start, over, pause) {
    var set = function (el, on) { if (el) el.classList.toggle('hidden', !on); };
    set(this.el.overlayStart, start);
    set(this.el.overlayOver, over);
    set(this.el.overlayPause, pause);
  };

  Game.prototype.sfx = function (name, a) {
    var f = this.skin.sfx && this.skin.sfx[name];
    if (f) f(this.snd, a, this);
  };

  /* ---------------- 特效 ---------------- */
  Game.prototype.burst = function (x, y, n, colors, o) {
    o = o || {};
    for (var i = 0; i < n; i++) {
      var a = (o.angle != null ? o.angle : -Math.PI / 2) + (this.rand() - 0.5) * (o.spread != null ? o.spread : Math.PI * 2);
      var sp = (o.speed || 120) * (0.4 + this.rand() * 0.8);
      this.particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: (o.life || 0.6) * (0.6 + this.rand() * 0.6), max: o.life || 0.6,
        size: (o.size || 3) * (0.6 + this.rand() * 0.8),
        color: colors[(this.rand() * colors.length) | 0],
        grav: o.grav == null ? 500 : o.grav
      });
    }
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
  };

  Game.prototype.pop = function (text, x, y, color, big) {
    this.floaters.push({ text: text, x: x, y: y, color: color || '#fff', t: 0, big: !!big });
  };

  Game.prototype.toast = function (text) {
    var el = this.el.toast;
    if (!el) return;
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  };

  /* ---------------- 物理 ---------------- */
  Game.prototype.moveBody = function (b, dt, gMul, isChild) {
    var steps = this.steps, i, s;
    // 水平
    b.x += b.vx * dt;
    b.blocked = false;
    for (i = 0; i < steps.length; i++) {
      s = steps[i];
      if (s.dead) continue;
      if (b.x + b.hw > s.x0 && b.x - b.hw < s.x1 && b.y > s.top + 0.5) {
        var depth = b.y - s.top;
        if (isChild && depth <= this.cfg.mantle && b.vx > 0) {
          // 腳剛好卡在階梯邊緣：自動拉上去（寬容機制）
          b.y = s.top;
          if (b.vy > 0) b.vy = 0;
        } else if (b.vx > 0) { b.x = s.x0 - b.hw; b.blocked = true; }
        else if (b.vx < 0) { b.x = s.x1 + b.hw; b.blocked = true; }
      }
    }
    // 垂直
    var prev = b.y;
    b.vy += this.cfg.gravity * gMul * dt;
    b.y += b.vy * dt;
    b.grounded = false;
    var land = null;
    if (b.vy >= 0) {
      for (i = 0; i < steps.length; i++) {
        s = steps[i];
        if (s.dead) continue;
        if (b.x + b.hw > s.x0 && b.x - b.hw < s.x1 && prev <= s.top + 0.01 && b.y >= s.top) {
          if (!land || s.top < land.top) land = s;
        }
      }
      if (land) {
        b.landVy = b.vy;
        b.y = land.top;
        b.vy = 0;
        b.grounded = true;
      }
    }
    return land;
  };

  Game.prototype.doJump = function (v, air) {
    var c = this.c;
    if (!air) {
      var next = null;
      for (var i = 0; i < this.steps.length; i++) {
        var s = this.steps[i];
        if (!s.dead && s.x0 > c.x + c.hw - 0.5) { next = s; break; }
      }
      c.takeoff = (next && next.top < c.y - 1) ? next.x0 - (c.x + c.hw) : 999;
    }
    c.vy = -v;
    c.grounded = false;
    c.coyote = 0;
    c.jumpUp = true;
    c.sq = -0.35;
    this.buffer = 0;
    if (air) {
      c.airJumps++;
      this.burst(c.x, c.y - 4, 8, this.skin.dustColors, { angle: Math.PI / 2, spread: 1.6, speed: 90, life: 0.4, size: 3 });
      this.sfx('airjump');
    } else {
      this.burst(c.x, c.y, 5, this.skin.dustColors, { angle: -Math.PI / 2, spread: Math.PI, speed: 60, life: 0.35, size: 2.5, grav: 120 });
      this.sfx('jump');
    }
  };

  Game.prototype.onLand = function (step, vy) {
    var c = this.c, cfg = this.cfg;
    c.sq = clamp(vy / 900, 0.1, 0.45);
    c.lastStep = step;
    this.lastGroundY = step.top;
    if (vy > 160) {
      this.burst(c.x, c.y, 6, this.skin.dustColors, { angle: -Math.PI / 2, spread: Math.PI, speed: 70, life: 0.35, size: 2.5, grav: 150 });
      this.sfx('land');
    }
    if (step.level > this.maxLevel) {
      var gained = step.level - this.maxLevel;
      var prevLevel = this.maxLevel;
      this.maxLevel = step.level;
      var quick = (this.time - this.lastGainT) < 1.15;
      this.chain = quick ? this.chain + 1 : 1;
      var perfect = c.takeoff <= 26 && c.takeoff >= -3 && !c.fromSpring;
      if (perfect) this.chain++;
      this.lastGainT = this.time;
      this.mult = Math.min(5, 1 + Math.floor((this.chain - 1) / 3));
      var base = 10 * gained + (gained > 1 ? 25 * (gained - 1) : 0) + (perfect ? 10 : 0);
      var pts = base * this.mult;
      this.score += pts;
      this.pop('+' + pts, c.x, c.y - 40, perfect ? this.skin.colors.perfect : this.skin.colors.text);
      if (perfect) this.pop('PERFECT', c.x, c.y - 70, this.skin.colors.perfect, true);
      else if (gained > 1) this.pop('SKIP x' + gained, c.x, c.y - 70, this.skin.colors.skip, true);
      this.sfx(perfect ? 'perfect' : 'step', this.mult);
      c.fromSpring = false;
      // 里程碑
      var ms = 25;
      if (Math.floor(this.maxLevel / ms) > Math.floor(prevLevel / ms)) {
        var floorN = Math.floor(this.maxLevel / ms) * ms;
        this.score += 250;
        this.world = Math.floor(this.maxLevel / ms) % this.skin.worlds;
        this.flash = 1;
        this.toast('第 ' + floorN + ' 階！ +250');
        this.sfx('milestone');
        this.snd.tempoMul = Math.min(1.25, 1 + this.maxLevel * 0.002);
        this.burst(c.x, c.y - 20, 30, this.skin.confetti, { speed: 260, life: 1, size: 4, grav: 400 });
      }
    }
  };

  Game.prototype.hitHeart = function (why) {
    if (this.state !== 'play') return;
    this.hearts--;
    this.hurt = 0.45;
    this.shake = 8;
    this.sfx('hit');
    this.chain = 0; this.mult = 1;
    var c = this.c;
    this.burst(c.x, c.y - 15, 14, this.skin.hurtColors, { speed: 200, life: 0.6, size: 3.5 });
    if (this.hearts <= 0) { this.die(); return; }
    if (why === 'fall' || why === 'catch') this.respawn();
    else { c.invuln = 1.8; c.vy = -320; c.grounded = false; }
  };

  Game.prototype.respawn = function () {
    var c = this.c, s = c.lastStep, i;
    if (!s || s.dead || s.x1 < this.collapseX + 70) {
      s = null;
      for (i = 0; i < this.steps.length; i++) {
        if (!this.steps[i].dead && this.steps[i].x0 > this.collapseX + 90) { s = this.steps[i]; break; }
      }
      if (!s) s = this.steps[this.steps.length - 1];
    }
    c.x = clamp((s.x0 + s.x1) / 2, s.x0 + c.hw + 2, s.x1 - c.hw - 2);
    c.y = s.top; c.vx = 0; c.vy = 0; c.grounded = true; c.invuln = 2.2; c.lastStep = s;
    c.jumpUp = false; c.glideE = this.cfg.glide || 0;
    this.collapseX = Math.min(this.collapseX, c.x - 280);
    this.lastGroundY = s.top;
    this.balls.length = 0;
    this.ballT = 3;
    this.camX = c.x - this.viewW * 0.3;
    this.refY = s.top;
    this.camY = this.refY - this.viewH * 0.64;
    this.pop('♥ -1', c.x, c.y - 50, this.skin.colors.hurt, true);
  };

  Game.prototype.die = function () {
    this.state = 'dying';
    this.deathT = 0;
    this.c.vy = -520;
    this.c.grounded = false;
    this.snd.stopMusic();
    this.sfx('die');
    this.updateHud(true);
  };

  Game.prototype.gameOver = function () {
    this.state = 'over';
    this.overAt = performance.now();
    var rec = this.score > this.best;
    if (rec) {
      this.best = this.score;
      try { localStorage.setItem('jumpUpstairs.best.' + this.skin.id, String(this.best)); } catch (e) { /* ignore */ }
    }
    var e = this.el;
    if (e.finalScore) e.finalScore.textContent = this.score;
    if (e.finalFloor) e.finalFloor.textContent = this.maxLevel;
    if (e.finalBest) e.finalBest.textContent = this.best;
    if (e.finalCoins) e.finalCoins.textContent = this.coinsGot;
    if (e.finalStomp) e.finalStomp.textContent = this.stomps;
    if (e.newRecord) e.newRecord.classList.toggle('hidden', !rec);
    if (e.startBest) e.startBest.textContent = this.best;
    this.setOverlay(false, true, false);
    this.updateHud(true);
  };

  Game.prototype.spawnBall = function () {
    var x = this.camX + this.viewW + 50, s = null, i;
    for (i = 0; i < this.steps.length; i++) {
      if (!this.steps[i].dead && this.steps[i].x1 > x) { s = this.steps[i]; break; }
    }
    if (!s) return;
    var bx = Math.max(x, s.x0 + 12);
    var sp = 55 + this.rand() * 35 + Math.min(this.maxLevel, 100) * 0.35;
    this.balls.push({ x: bx, y: s.top - 30, vx: -sp, vy: 0, hw: 11, r: 11, rot: 0, grounded: false, dead: false });
  };

  /* ---------------- 更新 ---------------- */
  Game.prototype.step = function (dt) {
    var c = this.c, cfg = this.cfg, i;
    this.time += dt;

    // 崩塌線（追趕的壓力）
    var run = this.runSpeed();
    var cs = Math.min(0.9 * run, (cfg.collapse || 52) + this.maxLevel * 1.0);
    this.collapseX += cs * dt;
    for (i = 0; i < this.steps.length; i++) {
      var st = this.steps[i];
      if (!st.dead && st.x1 < this.collapseX) {
        st.dead = true;
        this.burst(st.x1 - 10, st.top + 8, 6, this.skin.debrisColors, { angle: Math.PI / 2, spread: 2.4, speed: 80, life: 0.7, size: 4, grav: 600 });
        this.sfx('crumble');
      }
      if (st.dead) { st.vfall += 900 * dt; st.fall += st.vfall * dt; }
    }

    if (this.state === 'dying') {
      this.deathT += dt;
      c.vy += cfg.gravity * dt;
      c.y += c.vy * dt;
      c.anim += dt * 10;
      if (this.deathT > 1.1) this.gameOver();
      return;
    }

    // 計時
    this.buffer = Math.max(0, this.buffer - dt);
    c.invuln = Math.max(0, c.invuln - dt);
    c.sq *= Math.pow(0.001, dt * 1.6);
    if (this.time - this.lastGainT > 1.15 && this.chain) { this.chain = 0; this.mult = 1; }

    if (c.grounded) { c.coyote = cfg.coyote; c.airJumps = 0; c.glideE = cfg.glide || 0; }
    else c.coyote = Math.max(0, c.coyote - dt);

    // 跳躍
    if (this.buffer > 0) {
      if (c.coyote > 0) this.doJump(cfg.jumpV, false);
      else if (!c.grounded && c.airJumps < cfg.airJumps) this.doJump(cfg.airV || cfg.jumpV * 0.82, true);
    }
    if (!this.held && c.jumpUp && c.vy < -cfg.cutV) { c.vy = -cfg.cutV; c.jumpUp = false; }
    if (c.vy >= 0) c.jumpUp = false;

    // 滑翔（未來版）
    var gMul = 1;
    c.gliding = false;
    if (cfg.glide && this.held && !c.grounded && c.vy > 0 && c.glideE > 0 && this.buffer === 0) {
      c.gliding = true;
      gMul = 0.14;
      c.glideE -= dt;
      if (c.vy > 105) c.vy = 105;
    }

    var tl = this.keyTilt || (this.tiltOn ? this.gyro : 0);
    this.tiltSm += (tl - this.tiltSm) * Math.min(1, dt * 10);
    c.vx = run * (this.tiltSm < 0 ? 1 + this.tiltSm * 0.65 : 1 + this.tiltSm * 0.4);
    var wasGrounded = c.grounded;
    var land = this.moveBody(c, dt, gMul, true);
    if (land) {
      if (!wasGrounded) this.onLand(land, c.landVy);
      else { c.lastStep = land; this.lastGroundY = land.top; }
    }
    c.anim += dt * (c.blocked ? 0 : run / 14);

    // 彈簧
    if (c.grounded && c.lastStep && c.lastStep.spring && Math.abs(c.x - c.lastStep.springX) < 13) {
      c.vy = -cfg.springV; c.grounded = false; c.jumpUp = false; c.sq = -0.5; c.fromSpring = true; c.coyote = 0;
      c.lastStep.springT = 0.35;
      this.burst(c.x, c.y, 12, this.skin.confetti, { angle: -Math.PI / 2, spread: 1.4, speed: 150, life: 0.6, size: 3 });
      this.sfx('spring');
    }
    for (i = 0; i < this.steps.length; i++) { if (this.steps[i].springT > 0) this.steps[i].springT -= dt; }

    // 掉落 / 被追上
    if (c.y > this.lastGroundY + 270) { this.hitHeart('fall'); if (this.state !== 'play') return; }
    else if (c.x - c.hw < this.collapseX + 4) { this.hitHeart('catch'); if (this.state !== 'play') return; }

    // 球
    this.ballT -= dt;
    if (this.ballT <= 0 && this.maxLevel >= 8) {
      this.spawnBall();
      this.ballT = lerp(4.2, 1.9, Math.min(1, this.maxLevel / 90)) * (0.7 + this.rand() * 0.6);
    }
    for (i = this.balls.length - 1; i >= 0; i--) {
      var b = this.balls[i];
      var bl = this.moveBody(b, dt, 1, false);
      if (bl && b.landVy > 130) { b.vy = -b.landVy * 0.42; b.grounded = false; }
      b.rot += b.vx * dt / b.r;
      // 與小朋友碰撞
      var dx = Math.abs(b.x - c.x), dyc = (b.y - b.r) - (c.y - c.h / 2);
      if (!b.dead && dx < b.r + c.hw - 2 && Math.abs(dyc) < b.r + c.h / 2 - 3) {
        if (c.vy > 40 && c.y < b.y - b.r * 0.9) {
          b.dead = true;
          c.vy = this.held ? -cfg.jumpV * 0.85 : -cfg.jumpV * 0.62;
          c.jumpUp = this.held;
          c.airJumps = 0;
          c.glideE = cfg.glide || 0;
          this.stomps++;
          this.chain++;
          this.mult = Math.min(5, 1 + Math.floor((this.chain - 1) / 3));
          this.lastGainT = this.time;
          var pts = 100 * this.mult;
          this.score += pts;
          this.pop('+' + pts, b.x, b.y - 30, this.skin.colors.stomp, true);
          this.burst(b.x, b.y - 10, 14, this.skin.ballColors, { speed: 180, life: 0.5, size: 3.5 });
          this.sfx('stomp');
        } else if (c.invuln <= 0) {
          b.dead = true;
          this.hitHeart('ball');
          if (this.state !== 'play') return;
        }
      }
      if (b.dead || b.x < this.collapseX - 60 || b.y > this.lastGroundY + 500) this.balls.splice(i, 1);
    }

    // 金幣 / 愛心
    var ccx = c.x, ccy = c.y - 15;
    for (i = 0; i < this.coins.length; i++) {
      var co = this.coins[i];
      co.t += dt;
      if (!co.got && Math.abs(co.x - ccx) < 20 && Math.abs(co.y - ccy) < 26) {
        co.got = true;
        this.coinsGot++;
        var cp = 20 * this.mult;
        this.score += cp;
        this.pop('+' + cp, co.x, co.y - 14, this.skin.colors.coin);
        this.burst(co.x, co.y, 8, this.skin.coinColors, { speed: 130, life: 0.45, size: 3, grav: 200 });
        this.sfx('coin');
      }
    }
    for (i = 0; i < this.hearts_.length; i++) {
      var h = this.hearts_[i];
      h.t += dt;
      if (!h.got && Math.abs(h.x - ccx) < 20 && Math.abs(h.y - ccy) < 26) {
        h.got = true;
        if (this.hearts < 5) { this.hearts++; this.pop('♥ +1', h.x, h.y - 14, this.skin.colors.hurt, true); }
        else { this.score += 200; this.pop('+200', h.x, h.y - 14, this.skin.colors.coin, true); }
        this.burst(h.x, h.y, 14, this.skin.hurtColors, { speed: 160, life: 0.6, size: 3.5, grav: 100 });
        this.sfx('heart');
      }
    }

    // 生成與清理
    var lastS = this.steps[this.steps.length - 1];
    while (lastS.x1 < this.camX + this.viewW * 2.2) { this.genStep(); lastS = this.steps[this.steps.length - 1]; }
    while (this.steps.length > 3 && this.steps[0].dead && this.steps[0].fall > 800) this.steps.shift();
    if (this.coins.length > 40) this.coins.splice(0, this.coins.length - 40);
    if (this.hearts_.length > 10) this.hearts_.splice(0, this.hearts_.length - 10);

    if (this.skin.update) this.skin.update(this, dt);
  };

  Game.prototype.frame = function (dt) {
    this.frameT += dt;
    var i, p;
    if (this.state === 'play' || this.state === 'dying') {
      this.acc += dt;
      var h = 1 / 120;
      var guard = 0;
      while (this.acc >= h && guard++ < 30) {
        this.step(h);
        this.acc -= h;
        if (this.state === 'over') break;
      }
    } else {
      this.acc = 0;
      this.c.anim += dt * 2;
    }
    // 粒子與飄字（以畫面時間更新）
    var pd = this.state === 'paused' ? 0 : dt;
    for (i = this.particles.length - 1; i >= 0; i--) {
      p = this.particles[i];
      p.life -= pd; p.vy += p.grav * pd; p.x += p.vx * pd; p.y += p.vy * pd;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (i = this.floaters.length - 1; i >= 0; i--) {
      this.floaters[i].t += pd;
      if (this.floaters[i].t > 1.0) this.floaters.splice(i, 1);
    }
    this.shake = Math.max(0, this.shake - pd * 30);
    this.flash = Math.max(0, this.flash - pd * 1.8);
    this.hurt = Math.max(0, this.hurt - pd);

    // 鏡頭
    var c = this.c;
    var targetX = c.x - this.viewW * 0.3;
    this.camX += (targetX - this.camX) * Math.min(1, dt * 10);
    var refT = this.lastGroundY * 0.7 + c.y * 0.3;
    if (this.state === 'dying') refT = this.refY;
    this.refY += (refT - this.refY) * Math.min(1, dt * 4.5);
    this.camY = this.refY - this.viewH * 0.64;

    this.render();
    this.updateHud(false);
  };

  /* ---------------- 繪圖 ---------------- */
  Game.prototype.sx = function (wx) { return (wx - this.camX) * this.S; };
  Game.prototype.sy = function (wy) { return (wy - this.camY) * this.S; };

  Game.prototype.render = function () {
    var ctx = this.ctx, sk = this.skin, S = this.S, i;
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * this.shake * S, (Math.random() - 0.5) * this.shake * S);
    sk.drawBackground(ctx, this);

    for (i = 0; i < this.steps.length; i++) {
      var s = this.steps[i];
      if (s.x1 < this.camX - 30 || s.x0 > this.camX + this.viewW + 30) continue;
      var off = s.dead ? s.fall : 0;
      if (s.dead) ctx.globalAlpha = Math.max(0, 1 - s.fall / 260);
      sk.drawStep(ctx, this, s, this.sx(s.x0), this.sx(s.x1), this.sy(s.top + off));
      ctx.globalAlpha = 1;
    }
    for (i = 0; i < this.coins.length; i++) {
      var co = this.coins[i];
      if (co.got || co.x < this.camX - 20 || co.x > this.camX + this.viewW + 20) continue;
      sk.drawCoin(ctx, this, this.sx(co.x), this.sy(co.y), co);
    }
    for (i = 0; i < this.hearts_.length; i++) {
      var hh = this.hearts_[i];
      if (hh.got || hh.x < this.camX - 20 || hh.x > this.camX + this.viewW + 20) continue;
      sk.drawHeart(ctx, this, this.sx(hh.x), this.sy(hh.y), hh);
    }
    for (i = 0; i < this.balls.length; i++) {
      var b = this.balls[i];
      sk.drawBall(ctx, this, this.sx(b.x), this.sy(b.y), b);
    }
    sk.drawCollapse(ctx, this);
    sk.drawChild(ctx, this, this.sx(this.c.x), this.sy(this.c.y));

    for (i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      var px = this.sx(p.x), py = this.sy(p.y);
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      if (sk.particleShape === 'square') {
        var sz = Math.max(1, Math.round(p.size * S));
        ctx.fillRect(Math.round(px), Math.round(py), sz, sz);
      } else {
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.6, p.size * S * 0.5), 0, 6.2832);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    ctx.font = sk.floaterFont;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (i = 0; i < this.floaters.length; i++) {
      var f = this.floaters[i];
      var fx = this.sx(f.x), fy = this.sy(f.y - f.t * 38);
      ctx.globalAlpha = clamp(1.6 - f.t * 1.6, 0, 1);
      if (sk.floaterStroke) {
        ctx.lineWidth = sk.floaterStroke;
        ctx.strokeStyle = sk.colors.stroke;
        ctx.strokeText(f.text, Math.round(fx), Math.round(fy));
      }
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.round(fx), Math.round(fy));
    }
    ctx.globalAlpha = 1;
    sk.drawForeground(ctx, this);
    ctx.restore();
  };

  Game.prototype.updateHud = function (force) {
    var e = this.el, h = this._hud;
    if (force || h.score !== this.score) { if (e.score) e.score.textContent = this.score; h.score = this.score; }
    if (force || h.floor !== this.maxLevel) { if (e.floor) e.floor.textContent = this.maxLevel; h.floor = this.maxLevel; }
    var bestShown = Math.max(this.best, this.score);
    if (force || h.best !== bestShown) { if (e.best) e.best.textContent = bestShown; h.best = bestShown; }
    if (force || h.hearts !== this.hearts) {
      if (e.hearts) {
        var html = '';
        for (var i = 0; i < 5; i++) html += '<i class="heart' + (i < this.hearts ? ' on' : '') + '"></i>';
        e.hearts.innerHTML = html;
      }
      h.hearts = this.hearts;
    }
    var cm = this.mult > 1 ? this.mult : 0;
    if (force || h.mult !== cm) {
      if (e.combo) {
        e.combo.textContent = cm ? 'COMBO x' + cm : '';
        e.combo.classList.toggle('hidden', !cm);
      }
      h.mult = cm;
    }
    if (e.tiltDot) {
      var tp = Math.round(50 + this.tiltSm * 50);
      if (h.tilt !== tp) { e.tiltDot.style.left = tp + '%'; h.tilt = tp; }
    }
    if (e.energy && this.cfg.glide) {
      var pct = Math.round(clamp(this.c.glideE / this.cfg.glide, 0, 1) * 100);
      if (force || h.energy !== pct) { e.energy.style.width = pct + '%'; h.energy = pct; }
    }
  };

  global.JumpEngine = {
    Game: Game,
    clamp: clamp,
    lerp: lerp,
    launch: function (skin) {
      var go = function () { global.game = new Game(skin); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
      else go();
    }
  };
})(window);
