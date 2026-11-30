/* Default settings — single source of truth for every tunable value.
   The editor edits a copy of this; export JSON to override these in your game folder. */
window.DEFAULT_CONFIG = {
  version: 1,
  symbolOrder: ['WILD','TRIPLE7','SEVEN','BARBAR','BAR','WATERMELON','ORANGE','CHERRY','BONUS'],
  labels: { WILD:'WILD', TRIPLE7:'777', SEVEN:'7', BARBAR:'BAR BAR', BAR:'BAR', WATERMELON:'WATERMELON', ORANGE:'ORANGE', CHERRY:'CHERRY', BONUS:'BONUS' },
  reel: {
    cols: 5, rows: 3,
    cellW: 188, cellH: 150, gapX: 10,
    symbolPad: 0.88,          // how much of the cell a symbol fills at size 1.0
    offsetX: 0, offsetY: 0,   // shifts the whole reel window
    top: 112,                 // y of the reel window on the 1280x720 stage
    bleedX: 140,              // px the reel mask extends left/right so wide symbols (BONUS) can overflow the reel while spinning
    perReelX: [0,0,0,0,0],    // per-reel nudges
    perReelY: [0,0,0,0,0]
  },
  /* used instead of reel.* values when the screen is portrait (phones) */
  portrait: { cellW: 172, cellH: 230, gapX: 4, symbolPad: 0.94, top: 100 },
  bg: {
    enabled: true, src: 'pink_bg.mp4', fit: 'fill',      // fit: fill (stretch) | cover | contain
    speed: 1, brightness: 0.85, contrast: 1.05, saturate: 1.1, hue: 0, blur: 0, opacity: 1,
    tint: '#000000', tintAlpha: 0, tintBlend: 'normal',  // colour wash on top of the video
    bonus: { brightness: 0.9, contrast: 1.05, saturate: 1.2, hue: 80, blur: 0, opacity: 1, tint: '#ffb300', tintAlpha: 0.12, tintBlend: 'color' }   // used during free spins
  },
  /* pays are multiples of TOTAL bet for 3 / 4 / 5 of a kind on a payline */
  symbols: {
    WILD:       { scale:1, weight:3,  pays:[6,20,100],      ox:0, oy:0 },
    TRIPLE7:    { scale:1, weight:4,  pays:[4,10,30],       ox:0, oy:0 },
    SEVEN:      { scale:1, weight:6,  pays:[2.4,6,16],      ox:0, oy:0 },
    BARBAR:     { scale:1, weight:8,  pays:[1.6,4,10],      ox:0, oy:0 },
    BAR:        { scale:1, weight:11, pays:[1,2.4,6],    ox:0, oy:0 },
    WATERMELON: { scale:1, weight:15, pays:[0.6,1.6,4],    ox:0, oy:0 },
    ORANGE:     { scale:1, weight:18, pays:[0.4,1,2.4],  ox:0, oy:0 },
    CHERRY:     { scale:1, weight:22, pays:[0.2,0.6,1.6],  ox:0, oy:0 },
    BONUS:      { scale:1.3, weight:3.7, pays:[1,2,3],     ox:0, oy:0 }   /* scatter pays: 3/4/5 bonus symbols, paid before the free spins start */
  },
  spin: {
    startStyle: 'bounce',     // bounce | smooth | instant
    stopStyle:  'bounce',     // bounce | smooth | snap
    speed: 2600,              // px / second
    startStagger: 90,         // ms between each reel starting
    stopStagger: 320,         // ms between each reel stopping
    minSpinTime: 900,         // ms before first reel may stop
    accelTime: 260,           // ms to reach full speed
    decelTime: 380,           // ms (minimum) to slow into the stop
    kickPx: 22,               // upward kick on a bounce start
    kickTime: 140,
    bounceStopPx: 20,         // overshoot on a bounce stop
    settleTime: 170
  },
  win: {
    bouncePx: 0.12,           // extra scale at peak of the bounce
    shine: 0.75,              // brightness of the shine overlay (0-1)
    pulseTime: 780,           // ms for one bounce-in / bounce-out
    dimOthers: 0.45,          // brightness of non-winning symbols (1 = no dim)
    allLinesTime: 1700,       // ms showing every win together
    perLineTime: 1250,        // ms per individual line cycle
    bigWinX: 15, megaWinX: 40, epicWinX: 100   // thresholds in x total bet
  },
  game: {
    startCredits: 1000,
    minBet: 5, maxBet: 100, betStep: 5, startBet: 5,
    cashoutMin: 1500, cashoutReset: 1000,
    rebuyAmount: 1000
  },
  bonus: {
    trigger: 3,               // BONUS symbols anywhere
    freeSpins: 10,
    multiplier: 2,
    spinGap: 700              // ms between automatic free spins
  },
  ui: { btnScale: 1, spinScale: 1, meterWidth: 130, barGap: 18 },   // control bar sizing
  /* win amount popup in the middle of the reels */
  popup: { scale: 1, titleSize: 80, amountSize: 72, titleColor: '#ffd75e', amountColor: '#ffffff', font: 'Arial Black, Impact, sans-serif',
           showPlate: true, plateColor: '#14081a', plateAlpha: 0.8, borderColor: '#ff2e93', borderWidth: 3, radius: 28, padding: 55,
           offsetX: 0, offsetY: -20, inMs: 420, holdMs: 2000, outMs: 400 },
  /* confetti that bursts from winning symbols / bonus landings (uses the pink glitter texture) */
  fx: { shape: 'confetti', countMul: 3, size: 0.28, sizeVar: 0.5, speed: 1, gravity: 420, drag: 1.6, life: 1300, spin: 12, sway: 30 },
  audio: { volume: 0.7, sfxVolumes: { click: 1, betUp: 1, betDown: 1, error: 1, open: 1, reelStart: 1, spinLoop: 1, reelStop: 1, countTick: 1, winSmall: 1, winMed: 1, winBig: 1, lineWin: 1, bonusTrigger: 1, bonusLand: 1, bonusStart: 1, bonusEnd: 1, bonusClaim: 1, freeSpin: 1, cashout: 1, rebuy: 1 } }   // sfxVolumes: per-sound level, 1 = normal (files max out at 1)
};
