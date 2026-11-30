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
    perReelX: [0,0,0,0,0],    // per-reel nudges
    perReelY: [0,0,0,0,0]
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
    BONUS:      { scale:1, weight:3.7,  pays:[0,0,0],        ox:0, oy:0 }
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
  audio: { volume: 0.7 }
};
