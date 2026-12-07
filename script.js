/**
 * マラソンタイム予測 - ダニエルズ式 (VDOT) 計算
 * Based on Jack Daniels' Running Formula (Daniels-Gilbert)
 */

const RACES = [
    { key: '5k', label: '5K', meters: 5000 },
    { key: '10k', label: '10K', meters: 10000 },
    { key: 'half', label: 'ハーフ', meters: 21097.5 },
    { key: 'full', label: 'フル', meters: 42195 }
];

const MILE_METERS = 1609.344;

// トレーニング強度（%VDOT）。E はダニエルズの表（VDOT 50 で 5:15〜5:48/km）に合わせた幅
const EASY_RANGE = [0.675, 0.60];
const THRESHOLD = 0.88;
const INTERVAL = 0.975;

const STORAGE_KEY = 'vdot:last';

function oxygenCost(velocity) {
    return -4.60 + 0.182258 * velocity + 0.000104 * velocity * velocity;
}

function fractionOfVO2max(timeMinutes) {
    return 0.8 + 0.1894393 * Math.exp(-0.012778 * timeMinutes)
        + 0.2989558 * Math.exp(-0.1932605 * timeMinutes);
}

/**
 * VDOT値を計算する
 * @param {number} distanceMeters - 距離（メートル）
 * @param {number} timeMinutes - タイム（分）
 * @returns {number} VDOT値
 */
function calculateVDOT(distanceMeters, timeMinutes) {
    return oxygenCost(distanceMeters / timeMinutes) / fractionOfVO2max(timeMinutes);
}

/**
 * VDOT値から指定距離のレースタイムを予測する（二分法）
 * 同じ距離ではタイムが長いほどVDOTは小さくなるので、二分法で必ず収束する
 * @param {number} vdot - VDOT値
 * @param {number} distanceMeters - 距離（メートル）
 * @returns {number} 予測タイム（分）
 */
function predictRaceTime(vdot, distanceMeters) {
    let fast = distanceMeters / 1000; // 1000 m/分（非現実的に速い）
    let slow = distanceMeters / 50;   // 50 m/分（非現実的に遅い）
    for (let i = 0; i < 80; i++) {
        const mid = (fast + slow) / 2;
        if (calculateVDOT(distanceMeters, mid) > vdot) {
            fast = mid;
        } else {
            slow = mid;
        }
    }
    return (fast + slow) / 2;
}

/**
 * VO2（ml/kg/分）に相当する速度（m/分）を返す
 */
function velocityForVO2(vo2) {
    const a = 0.000104;
    const b = 0.182258;
    const c = -4.60 - vo2;
    return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}

function secondsPerKm(velocity) {
    return 60000 / velocity;
}

/**
 * VDOT値からトレーニングペース（秒/km）を求める
 */
function trainingPaces(vdot) {
    const marathonMinutes = predictRaceTime(vdot, 42195);
    const mileMinutes = predictRaceTime(vdot, MILE_METERS);
    return {
        easy: EASY_RANGE.map(p => secondsPerKm(velocityForVO2(vdot * p))),
        marathon: marathonMinutes * 60 / 42.195,
        threshold: secondsPerKm(velocityForVO2(vdot * THRESHOLD)),
        interval: secondsPerKm(velocityForVO2(vdot * INTERVAL)),
        repetition: mileMinutes * 60 / (MILE_METERS / 1000)
    };
}

/**
 * 秒を H:MM:SS / M:SS に整形（四捨五入してから桁を分けるので 2:59:60 にならない）
 */
function formatSeconds(totalSeconds) {
    const rounded = Math.round(totalSeconds);
    const hours = Math.floor(rounded / 3600);
    const minutes = Math.floor((rounded % 3600) / 60);
    const seconds = rounded % 60;
    const ss = String(seconds).padStart(2, '0');
    if (hours > 0) {
        return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`;
    }
    return `${minutes}:${ss}`;
}

// ---------- UI ----------

// 入力欄の並び順。入れ終わったら次の欄へ進む
const FIELD_ORDER = {
    time: ['h', 'm', 's'],
    pace: ['pm', 'ps'],
    speed: ['kmh']
};

const FIELD_KEYS = ['h', 'm', 's', 'pm', 'ps', 'kmh'];

// 初期値は 10K 50:00
const DEFAULT_STATE = {
    mode: 'time',
    distance: '10',
    customKm: '',
    h: '0', m: '50', s: '00',
    pm: '5', ps: '00',
    kmh: '12.0'
};

const state = { ...DEFAULT_STATE };

// 最後に計算できた VDOT。距離を変えたときや打ちかけの間はこれを基準にする
let lastVdot = null;

const $ = (id) => document.getElementById(id);

function readNumber(value) {
    if (value === '' || value === null || value === undefined) return 0;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : NaN;
}

function currentDistanceKm() {
    if (state.distance === 'custom') return readNumber(state.customKm);
    return Number(state.distance);
}

/**
 * 入力からレース記録（距離m・タイム分）を求める。入力が足りなければ null
 */
function currentRecord() {
    const km = currentDistanceKm();
    if (!(km > 0)) return null;

    let minutes;
    if (state.mode === 'time') {
        const h = readNumber(state.h);
        const m = readNumber(state.m);
        const s = readNumber(state.s);
        if ([h, m, s].some(Number.isNaN)) return null;
        minutes = h * 60 + m + s / 60;
    } else if (state.mode === 'pace') {
        const pm = readNumber(state.pm);
        const ps = readNumber(state.ps);
        if ([pm, ps].some(Number.isNaN)) return null;
        minutes = (pm + ps / 60) * km;
    } else {
        const kmh = readNumber(state.kmh);
        if (!(kmh > 0)) return null;
        minutes = km / kmh * 60;
    }
    if (!(minutes > 0)) return null;
    return { meters: km * 1000, minutes };
}

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * 秒を時・分・秒に分けて state に入れる
 */
function setTimeFields(totalSeconds) {
    const rounded = Math.round(totalSeconds);
    state.h = String(Math.min(Math.floor(rounded / 3600), 9));
    state.m = pad2(Math.floor((rounded % 3600) / 60));
    state.s = pad2(rounded % 60);
}

function setPaceFields(secondsPerKmValue) {
    const rounded = Math.round(secondsPerKmValue);
    state.pm = String(Math.max(Math.floor(rounded / 60), 1));
    state.ps = pad2(rounded % 60);
    state.kmh = formatSpeed(secondsPerKmValue);
}

/**
 * 1kmあたりの秒から時速（km/h、小数1桁）にする
 */
function formatSpeed(secondsPerKmValue) {
    return (3600 / secondsPerKmValue).toFixed(1);
}

/**
 * ペースの幅を、トレッドミルで合わせやすいよう遅い方から速い方の時速にする
 */
function speedRange([a, b]) {
    const [slow, fast] = [formatSpeed(Math.max(a, b)), formatSpeed(Math.min(a, b))];
    return slow === fast ? slow : `${slow}〜${fast}`;
}

/**
 * その欄が入れ終わったか。分・秒は 6 以上の1桁目なら2桁目は来ないので終わりとみなす
 */
function isFieldComplete(key, value) {
    if (value.length === 0) return false;
    if (key === 'kmh') return /\.\d$/.test(value);
    if (key === 'h') return true;
    if (value.length >= 2) return true;
    const first = Number(value[0]);
    return key === 'pm' ? first >= 2 : first >= 6;
}

/**
 * 次の欄へフォーカスを移す。最後の欄ならキーボードを閉じる
 */
function focusNextField(key) {
    const order = FIELD_ORDER[state.mode];
    const next = order[order.indexOf(key) + 1];
    if (next) $(`in-${next}`).focus();
    else $(`in-${key}`).blur();
}

/**
 * 計算できる記録なら VDOT を、できなければ null を返す
 */
function vdotOf(record) {
    if (!record) return null;
    const vdot = calculateVDOT(record.meters, record.minutes);
    return Number.isFinite(vdot) && vdot >= 15 && vdot <= 90 ? vdot : null;
}

/**
 * 今の距離の予測タイム（ペース）を、最後に計算できた VDOT から入れる。
 * 距離を変えたり「その他」の km を打ったりしても、記録を打ち直さずに済むようにするため
 */
function fitToDistance() {
    const km = currentDistanceKm();
    if (!lastVdot || !(km > 0)) return;
    const seconds = predictRaceTime(lastVdot, km * 1000) * 60;
    setTimeFields(seconds);
    setPaceFields(seconds / km);
}

/**
 * タイムとペースを切り替えたときは、もう一方の欄を今の記録に合わせる
 */
function changeMode(mode) {
    const record = currentRecord();
    state.mode = mode;
    if (!record) return;
    const km = record.meters / 1000;
    setTimeFields(record.minutes * 60);
    setPaceFields(record.minutes * 60 / km);
}

function renderEquivalent(record, vdot) {
    const el = $('equivalent');
    el.classList.toggle('is-warn', Boolean(record) && !vdot);
    if (!record) {
        el.textContent = state.distance === 'custom' && !(currentDistanceKm() > 0) ? '距離を入れてください' : '';
        return;
    }
    if (!vdot) {
        el.textContent = '計算できない記録です';
        return;
    }
    const km = record.meters / 1000;
    const pace = record.minutes * 60 / km;
    const parts = {
        time: formatSeconds(record.minutes * 60),
        pace: `${formatSeconds(pace)}/km`,
        speed: `${formatSpeed(pace)}km/h`
    };
    el.textContent = Object.keys(parts).filter(k => k !== state.mode).map(k => parts[k]).join('・');
}

// VDOT の目盛り（30〜80）
const SCALE_TICKS = [30, 40, 50, 60, 70, 80];

function scalePosition(vdot) {
    const min = SCALE_TICKS[0];
    const max = SCALE_TICKS[SCALE_TICKS.length - 1];
    return Math.min(Math.max((vdot - min) / (max - min), 0), 1) * 100;
}

function renderResults(record, vdot) {
    const section = $('results');
    // 打ちかけで計算できない間は、前の結果を薄くして残す
    section.classList.toggle('is-stale', !vdot);
    if (!vdot) return;

    const races = RACES.map(race => {
        const seconds = predictRaceTime(vdot, race.meters) * 60;
        return {
            ...race,
            time: formatSeconds(seconds),
            pace: formatSeconds(seconds / (race.meters / 1000)),
            speed: formatSpeed(seconds / (race.meters / 1000)),
            isInput: Math.abs(race.meters - record.meters) < 1
        };
    });

    const paces = trainingPaces(vdot);
    const per400 = (secPerKm) => formatSeconds(secPerKm * 0.4);
    const outOfRange = record.minutes < 3.5 || record.minutes > 300;

    section.hidden = false;
    section.innerHTML = `
      <div class="vdot-card">
        <div class="vdot-main">
          <span class="eyebrow">VDOT</span>
          <span class="vdot-value">${vdot.toFixed(1).replace('.', '<span class="pt">.</span>')}</span>
        </div>
        <div class="vdot-scale" aria-hidden="true">
          <div class="vdot-track" style="--pos: ${scalePosition(vdot)}%"></div>
          <div class="vdot-ticks">${SCALE_TICKS.map(n => `<span style="--at: ${scalePosition(n)}%">${n}</span>`).join('')}</div>
        </div>
      </div>
      ${outOfRange ? '<p class="notice">3分半未満・5時間超の記録は式の精度が下がります。目安として見てください。</p>' : ''}

      <section class="panel" aria-labelledby="race-heading">
        <div class="panel-head">
          <h2 id="race-heading" class="panel-title">レース予測</h2>
          <span class="eyebrow">Race</span>
        </div>
        <ul class="race-list">
          ${races.map(r => `
            <li class="race-row${r.key === 'full' ? ' is-main' : ''}${r.isInput ? ' is-input' : ''}">
              <span class="race-name">${r.label}</span>
              <span class="race-time">${r.time}</span>
              <span class="race-pace">${r.pace}<small>/km</small></span>
              <span class="race-speed">${r.speed}<small>km/h</small></span>
            </li>`).join('')}
        </ul>
      </section>

      <section class="panel" aria-labelledby="pace-heading">
        <div class="panel-head">
          <h2 id="pace-heading" class="panel-title">トレーニングペース</h2>
          <span class="eyebrow">Training</span>
        </div>
        <ul class="pace-list">
          <li class="pace-row" data-zone="e">
            <span class="zone"><b>E</b><small>イージー</small></span>
            <span class="pace-value">${formatSeconds(paces.easy[0])}〜${formatSeconds(paces.easy[1])}<small>/km</small></span>
            <span class="pace-speed">${speedRange(paces.easy)}<small>km/h</small></span>
            <span class="pace-desc">ジョグ・ロング走</span>
          </li>
          <li class="pace-row" data-zone="m">
            <span class="zone"><b>M</b><small>マラソン</small></span>
            <span class="pace-value">${formatSeconds(paces.marathon)}<small>/km</small></span>
            <span class="pace-speed">${formatSpeed(paces.marathon)}<small>km/h</small></span>
            <span class="pace-desc">マラソンのレースペース</span>
          </li>
          <li class="pace-row" data-zone="t">
            <span class="zone"><b>T</b><small>閾値</small></span>
            <span class="pace-value">${formatSeconds(paces.threshold)}<small>/km</small></span>
            <span class="pace-speed">${formatSpeed(paces.threshold)}<small>km/h</small></span>
            <span class="pace-desc">テンポ走・クルーズインターバル</span>
          </li>
          <li class="pace-row" data-zone="i">
            <span class="zone"><b>I</b><small>インターバル</small></span>
            <span class="pace-value">${formatSeconds(paces.interval)}<small>/km</small></span>
            <span class="pace-speed">${formatSpeed(paces.interval)}<small>km/h</small></span>
            <span class="pace-desc">400m ${per400(paces.interval)}・3〜5分の反復</span>
          </li>
          <li class="pace-row" data-zone="r">
            <span class="zone"><b>R</b><small>レペティション</small></span>
            <span class="pace-value">${formatSeconds(paces.repetition)}<small>/km</small></span>
            <span class="pace-speed">${formatSpeed(paces.repetition)}<small>km/h</small></span>
            <span class="pace-desc">400m ${per400(paces.repetition)}・短い快走</span>
          </li>
        </ul>
      </section>
    `;
}

function update() {
    const record = currentRecord();
    const vdot = vdotOf(record);
    if (vdot) lastVdot = vdot;
    renderEquivalent(record, vdot);
    renderResults(record, vdot);
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* 保存できない環境では何もしない */ }
}

function applyStateToForm() {
    document.querySelectorAll('[data-mode]').forEach(btn => {
        const active = btn.dataset.mode === state.mode;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
    });
    $('time-fields').hidden = state.mode !== 'time';
    $('pace-fields').hidden = state.mode !== 'pace';
    $('speed-fields').hidden = state.mode !== 'speed';

    document.querySelectorAll('[data-distance]').forEach(btn => {
        const active = btn.dataset.distance === state.distance;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
    });
    $('custom-distance').hidden = state.distance !== 'custom';

    syncRecordFields();
    $('in-km').value = state.customKm;
}

function syncRecordFields() {
    FIELD_KEYS.forEach(key => { $(`in-${key}`).value = state[key]; });
}

function loadState() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (saved && typeof saved === 'object') Object.assign(state, saved);
    } catch (e) { /* 読めなければ初期値のまま */ }
    ['h', 'm', 's', 'pm', 'ps'].forEach(key => {
        state[key] = String(state[key] ?? '').replace(/\D/g, '').slice(0, key === 'h' ? 1 : 2);
    });
    state.kmh = cleanSpeed(String(state.kmh ?? ''));
    if (!FIELD_ORDER[state.mode]) state.mode = 'time';
}

/**
 * 時速の欄は数字と小数点1つだけ残す（カンマ入力の端末も小数点として扱う）
 */
function cleanSpeed(value) {
    const [int, ...rest] = value.replace(',', '.').replace(/[^\d.]/g, '').split('.');
    return (rest.length ? `${int}.${rest.join('')}` : int).slice(0, 4);
}

document.addEventListener('DOMContentLoaded', () => {
    loadState();
    applyStateToForm();

    document.querySelectorAll('[data-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
            changeMode(btn.dataset.mode);
            applyStateToForm();
            update();
        });
    });

    document.querySelectorAll('[data-distance]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.distance = btn.dataset.distance;
            fitToDistance();
            applyStateToForm();
            if (state.distance === 'custom') $('in-km').focus();
            update();
        });
    });

    FIELD_KEYS.forEach(key => {
        const input = $(`in-${key}`);
        // タップしたら中身を選択し、打てばそのまま置き換わるようにする
        input.addEventListener('focus', () => {
            setTimeout(() => input.setSelectionRange(0, input.value.length), 0);
        });
        input.addEventListener('input', (e) => {
            const digits = key === 'kmh'
                ? cleanSpeed(input.value)
                : input.value.replace(/\D/g, '').slice(0, input.maxLength);
            input.value = digits;
            state[key] = digits;
            update();
            if (e.inputType && e.inputType.startsWith('delete')) return;
            if (isFieldComplete(key, digits)) focusNextField(key);
        });
        input.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            focusNextField(key);
        });
    });
    $('in-km').addEventListener('input', (e) => {
        state.customKm = e.target.value;
        fitToDistance();
        syncRecordFields();
        update();
    });

    $('reset').addEventListener('click', () => {
        Object.assign(state, DEFAULT_STATE);
        applyStateToForm();
        update();
    });

    update();
});
