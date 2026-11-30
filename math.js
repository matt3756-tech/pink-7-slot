/* Shared slot math (used by the game, the editor RTP calculator, and Node tests). */
(function (root) {
  const PAYLINES = [
    [1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],
    [0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],[1,2,2,2,1],[0,1,1,1,0],
    [2,1,1,1,2],[1,0,1,2,1],[1,2,1,0,1],[0,1,0,1,0],[2,1,2,1,2],
    [1,1,0,1,1],[1,1,2,1,1],[0,0,2,0,0],[2,2,0,2,2],[0,2,2,2,0]
  ];

  /* turn a config into fast numeric tables */
  function compile(cfg) {
    const names = cfg.symbolOrder.slice();
    const n = names.length;
    const weights = names.map(k => Math.max(0, +cfg.symbols[k].weight || 0));
    const cum = new Float64Array(n);
    let t = 0;
    for (let i = 0; i < n; i++) { t += weights[i]; cum[i] = t; }
    return {
      names, n, total: t, cum, weights,
      pays: names.map(k => cfg.symbols[k].pays || [0, 0, 0]),
      wild: names.indexOf('WILD'), bonus: names.indexOf('BONUS'),
      rows: cfg.reel.rows, cols: cfg.reel.cols, lines: PAYLINES,
      need: cfg.bonus.trigger, fsCount: cfg.bonus.freeSpins, fsMult: cfg.bonus.multiplier
    };
  }

  function pick(c, rnd) {
    const r = rnd() * c.total;
    for (let i = 0; i < c.n; i++) if (r < c.cum[i]) return i;
    return c.n - 1;
  }

  /* grid is flat: g[reel * rows + row] = symbol index */
  function spinGrid(c, g, rnd) {
    const canRepick = c.bonus < 0 || c.total > c.weights[c.bonus];
    for (let r = 0; r < c.cols; r++) {
      let seen = false;                       // BONUS may appear at most once per reel
      for (let row = 0; row < c.rows; row++) {
        let s = pick(c, rnd);
        if (s === c.bonus) { if (seen && canRepick) { do { s = pick(c, rnd); } while (s === c.bonus); } else seen = true; }
        g[r * c.rows + row] = s;
      }
    }
    return g;
  }

  /* returns total win as a multiple of total bet; fills detail[] and acc[] when given */
  function evalGrid(c, g, detail, acc, noScatter) {
    const { rows, cols, wild, bonus, pays, lines } = c;
    let total = 0;
    for (let li = 0; li < lines.length; li++) {
      const L = lines[li];
      let k = 0;
      while (k < cols && g[k * rows + L[k]] === wild) k++;
      let best = 0, bestSym = -1, bestCount = 0;
      if (k >= 3) { best = pays[wild][Math.min(k, 5) - 3] || 0; bestSym = wild; bestCount = k; }
      if (k < cols) {
        const base = g[k * rows + L[k]];
        if (base !== bonus) {
          let cnt = k;
          while (cnt < cols) {
            const s = g[cnt * rows + L[cnt]];
            if (s === base || s === wild) cnt++; else break;
          }
          if (cnt >= 3) {
            const p = pays[base][cnt - 3] || 0;
            if (p > best) { best = p; bestSym = base; bestCount = cnt; }
          }
        }
      }
      if (best > 0) {
        total += best;
        if (acc) acc[bestSym] += best;
        if (detail) {
          const cells = [];
          for (let r = 0; r < bestCount; r++) cells.push([r, L[r]]);
          detail.push({ line: li, symbol: bestSym, count: bestCount, mult: best, cells });
        }
      }
    }
    if (!noScatter && c.bonus >= 0) {          // scatter pay: 3 / 4 / 5 BONUS anywhere
      const cells = detail ? [] : null, n = countScatter(c, g, cells);
      if (n >= 3) {
        const p = c.pays[c.bonus][Math.min(n, 5) - 3] || 0;
        if (p > 0) {
          total += p; if (acc) acc[c.bonus] += p;
          if (detail) detail.push({ line: -1, symbol: c.bonus, count: n, mult: p, cells, scatter: true });
        }
      }
    }
    return total;
  }

  function countScatter(c, g, cells) {
    let s = 0;
    for (let i = 0; i < c.cols * c.rows; i++) if (g[i] === c.bonus) { s++; if (cells) cells.push([Math.floor(i / c.rows), i % c.rows]); }
    return s;
  }

  /* chunked simulator: step(n) can be called repeatedly so the UI stays responsive */
  function createSim(cfg, rnd) {
    const c = compile(cfg);
    rnd = rnd || Math.random;
    const g = new Int8Array(c.cols * c.rows);
    const st = {
      spins: 0, base: 0, fs: 0, hits: 0, triggers: 0, fsSpins: 0, max: 0, sumSq: 0,
      acc: new Float64Array(c.n), accFS: new Float64Array(c.n),
      buckets: [0, 0, 0, 0, 0, 0, 0] // 0, <1, 1-5, 5-10, 10-50, 50-100, 100+
    };
    function step(count) {
      for (let s = 0; s < count; s++) {
        spinGrid(c, g, rnd);
        let w = evalGrid(c, g, null, st.acc);
        st.base += w;
        if (w > 0) st.hits++;
        let spinTotal = w;
        if (countScatter(c, g) >= c.need) {
          st.triggers++;
          let fsWin = 0;
          for (let f = 0; f < c.fsCount; f++) {
            spinGrid(c, g, rnd);
            fsWin += evalGrid(c, g, null, st.accFS, true) * c.fsMult;
            st.fsSpins++;
          }
          st.fs += fsWin; spinTotal += fsWin;
        }
        st.spins++;
        st.sumSq += spinTotal * spinTotal;
        if (spinTotal > st.max) st.max = spinTotal;
        const b = spinTotal === 0 ? 0 : spinTotal < 1 ? 1 : spinTotal < 5 ? 2 : spinTotal < 10 ? 3 : spinTotal < 50 ? 4 : spinTotal < 100 ? 5 : 6;
        st.buckets[b]++;
      }
    }
    function result() {
      const n = st.spins || 1;
      const mean = (st.base + st.fs) / n;
      return {
        spins: st.spins, c,
        rtp: mean, rtpBase: st.base / n, rtpFS: st.fs / n,
        hitFreq: st.hits / n, bonusFreq: st.triggers ? n / st.triggers : 0, triggers: st.triggers,
        avgBonus: st.triggers ? st.fs / st.triggers : 0,
        maxWin: st.max, stdDev: Math.sqrt(Math.max(0, st.sumSq / n - mean * mean)),
        buckets: st.buckets.map(b => b / n), acc: Array.from(st.acc, v => v / n), accFS: Array.from(st.accFS, v => v * c.fsMult / n)
      };
    }
    return { step, result, c };
  }

  const api = { PAYLINES, compile, pick, spinGrid, evalGrid, countScatter, createSim };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SlotMath = api;
})(typeof window !== 'undefined' ? window : globalThis);
