# VDOT Calculator - UI/UX 仕様書

## 1. デザインシステム

### 1.1 カラーパレット

| 変数名 | 値 | 用途 |
|-------|-----|------|
| `--bg` | #0e0f11 | 背景（ランニングウォッチの文字盤のような暗い面。純黒は使わない） |
| `--surface` | #16181b | カード背景 |
| `--surface-2` | #1f2226 | 選択中の切り替え |
| `--text` | #e8eae6 | テキスト |
| `--text-muted` | #9a9f98 | サブテキスト |
| `--text-faint` | #858a83 | 単位・目盛り |
| `--accent` | #c6f24e | ライムの差し色（選択中・VDOT 値・フルの予測・見出しの印・ロゴの点・解説の番号） |
| `--zone-e`〜`--zone-r` | 緑・青・黄・橙・ローズ | トレーニングゾーンの色 |

昼も夜も同じ暗い画面にする（`color-scheme: dark`）。夜に見てもまぶしくないよう白い面を使わず、色はライム1色に絞って選択中と大事な数字だけに使う。本文の文字は背景に対して 4.5:1 以上のコントラスト。

書体は IBM Plex Sans JP ひとつに統一する（和文・英字・数字・アイコン横のラベル・共有画像まで）。差は太さと大きさだけでつけ、太字は使わない（見出しでも Medium 500 まで）。大きな数字は細字（Light 300）にして、余白で見せる。見出しには小さな英字ラベル（VDOT Calculator / Race / Training / Guide）を添える。

ロゴとアイコンは「V.」。オフホワイトの「V」と上向きの矢印（走力の向上）に、右下へライムの点を打って VDOT の「DOT」を表す。アイコンの背景は暗い灰のグラデーション。元データは `favicon.svg`。VDOT の目盛りは時計の刻みのような細い縦線で、今の VDOT までをライムで埋める。練習ペースのゾーン記号はゾーン色の角の小さいバッジ、フルの予測行は名前とタイムをライムにして示す。角丸は小さめ（6／8／12px）。

**1画面に収める**: 幅 375〜430px のスマホで、見出し・入力・VDOT・レース予測までをスクロールなしで表示する（390×844 でレース予測の下端が約 560px）。距離ラベルは置かず、記録の入れ方（タイム／ペース／時速）の切り替えの右に、残り2つの換算値を出す。VDOT は数字と目盛りを1行の帯にまとめる。レース予測は各距離の予測タイム・1kmあたりのペース・時速を1行に並べる。

### 1.2 タイポグラフィ

| 要素 | フォント | サイズ | ウェイト |
|-----|---------|-------|---------|
| タイトル・パネル見出し・解説の見出し | IBM Plex Sans JP | 0.875–1.25rem | 500 |
| 本文・ボタン・ラベル | IBM Plex Sans JP | 0.6875–0.9375rem | 400（選択中と小見出しは 500） |
| 大きな数字（入力値・VDOT） | IBM Plex Sans JP（等幅数字 `tnum`） | 1.5–3.75rem | 300 |
| 予測タイム・練習ペース | IBM Plex Sans JP（等幅数字 `tnum`） | 1.5rem | 400 |

Google Fonts から読み込む。読み込めないときは iPhone のヒラギノ角ゴに落ちる。

### 1.3 スペーシング

| 変数 | 値 |
|-----|-----|
| コンテナ padding | 2.5rem |
| 入力グループ gap | 0.75rem |
| フォーム gap | 1.5rem |

### 1.4 ボーダー半径

| 変数名 | 値 | 用途 |
|-------|-----|------|
| `--radius-sm` | 6px | 距離チップ・切り替え |
| `--radius-md` | 8px | 入力欄・解説 |
| `--radius-lg` | 12px | カード・VDOT 表示 |

---

## 2. コンポーネント

### 2.1 入力フィールド

```css
.input {
  width: 100%;
  padding: 1rem 1.25rem;
  background: transparent;
  border: none;
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--text);
}
```

**状態:**
- Default: 透明ボーダー
- Focus: アクセント色のボーダー + 薄いリング

### 2.2 プリセットボタン

**状態:**
| 状態 | 背景 | ボーダー | テキスト |
|-----|------|---------|---------|
| Default | surface-light | transparent | muted |
| Hover | surface-light | primary | white |
| Active | gradient-primary | transparent | white |

### 2.3 送信ボタン

**スタイル:**
- グラデーション背景
- シャドウ + グロー効果
- 矢印アイコン付き

**アニメーション:**
- Hover: Y方向 -2px、シャドウ拡大
- Click: Y方向 0px（押し込み効果）

### 2.4 結果カード

**メインカード（フルマラソン）:**
- グラデーション背景
- 大きいフォントサイズ
- ペース情報付き

**サブカード（ハーフ/10K/5K）:**
- surface-light 背景
- 3カラムグリッド

---

## 3. アニメーション

### 3.1 ページロード

```css
@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```
- 対象: コンテナ
- 時間: 0.6s
- イージング: ease-out

### 3.2 ロゴバウンス

```css
@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}
```
- 対象: 🏃‍♂️ ロゴ
- 時間: 2s
- 繰り返し: infinite

### 3.3 結果表示

- 対象: 結果セクション
- 時間: 0.4s
- 効果: opacity + translateY

---

## 4. レスポンシブデザイン

### 4.1 ブレークポイント

| 幅 | 対応 |
|----|------|
| > 520px | デスクトップ |
| ≤ 520px | モバイル |

### 4.2 モバイル対応

```css
@media (max-width: 520px) {
  .container { padding: 1.75rem; }
  .title { font-size: 1.5rem; }
  .logo { font-size: 2.5rem; }
  .input { font-size: 1.125rem; }
  .other-predictions { grid-template-columns: 1fr; }
}
```

---

## 5. アクセシビリティ

### 5.1 カラーコントラスト

- テキスト/背景: WCAG AA 準拠
- ボタン: 明確な視覚的区別

### 5.2 フォーカス表示

- 全操作可能要素にフォーカス表示
- アクセント色のボーダー + 薄いリング

### 5.3 セマンティック HTML

- `<header>`, `<main>`, `<footer>` 使用
- `<form>`, `<label>` の適切な使用
