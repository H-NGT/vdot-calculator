# VDOT Calculator - アルゴリズム仕様書

## 1. 概要

本アプリケーションは、Jack Daniels と Jimmy Gilbert が開発した Daniels-Gilbert 式を使用してランニングの走力指標（VDOT）を計算し、各距離のレースタイムを予測する。

---

## 2. VDOT 計算式

### 2.1 入力変数

| 変数 | 説明 | 単位 |
|-----|------|------|
| d | 走行距離 | メートル |
| t | 走行時間 | 分 |

### 2.2 計算ステップ

#### Step 1: 速度の算出

```
velocity = d / t  (メートル/分)
```

#### Step 2: VO2 の算出

```
VO2 = -4.60 + 0.182258 × velocity + 0.000104 × velocity²
```

#### Step 3: %VO2max の算出

```
%VO2max = 0.8 + 0.1894393 × e^(-0.012778 × t) + 0.2989558 × e^(-0.1932605 × t)
```

#### Step 4: VDOT の算出

```
VDOT = VO2 / %VO2max
```

---

## 3. レースタイム予測

### 3.1 概要

VDOT 値から特定距離のレースタイムを予測する。VDOT 計算の逆問題を解く。

### 3.2 アルゴリズム

二分法を使用する。距離を固定するとタイムが長いほど VDOT は単調に小さくなるため、探索区間の中に解が 1 つだけあり、必ず収束する。

```javascript
function predictRaceTime(vdot, distanceMeters) {
  let fast = distanceMeters / 1000; // 1000 m/分
  let slow = distanceMeters / 50;   // 50 m/分
  for (let i = 0; i < 80; i++) {
    const mid = (fast + slow) / 2;
    if (calculateVDOT(distanceMeters, mid) > vdot) fast = mid;
    else slow = mid;
  }
  return (fast + slow) / 2;
}
```

### 3.3 旧実装からの変更

旧実装は `timeGuess += error * 0.5` で更新していたが、速い記録（例: 5K 15:00、VDOT 69.6）では 100 回で収束せず、5K の逆算が 19:23 になっていた。二分法に置き換えて解消した。

---

## 4. トレーニングペース

| ゾーン | 求め方 |
|-------|-------|
| E（イージー） | VDOT × 67.5% 〜 60% の VO2 に相当する速度 |
| M（マラソン） | フルの予測タイム ÷ 42.195 |
| T（閾値） | VDOT × 88% の VO2 に相当する速度 |
| I（インターバル） | VDOT × 97.5% の VO2 に相当する速度 |
| R（レペティション） | 1 マイル（1609.344m）の予測タイムのペース |

VO2 から速度への変換は VO2 式を速度について解く（二次方程式の正の解）。

```
v = (-0.182258 + √(0.182258² + 4 × 0.000104 × (4.60 + VO2))) / (2 × 0.000104)
```

E の幅はダニエルズの表の値に合わせた。E は資料によって幅が異なる（後述）。

---

## 5. 対象距離

| 距離名 | 距離（メートル）|
|-------|----------------|
| 5K | 5,000 |
| 10K | 10,000 |
| ハーフマラソン | 21,097.5 |
| フルマラソン | 42,195 |

---

## 6. 検証データ

### 6.1 レース予測（本実装の計算値と公開されている表の比較）

| VDOT | 距離 | 表の値 | 本実装 |
|-----|------|-------|-------|
| 40 | 5K | 24:08 | 24:06 |
| 40 | 10K | 50:03 | 50:01 |
| 40 | ハーフ | 1:50:59 | 1:50:54 |
| 40 | フル | 3:49:45 | 3:49:37 |
| 60 | 5K | 17:03 | 17:03 |
| 60 | 10K | 35:22 | 35:22 |
| 60 | ハーフ | 1:18:09 | 1:18:09 |
| 60 | フル | 2:43:25 | 2:43:22 |

### 6.2 トレーニングペース（VDOT 50、/km）

| ゾーン | 表の値 | 本実装 |
|-------|-------|-------|
| E | 5:15〜5:48 | 5:16〜5:47 |
| M | 4:31 | 4:31 |
| T | 4:14 | 4:15 |
| I | 3:55 | 3:55 |
| R | 3:38 | 3:37 |

表の値は ctyeh.com の VDOT 表の解説記事（2026-12 閲覧）から引用した二次情報。原典（Daniels' Running Formula の VDOT 表）との照合は未実施。the5krunner.com の計算機は 5K 20:00 で E を 5:06〜5:28 としており、E の幅は資料によって異なる。

### 6.3 旧仕様の誤り

旧版の表は「5:00/km × 10km の期待 VDOT 42-43」としていたが、10K 50:00 はダニエルズの表で VDOT 40 前後（VDOT 40 の 10K が 50:03）であり、計算値 40.0 が正しい。

### 6.4 参考文献

- Daniels, J. (2014). Daniels' Running Formula (3rd ed.). Human Kinetics.
- Gilbert, J., & Daniels, J. (1979). Computerized Analysis of Performance and Competition Data.

---

## 7. 実装コード

```javascript
// script.js 抜粋

function calculateVDOT(distanceMeters, timeMinutes) {
  const velocity = distanceMeters / timeMinutes;
  const vo2 = -4.60 + 0.182258 * velocity + 0.000104 * Math.pow(velocity, 2);
  const percentVO2max = 0.8 + 0.1894393 * Math.exp(-0.012778 * timeMinutes) 
                           + 0.2989558 * Math.exp(-0.1932605 * timeMinutes);
  return vo2 / percentVO2max;
}
```
