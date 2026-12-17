/* ==========================================================================
   珞珈 · 开放世界 — v7 交互、太阳/天气引擎与三维场景控制
   CesiumJS 1.148.1 · 全矢量三维场景 · NOAA 太阳位置
   - 7 场景预设 + 日期/时间滑杆 + 时光流逝 + 手动天气 + 可选 Open-Meteo 实时天气
   - 阴影（Cesium ShadowMap）+ SSAO（白天）/ Bloom（夜间）+ 夜间窗灯/路灯 billboards
   - Canvas 雨/雪动效 + 闪电；平滑 3–5s 过渡；0 外网请求（除非显式点击实时天气）
   ========================================================================== */
(function () {
  'use strict';

  const L = window.LUOJIA;
  const C = window.Cesium;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const pad2 = (n) => String(n).padStart(2, '0');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const motionPref = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion = motionPref.matches;
  let wallMode = 'system';
  try { wallMode = localStorage.getItem('luojia_fence_motion') || 'system'; } catch {}
  if (!['system','on','off'].includes(wallMode)) wallMode='system';
  const wallActive = () => wallMode === 'on' || (wallMode === 'system' && !motionPref.matches);
  function syncWallControls() {
    for (const el of $$('[data-wall]')) {
      el.classList.toggle('is-active',el.dataset.wall===wallMode);
      el.setAttribute('aria-pressed',String(el.dataset.wall===wallMode));
    }
    $('#wallStatus').textContent = !state.layers.boundary ? '围栏图层已隐藏' :
      wallActive() ? '流光扫描中' : wallMode==='system' ? '系统已减少动态效果' : '静态显示';
  }
  function selectWallMode(value) {
    wallMode=value;
    try { localStorage.setItem('luojia_fence_motion',value); } catch {}
    syncWallControls();
    state.boundary.sync?.();
    state.viewer?.scene.requestRender();
  }
  const NO_AUTO_ENTER = new URLSearchParams(location.search).has('stay');
  const RAD = Math.PI / 180;
  const isNarrow = () => window.innerWidth <= 900;
  const isTouch = () => window.matchMedia('(pointer: coarse)').matches || isNarrow();

  /* ---------------------------------------------------------------- DOM */
  const app = $('#app');
  const skyLayer = $('.sky-layer');
  const sunGlow = $('#sunGlow');
  const boot = $('#boot');
  const bootBar = $('#bootBar');
  const bootBarWrap = $('#bootBarWrap');
  const bootProgress = $('#bootProgress');
  const bootPct = $('#bootPct');
  const bootStatus = $('#bootStatus');
  const bootTiles = $('#bootTiles');
  const bootEnter = $('#bootEnter');
  const bootSkip = $('#bootSkip');
  const bootError = $('#bootError');
  const bootErrorBody = $('#bootErrorBody');
  const bootRetry = $('#bootRetry');
  const bootCover = $('#bootCover');
  const bootHint = $('#bootHint');
  const bootDesc = $('#bootDesc');
  const infoEl = $('#info');
  const infoKicker = $('#infoKicker');
  const infoBadge = $('#infoBadge');
  const infoTitle = $('#infoTitle');
  const infoEn = $('#infoEn');
  const infoTag = $('#infoTag');
  const infoBack = $('#infoBack');
  const exploreNow = $('#exploreNow');
  const exploreTotal = $('#exploreTotal');
  const exploreEyebrow = $('#exploreEyebrow');
  const placeList = $('#placeList');
  const dockChips = $('#dockChips');
  const markersEl = $('#markers');
  const dock = $('#dock');
  const dockToggle = $('#dockToggle');
  const dockPlay = $('#dockPlay');
  const dockKicker = $('#dockKicker');
  const dockTitle = $('#dockTitle');
  const dockTag = $('#dockTag');
  const tourbar = $('#tourbar');
  const tourName = $('#tourName');
  const tourCount = $('#tourCount');
  const tourProgress = $('#tourProgress');
  const btnTour = $('#btnTour');
  const btnTourLabel = $('#btnTourLabel');
  const btnTourSub = $('#btnTourSub');
  const btnTourPause = $('#btnTourPause');
  const btnTourStop = $('#btnTourStop');
  const btnAerial = $('#btnAerial');
  const btnNear = $('#btnNear');
  const btnReset = $('#btnReset');
  const btnFull = $('#btnFull');
  const btnHelp = $('#btnHelp');
  const brandHome = $('#brandHome');
  const modal = $('#modal');
  const modalCloseBtn = $('.modal-close', modal);
  const posterModal = $('#posterModal');
  const qualityNote = $('#qualityNote');
  const toastEl = $('#toast');
  const streamPill = $('#streamPill');
  const streamText = $('#streamText');
  const streamRetry = $('#streamRetry');
  const snowCanvas = $('#snow');
  const snowCtx = snowCanvas && snowCanvas.getContext ? snowCanvas.getContext('2d') : null;
  const rainCanvas = $('#rain');
  const rainCtx = rainCanvas && rainCanvas.getContext ? rainCanvas.getContext('2d') : null;
  const snowCaption = $('#snowCaption');
  // climate UI
  const btnClimate = $('#btnClimate');
  const climateIcoUse = $('#climateIcoUse');
  const climateLabel = $('#climateLabel');
  const climateTime = $('#climateTime');
  const climateLive = $('#climateLive');
  const climateScrim = $('#climateScrim');
  const climatePanel = $('#climatePanel');
  const cpClose = $('#cpClose');
  const cpNowIco = $('#cpNowIco');
  const cpTitle = $('#cpTitle');
  const cpSub = $('#cpSub');
  const cpAlt = $('#cpAlt');
  const cpAz = $('#cpAz');
  const sunDot = $('#sunDot');
  const sunTrackFill = $('#sunTrackFill');
  const cpRise = $('#cpRise');
  const cpNoon = $('#cpNoon');
  const cpSet = $('#cpSet');
  const cpPresets = $('#cpPresets');
  const cpDate = $('#cpDate');
  const cpPlay = $('#cpPlay');
  const cpTime = $('#cpTime');
  const cpTimeLabel = $('#cpTimeLabel');
  const cpTimeHint = $('#cpTimeHint');
  const cpWeathers = $('#cpWeathers');
  const cpLive = $('#cpLive');
  const cpLiveLabel = $('#cpLiveLabel');
  const cpLiveNote = $('#cpLiveNote');
  const cpPlainNote = $('#cpPlainNote');
  // v7: explore scenes, layer panel, clean mode, dynamic meta
  const exploreLaunch = $('#exploreLaunch');
  const exploreToggle = $('#exploreToggle');
  const explorePillCount = $('#explorePillCount');
  const explorerEl = $('#explorer');
  const explorerClose = $('#explorerClose');
  const sceneList = $('#sceneList');
  const dockScenes = $('#dockScenes');
  const exploreGroupCount = $('#exploreGroupCount');
  const btnLayers = $('#btnLayers');
  const layerPanel = $('#layerPanel');
  const layerScrim = $('#layerScrim');
  const layersClose = $('#layersClose');
  const layerList = $('#layerList');
  const roadLegend = $('#roadLegend');
  const trafficPendingNote = $('#trafficPendingNote');
  const layerReset = $('#layerReset');
  const layerQualityNote = $('#layerQualityNote');
  const uiRestore = $('#uiRestore');
  const bootVer = $('#bootVer');
  const aboutLead = $('#aboutLead');
  const aboutStats = $('#aboutStats');

  /* -------------------------------------------------------------- CONST */
// R2.1 A-02: desktop overview raised (z 300→235, pitch −16.9°→−12.5°) so the true horizon / sky band (~8%) is in frame
// (stars at night, sunset at dusk, no dark top band); mobile keeps its own overview (already has sky).
const OVERVIEW_DESKTOP = { cam: [420, -820, 235], tgt: [40, -130, 60] };
  const OVERVIEW_MOBILE = { cam: [760, -1400, 450], tgt: [30, -145, 66] };
  const AERIAL_DESKTOP = L.overview.aerial;
  const AERIAL_MOBILE = { cam: [960, -1580, 660], tgt: [30, -125, 55] };
  let TILE_TOTAL = 0; /* v7: 由 tileset/validation.json + assets/manifest.json 动态填充（见 loadMeta） */
  const TOUR = { overviewFly: 3.0, fly: 2.6, dwell: 5.0, overviewDwell: 4.0 };
  const TINTS = (L.lightTints || ['#ffd08a']).map((h) => { const c = hexToRgb(h); return c; });
  const DIRS = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  const LIVE_URL = 'https://api.open-meteo.com/v1/forecast?latitude=30.5425&longitude=114.35805&current=weather_code,cloud_cover,precipitation,wind_speed_10m,is_day,temperature_2m&timezone=Asia%2FShanghai&forecast_days=1';
  const WMO = {
    0: ['clear', '晴'], 1: ['clear', '晴间少云'], 2: ['cloudy', '多云'], 3: ['cloudy', '阴'],
    45: ['mist', '雾'], 48: ['mist', '雾凇'],
    51: ['rain', '小毛毛雨'], 53: ['rain', '毛毛雨'], 55: ['rain', '浓毛毛雨'],
    56: ['rain', '冻毛毛雨'], 57: ['rain', '强冻毛毛雨'],
    61: ['rain', '小雨'], 63: ['rain', '中雨'], 65: ['rain', '大雨'], 66: ['rain', '冻雨'], 67: ['rain', '强冻雨'],
    71: ['snow', '小雪'], 73: ['snow', '中雪'], 75: ['snow', '大雪'], 77: ['snow', '米雪'],
    80: ['rain', '阵雨'], 81: ['rain', '中阵雨'], 82: ['rain', '强阵雨'],
    85: ['snow', '阵雪'], 86: ['snow', '强阵雪'],
    95: ['rain', '雷阵雨'], 96: ['rain', '雷阵雨伴冰雹'], 99: ['rain', '强雷暴伴冰雹'],
  };
  const PHASE_LABEL = { day: '白昼', dawn: '晨', dusk: '暮', twilight: '蓝调', night: '夜' };
  const PHASE_BG = {
    day: [0.40, 0.56, 0.74], dawn: [0.32, 0.38, 0.52], dusk: [0.22, 0.22, 0.34], twilight: [0.07, 0.12, 0.21], night: [0.022, 0.04, 0.075],
  };
// R2.1: horizon-haze colour shown below the true horizon (matches .sky-layer bottom).
  // R2.1: exact bottom colours of .sky-layer per phase; also used as .app background (--haze) so any transparent
  // canvas gap below the horizon reveals horizon haze, never the dark --ink.
  const PHASE_HAZE = {
    day: [0.698, 0.776, 0.827], dawn: [0.776, 0.722, 0.667], dusk: [0.839, 0.588, 0.408], twilight: [0.345, 0.376, 0.471], night: [0.063, 0.114, 0.18],
  };
  const WEATHER_HAZE = {
    clear: null, cloudy: [0.42, 0.47, 0.53], mist: [0.58, 0.62, 0.65], rain: [0.17, 0.21, 0.27], snow: [0.30, 0.36, 0.44],
  };
  const WEATHER_TUNE = {
    clear:  { att: 1.00, ibl: 1.00, nightAtt: 1.00, nightIbl: 1.00, fogAdd: 0.0,     bg: null },
    cloudy: { att: 0.56, ibl: 1.06, nightAtt: 0.92, nightIbl: 1.06, fogAdd: 0.00006, bg: [0.25, 0.30, 0.36] },
    mist:   { att: 0.78, ibl: 1.14, nightAtt: 0.95, nightIbl: 1.10, fogAdd: 0.00032, bg: [0.44, 0.49, 0.54] },
    rain:   { att: 0.55, ibl: 0.88, nightAtt: 0.98, nightIbl: 1.10, fogAdd: 0.00026, bg: [0.17, 0.21, 0.27] },
    snow:   { att: 0.70, ibl: 0.96, nightAtt: 0.95, nightIbl: 1.06, fogAdd: 0.00018, bg: [0.15, 0.22, 0.32] },
  };

  function hexToRgb(hex) {
    const s = String(hex).replace('#', '');
    return [parseInt(s.slice(0, 2), 16) / 255, parseInt(s.slice(2, 4), 16) / 255, parseInt(s.slice(4, 6), 16) / 255];
  }

  /* -------------------------------------------------------------- STATE */
  const DEFAULT_LAYERS = Object.freeze({
    heroes: true, ctx: true, traffic: true, forest: true, env: true, boundary: true, markers: false
  });
  const state = {
    entered: false,
    current: -1,
    preset: 'plain',
    weather: 'clear',
    date: '2026-12-15',
    minutes: 720,
    autoTime: false,
    autoTimer: 0,
    live: null,
    liveLoading: false,
    solar: null,
    total: 12,
    env: { cur: null, tgt: null, raf: 0, last: 0 },
    fx: { shadows: false, ao: false, bloom: false, shadowSize: 4096, key: '' },
    lights: { data: null, billboards: null, base: [], count: 0, factor: 0 },
    rain: { active: false, raf: 0, drops: [], splashes: [], w: 0, h: 0, dpr: 1, last: 0, flash: 0, nextFlash: 0, clearTimer: 0, sprite: null },
    snow: { active: false, raf: 0, flakes: [], w: 0, h: 0, dpr: 1, last: 0, sprite: null, clearTimer: 0 },
  water: { ok: false, loading: false, mats: [], prims: [], tris: 0, lakeTris: 0, pondTris: 0, error: null, tick: null, src: 'assets/water/water_overlay',
    v8: { ok: false, loading: false, mat: null, prim: null, tris: 0, verts: 0, bytes: 0, version: '', buildId: '', error: null, src: 'assets/water/water_v8', tick: null, frame: 0 } },
    climateOpen: false,
    quality: 'auto',
    bootTarget: 10,
    bootShown: 0,
    bootReadyShown: false,
    bootFail: null,
    autoEnterTimer: 0,
    tileLoads: 0,
    tileTotal: TILE_TOTAL,
    lastTileLoadAt: 0,
    tilesReady: false,
  tilesFailed: false,
  envLoaded: false,
  tileFailCount: 0,
  tilePoll: 0,
  loadStartAt: 0,
  bootSlow: false,
  retrying: false,
  retryCount: 0,
    tileset: null,
    light: null,
    enuFrame: null,
    enuInv: null,
    enuInvCache: null,
    viewer: null,
    errors: [],
    flyToken: 0,
    lastFocus: null,
    modalOpen: false,
    posterOpen: false,
    dockWasCollapsed: false,
    toastTimer: 0,
    streamSince: 0,
    tour: { active: false, paused: false, idx: 0, phase: 'idle', raf: 0, timer: 0, orbit: null, flyToken: 0, resumePhase: 'fly' },
    pendingLive: false,
    // v7 UI：探索 / 场景 / 图层 / 隐藏界面 / 动态元数据
    scene: null,
    exploreOpen: false,
    layerPanelOpen: false,
    uiHidden: false,
  layers: { ...DEFAULT_LAYERS },
  layersAvailable: { heroes: false, ctx: false, traffic: false, forest: false, env: false, boundary: true, markers: true },
  boundary: { ok: false, loading: false, rings: 0, alt: 1e9, ents: [], fade: 1, wall: null, wallReady: false, detail: 0, proj: 0, dist: 0 },
    layerTiles: {},
    allRootChildren: null,
    markerBlock: null,
    meta: { tiles: 0, tris: 0, bytes: 0, deployBytes: 0, firstScreenBytes: 0, buildings: 0, version: '7.0', heroCount: 0 },
  };

  /* ------------------------------------------------------------ HELPERS */
  function showToast(msg, ms) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), ms || 2600);
  }
  function enuToWorld(x, y, z) {
    return C.Matrix4.multiplyByPoint(state.enuFrame, new C.Cartesian3(x, y, z), new C.Cartesian3());
  }
  function viewToOrientation(view) {
    const dx = view.tgt[0] - view.cam[0];
    const dy = view.tgt[1] - view.cam[1];
    const dz = view.tgt[2] - view.cam[2];
    return { heading: Math.atan2(dx, dy), pitch: Math.atan2(dz, Math.hypot(dx, dy)), roll: 0 };
  }
  function overviewView(aerial) {
    if (isNarrow()) return aerial ? AERIAL_MOBILE : OVERVIEW_MOBILE;
    return aerial ? AERIAL_DESKTOP : OVERVIEW_DESKTOP;
  }
  function landmarkView(i, aerial) {
    const lm = L.landmarks[i];
    let view = { cam: lm.cam.slice(), tgt: lm.tgt.slice() };
    if (aerial) {
      const t = view.tgt, c = view.cam;
      view = { cam: [t[0] + (c[0] - t[0]) * 1.9, t[1] + (c[1] - t[1]) * 1.9, t[2] + (c[2] - t[2]) * 1.9 + 95], tgt: t.slice() };
    }
    if (isNarrow()) {
      const s = aerial ? 1.05 : 1.5;
      const t = view.tgt, c = view.cam;
      view = { cam: [t[0] + (c[0] - t[0]) * s, t[1] + (c[1] - t[1]) * s, t[2] + (c[2] - t[2]) * s + (aerial ? 20 : 10)], tgt: t.slice() };
    }
    return view;
  }
  function currentBaseView(preset) {
    if (state.current < 0) {
      if (state.scene) { const sc = sceneBySlug(state.scene); if (sc) return sceneView(sc, preset === 'aerial'); }
      return overviewView(preset === 'aerial');
    }
    return landmarkView(state.current, preset === 'aerial');
  }
  function stationView(stationIdx) {
    if (stationIdx <= 0) return overviewView(false);
    return landmarkView(stationIdx - 1, false);
  }
  function stationMeta(stationIdx) {
    if (stationIdx <= 0) return { kicker: '序 · 珞珈山', name: '一座山，一片湖，一座校园', no: '00', tag: L.overview.tag, idx: -1 };
    const lm = L.landmarks[stationIdx - 1];
    return { kicker: '探索 ' + lm.no + ' / ' + state.total, name: lm.name, no: lm.no, tag: lm.tag, idx: stationIdx - 1 };
  }
  const CN_NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五'];
  function cnNum(n) { return CN_NUM[n] || String(n); }

  /* ============================================================ SOLAR */
  function todayBeijing() {
    return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  }
  function nowBeijingMinutes() {
    const d = new Date(Date.now() + 8 * 3600 * 1000);
    return d.getUTCHours() * 60 + d.getUTCMinutes();
  }
  function parseHM(s) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim());
    if (!m) return null;
    const h = Number(m[1]), mi = Number(m[2]);
    if (h > 24 || mi > 59) return null;
    return clamp(h * 60 + mi, 0, 1439);
  }
  function fmtHM(min) {
    const m = ((Math.round(min) % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }
  function validDate(s) {
    return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z'));
  }
  // NOAA solar approximation — returns sun altitude / azimuth (deg; az clockwise from north)
  function solarAt(dateStr, minutes) {
    const [Y, M, D] = dateStr.split('-').map(Number);
    const doy = Math.floor((Date.UTC(Y, M - 1, D) - Date.UTC(Y, 0, 1)) / 86400000) + 1;
    const hour = minutes / 60;
    const gamma = 2 * Math.PI / 365 * (doy - 1 + (hour - 12) / 24);
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
    const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
    const tst = hour * 60 + eq + 4 * L.geo.lon - 60 * L.geo.tz;
    const ha = (tst / 4 - 180) * RAD;
    const lat = L.geo.lat * RAD;
    const cosZ = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
    const zenith = Math.acos(clamp(cosZ, -1, 1));
    const alt = 90 - zenith / RAD;
    let az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)) / RAD + 180;
    az = ((az % 360) + 360) % 360;
    return { alt, az, decl };
  }
  function solarDay(dateStr) {
    let rise = null, set = null, noon = null, maxAlt = -99;
    let prev = null;
    for (let m = 0; m < 1440; m += 2) {
      const s = solarAt(dateStr, m).alt;
      if (prev !== null) {
        if (prev < 0 && s >= 0 && rise === null) rise = m - 1;
        if (prev >= 0 && s < 0 && set === null) set = m - 1;
      }
      if (s > maxAlt) { maxAlt = s; noon = m; }
      prev = s;
    }
    return { rise: rise === null ? 0 : rise, set: set === null ? 1439 : set, noon: noon === null ? 720 : noon, maxAlt };
  }
  function azLabel(az) { return DIRS[Math.round((((az % 360) + 360) % 360) / 45) % 8]; }
  function sunDirWorld(az, el, travel) {
    const f = state.enuFrame;
    // Cesium Matrix4 is column-major: col0 = east, col1 = north, col2 = up
    const E = [f[0], f[1], f[2]], N = [f[4], f[5], f[6]], U = [f[8], f[9], f[10]];
    const a = az * RAD, h = el * RAD;
    const e = Math.sin(a) * Math.cos(h), n = Math.cos(a) * Math.cos(h), u = Math.sin(h);
    let x = E[0] * e + N[0] * n + U[0] * u;
    let y = E[1] * e + N[1] * n + U[1] * u;
    let z = E[2] * e + N[2] * n + U[2] * u;
    const len = Math.hypot(x, y, z) || 1;
    x /= len; y /= len; z /= len;
    if (travel) { x = -x; y = -y; z = -z; }
    return [x, y, z];
  }
  function sunColor(alt) {
    const stops = [[-3, [1.0, 0.46, 0.24]], [0, [1.0, 0.52, 0.29]], [4, [1.0, 0.64, 0.39]], [10, [1.0, 0.77, 0.55]], [18, [1.0, 0.88, 0.74]], [28, [1.0, 0.94, 0.86]], [40, [1.0, 0.97, 0.92]]];
    if (alt <= stops[0][0]) return stops[0][1].slice();
    for (let i = 1; i < stops.length; i++) {
      if (alt <= stops[i][0]) {
        const t = (alt - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
        return [lerp(stops[i - 1][1][0], stops[i][1][0], t), lerp(stops[i - 1][1][1], stops[i][1][1], t), lerp(stops[i - 1][1][2], stops[i][1][2], t)];
      }
    }
    return stops[stops.length - 1][1].slice();
  }
  function phaseOf(alt, minutes, weather) {
    if (alt > 16) return 'day';
    if (alt > -1) return minutes < 720 ? 'dawn' : 'dusk';
    if (alt > -12) return 'twilight';
    return 'night';
  }
  function computeEnvTarget() {
    // v5.2 ①「无特效」：固定标准日光（alt +48° / az 165°），不随日期、时间、天气变化；无晨昏、夜灯、雨雪、雾与月色。
    if (state.preset === 'plain') {
      /* v6-plain: softer fill light — no shadows/AO/bloom; higher IBL ambient, lower key, neutral-warm; sun azimuth 190 (S-SSW) lights south/west facades */
      const alt = 48, azSun = 190;
      const dir = sunDirWorld(azSun, alt, true);
      return {
        dir, color: [1.0, 0.97, 0.93], intensity: 5.9, ibl: 1.66, fog: 0, bg: [0.86, 0.89, 0.91], haze: [0.86, 0.89, 0.91],
        lamp: 0, phase: 'day', weather: 'clear', alt, az: azSun, moon: false, day: solarDay(state.date), plain: true,
      };
    }
    const sol = solarAt(state.date, state.minutes);
    const day = solarDay(state.date);
    const alt = sol.alt, azSun = sol.az;
    const w = state.weather;
    const W = WEATHER_TUNE[w] || WEATHER_TUNE.clear;
    const phase = phaseOf(alt, state.minutes, w);
    const moon = alt < -3.5;
    const az = moon ? 166 : azSun;
    const el = moon ? 38 : Math.max(alt, 1.2); // keep low sun slightly lifted for a clean grazing light
    const dir = sunDirWorld(az, el, true); // DirectionalLight.direction = travel direction (verified with shadows)
    let col, intensity, ibl, fog, bg;
    if (!moon) {
      const d = smooth(-3.5, 26, alt);
      col = sunColor(alt);
      intensity = (3.0 + 5.8 * d) * W.att;
      if (alt < 12 && alt > -1) intensity *= 1.85; // golden-hour facades (grazing light)
      ibl = (0.80 + 0.42 * d) * W.ibl;
      if (alt < 12 && alt > -1) ibl += 0.26;
      fog = (0.00013 - 0.00008 * d) + W.fogAdd;
      const pb = PHASE_BG[phase] || PHASE_BG.day;
      bg = [pb[0], pb[1], pb[2]];
    } else {
      const m = smooth(-4, -20, alt);
      col = [0.64, 0.76, 1.0];
      intensity = (1.95 + 0.9 * m) * W.nightAtt;
      ibl = (0.60 + 0.10 * m) * W.nightIbl;
      fog = 0.00013 + W.fogAdd;
      bg = PHASE_BG[phase] ? PHASE_BG[phase].slice() : [0.025, 0.04, 0.075];
    }
    if (w === 'mist') { ibl = Math.max(ibl, 1.30); intensity *= 0.76; fog = Math.max(fog, 0.00046); }
    if (w === 'cloudy') { ibl = Math.max(ibl, 1.14); intensity *= 0.58; fog = Math.max(fog, 0.00018); }
    if (w === 'rain') { ibl = Math.max(ibl, 1.00); intensity *= 0.56; fog = Math.max(fog, 0.00042); }
    if (w === 'snow') { ibl = Math.max(ibl, 1.00); intensity *= 0.70; fog = Math.max(fog, 0.00032); }
    if (W.bg) bg = W.bg.slice();
    let haze = (PHASE_HAZE[phase] || PHASE_HAZE.day).slice();
    if (WEATHER_HAZE[w]) haze = WEATHER_HAZE[w].slice();
    let lamp;
    const l0 = w === 'rain' ? 11 : w === 'snow' ? 9 : (w === 'mist' || w === 'cloudy') ? 6 : 5.5;
    const l1 = w === 'rain' ? -1 : w === 'snow' ? -2 : -3.5;
    lamp = smooth(l0, l1, alt);
    if ((w === 'rain' || w === 'snow') && alt < 6) lamp = Math.max(lamp, 0.62);
    return { dir, color: col, intensity, ibl, fog, bg, haze, lamp, phase, weather: w, alt, az: azSun, moon, day };
  }

  // Surface weather and atmospheric perspective. Use eye-relative coordinates for precision.
  function campusMaterial() {
    const shader = new C.CustomShader({
      uniforms: {
        uSitePads: {type: C.UniformType.FLOAT, value: 0},
        uCampus: {type: C.UniformType.VEC4, value: new C.Cartesian4()},
        uSkyTint: {type: C.UniformType.VEC3, value: new C.Cartesian3()},
        uEyeENU: {type: C.UniformType.VEC3, value: new C.Cartesian3()}
      },
      fragmentShaderText: `
        bool inPad(vec2 xy, vec2 center, vec2 halfSize, float angle) {
          vec2 d = xy-center;
          vec2 a = vec2(cos(angle),sin(angle));
          return all(lessThan(abs(vec2(dot(d,a),dot(d,vec2(-a.y,a.x)))),halfSize));
        }
        // The entrance positions are read from the DSH L2 facade panels.
        // Set the paving on the existing terrain, without adding a second deck.
        void apron(inout czm_modelMaterial material, vec2 p, vec2 center, vec2 limits, float angle, float dist) {
          vec2 axis = vec2(cos(angle),sin(angle));
          vec2 q = vec2(dot(p-center,axis),dot(p-center,vec2(-axis.y,axis.x)));
          vec2 edge = limits-abs(q);
          if (min(edge.x,edge.y)<0.) return;
          float rim = 1.-smoothstep(.24,.33,min(edge.x,edge.y));
          vec2 tile = abs(fract(q/vec2(1.6,.8))-.5);
          float line = smoothstep(.465,.5,max(tile.x,tile.y)) * (1.-smoothstep(26.,68.,dist));
          vec3 stone = vec3(.48,.437,.364)*(1.-.18*rim-.11*line);
          material.diffuse = mix(material.diffuse,stone,smoothstep(0.,.08,min(edge.x,edge.y)));
        }
        void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
          vec3 eye = fsInput.attributes.positionEC;
          vec3 delta = czm_inverseViewRotation * eye;
          vec3 up = vec3(-.355, .785, .508);
          vec3 worldNormal = czm_inverseViewRotation * material.normalEC;
          float exposure = smoothstep(.37,.93,dot(worldNormal,up));
          float dist = length(eye);
          vec3 pos = uEyeENU + vec3(dot(delta,vec3(-.91098516,-.41243914,0.)),dot(delta,vec3(.20959239,-.46294238,.86125222)),dot(delta,up));
          // The school pads are flat DSH assets. Clip the competing ground layer
          // strictly inside their footprints, in metres in the common ENU frame.
          if (material.emissive.b > .001 && material.emissive.r < .00001 && material.emissive.g < .00001) {
            material.emissive = vec3(0.);
            if (uSitePads > .5 && dist < 1250.) {
              if (pos.x > -145. && pos.x < 28. && pos.y < -442. && pos.y > -665. && pos.z > 40.51) {
                // Trim only inside the transformed library base slab. The east
                // return wall closes the cut where the hillside rises above it.
                vec2 v = pos.xy - vec2(-58.,-546.);
                vec2 axis = vec2(.97811,-.20808);
                vec2 q = vec2(dot(v,axis)/.80,dot(v,vec2(-axis.y,axis.x))/.94);
                if ((q.x > -76.95 && q.x < 75.98 && q.y > -82.98 && q.y < 88.96) ||
                    (q.x > -18.96 && q.x < 32.98 && q.y > -97.98 && q.y <= -82.98)) discard;
              }
              // A single material across the overlapping ground survey sheets at the gate.
              if (pos.x > -568. && pos.x < -485. && pos.y > -800. && pos.y < -717. && exposure > .6)
                apron(material,pos.xy,vec2(-534.0,-764.5),vec2(21.0,12.0),-.87965,dist);
              if (pos.x > -164. && pos.x < -66. && pos.y > 148. && pos.y < 197. && exposure > .6)
                apron(material,pos.xy,vec2(-115.1,177.3),vec2(19.,7.7),.1082,dist);
              if (pos.x > -1100. && pos.x < -735. && pos.y > 1390. && pos.y < 1830.) {
                apron(material,pos.xy,vec2(-875.74,1431.0),vec2(13.0,6.4),.04245,dist);
                apron(material,pos.xy,vec2(-985.69,1433.3),vec2(6.2,5.6),.043,dist);
                apron(material,pos.xy,vec2(-1080.4,1418.5),vec2(10.,6.),1.61,dist);
                apron(material,pos.xy,vec2(-975.98,1610.9),vec2(12.,6.5),.038,dist);
                apron(material,pos.xy,vec2(-771.38,1807.2),vec2(12.,6.4),.11,dist);
              } else if (pos.x>0. && pos.x<80. && pos.y< -706. && pos.y> -795.) {
                apron(material,pos.xy,vec2(41.8,-766.1),vec2(11.7,6.2),-.614,dist);
                apron(material,pos.xy,vec2(26.1,-723.3),vec2(6.4,4.6),-.958,dist);
              }
            }
            if (uSitePads > .5 && pos.x > -573. && pos.x < 228. && pos.y > -1250. && pos.y < 403.) {
              vec2 p = pos.xy;
              if (inPad(p,vec2(-525.80,16.62),vec2(41.25,39.48),.03718) ||
                  inPad(p,vec2(-190.70,-895.81),vec2(19.10,24.40),-.36652) ||
                  inPad(p,vec2(-21.91,-1204.10),vec2(35.78,37.95),0.) ||
                  inPad(p,vec2(182.94,-909.09),vec2(27.29,21.86),-.49794) ||
                  inPad(p,vec2(-535.22,372.12),vec2(27.29,21.86),.07767) ||
                  inPad(p,vec2(-106.45,-1102.54),vec2(22.87,18.34),-.00192)) discard;
            }
          }
          if (material.emissive.r>.001 && material.emissive.g>.001 && material.emissive.b<.00001) {
            // Saw cuts in the concrete slab. Filter them when narrower than a pixel.
            vec2 d = pos.xy - vec2(754.1,399.);
            vec2 g = vec2(dot(d,vec2(.9506,-.3104)),dot(d,vec2(.3104,.9506)))/3.5;
            vec2 line = abs(fract(g+.5)-.5);
            vec2 aa = max(fwidth(g),vec2(.001));
            vec2 edge = (1.-smoothstep(vec2(.0),aa+.007,line))*(1.-smoothstep(.012,.06,aa));
            float grain = sin(g.x*11.+g.y*9.)*sin(g.y*13.-g.x*7.);
            material.diffuse *= 1.-exposure*(.26*max(edge.x,edge.y)+.03*grain*(1.-smoothstep(32.,96.,dist)));
            material.emissive = vec3(0.);
          }
          float patches = .5 + .25*sin(pos.x*.71+pos.y*.24) + .25*sin(pos.y*.39-pos.x*.2);
          bool pane = material.emissive.r > .0001 && material.emissive.g < .00001 && material.emissive.b < .00001;
          bool proxy = material.emissive.g > .0001 && material.emissive.r < .00001 && material.emissive.b < .00001;
          // Every context wall has the same facade UVs at all five levels.
          // Each 96-unit range encodes a window style. U counts whole bays,
          // V counts storeys relative to this building's own ground floor.
          vec2 wallUV = fsInput.attributes.texCoord_0;
          if (proxy) {
            material.emissive = vec3(0.);
            pane = wallUV.x > 8. && wallUV.x < 24.;
          }
          if (proxy && wallUV.x > 90.) {
            float family = floor((wallUV.x + .1) / 96.);
            vec2 grid = wallUV - vec2(family * 96.,0.);
            vec2 pixel = max(fwidth(grid)*.56,vec2(.001));
            vec2 offset = fract(grid)-.5;
            vec2 cell = abs(offset);
            vec2 visible = 1.-smoothstep(vec2(.12),vec2(.42),pixel);
            float detail = min(visible.x,visible.y);
            bool curtain = family == 3.;
            vec2 halfSize = curtain ? vec2(.466,.411) : (family == 2. ? vec2(.427,.297) : vec2(.283,.285));
            if (family==4. && offset.y>.15) cell.y += .14*pow(cell.x/.295,2.);
            vec2 opening = 1.-smoothstep(halfSize-pixel,halfSize+pixel,cell);
            opening = mix(2.*halfSize,opening,visible);
            float edge = smoothstep(-pixel.y,pixel.y,grid.y);
            float glazing = opening.x*opening.y*edge;
            float seed = floor(dot(worldNormal,vec3(53.,131.,89.))+.5);
            float variation = fract(sin(dot(floor(grid),vec2(15.91,27.14))+seed)*348.17);
            float bright = 1.+(variation-.5)*.32*detail;
            vec3 tint = (curtain ? vec3(.067,.155,.186) : vec3(.037,.085,.101))*bright;
            // The frame and glass share a single opaque triangle surface.
            if (curtain) {
              float band = mix(.18,smoothstep(.408-pixel.y,.408+pixel.y,cell.y),visible.y);
              vec3 frame = mix(vec3(.32,.399,.405),vec3(.102,.181,.206),band);
              material.diffuse = mix(material.diffuse,frame,edge);
              tint *= 1.+.19*offset.y*detail;
            } else {
              float sharp = 1.-smoothstep(.015,.065,max(pixel.x,pixel.y));
              float bar = (1.-smoothstep(.006,.018,cell.x))*sharp;
              tint = mix(tint,material.diffuse*.68,bar);
              vec2 bevel = 1.-smoothstep(halfSize+.02-pixel,halfSize+.02+pixel,cell);
              float rim = max(0.,bevel.x*bevel.y-glazing)*sharp*edge;
              material.diffuse *= 1.-rim*.36;
            }
            material.diffuse = mix(material.diffuse,tint,glazing);
            material.roughness = mix(material.roughness,.34,glazing);
            float lit = mix(.115,step(.76,variation)*.53,detail);
            material.emissive = vec3(1.,.64,.29)*lit*glazing*uCampus.z;
          } else if (pane) {
            vec3 cell = floor(pos / vec3(4.8,4.8,3.4));
            float occupancy = fract(sin(dot(cell,vec3(11.12,7.17,19.41)))*873.21);
            float light = mix(.025,.6,step(.61,occupancy))*uCampus.z;
            material.emissive = vec3(1.,.64,.29)*light;
            material.roughness = .26;
          } else {
            float wet = exposure*uCampus.x*(.55+.45*patches);
            material.roughness = mix(material.roughness,.25,wet);
            material.diffuse *= 1.-.24*wet;
            float snow = exposure*uCampus.y*(.65+.26*patches);
            material.diffuse = mix(material.diffuse,vec3(.81,.87,.96),snow);
            material.roughness = mix(material.roughness,.98,snow);
          }
          float fog = min(.68,1.-exp(-uCampus.w*max(0.,dist-95.)*(1.-smoothstep(1300.,4500.,uEyeENU.z))));
          material.emissive += material.diffuse * (.07-.06*uCampus.z) * (1.-exposure);
          material.emissive = mix(material.emissive,uSkyTint,fog);
          material.diffuse *= 1.-fog;
        }`
    });
    state.surface = shader;
    updateCampusMaterial(state.env.cur);
    return shader;
  }
  function updateCampusMaterial(v) {
    if (!v || !state.surface) return;
    const plain = state.preset === 'plain';
    const weather = plain ? '' : state.weather;
    const haze = v.haze || v.bg;
    state.surface.setUniform('uSkyTint',new C.Cartesian3(...haze.map(x=>x*x)));
    state.surface.setUniform('uCampus',new C.Cartesian4(
      +(weather==='rain'), +(weather==='snow'), plain ? 0 : v.lamp,
      plain ? 0 : weather==='mist' ? .00072 : weather==='rain' ? .00042 : weather==='snow' ? .00036 : .00009));
  }
  function applyEnvValues(v) {
    if (!state.viewer || !state.light) return;
    try {
      const scene = state.viewer.scene;
      const l = state.light;
      l.direction = new C.Cartesian3(v.dir[0], v.dir[1], v.dir[2]);
      l.color = new C.Color(v.color[0], v.color[1], v.color[2], 1);
      l.intensity = v.intensity;
      scene.light = l;
      if (state.tileset && state.tileset.imageBasedLighting) {
        state.tileset.imageBasedLighting.imageBasedLightingFactor = new C.Cartesian2(v.ibl, v.ibl);
      }
      scene.fog.density = v.fog;
      // R2.1: transparent WebGL canvas so the world-space sky (.sky-layer z0) sits BEHIND 3D geometry.
      const hz = v.haze || v.bg || [0.5, 0.55, 0.6];
      scene.backgroundColor = new C.Color(0, 0, 0, 0);
      scene.globe.baseColor = new C.Color(hz[0], hz[1], hz[2], 1);
      app.style.setProperty('--haze', `rgb(${Math.round(hz[0] * 255)},${Math.round(hz[1] * 255)},${Math.round(hz[2] * 255)})`);
      if (v.lamp > 0.02) loadNightLights();
      updateNightLights(v.lamp);
      updateCampusMaterial(v);
      scene.requestRender();
      applyFxFor(v);
    } catch (e) { /* keep silent during transitions */ }
  }
  function stopEnvLoop() {
    const env = state.env;
    if (env.raf) { cancelAnimationFrame(env.raf); env.raf = 0; }
  }
  function startEnvLoop() {
    const env = state.env;
    if (!state.viewer || env.raf) return;
    env.last = performance.now();
    env.raf = requestAnimationFrame(envTick);
  }
  function envTick(now) {
    const env = state.env;
    env.raf = 0;
    if (!env.cur || !env.tgt) return;
    const dt = Math.min(0.08, Math.max(0.001, (now - env.last) / 1000 || 0.016));
    env.last = now;
    const k = 1 - Math.exp(-dt / 0.82); // ~2.5 s to 95 %
    const a = env.cur, b = env.tgt;
    let maxDiff = 0;
    const mix = (x, y, scale) => { const d = Math.abs(y - x) * (scale || 1); if (d > maxDiff) maxDiff = d; return x + (y - x) * k; };
    a.intensity = mix(a.intensity, b.intensity);
    a.ibl = mix(a.ibl, b.ibl);
    a.fog = mix(a.fog, b.fog, 1200);
    a.lamp = mix(a.lamp, b.lamp);
    for (let i = 0; i < 3; i++) {
      a.color[i] = mix(a.color[i], b.color[i]);
      a.bg[i] = mix(a.bg[i], b.bg[i]);
      a.dir[i] = mix(a.dir[i], b.dir[i], 2);
      if (a.haze && b.haze) a.haze[i] = mix(a.haze[i], b.haze[i]);
    }
    const dl = Math.hypot(a.dir[0], a.dir[1], a.dir[2]) || 1;
    a.dir[0] /= dl; a.dir[1] /= dl; a.dir[2] /= dl;
    a.phase = b.phase; a.weather = b.weather; a.alt = b.alt; a.az = b.az; a.moon = b.moon; a.plain = !!b.plain; /* v6-plain */
    applyEnvValues(a);
    if (maxDiff < 0.012) {
      // snap
      env.cur = cloneEnv(b);
      applyEnvValues(env.cur);
      return;
    }
    env.raf = requestAnimationFrame(envTick);
  }
  function cloneEnv(v) {
    return { dir: v.dir.slice(), color: v.color.slice(), bg: v.bg.slice(), haze: (v.haze || v.bg).slice(), intensity: v.intensity, ibl: v.ibl, fog: v.fog, lamp: v.lamp, phase: v.phase, weather: v.weather, alt: v.alt, az: v.az, moon: v.moon, day: v.day, plain: !!v.plain };
  }
  function applyMomentNow(immediate) {
    const tgt = computeEnvTarget();
    state.env.tgt = tgt;
    state.solar = tgt;
    app.dataset.phase = tgt.phase;
    app.dataset.weather = state.weather;
    app.dataset.theme = state.preset;
    if (state.preset === 'plain') app.dataset.plain = '1'; else delete app.dataset.plain;
    if (immediate || !state.viewer || !state.env.cur) {
      stopEnvLoop();
      state.env.cur = cloneEnv(tgt);
      applyEnvValues(state.env.cur);
    } else {
      startEnvLoop();
    }
    updatePrecip();
    renderClimateUI();
  }

  /* ============================================================ FX / POST */
  // Cesium 1.148 AmbientOcclusion is a composite: the generate stage exposes its uniforms only through
  // `_actualUniforms` (the uniform map reads it every frame). `intensity` (default 3.0) is tuned to 2.0 to
  // soften silhouette halos; the stage may be created lazily, so retry a few times until the uniform exists.
  let aoTuneTimer = 0;
  function tuneAmbientOcclusion(tries) {
    try {
      const ao = state.viewer && state.viewer.scene.postProcessStages.ambientOcclusion;
      const gen = ao && typeof ao.get === 'function' ? ao.get(0) : null;
      const u = gen && gen._actualUniforms;
      if (u && typeof u.intensity === 'number') {
        if (u.intensity !== 2.0) u.intensity = 2.0;
        return true;
      }
    } catch (e) { /* keep Cesium default */ }
    if ((tries || 0) < 10) {
      clearTimeout(aoTuneTimer);
      aoTuneTimer = setTimeout(function () { tuneAmbientOcclusion((tries || 0) + 1); }, 600);
    }
    return false;
  }
  function fxDesired(env) {
    /* v6-plain: no shadows, no SSAO, no bloom */
    if ((env && env.plain) || state.preset === 'plain') return { shadows: false, ao: false, bloom: false, shadowSize: 1024 };
    const narrow = isNarrow();
    const q = state.quality;
    if (q === 'low') return { shadows: false, ao: false, bloom: false, shadowSize: 1024 };
    // keep boot light while tiles stream in: enable shadows/AO/bloom after initial settle
    if (!state.tilesReady && state.tileLoads < 14) return { shadows: false, ao: false, bloom: false, shadowSize: 2048 };
    const shadows = true;
    const shadowSize = narrow || (q === 'auto' && state.autoReduced) ? 1024 : 2048;
    const nightish = env.lamp > 0.5;
    if (nightish) return { shadows: false, ao: false, bloom: false, shadowSize };
    return { shadows, ao: shadowSize > 1024, bloom: false, shadowSize };
  }
  function applyFxFor(env, force) {
    if (!state.viewer) return;
    const want = fxDesired(env);
    const key = (want.shadows ? 's' : '-') + (want.ao ? 'a' : '-') + (want.bloom ? 'b' : '-') + want.shadowSize + state.quality;
    if (!force && key === state.fx.key) return;
    state.fx.key = key;
    const viewer = state.viewer, scene = viewer.scene, ts = state.tileset;
    try {
      viewer.shadows = want.shadows;
      scene.shadows = want.shadows;
      scene.shadowMap.enabled = want.shadows;
      if (want.shadows) {
        scene.shadowMap.softShadows = true;
        scene.shadowMap.size = want.shadowSize;
        // Cesium shader: visibility = max(visibility, darkness) → LARGER value = LIGHTER shadows.
        // 0.55→0.62 lifts noon shadows ~3–4% luminance (oldlib contrast .302→.274) so shaded paving keeps detail;
        // (0.45–0.50 would make shadows darker, not lighter).
        scene.shadowMap.darkness = 0.62;
        scene.shadowMap.fadingEnabled = true;
        scene.shadowMap.normalOffset = true;
        // Fade the last cascade before its texels become visible on the sports fields.
        // Keep soft shadows locally and suppress striping when sunlight grazes a wall.
        scene.shadowMap.maximumDistance = want.shadowSize === 1024 ? 540 : 930;
        const bias = scene.shadowMap._primitiveBias; // bundled Cesium 1.148.1
        if (bias && typeof bias.normalShadingSmooth === 'number' && typeof bias.normalOffsetScale === 'number') {
          bias.normalShadingSmooth = 0.38;
          bias.normalOffsetScale = 0.21;
        }
      }
      if (ts) ts.shadows = want.shadows ? C.ShadowMode.ENABLED : C.ShadowMode.DISABLED;
      if (!want.shadows) { viewer.shadows = false; scene.shadows = false; scene.shadowMap.enabled = false; if (ts) ts.shadows = C.ShadowMode.DISABLED; } /* v6-plain */
      const pp = scene.postProcessStages;
      if (!want.ao && pp.ambientOcclusion) pp.ambientOcclusion.enabled = false;
      if (!want.bloom) { if (pp.bloom) pp.bloom.enabled = false; app.classList.remove('bloom-on'); } /* v6-plain */
      if (pp.ambientOcclusion) {
        // AmbientOcclusion is a composite in Cesium 1.148: `pp.ambientOcclusion.intensity` does not exist
        // (the old line was dead code). The generate stage reads `_actualUniforms` via its uniform map;
        // tune intensity 3.0 → 2.0 there (guarded, falls back to Cesium default) to soften silhouette halos:
        // oldlib AO p99 darkening .208→.147 / max .352→.264, while eaves/columns keep contact shading.
        tuneAmbientOcclusion(0);
        pp.ambientOcclusion.enabled = !!want.ao;
      }
      if (pp.bloom) pp.bloom.enabled = false;
      scene.requestRender();
    } catch (error) { state.errors.push('fx: ' + error.message); }
    state.fx.shadows = want.shadows; state.fx.ao = want.ao && !!want.ao; state.fx.bloom = want.bloom; state.fx.shadowSize = want.shadowSize;
  }
  function resetFx() { state.fx.key = ''; }

  /* ============================================================ NIGHT LIGHTS */
  async function loadNightLights() {
    if (!state.viewer || state.lights.billboards || state.lights.loading) return;
    state.lights.loading = true;
    try {
      const r = await fetch('assets/night_lights.json', { cache: 'force-cache' });
      if (!r.ok) throw new Error('night_lights ' + r.status);
      const data = await r.json();
      const bc = new C.BillboardCollection();
      const base = [];
      const addAll = (arr, isLamp) => {
        for (const e of arr) {
          const [x, y, z, size, alpha, tint] = e;
          const col = TINTS[tint % TINTS.length] || [1, 0.85, 0.6];
          const color = new C.Color(col[0], col[1], col[2], alpha);
          bc.add({
            position: enuToWorld(x, y, z),
            image: 'assets/img/glow.png',
            width: size, height: size, sizeInMeters: true,
            color,
            blendOption: C.BlendOption.ADDITIVE,
            distanceDisplayCondition: new C.DistanceDisplayCondition(0, isLamp ? 4500 : 3200),
          });
          base.push({ r: col[0], g: col[1], b: col[2], a: alpha, lamp: isLamp });
        }
      };
      // Window light is emitted by glazing on the building itself.
      addAll(data.lamps || [], true);
      bc.show = false;
      state.viewer.scene.primitives.add(bc);
      state.lights.data = data;
      state.lights.billboards = bc;
      state.lights.base = base;
      state.lights.count = base.length;
      state.lights.factor = -1;
      if (state.env.cur) updateNightLights(state.env.cur.lamp);
      state.viewer.scene.requestRender();
    } catch (e) { state.errors.push('lights: ' + (e && e.message || e)); }
  }
  function updateNightLights(factor) {
    const LS = state.lights;
    if (!LS.billboards) return;
    const f = clamp(factor, 0, 1);
    if (Math.abs(f - LS.factor) < 0.012) return;
    LS.factor = f;
    const bc = LS.billboards;
    const show = f > 0.02 && state.layers.traffic;
    if (bc.show !== show) bc.show = show;
    if (!show) return;
    for (let i = 0; i < LS.base.length; i++) {
      const b = LS.base[i], bb = bc.get(i);
      const a = b.a * (0.12 + 0.88 * f);
      bb.color = new C.Color(b.r, b.g, b.b, a);
    }
  }

  /* ============================================================ WATER RIPPLE OVERLAY (v5.2 ⑤)
   * 原湖面 / 校内水体保持不动；叠一层很轻的程序化波纹 / 粼光 / 雨圈（Cesium Material fabric）。
   * 几何覆盖环境层的湖面 quad（2 tris）与池/溪（6,801 up-facing tris）。
   * 深度：camera near=1 / far=150000 时 24-bit 深度在 3 km 处约 0.5 m → 湖 overlay 抬 +4.0 m（远观约 1–2 px），
   * 池在 100–400 m 近处，+0.08 m 即可。失败时静默回退（原水面照常、不抛错）。 */
  const WATER_SHADER = [
    // v5.2 ⑤ 静湖微澜：各向同性驻波（无定向平移/无长条水流），碎钻式小高光，慢呼吸；雨=圆形扩散雨圈；雪/晨暮/夜/plain 联动。
    'czm_material czm_getMaterial(czm_materialInput materialInput) {',
    '  czm_material m = czm_getDefaultMaterial(materialInput);',
    '  vec2 p = materialInput.st;',
    '  vec3 W = vec3(p.x * 100.0, p.y * 100.0, uZ);',
    '  float t = uTime * (1.0 - 0.5 * uSnow - 0.18 * uPlain);',
    '  float f = uFreq;',
    '  float rough = 1.0 + 0.35 * uRain;',
    // 6 evenly-spaced directions, standing waves (amplitude breathes in place; no travelling phase / no advection)
    '  vec2 d0 = vec2(1.0, 0.0); vec2 d1 = vec2(0.866, 0.5); vec2 d2 = vec2(0.5, 0.866); vec2 d3 = vec2(0.0, 1.0); vec2 d4 = vec2(-0.5, 0.866); vec2 d5 = vec2(-0.866, 0.5);',
    '  float a0 = cos(t * 0.33) * 0.70; float a1 = cos(t * 0.41 + 1.3) * 0.62; float a2 = cos(t * 0.29 + 2.1) * 0.54;',
    '  float a3 = cos(t * 0.37 + 0.7) * 0.60; float a4 = cos(t * 0.45 + 2.8) * 0.50; float a5 = cos(t * 0.31 + 4.2) * 0.56;',
    '  float k0 = f * 1.00, k1 = f * 0.82, k2 = f * 1.17, k3 = f * 0.93, k4 = f * 1.09, k5 = f * 0.76;',
    '  vec2 q0 = d0 * k0; vec2 q1 = d1 * k1; vec2 q2 = d2 * k2; vec2 q3 = d3 * k3; vec2 q4 = d4 * k4; vec2 q5 = d5 * k5;',
    '  float s0 = sin(dot(p, q0) + 0.4), s1 = sin(dot(p, q1) + 1.7), s2 = sin(dot(p, q2) + 2.6);',
    '  float s3 = sin(dot(p, q3) + 3.3), s4 = sin(dot(p, q4) + 4.1), s5 = sin(dot(p, q5) + 5.2);',
    '  float h = (s0*a0 + s1*a1 + s2*a2 + s3*a3 + s4*a4 + s5*a5) * rough;',
    '  float hx = (cos(dot(p, q0) + 0.4)*a0*q0.x + cos(dot(p, q1) + 1.7)*a1*q1.x + cos(dot(p, q2) + 2.6)*a2*q2.x + cos(dot(p, q3) + 3.3)*a3*q3.x + cos(dot(p, q4) + 4.1)*a4*q4.x + cos(dot(p, q5) + 5.2)*a5*q5.x) * rough;',
    '  float hy = (cos(dot(p, q0) + 0.4)*a0*q0.y + cos(dot(p, q1) + 1.7)*a1*q1.y + cos(dot(p, q2) + 2.6)*a2*q2.y + cos(dot(p, q3) + 3.3)*a3*q3.y + cos(dot(p, q4) + 4.1)*a4*q4.y + cos(dot(p, q5) + 5.2)*a5*q5.y) * rough;',
    '  vec3 N = normalize(vec3(-hx * uSlope, -hy * uSlope, 1.0));',
    '  vec3 V = normalize(uCamENU - W);',
    '  vec3 L = normalize(uSunENU);',
    '  vec3 H = normalize(V + L);',
    '  float spec = pow(max(dot(N, H), 0.0), 46.0);',
    '  float sheen = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);',
    // slow large-area breathing (±~2%), no travelling bands
    '  float breath = 0.5 + 0.5 * sin(t * 0.34 + dot(p, vec2(6.1, 4.7)));',
    // sparse broken glints: two high-frequency 2D products, twinkling slowly (no direction / no streaks)
    '  float g1 = sin(dot(p, vec2(0.93, 0.37)) * f * 1.72 + t * 0.86) * sin(dot(p, vec2(-0.41, 0.91)) * f * 1.36 - t * 0.61);',
    '  float g2 = sin(dot(p, vec2(0.62, -0.78)) * f * 2.10 + t * 1.12) * sin(dot(p, vec2(0.31, 0.95)) * f * 1.58 + t * 0.48);',
    '  float spark = pow(max(g1, 0.0), 11.0) + 0.5 * pow(max(g2, 0.0), 12.0);',
    '  float twinkle = 0.55 + 0.45 * sin(t * 1.25 + dot(p, vec2(17.3, 29.1)));',
    '  float micro = 0.5 + 0.5 * sin(dot(p, d1) * f * 2.6 + dot(p, d4) * f * 2.2 + t * 1.3);',
    '  float rainShim = 0.5 + 0.5 * sin(dot(p, d0) * f * 0.55 + t * 1.3) * sin(dot(p, d1) * f * 0.62 - t * 1.0);',
    '  micro = pow(micro, 6.0);',
    // low-frequency patches: glints appear in soft clusters instead of a uniform grid (isotropic, slow)
    '  float p1 = 0.5 + 0.5 * sin(dot(p, normalize(vec2(0.94, 0.34))) * f * 0.23 + t * 0.31);',
    '  float p2 = 0.5 + 0.5 * sin(dot(p, normalize(vec2(-0.37, 0.93))) * f * 0.19 - t * 0.27);',
    '  float glintMask = 0.2 + 0.8 * smoothstep(0.42, 0.88, 0.62 * p1 + 0.38 * p2);',
    '  vec3 col = vec3(0.72, 0.84, 1.0);',
    '  col = mix(col, vec3(1.0, 0.76, 0.46), uWarm);',
    '  col = mix(col, vec3(0.56, 0.69, 0.95), uNight);',
    '  col = mix(col, vec3(0.80, 0.86, 0.94), uSnow * 0.65);',
    '  col = mix(col, vec3(0.86, 0.88, 0.89), uPlain);',
    '  float dist = length(uCamENU - W);',
    '  float fade = 0.09 + 0.91 * (1.0 - smoothstep(700.0, 3000.0, dist));',
    '  float near = 1.0 - smoothstep(450.0, 1400.0, dist);',
    // rain rings: circular expanding rings on a hash grid (only real water; no streaks)
    '  vec2 rp = p / uRing; vec2 ci = floor(rp); vec2 cf = fract(rp) - 0.5;',
    '  float rn = fract(sin(dot(ci, vec2(12.9898, 78.233))) * 43758.5453);',
    '  float rn2 = fract(sin(dot(ci, vec2(39.346, 11.135))) * 24634.6345);',
    '  float tt = fract(t * 0.62 + rn);',
    '  float ring = smoothstep(0.20, 0.0, abs(length(cf) - tt * (0.26 + 0.16 * rn))) * (1.0 - tt) * step(0.45, rn2);',
    '  ring *= uRain * near;',
    '  float gain = (1.0 - 0.45 * uNight) * (1.0 + 0.12 * uWarm) * (1.0 - 0.15 * uPlain);',
    '  float farDamp = smoothstep(900.0, 2300.0, dist);',
    '  float baseA = 0.010 + 0.026 * breath + 0.030 * sheen + 0.030 * micro * (1.0 - 0.5 * farDamp) + 0.050 * uRain * rainShim + 0.012 * uRain * (1.0 - near);',
    '  float sparkA = spark * glintMask * (0.45 + 0.55 * twinkle) * (1.0 + 0.55 * uRain) * (1.0 - 0.60 * uRain * farDamp);',
    '  float specA = spec * (0.20 + 0.25 * twinkle);',
    '  float a = (baseA + sparkA * 0.85 + specA + ring * 1.7) * uStrength * gain * fade;',
    '  a = clamp(a, 0.0, 0.58);',
    '  vec3 tint = mix(col, vec3(0.88, 0.94, 1.0), clamp(0.08 + 0.50 * spark * glintMask * twinkle + 0.28 * spec, 0.0, 1.0));',
    '  m.diffuse = tint;',
    '  m.alpha = a;',
    '  return m;',
    '}'
  ].join('\n');

  function waterSunENU() {
    const s = state.solar || { alt: 40, az: 165 };
    let az = s.az, alt = s.alt;
    if (state.env.cur && state.env.cur.moon) { az = 166; alt = 38; }
    if (state.preset === 'plain') { az = 165; alt = 48; }
    const a = az * Math.PI / 180, e = alt * Math.PI / 180;
    return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)];
  }

  function updateWaterUniforms(now) {
    const W = state.water;
    if (!W || !W.ok || !W.mats.length) return;
    const t = (typeof now === 'number' ? now : performance.now()) / 1000;
    const plain = state.preset === 'plain' ? 1 : 0;
    const rain = (state.preset !== 'plain' && state.weather === 'rain') ? 1 : 0; /* v6-lod */
    const snow = (state.preset !== 'plain' && state.weather === 'snow') ? 1 : 0;
    const phase = state.solar ? state.solar.phase : 'day';
    const moon = !!(state.env.cur && state.env.cur.moon);
    const night = (!plain && (phase === 'night' || phase === 'twilight' || moon)) ? 1 : 0;
    const warm = (!plain && (phase === 'dusk' || phase === 'dawn')) ? 1 : 0;
    let strength = 1.0;
    if (state.quality === 'low') strength *= 0.6;
    if (isNarrow()) strength *= 0.8;
    if (reducedMotion) strength *= 0.85;
    if (plain) strength *= 0.55;
    let cam = null;
    if (state.enuInv && state.viewer) {
      cam = state.enuInvCache || (state.enuInvCache = new C.Cartesian3());
      C.Matrix4.multiplyByPoint(state.enuInv, state.viewer.camera.positionWC, cam);
    }
    const sun = waterSunENU();
    for (let i = 0; i < W.mats.length; i++) {
      const u = W.mats[i].uniforms;
      if (!u) continue;
      u.uTime = t;
      u.uRain = rain; u.uSnow = snow; u.uNight = night; u.uWarm = warm; u.uPlain = plain; u.uStrength = strength;
      if (cam && u.uCamENU) C.Cartesian3.clone(cam, u.uCamENU);
      if (u.uSunENU) { u.uSunENU.x = sun[0]; u.uSunENU.y = sun[1]; u.uSunENU.z = sun[2]; }
    }
    W.uTime = t; W.uRain = rain; W.uSnow = snow; W.uNight = night; W.uStrength = +strength.toFixed(2);
  }

/* ===== V8 LAKE =====
 * 真实湖面：water_mask 全量低洼湖区（东湖/南湖/西侧湖/北湖等，~7.74 km²）以 earcut 三角网 + 自定义 Cesium fabric shader 绘制。
 * 多频方向波法线（滚动）、菲涅尔天空反射、太阳高光带、碎金、深浅水色、风纹；昼夜/黄昏/雨雪/plain 联动。
 * v9：旧 WaterRipple overlay 已退役；WaterLakeV8 是五个主湖的唯一水面归属，带限波动 + fwidth 屏幕足迹 LOD。 */
const WATER_V8_SHADER = [
  'czm_material czm_getMaterial(czm_materialInput materialInput) {',
  '  czm_material m = czm_getDefaultMaterial(materialInput);',
  '  vec2 P = materialInput.st * 100.0;',
  '  float shore = 1.0 - smoothstep(0.0, .95, texture(uDistanceField,(P+vec2(1900.,2700.))/5120.).r);',
  '  bool xinghu = P.x > -431. && P.x < -340. && P.y > -1463. && P.y < -1406.;',
  '  vec3 W = vec3(P.x, P.y, xinghu ? 35.40 : uZ);',
  '  vec3 V = normalize(uCamENU - W);',
  // viewGrazing is 0 for a plan-view/near-nadir camera and 1 toward the horizon.
  // The mirror/glint fans are only physically wanted at grazing angles; testing
  // V.z directly is robust (window/height independent) unlike an assumed ndv.
  '  float viewGrazing = 1.0 - smoothstep(0.30, 0.62, V.z);',
  '  float t = uTime;',
  '  P += 3.1*vec2(sin(P.y*.049+P.x*.018+t*.12), cos(P.x*.032-P.y*.021-t*.09));',
  '  float calm = mix(1.0, 0.42, uPlain);',
  '  float rough = 1.0 + 0.35 * uRain + 0.12 * uSnow;',
  // v9: band-limited, pixel-footprint-aware wave field (retired the fixed 7-direction stripe field and high-power sparkles)
  '  float px = max(fwidth(P.x), fwidth(P.y));',
  '  float wA = smoothstep(4.0, 10.0, 61.0 / max(px, 0.02));',
  '  float wB = smoothstep(4.0, 10.0, 34.0 / max(px, 0.02));',
  '  float wC = smoothstep(4.0, 10.0, 17.0 / max(px, 0.02));',
  '  vec2 g = vec2(0.0); float h = 0.0;',
  '  { vec2 d = normalize(vec2(0.86, 0.51)); float k = 6.2831853 / 61.0; float ph = dot(P, d) * k + t * 0.34; float a = 0.42 * wA; h += a * sin(ph); g += d * (k * a * cos(ph)); }',
  '  { vec2 d = normalize(vec2(-0.42, 0.91)); float k = 6.2831853 / 34.0; float ph = dot(P, d) * k + t * 0.47 + 1.3; float a = 0.26 * wB; h += a * sin(ph); g += d * (k * a * cos(ph)); }',
  '  { vec2 d = normalize(vec2(0.75, -0.66)); float k = 6.2831853 / 17.0; float ph = dot(P, d) * k + t * 0.61 + 2.1; float a = 0.13 * wC; h += a * sin(ph); g += d * (k * a * cos(ph)); }',
  '  vec2 q = fract(P*.73)-.5;',
  '  float rip = length(q);',
  '  float age = fract(t*1.14+fract(sin(dot(floor(P*.73),vec2(23.1,5.3)))*327.1));',
  '  g += uRain*(1.-smoothstep(.06,.32,px))*.34*q*sin(46.*(rip-.43*age))*(1.-age)*(1.-smoothstep(.28,.48,rip));',
  '  float slope = 0.16 * calm * rough * mix(0.55, 1.0, uStrength) * (1.0 - .60*shore);',
  '  vec3 N = normalize(vec3(-g.x * slope, -g.y * slope, 1.0));',
  '  float ndv = clamp(dot(N, V), 0.0, 1.0);',
  '  float F = 0.018 + 0.982 * pow(1.0 - ndv, 5.0);',
  '  F *= viewGrazing;',
  '  vec3 R = reflect(-V, N);',
  '  float skyT = smoothstep(-0.08, 0.62, R.z);',
  '  vec3 sky = mix(uSkyHor, uSkyZen, skyT);',
  // body color: soft, non-repeating broad luminance drift; no lane-like product stripes
  '  float lanes = 0.5 + 0.22 * sin(P.x * 0.0043 + P.y * 0.0061 + t * 0.025) + 0.16 * sin(P.x * 0.0074 - P.y * 0.0052 - t * 0.019 + 1.3) + 0.12 * sin(length(P) * 0.011 - t * 0.016);',
  '  vec3 body = mix(uDeep, uShallow, clamp(0.20 + 0.22 * lanes + 0.05 * h + .4*shore, 0.0, 1.0));',
  '  if (xinghu) {',
  '    float ripple = sin(dot(P,vec2(.78,1.67))+h*6.)*.018*(1.-smoothstep(.5,1.8,px));',
  '    vec3 pond = mix(vec3(.044,.194,.240),vec3(.185,.426,.403),clamp(.19+.63*shore+h*.108+ripple,0.,1.));',
  '    body = mix(body,pond,(1.-uNight)*.88);',
  '  }',
  '  vec3 col = mix(body, sky, clamp(F * 1.08, 0.0, 0.86));',
  // sun / moon highlight: broad, band-limited lobes only; no pow(...,420) or raster sparkles
  '  vec3 L = normalize(uSunENU);',
  '  vec3 H = normalize(V + L);',
  '  float nh = max(dot(N, H), 0.0);',
  '  float specSharp = pow(nh, 160.0) * 0.55 + pow(nh, 36.0) * 0.12;',
  '  float glint = specSharp * uSpec * mix(0.30, 1.0, uStrength) * (0.45 + 0.55 * ndv);',
  '  glint *= viewGrazing;',
  '  col += vec3(1.0, 0.93, 0.78) * glint;',
  '  col += vec3(0.42, 0.55, 0.62) * uRain * 0.06 * (0.4 + 0.6 * ndv);',
  '  col = mix(col, vec3(dot(col, vec3(0.299, 0.587, 0.114))), 0.22 * uPlain);',
  // rendered through the OPAQUE MaterialAppearance path (single owner, alpha=1).
  // Its opaque lighting multiplies diffuse by scene light, which washed the custom
  // palette out to white.  Carry the already-lit shader colour as emission instead.
  '  m.diffuse = vec3(0.0);',
  '  m.emission = col * 0.95;',
  '  m.specular = 0.0;',
  '  m.alpha = 1.0;',
  '  return m;',
  '}'
].join('\n');

/* water assets are versioned by the manifest buildId and validated before
   any Cesium geometry is built.  A cached/partial/truncated pair can no longer
   masquerade as ok=true.  `cache:'no-cache'` revalidates; a second pass uses
   cache:'reload' so an inconsistent HTTP cache entry cannot poison the scene. */
function parseWaterV8(meta, buf) {
  const L = meta && meta.layout;
  if (!L || !L.pos || !L.idx) throw new Error('water_v8 metadata missing layout');
  const po = Number(L.pos.offset), pc = Number(L.pos.count);
  const io = Number(L.idx.offset), ic = Number(L.idx.count);
  if (![po, pc, io, ic].every(Number.isInteger) || po < 0 || io < 0 || pc <= 0 || ic <= 0 || pc % 3 !== 0 || ic % 3 !== 0) {
    throw new Error('water_v8 invalid layout counts/offsets');
  }
  if (po % 4 !== 0 || io % 4 !== 0 || po + pc * 4 > buf.byteLength || io + ic * 4 > buf.byteLength) {
    throw new Error('water_v8 layout exceeds buffer');
  }
  const n = pc / 3, tcount = ic / 3;
  if (meta.verts != null && Number(meta.verts) !== n) throw new Error('water_v8 meta.verts mismatch');
  if (meta.tris != null && Number(meta.tris) !== tcount) throw new Error('water_v8 meta.tris mismatch');
  if (!meta.version || typeof meta.version !== 'string') throw new Error('water_v8 metadata missing version');
  const pos = new Float32Array(buf, po, pc);
  const idx = new Uint32Array(buf, io, ic);
  for (let i = 0; i < pc; i++) if (!Number.isFinite(pos[i])) throw new Error('water_v8 non-finite position at ' + i);
  for (let i = 0; i < ic; i++) if (idx[i] >= n) throw new Error('water_v8 index out of range at ' + i);
  return { pos: pos, idx: idx, n: n, tcount: tcount, version: meta.version };
}

async function sha256Hex(buf) {
  if (!(window.crypto && window.crypto.subtle)) throw new Error('water_v8 crypto.subtle unavailable');
  const digest = await window.crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}

async function initLakeV8() {
  const W = state.water; const K = W.v8;
  if (!K || K.loading || K.ok || !state.viewer) return;
  K.loading = true;
  try {
    const buildTag = String(state.meta.buildId || state.meta.version || 'dev');
    const versionQuery = '?v=' + encodeURIComponent(buildTag);
    let parsed = null, binBytes = 0, lastErr = null;
    for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
      try {
        const opts = { cache: attempt === 0 ? 'no-cache' : 'reload' };
        const [metaRes, binRes] = await Promise.all([
          fetch(K.src + '.json' + versionQuery, opts),
          fetch(K.src + '.bin' + versionQuery, opts),
        ]);
        if (!metaRes.ok || !binRes.ok) throw new Error('water_v8 ' + metaRes.status + '/' + binRes.status);
        const metaBuf = await metaRes.arrayBuffer();
        const buf = await binRes.arrayBuffer();
        const meta = JSON.parse(new TextDecoder('utf-8').decode(metaBuf));
        const candidate = parseWaterV8(meta, buf);
        // structural validity is not enough.  A well-formed OLD water file
        // served under a new buildId must also be rejected: bind both payloads to
        // the manifest's exact version + SHA-256 hashes + declared counts.
        const expected = state.meta.water;
        if (!expected || !expected.version || !expected.jsonSha256 || !expected.binSha256) {
          throw new Error('water_v8 manifest binding missing');
        }
        const [jsonHash, binHash] = await Promise.all([sha256Hex(metaBuf), sha256Hex(buf)]);
        if (meta.version !== expected.version
            || (expected.verts != null && Number(expected.verts) !== candidate.n)
            || (expected.tris != null && Number(expected.tris) !== candidate.tcount)
            || (expected.binBytes != null && Number(expected.binBytes) !== buf.byteLength)
            || jsonHash.toLowerCase() !== String(expected.jsonSha256).toLowerCase()
            || binHash.toLowerCase() !== String(expected.binSha256).toLowerCase()) {
          throw new Error('water_v8 manifest version/hash mismatch');
        }
        // Commit only after BOTH structural and manifest-binding checks pass;
        // assigning parsed before the hash check would let the loop exit with the
        // rejected asset still truthy after the catch.
        parsed = candidate;
        binBytes = buf.byteLength;
      } catch (e) { lastErr = e; }
    }
    if (!parsed) throw (lastErr || new Error('water_v8 validation failed'));
    const pos = parsed.pos, idx = parsed.idx;
    const frame = state.enuFrame;
    const uN = C.Cartesian3.normalize(new C.Cartesian3(frame[8], frame[9], frame[10]), new C.Cartesian3());
    const n = parsed.n, ecef = new Float64Array(n * 3), st = new Float32Array(n * 2), nrm = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const p = C.Matrix4.multiplyByPoint(frame, new C.Cartesian3(x, y, z), new C.Cartesian3());
      ecef[i * 3] = p.x; ecef[i * 3 + 1] = p.y; ecef[i * 3 + 2] = p.z;
      st[i * 2] = x * 0.01; st[i * 2 + 1] = y * 0.01;
      nrm[i * 3] = uN.x; nrm[i * 3 + 1] = uN.y; nrm[i * 3 + 2] = uN.z;
    }
    const attrs = new C.GeometryAttributes();
    attrs.position = new C.GeometryAttribute({ componentDatatype: C.ComponentDatatype.DOUBLE, componentsPerAttribute: 3, values: ecef });
    attrs.st = new C.GeometryAttribute({ componentDatatype: C.ComponentDatatype.FLOAT, componentsPerAttribute: 2, values: st });
    attrs.normal = new C.GeometryAttribute({ componentDatatype: C.ComponentDatatype.FLOAT, componentsPerAttribute: 3, values: nrm });
    const geom = new C.Geometry({ attributes: attrs, indices: idx, primitiveType: C.PrimitiveType.TRIANGLES, boundingSphere: C.BoundingSphere.fromVertices(ecef) });
    const sun0 = waterSunENU();
    const mat = new C.Material({ fabric: { type: 'WaterLakeV8', source: WATER_V8_SHADER, uniforms: {
      uDistanceField: 'assets/water/shore.png?v=r20',
      uTime: 0, uNight: 0, uWarm: 0, uPlain: 0, uRain: 0, uSnow: 0, uStrength: 1, uSlope: 1, uSpec: 1.1, uAlpha: 1.0, uZ: 20.3,
      uCamENU: new C.Cartesian3(420, -820, 235), uSunENU: C.Cartesian3.fromArray(sun0),
      uSkyZen: new C.Cartesian3(0.16, 0.37, 0.62), uSkyHor: new C.Cartesian3(0.64, 0.80, 0.91),
      uDeep: new C.Cartesian3(0.055, 0.17, 0.25), uShallow: new C.Cartesian3(0.20, 0.42, 0.51),
    } } });
    // Cesium derives Primitive translucency from Material.translucent, not only from
    // the appearance option.  An untyped custom fabric otherwise stays marked
    // translucent: the opaque water then blends with the transparent CSS sky and
    // washes out.  Explicitly mark the validated, alpha=1 sole-owner material opaque.
    mat.translucent = false;
    const prim = new C.Primitive({
      geometryInstances: new C.GeometryInstance({ geometry: geom }),
      // WaterLakeV8 is the sole water surface and env terrain/ground are clipped
      // away underneath it. Render the custom palette as opaque emission (see shader)
      // so no removed ground/background bleeds through and scene lights cannot wash
      // it out. Bridges/roads above water still order correctly via the depth test.
      appearance: new C.MaterialAppearance({ material: mat, translucent: false, closed: false, flat: true, vertexFormat: C.MaterialAppearance.MaterialSupport.TEXTURED.vertexFormat }),
      compressVertices: false, // ST holds signed ENU hectometres, outside normalized UV range.
      asynchronous: false, allowPicking: false, releaseGeometryInstances: false,
    });
    state.viewer.scene.primitives.add(prim);
    prim.show = state.layers.env; K.mat = mat; K.prim = prim; K.tris = parsed.tcount; K.verts = n; K.bytes = binBytes;
    K.version = parsed.version; K.buildId = buildTag; K.ok = true; K.loading = false;
    const inv = state.enuInv || (state.enuInv = C.Matrix4.inverseTransformation(state.enuFrame, new C.Matrix4()));
    const cam = new C.Cartesian3(); const tmpCol = new C.Color();
    K.tick = function (now) {
      const tt = (typeof now === 'number' ? now : performance.now()) / 1000;
      const u = mat.uniforms; if (!u) return;
      const plain = state.preset === 'plain' ? 1 : 0;
      const rain = (state.preset !== 'plain' && state.weather === 'rain') ? 1 : 0;
      const snow = (state.preset !== 'plain' && state.weather === 'snow') ? 1 : 0;
      const phase = state.solar ? state.solar.phase : 'day';
      const moon = !!(state.env.cur && state.env.cur.moon);
      const night = (!plain && (phase === 'night' || phase === 'twilight' || moon)) ? 1 : 0;
      const warm = (!plain && (phase === 'dusk' || phase === 'dawn')) ? 1 : 0;
      const cloudy = (state.weather === 'cloudy' || state.weather === 'mist' || rain || snow) ? 1 : 0;
      u.uTime = plain ? 0 : tt; u.uNight = night; u.uWarm = warm; u.uPlain = plain; u.uRain = rain; u.uSnow = snow;
      u.uStrength = state.quality === 'low' ? 0.55 : 1.0;
      let az = state.solar ? state.solar.az : 165, alt = state.solar ? state.solar.alt : 40;
      const a = az * Math.PI / 180, e = alt * Math.PI / 180;
      u.uSunENU.x = Math.sin(a) * Math.cos(e); u.uSunENU.y = Math.cos(a) * Math.cos(e); u.uSunENU.z = Math.max(0.08, Math.sin(e));
      C.Matrix4.multiplyByPoint(inv, state.viewer.camera.positionWC, cam);
      u.uCamENU.x = cam.x; u.uCamENU.y = cam.y; u.uCamENU.z = cam.z;
      // palette by light phase
      let zen = [0.17, 0.37, 0.62], hor = [0.64, 0.80, 0.91], deep = [0.085, 0.235, 0.345], shal = [0.24, 0.46, 0.55], spec = 1.05;
      if (warm) { zen = [0.19, 0.27, 0.48]; hor = [0.95, 0.66, 0.44]; deep = [0.075, 0.12, 0.18]; shal = [0.36, 0.35, 0.31]; spec = 1.35; }
      if (night) { zen = [0.012, 0.022, 0.050]; hor = [0.035, 0.055, 0.095]; deep = [0.010, 0.024, 0.046]; shal = [0.030, 0.060, 0.092]; spec = 0.40; }
      if (plain) { zen = [0.38, 0.49, 0.60]; hor = [0.72, 0.79, 0.84]; deep = [0.21, 0.33, 0.40]; shal = [0.42, 0.56, 0.62]; spec = 0.18; }
      if (cloudy) { const f = rain ? 0.62 : 0.82; zen = zen.map((v) => v * f); hor = hor.map((v) => v * f); deep = deep.map((v) => v * f); shal = shal.map((v) => v * f); spec *= 0.50; }
      if (night && (rain || snow)) { spec *= 0.6; }
      u.uSkyZen.x = zen[0]; u.uSkyZen.y = zen[1]; u.uSkyZen.z = zen[2];
      u.uSkyHor.x = hor[0]; u.uSkyHor.y = hor[1]; u.uSkyHor.z = hor[2];
      u.uDeep.x = deep[0]; u.uDeep.y = deep[1]; u.uDeep.z = deep[2];
      u.uShallow.x = shal[0]; u.uShallow.y = shal[1]; u.uShallow.z = shal[2];
      u.uSpec = spec;
      K.frame = (K.frame + 1) % 1000000;
    };
    state.viewer.scene.preRender.addEventListener(K.tick);
    K.tick(performance.now());
    state.viewer.scene.requestRender();
  } catch (e) {
    K.loading = false; K.ok = false; K.error = String((e && e.message) || e);
    state.errors.push('water_v8: ' + K.error);
    try { if (K.prim) state.viewer.scene.primitives.remove(K.prim); } catch (e2) {}
    K.prim = null; K.mat = null;
  }
}

/* Campus boundary. The ENU footprint and embedded skirt stay fixed.
 * Scale height continuously per vertex so a long ring reads at multiple distances. */
const BOUNDARY_VERTEX = `
void vertexMain(VertexInput vsInput, inout czm_modelVertexOutput outV) {
  float h = max(0.0, vsInput.attributes.texCoord_1.x);
  float d = length((czm_modelView * vec4(vsInput.attributes.positionMC,1.0)).xyz);
  float rise = clamp(5.6 + 0.022*d, 5.6, 68.0);
  outV.positionMC.y += h * (rise/2.7 - 1.0);
}
`;
const BOUNDARY_FRAGMENT = `
float bdBar(float phase, float width) {
  float aa = max(0.004, fwidth(phase)*0.55);
  float d = abs(fract(phase + 0.5) - 0.5);
  return (1.0 - smoothstep(width-aa, width+aa, d)) * (1.0-smoothstep(0.24,0.48,aa));
}
void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial mat) {
  vec2 uv = fsInput.attributes.texCoord_0;
  vec2 prof = fsInput.attributes.texCoord_1;
  float v = clamp(prof.x/2.7,0.0,1.0);
  float len = max(uv.y,1.0);
  float u = uv.x / len;
  // Integer repeats keep pulses continuous at the join of every closed ring.
  float s = u*max(1.0,floor(len/46.0+0.5));
  float px = max(fwidth(v),0.001);
  float detail = 1.0-smoothstep(0.03,0.12,px);
  float beam = bdBar(s,mix(0.038,0.006,detail));
  float ribs = bdBar(s*5.0,mix(0.068,0.012,detail));
  float fine = bdBar(s*25.0,0.038);
  // Broad fronts survive minification. Close up, read denser travelling chevrons.
  float phaseFar = u*max(1.0,floor(len/205.0+0.5)) - uTime*.36;
  float phaseNear = u*max(1.0,floor(len/38.0+0.5)) - uTime*.39;
  float crest = abs(v-.5)*.085;
  float farBand = fract(-phaseFar-crest+.5)-.5;
  float nearBand = fract(-phaseNear-crest+.5)-.5;
  float head = mix(1.-smoothstep(.009,.050,abs(farBand)),
                   1.-smoothstep(.004,.024,abs(nearBand)),detail)*uScan;
  float halo = mix(exp(-abs(farBand)*9.),exp(-abs(nearBand)*13.),detail)*uScan;
  float glow = mix(smoothstep(-.06,.01,farBand)*(1.-smoothstep(.01,.36,farBand)),
                   smoothstep(-.028,.0,nearBand)*(1.-smoothstep(.0,.31,nearBand)),detail)*uScan;
  float cell = floor(s*25.0+0.5);
  float lift = fract(cell*0.618+uTime*0.54);
  float drop = 1.0-smoothstep(0.01,0.22,abs(v-lift));
  float glint = 0.45 + 0.55*sin(cell*1.31+uTime*1.75);
  float foot = pow(1.0-v,3.0);
  float edge = smoothstep(0.88,1.0,v);
  float led = bdBar(s*50.0,0.14)*(1.0-smoothstep(0.08,0.102,v));
  float ticks = bdBar(s*10.0,0.10)*(1.0-smoothstep(0.0,0.018+px,abs(v-0.927)));
  float scan = fract(v*.85-uTime*.46+.065*sin(s*2.0));
  float sweep = (1.0-smoothstep(.012,.079,abs(scan-.48)))*uScan;
  float d = abs(fract(s+.5)-.5)*5.1 + abs(v-.73);
  float diamond = (1.0-smoothstep(0.009,0.019+px,abs(d-.089)))*detail;
  float hot = max(beam,0.76*ribs) * (0.78+0.22*sweep);
  float bars = max(hot,fine*(.28+.34*drop+.42*foot+.45*glint*drop));
  float trace = 1.0-smoothstep(0.01,0.018+px*.48,min(v,1.0-v));
  float light = clamp(bars + .2*foot + .18*edge + .45*led + .7*ticks + .65*trace
                 + sweep*(.32+.31*ribs) + glow*(.57+.4*bars) + .23*halo,0.0,1.0);
  vec3 ink = mix(vec3(.004,.091,.13),vec3(.007,.21,.33),v);
  vec3 jade = mix(vec3(.015,.84,.53),vec3(.038,.77,1.0),v);
  mat.diffuse = mix(mix(ink,jade,light),vec3(.71,1.0,.97),smoothstep(.66,1.0,light));
  mat.diffuse = mix(mat.diffuse,vec3(.055,.98,.87),halo*.56);
  mat.diffuse = mix(mat.diffuse,vec3(1.0,.80,.29),max(head,diamond));
  mat.alpha = min(.98,.24+.16*foot+.59*light+.10*edge+.57*diamond+.52*head+.33*halo)
              *(1.0-.12*uNight*(1.-head));
  // A continuous vertical readout plus a rising front, visible even on a single bay.
  float track = fract(v - uTime*.52 + .045*sin(s*6.2831853));
  float line = 1.-smoothstep(.008,.034+px*.52,abs(track-.53));
  float tail = smoothstep(.21,.51,track)*(1.-smoothstep(.51,.54,track));
  float liftBand = (line*.93+tail*.36)*uScan;
  float column = mix(1.-smoothstep(.015,.058,abs(farBand)),
                     1.-smoothstep(.012,.052,abs(nearBand)),detail)*uScan;
  float energy = clamp(.77*glow + .52*halo + liftBand + column,0.,1.);
  vec3 neon = mix(vec3(.008,.49,.61),vec3(.12,1.,.85),v);
  mat.diffuse = mix(mat.diffuse,neon,energy*.77);
  mat.diffuse = mix(mat.diffuse,vec3(.73,1.,1.),clamp(liftBand,0.,1.));
  mat.diffuse = mix(mat.diffuse,vec3(1.,.69,.155),max(column,diamond));
  mat.alpha = min(.98,mat.alpha*.88+.55*energy+.2*column);
  mat.specular = vec3(0.0);
}
`;

async function initBoundary() {
  const B = state.boundary;
  if (!B || B.loading || B.ok || !state.viewer) return;
  B.loading = true;
  try {
    const r = await fetch('assets/boundary/campus_boundary_v9.json', { cache: 'force-cache' });
    if (!r.ok) throw new Error('boundary ' + r.status);
    const data = await r.json();
    const viewer = state.viewer;
    const C_TOP = C.Color.fromCssColorString('#D5EBE4');
    const C_SOCKET = C.Color.fromCssColorString('#16383C');
    const C_HALO = C.Color.fromCssColorString('#7FC3BC');
    const C_SUB = C.Color.fromCssColorString('#8CB1B1');
    const subCol = C_SUB.withAlpha(0.34);
    const mkTop = (pts, material) => viewer.entities.add({
      allowPicking: false,
      polyline: {
        positions: pts.map((p) => enuToWorld(p[0], p[1], p[2] + 2.62)),
        width: material === 'outline' ? 2.2 : 5.0,
        arcType: C.ArcType.NONE,
        material: material === 'outline'
          ? new C.PolylineOutlineMaterialProperty({ color: C_TOP.withAlpha(0.95), outlineColor: C_SOCKET.withAlpha(0.84), outlineWidth: 2.0 })
          : new C.PolylineGlowMaterialProperty({ color: C_HALO.withAlpha(0.18), glowPower: 0.22 }),
        clampToGround: false,
      },
    });
    const mkSub = (pts, dashed) => viewer.entities.add({
      allowPicking: false,
      polyline: {
        positions: pts.map((p) => enuToWorld(p[0], p[1], p[2] + 0.10)),
        width: 1.15,
        arcType: C.ArcType.NONE,
        material: dashed
          ? new C.PolylineDashMaterialProperty({ color: subCol, dashLength: 9.0, dashPattern: 0x00FF })
          : new C.ColorMaterialProperty(subCol),
        clampToGround: false,
      },
    });
    B.topOutline = (data.main || []).map((ring) => mkTop(ring.pts, 'outline'));
    B.topHalo = (data.main || []).map((ring) => mkTop(ring.pts, 'halo'));
    B.subDash = (data.sub || []).map((ring) => mkSub(ring.pts, true));
    B.subSolid = (data.sub || []).map((ring) => mkSub(ring.pts, false));
    B.ents = [].concat(B.topOutline, B.topHalo, B.subDash, B.subSolid);
    B.rings = 8;                 // source topology: 3 main union rings + 5 subcampus rings
    B.mainRings = (data.main || []).length;
    B.subChains = (data.sub || []).length;
    B.bands = 0; // vertical columns replace horizontal raster bands
    B.nodes = (data.nodes || []).length;
    B.goldNodes = (data.nodes || []).filter((n) => n.gold).length;
    B.subLane = { internal: true };
    const inv = state.enuInv || (state.enuInv = C.Matrix4.inverseTransformation(state.enuFrame, new C.Matrix4()));
    const tmp = new C.Cartesian3();
    let lastNow = 0, flags = '';
    B.time = 0;
    B.ok = true; B.loading = false;

    function updateBoundaryView(now, force) {
      const on = !!state.layers.boundary;
      C.Matrix4.multiplyByPoint(inv, viewer.camera.positionWC, tmp);
      B.alt = tmp.z;
      const showWall = on && !!B.wall && B.wallReady;
      B.detail = showWall ? 1 : 0;
      B.fade = on ? 1 : 0;
      // Keep a fine ground trace in nadir views, where a vertical surface projects to zero.
      const showFar = on && (!showWall || viewer.camera.pitch < -1.34);
      const key = (showWall ? 'W' : '') + (showFar ? 'F' : '') + (on ? '1' : '0');
      if (key !== flags || force) {
        flags = key;
        if (B.wall) B.wall.show = showWall;
        for (const e of B.topOutline) e.show = showFar;
        for (const e of B.topHalo) e.show = showFar && !showWall;
        for (const e of B.subDash) e.show = showWall;
        for (const e of B.subSolid) e.show = showFar && !showWall;
      }
      if (B.shader) {
        const animate = showWall && wallActive() && !document.hidden;
        let dt = Math.max(0, (now - lastNow) / 1000);
        dt = Math.min(dt,0.2);
        lastNow = now;
        if (animate) B.time += dt;
        B.shader.setUniform('uTime', B.time);

        B.shader.setUniform('uScan', animate ? 1.0 : 0.0);
        const night = state.env.cur && (state.env.cur.phase === 'night' || state.env.cur.phase === 'twilight' || state.env.cur.moon);
        B.shader.setUniform('uNight', night ? 1.0 : 0.0);
      } else { lastNow = now; }
    }
    B.sync = () => updateBoundaryView(performance.now(), true);
    B.tick = updateBoundaryView;
    viewer.scene.preRender.addEventListener((scene, time) => updateBoundaryView(performance.now(), false));
    updateBoundaryView(performance.now(), true);

    // Preferred path: one lightweight wall Model + analytic fragment shader.
    try {
      const shader = new C.CustomShader({
        lightingModel: C.LightingModel.UNLIT,
        translucencyMode: C.CustomShaderTranslucencyMode.TRANSLUCENT,
        uniforms: {
          uTime: { type: C.UniformType.FLOAT, value: 0.0 },

          uScan: { type: C.UniformType.FLOAT, value: 0.0 },
          uNight: { type: C.UniformType.FLOAT, value: 0.0 },
        },
        vertexShaderText: BOUNDARY_VERTEX,
        fragmentShaderText: BOUNDARY_FRAGMENT,
      });
      const wall = await C.Model.fromGltfAsync({
        url: 'assets/boundary/campus_boundary_v9.glb',
        modelMatrix: C.Matrix4.clone(state.enuFrame),
        allowPicking: false,
        enablePickFeatures: false,
        customShader: shader,
      });
      wall.show = false;
      viewer.scene.primitives.add(wall);
      B.wall = wall; B.shader = shader; B.wallReady = true;
      B.wallTris = 13544; B.wallBytes = 543432;
      updateBoundaryView(performance.now(), true);
    } catch (wallErr) {
      B.wall = null; B.shader = null; B.wallReady = false;
      B.wallError = String((wallErr && wallErr.message) || wallErr);
      updateBoundaryView(performance.now(), true);
    }
  } catch (e) {
    B.loading = false; B.ok = false; B.error = String((e && e.message) || e);
  }
}

async function initWaterOverlay() {
    const W = state.water;
    if (!C || !state.viewer || W.loading || W.ok || W.error) return;
    W.loading = true;
    try {
      const [metaRes, binRes] = await Promise.all([
        fetch(W.src + '.json', { cache: 'force-cache' }),
        fetch(W.src + '.bin', { cache: 'force-cache' }),
      ]);
      if (!metaRes.ok || !binRes.ok) throw new Error('water overlay ' + metaRes.status + '/' + binRes.status);
      const meta = await metaRes.json();
      const buf = await binRes.arrayBuffer();
      const L = meta.layout;
      const getA = (k, T) => new T(buf, L[k].offset, L[k].count);
      const lakePos = getA('lakePos', Float32Array), lakeIdx = getA('lakeIdx', Uint32Array);
      const pondPos = getA('pondPos', Float32Array), pondIdx = getA('pondIdx', Uint32Array);
      const frame = state.enuFrame;
      const inv = state.enuInv || (state.enuInv = C.Matrix4.inverseTransformation(frame, new C.Matrix4()));
      const uN = C.Cartesian3.normalize(new C.Cartesian3(frame[8], frame[9], frame[10]), new C.Cartesian3());
      const lakeLift = new Float32Array(lakePos);
      for (let i = 0; i < lakeLift.length; i += 3) lakeLift[i + 2] += 4.0; // depth precision at 1.5–4 km (near=1, far=150000)
      function toECEF(arr) {
        const n = arr.length / 3, out = new Float64Array(n * 3);
        for (let i = 0; i < n; i++) {
          const p = C.Matrix4.multiplyByPoint(frame, new C.Cartesian3(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]), new C.Cartesian3());
          out[i * 3] = p.x; out[i * 3 + 1] = p.y; out[i * 3 + 2] = p.z;
        }
        return out;
      }
      function makeGeometry(pos, idx) {
        const n = pos.length / 3, st = new Float32Array(n * 2), nrm = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { st[i * 2] = pos[i * 3] * 0.01; st[i * 2 + 1] = pos[i * 3 + 1] * 0.01; nrm[i * 3] = uN.x; nrm[i * 3 + 1] = uN.y; nrm[i * 3 + 2] = uN.z; }
        const ecef = toECEF(pos);
        const attrs = new C.GeometryAttributes();
        attrs.position = new C.GeometryAttribute({ componentDatatype: C.ComponentDatatype.DOUBLE, componentsPerAttribute: 3, values: ecef });
        attrs.st = new C.GeometryAttribute({ componentDatatype: C.ComponentDatatype.FLOAT, componentsPerAttribute: 2, values: st });
        attrs.normal = new C.GeometryAttribute({ componentDatatype: C.ComponentDatatype.FLOAT, componentsPerAttribute: 3, values: nrm });
        return new C.Geometry({ attributes: attrs, indices: idx, primitiveType: C.PrimitiveType.TRIANGLES, boundingSphere: C.BoundingSphere.fromVertices(ecef) });
      }
      function makeMaterial(freq, slope, z, strength, ring, cam0, sun0) {
        return new C.Material({ fabric: { type: 'WaterRipple' + Math.round(freq), uniforms: { uTime: 0, uRain: 0, uSnow: 0, uNight: 0, uWarm: 0, uPlain: 0, uStrength: strength, uFreq: freq, uSlope: slope, uZ: z, uRing: ring, uCamENU: cam0, uSunENU: sun0 }, source: WATER_SHADER } });
      }
      const sun0 = waterSunENU();
      const cam0 = new C.Cartesian3(420, -820, 235);
      const lakeMat = makeMaterial(52.0, 0.010, 24.1, 1.0, 0.12, C.Cartesian3.clone(cam0, new C.Cartesian3()), C.Cartesian3.fromArray(sun0));
      const pondMat = makeMaterial(96.0, 0.007, 38.0, 0.23, 0.026, C.Cartesian3.clone(cam0, new C.Cartesian3()), C.Cartesian3.fromArray(sun0));
      const mkPrim = (pos, idx, mat) => new C.Primitive({
        geometryInstances: new C.GeometryInstance({ geometry: makeGeometry(pos, idx) }),
        appearance: new C.MaterialAppearance({ material: mat, translucent: true, closed: false, flat: true, vertexFormat: C.MaterialAppearance.MaterialSupport.TEXTURED.vertexFormat }),
        asynchronous: false, allowPicking: false, releaseGeometryInstances: false,
      });
      const pLake = mkPrim(lakeLift, lakeIdx, lakeMat);
      const pPond = mkPrim(pondPos, pondIdx, pondMat);
      state.viewer.scene.primitives.add(pLake);
      state.viewer.scene.primitives.add(pPond);
      W.mats = [lakeMat, pondMat]; W.prims = [pLake, pPond];
      W.tris = lakeIdx.length / 3 + pondIdx.length / 3;
      W.lakeTris = lakeIdx.length / 3; W.pondTris = pondIdx.length / 3;
      W.ok = true; W.loading = false;
      W.tick = function () { updateWaterUniforms(performance.now()); };
      state.viewer.scene.preRender.addEventListener(W.tick);
      updateWaterUniforms(performance.now());
    } catch (e) {
      W.loading = false; W.ok = false; W.error = String((e && e.message) || e);
      try { if (W.prims && W.prims.length) { for (const p of W.prims) { try { state.viewer.scene.primitives.remove(p); } catch (e2) {} } W.prims = []; W.mats = []; } } catch (e3) {}
    }
  }

  /* ============================================================ SNOWFALL */
  function snowSprite() {
    const S = state.snow;
    if (S.sprite) return S.sprite;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.26, 'rgba(240,247,255,.95)');
    gr.addColorStop(0.52, 'rgba(222,236,255,.48)');
    gr.addColorStop(0.8, 'rgba(210,228,252,.13)');
    gr.addColorStop(1, 'rgba(210,228,252,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    S.sprite = c;
    return c;
  }
  function snowMakeFlakes() {
    const S = state.snow;
    const narrow = isNarrow();
    // v5.2 ④ 更明显的分层飘雪：桌面 ~180 / 移动 ~96；reduced-motion 只减量（0.55×）与降速（0.7×），不再静止。
    const base = narrow ? 100 : 200;
    const count = reducedMotion ? Math.round(base * 0.55) : Math.round(base * clamp(S.w / (narrow ? 390 : 1440), 0.85, 1.55));
    const speedScale = reducedMotion ? 0.7 : 1;
    const flakes = [];
    for (let i = 0; i < count; i++) {
      const bokeh = i < Math.round(count * 0.07);
      const depth = bokeh ? 1 : 0.26 + Math.random() * 0.74;
      // three depth bands: far 14–28, mid 26–50, near 45–85 px/s (bokeh drifts 18–26)
      let vy;
      if (bokeh) vy = 18 + Math.random() * 8;
      else if (depth < 0.42) vy = 15 + Math.random() * 15;
      else if (depth < 0.72) vy = 28 + Math.random() * 26;
      else vy = 48 + Math.random() * 44;
      const r = bokeh ? (2.6 + Math.random() * 1.5) : (0.84 + Math.random() * 1.6) * (0.58 + depth * 1.02);
      flakes.push({
        x: Math.random() * S.w, y: Math.random() * S.h, r, depth,
        vy: vy * speedScale,
        vx: (Math.random() * 2 - 1) * 10 * depth,
        amp: (12 + Math.random() * 26) * (0.55 + 0.45 * depth),
        sw: 0.55 + Math.random() * 1.15, ph: Math.random() * Math.PI * 2,
        a: bokeh ? 0.2 + Math.random() * 0.1 : 0.38 + 0.56 * depth + Math.random() * 0.1,
        sparkle: !bokeh && Math.random() < 0.16,
      });
    }
    S.flakes = flakes;
  }
  function snowDrawFlake(ctx, f, x, y) {
    const S = state.snow;
    ctx.globalAlpha = clamp(f.a, 0, 1);
    if (f.sparkle) {
      ctx.fillStyle = '#f4f8ff';
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.55, f.r * 0.55), 0, 6.2832); ctx.fill();
    } else {
      const size = f.r * 4.3;
      ctx.drawImage(S.sprite || snowSprite(), x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }
  function snowClear() { if (snowCtx && state.snow.w) snowCtx.clearRect(0, 0, state.snow.w, state.snow.h); }
  function snowResize() {
    const S = state.snow;
    if (!snowCanvas || !snowCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    S.dpr = dpr; S.w = Math.max(1, window.innerWidth); S.h = Math.max(1, window.innerHeight);
    snowCanvas.width = Math.round(S.w * dpr); snowCanvas.height = Math.round(S.h * dpr);
    snowCanvas.style.width = S.w + 'px'; snowCanvas.style.height = S.h + 'px';
    snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    snowMakeFlakes();
  }
  function snowTick(now) {
    const S = state.snow;
    /* v6-lod: hard guard */
    if (!S.active || state.weather !== 'snow' || state.preset === 'plain') { S.active = false; S.raf = 0; snowClear(); return; }
    if (document.hidden || now - S.last < (state.quality === 'low' ? 50 : 32)) {
      S.raf = requestAnimationFrame(snowTick); return;
    }
    const dt = Math.min(0.2, Math.max(0.001, (now - S.last) / 1000 || 0.016)); // real-time driven; stays correct at 4–10 fps
    S.last = now;
    const t = now / 1000;
    const wind = 22 + 13 * Math.sin(t * 0.31); // v5.2 ④ stronger gust wind (9–35 px/s)
    snowCtx.clearRect(0, 0, S.w, S.h);
    for (const f of S.flakes) {
      f.y += f.vy * dt;
      f.x += (f.vx + wind * f.depth) * dt;
      if (f.y > S.h + 14) { f.y = -14 - Math.random() * 40; f.x = Math.random() * (S.w + 60) - 30; }
      if (f.x > S.w + 24) f.x = -24; else if (f.x < -24) f.x = S.w + 24;
      const x = f.x + Math.sin(t * f.sw + f.ph) * f.amp;
      snowDrawFlake(snowCtx, f, x, f.y);
    }
    S.raf = requestAnimationFrame(snowTick);
  }
  function updateSnow(active) {
    const S = state.snow;
    if (!snowCanvas || !snowCtx) return;
    if (active) {
      clearTimeout(S.clearTimer);
      if (S.active && S.raf) return;
      if (!S.w || S.w !== window.innerWidth || S.h !== window.innerHeight) snowResize();
      S.active = true;
      S.last = performance.now();
      if (S.raf) cancelAnimationFrame(S.raf);
      S.raf = requestAnimationFrame(snowTick);
    } else {
      /* v6-lod: stop rAF + clear canvas immediately (never leave residual flakes) */
      S.active = false;
      if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
      clearTimeout(S.clearTimer);
      snowClear();
    }
  }

  /* ============================================================ RAINFALL */
  function rainMakeDrops() {
    const R = state.rain;
    const narrow = isNarrow();
    // v5.2 ④ 更明显雨幕：桌面 420 / 移动 200；reduced-motion 只减量（0.5×）与降速（0.72×），闪电关闭，rAF 不停。
    const base = narrow ? 200 : 420;
    const count = reducedMotion ? Math.round(base * 0.5) : Math.round(base * clamp(R.w / (narrow ? 390 : 1440), 0.85, 1.55));
    const speedScale = reducedMotion ? 0.72 : 1;
    const drops = [];
    for (let i = 0; i < count; i++) {
      const depth = 0.35 + Math.random() * 0.65;
      drops.push({
        x: Math.random() * (R.w + 160) - 80,
        y: Math.random() * R.h,
        len: (11 + Math.random() * 22) * (0.6 + depth * 0.7),
        speed: (900 + Math.random() * 700) * (0.72 + depth * 0.46) * speedScale,
        alpha: 0.14 + depth * 0.28 + Math.random() * 0.08,
        w: 0.6 + depth * 0.9,
        depth,
      });
    }
    R.drops = drops;
    R.splashes = [];
  }
  function rainDrawSplash(ctx, s) {
    const p = s.age / s.life;
    const r = s.r0 + (s.r1 - s.r0) * p;
    ctx.globalAlpha = (1 - p) * 0.42 * s.alpha;
    ctx.strokeStyle = 'rgba(206, 224, 246, 1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, r, r * 0.34, 0, 0, 6.2832);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function rainResize() {
    const R = state.rain;
    if (!rainCanvas || !rainCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    R.dpr = dpr; R.w = Math.max(1, window.innerWidth); R.h = Math.max(1, window.innerHeight);
    rainCanvas.width = Math.round(R.w * dpr); rainCanvas.height = Math.round(R.h * dpr);
    rainCanvas.style.width = R.w + 'px'; rainCanvas.style.height = R.h + 'px';
    rainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rainMakeDrops();
  }
  function rainClear() { if (rainCtx && state.rain.w) rainCtx.clearRect(0, 0, state.rain.w, state.rain.h); }
  function rainTick(now) {
    const R = state.rain;
    /* v6-lod: hard guard — never draw rain unless weather is rain and not plain */
    if (!R.active || state.weather !== 'rain' || state.preset === 'plain') { R.active = false; R.raf = 0; rainClear(); return; }
    if (app.dataset.weather !== 'rain') app.dataset.weather = 'rain';
    if (document.hidden || now - R.last < (state.quality === 'low' ? 50 : 32)) {
      R.raf = requestAnimationFrame(rainTick); return;
    }
    const dt = Math.min(0.2, Math.max(0.001, (now - R.last) / 1000 || 0.016)); // real-time driven; stays correct at 4–10 fps
    R.last = now;
    const t = now / 1000;
    const wind = -264 + 30 * Math.sin(t * 0.42); // v5.2 ④ wind drift −294…−234 px/s
    const ctx = rainCtx;
    ctx.clearRect(0, 0, R.w, R.h);
    // rain streaks (3 depth bands)
    for (const d of R.drops) {
      d.y += d.speed * dt;
      d.x += wind * (0.55 + d.depth * 0.55) * dt;
      if (d.y > R.h + 26) { d.y = -30 - Math.random() * 40; d.x = Math.random() * (R.w + 200) - 60; }
      if (d.x < -90) d.x = R.w + 80; else if (d.x > R.w + 90) d.x = -80;
      const slant = -d.len * (0.24 + 0.1 * d.depth);
      ctx.strokeStyle = 'rgba(208, 226, 246, ' + d.alpha.toFixed(3) + ')';
      ctx.lineWidth = d.w;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + slant, d.y + d.len);
      ctx.stroke();
    }
    // occasional lightning
    if (!reducedMotion) {
      if (!R.nextFlash) R.nextFlash = now + 6000 + Math.random() * 7000;
      if (now > R.nextFlash) {
        R.flash = 1;
        R.nextFlash = now + 9000 + Math.random() * 11000;
      }
    }
    if (R.flash > 0.004) {
      ctx.fillStyle = 'rgba(232, 240, 255, ' + (R.flash * 0.30).toFixed(3) + ')';
      ctx.fillRect(0, 0, R.w, R.h);
      R.flash *= Math.exp(-dt * 5.2);
    } else R.flash = 0;
    R.raf = requestAnimationFrame(rainTick);
  }
  function updateRain(active) {
    const R = state.rain;
    if (!rainCanvas || !rainCtx) return;
    if (active) {
      clearTimeout(R.clearTimer);
      if (R.active && R.raf) return;
      if (!R.w || R.w !== window.innerWidth || R.h !== window.innerHeight) rainResize();
      R.active = true;
      R.nextFlash = 0; R.flash = 0;
      R.last = performance.now();
      if (R.raf) cancelAnimationFrame(R.raf);
      R.raf = requestAnimationFrame(rainTick);
    } else {
      /* v6-lod: stop rAF + clear canvas immediately (no 1.25s residual streak window) */
      R.active = false;
      if (R.raf) { cancelAnimationFrame(R.raf); R.raf = 0; }
      clearTimeout(R.clearTimer);
      R.flash = 0; R.splashes = [];
      rainClear();
    }
  }
  /* v6-lod: triple lock for precipitation visibility: JS state + rAF + inline !important DOM + CSS */
  function enforcePrecipDom(rainOn, snowOn) {
    try {
      if (rainCanvas) {
        if (!rainOn) {
          if (state.rain.raf) { cancelAnimationFrame(state.rain.raf); state.rain.raf = 0; }
          state.rain.active = false; state.rain.flash = 0;
          rainClear();
          rainCanvas.style.setProperty('opacity', '0', 'important');
          rainCanvas.style.setProperty('visibility', 'hidden', 'important');
          rainCanvas.setAttribute('aria-hidden', 'true');
        } else {
          rainCanvas.style.removeProperty('opacity');
          rainCanvas.style.removeProperty('visibility');
        }
      }
      if (snowCanvas) {
        if (!snowOn) {
          if (state.snow.raf) { cancelAnimationFrame(state.snow.raf); state.snow.raf = 0; }
          state.snow.active = false;
          snowClear();
          snowCanvas.style.setProperty('opacity', '0', 'important');
          snowCanvas.style.setProperty('visibility', 'hidden', 'important');
          snowCanvas.setAttribute('aria-hidden', 'true');
        } else {
          snowCanvas.style.removeProperty('opacity');
          snowCanvas.style.removeProperty('visibility');
        }
      }
    } catch (e) { /* noop */ }
  }
  function updatePrecip() {
    const plain = state.preset === 'plain';
    const rainOn = !plain && state.weather === 'rain';
    const snowOn = !plain && state.weather === 'snow';
    updateSnow(snowOn);
    updateRain(rainOn);
    enforcePrecipDom(rainOn, snowOn);
  }
  function onVisibilityChange() {
    if (document.hidden) {
      const S = state.snow, R = state.rain;
      if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
      if (R.raf) { cancelAnimationFrame(R.raf); R.raf = 0; }
    } else {
      /* v6-lod: single source of truth on tab return (handles bfcache / stale rAF / stale canvas) */
      updatePrecip();
    }
  }

  /* ============================================================ MOMENTS (preset / time / weather / live) */
  function matchPreset() {
    const p = L.presets.find((x) => !x.plain && x.weather === state.weather && parseHM(x.time) === state.minutes && (!x.date || x.date === state.date));
    return p ? p.id : 'custom';
  }
  function presetById(id) { return L.presets.find((p) => p.id === id); }
  function weatherById(id) { return L.weathers.find((w) => w.id === id); }
  function syncClimateUrl() {
    try {
      const url = new URL(location.href);
      url.searchParams.delete('theme');
      if (state.preset === 'plain') {
        // 无特效：URL 只保留 ?preset=plain（去掉 weather/time/date/theme；保留 hash）
        url.searchParams.delete('weather');
        url.searchParams.delete('time');
        url.searchParams.delete('date');
        url.searchParams.set('preset', 'plain');
      } else {
        url.searchParams.delete('preset');
        const wParam = state.live && state.live.ok ? 'live' : state.weather;
        url.searchParams.set('weather', wParam);
        url.searchParams.set('time', fmtHM(state.minutes));
        if (state.date !== todayBeijing()) url.searchParams.set('date', state.date); else url.searchParams.delete('date');
      }
      const next = url.pathname + (url.search || '') + url.hash;
      const cur = location.pathname + location.search + location.hash;
      if (next !== cur) history.replaceState(null, '', next);
    } catch (e) { /* noop */ }
  }
  function commitMoment(opts) {
    const o = opts || {};
    if (state.autoTime && (o.reason === 'time' || o.reason === 'date')) stopAutoTime();
    applyMomentNow(!!o.immediate);
    if (state.autoReduced && state.quality === 'auto') applyQuality();
    if (o.sync !== false) syncClimateUrl();
    if (o.toast) showToast(o.toast, 2000);
  }
  function applyPreset(id, opts) {
    const o = opts || {};
    const p = presetById(id);
    if (!p) return;
    if (p.plain) {
      stopAutoTime();
      state.preset = 'plain';
      state.weather = 'clear';
      state.live = null;
      state.liveLoading = false;
      state.date = todayBeijing();
      state.minutes = 720;
      commitMoment({ immediate: !!o.immediate, sync: o.sync !== false, toast: o.toast === false ? '' : '无特效 · 标准光照（关闭天气 / 雨雪 / 晨昏 / 夜灯）' });
      return;
    }
    state.preset = p.id;
    state.weather = p.weather;
    state.minutes = parseHM(p.time);
    if (p.date) state.date = p.date;
    state.live = null;
    commitMoment({ immediate: !!o.immediate, sync: o.sync !== false, toast: o.toast === false ? '' : (p.label + ' · ' + p.time + ' · ' + p.desc.split(' · ')[0]) });
    if (state.weather === 'snow' || state.weather === 'rain') { /* canvases handled in applyMomentNow */ }
  }
  function setWeather(id, opts) {
    if (state.preset === 'plain') return false; // 无特效：天气控件锁定
    if (!weatherById(id)) return;
    state.weather = id;
    state.live = null;
    state.preset = matchPreset();
    commitMoment({ immediate: false, sync: true, toast: '天气 · ' + weatherById(id).label });
  }
  function setTime(minutes, opts) {
    if (state.preset === 'plain') return false; // 无特效：时间控件锁定
    state.minutes = clamp(Math.round(minutes), 0, 1439);
    state.live = null;
    state.preset = matchPreset();
    commitMoment({ immediate: false, sync: opts && opts.sync === false ? false : true, reason: 'time' });
  }
  function setDate(dateStr, opts) {
    if (state.preset === 'plain') return false; // 无特效：日期控件锁定
    if (!validDate(dateStr)) return;
    state.date = dateStr;
    state.live = null;
    state.preset = matchPreset();
    commitMoment({ immediate: false, sync: true, reason: 'date' });
  }

  /* ---- auto time flow (1 s ≈ 4 min) ---- */
  function stopAutoTime() {
    if (state.autoTimer) { clearInterval(state.autoTimer); state.autoTimer = 0; }
    state.autoTime = false;
    if (cpPlay) cpPlay.classList.remove('is-playing');
    if (cpPlay) cpPlay.setAttribute('aria-label', '时光流逝');
    if (cpTimeHint) cpTimeHint.textContent = '拖动滑杆：太阳东升西落，阴影随之转动';
  }
  function startAutoTime() {
    if (state.preset === 'plain') return; // 无特效：时光流逝锁定
    if (state.autoTime) return;
    state.autoTime = true;
    cpPlay.classList.add('is-playing');
    cpPlay.setAttribute('aria-label', '暂停时光流逝');
    cpTimeHint.textContent = '时光流逝中 · 1 秒 ≈ 4 分钟';
    state.autoTimer = setInterval(function () {
      let m = state.minutes + 4;
      if (m >= 1440) {
        m -= 1440;
        const [Y, M, D] = state.date.split('-').map(Number);
        const nd = new Date(Date.UTC(Y, M - 1, D + 1));
        state.date = nd.toISOString().slice(0, 10);
      }
      state.minutes = m;
      state.live = null;
      state.preset = matchPreset();
      commitMoment({ immediate: false, sync: true, reason: 'auto' });
    }, 1000);
  }
  function toggleAutoTime() { if (state.preset === 'plain') return; if (state.autoTime) stopAutoTime(); else startAutoTime(); }

  /* ---- live weather (Open-Meteo, opt-in, 3s timeout) ---- */
  function mapWmo(code) { return WMO[code] || ['clear', '晴']; }
  function setLiveNote(text, cls) {
    if (!cpLiveNote) return;
    cpLiveNote.textContent = text;
    cpLiveNote.classList.remove('is-ok', 'is-err');
    if (cls) cpLiveNote.classList.add(cls);
  }
  async function loadLiveWeather(opts) {
    if (state.preset === 'plain') return; // 无特效：实时天气锁定
    const o = opts || {};
    if (state.liveLoading) return;
    state.liveLoading = true;
    cpLive.classList.add('is-loading');
    cpLiveLabel.textContent = '正在获取…';
    cpLiveNote.classList.remove('is-ok', 'is-err');
    cpLiveNote.textContent = '请求 Open-Meteo · 3 秒超时 · 经纬度 30.54°N 114.36°E';
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 3000);
    try {
      const r = await fetch(LIVE_URL, { signal: ctl.signal, cache: 'no-store' });
      clearTimeout(timer);
      if (state.preset === 'plain') { state.liveLoading = false; cpLive.classList.remove('is-loading'); cpLiveLabel.textContent = '实时天气'; return; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const cur = j.current || {};
      const [w, wt] = mapWmo(cur.weather_code);
      const nowD = new Date(Date.now() + 8 * 3600 * 1000);
      const hhmm = pad2(nowD.getUTCHours()) + ':' + pad2(nowD.getUTCMinutes());
      state.live = {
        ok: true, source: 'Open-Meteo', updatedAt: hhmm, weather: w, text: wt, code: cur.weather_code,
        cloud: cur.cloud_cover, precip: cur.precipitation, wind: cur.wind_speed_10m, temp: cur.temperature_2m, isDay: cur.is_day,
      };
      state.date = nowD.toISOString().slice(0, 10);
      state.minutes = nowD.getUTCHours() * 60 + nowD.getUTCMinutes();
      state.weather = w;
      state.preset = 'live';
      state.liveLoading = false;
      cpLive.classList.remove('is-loading');
      cpLiveLabel.textContent = '刷新实时天气';
      commitMoment({ immediate: false, sync: true, toast: '实时天气 · ' + wt + (cur.temperature_2m != null ? ' ' + Math.round(cur.temperature_2m) + '°C' : '') + ' · 更新 ' + hhmm });
      setLiveNote('实时 · Open-Meteo · 更新 ' + hhmm + ' · ' + wt + (cur.temperature_2m != null ? ' ' + cur.temperature_2m + '°C' : '') + ' · 云量 ' + cur.cloud_cover + '% · 风速 ' + cur.wind_speed_10m + ' km/h', 'is-ok');
      renderClimateUI();
    } catch (e) {
      clearTimeout(timer);
      if (state.preset === 'plain') { state.liveLoading = false; cpLive.classList.remove('is-loading'); cpLiveLabel.textContent = '实时天气'; return; }
      const timeout = e && (e.name === 'AbortError' || /abort/i.test(String(e)));
      state.live = { ok: false, error: timeout ? 'timeout' : String(e && e.message || e) };
      state.liveLoading = false;
      cpLive.classList.remove('is-loading');
      cpLiveLabel.textContent = '实时天气';
      setLiveNote((timeout ? '实时天气 3 秒超时' : '实时天气暂不可用') + ' · 已回退手动场景（保持当前天气/时间）', 'is-err');
      showToast('实时天气获取失败 · 已回退手动场景', 2600);
      if (state.preset === 'live') { state.preset = matchPreset(); renderClimateUI(); }
    }
  }

  /* ------------------------------------------------------------ CLIMATE UI */
  function iconForState() {
    const p = presetById(state.preset);
    if (p) return p.icon;
    if (state.preset === 'live') { const w = weatherById(state.weather); return w ? w.icon : 'sun'; }
    const w = weatherById(state.weather);
    if (w && state.weather !== 'clear') return w.icon;
    const ph = state.solar ? state.solar.phase : 'day';
    return ph === 'night' ? 'moon' : ph === 'twilight' ? 'blue' : ph === 'dusk' ? 'dusk' : ph === 'dawn' ? 'mist' : 'sun';
  }
  function climateTitle() {
    const p = presetById(state.preset);
    if (p) return p.label;
    if (state.preset === 'live' && state.live && state.live.ok) return '实时 · ' + state.live.text;
    const ph = state.solar ? state.solar.phase : 'day';
    const w = weatherById(state.weather);
    if (state.weather === 'clear') return PHASE_LABEL[ph] || '白昼';
    return (w ? w.label : '') + ' · ' + (PHASE_LABEL[ph] || '');
  }
  function buildClimateUI() {
    cpPresets.innerHTML = L.presets.map((p) =>
      '<button type="button" class="cp-preset" data-preset="' + p.id + '" title="' + p.desc + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + p.icon + '"/></svg>' +
        '<b>' + p.label + '</b><small>' + (p.chip || p.time) + '</small>' +
      '</button>'
    ).join('');
    cpWeathers.innerHTML = L.weathers.map((w) =>
      '<button type="button" class="cp-weather" data-weather="' + w.id + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + w.icon + '"/></svg><span>' + w.label + '</span>' +
      '</button>'
    ).join('');
    cpPresets.addEventListener('click', (e) => {
      const b = e.target.closest('.cp-preset'); if (!b) return;
      applyPreset(b.dataset.preset);
    });
    cpWeathers.addEventListener('click', (e) => {
      const b = e.target.closest('.cp-weather'); if (!b) return;
      setWeather(b.dataset.weather);
    });
    cpDate.addEventListener('change', () => { if (validDate(cpDate.value)) setDate(cpDate.value); else cpDate.value = state.date; });
    cpTime.addEventListener('input', () => { setTime(Number(cpTime.value), { sync: false }); renderClimateUI(); });
    cpTime.addEventListener('change', () => { syncClimateUrl(); });
    cpPlay.addEventListener('click', toggleAutoTime);
    cpLive.addEventListener('click', () => loadLiveWeather({ auto: false }));
  }
  let lastClimateKey = '';
  function renderClimateUI() {
    if (!state.solar) return;
    const sol = state.solar; const day = sol.day || solarDay(state.date);
    const phase = sol.phase || 'day';
    const icon = iconForState();
    const title = climateTitle();
    const hm = fmtHM(state.minutes);
    const plain = state.preset === 'plain';
    const hmShown = plain ? '标准' : hm;
    if (climateIcoUse) climateIcoUse.setAttribute('href', '#i-' + icon);
    if (cpNowIco) cpNowIco.setAttribute('href', '#i-' + icon);
    const liveOn = !!(state.live && state.live.ok);
    const p = presetById(state.preset);
    const topLabel = p ? p.label : (state.preset === 'live' ? (weatherById(state.weather) || { label: '实时' }).label : (state.weather === 'clear' ? PHASE_LABEL[phase] : (weatherById(state.weather) || { label: '' }).label));
    if (climateLabel.textContent !== topLabel) climateLabel.textContent = topLabel;
    if (climateTime.textContent !== hmShown) climateTime.textContent = hmShown;
    climateLive.hidden = !liveOn;
    btnClimate.setAttribute('aria-label', '天气与时间：' + title + ' ' + hmShown);
    // R2-14: when the sun is below the horizon but the golden-hour lift still uses sunlight, say so explicitly in the UI.
    const lifted = !sol.moon && sol.alt < 0;
    const altTxt = plain ? '固定光位 +48°' : '太阳高度 ' + (sol.alt >= 0 ? '+' : '') + sol.alt.toFixed(0) + '°' + (lifted ? ' · 已落山' : '');
    if (cpAlt.textContent !== altTxt) cpAlt.textContent = altTxt;
    const azTxt = plain ? '方位 165° · 标准' : '方位 ' + Math.round(sol.az) + '° · ' + azLabel(sol.az);
    if (cpAz.textContent !== azTxt) cpAz.textContent = azTxt;
    if (cpTitle.textContent !== title) cpTitle.textContent = title;
    const sub = plain ? '标准光照 · 不随日期 / 时间 / 天气变化' : ('北京时间 · ' + state.date + ' ' + hm + ' · ' + (sol.moon ? '月光' : lifted ? '暮光（艺术化）' : '日光') + (liveOn ? ' · 实时' : ''));
    if (cpSub.textContent !== sub) cpSub.textContent = sub;
    if (sunDot) sunDot.style.left = (state.minutes / 1440 * 100).toFixed(2) + '%';
    if (sunTrackFill) sunTrackFill.style.width = (state.minutes / 1440 * 100).toFixed(2) + '%';
    if (cpRise) cpRise.textContent = fmtHM(day.rise);
    if (cpNoon) cpNoon.textContent = fmtHM(day.noon);
    if (cpSet) cpSet.textContent = fmtHM(day.set);
    if (cpDate && document.activeElement !== cpDate) cpDate.value = state.date;
    if (cpTime && document.activeElement !== cpTime) cpTime.value = String(state.minutes);
    if (cpTimeLabel) cpTimeLabel.textContent = plain ? '标准' : hm;
    $$('.cp-preset', cpPresets).forEach((b) => {
      const on = b.dataset.preset === state.preset;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('.cp-weather', cpWeathers).forEach((b) => {
      const on = b.dataset.weather === state.weather;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.disabled = plain;
      b.setAttribute('aria-disabled', plain ? 'true' : 'false');
    });
    // v5.2 ① 无特效：日期 / 时间 / 时光流逝 / 天气 / 实时天气 控件锁定 + 提示条
    if (cpDate) cpDate.disabled = plain;
    if (cpTime) cpTime.disabled = plain;
    if (cpPlay) { cpPlay.disabled = plain; cpPlay.setAttribute('aria-disabled', plain ? 'true' : 'false'); }
    if (cpLive) { cpLive.disabled = plain; cpLive.setAttribute('aria-disabled', plain ? 'true' : 'false'); }
    if (cpDate) cpDate.setAttribute('aria-disabled', plain ? 'true' : 'false');
    if (cpTime) cpTime.setAttribute('aria-disabled', plain ? 'true' : 'false');
    [cpDate, cpTime, cpPlay, cpTimeLabel, cpWeathers, cpLive].forEach((el) => { if (el && el.closest) { const sec = el.closest('.cp-section'); if (sec) sec.classList.toggle('is-locked', plain); } });
    if (cpPlainNote) cpPlainNote.hidden = !plain;
    if (cpPlay) cpPlay.classList.toggle('is-playing', !!state.autoTime);
    if (cpTimeHint && !state.autoTime) cpTimeHint.textContent = plain ? '无特效模式 · 固定标准日光，时间与天气控件暂不可用' : (lifted ? '太阳已落山：画面为艺术化暮光（暖光略抬升）；再晚转入蓝调' : '拖动滑杆：太阳东升西落，阴影随之转动');
  }
  function openClimate() {
    if (state.climateOpen) return;
    state.climateOpen = true;
    if (state.modalOpen) closeModal();
    if (state.posterOpen) closePoster();
    if (state.layerPanelOpen) closeLayers();
    setExploreOpen(false);
    climateScrim.hidden = false;
    climatePanel.hidden = false;
    btnClimate.setAttribute('aria-expanded', 'true');
    renderClimateUI();
  }
  function closeClimate() {
    if (!state.climateOpen) return;
    state.climateOpen = false;
    climateScrim.hidden = true;
    climatePanel.hidden = true;
    btnClimate.setAttribute('aria-expanded', 'false');
    syncClimateUrl();
  }
  function toggleClimate() { if (state.climateOpen) closeClimate(); else openClimate(); }

  /* ------------------------------------------------------------ QUALITY */
  function qualityParams() {
    const narrow = isNarrow(), low = state.quality === 'low', high = state.quality === 'high';
    const reduced = state.quality === 'auto' && state.autoReduced && state.preset !== 'plain';
    const limit = low ? 920000 : high ? 3700000 : reduced ? 1000000 : narrow ? 1100000 : 2073600;
    const ratio = low ? 0.82 : high ? 1.75 : narrow ? 1.35 : 1;
    const scale = Math.min(window.devicePixelRatio || 1, ratio, Math.sqrt(limit / Math.max(1, window.innerWidth * window.innerHeight)));
    return { scale, sse: low ? 42 : high ? 10 : reduced ? 35 : narrow ? 30 : 28,
      cache: (low || narrow ? 96 : high ? 256 : 160) * 1048576,
      overflow: (low || narrow ? 32 : high ? 96 : 64) * 1048576 };
  }
  function applyQuality() {
    const q = qualityParams();
    if (state.viewer) { try { state.viewer.resolutionScale = q.scale;
      state.viewer.targetFrameRate = state.quality === 'low' ? 30 : 60;
      state.viewer.scene.postProcessStages.fxaa.enabled = true;
      state.viewer.scene.requestRender(); } catch (e) { /* noop */ } }
    if (state.tileset) {
      try {
        state.tileset.maximumScreenSpaceError = q.sse;
        state.tileset.cacheBytes = q.cache;
        state.tileset.maximumCacheOverflowBytes = q.overflow;
      } catch (e) { /* noop */ }
    }
    $$('[data-quality]').forEach((b) => b.classList.toggle('is-active', b.dataset.quality === state.quality));
    if (qualityNote) {
      qualityNote.textContent = state.quality === 'low'
        ? '流畅：降低渲染分辨率与细节精度，并关闭阴影与光效，适合集成显卡与移动网络。'
        : state.quality === 'high'
          ? '高清：提高渲染分辨率、细节精度与阴影质量，保留环境光遮蔽与窗面发光，需要较好的显卡与网络。'
          : '自动：按设备选择分辨率、细节精度与阴影（移动端限制总像素并关闭环境光遮蔽），优先保证流畅。';
    }
    if (layerQualityNote) {
      layerQualityNote.textContent = state.quality === 'low'
        ? '流畅：优先帧率，降低渲染精度并关闭阴影与光效，适合集成显卡与移动网络。'
        : state.quality === 'high'
          ? '高清：优先画质，提高渲染分辨率与阴影质量，需要较好的显卡与网络。'
          : '自动：按设备选择清晰度与流畅度，优先保证流畅。';
    }
    if (state.env.cur) applyFxFor(state.env.cur, true);
  }
  function setQuality(mode, silent) {
    if (!['auto', 'low', 'high'].includes(mode)) return;
    state.quality = mode;
    if (mode === 'auto') state.autoReduced = false;
    try { localStorage.setItem('luojia_quality', mode); } catch (e) { /* noop */ }
    applyQuality();
    if (!silent) showToast('细节与流畅度 · ' + ({ auto: '自动（按设备平衡）', low: '流畅（优先帧率）', high: '高清（优先画质）' })[mode], 2000);
  }

  /* ------------------------------------------------------------ BOOT UI */
  function updateBootProgress() {
    const shown = Math.round(state.bootShown);
    bootPct.textContent = String(shown);
    bootBar.style.width = clamp(shown, 0, 100) + '%';
    bootBarWrap.setAttribute('aria-valuenow', String(shown));
    let status;
    if (state.bootFail) status = '三维场景未能启动';
    else if (state.tilesReady) status = '珞珈山已就绪';
    else if (state.tilesFailed) status = '场景加载中断 · 可重试';
    else if (state.bootSlow) status = '网络较慢 · 正在继续载入…';
    else if (shown < 16) status = '正在唤醒珞珈山…';
    else if (shown < 44) status = '载入地形与建筑…';
    else if (shown < 72) status = '点亮地标与灯火…';
    else status = '整理最后的光…';
    if (bootStatus.textContent !== status) bootStatus.textContent = status;
    let tilesTxt;
    if (state.tilesFailed) tilesTxt = '场景加载中断 · 可重试';
    else if (state.tilesReady) tilesTxt = '场景已就绪 · 可进入';
    else tilesTxt = '正在加载校园…';
    if (bootTiles.textContent !== tilesTxt) bootTiles.textContent = tilesTxt;
  }
  function bootTick() {
    if (state.entered) return;
    const now = performance.now();
    const dt = Math.min(0.5, Math.max(0.016, (now - (state.bootLastT || now - 16)) / 1000));
    state.bootLastT = now;
    const diff = state.bootTarget - state.bootShown;
    if (diff > 0) {
      // time-based smoothing so slow frames never stall the loader
      state.bootShown = Math.min(state.bootTarget, state.bootShown + Math.max(dt * 7, diff * Math.min(0.9, dt * 2.4)));
      if (state.bootTarget >= 100 && state.bootShown > 98.6) state.bootShown = 100;
      updateBootProgress();
    }
    if (state.bootTarget >= 100 && !state.bootReadyShown && state.bootShown >= 100) {
      state.bootReadyShown = true;
      onBootReadyUI();
    }
    requestAnimationFrame(bootTick);
  }
  function onBootReadyUI() {
    bootEnter.hidden = false;
    bootSkip.hidden = true;
    bootHint.textContent = state.tilesFailed ? '场景加载中断 · 可重试后重新载入' : '其余细节随漫游按需载入';
    if (bootError.hidden && state.bootTarget >= 100) {
      if (NO_AUTO_ENTER) return;
      state.autoEnterTimer = setTimeout(() => {
        if (!state.entered && !state.modalOpen && !state.posterOpen && !state.climateOpen) enterApp('auto');
      }, state.tilesFailed ? 3200 : 500);
    }
  }
  function showBootError(err) {
    state.bootFail = String(err && err.message || err);
    state.errors.push('boot: ' + state.bootFail);
    bootError.hidden = false;
    bootErrorBody.textContent = '当前浏览器未能启用 WebGL，或三维引擎未能载入。请更新显卡驱动，或换用最新版 Chrome / Edge / Safari 后再来。';
    bootEnter.hidden = true;
    bootSkip.hidden = true;
    if (bootProgress) bootProgress.style.display = 'none';
    const acts = $('.boot-actions'); if (acts) acts.style.display = 'none';
  }

  /* -------------------------------------------------------------- MARKERS */
  function buildMarkers() {
    markersEl.innerHTML = L.landmarks.map((lm, i) =>
      '<button type="button" class="marker" data-idx="' + i + '" aria-label="' + lm.no + ' ' + lm.name + '">' +
        '<span class="mk-body"><span class="mk-no">' + lm.no + '</span><span class="mk-name">' + lm.name + '</span></span>' +
        '<i class="mk-pin" aria-hidden="true"></i>' +
      '</button>'
    ).join('');
  }
  const scratchTo = C ? new C.Cartesian3() : null;
  let scratchScr = null;
  // R2-05: world-space sky. Sky gradient is confined to the region above the geometric horizon, whose
  // screen fraction follows camera pitch / vertical FOV; sun & moon glows are projected from their world
  // directions (no fixed screen-space highlight). When the horizon is above the viewport (camera pitched
  // down enough that the whole frame is ground) the sky layer is hidden entirely.
  function updateSkyOverlay() {
    if (!state.viewer || !state.solar || !skyLayer) return;
    const cam = state.viewer.camera;
    const frustum = cam.frustum;
    if (!frustum || !frustum.fov) return;
    const aspect = frustum.aspectRatio || (window.innerWidth / Math.max(1, window.innerHeight));
    const tanV = Math.tan(frustum.fovy / 2);
    const tanH = tanV * aspect;
    const pitch = cam.pitch || 0;
    // screen fraction (0 top .. 1 bottom) of the geometric horizon (elevation 0°); negative = above viewport
    let yh = 0.5 * (1 - Math.tan(-pitch) / tanV);
    const plain = state.preset === 'plain';
    const vis = !plain && yh > 0.006;
    app.style.setProperty('--sky-h', (Math.max(0, Math.min(1, yh)) * 100).toFixed(2) + '%');
    app.style.setProperty('--sky-o', vis ? '1' : '0');
    // projected sun / moon glow
    const envCur = state.env.cur;
    const isMoon = envCur ? !!envCur.moon : !!state.solar.moon;
    let bo = 0, bx = 0.5, by = 0;
    if (vis && sunGlow) {
      const az = isMoon ? 166 : state.solar.az;
      const el = isMoon ? 38 : state.solar.alt;
      if (isMoon || el > 0.25) {
        const d = sunDirWorld(az, el, false); // world direction toward sun / moon
        const r = cam.rightWC, u = cam.upWC, f = cam.directionWC;
        const xc = d[0] * r.x + d[1] * r.y + d[2] * r.z;
        const yc = d[0] * u.x + d[1] * u.y + d[2] * u.z;
        const zc = d[0] * f.x + d[1] * f.y + d[2] * f.z;
        if (zc > 0.05) {
          const nx = (xc / zc) / tanH;
          const ny = (yc / zc) / tanV;
          const sx = (nx + 1) / 2, sy = (1 - ny) / 2;
          if (sx > -0.06 && sx < 1.06 && sy > -0.06 && sy < 1.06) {
            bx = sx; by = sy;
            bo = isMoon ? 0.9 : (el < 10 ? 0.85 : 0.58);
          }
        }
      }
    }
    if (sunGlow) {
      sunGlow.classList.toggle('is-moon', isMoon);
      sunGlow.style.left = (bx * 100).toFixed(2) + '%';
      sunGlow.style.top = (by * 100).toFixed(2) + '%';
      sunGlow.style.opacity = bo.toFixed(2);
    }
    if (window.__LUOJIA_WEB__) window.__LUOJIA_WEB__.__sky = { yh: +yh.toFixed(4), vis, plain, isMoon, body: +bo.toFixed(2), bx: +bx.toFixed(3), by: +by.toFixed(3), pitchDeg: +(pitch * 180 / Math.PI).toFixed(2) };
  }
  function updateMarkers() {
    if (!state.layers.markers || !state.layers.heroes) return;
    if (!state.viewer || !state.entered || !C) return;
    if (scratchScr === null) scratchScr = new C.Cartesian2();
    const scene = state.viewer.scene;
    const camera = state.viewer.camera;
    const camPos = camera.positionWC;
    const camDir = camera.directionWC;
    const w = scene.canvas.clientWidth || window.innerWidth;
    const h = scene.canvas.clientHeight || window.innerHeight;
    const hideAll = scene.canvas.style.display === 'none' || !scene.canvas.offsetParent;
    const els = markersEl.children;
    const narrow = isNarrow();
    const activeIdx = state.current;
    const closeMode = activeIdx >= 0;
    // v7：遮挡区随折叠后的探索胶囊 / dock / 图层面板动态收放
    try {
      const mb = state.markerBlock || (state.markerBlock = {});
      mb.dockH = dock && dock.offsetParent !== null ? Math.round(dock.getBoundingClientRect().height) : 0;
      if (explorerEl && state.exploreOpen) { const r = explorerEl.getBoundingClientRect(); mb.explorerBottom = r.bottom; } else mb.explorerBottom = 0;
      if (layerPanel && state.layerPanelOpen) { const r2 = layerPanel.getBoundingClientRect(); mb.layerLeft = r2.left; } else mb.layerLeft = 0;
    } catch (e) { /* noop */ }
    const items = [];
    for (let i = 0; i < L.landmarks.length; i++) {
      const lm = L.landmarks[i];
      const el = els[i];
      if (!el) continue;
      if (hideAll) { el.classList.remove('is-on'); continue; }
      // close-up: label the active building at mid-height (its roof marker would sit above the frame);
      // other markers are hidden while focused so distant sites don't distract.
      const closeAnchor = lm.markerZ - 0.40 * Math.max(8, lm.markerZ - (lm.base_z != null ? lm.base_z : lm.markerZ - 32));
      const anchorZ = closeMode && i === activeIdx ? closeAnchor : lm.markerZ;
      const world = enuToWorld(lm.x, lm.y, anchorZ);
      const to = C.Cartesian3.subtract(world, camPos, scratchTo);
      if (C.Cartesian3.dot(to, camDir) <= 0) { el.classList.remove('is-on'); continue; }
      const scr = scene.cartesianToCanvasCoordinates(world, scratchScr);
      if (!scr || !isFinite(scr.x) || !isFinite(scr.y)) { el.classList.remove('is-on'); continue; }
      let blocked;
      if (narrow) {
        const dockH = state.markerBlock ? state.markerBlock.dockH || 0 : 0;
        blocked = scr.y < 64 || scr.y > h - dockH - 18 || scr.x < 30 || scr.x > w - 30;
      } else {
        const exOpen = !!state.exploreOpen;
        const exBottom = exOpen && state.markerBlock && state.markerBlock.explorerBottom ? state.markerBlock.explorerBottom : 0;
        const lpOpen = !!state.layerPanelOpen;
        const lpLeft = lpOpen && state.markerBlock && state.markerBlock.layerLeft ? state.markerBlock.layerLeft : w;
        blocked = scr.y < 88 || (exOpen && scr.x < 330 && scr.y > 88 && scr.y < exBottom) || (scr.x < 500 && scr.y > h - 256) || (scr.x > w - 252 && scr.y > h - 268) || (lpOpen && scr.x > lpLeft && scr.y < 680);
      }
      const offscreen = !(scr.x > -60 && scr.x < w + 60 && scr.y > 24 && scr.y < h + 20);
      const tooNear = closeMode && i !== activeIdx;
      items.push({ i, el, x: scr.x, y: scr.y, active: i === activeIdx, show: !blocked && !offscreen && !tooNear });
    }
    items.sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0) || a.i - b.i);
    const placed = [];
    const minX = narrow ? 52 : 58, minY = narrow ? 30 : 34;
    for (const it of items) {
      let show = it.show;
      if (show && placed.some((p) => Math.abs(p.x - it.x) < minX && Math.abs(p.y - it.y) < minY)) show = false;
      if (show) {
        placed.push(it);
        it.el.style.transform = 'translate3d(' + it.x.toFixed(1) + 'px,' + it.y.toFixed(1) + 'px,0) translate(-50%,-100%)';
        it.el.classList.add('is-on');
      } else it.el.classList.remove('is-on');
    }
  }

  /* ------------------------------------------------------ V7 UI: META / CLEAN / EXPLORE / LAYERS / SCENES */
  function fmtTris(n) { return n ? (n / 1e6).toFixed(2) + 'M' : ''; }
  function fmtMB(bytes) { return bytes ? (bytes / 1e6).toFixed(bytes >= 1e8 ? 0 : 1) + ' MB' : ''; }
  function fmtInt(n) { return Number(n || 0).toLocaleString('en-US'); }

  async function loadMeta() {
    const out = { tiles: 0, tris: 0, bytes: 0, deployBytes: 0, firstScreenBytes: 0, buildings: 0, version: '', buildId: '', water: null, heroCount: 0 };
    try {
      const [v, m, b] = await Promise.all([
        fetch('tileset/validation.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('assets/manifest.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('tileset/build_info.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      const mt = (m && m.tileset) || {};
      out.tiles = Number((v && v.content_tiles) || mt.contentTiles || (m && m.build && m.build.contentTiles) || 0);
      out.tris = Number((v && v.total_tris) || mt.totalTriangles || mt.totalTris || (b && b.total_tris) || 0);
      out.bytes = Number((v && v.total_bytes) || mt.bytes || (b && b.total_bytes) || 0);
      out.deployBytes = Number((m && (m.deployBytes || (m.totals && m.totals.deployableBytes) || (m.size && m.size.deployableBytes))) || 0);
      out.firstScreenBytes = Number((m && m.firstScreenBytes) || 0);
      out.buildings = Number(mt.contextBuildings || (m && m.contextBuildings) || 0);
      out.version = String((m && (m.version || m.buildId)) || (v && v.version) || (b && b.version) || '7.0');
      out.buildId = String((m && m.buildId) || (b && b.build_id) || (v && v.build_id) || '');
      out.water = m && m.water ? Object.assign({}, m.water) : null;
      out.heroCount = Number(mt.heroCount || 0);
    } catch (e) { /* dynamic numbers simply stay generic */ }
    state.meta = out;
    if (out.tiles) { state.tileTotal = out.tiles; TILE_TOTAL = out.tiles; }
    applyMetaCopy();
    return out;
  }
  function applyMetaCopy() {
    const m = state.meta;
    const nLm = (L.landmarks && L.landmarks.length) || 0;
    const bText = m.buildings ? (fmtInt(m.buildings) + ' 栋周边建筑') : '数千栋建筑';
    if (bootDesc) bootDesc.innerHTML = cnNum(nLm) + '处地标 <i>·</i> ' + bText + ' <i>·</i> 一整座珞珈山<br>此刻，在你的浏览器里醒来。';
    if (bootVer && m.version) bootVer.textContent = 'v' + String(m.version).replace(/^v/i, '');
    if (aboutLead) aboutLead.textContent = '《如果武大，是一个开放世界》把珞珈山搬进了浏览器：' + nLm + ' 处地标、' + (m.buildings ? fmtInt(m.buildings) + ' 栋周边建筑' : '数千栋周边建筑') + '、地形、水体与运动场，在' + (m.tiles ? ' ' + m.tiles + ' 个三维瓦片中' : '三维场景中') + '连成一座可以走进去的校园。';
    if (aboutStats) {
      const parts = [];
      if (m.tiles) parts.push('当前场景 ' + m.tiles + ' 个三维瓦片');
      if (m.tris) parts.push('约 ' + fmtTris(m.tris) + ' 三角面');
      if (m.deployBytes) parts.push('可部署约 ' + fmtMB(m.deployBytes));
      if (m.firstScreenBytes) parts.push('首屏约 ' + fmtMB(m.firstScreenBytes));
      aboutStats.textContent = (parts.length ? parts.join('、') + '（几何压缩传输）；' : '') + '首次载入后可流畅漫游。';
    }
  }

  /* ---- 隐藏界面（H / 面板按钮 / ?ui=clean / 角落「显示界面」恢复） ---- */
  function applyUiHiddenClass() {
    if (app) app.classList.toggle('ui-clean', !!state.uiHidden);
    if (uiRestore) uiRestore.setAttribute('aria-hidden', state.uiHidden ? 'false' : 'true');
  }
  function setUiHidden(hidden, silent) {
    const want = !!hidden;
    if (state.uiHidden === want) { applyUiHiddenClass(); return; }
    state.uiHidden = want;
    if (want) {
      setExploreOpen(false);
      if (state.layerPanelOpen) closeLayers();
      if (state.climateOpen) closeClimate();
    } else if (app) {
      // 恢复时走短过渡（避免基类 .9s + delay 的慢淡入）
      app.classList.add('ui-restoring');
      clearTimeout(state.uiRestoreTimer);
      state.uiRestoreTimer = setTimeout(function () { try { app.classList.remove('ui-restoring'); } catch (e) { /* noop */ } }, 800);
    }
    applyUiHiddenClass();
    if (!silent && state.entered) showToast(want ? '已隐藏界面 · 按 H 恢复' : '已显示界面', 1600);
  }
  function toggleUI(force) { setUiHidden(force == null ? !state.uiHidden : !!force); }

  /* ---- 探索面板（默认折叠；选场景/地标后自动收起） ---- */
  function setExploreOpen(open) {
    const want = !!open && !isNarrow();
    state.exploreOpen = want;
    if (explorerEl) explorerEl.classList.toggle('is-open', want);
    if (exploreToggle) exploreToggle.setAttribute('aria-expanded', want ? 'true' : 'false');
    if (app) app.classList.toggle('explore-open', want);
    if (want) {
      if (state.layerPanelOpen) closeLayers();
      if (state.climateOpen) closeClimate();
    }
  }
  function collapseDockOnPick() {
    if (isNarrow() && dock && !state.tour.active) {
      dock.classList.add('collapsed');
      dockToggle.setAttribute('aria-expanded', 'false');
    }
  }

  /* ---- 场景：#scene-<slug> 深链；只改相机，不改天气/图层 ---- */
  function sceneBySlug(slug) { return (L.scenes || []).find((s) => s.slug === slug) || null; }
  function sceneView(scene, aerial) {
    let view = { cam: scene.cam.slice(), tgt: scene.tgt.slice() };
    if (aerial) {
      const t = view.tgt, c = view.cam;
      view = { cam: [t[0] + (c[0] - t[0]) * 1.8, t[1] + (c[1] - t[1]) * 1.8, t[2] + (c[2] - t[2]) * 1.8 + 90], tgt: t.slice() };
    }
    if (isNarrow()) {
      const s = aerial ? 1.05 : 1.34;
      const t = view.tgt, c = view.cam;
      view = { cam: [t[0] + (c[0] - t[0]) * s, t[1] + (c[1] - t[1]) * s, t[2] + (c[2] - t[2]) * s + (aerial ? 18 : 8)], tgt: t.slice() };
    }
    return view;
  }
  function readHashTarget() {
    let raw = '';
    try { raw = decodeURIComponent((location.hash || '').replace(/^#\/?/, '')); } catch (e) { raw = (location.hash || '').replace(/^#\/?/, ''); }
    if (!raw) return null;
    if (raw.indexOf('scene-') === 0) { const sc = sceneBySlug(raw.slice(6)); return sc ? { type: 'scene', slug: sc.slug } : null; }
    const i = L.landmarks.findIndex((lm) => lm.id === raw);
    return i >= 0 ? { type: 'landmark', idx: i } : null;
  }
  function selectScene(slug, opts) {
    const o = opts || {};
    const sc = sceneBySlug(slug);
    if (!sc) return false;
    if (state.tour.active) stopTour(false, true);
    setExploreOpen(false);
    state.scene = sc.slug;
    state.current = -1;
    state.presetView = 'near';
    collapseDockOnPick();
    renderCurrent({ scrollChip: false });
    updateHash();
    if (o.fly === false) { const v = sceneView(sc, false); setCameraDirect(v.cam, v.tgt); }
    else flyToView(sceneView(sc, false), { duration: o.duration == null ? 2.8 : o.duration });
    return true;
  }

  /* ---- 图层：只切 tileset 根节点（root._children 过滤），不整包重载 ---- */
const LAYER_IDS = ['heroes', 'ctx', 'traffic', 'forest', 'env', 'boundary', 'markers'];
  function layerIdOfTile(t) {
    const ex = (t && t.extras) || {};
    let l = ex.layer || '';
    if (!l) {
      const nm = String((t && t.name) || '').toLowerCase();
      if (nm.indexOf('traffic') >= 0) l = 'traffic';
      else if (nm.indexOf('forest') >= 0) l = 'forest';
      else if (nm.indexOf('ctx') >= 0 || nm.indexOf('context') >= 0) l = 'ctx';
      else if (nm.indexOf('env') >= 0) l = 'env';
      else if (nm.indexOf('hero') >= 0) l = 'hero';
    }
    if (l === 'context') l = 'ctx';
    if (l === 'heroes') l = 'hero';
    return l || null;
  }
  function readLayerPrefs() {
    let fromUrl = false, raw = null;
    try {
      const q = new URLSearchParams(location.search).get('layers');
      if (q != null) { fromUrl = true; raw = q; }
      else {
        const s = localStorage.getItem('luojia_layers_v7');
        if (s) raw = s;
      }
    } catch (e) { /* noop */ }
    if (raw == null) return;
    if (fromUrl) {
      const q = String(raw).trim();
      const on = {};
      if (q === '' || q === 'all') LAYER_IDS.forEach((id) => { on[id] = true; });
      else if (q === 'none') LAYER_IDS.forEach((id) => { on[id] = false; });
      else q.split(',').forEach((s) => { const id = s.trim(); if (LAYER_IDS.indexOf(id) >= 0) on[id] = true; });
      LAYER_IDS.forEach((id) => { state.layers[id] = !!on[id]; });
    } else {
      try {
        const o = JSON.parse(raw) || {};
        LAYER_IDS.forEach((id) => { if (typeof o[id] === 'boolean') state.layers[id] = o[id]; });
      } catch (e) { /* noop */ }
    }
  }
  function saveLayerPrefs() {
    try { localStorage.setItem('luojia_layers_v7', JSON.stringify(state.layers)); } catch (e) { /* noop */ }
  }
  function syncLayersUrl() {
    try {
      const u = new URL(location.href);
      const vis = LAYER_IDS.filter((id) => state.layers[id]);
      if (LAYER_IDS.every(id => state.layers[id] === DEFAULT_LAYERS[id])) u.searchParams.delete('layers');
      else if (vis.length === LAYER_IDS.length) u.searchParams.set('layers', 'all');
      else u.searchParams.set('layers', vis.length ? vis.join(',') : 'none');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) { /* noop */ }
  }
  function buildLayerUI() {
    if (layerList) {
      layerList.innerHTML = (L.layers || []).map((d) =>
        '<div class="layer-row" data-layer="' + d.id + '">' +
          '<button type="button" class="layer-switch" role="switch" aria-checked="true" aria-label="' + d.name + '" data-layer="' + d.id + '"><span class="ls-knob"></span></button>' +
          '<div class="layer-text"><span class="layer-name">' + d.name + '</span><span class="layer-desc">' + (d.desc || '') + '</span></div>' +
          '<span class="layer-status" data-status="' + d.id + '">已显示</span>' +
        '</div>'
      ).join('');
    }
    if (roadLegend && L.roadsLegend) {
      roadLegend.innerHTML = L.roadsLegend.map((r) =>
        '<li><i class="swatch sw-' + r.style + '" style="--c:' + r.color + '" aria-hidden="true"></i><span>' + r.label + '</span></li>'
      ).join('');
    }
  }
  function layerStatusText(id, ok) {
    if (id === 'markers') return state.layers.markers ? '已显示' : '已隐藏';
    if (!ok) return id === 'traffic' ? '待加载' : (state.tileset ? '待加载' : '加载中');
    return state.layers[id] ? '已显示' : '已隐藏';
  }
  function renderLayerPanel() {
    syncWallControls();
    if (!layerList) return;
    const avail = state.layersAvailable || {};
    $$('.layer-row', layerList).forEach((row) => {
      const id = row.dataset.layer;
      const ok = id === 'markers' ? true : !!avail[id];
      const on = ok && !!state.layers[id];
      row.classList.toggle('is-on', on);
      row.classList.toggle('is-off', ok && !on);
      row.classList.toggle('is-pending', !ok);
      const sw = $('.layer-switch', row);
      if (sw) {
        sw.setAttribute('aria-checked', on ? 'true' : 'false');
        sw.disabled = !ok;
        sw.setAttribute('aria-disabled', ok ? 'false' : 'true');
        sw.title = ok ? '' : (id === 'traffic' ? '道路与桥隧数据接入中' : '正在加载');
      }
      const st = $('.layer-status', row);
      if (st) {
        const txt = layerStatusText(id, ok);
        if (st.textContent !== txt) st.textContent = txt;
        st.classList.toggle('is-pending', !ok);
      }
    });
    if (trafficPendingNote) trafficPendingNote.hidden = !!avail.traffic;
    if (btnLayers) btnLayers.classList.toggle('has-pending', !avail.traffic);
  }
  // R20: let Cesium select a complete low-bandwidth view before traversing
  // finer levels. A low camera can be inside an ancestor's volume (infinite
  // SSE), so an initial SSE override alone would not guarantee this.
  function holdOverview(ts) {
    const roots = ts.root.children;
    if (!roots.length || !roots.every(t => t.extras?.lod === 'world')) return;
    const saved = roots.map(t => [t, t.children.splice(0)]);
    state.releaseOverview = function () {
      if (state.tileset !== ts) return;
      for (const [tile, children] of saved) tile.children.push(...children);
      state.releaseOverview = null;
      initBoundary();
      applyLayers();
      state.viewer.scene.requestRender();
    };
  }
  function detectLayers() {
    const ts = state.tileset;
    const root = ts && ts.root;
    const children = root && root.children ? Array.from(root.children) : [];
    if (children.length) state.allRootChildren = children;
  const avail = { heroes: false, ctx: false, traffic: false, forest: false, env: false, boundary: true, markers: true };
    const all = state.allRootChildren || children;
    for (const t of all) {
      const l = layerIdOfTile(t);
      if (l === 'hero' || l === 'heroes') avail.heroes = true;
      else if (l === 'ctx' || l === 'traffic' || l === 'forest' || l === 'env') avail[l] = true;
    }
    state.layersAvailable = avail;
    applyLayers();
  }
  function applyLayers() {
    const ts = state.tileset;
    const root = ts && ts.root;
    if (root && state.allRootChildren && state.allRootChildren.length) {
      const keep = state.allRootChildren.filter((t) => {
        const l = layerIdOfTile(t);
        if (state.releaseOverview && state.layers.env && (l === 'traffic' || l === 'forest')) return false;
        if (l === 'hero') return !!state.layers.heroes;
        if (l === 'ctx' || l === 'traffic' || l === 'forest' || l === 'env') return !!state.layers[l];
        return true;
      });
      try {
        if (root._children && Array.isArray(root._children)) {
          const same = root._children.length === keep.length && keep.every((t, i) => root._children[i] === t);
          if (!same) root._children = keep.slice();
        } else if (root.children && root.children.length !== keep.length) {
          root.children = keep.slice();
        }
      } catch (e) { /* keep layer state; tiles remain as-is */ }
    }
    if (markersEl) {
      const hide = !state.layers.markers || !state.layers.heroes;
      markersEl.classList.toggle('is-off', hide);
      if (hide) for (const el of markersEl.children) el.classList.remove('is-on');
    }
    if (state.surface) state.surface.setUniform('uSitePads',state.layers.heroes && state.tilesReady ? 1 : 0);
    if (state.water.v8.prim) state.water.v8.prim.show = state.layers.env;
    if (state.lights.billboards) state.lights.billboards.show = state.layers.traffic && state.lights.factor > 0.02;
    if (state.viewer) state.viewer.scene.requestRender();
  if (state.boundary && state.boundary.sync) state.boundary.sync();
  renderLayerPanel();
}
  function setLayer(id, on, opts) {
    const o = opts || {};
    if (LAYER_IDS.indexOf(id) < 0) return false;
    const ok = id === 'markers' ? true : !!state.layersAvailable[id];
    state.layers[id] = !!on;
    if (ok) applyLayers();
    else renderLayerPanel();
    saveLayerPrefs();
    syncLayersUrl();
    if (!o.silent && ok) {
      const def = (L.layers || []).find((x) => x.id === id);
      showToast((on ? '已显示 · ' : '已隐藏 · ') + (def ? def.name : id), 1600);
    }
    return ok;
  }
  function resetLayers() {
    Object.assign(state.layers, DEFAULT_LAYERS);
    selectWallMode('system');
    applyLayers();
    saveLayerPrefs();
    syncLayersUrl();
    showToast('已恢复默认图层', 1600);
  }
  function openLayers() {
    if (!layerPanel) return;
    if (state.climateOpen) closeClimate();
    setExploreOpen(false);
    state.layerPanelOpen = true;
    layerPanel.hidden = false;
    if (layerScrim) layerScrim.hidden = false;
    if (btnLayers) btnLayers.setAttribute('aria-expanded', 'true');
    renderLayerPanel();
  }
  function closeLayers() {
    if (!state.layerPanelOpen) return;
    state.layerPanelOpen = false;
    if (layerPanel) layerPanel.hidden = true;
    if (layerScrim) layerScrim.hidden = true;
    if (btnLayers) btnLayers.setAttribute('aria-expanded', 'false');
  }
  function toggleLayers() { if (state.layerPanelOpen) closeLayers(); else openLayers(); }

  /* ------------------------------------------------------------ RENDER UI */
  function renderStaticLists() {
    const scenes = L.scenes || [];
    if (sceneList) sceneList.innerHTML = scenes.map((sc, i) =>
      '<button type="button" class="scene-card" data-scene="' + sc.slug + '" aria-label="场景 ' + sc.name + '">' +
        '<span class="sc-no">' + pad2(i + 1) + '</span>' +
        '<span class="sc-text"><span class="sc-name">' + sc.name + '</span><span class="sc-en">' + sc.en + '</span></span>' +
      '</button>'
    ).join('');
    if (dockScenes) dockScenes.innerHTML = scenes.map((sc) =>
      '<button type="button" class="chip chip-scene" data-scene="' + sc.slug + '" aria-pressed="false" aria-label="场景 ' + sc.name + '">' +
        '<span class="sc-dot" aria-hidden="true"></span><span>' + sc.name + '</span></button>'
    ).join('');
    placeList.innerHTML = L.landmarks.map((lm, i) =>
      '<li class="place-item"><button type="button" class="place" data-idx="' + i + '" aria-label="探索 ' + lm.no + ' ' + lm.name + (lm.hist ? '（' + lm.hist + '）' : '') + '">' +
        '<span class="no">' + lm.no + '</span><span class="nm">' + lm.name + '</span>' +
        (lm.hist ? '<span class="hist" title="' + (lm.histTitle || lm.hist) + '">' + lm.hist + '</span>' : '') +
        '<svg class="go" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-arrow"/></svg>' +
      '</button></li>'
    ).join('');
    dockChips.innerHTML = L.landmarks.map((lm, i) =>
      '<button type="button" class="chip" role="option" data-idx="' + i + '" aria-label="' + lm.no + ' ' + lm.name + '">' +
        '<span class="no">' + lm.no + '</span><span>' + lm.name + '</span></button>'
    ).join('');
    let seg = '';
    for (let i = 0; i < L.landmarks.length + 1; i++) seg += '<i></i>';
    tourProgress.innerHTML = seg;
    if (exploreTotal) exploreTotal.textContent = String(L.landmarks.length);
    if (explorePillCount) explorePillCount.textContent = String(L.landmarks.length);
    if (exploreEyebrow) exploreEyebrow.innerHTML = 'EXPLORE <i>·</i> 探索';
    if (exploreGroupCount) exploreGroupCount.textContent = cnNum(L.landmarks.length) + '处 · LANDMARKS';
    const dur = Math.round((10.2 + 7.6 * L.landmarks.length) / 10) * 10;
    if (btnTourSub && !state.tour.active) btnTourSub.textContent = '约 ' + dur + ' 秒 · ' + L.landmarks.length + ' 站';
    applyMetaCopy();
  }
  function updateDockLabels() {
    const t = state.tour;
    if (t.active) {
      const meta = stationMeta(t.idx);
      dockKicker.textContent = '自动导览 · ' + (meta.idx < 0 ? '序' : meta.no + ' / ' + state.total);
      dockTitle.textContent = meta.name;
      dockTag.textContent = meta.tag;
      return;
    }
    if (state.current < 0) {
      const sc = state.scene ? sceneBySlug(state.scene) : null;
      if (sc) {
        dockKicker.textContent = '场景 · 珞珈山';
        dockTitle.textContent = sc.name;
        dockTag.textContent = sc.tag;
        return;
      }
      dockKicker.textContent = '序 · 珞珈山';
      dockTitle.textContent = '一座山，一片湖，一座校园';
      dockTag.textContent = L.overview.tag;
    } else {
      const lm = L.landmarks[state.current];
      dockKicker.textContent = '探索 ' + lm.no + ' / ' + state.total;
      dockTitle.textContent = lm.name;
      dockTag.textContent = lm.tag;
    }
  }
  function renderCurrent(opts) {
    const o = opts || {};
    const cur = state.current;
    const sc = cur < 0 && state.scene ? sceneBySlug(state.scene) : null;
    const kicker = cur < 0 ? (sc ? '场景 · ' + sc.name : '序 · 珞珈山') : '探索 ' + L.landmarks[cur].no + ' / ' + state.total;
    const title = cur < 0 ? (sc ? sc.name : '一座山，一片湖，一座校园。') : L.landmarks[cur].name;
    const en = cur < 0 ? (sc ? sc.en : L.overview.en) : L.landmarks[cur].en;
    const tag = cur < 0 ? (sc ? sc.tag : L.overview.tag) : L.landmarks[cur].tag;
    infoKicker.textContent = kicker;
    if (cur < 0 && !sc) infoTitle.innerHTML = '一座山，一片湖，<br>一座校园。';
    else infoTitle.textContent = title;
    infoEn.textContent = en;
    infoTag.textContent = tag;
    infoBack.hidden = cur < 0 && !sc;
    if (infoBadge) {
      const h = cur >= 0 ? L.landmarks[cur].hist : '';
      infoBadge.hidden = !h;
      if (h) { infoBadge.textContent = h; infoBadge.title = L.landmarks[cur].histTitle || h; }
      else { infoBadge.textContent = ''; infoBadge.removeAttribute('title'); }
    }
    exploreNow.textContent = cur < 0 ? '00' : L.landmarks[cur].no;
    if (!o.silentSwap) {
      infoEl.classList.remove('is-swap'); void infoEl.offsetWidth; infoEl.classList.add('is-swap');
    }
    $$('.place', placeList).forEach((b) => {
      const on = Number(b.dataset.idx) === cur;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    $$('.chip', dockChips).forEach((b) => {
      const on = Number(b.dataset.idx) === cur;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.marker', markersEl).forEach((b) => b.classList.toggle('is-active', Number(b.dataset.idx) === cur));
    $$('.scene-card', sceneList).forEach((b) => {
      const on = !!sc && b.dataset.scene === sc.slug;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    $$('.chip-scene', dockScenes).forEach((b) => {
      const on = !!sc && b.dataset.scene === sc.slug;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    updateDockLabels();
    if (o.scrollChip && cur >= 0) {
      const chip = $('.chip.is-active', dockChips);
      if (chip && chip.scrollIntoView) { try { chip.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' }); } catch (e) { /* noop */ } }
    }
  }
  function renderTourUI() {
    const t = state.tour;
    app.classList.toggle('is-touring', t.active);
    app.classList.toggle('is-paused', t.active && t.paused);
    tourbar.hidden = !t.active;
    if (t.active) {
      const meta = stationMeta(t.idx);
      tourName.textContent = meta.idx < 0 ? '序 · 珞珈山' : meta.no + ' ' + meta.name;
      tourCount.textContent = meta.idx < 0 ? '序' : meta.no + ' / ' + state.total;
      const segs = tourProgress.children;
      for (let i = 0; i < segs.length; i++) {
        segs[i].classList.toggle('is-done', i < t.idx);
        segs[i].classList.toggle('is-now', i === t.idx);
      }
      btnTourLabel.textContent = t.paused ? '继续导览' : '暂停导览';
      btnTourSub.textContent = t.paused ? '已暂停 · 点击接着走' : '拖拽画面可随时接管';
      btnTourPause.textContent = t.paused ? '继续' : '暂停';
      dockPlay.setAttribute('aria-label', t.paused ? '继续自动导览' : '暂停自动导览');
    } else {
      const dur = Math.round((10.2 + 7.6 * L.landmarks.length) / 10) * 10;
      btnTourLabel.textContent = '自动导览';
      btnTourSub.textContent = '约 ' + dur + ' 秒 · ' + L.landmarks.length + ' 站';
      dockPlay.setAttribute('aria-label', '开始自动导览');
    }
    updateDockLabels();
  }

  /* --------------------------------------------------------------- CAMERA */
  function setCameraDirect(cam, tgt) {
    if (!state.viewer) return;
    state.viewer.camera.setView({ destination: enuToWorld(cam[0], cam[1], cam[2]), orientation: viewToOrientation({ cam, tgt }) });
  }
  function flyToView(view, opts) {
    const o = opts || {};
    if (!state.viewer) return 0;
    const token = ++state.flyToken;
    const duration = reducedMotion ? 0.05 : (o.duration == null ? 2.4 : o.duration);
    const destination = enuToWorld(...view.cam);
    const distance = C.Cartesian3.distance(destination,state.viewer.camera.positionWC);
    state.viewer.camera.flyTo({
      destination,
      ...(distance > 1050 ? {pitchAdjustHeight:135, maximumHeight:Math.min(650,distance*0.5)} : {}),
      orientation: viewToOrientation(view),
      duration,
      easingFunction: C.EasingFunction ? C.EasingFunction.QUADRATIC_IN_OUT : undefined,
      complete: function () { if (token === state.flyToken && typeof o.onComplete === 'function') o.onComplete(); },
    });
    return token;
  }

  /* --------------------------------------------------------------- ACTIONS */
  function updateHash() {
    const id = state.current >= 0 ? L.landmarks[state.current].id : '';
    const sceneHash = (state.current < 0 && state.scene) ? '#scene-' + state.scene : '';
    const want = id ? '#' + id : sceneHash;
    if (location.hash !== want) { try { history.replaceState(null, '', want || (location.pathname + location.search)); } catch (e) { /* noop */ } }
  }
  function selectLandmark(index, opts) {
    const o = opts || {};
    if (index < 0 || index >= L.landmarks.length) return;
    if (state.tour.active) stopTour(false, true);
    state.scene = null;
    state.current = index;
    state.presetView = 'near';
    setExploreOpen(false);
    collapseDockOnPick();
    renderCurrent({ scrollChip: o.scrollChip !== false });
    updateHash();
    if (o.fly !== false) flyToView(landmarkView(index, false), { duration: o.duration == null ? 2.5 : o.duration });
  }
  function selectById(id, opts) {
    const i = L.landmarks.findIndex((lm) => lm.id === id);
    if (i >= 0) selectLandmark(i, opts);
  }
  function goOverview(opts) {
    const o = opts || {};
    if (state.tour.active) stopTour(false, true);
    state.scene = null;
    state.current = -1;
    state.presetView = o.aerial ? 'aerial' : 'near';
    renderCurrent({});
    updateHash();
    if (o.fly !== false) flyToView(overviewView(!!o.aerial), { duration: o.duration == null ? 2.6 : o.duration });
  }
  function presetView(kind) {
    if (state.tour.active) stopTour(false, true);
    state.presetView = kind === 'aerial' ? 'aerial' : 'near';
    flyToView(currentBaseView(state.presetView), { duration: 1.9 });
  }
  function resetView() {
    if (state.tour.active) stopTour(false, true);
    goOverview({ aerial: false });
    showToast('已回到全景 · 珞珈山', 1600);
  }

  /* ----------------------------------------------------------------- TOUR */
  function tourClearTimers() {
    const t = state.tour;
    if (t.raf) { cancelAnimationFrame(t.raf); t.raf = 0; }
    clearTimeout(t.timer); t.timer = 0;
    clearTimeout(state.autoEnterTimer);
  }
  function startTour() {
    if (!state.entered || !state.viewer) return;
    const t = state.tour;
    t.active = true; t.paused = false; t.idx = 0; t.phase = 'fly'; t.orbit = null;
    if (isNarrow()) {
      state.dockWasCollapsed = dock.classList.contains('collapsed');
      dock.classList.add('collapsed');
      dockToggle.setAttribute('aria-expanded', 'false');
    }
    if (state.climateOpen) closeClimate();
    setExploreOpen(false);
    if (state.layerPanelOpen) closeLayers();
    renderTourUI();
    runStation();
  }
  function runStation() {
    const t = state.tour;
    if (!t.active) return;
    tourClearTimers();
    t.phase = 'fly'; t.paused = false;
    app.classList.remove('is-paused');
    const i = t.idx;
    const meta = stationMeta(i);
    state.current = meta.idx;
    state.presetView = 'near';
    renderCurrent({ silentSwap: false });
    renderTourUI();
    const view = stationView(i);
    const flyDur = i === 0 ? TOUR.overviewFly : TOUR.fly;
    t.flyToken = flyToView(view, { duration: flyDur, onComplete: function () { if (t.active && t.idx === i && t.phase === 'fly') beginDwell(); } });
    t.timer = setTimeout(function () { if (t.active && t.idx === i && t.phase === 'fly') beginDwell(); }, flyDur * 1000 + 420);
  }
  function beginDwell() {
    const t = state.tour;
    if (!t.active || t.paused) return;
    clearTimeout(t.timer); t.timer = 0;
    t.phase = 'dwell';
    const i = t.idx;
    const view = stationView(i);
    const tx = view.tgt[0], ty = view.tgt[1], tz = view.tgt[2];
    const dx = view.cam[0] - tx, dy = view.cam[1] - ty;
    const radius = Math.hypot(dx, dy);
    const baseAngle = Math.atan2(dx, dy);
    const baseZ = view.cam[2] - tz;
    const isOverview = i === 0;
    t.dwellStart = performance.now();
    t.dwellDur = (isOverview ? TOUR.overviewDwell : TOUR.dwell) * 1000;
    t.orbit = { tx, ty, tz, radius, baseZ, baseAngle, sweep: (isOverview ? 5 : 7) * Math.PI / 180, lift: isOverview ? 8 : 5 };
    if (t.raf) cancelAnimationFrame(t.raf);
    t.raf = requestAnimationFrame(dwellTick);
  }
  function dwellTick(now) {
    const t = state.tour;
    if (!t.active || t.paused || t.phase !== 'dwell' || !t.orbit) return;
    const o = t.orbit;
    const p = clamp((now - t.dwellStart) / t.dwellDur, 0, 1);
    const e = p * p * (3 - 2 * p);
    const ang = o.baseAngle - o.sweep / 2 + o.sweep * e;
    const cam = [o.tx + o.radius * Math.sin(ang), o.ty + o.radius * Math.cos(ang), o.tz + o.baseZ + o.lift * e];
    setCameraDirect(cam, [o.tx, o.ty, o.tz]);
    if (p >= 1) { t.raf = 0; t.phase = 'idle'; tourNext(); }
    else t.raf = requestAnimationFrame(dwellTick);
  }
  function tourNext() {
    const t = state.tour;
    if (!t.active) return;
    t.idx += 1;
    if (t.idx >= L.landmarks.length + 1) {
      t.idx = 0; t.phase = 'return';
      state.current = -1;
      renderCurrent({});
      renderTourUI();
      const view = overviewView(false);
      t.flyToken = flyToView(view, { duration: 3.2, onComplete: function () { if (t.active && t.phase === 'return') stopTour(true, false); } });
      t.timer = setTimeout(function () { if (t.active && t.phase === 'return') stopTour(true, false); }, 3700);
      return;
    }
    runStation();
  }
  function pauseTour(silent) {
    const t = state.tour;
    if (!t.active || t.paused) return;
    t.resumePhase = t.phase === 'return' ? 'return' : (t.phase === 'dwell' ? 'dwell' : 'fly');
    t.paused = true; t.phase = 'paused';
    tourClearTimers();
    try { state.viewer.camera.cancelFlight(); } catch (e) { /* noop */ }
    renderTourUI();
    if (!silent) showToast('自动导览已暂停 · 点「继续导览」接着走', 2200);
  }
  function resumeTour() {
    const t = state.tour;
    if (!t.active || !t.paused) return;
    t.paused = false;
    app.classList.remove('is-paused');
    if (t.resumePhase === 'return') {
      t.phase = 'return';
      renderTourUI();
      const view = overviewView(false);
      t.flyToken = flyToView(view, { duration: 2.4, onComplete: function () { if (t.active && t.phase === 'return') stopTour(true, false); } });
      t.timer = setTimeout(function () { if (t.active && t.phase === 'return') stopTour(true, false); }, 2900);
    } else runStation();
  }
  function stopTour(finished, silent) {
    const t = state.tour;
    if (!t.active) return;
    const lastIdx = t.idx;
    t.active = false; t.paused = false; t.phase = 'idle'; t.orbit = null;
    tourClearTimers();
    try { state.viewer.camera.cancelFlight(); } catch (e) { /* noop */ }
    app.classList.remove('is-touring', 'is-paused');
    tourbar.hidden = true;
    if (isNarrow()) { dock.classList.add('collapsed'); dockToggle.setAttribute('aria-expanded', 'false'); }
    state.current = finished ? -1 : (lastIdx > 0 ? lastIdx - 1 : -1);
    state.presetView = 'near';
    renderCurrent({});
    renderTourUI();
    updateHash();
    if (finished && !silent) showToast('导览结束 · 珞珈山，继续自由漫游', 2800);
  }
  function toggleTour() {
    const t = state.tour;
    if (!t.active) startTour();
    else if (t.paused) resumeTour();
    else pauseTour(false);
  }
  function tourTakeover() {
    const t = state.tour;
    if (!t.active || t.paused) return;
    pauseTour(true);
    showToast('已接管镜头 · 自动导览暂停，点「继续导览」接着走', 2800);
    t.resumePhase = 'fly';
  }

  /* ----------------------------------------------------------- BOOT ENTER */
  // Optional local inspection views. Normal scene, landmark and tour links keep priority.
  const detailViews = new Map([
    ['physics', [[-103,-804,170],[-99,-692,46]]],
    ['physicsFar', [[-103,-934,421],[-99,-692,46]]],
    ['library', [[-68,-628,453],[-68,-546,53]]],
    ['plaza', [[-210,-576,107],[-138,-521,39]]],
    ['librarySouth', [[-85,-698,84],[-72,-633,42]]],
    ['lingboPier', [[735,347,62],[748,380,21]]],
    ['junction', [[748,384,29],[754,399,21]]],
    ['pierWest', [[639,356,45],[659,375,22]]],
    ['pierEast', [[810,285,45],[812,315,22]]],
    ['landing', [[-397,-1450,55],[-416,-1447,36]]],
    ['bayLow', [[770,377,24],[748,377,20]]],
    ['eastSlope', [[68,-628,99],[-24,-557,51]]],
    ['underpass', [[49,-1113,277],[49,-1090,36]]],
    ['ramp', [[120,-1108,75],[-50,-1045,33]]],
    ['luoshi', [[-656,-1155,393],[-729,-522,36]]],
    ['network', [[464,-2292,4813],[0,-169,36]]],
    ['gate', [[-529,-834,96],[-524,-748,25]]],
    ['fenceFar', [[665,932,262],[372,485,30]]],
    ['towerNear', [[-827,-802,148],[-666,-791,77]]],
    ['towerMid', [[-976,-812,211],[-666,-791,77]]],
    ['towerFar', [[-1465,-845,437],[-666,-791,77]]],
    ['science', [[268,-105,96],[227,-8,80]]],
    ['waterEntry', [[-133,130,82],[-117,218,56]]],
    ['campus', [[70,-848,104],[35,-743,58]]],
    ['clinic', [[34,-787.5,59.9],[42,-765,54.65]]],
    ['zhongnan', [[-775,1055,268],[-947,1488,56]]],
    ['outpatient', [[-892,1441.8,39.4],[-875.5,1426,35.65]]],
    ['xinghu', [[-369,-1528,109],[-386,-1436,35]]],
    ['bridge', [[-373,-1455,47],[-397,-1430,37]]],
    ['park', [[-235,-1290,280],[-235,-1225,39]]],
    ['hill', [[635,-1130,1120],[635,-260,71]]],
    ['fence', [[419,558,55],[372,485,30]]],
    ['aerial', [[220,-2990,2260],[0,0,43]]],
    ['main', [[-232,-1647,116],[-235,-1560,39]]],
    ['roofs', [[-36,-1760,322],[-259,-1490,53]]],
    ['club', [[-120,-1534,123],[-120,-1456,43]]],
    ['lab', [[-277,-1455,43.6],[-303,-1448.5,43.3]]],
    ['bayi', [[1540,-1760,439],[1550,-1295,23]]],
    ['deck', [[1520,-1420,66],[1550,-1260,24]]],
    ['lake', [[1590,-1200,492],[1590,-663,22]]],
    ['green', [[1590,-718,42],[1590,-660,23]]],
    ['twin', [[-986,1305,114],[-904,1090,23]]]
  ]);
  const detailView = detailViews.get(new URLSearchParams(location.search).get('view'));
  function enterApp(reason) {
    if (state.entered) return;
    state.entered = true;
    if (state.viewer) state.viewer.scene.requestRender();
    if (state.tilesFailed) updateStreamPill(true);
    if (reason === 'skip' || reason === 'api') { state.bootTarget = Math.max(state.bootTarget, 100); state.bootShown = Math.max(state.bootShown, 100); updateBootProgress(); }
    clearTimeout(state.autoEnterTimer);
    app.classList.add('is-entered');
    app.classList.remove('is-booting');
    boot.classList.add('is-leaving');
    setTimeout(function () { boot.hidden = true; }, 1000);
    if (reason !== 'api') {
      const htarget = readHashTarget();
      if (!htarget && !detailView && state.viewer) {
        const base = overviewView(false);
        const t = base.tgt, c = base.cam;
        const start = { cam: [t[0] + (c[0] - t[0]) * 1.24, t[1] + (c[1] - t[1]) * 1.24, t[2] + (c[2] - t[2]) * 1.24 + 80], tgt: t };
        setCameraDirect(start.cam, start.tgt);
        setTimeout(function () { if (state.tour.active || !state.entered) return; flyToView(base, { duration: 3.6 }); }, 120);
      }
    }
  }

  /* ------------------------------------------------------------- CESIUM BOOT */
  async function syncLandmarksFromPlacement() {
    let heroes = null;
    try {
      const r = await fetch('tileset/placement.json', { cache: 'no-store' });
      if (r.ok) { const p = await r.json(); if (Array.isArray(p.heroes)) heroes = p.heroes; }
    } catch (e) { /* offline fallback */ }
    if (heroes) {
      const ids = new Set(heroes.map((h) => h.id));
      L.landmarks = L.landmarks.filter((lm) => ids.has(lm.id));
      for (const lm of L.landmarks) {
        const h = heroes.find((x) => x.id === lm.id);
        if (!h) continue;
        lm.x = h.x; lm.y = h.y; lm.base_z = h.base_z;
        const top = h.markerHeight ? h.markerHeight - 6 : h.local_bounds && h.local_bounds[1] ? h.local_bounds[1][2] : (lm.markerZ - (h.base_z || 0) - 6);
        lm.markerZ = +(h.base_z + top + (lm.id === 'luojia_gate' ? 4.5 : 6)).toFixed(1);
      }
    } else {
      L.landmarks = L.landmarks.filter((lm) => lm.id !== 'library_main');
    }
    L.landmarks.forEach((lm, i) => { lm.no = pad2(i + 1); });
    state.total = L.landmarks.length;
  }
  async function initCesium() {
    if (!C) throw new Error('CesiumJS 未能载入');
    state.tileTotal = state.meta.tiles;
    const narrow = isNarrow();
    const viewer = new C.Viewer('cesium', {
      animation: false, timeline: false, baseLayerPicker: false, geocoder: false, homeButton: false,
      navigationHelpButton: false, sceneModePicker: false, fullscreenButton: false, infoBox: false,
      selectionIndicator: false, baseLayer: false, skyBox: false, skyAtmosphere: false,
      terrainProvider: new C.EllipsoidTerrainProvider(),
      creditContainer: $('#cesiumCredits'),
      msaaSamples: 1,
      useBrowserRecommendedResolution: true, requestRenderMode: true, maximumRenderTimeChange: Infinity,
      contextOptions: { webgl: { alpha: true, antialias: false, powerPreference: 'high-performance' } },
    });
    state.viewer = viewer;
    const scene = viewer.scene;
    // transparent clear (alpha canvas) + opaque haze base on the globe below the horizon (see applyEnvValues / R2.1)
    scene.backgroundColor = new C.Color(0, 0, 0, 0);
    scene.globe.baseColor = C.Color.fromCssColorString('#070c14');
    // R2.1: no globe — with a transparent canvas the ellipsoid would render as a dark horizon band; the v7 scene is
    // pure vector geometry (no raster overlay) and the .app --haze background fills any transparent gap below the horizon.
    scene.globe.show = false;
    scene.globe.enableLighting = false;
    scene.globe.showGroundAtmosphere = false;
    if (scene.skyAtmosphere) scene.skyAtmosphere.show = false;
    if (scene.sun) scene.sun.show = false;
    // R2.1: transparent clear + Cesium fog would blend the globe toward black (alpha background) and create a dark
    // horizon band; fog was measured to have no visible effect on the tiles anyway (lighting review) → off.
    scene.fog.enabled = false;
    scene.fog.density = 0.0001;
    scene.fog.minimumBrightness = 0.01;
    scene.highDynamicRange = false;
    scene.shadows = false;
    scene.shadowMap.enabled = false;

    const cc = scene.screenSpaceCameraController;
    cc.minimumZoomDistance = 12; cc.maximumZoomDistance = 7000;
    cc.enableCollisionDetection = false;
    cc.inertiaSpin = 0.82; cc.inertiaTranslate = 0.82; cc.inertiaZoom = 0.72;
    cc.enableLook = true;

    const originCart = C.Cartesian3.fromDegrees(L.origin.lon, L.origin.lat, L.origin.h);
    state.enuFrame = C.Transforms.eastNorthUpToFixedFrame(originCart);

    viewer.camera.frustum.fov = C.Math.toRadians(narrow ? 48 : 46);
    viewer.camera.frustum.near = 1.0;
    viewer.camera.frustum.far = 150000;

    state.light = new C.DirectionalLight({ direction: new C.Cartesian3(0, 0, 1), color: C.Color.WHITE, intensity: 2.0 });
    applyQuality();
    // AO generate-stage uniform may not be ready at the first applyFxFor call; retry until it exists.
    tuneAmbientOcclusion(0);

    const htarget = readHashTarget();
    if (htarget && htarget.type === 'landmark') { state.current = htarget.idx; const v = landmarkView(htarget.idx, false); setCameraDirect(v.cam, v.tgt); }
    else if (htarget && htarget.type === 'scene') {
      const sc = sceneBySlug(htarget.slug);
      state.scene = sc.slug; state.current = -1;
      const v = sceneView(sc, false); setCameraDirect(v.cam, v.tgt);
    } else if (detailView) setCameraDirect(...detailView);
    else { const v = overviewView(false); setCameraDirect(v.cam, v.tgt); }
    renderCurrent({ silentSwap: true });
    renderTourUI();

    // initial env (instant)
    const env = computeEnvTarget();
    state.env.tgt = env; state.env.cur = cloneEnv(env); state.solar = env;
    app.dataset.phase = env.phase; app.dataset.weather = state.weather;
    app.dataset.theme = state.preset;
    if (state.preset === 'plain') app.dataset.plain = '1'; else delete app.dataset.plain;
    applyEnvValues(state.env.cur);
    updatePrecip();
    renderClimateUI();

    // R4: Cesium's SSAO composite paints a striped noise pattern over empty background pixels when the
    // camera is far out (aerial / zoomed-out views: plain's flat haze or the sky layer behind the canvas
    // gets covered by AO noise). Keep AO for close views, disable it beyond ~420 m camera height so the
    // outside background stays clean in every preset. `state.fx.ao` still reports the requested AO state.
    function guardAoByDistance() {
      try {
        const v = state.viewer; if (!v) return;
        const pp = v.scene.postProcessStages; const ao = pp && pp.ambientOcclusion; if (!ao) return;
        const h = v.camera.positionCartographic.height;
        const want = !!state.fx.ao && h <= 420 && !state.moving;
        if (ao.enabled !== want) { ao.enabled = want; v.scene.requestRender(); }
      } catch (e) { /* keep silent */ }
    }
    scene.postRender.addEventListener(function () { updateSkyOverlay(); updateMarkers(); guardAoByDistance(); });
    // Measure only the active effects loop. Gaps on a still plain scene are intentional.
    let lastFxFrame = 0, slowFrames = 0;
    scene.postRender.addEventListener(() => {
      if (!state.entered || !state.tilesReady || document.hidden || reducedMotion ||
          state.preset === 'plain' || state.quality !== 'auto' || state.autoReduced) {
        lastFxFrame = slowFrames = 0;
        return;
      }
      const now = performance.now(), dt = now - lastFxFrame;
      slowFrames = lastFxFrame && dt > 110 && dt < 2000 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      lastFxFrame = now;
      if (slowFrames >= 8) {
        state.autoReduced = true;
        requestAnimationFrame(applyQuality);
      }
    });
    const localEye = new C.Cartesian3();
    const localFrame = C.Matrix4.inverseTransformation(state.enuFrame,new C.Matrix4());
    scene.preRender.addEventListener(() => {
      if (state.surface) state.surface.setUniform('uEyeENU',
        C.Matrix4.multiplyByPoint(localFrame,viewer.camera.positionWC,localEye));
    });
    scene.renderError.addEventListener((s,e)=>state.errors.push('render: '+e.message));
    viewer.camera.moveStart.addEventListener(()=>{state.moving=true;scene.requestRender();});
    viewer.camera.moveEnd.addEventListener(()=>{state.moving=false;scene.requestRender();});
    // The boundary has its own layer switch. Plain freezes the water and atmosphere.
    // The scene still runs Cesium updates in requestRenderMode. Only wake the GPU
    // for the next visible tick. Saving detail must not freeze the fence clock.
    let nextTick = 0;
    scene.postUpdate.addEventListener(()=>{
      if (document.hidden || !state.entered) return;
      const water = !motionPref.matches && state.quality!=='low' && state.preset !== 'plain' && state.water.v8.prim?.show;
      if (!water && !(state.boundary.wall?.show && wallActive())) return;
      const now = performance.now();
      if (now < nextTick) return;
      nextTick = now + (state.quality==='low'||state.autoReduced ? 78 : 38);
      scene.requestRender();
    });
    motionPref.addEventListener('change',()=>{syncWallControls();scene.requestRender()});
    document.addEventListener('visibilitychange',()=>{if (!document.hidden) scene.requestRender();});
    viewer.canvas.addEventListener('pointerdown', onCanvasPointerDown, { passive: true });
    viewer.canvas.addEventListener('wheel', onCanvasWheel, { passive: true });
    window.addEventListener('resize', onResizeDebounced);

    state.bootTarget = Math.max(state.bootTarget, 14);
    updateBootProgress();
    loadTileset();

  }

  // One watchdog for the whole boot/loading phase (started BEFORE fromUrl so a slow or hung
  // tileset.json is covered too). It never fails merely because time passed: it only reports
  // failures when no tile arrived at all / the env tile is still missing after a long stall.
  function watchTiles() {
    const now = performance.now();
    const elapsed = now - (state.loadStartAt || now);
    const idle = state.lastTileLoadAt ? now - state.lastTileLoadAt : elapsed;
    const nLoads = state.tileLoads || 0;
    if (state.tileset && !state.envLoaded) {
      try {
        let seen = 0;
        let anyReady = false;
        const walk = function (t) {
          if (!t || seen > 400 || anyReady) return;
          seen++;
          const l = layerIdOfTile(t);
          if (l === 'env' && (t.contentReady === true || (t.content && t.content.ready === true))) { anyReady = true; return; }
          const ch = t.children || [];
          for (let i = 0; i < ch.length; i++) walk(ch[i]);
        };
        walk(state.tileset.root);
        if (anyReady) state.envLoaded = true;
      } catch (e) { /* noop */ }
    }
    if (state.tileset) {
      const loaded = !!state.tileset.tilesLoaded;
      const layersOff = !state.tileset.root.children.length;
      const covered = !state.layers.env || state.envLoaded;
      if (loaded && covered && (nLoads || layersOff) && !state.tilesReady && !state.retrying && !state.tilesFailed) {
        state.tilesReady = true; state.tilesFailed = false; state.bootSlow = false; state.bootTarget = 100;
        updateBootProgress();
        if (state.releaseOverview) {
          const resume = state.releaseOverview;
          // Preserve a full overview even in a fast camera jump.
          setTimeout(resume, 100);
        }
        if (state.quality === 'auto' && isNarrow()) applyQuality();
        state.fx.key = '';
        if (state.env.cur) { applyFxFor(state.env.cur, true); }
        updateStreamPill(false);
      }
    }
    if (!state.tilesReady && !state.tilesFailed) {
      if (elapsed > 7000 && !state.bootSlow) { state.bootSlow = true; updateBootProgress(); }
      if (!state.entered && elapsed > 7000) bootHint.textContent = '正在拼合当前视野的地形和建筑…';
      if (state.tileFailCount && idle > 12000 && elapsed > 15000) markTilesFailed();
      const noTile = nLoads === 0 && elapsed > 26000 && idle > 12000;
      if (noTile || (nLoads === 0 && state.tileFailCount >= 2 && elapsed > 15000)) markTilesFailed();
    }
    if (state.entered) updateStreamPill(state.tileset ? !state.tileset.tilesLoaded : true);
  }

  async function loadTileset() {
    try {
      clearInterval(state.tilePoll); state.tilePoll = 0;
      state.loadStartAt = performance.now(); state.lastTileLoadAt = state.loadStartAt;
      state.tileLoads = 0; state.tileFailCount = 0; state.envLoaded = false;
      state.tilePoll = setInterval(watchTiles, 180);
      const q = qualityParams();
      const tileset = await C.Cesium3DTileset.fromUrl('tileset/tileset.json?v=' + encodeURIComponent(state.meta.buildId), {
        maximumScreenSpaceError: q.sse,
        /* v6-lod: progressive coarse->fine; per-layer overview content + d1/d2 spatial cells */
        skipLevelOfDetail: true, immediatelyLoadDesiredLevelOfDetail: true,
        loadSiblings: false, cullWithChildrenBounds: true, dynamicScreenSpaceError: false,
        cacheBytes: q.cache,
        maximumCacheOverflowBytes: q.overflow,
        customShader: campusMaterial(),
        preloadWhenHidden: false,
        shadows: state.fx.shadows ? C.ShadowMode.ENABLED : C.ShadowMode.DISABLED,
      });
      if (!state.viewer) return;
      state.tileset = tileset;
  // v9: WaterLakeV8 is the single owner for the main lakes; retired the old WaterRipple overlay
  // (it was still drawn above the new lake and caused double wave layers / stripes).
  // initWaterOverlay();
  initLakeV8();
  // v8: 武大主校区边界（贴地暖金细线；独立图层，失败静默）
  // Delay optional fence geometry until the base map is visible.
      holdOverview(tileset);
      if (!state.releaseOverview) initBoundary();
      state.viewer.scene.primitives.add(tileset);
      detectLayers();
      applyQuality();
      tileset.tileLoad.addEventListener(function (tile) {
        state.tileLoads += 1;
        state.lastTileLoadAt = performance.now();
        try {
          if (layerIdOfTile(tile) === 'env') state.envLoaded = true;
        } catch (e) { /* noop */ }
        if (!state.tilesReady) { state.bootTarget = Math.max(state.bootTarget, Math.min(94, 16 + state.tileLoads * 3.8)); updateBootProgress(); }
      });
      tileset.tileFailed.addEventListener(function (err) {
        // If a proxy failed, allow ordinary traversal to request its descendants.
        if (state.releaseOverview) state.releaseOverview();
        state.tileFailCount = (state.tileFailCount || 0) + 1;
        state.lastTileFailAt = performance.now();
        state.errors.push('tileFailed: ' + (err && (err.message || err.url || JSON.stringify(err))));
      });
      updateBootProgress();
    } catch (err) {
      state.errors.push('tileset: ' + (err && (err.message || err)));
      markTilesFailed();
    }
  }

  function markTilesFailed() {
    if (state.tilesFailed) return;
    state.tilesFailed = true;
    state.bootSlow = false;
    state.bootTarget = Math.max(state.bootTarget, 100);
    updateBootProgress();
    if (state.entered) updateStreamPill(true);
    if (bootStatus) bootStatus.textContent = '场景加载中断 · 可重试';
    showToast('场景加载中断 · 点「重试」重新载入', 3200);
  }

  async function retryTileset() {
    if (state.retrying) return;
    state.retrying = true;
    try {
      clearInterval(state.tilePoll); state.tilePoll = 0;
      try { if (state.tileset && state.viewer) state.viewer.scene.primitives.remove(state.tileset); } catch (e) { /* noop */ }
      state.tileset = null;
      state.allRootChildren = null;
      state.layersAvailable = { heroes: false, ctx: false, traffic: false, forest: false, env: false, markers: true };
      state.tilesReady = false; state.tilesFailed = false; state.bootSlow = true;
      state.tileLoads = 0; state.tileFailCount = 0;
      state.retryCount = (state.retryCount || 0) + 1;
      state.loadStartAt = performance.now(); state.lastTileLoadAt = state.loadStartAt;
      state.fx.key = '';
      if (streamPill) streamPill.hidden = true;
      if (streamRetry) streamRetry.hidden = true;
      showToast('正在重新载入三维场景…', 1800);
      updateBootProgress();
      await loadTileset();
    } catch (e) {
      state.errors.push('retry: ' + (e && e.message || e));
      markTilesFailed();
    }
    state.retrying = false;
  }

  function updateStreamPill(busy) {
    if (!streamPill) return;
    const now = performance.now();
    const idle = state.lastTileLoadAt ? now - state.lastTileLoadAt : 0;
    const started = state.loadStartAt ? now - state.loadStartAt : 0;
    const stalled = !!busy && idle > 12000 && started > 12000;
    const slow = !!busy && (state.tilesFailed || stalled || state.bootSlow || idle > 3000);
    let text = '正在加载周边细节…';
    if (state.tilesFailed) text = '场景加载中断 · 已显示主要场景 · 可重试';
    else if (stalled) text = '网络较慢 · 已显示主要内容，细节将陆续补全';
    else if (slow) text = '网络较慢 · 正在加载周边细节…';
    if (busy) {
      if (!state.streamSince) state.streamSince = now;
      const show = state.tilesFailed || stalled || slow || (now - state.streamSince > 520);
      if (show) {
        if (streamPill.hidden) streamPill.hidden = false;
        if (streamText.textContent !== text) streamText.textContent = text;
        streamPill.classList.toggle('is-warn', !!(state.tilesFailed || stalled));
        if (streamRetry) streamRetry.hidden = !(state.tilesFailed || stalled);
      }
    } else {
      state.streamSince = 0;
      if (!streamPill.hidden) streamPill.hidden = true;
      if (streamRetry) streamRetry.hidden = true;
    }
  }

  /* -------------------------------------------------------- INPUT / EVENTS */
  function onCanvasPointerDown() { if (state.tour.active && !state.tour.paused) tourTakeover(); }
  function onCanvasWheel() { if (state.tour.active && !state.tour.paused) tourTakeover(); }
  let resizeTimer = 0;
  function onResizeDebounced() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (state.viewer) { try { state.viewer.resize(); } catch (e) { /* noop */ } }
      if (state.snow.active) snowResize();
      if (state.rain.active) rainResize();
      if (isNarrow() && state.exploreOpen) setExploreOpen(false);
      applyQuality();
    }, 180);
  }
  function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
        if (p && p.catch) p.catch(function () { showToast('当前浏览器不支持全屏 · 可使用浏览器菜单', 2200); });
      } else if (document.exitFullscreen) document.exitFullscreen();
    } catch (e) { showToast('当前浏览器不支持全屏', 2000); }
  }
  function openModal() {
    state.lastFocus = document.activeElement;
    state.modalOpen = true;
    if (state.climateOpen) closeClimate();
    if (state.layerPanelOpen) closeLayers();
    setExploreOpen(false);
    modal.hidden = false;
    clearTimeout(state.autoEnterTimer);
    setTimeout(function () { try { modalCloseBtn.focus({ preventScroll: true }); } catch (e) { /* noop */ } }, 30);
  }
  function closeModal() {
    state.modalOpen = false;
    modal.hidden = true;
    if (state.lastFocus && state.lastFocus.focus) { try { state.lastFocus.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
    if (!state.entered && state.bootTarget >= 100 && !state.bootReadyShown) onBootReadyUI();
  }
  function openPoster() { state.posterOpen = true; posterModal.hidden = false; }
  function closePoster() { state.posterOpen = false; posterModal.hidden = true; }

  function bindUI() {
    // v7：探索胶囊 / 场景卡 / 图层 / 隐藏界面
    exploreToggle.addEventListener('click', (e) => { e.stopPropagation(); setExploreOpen(!state.exploreOpen); });
    explorerClose.addEventListener('click', () => setExploreOpen(false));
    sceneList.addEventListener('click', (e) => { const b = e.target.closest('.scene-card'); if (b) selectScene(b.dataset.scene); });
    dockScenes.addEventListener('click', (e) => {
      const b = e.target.closest('.chip-scene'); if (!b) return;
      if (state.tour.active) stopTour(false, true);
      selectScene(b.dataset.scene);
    });
    btnLayers.addEventListener('click', (e) => { e.stopPropagation(); toggleLayers(); });
    layersClose.addEventListener('click', closeLayers);
    layerScrim.addEventListener('click', closeLayers);
    layerList.addEventListener('click', (e) => {
      const row = e.target.closest('.layer-row'); if (!row) return;
      const id = row.dataset.layer;
      if (e.target.closest('.layer-switch') && e.target.closest('.layer-switch').disabled) return;
      if (id === 'markers' || state.layersAvailable[id]) setLayer(id, !state.layers[id]);
    });
    layerReset.addEventListener('click', resetLayers);
    $$('[data-wall]').forEach(el=>el.addEventListener('click',()=>selectWallMode(el.dataset.wall)));
    $$('#btnHideUi2, #btnHideUi3').forEach((b) => b.addEventListener('click', () => setUiHidden(true)));
    uiRestore.addEventListener('click', () => setUiHidden(false));
    document.addEventListener('pointerdown', (e) => {
      if (!state.layerPanelOpen) return;
      if (layerPanel.contains(e.target) || btnLayers.contains(e.target)) return;
      closeLayers();
    }, true);
    placeList.addEventListener('click', (e) => { const b = e.target.closest('.place'); if (b) selectLandmark(Number(b.dataset.idx), { scrollChip: true }); });
    dockChips.addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      if (state.tour.active) stopTour(false, true);
      selectLandmark(Number(b.dataset.idx), { scrollChip: true });
    });
    markersEl.addEventListener('click', (e) => { const b = e.target.closest('.marker'); if (b) selectLandmark(Number(b.dataset.idx), { scrollChip: true }); });
    btnTour.addEventListener('click', toggleTour);
    btnAerial.addEventListener('click', () => presetView('aerial'));
    btnNear.addEventListener('click', () => presetView('near'));
    btnReset.addEventListener('click', resetView);
    brandHome.addEventListener('click', resetView);
    infoBack.addEventListener('click', () => goOverview({}));
    btnTourPause.addEventListener('click', () => { if (state.tour.active) { if (state.tour.paused) resumeTour(); else pauseTour(false); } });
    btnTourStop.addEventListener('click', () => stopTour(false, false));
    dockToggle.addEventListener('click', () => {
      const collapsed = dock.classList.toggle('collapsed');
      dockToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      if (state.tour.active && !collapsed) pauseTour(false);
    });
    dockPlay.addEventListener('click', toggleTour);
    $$('.dock-actions button').forEach((b) => b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'aerial') presetView('aerial');
      else if (act === 'near') presetView('near');
      else if (act === 'reset') resetView();
      else if (act === 'stop-tour') stopTour(false, false);
    }));
    btnHelp.addEventListener('click', openModal);
    $('#btnAbout2').addEventListener('click', openModal);
    btnFull.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', () => {
      const fs = !!document.fullscreenElement;
      app.classList.toggle('is-fs', fs);
      btnFull.setAttribute('aria-label', fs ? '退出全屏' : '全屏');
      btnFull.title = fs ? '退出全屏 (F)' : '全屏 (F)';
      setTimeout(function () { if (state.viewer) { try { state.viewer.resize(); } catch (e) { /* noop */ } } }, 160);
    });
    $$('[data-close]', modal).forEach((el) => el.addEventListener('click', closeModal));
    $$('[data-poster-close]', posterModal).forEach((el) => el.addEventListener('click', closePoster));
    $$('[data-quality]').forEach((b) => b.addEventListener('click', () => setQuality(b.dataset.quality)));
    // climate
    btnClimate.addEventListener('click', (e) => { e.stopPropagation(); toggleClimate(); });
    cpClose.addEventListener('click', closeClimate);
    climateScrim.addEventListener('click', closeClimate);
    document.addEventListener('pointerdown', (e) => {
      if (!state.climateOpen) return;
      if (climatePanel.contains(e.target) || btnClimate.contains(e.target)) return;
      closeClimate();
    }, true);
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.climateOpen) { closeClimate(); e.stopImmediatePropagation(); }
    }, true);
    bootEnter.addEventListener('click', (e) => { e.stopPropagation(); enterApp('button'); });
    bootSkip.addEventListener('click', (e) => { e.stopPropagation(); enterApp('skip'); });
    if (streamRetry) streamRetry.addEventListener('click', (e) => { e.stopPropagation(); retryTileset(); });
    bootRetry.addEventListener('click', () => location.reload());
    bootCover.addEventListener('click', (e) => { e.stopPropagation(); openPoster(); });
    boot.addEventListener('click', (e) => { if (e.target.closest('button, a')) return; if (state.bootTarget >= 100 && !state.bootFail) enterApp('boot-click'); });
    document.addEventListener('click', (e) => { if (state.posterOpen && e.target.closest('[data-poster-close]')) closePoster(); });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHashChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  function onKeyDown(e) {
    const key = e.key;
    const ae = document.activeElement;
    const tag = ae ? ae.tagName : '';
    const formField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (ae && ae.isContentEditable);
    if (key === 'Escape') {
      if (state.uiHidden) { setUiHidden(false); e.preventDefault(); return; }
      if (state.modalOpen) { closeModal(); e.preventDefault(); return; }
      if (state.climateOpen) { closeClimate(); e.preventDefault(); return; }
      if (state.layerPanelOpen) { closeLayers(); e.preventDefault(); return; }
      if (state.exploreOpen) { setExploreOpen(false); e.preventDefault(); return; }
      if (state.posterOpen) { closePoster(); e.preventDefault(); return; }
      if (state.tour.active) { stopTour(false, false); e.preventDefault(); return; }
      return;
    }
    if (key === 'h' || key === 'H') {
      if (formField || state.modalOpen || state.posterOpen) return;
      if (!state.entered) return;
      e.preventDefault();
      setUiHidden(!state.uiHidden);
      return;
    }
    if (!state.entered) {
      if ((key === 'Enter' || key === ' ') && state.bootTarget >= 100 && !state.bootFail) { e.preventDefault(); enterApp('key'); }
      return;
    }
    if (state.uiHidden) return; /* 隐藏界面时只响应 H / Esc，避免误触弹层 */
    if (state.modalOpen || state.posterOpen) return;
    const interactive = tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (ae && ae.isContentEditable);
    if (key === '?' || (key === '/' && e.shiftKey)) { e.preventDefault(); openModal(); return; }
    if (key === 'f' || key === 'F') { e.preventDefault(); toggleFullscreen(); return; }
    if (key === 'c' || key === 'C') { if (!formField) { e.preventDefault(); toggleClimate(); } return; }
    if (key === ' ' || key === 'Spacebar') {
      if (interactive || state.climateOpen) return;
      e.preventDefault(); toggleTour(); return;
    }
    if (key === 'ArrowRight' || key === 'ArrowLeft') {
      if (formField || state.climateOpen) return;
      e.preventDefault();
      const dir = key === 'ArrowRight' ? 1 : -1;
      let next;
      if (state.current < 0) next = dir > 0 ? 0 : L.landmarks.length - 1;
      else next = (state.current + dir + L.landmarks.length) % L.landmarks.length;
      selectLandmark(next, { scrollChip: true });
    }
  }
  function onHashChange() {
    if (!state.entered) return;
    const t = readHashTarget();
    if (t && t.type === 'landmark') { if (t.idx !== state.current || state.scene) selectLandmark(t.idx, { scrollChip: true }); }
    else if (t && t.type === 'scene') { if (state.scene !== t.slug) selectScene(t.slug, {}); }
    else if (state.current >= 0 || state.scene) goOverview({});
  }

  /* ------------------------------------------------------------ DEBUG API */
  function debugState() {
    const cam = state.viewer ? state.viewer.camera : null;
    const sol = state.solar;
    return {
      entered: state.entered,
      current: state.current,
      currentId: state.current >= 0 ? L.landmarks[state.current].id : null,
      total: state.total,
      preset: state.preset,
      theme: state.preset,
      plain: state.preset === 'plain',
      autoReduced: !!state.autoReduced && state.quality === 'auto' && state.preset !== 'plain',
      weather: state.weather,
      date: state.date,
      minutes: state.minutes,
      time: fmtHM(state.minutes),
      autoTime: state.autoTime,
      live: state.live,
      liveLoading: state.liveLoading,
      quality: state.quality,
      solar: sol ? { alt: +sol.alt.toFixed(2), az: +sol.az.toFixed(2), azLabel: azLabel(sol.az), phase: sol.phase, moon: sol.moon, sunrise: fmtHM(sol.day.rise), sunset: fmtHM(sol.day.set), noon: fmtHM(sol.day.noon) } : null,
      env: state.env.cur ? { intensity: +state.env.cur.intensity.toFixed(3), ibl: +state.env.cur.ibl.toFixed(3), fog: +state.env.cur.fog.toFixed(6), lamp: +state.env.cur.lamp.toFixed(3), color: state.env.cur.color.map((v) => +v.toFixed(3)), dir: state.env.cur.dir.map((v) => +v.toFixed(4)), moon: !!state.env.cur.moon } : null,
      fx: { shadows: !!state.viewer && !!state.viewer.shadows, shadowMap: !!(state.viewer && state.viewer.scene.shadowMap.enabled), shadowSize: state.fx.shadowSize, ao: !!(state.viewer && state.viewer.scene.postProcessStages.ambientOcclusion && state.viewer.scene.postProcessStages.ambientOcclusion.enabled), bloom: !!(state.viewer && state.viewer.scene.postProcessStages.bloom && state.viewer.scene.postProcessStages.bloom.enabled) },
      lights: { factor: +state.lights.factor.toFixed(3), count: state.lights.count, shown: !!(state.lights.billboards && state.lights.billboards.show), windows: state.lights.data ? state.lights.data.counts.windows : 0, lamps: state.lights.data ? state.lights.data.counts.lamps : 0 },
      snow: { active: state.snow.active, flakes: state.snow.flakes.length, reduced: reducedMotion, y: state.snow.flakes[0] ? +state.snow.flakes[0].y.toFixed(1) : null, sample: state.snow.flakes.slice(0, 3).map(function (f) { return { x: +f.x.toFixed(1), y: +f.y.toFixed(1) }; }) },
      rain: { active: state.rain.active, drops: state.rain.drops.length, reduced: reducedMotion, y: state.rain.drops[0] ? +state.rain.drops[0].y.toFixed(1) : null, flash: +state.rain.flash.toFixed(3), nextFlash: state.rain.nextFlash || 0, sample: state.rain.drops.slice(0, 3).map(function (d) { return { x: +d.x.toFixed(1), y: +d.y.toFixed(1) }; }) },
      waterV8: state.water.v8 ? { ok: !!state.water.v8.ok, tris: state.water.v8.tris, verts: state.water.v8.verts, bytes: state.water.v8.bytes || 0, version: state.water.v8.version || '', buildId: state.water.v8.buildId || '', error: state.water.v8.error } : null,
  water: { ok: !!state.water.ok, tris: state.water.tris, lakeTris: state.water.lakeTris, pondTris: state.water.pondTris, uTime: +(state.water.uTime || 0).toFixed(2), uRain: state.water.uRain || 0, uSnow: state.water.uSnow || 0, uNight: state.water.uNight || 0, uStrength: state.water.uStrength || 0, error: state.water.error },
      boundary: state.boundary ? { ok: !!state.boundary.ok, rings: state.boundary.rings, alt: +(state.boundary.alt || 0).toFixed(1), fade: +(state.boundary.fade || 0).toFixed(2), entities: (state.boundary.ents || []).length, wallReady: !!state.boundary.wallReady, wallVisible: !!(state.boundary.wall && state.boundary.wall.show), bands: state.boundary.bands || 0, subChains: state.boundary.subChains || 0, wallTris: state.boundary.wallTris || 0, proj: +(state.boundary.proj || 0).toFixed(1), dist: +(state.boundary.dist || 0).toFixed(1), detail: +(state.boundary.detail || 0).toFixed(2), wallError: state.boundary.wallError || null } : null,
  climateOpen: state.climateOpen,
      climateLocked: state.preset === 'plain',
      presetView: state.presetView || 'near',
      tour: { active: state.tour.active, paused: state.tour.paused, idx: state.tour.idx, phase: state.tour.phase },
      tilesReady: state.tilesReady,
      tilesFailed: state.tilesFailed,
      envLoaded: !!state.envLoaded,
      bootSlow: !!state.bootSlow,
      loadingPhase: state.tilesFailed ? 'failed' : state.tilesReady ? 'ready' : ((state.tileLoads || 0) > 0 ? 'tiles' : 'tileset'),
      stalled: !!(state.entered && !state.tilesReady && state.lastTileLoadAt && (performance.now() - state.lastTileLoadAt > 12000) && (performance.now() - (state.loadStartAt || 0) > 12000)),
      retryable: !!state.tilesFailed || !!(state.entered && !state.tilesReady && state.lastTileLoadAt && (performance.now() - state.lastTileLoadAt > 12000)),
      retryCount: state.retryCount || 0,
      tilesLoaded: state.tileset ? !!state.tileset.tilesLoaded : false,
      tileLoads: state.tileLoads,
      bootTarget: state.bootTarget,
      bootShown: Math.round(state.bootShown),
      bootReadyShown: state.bootReadyShown,
      errors: state.errors.slice(),
      camera: cam ? { lon: C.Math.toDegrees(cam.positionCartographic.longitude), lat: C.Math.toDegrees(cam.positionCartographic.latitude), height: cam.positionCartographic.height, heading: C.Math.toDegrees(cam.heading), pitch: C.Math.toDegrees(cam.pitch) } : null,
      markersOn: $$('.marker.is-on').length,
      activeMarker: $('.marker.is-active .mk-name') ? $('.marker.is-active .mk-name').textContent : null,
      infoTitle: infoTitle.textContent,
      tourbarHidden: tourbar.hidden,
      dockCollapsed: dock.classList.contains('collapsed'),
      // v7
      scene: state.scene,
      exploreOpen: !!state.exploreOpen,
      layerPanelOpen: !!state.layerPanelOpen,
      uiHidden: !!state.uiHidden,
      layers: Object.assign({}, state.layers),
      layersAvailable: Object.assign({}, state.layersAvailable),
      markersVisible: !!state.layers.markers && !state.uiHidden,
      tileTotal: state.tileTotal,
      meta: Object.assign({}, state.meta),
    };
  }
  function exposeDebug() {
    window.__LUOJIA_WEB__ = {
      get state() { return debugState(); },
      enter: function (reason) { enterApp(reason || 'api'); },
      select: function (i, opts) { selectLandmark(Number(i), opts || { fly: false }); },
      selectId: function (id, opts) { selectById(id, opts || {}); },
      overview: function (opts) { goOverview(opts || { fly: false }); },
      tourStart: function () { if (!state.tour.active) startTour(); },
      tourPause: function () { pauseTour(true); },
      tourResume: function () { resumeTour(); },
      tourStop: function () { stopTour(false, true); },
      setPreset: function (id, opts) { applyPreset(id, Object.assign({ toast: false }, opts || {})); },
      setTheme: function (id, opts) { const m = L.legacyThemes[id] || id; applyPreset(m, Object.assign({ toast: false }, opts || {})); },
      setWeather: function (id) { setWeather(id); },
      setTime: function (hm) { const m = typeof hm === 'number' ? hm : parseHM(hm); if (m != null) setTime(m); },
      setDate: function (d) { setDate(d); },
      openClimate: openClimate,
      closeClimate: closeClimate,
      liveWeather: function () { return loadLiveWeather({ auto: false }); },
      setQuality: function (m) { setQuality(m, true); },
      setView: function (cam, tgt) { setCameraDirect(cam, tgt); },
      flyTo: function (view, duration) { flyToView(view, { duration: duration == null ? 1.2 : duration }); },
      openModal: openModal,
      closeModal: closeModal,
      toggleFullscreen: toggleFullscreen,
      // v7 additions（旧 API 全部保留）
      goScene: function (slug, opts) { return selectScene(slug, opts || {}); },
      setLayer: function (id, on) { return setLayer(id, !!on, { silent: true }); },
      resetLayers: resetLayers,
      setUIHidden: function (v) { setUiHidden(v == null ? true : !!v, true); },
      toggleUI: function () { setUiHidden(!state.uiHidden, true); },
      openExplore: function (open) { setExploreOpen(open == null ? true : !!open); },
      openLayers: openLayers,
      closeLayers: closeLayers,
      get meta() { return Object.assign({}, state.meta); },
      get layers() { return Object.assign({}, state.layers); },
      get layersAvailable() { return Object.assign({}, state.layersAvailable); },
      get scenes() { return (L.scenes || []).map(function (s) { return { slug: s.slug, name: s.name, cam: s.cam.slice(), tgt: s.tgt.slice() }; }); },
      get tileset() { return state.tileset; },
      get viewer() { return state.viewer; },
      get water() { return state.water; },
  get boundary() { return state.boundary; },
    };
  }

  /* ----------------------------------------------------------------- INIT */
  function readInitialMoment() {
    let wantLive = false;
    try {
      const q = new URLSearchParams(location.search);
      const today = todayBeijing();
      state.date = validDate(q.get('date')) ? q.get('date') : today;
      state.minutes = q.has('time') && parseHM(q.get('time')) != null ? parseHM(q.get('time')) : 720;
      state.weather = 'clear';
      // ?preset= / ?theme= (all 8 modes; legacy 4 covered by the same map)
      const direct = q.get('preset') || q.get('theme');
      const mapped = direct && (presetById(direct) ? direct : L.legacyThemes[direct]);
      const qw = q.get('weather');
      const hasMoment = qw === 'live' || !!weatherById(qw) ||
        (q.has('time') && parseHM(q.get('time')) != null) || validDate(q.get('date'));
      // Keep explicit climate and legacy theme links, including only a time/date.
      const plainInit = mapped === 'plain' || (!presetById(mapped) && !hasMoment);
      if (plainInit) {
        // 无特效深链优先于 weather / time / date / theme（固定标准日光，不接受覆盖）
        state.preset = 'plain'; state.weather = 'clear'; state.live = null; state.date = today; state.minutes = 720;
      } else if (mapped) {
        const pr = presetById(mapped);
        if (pr) { state.preset = pr.id; state.weather = pr.weather; state.minutes = parseHM(pr.time); if (pr.date) state.date = pr.date; }
      }
      // explicit ?weather= / ?time= override (weather=live → fetch after boot)
      if (!plainInit) {
        if (qw === 'live') wantLive = true;
        else if (qw && weatherById(qw)) { state.weather = qw; state.preset = matchPreset(); }
        if (q.has('time') && parseHM(q.get('time')) != null) { state.minutes = parseHM(q.get('time')); state.preset = matchPreset(); }
        if (q.has('date') && validDate(q.get('date'))) { state.date = q.get('date'); state.preset = matchPreset(); }
        // ?weather=rain&time=18:40 (no explicit date): adopt the matching preset's representative date
        if (!q.has('date') && (qw || q.has('time'))) {
          const match = L.presets.find((x) => x.weather === state.weather && parseHM(x.time) === state.minutes);
          if (match) { state.preset = match.id; state.date = match.date || today; }
          else { state.preset = qw === 'live' ? 'live' : matchPreset(); }
        }
        if (qw === 'live' && !q.has('time')) state.preset = 'live';
      }
      state._wantLive = wantLive && !plainInit;
    } catch (e) { /* private mode */ }
    try {
      const q = localStorage.getItem('luojia_quality');
      if (q && ['auto', 'low', 'high'].includes(q)) state.quality = q;
    } catch (e) { /* noop */ }
    readLayerPrefs();
    try {
      const q2 = new URLSearchParams(location.search);
      if (q2.get('ui') === 'clean') state.uiHidden = true;
    } catch (e) { /* noop */ }
  }

  function onWindowError(ev) {
    const msg = ev && (ev.message || (ev.reason && (ev.reason.message || String(ev.reason))));
    if (msg) state.errors.push('window: ' + msg);
  }

  async function main() {
    readInitialMoment();
    await Promise.all([loadMeta(),syncLandmarksFromPlacement()]);
    buildMarkers();
    renderStaticLists();
    buildLayerUI();
    renderLayerPanel();
    buildClimateUI();
    bindUI();
    exposeDebug();
    applyUiHiddenClass();
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onWindowError);
    /* v6-lod: self-healing precipitation guard (1s) — if any path leaves rain/snow active or canvas visible
       outside its weather/plain state, force state + DOM back in sync. Cheap no-op when correct. */
    window.addEventListener('pageshow', function () { try { updatePrecip(); } catch (e) {} });
    setInterval(function () {
      try {
        const plain = state.preset === 'plain';
        const rainOn = !plain && state.weather === 'rain';
        const snowOn = !plain && state.weather === 'snow';
        if (!rainOn && (state.rain.active || state.rain.raf)) { state.rain.active = false; if (state.rain.raf) { cancelAnimationFrame(state.rain.raf); state.rain.raf = 0; } rainClear(); }
        if (!snowOn && (state.snow.active || state.snow.raf)) { state.snow.active = false; if (state.snow.raf) { cancelAnimationFrame(state.snow.raf); state.snow.raf = 0; } snowClear(); }
        if (!rainOn || !snowOn) enforcePrecipDom(rainOn, snowOn);
        if (app.dataset.weather !== state.weather) app.dataset.weather = state.weather;
        if (plain && app.dataset.plain !== '1') app.dataset.plain = '1';
        if (!plain && app.dataset.plain === '1') delete app.dataset.plain;
      } catch (e) { /* noop */ }
    }, 900);
    app.dataset.theme = state.preset;
    app.dataset.weather = state.weather;
    try {
      bootSkip.hidden = true;
      bootEnter.hidden = true;
      state.bootTarget = 10; state.bootShown = 1;
      requestAnimationFrame(bootTick);
      const htarget = readHashTarget();
      if (htarget && htarget.type === 'landmark') state.current = htarget.idx;
      else if (htarget && htarget.type === 'scene') { state.scene = htarget.slug; state.current = -1; }
      renderCurrent({ silentSwap: true });
      renderTourUI();
      await initCesium();
      renderClimateUI();
      if (state._wantLive) {
        showToast('正在获取实时天气（Open-Meteo · 3s 超时）…', 2200);
        loadLiveWeather({ auto: true });
      }
    } catch (err) {
      showBootError(err);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', main);
  else main();
})();

