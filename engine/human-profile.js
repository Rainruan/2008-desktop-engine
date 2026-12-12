/* 自动生成：node tools/fit-human.js —— 别手改，要调参数改脚本重跑 */
(function (g) {
  g.HUMAN = {
    "src": "伪聊天记录 ep02 鼠标轨迹 · 2026-12-12",
    "mode": "bridge",
    "dur": {
      "jitterSigma": 0.57,
      "aggSpeed": 239,
      "n": 16
    },
    "typing": {
      "cps": 2,
      "p10": 1.33,
      "p90": 2.5,
      "n": 16
    },
    "dwell": {
      "n": 55,
      "median": 0.8,
      "short": {
        "p": 0.4,
        "median": 0.4
      },
      "long": {
        "p": 0.6,
        "median": 1.5
      }
    },
    "path": {
      "latMedian": 0.023,
      "latP90": 0.132,
      "straight": 1.002
    },
    "redundant": {
      "backRate": 0,
      "moveShare": 0.06,
      "moveCount": 23
    },
    "unmeasured": {
      "fitts": {
        "a": 0.325,
        "b": 0.347,
        "r2": 0.134,
        "n": 15
      },
      "velCurve": [
        0,
        1,
        0.51,
        0.17,
        0.78,
        0.25,
        0.6,
        0.27,
        0.46,
        0.88,
        0.43,
        0.88,
        0.28,
        0.28,
        0.58,
        0.23,
        0.23,
        0.18,
        0.27,
        0,
        0.05
      ],
      "overRate": 0,
      "reason": "10Hz 采样 + 每镜头不到 1 次点击 → 斜率不可识别"
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
