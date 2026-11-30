/* Slot editor — live-edits Game.cfg, exports settings.json, and runs an RTP simulation. */
window.SlotEditor = (function () {
  'use strict';
  let inited = false, tab = 'symbols', root, bodyEl, simCancel = false, simRunning = false, lastResult = null;
  const $ = id => document.getElementById(id);

  const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  function setP(o, p, v) { const ks = p.split('.'), last = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[last] = v; }
  const cfg = () => window.Game.cfg;
  const changed = () => window.Game.applyConfig();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---- field builders ---- */
  function slider(label, path, min, max, step) {
    const row = document.createElement('div'); row.className = 'row';
    const v = getP(cfg(), path);
    row.innerHTML = '<label>' + esc(label) + '</label><input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '"><input type="number" step="' + step + '" value="' + v + '">';
    const [r, n] = [row.children[1], row.children[2]];
    const apply = val => { if (isNaN(val)) return; setP(cfg(), path, val); r.value = val; n.value = val; changed(); };
    r.oninput = () => apply(parseFloat(r.value)); n.onchange = () => apply(parseFloat(n.value));
    return row;
  }
  function select(label, path, opts) {
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = '<label>' + esc(label) + '</label><select>' + opts.map(o => '<option' + (o === getP(cfg(), path) ? ' selected' : '') + '>' + o + '</option>').join('') + '</select>';
    row.children[1].onchange = e => { setP(cfg(), path, e.target.value); changed(); };
    return row;
  }
  function numInput(path, step, min, round) {
    const i = document.createElement('input'); i.type = 'number'; i.step = step; if (min != null) i.min = min; i.value = getP(cfg(), path);
    i.onchange = () => {
      let v = parseFloat(i.value); if (isNaN(v)) { i.value = getP(cfg(), path); return; }
      if (min != null) v = Math.max(min, v); if (round) v = Math.round(v / round) * round; v = +v.toFixed(4);
      i.value = v; setP(cfg(), path, v); changed();
    };
    return i;
  }
  function checkbox(label, path) {
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = '<label>' + esc(label) + '</label><input type="checkbox"' + (getP(cfg(), path) ? ' checked' : '') + '>';
    row.children[1].onchange = e => { setP(cfg(), path, e.target.checked); changed(); };
    return row;
  }
  function colorRow(label, path) {
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = '<label>' + esc(label) + '</label><input type="color" value="' + getP(cfg(), path) + '" style="width:60px;height:26px;border:0;background:none">';
    row.children[1].oninput = e => { setP(cfg(), path, e.target.value); changed(); };
    return row;
  }
  function textRow(label, path) {
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = '<label>' + esc(label) + '</label><input type="text" style="flex:1;width:auto" value="' + esc(getP(cfg(), path)) + '">';
    row.children[1].onchange = e => { setP(cfg(), path, e.target.value); changed(); };
    return row;
  }
  const h4 = t => { const h = document.createElement('h4'); h.textContent = t; return h; };
  const note = t => { const p = document.createElement('div'); p.className = 'note'; p.innerHTML = t; return p; };
  function button(label, fn, cls) { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = fn; return b; }
  const btnRow = (...bs) => { const d = document.createElement('div'); d.className = 'btns'; bs.forEach(b => d.appendChild(b)); return d; };

  /* ---- tabs ---- */
  const TABS = [['symbols', 'Symbols'], ['reels', 'Reels'], ['spin', 'Spin'], ['game', 'Game'], ['bg', 'BG'], ['sound', 'Sound'], ['popup', 'Popup'], ['rtp', 'RTP'], ['export', 'Export']];

  function renderSymbols() {
    const c = cfg(); const f = document.createDocumentFragment();
    f.appendChild(note('Pays are multiples of <b>total bet</b> (steps of 0.1×). Size multiplies the auto-fit; X/Y nudge the symbol inside its cell.'));
    c.symbolOrder.forEach(k => {
      const d = document.createElement('div'); d.className = 'sym';
      d.innerHTML = '<div><img src="' + SYMBOL_ASSETS[k].data + '"><div style="font-size:10px;text-align:center;opacity:.8">' + esc(c.labels[k]) + '</div></div><div class="f"></div>';
      const grid = d.querySelector('.f');
      const add = (lab, inp) => { const s = document.createElement('div'); s.innerHTML = '<span>' + lab + '</span>'; s.appendChild(inp); grid.appendChild(s); };
      add('Size ×', numInput('symbols.' + k + '.scale', 0.01, 0.05));
      add('Weight', numInput('symbols.' + k + '.weight', 0.5, 0));
      add('', document.createElement('span'));
      add(k === 'BONUS' ? 'Scatter ×3' : 'Pay ×3', numInput('symbols.' + k + '.pays.0', 0.1, 0, 0.1)); add(k === 'BONUS' ? 'Scatter ×4' : 'Pay ×4', numInput('symbols.' + k + '.pays.1', 0.1, 0, 0.1)); add(k === 'BONUS' ? 'Scatter ×5' : 'Pay ×5', numInput('symbols.' + k + '.pays.2', 0.1, 0, 0.1));
      add('Pos X', numInput('symbols.' + k + '.ox', 1)); add('Pos Y', numInput('symbols.' + k + '.oy', 1));
      f.appendChild(d);
    });
    return f;
  }

  function renderReels() {
    const f = document.createDocumentFragment();
    f.appendChild(h4('Layout'));
    [['Cell width', 'reel.cellW', 80, 260, 1], ['Cell height', 'reel.cellH', 80, 200, 1], ['Reel gap', 'reel.gapX', 0, 60, 1], ['Symbol fill', 'reel.symbolPad', 0.4, 1.2, 0.01],
      ['Window X', 'reel.offsetX', -300, 300, 1], ['Window Y (top)', 'reel.top', 20, 260, 1]].forEach(a => f.appendChild(slider(...a)));
    f.appendChild(slider('Mask bleed X', 'reel.bleedX', 0, 320, 2));
    f.appendChild(note('Mask bleed lets wide symbols (BONUS) overflow the left/right of a reel while spinning. Raise BONUS size in the Symbols tab to see it.'));
    f.appendChild(h4('Portrait layout (phones: screen taller than wide)'));
    [['Cell width', 'portrait.cellW', 80, 260, 1], ['Cell height', 'portrait.cellH', 80, 400, 1], ['Reel gap', 'portrait.gapX', 0, 40, 1], ['Symbol fill', 'portrait.symbolPad', 0.4, 1.2, 0.01], ['Window top', 'portrait.top', 20, 260, 1]].forEach(a => f.appendChild(slider(...a)));
    f.appendChild(h4('Per-reel position'));
    for (let i = 0; i < cfg().reel.cols; i++) { f.appendChild(slider('Reel ' + (i + 1) + ' X', 'reel.perReelX.' + i, -80, 80, 1)); f.appendChild(slider('Reel ' + (i + 1) + ' Y', 'reel.perReelY.' + i, -80, 80, 1)); }
    return f;
  }

  function renderSpin() {
    const f = document.createDocumentFragment();
    f.appendChild(h4('Start / stop style'));
    f.appendChild(select('Start style', 'spin.startStyle', ['bounce', 'smooth', 'instant']));
    f.appendChild(select('Stop style', 'spin.stopStyle', ['bounce', 'smooth', 'snap']));
    f.appendChild(h4('Timing'));
    [['Speed (px/s)', 'spin.speed', 800, 6000, 50], ['Start stagger ms', 'spin.startStagger', 0, 400, 5], ['Stop stagger ms', 'spin.stopStagger', 0, 900, 10],
      ['Min spin ms', 'spin.minSpinTime', 200, 3000, 50], ['Accel ms', 'spin.accelTime', 0, 800, 10], ['Decel ms (min)', 'spin.decelTime', 100, 1200, 10]].forEach(a => f.appendChild(slider(...a)));
    f.appendChild(h4('Bounce'));
    [['Start kick px', 'spin.kickPx', 0, 70, 1], ['Start kick ms', 'spin.kickTime', 40, 400, 5], ['Stop overshoot px', 'spin.bounceStopPx', 0, 60, 1], ['Settle ms', 'spin.settleTime', 40, 500, 5]].forEach(a => f.appendChild(slider(...a)));
    f.appendChild(note('Start “bounce” kicks the reel up before it drops; stop “bounce” overshoots then settles. “snap” stops almost instantly.'));
    return f;
  }

  function renderGame() {
    const f = document.createDocumentFragment();
    f.appendChild(h4('Bet & credits'));
    [['Start credits', 'game.startCredits', 0, 10000, 50], ['Min bet', 'game.minBet', 1, 100, 1], ['Max bet', 'game.maxBet', 5, 1000, 5], ['Bet step', 'game.betStep', 1, 50, 1], ['Rebuy amount', 'game.rebuyAmount', 100, 10000, 50], ['Cash out min', 'game.cashoutMin', 0, 20000, 50], ['Cash out reset', 'game.cashoutReset', 0, 10000, 50]].forEach(a => f.appendChild(slider(...a)));
    f.appendChild(note('Start credits apply to a fresh browser profile; use “Reset player” to apply it now.'));
    f.appendChild(h4('Buttons & meters'));
    [['Button size', 'ui.btnScale', 0.6, 2, 0.05], ['Spin button size', 'ui.spinScale', 0.6, 2.2, 0.05], ['Meter width px', 'ui.meterWidth', 80, 240, 2], ['Bar spacing px', 'ui.barGap', 0, 60, 1]].forEach(a => f.appendChild(slider(...a)));
    f.appendChild(h4('Free spins'));
    [['Trigger count', 'bonus.trigger', 2, 5, 1], ['Free spins', 'bonus.freeSpins', 1, 50, 1], ['Win multiplier', 'bonus.multiplier', 1, 10, 1], ['Gap between ms', 'bonus.spinGap', 200, 2000, 50]].forEach(a => f.appendChild(slider(...a)));
    f.appendChild(h4('Win presentation'));
    [['Bounce amount', 'win.bouncePx', 0, 0.4, 0.01], ['Shine', 'win.shine', 0, 1, 0.01], ['Pulse ms', 'win.pulseTime', 300, 2000, 20], ['Dim others', 'win.dimOthers', 0.1, 1, 0.01], ['All-lines ms', 'win.allLinesTime', 400, 5000, 50], ['Per-line ms', 'win.perLineTime', 400, 4000, 50],
      ['Big win ×', 'win.bigWinX', 2, 200, 1], ['Mega win ×', 'win.megaWinX', 5, 500, 1], ['Epic win ×', 'win.epicWinX', 10, 1000, 1]].forEach(a => f.appendChild(slider(...a)));
    f.appendChild(h4('Win confetti'));
    f.appendChild(select('Shape', 'fx.shape', ['confetti', 'mixed', 'circle']));
    [['Amount', 'fx.countMul', 0.2, 12, 0.1], ['Piece size', 'fx.size', 0.04, 1, 0.01], ['Size variation', 'fx.sizeVar', 0, 1, 0.01], ['Burst speed', 'fx.speed', 0.2, 3, 0.05], ['Gravity', 'fx.gravity', 0, 1200, 10], ['Air drag', 'fx.drag', 0, 6, 0.1], ['Life ms', 'fx.life', 300, 3500, 50], ['Spin', 'fx.spin', 0, 30, 0.5], ['Flutter sway', 'fx.sway', 0, 150, 1]].forEach(a => f.appendChild(slider(...a)));
    f.appendChild(btnRow(button('Test burst', () => Game.testBurst())));
    f.appendChild(h4('Testing'));
    const sel = document.createElement('select'); sel.innerHTML = cfg().symbolOrder.filter(k => k !== 'BONUS').map(k => '<option value="' + k + '">' + esc(cfg().labels[k]) + '</option>').join('');
    const row = document.createElement('div'); row.className = 'row'; row.innerHTML = '<label>Force 5-of-a-kind</label>'; row.appendChild(sel); f.appendChild(row);
    f.appendChild(btnRow(button('Force line win (next spin)', () => Game.forceNext('line', sel.value)), button('Force bonus (next spin)', () => Game.forceNext('bonus')),
      button('Reset player', () => { Game.state.credits = Game.cfg.game.startCredits; Game.state.bet = Game.cfg.game.startBet; Game.applyConfig(); Game.toast('Player reset'); })));
    return f;
  }

  function bgFields(f, p, withBase) {
    if (withBase) {
      f.appendChild(checkbox('Video on', p + 'enabled')); f.appendChild(textRow('Video file', p + 'src'));
      f.appendChild(select('Fit', p + 'fit', ['fill', 'cover', 'contain']));
      f.appendChild(slider('Playback speed', p + 'speed', 0.1, 3, 0.05));
    }
    [['Brightness', 'brightness', 0, 2, 0.01], ['Contrast', 'contrast', 0, 2, 0.01], ['Saturation', 'saturate', 0, 3, 0.01], ['Hue shift °', 'hue', -180, 180, 1], ['Focus (blur px)', 'blur', 0, 30, 0.5], ['Opacity', 'opacity', 0, 1, 0.01]].forEach(([l, k, mn, mx, st]) => f.appendChild(slider(l, p + k, mn, mx, st)));
    f.appendChild(colorRow('Tint colour', p + 'tint')); f.appendChild(slider('Tint amount', p + 'tintAlpha', 0, 1, 0.01));
    f.appendChild(select('Tint blend', p + 'tintBlend', ['normal', 'multiply', 'screen', 'overlay', 'color', 'soft-light', 'hard-light', 'hue', 'color-dodge']));
  }
  function renderBG() {
    const f = document.createDocumentFragment();
    f.appendChild(h4('Background video'));
    bgFields(f, 'bg.', true);
    f.appendChild(h4('During free spins'));
    f.appendChild(note('These values replace the ones above while the bonus plays (fades over ~1s). Hue shift turns the pink video another colour.'));
    bgFields(f, 'bg.bonus.', false);
    f.appendChild(btnRow(button('Preview bonus look (toggle)', () => { document.body.classList.toggle('bonus'); Game.applyConfig(); })));
    return f;
  }

  function renderPopup() {
    const f = document.createDocumentFragment();
    f.appendChild(note('The win amount popup shown in the middle of the reels.'));
    f.appendChild(btnRow(button('Test popup', () => Game.testPopup(), 'go')));
    f.appendChild(h4('Text'));
    f.appendChild(textRow('Font', 'popup.font'));
    [['Overall size', 'popup.scale', 0.3, 2.5, 0.01], ['Title size', 'popup.titleSize', 20, 160, 1], ['Amount size', 'popup.amountSize', 20, 180, 1]].forEach(a => f.appendChild(slider(...a)));
    f.appendChild(colorRow('Title colour', 'popup.titleColor')); f.appendChild(colorRow('Amount colour', 'popup.amountColor'));
    f.appendChild(h4('Backing plate'));
    f.appendChild(checkbox('Show plate', 'popup.showPlate'));
    f.appendChild(colorRow('Plate colour', 'popup.plateColor'));
    [['Plate opacity', 'popup.plateAlpha', 0, 1, 0.01], ['Padding', 'popup.padding', 0, 200, 1], ['Corner radius', 'popup.radius', 0, 100, 1], ['Border width', 'popup.borderWidth', 0, 14, 1]].forEach(a => f.appendChild(slider(...a)));
    f.appendChild(colorRow('Border colour', 'popup.borderColor'));
    f.appendChild(h4('Position & timing'));
    [['Offset X', 'popup.offsetX', -600, 600, 1], ['Offset Y', 'popup.offsetY', -400, 400, 1], ['Pop-in ms', 'popup.inMs', 50, 1500, 10], ['Hold ms', 'popup.holdMs', 200, 6000, 50], ['Fade-out ms', 'popup.outMs', 50, 1500, 10]].forEach(a => f.appendChild(slider(...a)));
    return f;
  }
  function renderSound() {
    const f = document.createDocumentFragment();
    f.appendChild(h4('Master')); f.appendChild(slider('Master volume', 'audio.volume', 0, 1, 0.01));
    f.appendChild(h4('Per-sound volume'));
    f.appendChild(note('1.00 = normal. Synth sounds can go up to 1.5×; your own files in sfx/ play at up to 100% (HTML audio limit) — lower the slider to quieten them. ▶ previews.'));
    SlotAudio.names.forEach(n => {
      const row = slider(n, 'audio.sfxVolumes.' + n, 0, 1.5, 0.05);
      const b = document.createElement('button'); b.textContent = '▶'; b.style.cssText = 'padding:3px 8px;border:1px solid #8a2d74;background:#3a1646;color:#fff;border-radius:5px;cursor:pointer';
      b.onclick = () => SlotAudio.preview(n); row.appendChild(b); f.appendChild(row);
    });
    return f;
  }

  /* ---- RTP ---- */
  function renderRTP() {
    const f = document.createDocumentFragment();
    f.appendChild(note('Simulates the <b>current</b> settings (including unsaved edits) at 1× bet, with free spins and their multiplier. Pays use the same math as the game. Max 5,000,000 spins.'));
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = '<label>Spins</label><input type="number" id="rtpN" min="1000" max="5000000" step="100000" value="1000000" style="width:110px">';
    f.appendChild(row);
    const presets = document.createElement('div'); presets.className = 'btns';
    [100000, 1000000, 5000000].forEach(n => presets.appendChild(button(n.toLocaleString(), () => { $('rtpN').value = n; })));
    f.appendChild(presets);
    f.appendChild(btnRow(button('Run simulation', runRTP, 'go'), button('Cancel', () => { simCancel = true; })));
    const bar = document.createElement('div'); bar.className = 'bar'; bar.innerHTML = '<i id="rtpBar"></i>'; f.appendChild(bar);
    const out = document.createElement('div'); out.id = 'rtpOut'; f.appendChild(out);
    return f;
  }

  async function runRTP() {
    if (simRunning) return;
    let n = parseInt($('rtpN').value, 10); if (!(n > 0)) n = 1000000; n = Math.min(5000000, Math.max(1000, n)); $('rtpN').value = n;
    simRunning = true; simCancel = false;
    const sim = SlotMath.createSim(cfg()), t0 = performance.now(), out = $('rtpOut'), bar = $('rtpBar'); let done = 0;
    out.innerHTML = '<div class="note">Running…</div>';
    while (done < n && !simCancel) {
      const k = Math.min(20000, n - done); sim.step(k); done += k;
      if (bar) bar.style.width = (100 * done / n) + '%';
      if ((done / 20000) % 5 === 0) { out.innerHTML = '<div class="note">' + done.toLocaleString() + ' / ' + n.toLocaleString() + ' spins…</div>'; }
      await new Promise(r => setTimeout(r, 0));
    }
    simRunning = false;
    lastResult = sim.result(); lastResult.secs = (performance.now() - t0) / 1000; lastResult.cancelled = simCancel;
    if (tab === 'rtp' && $('rtpOut')) renderRTPResult();
  }

  function renderRTPResult() {
    const r = lastResult, out = $('rtpOut'), pct = v => (v * 100).toFixed(2) + '%', c = r.c;
    const ci = 1.96 * r.stdDev / Math.sqrt(r.spins);
    const buckets = ['No win', '< 1×', '1× – 5×', '5× – 10×', '10× – 50×', '50× – 100×', '100×+'];
    let h = '<h4>' + (r.cancelled ? 'Cancelled at ' : 'Result — ') + r.spins.toLocaleString() + ' spins (' + r.secs.toFixed(1) + 's)</h4><table>' +
      '<tr><td>Total RTP</td><td><b style="color:var(--gold);font-size:16px">' + pct(r.rtp) + '</b> <small>±' + pct(ci) + '</small></td></tr>' +
      '<tr><td>Base game RTP</td><td>' + pct(r.rtpBase) + '</td></tr><tr><td>Free spins RTP</td><td>' + pct(r.rtpFS) + '</td></tr>' +
      '<tr><td>Hit frequency (line wins)</td><td>' + pct(r.hitFreq) + '</td></tr>' +
      '<tr><td>Bonus frequency</td><td>' + (r.triggers ? '1 in ' + r.bonusFreq.toFixed(0) : 'none') + '</td></tr>' +
      '<tr><td>Avg bonus win</td><td>' + r.avgBonus.toFixed(1) + '× bet</td></tr><tr><td>Max win seen</td><td>' + r.maxWin.toFixed(1) + '× bet</td></tr>' +
      '<tr><td>Std deviation / spin</td><td>' + r.stdDev.toFixed(2) + '</td></tr></table>' +
      '<h4>RTP contribution by symbol</h4><table><tr><th>Symbol</th><th>Base</th><th>Free spins</th></tr>' +
      c.names.map((nm, i) => nm === 'BONUS' ? '' : '<tr><td>' + esc(cfg().labels[nm]) + '</td><td style="text-align:left">' + pct(r.acc[i]) + '</td><td>' + pct(r.accFS[i]) + '</td></tr>').join('') + '</table>' +
      '<h4>Win size distribution (per base spin)</h4><table>' + buckets.map((b, i) => '<tr><td>' + b + '</td><td>' + pct(r.buckets[i]) + '</td></tr>').join('') + '</table>';
    out.innerHTML = h;
  }

  /* ---- export / import ---- */
  function download(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function renderExport() {
    const f = document.createDocumentFragment();
    f.appendChild(note('Settings loaded from: <b>' + esc(Game.source) + '</b>'));
    f.appendChild(h4('Export'));
    const dlJson = () => download('settings.json', JSON.stringify(cfg(), null, 2));
    const dlJs = () => download('settings.js', 'window.SLOT_SETTINGS = ' + JSON.stringify(cfg(), null, 2) + ';\n', 'text/javascript');
    f.appendChild(btnRow(button('Export both for game folder', () => { dlJson(); setTimeout(dlJs, 400); }, 'go'), button('settings.json only', dlJson), button('settings.js only', dlJs)));
    f.appendChild(note('<b>Put the exported file(s) in the game folder next to index.html</b> (replace the old ones). The game loads them automatically on every start, so whatever folder you ship has these settings baked in. <b>settings.json</b> is used when the game is served from a web server/host; <b>settings.js</b> is used when index.html is opened straight from disk (file://). Exporting both covers either case.'));
    f.appendChild(h4('Import'));
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.style.cssText = 'width:100%;margin:4px 0';
    inp.onchange = () => {
      const file = inp.files[0]; if (!file) return; const rd = new FileReader();
      rd.onload = () => { try { Game.replaceConfig(JSON.parse(rd.result)); Game.setSource('imported ' + file.name); Game.toast('Imported ' + file.name); render(); } catch (e) { Game.toast('Invalid JSON file'); } };
      rd.readAsText(file);
    };
    f.appendChild(inp);
    f.appendChild(h4('This browser'));
    f.appendChild(btnRow(
      button('Save in browser', () => { try { localStorage.setItem('slot_settings_local', JSON.stringify(cfg())); Game.toast('Saved in this browser'); } catch (e) { Game.toast('Could not save'); } }),
      button('Clear browser save', () => { try { localStorage.removeItem('slot_settings_local'); } catch (e) {} Game.toast('Browser save cleared'); }),
      button('Reset to defaults', () => { if (confirm('Reset every setting to the built-in defaults?')) { Game.resetDefaults(); render(); } })));
    f.appendChild(note('A settings file in the game folder takes priority over the browser save.'));
    return f;
  }

  /* ---- shell ---- */
  function render() {
    root.querySelectorAll('header button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    bodyEl.innerHTML = '';
    const fn = { symbols: renderSymbols, reels: renderReels, spin: renderSpin, game: renderGame, bg: renderBG, sound: renderSound, popup: renderPopup, rtp: renderRTP, export: renderExport }[tab];
    bodyEl.appendChild(fn());
    if (tab === 'rtp' && lastResult) renderRTPResult();
  }
  function init() {
    if (inited) return; inited = true;
    root = $('editor');
    root.innerHTML = '<header></header><div class="body"></div>';
    const head = root.querySelector('header'); bodyEl = root.querySelector('.body');
    TABS.forEach(([id, label]) => { const b = document.createElement('button'); b.textContent = label; b.dataset.tab = id; b.onclick = () => { tab = id; render(); }; head.appendChild(b); });
    const close = document.createElement('button'); close.textContent = '✕'; close.style.flex = '0 0 34px'; close.onclick = toggle; head.appendChild(close);
    $('btnEditor').onclick = () => { SlotAudio.unlock(); SlotAudio.click(); toggle(); };
    render();
  }
  function toggle() {
    const open = root.classList.toggle('hidden') === false;
    document.body.classList.toggle('editor-open', open);
    if (open) render();
    setTimeout(Game.fit, 30);
  }
  /* game.js calls init() once ready; also self-start in case this file finishes loading later */
  const poll = setInterval(() => { if (window.Game && window.Game.ready) { clearInterval(poll); init(); } }, 80);
  return { init, render };
})();
