window.SLOT_SETTINGS = {
  "version": 1,
  "symbolOrder": [
    "WILD",
    "TRIPLE7",
    "SEVEN",
    "BARBAR",
    "BAR",
    "WATERMELON",
    "ORANGE",
    "CHERRY",
    "BONUS"
  ],
  "labels": {
    "WILD": "WILD",
    "TRIPLE7": "777",
    "SEVEN": "7",
    "BARBAR": "BAR BAR",
    "BAR": "BAR",
    "WATERMELON": "WATERMELON",
    "ORANGE": "ORANGE",
    "CHERRY": "CHERRY",
    "BONUS": "BONUS"
  },
  "reel": {
    "cols": 5,
    "rows": 3,
    "cellW": 188,
    "cellH": 150,
    "gapX": 10,
    "symbolPad": 0.88,
    "offsetX": 0,
    "offsetY": 0,
    "top": 146,
    "bleedX": 140,
    "perReelX": [
      0,
      0,
      0,
      0,
      0
    ],
    "perReelY": [
      0,
      0,
      0,
      0,
      0
    ]
  },
  "portrait": {
    "cellW": 172,
    "cellH": 230,
    "gapX": 4,
    "symbolPad": 0.94,
    "top": 100
  },
  "bg": {
    "enabled": true,
    "src": "pink_bg.mp4",
    "fit": "fill",
    "speed": 1,
    "brightness": 0.54,
    "contrast": 1.05,
    "saturate": 1.1,
    "hue": 0,
    "blur": 2,
    "opacity": 1,
    "tint": "#000000",
    "tintAlpha": 0,
    "tintBlend": "normal",
    "bonus": {
      "brightness": 1.05,
      "contrast": 1.05,
      "saturate": 1.2,
      "hue": 80,
      "blur": 0,
      "opacity": 1,
      "tint": "#ffb300",
      "tintAlpha": 0.12,
      "tintBlend": "color"
    }
  },
  "symbols": {
    "WILD": {
      "scale": 1.5,
      "weight": 4,
      "pays": [
        6,
        20,
        50
      ],
      "ox": 0,
      "oy": 0
    },
    "TRIPLE7": {
      "scale": 1,
      "weight": 4,
      "pays": [
        4,
        10,
        30
      ],
      "ox": 0,
      "oy": 0
    },
    "SEVEN": {
      "scale": 1,
      "weight": 6,
      "pays": [
        3,
        6,
        15
      ],
      "ox": 0,
      "oy": 0
    },
    "BARBAR": {
      "scale": 1,
      "weight": 8,
      "pays": [
        1.5,
        4,
        10
      ],
      "ox": 0,
      "oy": 0
    },
    "BAR": {
      "scale": 1,
      "weight": 11,
      "pays": [
        1,
        2.5,
        6
      ],
      "ox": 0,
      "oy": 0
    },
    "WATERMELON": {
      "scale": 1,
      "weight": 15,
      "pays": [
        0.5,
        1.2,
        4
      ],
      "ox": 0,
      "oy": 0
    },
    "ORANGE": {
      "scale": 1,
      "weight": 18,
      "pays": [
        0.2,
        0.8,
        2
      ],
      "ox": 0,
      "oy": 0
    },
    "CHERRY": {
      "scale": 1,
      "weight": 22,
      "pays": [
        0.1,
        0.4,
        1
      ],
      "ox": 0,
      "oy": 0
    },
    "BONUS": {
      "scale": 1.5,
      "weight": 4,
      "pays": [
        2,
        3,
        4
      ],
      "ox": 0,
      "oy": 0
    }
  },
  "spin": {
    "startStyle": "bounce",
    "stopStyle": "bounce",
    "speed": 2600,
    "startStagger": 70,
    "stopStagger": 250,
    "minSpinTime": 850,
    "accelTime": 0,
    "decelTime": 0,
    "kickPx": 22,
    "kickTime": 140,
    "bounceStopPx": 30,
    "settleTime": 170
  },
  "win": {
    "bouncePx": 0.09,
    "shine": 0.75,
    "pulseTime": 740,
    "dimOthers": 0.15,
    "allLinesTime": 1700,
    "perLineTime": 1250,
    "bigWinX": 10,
    "megaWinX": 25,
    "epicWinX": 50
  },
  "game": {
    "startCredits": 1000,
    "minBet": 5,
    "maxBet": 100,
    "betStep": 5,
    "startBet": 5,
    "cashoutMin": 1500,
    "cashoutReset": 1000,
    "rebuyAmount": 1000
  },
  "bonus": {
    "trigger": 3,
    "freeSpins": 10,
    "multiplier": 2,
    "spinGap": 450
  },
  "ui": {
    "btnScale": 1,
    "spinScale": 1.85,
    "meterWidth": 130,
    "barGap": 18
  },
  "popup": {
    "scale": 1,
    "titleSize": 50,
    "amountSize": 80,
    "titleColor": "#ffd75e",
    "amountColor": "#ffffff",
    "font": "Arial Black, Impact, sans-serif",
    "showPlate": true,
    "plateColor": "#14081a",
    "plateAlpha": 0.8,
    "borderColor": "#ff2e93",
    "borderWidth": 5,
    "radius": 19,
    "padding": 24,
    "offsetX": 0,
    "offsetY": -54,
    "inMs": 420,
    "holdMs": 2000,
    "outMs": 400
  },
  "fx": {
    "shape": "confetti",
    "countMul": 6,
    "size": 0.12,
    "sizeVar": 0.5,
    "speed": 1.1,
    "gravity": 660,
    "drag": 3.1,
    "life": 800,
    "spin": 12,
    "sway": 30
  },
  "audio": {
    "volume": 0.7,
    "sfxVolumes": {
      "click": 1,
      "betUp": 1,
      "betDown": 1,
      "error": 1,
      "open": 1,
      "reelStart": 0.7,
      "spinLoop": 0.7,
      "reelStop": 1,
      "countTick": 1,
      "winSmall": 0.7,
      "winMed": 1,
      "winBig": 1,
      "lineWin": 1,
      "bonusTrigger": 0.8,
      "bonusLand": 0.85,
      "bonusStart": 1,
      "bonusEnd": 1,
      "bonusClaim": 1,
      "freeSpin": 1,
      "cashout": 1,
      "rebuy": 1
    }
  }
};
