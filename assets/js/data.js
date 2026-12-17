/* 珞珈 · 开放世界 — 内容与气候数据（v7：天气 / 时间轴 / 地标 / 场景 / 图层）
 * 坐标系统：campus ENU（米，+X 东 / +Y 北 / +Z 上），原点 = 114.35815°E, 30.542526°N。
 * 展示名只用公共地名 / 通用词 / 项目既有名；城市节点用中性公共名。
 * 太阳位置：按日期 + 北京时间 + 经纬度（30.5425°N, 114.35815°E）用 NOAA 近似算法实时计算。
 * 预设中的「秋日代表日」2026-11-07 用于还原秋晨 / 金黄昏 / 蓝调 / 雨夜 / 雪夜（大晴沿用今日）。
 */
window.LUOJIA = {
  origin: { lon: 114.35815, lat: 30.542526, h: 0 },
  geo: { lat: 30.5425, lon: 114.35815, tz: 8, tzName: 'Asia/Shanghai', place: '武汉 · 珞珈山' },
  presetDate: '2026-11-07',

  /* 场景预设（顶栏气候按钮 / 面板 8 枚）：time = 北京时间 HH:MM，weather = 天气态；plain = 无特效模式（固定标准日光） */
  presets: [
    { id: 'sunny', label: '大晴', icon: 'sun',   time: '12:00', weather: 'clear',  date: null,         desc: '正午大晴 · 高日照 · 清晰阴影' },
    { id: 'dawn',  label: '晨雾', icon: 'mist',  time: '07:10', weather: 'mist',   date: '2026-11-07', desc: '秋晨薄雾 · 低角度暖阳 · 湖面氤氲' },
    { id: 'dusk',  label: '金黄昏', icon: 'dusk', time: '17:20', weather: 'clear',  date: '2026-11-07', desc: '金黄昏 · 低角度暖阳 · 长影与剪影' },
    { id: 'blue',  label: '蓝调', icon: 'blue',  time: '18:05', weather: 'clear',  date: '2026-11-07', desc: '蓝调 · 日落之后 · 冷暖交界，灯火初上' },
    { id: 'night', label: '夜',   icon: 'moon',  time: '21:30', weather: 'clear',  date: '2026-11-07', desc: '夜 · 冷月光 · 窗灯与路灯 · 星月同框' },
    { id: 'rain',  label: '雨',   icon: 'rain',  time: '18:40', weather: 'rain',   date: '2026-11-07', desc: '雨夜 · 斜雨丝 · 湿润街面 · 远处闪电' },
    { id: 'snow',  label: '雪',   icon: 'snow',  time: '19:10', weather: 'snow',   date: '2026-11-07', desc: '雪 · 冷蓝冬夜 · 分层飘雪 · 暖灯' },
    { id: 'plain', label: '无特效', icon: 'plain', time: '12:00', weather: 'clear', date: null, chip: '标准', plain: true, desc: '无特效 · 固定标准日光 · 关闭天气 / 雨雪 / 晨昏 / 夜灯' },
  ],

  weathers: [
    { id: 'clear',  label: '晴',   icon: 'sun' },
    { id: 'cloudy', label: '多云', icon: 'cloud' },
    { id: 'mist',   label: '雾',   icon: 'mist' },
    { id: 'rain',   label: '雨',   icon: 'rain' },
    { id: 'snow',   label: '雪',   icon: 'snow' },
  ],

  /* 旧版 ?theme= 深链兼容 */
  legacyThemes: { sunny: 'sunny', dawn: 'dawn', dusk: 'dusk', blue: 'blue', night: 'night', rain: 'rain', snow: 'snow', plain: 'plain' },

  overview: {
    id: 'overview',
    kicker: '序 · 珞珈山',
    name: '一座山，一片湖，一座校园。',
    en: 'Mount Luojia · East Lake · A campus in between',
    tag: '拖拽旋转，滚轮缩放。从地标开始探索，或打开「天气与时间」，看珞珈山从晨雾走到雪夜。',
    aerial: { cam: [760, -1050, 500], tgt: [30, -120, 55] },
  },

  /* 探索场景（v7）：点击平滑飞行；#scene-<slug> 深链；只改相机，不改天气/图层。机位为 ENU 米。 */
  scenes: [
    {
      slug: 'yingding', name: '樱顶·老图', en: 'Yingding · Old Library',
      tag: '绿瓦塔楼与百步石阶，樱顶之上，珞珈山的百年剪影。',
      cam: [25, -112, 113], tgt: [0, -4, 92],
    },
    {
      slug: 'youyi', name: '信息学部·友谊广场', en: 'Info Campus · Youyi Plaza',
      tag: '友谊广场、教一楼与信息学部图书馆围合的新校园客厅。',
      cam: [-235, -1830, 150], tgt: [-235, -1520, 35],
    },
    {
      slug: 'lingbo', name: '凌波门·环湖路', en: 'Lingbo Gate · Lakeside Road',
      tag: '临湖石阶、栈桥与环湖绿道，东湖边的清晨与黄昏。',
      cam: [360, 400, 95], tgt: [860, 340, 22],
    },
    {
      slug: 'luoyu', name: '珞喻路·交通走廊', en: 'Luoyu Road · Transit Corridor',
      tag: '地面道路、高架与下穿在街道口一带交汇的交通走廊。',
      cam: [-470, -1300, 520], tgt: [-810, -1560, 35],
    },
    {
      slug: 'forest', name: '珞珈山·森林', en: 'Mount Luojia · Forest',
      tag: '从山腰望下去，密林、樱花与老建筑叠在一起。',
      cam: [300, -345, 185], tgt: [85, -185, 79],
    },
    {
      slug: 'bayi', name: '八一路·校门', en: 'Bayi Road · Gate',
      tag: '八一路下穿、正门广场与石牌坊一线。',
      cam: [-615, -824, 86], tgt: [-524, -756, 30],
    },
  ],

  /* 图层（v7）：只切对应 tileset 根节点，不整包重载；顺序 = 渲染顺序。 */
  layers: [
    { id: 'heroes', name: '地标与重点建筑', desc: '老图、老斋舍、信息学部等' },
    { id: 'ctx', name: '建筑（校园+城市）', desc: '校园与周边街区建筑' },
  { id: 'traffic', name: '道路与桥隧', desc: '地面道路、高架、隧道与天桥' },
  { id: 'forest', name: '森林与绿地', desc: '珞珈山林木与校园绿地' },
  { id: 'env', name: '地面与水面', desc: '地形、铺装、运动场与湖面' },
  { id: 'boundary', name: '武大边界', desc: '青玉光栅围墙 · 墨青基座 · 月白顶轨' },
  { id: 'markers', name: '地标标记', desc: '场景中的地标名牌' },
],

  /* 道路与桥隧图例（4 类；取色对齐 traffic 层实测材质：asphalt #46494E+#B2AC9D / concrete #BCBEC0+#E6E4DE / asphalt_tun #34373C+#7A8088 / plaza #BEB6A5+#CCD4DC，仅在图层面板内展示） */
  roadsLegend: [
    { id: 'ground', label: '地面道路', color: '#6b7075', style: 'solid' },
    { id: 'viaduct', label: '高架 · 桥', color: '#c4c6c8', style: 'solid' },
    { id: 'tunnel', label: '隧道 · 下穿', color: '#46505a', style: 'dash' },
    { id: 'bridge', label: '人行天桥 · 地道', color: '#c9b89c', style: 'dot' },
  ],

  /* 地标（顺序即编号；library_main 仅在 tileset/placement.json 含该 hero 时出现 → 自动 12 / 13 切换）
   * cam/tgt 为 ENU 米；竖屏时自动拉远。
   * x / y / markerZ 在运行时由 placement.json 覆盖（保持与 tileset 同步）。
   * hist = 早期建筑徽标（樱顶 4 处：老图书馆 / 老斋舍 / 文学院 / 法学院；早期建筑 3 处：理学楼 / 行政楼 / 宋卿体育馆）。
   * 均为「武汉大学早期建筑 · 全国重点文物保护单位（2001）」；histTitle 为统一 tooltip。 */
  landmarks: [
    {
      id: 'old_library', no: '01', name: '老图书馆', en: 'Old Library · 1935', hist: '早期建筑 · 樱顶', histTitle: '武汉大学早期建筑 · 全国重点文物保护单位（2001）；位于樱顶',
      tag: '1935 年落成的绿瓦塔楼，樱顶之上，珞珈山的百年剪影。',
      x: 0, y: 0, markerZ: 121.9, cam: [25, -112, 113], tgt: [0, -4, 92],
    },
    {
      id: 'old_dorm', no: '02', name: '老斋舍', en: 'Old Dormitory · 1931 · Cherry Blossom Castle', hist: '早期建筑 · 樱顶', histTitle: '武汉大学早期建筑 · 全国重点文物保护单位（2001）；位于樱顶',
      tag: '依山而筑的四段斋舍与三座券拱亭楼，百步石阶通向樱顶。',
      x: 15.5, y: -66.5, markerZ: 95.7, cam: [-85, -172, 92], tgt: [18, -66, 80],
    },
    {
      id: 'wenxueyuan', no: '03', name: '文学院', en: 'School of Literature · 1931', hist: '早期建筑 · 樱顶', histTitle: '武汉大学早期建筑 · 全国重点文物保护单位（2001）；位于樱顶',
      tag: '老图之东，绿瓦回廊围合一方天井，翼角轻翘。',
      x: 89.53, y: -2, markerZ: 109.7, cam: [118, -92, 104], tgt: [89, -2, 92],
    },
    {
      id: 'faxueyuan', no: '04', name: '法学院', en: 'School of Law · 1936', hist: '早期建筑 · 樱顶', histTitle: '武汉大学早期建筑 · 全国重点文物保护单位（2001）；位于樱顶',
      tag: '老图之西，沉稳的北式飞檐与斜角立柱，与文学院遥相对望。',
      x: -61.8, y: -31.82, markerZ: 109.7, cam: [-105, -110, 103], tgt: [-62, -32, 91],
    },
    {
      id: 'library_science', no: '05', name: '理学楼', en: 'Science Building · 1931', hist: '早期建筑', histTitle: '武汉大学早期建筑 · 全国重点文物保护单位（2001）',
      tag: '天圆地方——20 米石色穹顶，与行政楼的方形屋顶对望。',
      x: 227.32, y: -7.87, markerZ: 91.5, cam: [268, -105, 96], tgt: [227, -8, 80],
    },
    {
      id: 'admin_building', no: '06', name: '行政楼', en: 'Administration Building · 1936', hist: '早期建筑', histTitle: '武汉大学早期建筑 · 全国重点文物保护单位（2001）',
      tag: '九一二中轴尽端，蓝瓦重檐与双圆顶，红白蓝三色相间。',
      x: 268.69, y: -311.19, markerZ: 95.0, cam: [252, -198, 98], tgt: [269, -311, 76],
    },
    {
      id: 'songqing_gym', no: '07', name: '宋卿体育馆', en: 'Songqing Gymnasium · 1936', hist: '早期建筑', histTitle: '武汉大学早期建筑 · 全国重点文物保护单位（2001）',
      tag: '一道绿色抛物线——三铰拱钢架托起弧形大屋顶。',
      x: -187.4, y: -215.8, markerZ: 64.0, cam: [-272, -230, 64], tgt: [-187, -216, 52],
    },
    {
      id: 'wanlin_museum', no: '08', name: '万林艺术博物馆', en: 'Wanlin Art Museum · 2015',
      tag: '一块“飞来石”，48 米悬挑横卧山坡，银灰铝板映着天光。',
      x: -57.1, y: -398.8, markerZ: 68.2, cam: [-190, -470, 92], tgt: [-57, -399, 46],
    },
    {
      id: 'luojia_gate', no: '09', name: '校门', en: 'Luojia Gate · Bayi Road',
      tag: '八一路上的四柱三间石牌坊，石额题着“国立武汉大学”。',
      x: -524.3, y: -756.5, markerZ: 38.9, cam: [-565, -794, 51], tgt: [-524, -756, 29],
    },
    {
      id: 'xinghu_lab', no: '10', name: '星湖综合实验楼', en: 'Xinghu Laboratory Building',
      tag: '信息学部西区的 17 层塔楼。测绘遥感信息工程全国重点实验室主楼位于运动场西侧。',
      x: -752, y: -1426, markerZ: 122.6, cam: [-548, -1440, 104], tgt: [-752, -1426, 80],
    },
    {
      id: 'water_lab', no: '11', name: '水资源国重大楼', en: 'Water Resources National Key Building',
      tag: '白色石材与深灰玻璃，水资源工程与调度全国重点实验室所在地。',
      x: -117, y: 221, markerZ: 72.8, cam: [-133, 130, 82], tgt: [-117, 218, 56],
    },
    {
      id: 'taikang_biomed', no: '12', name: '泰康生命医学中心', en: 'Taikang Center for Life & Medical Sciences',
      tag: '2025 年启用，22 层塔楼立于医学部，聚焦生命与健康。',
      x: -770, y: 1633, markerZ: 132.2, cam: [-742, 1450, 112], tgt: [-770, 1633, 84],
    },
    {
      id: 'library_main', no: '13', name: '图书馆总馆', en: 'Main Library · A–E',
      tag: '万林之南、物理学院之北，A–E 栋围合庭院的新馆，珞珈山下的知识客厅。',
      x: -58, y: -546, markerZ: 101.6, cam: [0, -815, 165], tgt: [-66, -552, 56],
    },
    {
      id: 'zhongnan_hospital', no: '14', name: '武汉大学中南医院', en: 'Zhongnan Hospital',
      tag: '沿东湖路看向中南医院，门诊楼与住院楼分布在湖畔。',
      x: -868.82, y: 1390.57, markerZ: 99, cam: [-775,1055,268], tgt: [-947,1488,56],
    },
    {
      id: 'campus_hospital', no: '15', name: '武汉大学医院（文理学部）', en: 'Wuhan University Hospital',
      tag: '从物理学院往东南走，校医院坐落在文理学部的坡地上。',
      x: 35.11, y: -740.77, markerZ: 79, cam: [70,-848,104], tgt: [35,-743,58],
    },
  ],

  /* 夜间灯光配色（暖窗 / 路灯） */
  lightTints: ['#ffd08a', '#ffc27a', '#ffe2b0', '#ffb46a', '#ffe9c8'],
  phaseLabels: { day: '白昼', dawn: '晨', dusk: '暮', twilight: '蓝调', night: '夜' },
};
