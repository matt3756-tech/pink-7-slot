/* Pink Sevens Slots — PixiJS v7 game.  Tunables live in config.js (or an exported settings.json). */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const clone = o => JSON.parse(JSON.stringify(o));
  const W = 1280, H = 720;                 // design size: reels are laid out around x = 640
  const view = { w: 1280, h: 620, scale: 1 };
  let portrait = false, rvCache = null, world = null;
  const round2 = v => Math.round(v * 100) / 100;
  const easeOut = p => 1 - (1 - p) * (1 - p);
  const easeInOut = p => 0.5 - 0.5 * Math.cos(Math.PI * p);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const fmt = v => (Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v).toLocaleString() : v.toFixed(2));

  /* ---------- settings ---------- */
  function deepMerge(base, over) {
    if (over === null || typeof over !== 'object' || Array.isArray(over)) return over === undefined ? base : over;
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    for (const k of Object.keys(over)) out[k] = (base && typeof base[k] === 'object' && !Array.isArray(base[k]) && base[k] !== null) ? deepMerge(base[k], over[k]) : over[k];
    return out;
  }
  const DEFAULTS = clone(window.DEFAULT_CONFIG);
  const CFG = clone(DEFAULTS);
  let configSource = 'built-in defaults';
  function replaceConfig(obj) { Object.keys(CFG).forEach(k => delete CFG[k]); Object.assign(CFG, deepMerge(clone(DEFAULTS), obj)); }

  async function loadSettings() {
    try { const r = await fetch('settings.json', { cache: 'no-store' }); if (r.ok) { replaceConfig(await r.json()); configSource = 'settings.json'; return; } } catch (e) { /* file:// or missing */ }
    if (window.SLOT_SETTINGS) { replaceConfig(window.SLOT_SETTINGS); configSource = 'settings.js'; return; }
    try { const ls = localStorage.getItem('slot_settings_local'); if (ls) { replaceConfig(JSON.parse(ls)); configSource = 'saved in this browser'; } } catch (e) {}
  }

  /* effective reel layout: portrait screens use the cfg.portrait overrides */
  function refreshRV() { rvCache = portrait ? Object.assign({}, CFG['reel'], CFG.portrait || {}) : CFG['reel']; }
  function RV() { return rvCache || CFG['reel']; }

  /* ---------- player state ---------- */
  const S = { credits: 1000, bet: 5, phase: 'ready', inBonus: false, win: 0, forced: null };
  function saveState() { try { localStorage.setItem('slot_state_v1', JSON.stringify({ credits: S.credits, bet: S.bet })); } catch (e) {} }
  function loadState() {
    S.credits = CFG.game.startCredits; S.bet = CFG.game.startBet;
    try { const st = JSON.parse(localStorage.getItem('slot_state_v1')); if (st && typeof st.credits === 'number') { S.credits = st.credits; S.bet = st.bet || S.bet; } } catch (e) {}
  }

  /* ---------- pixi ---------- */
  let app, compiled, TEX = {}, reels = [], tweens = [], particles = [];
  const layers = {};
  let frameG, bulbs = [], titleText, lineG, fxTex = {}, bannerC, now = 0;

  function tween(ms, fn, done) {
    const t = { t: 0, ms, fn, done, dead: false };
    tweens.push(t); return t;
  }

  function loadTextures() {
    return Promise.all(Object.entries(window.SYMBOL_ASSETS).map(([k, a]) => new Promise(res => {
      const img = new Image(); img.onload = () => { TEX[k] = PIXI.Texture.from(img); res(); }; img.src = a.data;
    })));
  }

  function geom() {
    const R = RV();
    const totalW = R.cols * R.cellW + (R.cols - 1) * R.gapX;
    return { totalW, left: (W - totalW) / 2 + R.offsetX, top: R.top + R.offsetY, h: R.rows * R.cellH };
  }

  function randomSym() { return compiled.names[SlotMath.pick(compiled, Math.random)]; }

  /* ---------- reel ---------- */
  class Reel {
    constructor(i) {
      this.i = i; this.c = new PIXI.Container(); this.c.sortableChildren = true;
      this.mask = new PIXI.Graphics(); this.cells = [];
      this.state = 'idle'; this.offset = 0; this.kick = 0; this.vel = 0; this.t = 0; this.queue = []; this.pending = null;
      this.masked = false; this.settled = null; this.onLand = null;
      layers.reels.addChild(this.c);
      const n = RV().rows + 2;
      for (let k = 0; k < n; k++) {
        const holder = new PIXI.Container(), sprite = new PIXI.Sprite(), glow = new PIXI.Sprite();
        sprite.anchor.set(0.5); glow.anchor.set(0.5); glow.blendMode = PIXI.BLEND_MODES.ADD; glow.alpha = 0;
        holder.addChild(sprite, glow); this.c.addChild(holder);
        this.cells.push({ holder, sprite, glow, sym: null, k });
        this.setSym(this.cells[k], randomSym());
      }
      this.setSpinning(false); this.layout();
    }
    fit(cell) {
      const R = RV(), sy = CFG.symbols[cell.sym], tex = TEX[cell.sym];
      const s = Math.min(R.cellW * R.symbolPad / tex.width, R.cellH * R.symbolPad / tex.height) * sy.scale;
      cell.sprite.scale.set(s); cell.glow.scale.set(s);
      cell.sprite.position.set(sy.ox, sy.oy); cell.glow.position.set(sy.ox, sy.oy);
    }
    setSym(cell, name) {
      cell.sym = name; cell.sprite.texture = TEX[name]; cell.glow.texture = TEX[name]; this.fit(cell);
    }
    refit() { this.cells.forEach(c => this.fit(c)); this.layout(); }
    layout() {
      const R = RV(), g = geom();
      this.c.position.set(g.left + this.i * (R.cellW + R.gapX) + (R.perReelX[this.i] || 0), g.top + (R.perReelY[this.i] || 0));
      this.mask.clear(); this.mask.beginFill(0xffffff); const bl = R.bleedX == null ? 140 : R.bleedX; this.mask.drawRect(-bl, 0, R.cellW + 2 * bl, R.rows * R.cellH); this.mask.endFill();
      this.place();
    }
    place() {
      const R = RV();
      this.cells.forEach(c => c.holder.position.set(R.cellW / 2, (c.k - 1) * R.cellH + this.offset + this.kick + R.cellH / 2));
    }
    setSpinning(on) {
      const last = this.cells.length - 1;
      this.cells[0].holder.visible = on; this.cells[last].holder.visible = on;
      if (on && !this.masked) { this.c.addChild(this.mask); this.c.mask = this.mask; this.masked = true; }
      if (!on && this.masked) { this.c.mask = null; this.c.removeChild(this.mask); this.masked = false; }
    }
    advance(px) {
      const Hc = RV().cellH; this.offset += px;
      while (this.offset >= Hc - 1e-6) { this.offset -= Hc; this.shiftIn(); }
      this.place();
    }
    shiftIn() {
      const next = this.queue.length ? this.queue.shift() : randomSym();
      for (let k = this.cells.length - 1; k >= 1; k--) if (this.cells[k].sym !== this.cells[k - 1].sym) this.setSym(this.cells[k], this.cells[k - 1].sym);
      this.setSym(this.cells[0], next);
    }
    start() {
      this.state = 'starting'; this.t = 0; this.vel = 0; this.kick = 0; this.setSpinning(true);
    }
    requestStop(names) {
      this.pending = names;
      return new Promise(res => { this.settled = res; });
    }
    beginDecel() {
      const sp = CFG.spin, R = RV(), rows = R.rows, Hc = R.cellH, o = this.offset, v = sp.speed;
      const b = sp.stopStyle === 'bounce' ? sp.bounceStopPx : 0;
      const T0 = sp.stopStyle === 'snap' ? 110 : sp.decelTime;
      const minD = v * T0 / 2000;
      const extra = Math.max(0, Math.ceil((minD - b - (Hc - o) - rows * Hc) / Hc));
      const q = [];
      for (let i = 0; i < extra; i++) q.push(randomSym());
      for (let r = rows - 1; r >= 0; r--) q.push(this.pending[r]);
      q.push(randomSym());
      this.queue = q; this.bounce = b;
      this.D = (Hc - o) + (rows + extra) * Hc + b;
      this.T = sp.stopStyle === 'snap' ? 150 : 2000 * this.D / v;
      this.state = 'decel'; this.t = 0; this.prevP = 0; this.pending = null;
    }
    finishDecel() {
      while (this.queue.length) this.shiftIn();
      this.offset = this.bounce; this.place();
      if (this.onLand) this.onLand(this.i);
      if (this.bounce > 0) { this.state = 'settle'; this.t = 0; } else this.finalize();
    }
    finalize() {
      this.offset = 0; this.kick = 0; this.state = 'idle'; this.setSpinning(false); this.place();
      const r = this.settled; this.settled = null; if (r) r();
    }
    update(dt) {
      const sp = CFG.spin;
      switch (this.state) {
        case 'starting': {
          this.t += dt;
          if (sp.startStyle === 'instant') { this.state = 'spinning'; break; }
          const kp = sp.startStyle === 'bounce' ? sp.kickTime : 0;
          if (this.t < kp) { this.kick = -sp.kickPx * easeOut(this.t / kp); this.place(); break; }
          const p = Math.min(1, (this.t - kp) / sp.accelTime);
          this.kick = sp.startStyle === 'bounce' ? -sp.kickPx * (1 - p) : 0;
          this.advance(sp.speed * p * p * dt / 1000);
          if (p >= 1) { this.kick = 0; this.state = 'spinning'; }
          break;
        }
        case 'spinning':
          this.advance(sp.speed * dt / 1000);
          if (this.pending) this.beginDecel();
          break;
        case 'decel': {
          this.t += dt; const p = Math.min(1, this.t / this.T), P = this.D * easeOut(p);
          this.advance(P - this.prevP); this.prevP = P;
          if (p >= 1) this.finishDecel();
          break;
        }
        case 'settle': {
          this.t += dt; const p = Math.min(1, this.t / sp.settleTime);
          this.offset = this.bounce * (1 - easeInOut(p)); this.place();
          if (p >= 1) this.finalize();
          break;
        }
      }
    }
  }

  /* ---------- frame, title, marquee bulbs ---------- */
  function drawFrame() {
    const R = RV(), g = geom(), gold = S.inBonus;
    const edge = gold ? 0xffc94a : 0xff2e93;
    frameG.clear();
    frameG.lineStyle(16, edge, 0.14); frameG.beginFill(0x000000, 0); frameG.drawRoundedRect(g.left - 30, g.top - 30, g.totalW + 60, g.h + 60, 34); frameG.endFill();
    frameG.lineStyle(5, edge, 1); frameG.beginFill(gold ? 0x2a1405 : 0x1b0824, 1); frameG.drawRoundedRect(g.left - 28, g.top - 28, g.totalW + 56, g.h + 56, 32); frameG.endFill();
    for (let i = 0; i < R.cols; i++) {
      const x = g.left + i * (R.cellW + R.gapX) + (R.perReelX[i] || 0), y = g.top + (R.perReelY[i] || 0);
      frameG.lineStyle(2, edge, 0.35); frameG.beginFill(0x0b0310, 0.95); frameG.drawRoundedRect(x - 2, y - 2, R.cellW + 4, g.h + 4, 12); frameG.endFill();
    }
    // marquee bulbs around the plate
    bulbs.forEach(b => b.destroy()); bulbs = [];
    const x0 = g.left - 28 + 12, y0 = g.top - 28 + 12, w = g.totalW + 56 - 24, h = g.h + 56 - 24, step = 32;
    const pts = [];
    for (let x = 0; x < w; x += step) pts.push([x0 + x, y0]);
    for (let y = 0; y < h; y += step) pts.push([x0 + w, y0 + y]);
    for (let x = w; x > 0; x -= step) pts.push([x0 + x, y0 + h]);
    for (let y = h; y > 0; y -= step) pts.push([x0, y0 + y]);
    pts.forEach(([x, y], i) => {
      const b = new PIXI.Graphics(); b.beginFill(gold ? 0xffe08a : 0xffc2e0); b.drawCircle(0, 0, 4.2); b.endFill();
      b.position.set(x, y); b.idx = i; frameG.addChild(b); bulbs.push(b);
    });
    if (titleText) {
      titleText.text = gold ? 'FREE SPINS  ×' + CFG.bonus.multiplier : 'PINK SEVENS';
      titleText.style.fill = gold ? ['#fff2b8', '#ffb020'] : ['#ffe3f1', '#ff3d9b'];
      titleText.style.stroke = gold ? '#5a3000' : '#5a0a33';
    }
  }

  /* ---------- particles ---------- */
  function makeFxTextures() {
    const g = new PIXI.Graphics();
    g.beginFill(0xffffff); g.drawCircle(10, 10, 10); g.endFill(); fxTex.dot = app.renderer.generateTexture(g);
    g.clear(); const pts = [];
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? 4 : 14; pts.push(16 + Math.cos(a) * r, 16 + Math.sin(a) * r); }
    g.beginFill(0xffffff); g.drawPolygon(pts); g.endFill(); fxTex.star = app.renderer.generateTexture(g);
    g.clear(); g.beginFill(0xb8700a); g.drawCircle(12, 12, 12); g.endFill(); g.beginFill(0xffc94a); g.drawCircle(12, 12, 9.5); g.endFill();
    g.beginFill(0xffe790); g.drawCircle(10, 9, 4); g.endFill(); fxTex.coin = app.renderer.generateTexture(g);
    g.destroy();
  }
  let glitterImg = null, glitterShape = null;
  function makeGlitterTextures(img) { if (img) glitterImg = img; buildGlitter(); }
  function buildGlitter() {
    fxTex.glitter = []; const img = glitterImg;
    if (!img || !img.width) return;
    const shape = (CFG.fx && CFG.fx.shape) || 'confetti'; glitterShape = shape;
    const size = 48;
    for (let i = 0; i < 12; i++) {
      const cv = document.createElement('canvas'); cv.width = cv.height = size; const x = cv.getContext('2d'); if (!x) return;
      const sw = img.width * 0.14, sx = Math.random() * (img.width - sw), sy = Math.random() * (img.height - sw);
      x.drawImage(img, sx, sy, sw, sw, 0, 0, size, size);       // random patch of the pink glitter texture
      x.globalCompositeOperation = 'destination-in'; x.beginPath();
      const kind = shape === 'circle' ? 'circle' : shape === 'mixed' ? ['rect', 'circle', 'star', 'rect'][i % 4] : 'rect';
      if (kind === 'rect') { const w = 26 + Math.random() * 18, h = 12 + Math.random() * 10; x.rect(24 - w / 2, 24 - h / 2, w, h); }
      else if (kind === 'star') { for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4 - Math.PI / 2, r = k % 2 ? 9 : 23; x.lineTo(24 + Math.cos(an) * r, 24 + Math.sin(an) * r); } x.closePath(); }
      else x.arc(24, 24, 22, 0, Math.PI * 2);
      x.fill();
      fxTex.glitter.push(PIXI.Texture.from(cv));
    }
  }
  function viewBounds() { return { x0: -world.x / view.scale, x1: (view.w - world.x) / view.scale, y1: (view.h - world.y) / view.scale }; }
  const PAL = [0xff2e93, 0xffc94a, 0xffffff, 0xff8fc8, 0xffe27a];
  function spawn(tex, x, y, o) {
    const s = new PIXI.Sprite(tex); s.anchor.set(0.5); s.position.set(x, y);
    s.tint = o.tint; s.scale.set(o.scale); s.blendMode = o.add ? PIXI.BLEND_MODES.ADD : PIXI.BLEND_MODES.NORMAL;
    layers.fx.addChild(s);
    particles.push({ s, vx: o.vx, vy: o.vy, g: o.g, life: o.life, age: 0, vr: o.vr || 0, shrink: o.shrink, drag: o.drag || 0, sway: o.sway || 0, flip: o.flip, sc: o.scale, ph: Math.random() * 6.28 });
  }
  function burst(x, y, n, power) {
    const F = CFG.fx || {}, num = (v, d) => (v == null ? d : v);
    const cnt = Math.max(1, Math.round(n * num(F.countMul, 3))), gl = fxTex.glitter && fxTex.glitter.length;
    for (let i = 0; i < cnt; i++) {
      const a = Math.random() * Math.PI * 2, sp = (80 + Math.random() * 260) * (power || 1) * num(F.speed, 1);
      const size = Math.max(0.02, num(F.size, 0.28) * (1 + (Math.random() * 2 - 1) * num(F.sizeVar, 0.5)));
      const o = { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, g: num(F.gravity, 420), drag: num(F.drag, 1.6), life: num(F.life, 1300) * (0.7 + Math.random() * 0.6), vr: (Math.random() - 0.5) * 2 * num(F.spin, 12), sway: num(F.sway, 30), flip: true };
      if (gl) spawn(fxTex.glitter[(Math.random() * gl) | 0], x, y, Object.assign(o, { tint: 0xffffff, scale: size, add: false }));
      else spawn(Math.random() < 0.5 ? fxTex.star : fxTex.dot, x, y, Object.assign(o, { tint: PAL[i % PAL.length], scale: size * 1.4, add: true }));
    }
  }
  function coinRain(n) {
    for (let i = 0; i < n; i++) {
      setTimeout(() => { const vb = viewBounds(); spawn(fxTex.coin, vb.x0 + Math.random() * (vb.x1 - vb.x0), -60, { tint: 0xffffff, scale: 0.7 + Math.random() * 0.7, vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 200, g: 520, life: 2600, vr: (Math.random() - 0.5) * 10 }); }, Math.random() * 1400);
    }
  }

  /* ---------- highlight (shine + bounce) ---------- */
  let hl = [], hlStart = 0;
  function cellAt(r, row) { return reels[r].cells[row + 1]; }
  function resetCells() {
    reels.forEach(r => { r.c.zIndex = 0; r.cells.forEach(c => { c.holder.scale.set(1); c.glow.alpha = 0; c.sprite.tint = 0xffffff; }); });
  }
  function setHighlight(list, dim) {
    resetCells(); hl = [];
    if (!list || !list.length) return;
    const seen = new Set();
    list.forEach(([r, row]) => { const key = r * 10 + row; if (seen.has(key)) return; seen.add(key); hl.push({ r, row, cell: cellAt(r, row) }); reels[r].c.zIndex = 5; });
    if (dim) {
      const d = Math.round(255 * CFG.win.dimOthers), tint = (d << 16) | (d << 8) | d;
      reels.forEach((rl, r) => { for (let row = 0; row < RV().rows; row++) if (!seen.has(r * 10 + row)) cellAt(r, row).sprite.tint = tint; });
    }
    hlStart = now;
  }
  function updateHighlight() {
    if (!hl.length) return;
    const T = CFG.win.pulseTime, ph = ((now - hlStart) % T) / T, e = 0.5 - 0.5 * Math.cos(ph * Math.PI * 2);
    hl.forEach(h => { h.cell.holder.scale.set(1 + CFG.win.bouncePx * e); h.cell.glow.alpha = CFG.win.shine * (0.25 + 0.75 * e); });
  }
  function cellCenter(r, row) {
    const R = RV(), rl = reels[r];
    return [rl.c.x + R.cellW / 2, rl.c.y + row * R.cellH + R.cellH / 2];
  }
  function drawLine(cells) {
    lineG.clear(); if (!cells) return;
    const pts = cells.map(([r, row]) => cellCenter(r, row));
    const R = RV(), first = pts[0], last = pts[pts.length - 1];
    const path = [[first[0] - R.cellW * 0.5, first[1]], ...pts, [last[0] + R.cellW * 0.5, last[1]]];
    [[14, 0.18], [7, 0.95]].forEach(([w, a]) => {
      lineG.lineStyle(w, w > 10 ? 0xff2e93 : 0xffe3f1, a, 0.5);
      path.forEach((p, i) => i ? lineG.lineTo(p[0], p[1]) : lineG.moveTo(p[0], p[1]));
    });
  }

  /* ---------- banners ---------- */
  const popupMs = countMs => { const P = CFG.popup || {}; return (P.inMs == null ? 420 : P.inMs) + (countMs || 0) + (P.holdMs == null ? 2000 : P.holdMs) + (P.outMs == null ? 400 : P.outMs); };
  function showBanner(title, value, countMs) {
    const P = CFG.popup || {}, pv = (k, d) => (P[k] == null ? d : P[k]);
    const c = new PIXI.Container(), gm = geom();
    const ts = pv('titleSize', 80), as = pv('amountSize', 72), font = pv('font', 'Arial Black, Impact, sans-serif');
    const inMs = pv('inMs', 420), outMs = pv('outMs', 400), ms = popupMs(countMs), sc = pv('scale', 1);
    const t1 = new PIXI.Text(title, { fontFamily: font, fontSize: ts, fontWeight: '900', fill: pv('titleColor', '#ffd75e') });
    const t2 = new PIXI.Text(fmt(value), { fontFamily: font, fontSize: as, fontWeight: '900', fill: pv('amountColor', '#ffffff') });
    t1.anchor.set(0.5); t2.anchor.set(0.5);
    const y2 = (ts + as) / 2 + 8; t2.y = y2;
    const padX = pv('padding', 55), top = -(ts / 2 + 24), bottom = y2 + as / 2 + 24, pw = Math.max(t1.width, t2.width) + padX * 2;
    if (countMs) t2.text = fmt(0);
    if (pv('showPlate', true)) {
      const plate = new PIXI.Graphics();
      if (pv('borderWidth', 3) > 0) plate.lineStyle(pv('borderWidth', 3), parseInt(String(pv('borderColor', '#ff2e93')).slice(1), 16), 0.9);
      plate.beginFill(parseInt(String(pv('plateColor', '#14081a')).slice(1), 16), pv('plateAlpha', 0.8));
      plate.drawRoundedRect(-pw / 2, top, pw, bottom - top, pv('radius', 28)); plate.endFill(); c.addChild(plate);
    }
    c.addChild(t1, t2);
    c.position.set(gm.left + gm.totalW / 2 + pv('offsetX', 0), gm.top + gm.h / 2 + pv('offsetY', -20)); c.scale.set(0); layers.banner.addChild(c);
    killBanner();
    const kill = () => { tw.dead = true; if (c.parent) layers.banner.removeChild(c); c.destroy({ children: true }); if (activeBanner === kill) activeBanner = null; };
    activeBanner = kill;
    const tw = tween(ms, p => {
      const inP = Math.min(1, p * ms / Math.max(1, inMs)), out = Math.max(0, (p * ms - (ms - outMs)) / Math.max(1, outMs));
      c.scale.set((1 - Math.pow(1 - inP, 3) + Math.sin(inP * Math.PI) * 0.18) * (1 - out * 0.3) * sc); c.alpha = 1 - out;
      if (countMs) t2.text = fmt(round2(value * easeOut(Math.min(1, p * ms / countMs))));
    }, () => { if (activeBanner === kill) activeBanner = null; if (c.parent) layers.banner.removeChild(c); c.destroy({ children: true }); });
  }
  let activeBanner = null;
  function killBanner() { if (activeBanner) activeBanner(); }

  /* ---------- HUD ---------- */
  const counters = {};
  function counter(id, to, ms, tick) {
    const el = $(id); const c = counters[id] || (counters[id] = { v: 0, tw: null });
    if (c.tw) c.tw.dead = true;
    const from = c.v;
    if (!ms || from === to) { c.v = to; el.textContent = fmt(to); return; }
    let lastTick = 0;
    c.tw = tween(ms, p => { c.v = from + (to - from) * easeOut(p); el.textContent = fmt(round2(c.v)); if (tick && now - lastTick > 90) { lastTick = now; tick(); } },
      () => { c.v = to; el.textContent = fmt(to); });
  }
  function finishCounters() { tweens.forEach(t => { if (t.counter) { t.dead = true; } }); Object.keys(counters).forEach(id => { const c = counters[id]; if (c.tw) { c.tw.dead = true; c.tw = null; } }); hud(true); }
  function hud(instant) {
    counter('hudCredits', S.credits, instant ? 0 : 500);
    $('hudBet').textContent = fmt(S.bet);
    counter('hudWin', S.win, 0);
    refreshButtons();
  }
  function refreshButtons() {
    const ready = S.phase === 'ready' && !S.inBonus, G = CFG.game;
    const set = (id, on) => $(id).classList.toggle('locked', !on);
    set('btnSpin', ready); set('btnBetUp', ready && S.bet + G.betStep <= G.maxBet); set('btnBetDown', ready && S.bet - G.betStep >= G.minBet);
    set('btnPays', ready); set('btnCash', ready && S.credits >= G.cashoutMin); set('btnEditor', !S.inBonus); set('btnRebuy', ready);
    $('btnRebuy').classList.toggle('hidden', !(ready && S.credits < G.minBet));
    $('btnCash').title = 'Cash out at ' + G.cashoutMin + '+ credits';
    $('btnSpin').textContent = S.phase === 'ready' || S.inBonus ? (S.inBonus ? 'AUTO' : 'SPIN') : 'SPIN';
  }
  function toast(msg, ms) {
    const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), ms || 1800);
  }
  function clampBet() {
    const G = CFG.game; let b = Math.min(Math.max(S.bet, G.minBet), G.maxBet);
    b = Math.round(b / G.betStep) * G.betStep; if (b < G.minBet) b = G.minBet; if (b > G.maxBet) b = G.maxBet;
    const afford = Math.floor(S.credits / G.betStep) * G.betStep;
    if (afford >= G.minBet && b > afford) b = afford;
    S.bet = b;
  }

  /* ---------- overlay ---------- */
  function showOverlay(html) { const o = $('overlay'); o.className = ''; o.innerHTML = '<div class="card">' + html + '</div>'; }
  async function hideOverlay() { const o = $('overlay'); o.classList.add('out'); await sleep(600); o.className = 'hidden'; o.innerHTML = ''; }

  /* ---------- spin flow ---------- */
  let presId = 0;
  function wait(ms, id) {
    return new Promise(res => { const t0 = performance.now(); const iv = setInterval(() => { if (presId !== id || performance.now() - t0 >= ms) { clearInterval(iv); res(); } }, 30); });
  }
  function clearPresentation() {
    presId++; setHighlight(null); drawLine(null); finishCounters(); killBanner();
  }

  function buildGrid() {
    const rows = RV().rows, cols = RV().cols, g = new Int8Array(cols * rows), names = compiled.names;
    if (S.forced) {
      const f = S.forced; S.forced = null;
      if (f.kind === 'bonus') {
        SlotMath.spinGrid(compiled, g, Math.random);
        const targets = [[0, 0], [2, 1], [4, 2]];
        targets.forEach(([r, row]) => {
          for (let k = 0; k < rows; k++) if (g[r * rows + k] === compiled.bonus) g[r * rows + k] = names.indexOf('CHERRY');   // keep one BONUS per reel
          g[r * rows + row] = compiled.bonus;
        });
        return g;
      }
      if (f.kind === 'line') { SlotMath.spinGrid(compiled, g, Math.random); for (let r = 0; r < cols; r++) g[r * rows + 1] = names.indexOf(f.sym); return g; }
    }
    return SlotMath.spinGrid(compiled, g, Math.random);
  }

  async function runReels(gridNames) {
    const sp = CFG.spin; SlotAudio.reelStart(); SlotAudio.spinLoopStart();
    let bonusLanded = 0;
    reels.forEach((r, i) => {
      r.onLand = idx => {
        SlotAudio.reelStop(idx);
        const row = gridNames[idx].indexOf('BONUS');
        if (row >= 0) { bonusLanded++; SlotAudio.bonusLand(bonusLanded); const [x, y] = cellCenter(idx, row); burst(x, y, 12, 1.1); }
        if (idx === reels.length - 1) SlotAudio.spinLoopStop();
      };
      setTimeout(() => r.start(), i * sp.startStagger);
    });
    await Promise.all(reels.map((r, i) => new Promise(res => setTimeout(() => r.requestStop(gridNames[i]).then(res), sp.minSpinTime + i * sp.stopStagger))));
  }

  function creditsAdd(v) { S.credits = round2(S.credits + v); saveState(); }

  async function spinOnce(isFree) {
    const rows = RV().rows, cols = RV().cols, bet = S.bet, bonusCfg = CFG.bonus;
    clearPresentation(); S.win = 0; hud();
    if (!isFree) { creditsAdd(-bet); clampBet(); S.phase = 'spinning'; hud(); refreshButtons(); }
    else SlotAudio.freeSpin();
    const g = buildGrid();
    const names = []; for (let r = 0; r < cols; r++) { const col = []; for (let row = 0; row < rows; row++) col.push(compiled.names[g[r * rows + row]]); names.push(col); }
    await runReels(names);

    const detail = [], scat = [];
    SlotMath.evalGrid(compiled, g, detail, null, isFree);          // free spins: no scatter pay
    const nScat = SlotMath.countScatter(compiled, g, scat);
    const fsMul = isFree ? bonusCfg.multiplier : 1;
    detail.forEach(d => { d.win = round2(d.mult * bet * fsMul); });
    const lineD = detail.filter(d => !d.scatter), scatD = detail.find(d => d.scatter);
    const lineWin = round2(lineD.reduce((a, d) => a + d.win, 0)), scatWin = scatD ? scatD.win : 0;
    const triggers = !isFree && nScat >= bonusCfg.trigger;
    const token = presId;

    if (lineWin > 0) {
      S.win = lineWin; creditsAdd(lineWin);
      if (isFree) { S.bonusWin = round2((S.bonusWin || 0) + lineWin); $('fsWin').textContent = 'BONUS WIN ' + fmt(S.bonusWin); }
      const ratio = lineWin / bet, WN = CFG.win;
      const cells = lineD.flatMap(d => d.cells);
      setHighlight(cells, true);
      cells.forEach(([r, row]) => { const [x, y] = cellCenter(r, row); burst(x, y, ratio >= 5 ? 9 : 5, ratio >= 5 ? 1.3 : 1); });
      (ratio >= WN.bigWinX ? SlotAudio.winBig : ratio >= 4 ? SlotAudio.winMed : SlotAudio.winSmall)();
      const tier = ratio >= WN.epicWinX ? 'EPIC WIN' : ratio >= WN.megaWinX ? 'MEGA WIN' : ratio >= WN.bigWinX ? 'BIG WIN' : null;
      const ms = Math.min(3200, 600 + ratio * 70);
      counter('hudWin', lineWin, ms, SlotAudio.countTick); counter('hudCredits', S.credits, ms);
      showBanner(tier || 'WIN', lineWin, 0);   // pops in, holds, then transitions away (see Popup tab)
      if (tier) coinRain(ratio >= WN.megaWinX ? 120 : 60);
    }
    if (triggers) S.inBonus = true;   // lock buttons before the bonus pay / intro
    S.phase = 'ready'; refreshButtons();

    if (isFree) {
      if (lineWin > 0) await wait(popupMs(0) - 200, token); else await sleep(450);
      return;
    }
    if (scatWin > 0 || triggers) {
      if (lineWin > 0) await wait(Math.min(popupMs(0), 2800), token);
      await scatterStage(scat, lineWin, scatWin);
      if (triggers) { await runBonus(); return; }
    }
    if (lineWin > 0 && !triggers) cyclePresentation(lineD, token);   // fire and forget; SPIN skips it
  }

  /* initial bonus win: bonus symbols shine, pay counts up, then (if triggered) the free spins begin */
  async function scatterStage(scatCells, lineWin, scatWin) {
    setHighlight(scatCells, true); drawLine(null); SlotAudio.bonusTrigger();
    scatCells.forEach(([r, row]) => { const [x, y] = cellCenter(r, row); burst(x, y, 16, 1.4); });
    if (scatWin > 0) {
      S.win = round2(lineWin + scatWin); creditsAdd(scatWin);
      counter('hudWin', S.win, 1500, SlotAudio.countTick); counter('hudCredits', S.credits, 1500);
      showBanner('BONUS WIN', scatWin, 1500);
      await sleep(Math.max(1800, 420 + 1500 + (CFG.popup ? CFG.popup.holdMs : 2000) * 0.5));
    } else await sleep(1800);
  }

  function waitClick(minDelay) {
    return new Promise(res => {
      const t0 = performance.now();
      const h = () => { if (performance.now() - t0 < minDelay) return; window.removeEventListener('pointerdown', h); window.removeEventListener('keydown', h); res(); };
      window.addEventListener('pointerdown', h); window.addEventListener('keydown', h);
    });
  }

  async function cyclePresentation(detail, token) {
    await wait(CFG.win.allLinesTime, token);
    if (presId !== token || detail.length < 1) return;
    if (detail.length === 1) { drawLine(detail[0].cells); return; }
    while (presId === token) {
      for (const d of detail) {
        if (presId !== token) return;
        setHighlight(d.cells, true); drawLine(d.cells); SlotAudio.lineWin();
        counter('hudWin', d.win, 0);
        await wait(CFG.win.perLineTime, token);
      }
      if (presId !== token) return;
      setHighlight(detail.flatMap(d => d.cells), true); drawLine(null); counter('hudWin', detail.reduce((a, d) => a + d.win, 0), 0);
      await wait(CFG.win.allLinesTime * 0.7, token);
    }
  }

  async function runBonus() {
    const B = CFG.bonus;
    S.inBonus = true; S.bonusWin = 0; refreshButtons(); killBanner();
    showOverlay('<h1>FREE SPINS</h1><div class="big">' + B.freeSpins + '</div><h2>ALL WINS ×' + B.multiplier + '</h2><p class="tap">CLICK ANYWHERE TO START</p>');
    await waitClick(500); SlotAudio.bonusStart(); await hideOverlay();
    clearPresentation(); document.body.classList.add('bonus'); applyBg(); drawFrame();
    $('fsHud').classList.remove('hidden'); $('fsWin').textContent = 'BONUS WIN 0';
    for (let n = 1; n <= B.freeSpins; n++) {
      $('fsCount').textContent = 'FREE SPIN ' + n + '/' + B.freeSpins;
      await sleep(B.spinGap); await spinOnce(true);
    }
    await sleep(500); clearPresentation();
    const total = S.bonusWin;
    SlotAudio.bonusEnd();
    showOverlay('<h1>BONUS COMPLETE</h1><h2>TOTAL BONUS WIN</h2><div class="big" id="bigTotal">0</div><p class="tap" id="tapMsg" style="visibility:hidden">CLICK ANYWHERE TO CLAIM</p>');
    const el = $('bigTotal'); let last = 0, counting = true;
    const finish = () => { counting = false; el.textContent = fmt(total); $('tapMsg').style.visibility = 'visible'; };
    const tw = tween(1800, p => { el.textContent = fmt(round2(total * easeOut(p))); if (now - last > 90) { last = now; SlotAudio.countTick(); } }, finish);
    if (total > 0) coinRain(total / S.bet >= 40 ? 140 : 70);
    for (;;) { await waitClick(350); if (counting) { tw.dead = true; finish(); continue; } break; }   // 1st click completes the count, next claims
    SlotAudio.bonusClaim(); await hideOverlay();
    document.body.classList.remove('bonus'); applyBg(); S.inBonus = false; $('fsHud').classList.add('hidden');
    S.win = total; drawFrame(); clampBet(); S.phase = 'ready'; hud(true); counter('hudWin', 0, 0);
  }

  /* ---------- buttons ---------- */
  function onSpin() {
    if (S.phase !== 'ready' || S.inBonus) return;
    SlotAudio.unlock();
    if (S.credits < S.bet) { SlotAudio.error(); toast(S.credits < CFG.game.minBet ? 'Out of credits — tap REBUY' : 'Not enough credits for that bet'); if (S.credits >= CFG.game.minBet) { clampBet(); hud(true); } return; }
    SlotAudio.click(); spinOnce(false);
  }
  function betDelta(d) {
    if (S.phase !== 'ready' || S.inBonus) return; const G = CFG.game, nb = S.bet + d * G.betStep;
    if (nb < G.minBet || nb > G.maxBet) { SlotAudio.error(); return; }
    if (nb > S.credits) { SlotAudio.error(); toast('Not enough credits'); return; }
    S.bet = nb; d > 0 ? SlotAudio.betUp() : SlotAudio.betDown(); hud(true); saveState();
  }

  function openModal(html) { $('modalBody').innerHTML = html; $('modal').classList.remove('hidden'); SlotAudio.open(); }
  function closeModal() { $('modal').classList.add('hidden'); }

  function paylineSvg(line) {
    const pts = line.map((r, i) => (6 + i * 12) + ',' + (6 + r * 10)).join(' ');
    let cells = ''; for (let i = 0; i < 5; i++) for (let r = 0; r < 3; r++) cells += '<rect x="' + (i * 12 + 1) + '" y="' + (r * 10 + 1) + '" width="10" height="8" rx="1.5" fill="' + (line[i] === r ? '#ff2e93' : '#3a1a45') + '"/>';
    return '<svg viewBox="0 0 60 30" width="60" height="30">' + cells + '<polyline points="' + pts + '" fill="none" stroke="#ffe3f1" stroke-width="1.2"/></svg>';
  }
  function openPays() {
    const bet = S.bet, order = CFG.symbolOrder.filter(k => k !== 'BONUS');
    const cards = order.map(k => {
      const p = CFG.symbols[k].pays;
      const row = (n, v) => '<tr><td>' + n + ' of a kind</td><td>' + (+v.toFixed(2)) + '× &nbsp;<small style="opacity:.7">(' + fmt(round2(v * bet)) + ')</small></td></tr>';
      return '<div class="paycard"><img src="' + SYMBOL_ASSETS[k].data + '" alt="' + CFG.labels[k] + '"><table>' + row(5, p[2]) + row(4, p[1]) + row(3, p[0]) + '</table></div>';
    }).join('');
    const bonusCard = '<div class="paycard"><img src="' + SYMBOL_ASSETS.BONUS.data + '" alt="BONUS"><div style="font-size:13px;line-height:1.4"><b style="color:var(--gold)">BONUS</b> (max 1 per reel)<br>5 = ' + CFG.symbols.BONUS.pays[2] + '× &nbsp;4 = ' + CFG.symbols.BONUS.pays[1] + '× &nbsp;3 = ' + CFG.symbols.BONUS.pays[0] + '× bet<br>then ' + CFG.bonus.freeSpins + ' Free Spins, all wins ×' + CFG.bonus.multiplier + '</div></div>';
    openModal('<h2>Pays</h2><p>Credit values in brackets are for your current bet of ' + fmt(bet) + '. Multipliers apply to total bet.</p><h3>Symbols</h3><div class="paygrid">' + cards + bonusCard + '</div>' +
      '<h3>Rules</h3><ul style="padding-left:20px"><li>20 paylines. Wins pay left to right on adjacent reels, starting from reel 1.</li><li>WILD substitutes for every symbol except BONUS and pays its own prize.</li><li>Only the highest win on each payline is paid; line wins are added together.</li><li>' + CFG.bonus.trigger + '+ BONUS symbols anywhere pay 3×/4×/5× the bet (scatter pay) and award ' + CFG.bonus.freeSpins + ' free spins at the same bet with all wins ×' + CFG.bonus.multiplier + '. Buttons lock while free spins play.</li></ul>' +
      '<h3>Paylines</h3><div class="lines">' + SlotMath.PAYLINES.map((l, i) => '<div>' + paylineSvg(l) + (i + 1) + '</div>').join('') + '</div>');
  }

  function cashouts() { try { return JSON.parse(localStorage.getItem('slot_cashouts') || '[]'); } catch (e) { return []; } }
  function openCash() {
    const G = CFG.game, list = cashouts().slice().sort((a, b) => b.amount - a.amount).slice(0, 10);
    const rows = list.length ? list.map((c, i) => '<tr><td>' + (i + 1) + '</td><td>' + new Date(c.ts).toLocaleString() + '</td><td>' + fmt(c.amount) + '</td></tr>').join('') : '<tr><td colspan="3" style="opacity:.6">No cash outs yet.</td></tr>';
    openModal('<h2>Cash out</h2><p>Bank <b style="color:var(--gold)">' + fmt(S.credits) + '</b> credits to your local scoreboard. Credits then reset to ' + fmt(G.cashoutReset) + '.</p>' +
      '<div class="modal-actions"><button class="ctl" id="cashNo">KEEP PLAYING</button><button class="ctl hot" id="cashYes">CASH OUT ' + fmt(S.credits) + '</button></div>' +
      '<h3>Top cash outs</h3><table class="lb"><tr><th>#</th><th>When</th><th>Credits</th></tr>' + rows + '</table>');
    $('cashNo').onclick = closeModal;
    $('cashYes').onclick = () => {
      const amt = S.credits, all = cashouts(); all.push({ amount: amt, ts: Date.now() });
      try { localStorage.setItem('slot_cashouts', JSON.stringify(all.slice(-100))); } catch (e) {}
      S.credits = G.cashoutReset; S.bet = Math.min(S.bet, G.maxBet); clampBet(); saveState(); hud(); closeModal(); SlotAudio.cashout(); coinRain(60); toast('Cashed out ' + fmt(amt) + ' — credits reset to ' + fmt(G.cashoutReset), 3200);
    };
  }
  function onRebuy() {
    if (S.credits >= CFG.game.minBet) return;
    creditsAdd(CFG.game.rebuyAmount); S.bet = CFG.game.startBet; clampBet(); SlotAudio.rebuy(); hud(); toast('Rebought ' + fmt(CFG.game.rebuyAmount) + ' credits');
  }

  /* ---------- stage sizing: canvas fills the stage; a "world" container scales/centres the slot ---------- */
  function stageSize() { const st = $('stage'); return [Math.max(200, st.clientWidth || 1280), Math.max(200, st.clientHeight || 620)]; }
  function positionWorld() {
    if (!world) return;
    const g = geom(), cw = g.totalW + 92, ch = g.top + g.h + 46, cx = g.left + g.totalW / 2;
    view.scale = Math.min(view.w / cw, view.h / ch);
    world.scale.set(view.scale);
    world.position.set(view.w / 2 - cx * view.scale, Math.max(0, (view.h - ch * view.scale) / 2));
    if (titleText) titleText.position.set(cx, 48);
  }
  function fit() {
    if (!app) return;
    const [w, h] = stageSize();
    if (w !== view.w || h !== view.h) { view.w = w; view.h = h; app.renderer.resize(w, h); }
    const np = w < h;
    if (np !== portrait) { portrait = np; refreshRV(); drawFrame(); reels.forEach(r => r.refit()); }
    positionWorld();
  }

  /* ---------- background video ---------- */
  function applyBg() {
    const v = $('bgVideo'), t = $('bgTint'); if (!v || !v.style) return;
    const b = CFG.bg || {}, bon = document.body.classList.contains('bonus'), p = bon ? Object.assign({}, b, b.bonus || {}) : b;
    v.style.display = b.enabled === false ? 'none' : '';
    if (b.src && v.getAttribute && v.getAttribute('data-src') !== b.src) { v.setAttribute('data-src', b.src); v.src = b.src; if (v.play) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } }
    v.style.objectFit = b.fit || 'fill';
    v.style.filter = 'brightness(' + p.brightness + ') contrast(' + p.contrast + ') saturate(' + p.saturate + ') hue-rotate(' + p.hue + 'deg) blur(' + p.blur + 'px)';
    v.style.transform = p.blur > 0 ? 'scale(' + (1 + p.blur * 0.012) + ')' : '';
    v.style.opacity = p.opacity; v.playbackRate = b.speed || 1;
    t.style.background = p.tint; t.style.opacity = p.tintAlpha; t.style.mixBlendMode = p.tintBlend || 'normal';
  }

  /* ---------- public API (used by editor.js) ---------- */
  function applyUI() {
    const root = document.documentElement; if (!root || !root.style || !root.style.setProperty) return;
    const u = CFG.ui || {};
    root.style.setProperty('--btn', u.btnScale || 1); root.style.setProperty('--spin', u.spinScale || 1);
    root.style.setProperty('--meterw', (u.meterWidth || 130) + 'px'); root.style.setProperty('--gap', (u.barGap == null ? 18 : u.barGap) + 'px');
    setTimeout(fit, 0);
  }
  function applyConfig() {
    compiled = SlotMath.compile(CFG); refreshRV(); applyUI(); applyBg(); SlotAudio.setSfxVolumes((CFG.audio || {}).sfxVolumes); if (glitterImg && glitterShape !== ((CFG.fx && CFG.fx.shape) || 'confetti')) buildGlitter();
    SlotAudio.setVolume(CFG.audio.volume);
    drawFrame(); reels.forEach(r => r.refit()); positionWorld(); clampBet(); hud(true);
  }
  window.Game = {
    cfg: CFG, defaults: DEFAULTS, state: S, applyConfig,
    get reels() { return reels; },
    get source() { return configSource; },
    setSource(s) { configSource = s; },
    replaceConfig(obj) { replaceConfig(obj); applyConfig(); },
    resetDefaults() { replaceConfig(clone(DEFAULTS)); configSource = 'built-in defaults'; applyConfig(); },
    forceNext(kind, sym) { S.forced = { kind, sym }; toast('Next spin forced: ' + (kind === 'bonus' ? 'bonus trigger' : '5× ' + CFG.labels[sym])); },
    testPopup() { showBanner('BIG WIN', 1234.5, 1200); },
    testBurst() { const gm = geom(); burst(gm.left + gm.totalW / 2, gm.top + gm.h / 2, 12, 1.2); },
    fit, toast, deepMerge, clone
  };

  /* ---------- boot ---------- */
  async function boot() {
    await loadSettings(); loadState();
    compiled = SlotMath.compile(CFG);
    { const [sw, sh] = stageSize(); view.w = sw; view.h = sh; portrait = sw < sh; refreshRV(); }
    app = new PIXI.Application({ width: view.w, height: view.h, backgroundAlpha: 0, antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true });
    $('canvasHost').appendChild(app.view);
    await loadTextures();
    makeFxTextures();
    if (window.PARTICLE_TEXTURE) { try { await new Promise(res => { const im = new Image(); im.onload = () => { makeGlitterTextures(im); res(); }; im.onerror = res; im.src = window.PARTICLE_TEXTURE; }); } catch (e) { console.warn('glitter texture failed', e); } }
    world = new PIXI.Container(); app.stage.addChild(world);
    ['frame', 'reels', 'lines', 'fx', 'banner'].forEach(k => { layers[k] = new PIXI.Container(); world.addChild(layers[k]); });
    frameG = new PIXI.Graphics(); layers.frame.addChild(frameG);
    titleText = new PIXI.Text('PINK SEVENS', { fontFamily: 'Arial Black, Impact, sans-serif', fontSize: 52, fontWeight: '900', fill: ['#ffe3f1', '#ff3d9b'], stroke: '#5a0a33', strokeThickness: 7, lineJoin: 'round', letterSpacing: 4, dropShadow: true, dropShadowColor: '#ff2e93', dropShadowBlur: 16, dropShadowDistance: 0 });
    titleText.anchor.set(0.5); titleText.position.set(W / 2, 48); layers.frame.addChild(titleText);
    lineG = new PIXI.Graphics(); layers.lines.addChild(lineG);
    drawFrame();
    for (let i = 0; i < RV().cols; i++) reels.push(new Reel(i));

    app.ticker.add(() => {
      const dt = Math.min(app.ticker.deltaMS, 50); now += dt;
      reels.forEach(r => r.update(dt));
      updateHighlight();
      for (let i = tweens.length - 1; i >= 0; i--) {
        const t = tweens[i]; if (t.dead) { tweens.splice(i, 1); continue; }
        t.t += dt; const p = Math.min(1, t.t / t.ms); t.fn(p);
        if (p >= 1) { tweens.splice(i, 1); if (t.done) t.done(); }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const q = particles[i]; q.age += dt; const s = dt / 1000;
        const dr = Math.max(0, 1 - q.drag * s); q.vx *= dr; q.vy *= dr;
        q.vy += q.g * s; q.s.x += (q.vx + Math.sin(q.age * 0.011 + q.ph) * q.sway) * s; q.s.y += q.vy * s; q.s.rotation += q.vr * s;
        if (q.flip) q.s.scale.y = q.sc * Math.cos(q.age * 0.013 + q.ph);
        const k = q.age / q.life; if (q.shrink) q.s.alpha = 1 - k; else if (k > 0.8) q.s.alpha = (1 - k) / 0.2;
        if (k >= 1 || q.s.y > viewBounds().y1 + 40) { layers.fx.removeChild(q.s); q.s.destroy(); particles.splice(i, 1); }
      }
      bulbs.forEach(b => { b.alpha = ((Math.floor(now / 220) + b.idx) % 3 === 0) ? 1 : 0.28; });
    });

    $('btnSpin').onclick = onSpin;
    $('btnBetUp').onclick = () => betDelta(1); $('btnBetDown').onclick = () => betDelta(-1);
    $('btnPays').onclick = () => { SlotAudio.unlock(); openPays(); };
    $('btnCash').onclick = () => { SlotAudio.unlock(); openCash(); };
    $('btnRebuy').onclick = onRebuy;
    $('btnMute').onclick = () => { SlotAudio.unlock(); SlotAudio.setMuted(!SlotAudio.isMuted()); $('btnMute').textContent = SlotAudio.isMuted() ? '✕' : '♪'; SlotAudio.click(); };
    $('modalClose').onclick = closeModal;
    $('modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') closeModal(); });
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeModal();
      if ((e.code === 'Space' || e.key === 'Enter') && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName) && $('modal').classList.contains('hidden')) { e.preventDefault(); onSpin(); }
    });
    window.addEventListener('pointerdown', () => SlotAudio.unlock(), { once: true });
    new ResizeObserver(fit).observe($('stage')); window.addEventListener('resize', fit); window.addEventListener('orientationchange', () => setTimeout(fit, 250));
    SlotAudio.setVolume(CFG.audio.volume); SlotAudio.setSfxVolumes(CFG.audio.sfxVolumes);
    applyUI(); applyBg(); clampBet(); hud(true); fit(); $('loading').classList.add('hidden');
    window.Game.ready = true; if (window.SlotEditor) window.SlotEditor.init();
  }
  window.__bootGame = boot;
  boot().catch(e => { $('loading').textContent = 'Error: ' + e.message; console.error(e); });
})();
