/* 三國將臣錄 —— H5 試玩原型 v0.7
   滿屏佈局：視口列數鎖 9（＝144 邏輯 px 寬，人物纔夠大），視口行數隨屏高擴展（10 起），格距恆 16 邏輯 px，HUD 吸收餘數
   世界＝15 列 × (視口行數＋6) 行，比手機屏大一圈：鏡頭跟着人走，城池擺位每關自己寫，敵兵四面進兵
   v0.6：城牆全部換成俯視古代房子（場外碎片牆＝可拆民房，大本營房區＝四面耐久）；障礙全 2D 俯視；
        過關改爲"十分鐘內全殲敵軍"；敵將出擊彈窗（頭像＋介紹＋武力值）；兵器聲／喊聲／勝利號角的合成音效
   素材走 assets_v2/（原畫每格 128 px，一像素對一像素，不量化） */
(function () {
'use strict';

var COLS = 9, T = 16, ROWS = 12, HUD = 66, MINROWS = 10, FOOT = 16; var freeze = 0;   /* ?hold=1：無頭截圖把推進完的那一幀釘住，不然等到截圖時早已跑到別的時刻 */
var animOff = 0;   /* ?anim=N：只把人物動作整體推 N 幀、不動模擬。用來做"差異必須落在四肢"的正/負對照 */
var W = COLS * T, H = ROWS * T + HUD + FOOT;      /* 視口（＝手機屏）邏輯尺寸 */
var WCOLS = 15, WROWS = 20;                        /* 世界比視口大一圈：鏡頭只照到 COLS×ROWS，剩下的靠人走圖 */
var WW = WCOLS * T;                                /* 世界寬（邏輯 px）；世界高＝WROWS*T，隨行數變 */
var cam = { x: 0, y: 66 };                         /* 視口左上角在世界座標裏的位置（x 從 0 起，y 從 HUD 起） */
var cv = document.getElementById('cv');
var ctx = cv.getContext('2d');
var bootCanvas = document.createElement('canvas'); bootCanvas.width = 414; bootCanvas.height = 894;
var boot = null, bootDisplay = { x: 0, y: 0, w: 0, h: 0 };
var bootToastText = '', bootToastT = 0;
var S = 3, dpr = Math.min(3, window.devicePixelRatio || 1);
var OFFX = 0, FLDW = COLS * T;   /* 橫屏等矮屏：戰場按高度定標後左右留白（邏輯 px）；FLDW＝畫布實際能裝下的邏輯寬 */

/* 像素圖集（pixel.js）；缺庫＝無素材，全部走程序化兜底畫法 */
var PX = window.PIX || { has: function () { return false; }, draw: function () { return false; }, drawBox: function () { return false; }, drawCell: function () { return false; }, aspect: function () { return 1; } };
if (window.PIX) {
  /* 原畫 v2：一個兵種一張圖（4 行＝朝向，4 列＝動作幀），不再四類擠在同一張裏。
     人物表掛 norm='sheet'＝整表中位高統一縮放（舉刀幀不再把身體壓小＝關羽忽大忽小的修法）；
     NPC 一張表裝四個角色，norm='row4' 每 4 格各算各的中位。道具/寶箱不掛（保持每格定高）。 */
  ['e_inf', 'e_arc', 'e_cav', 'e_gen', 'h_fei', 'h_lubu']
    .forEach(function (k) { PIX.load(k, 'assets_v2/' + k + '.png', undefined, undefined, 'sheet'); });
  ['h_guan', 'h_zhao', 'h_huanggai', 'h_huangzhong', 'h_jiangwei', 'h_zhugeliang']
    .forEach(function (k) { PIX.load(k, 'assets_v2/' + k + '.png?v=53', undefined, undefined, 'sheet'); });
  PIX.load('h_machao_v2', 'assets_v2/h_machao_v2.png?v=53', undefined, undefined, 'sheet', true);
  PIX.load('h_guanxing', 'assets_v2/h_guanxing.png?v=50', undefined, undefined, 'sheet');
  PIX.load('h_adou', 'assets_v2/h_adou.png?v=50', undefined, undefined, 'sheet');
  PIX.load('straw_boat', 'assets_v2/straw_boat.png?v=50', false, 1);
  PIX.load('npc', 'assets_v2/npc.png?v=50', undefined, undefined, 'row4');
  PIX.load('npc_zhouyu', 'assets_v2/npc_zhouyu.png?v=53', undefined, undefined, 'sheet', true);
  PIX.load('npc_extra', 'assets_v2/npc_extra.png?v=53', undefined, undefined, 'row4', true);
  PIX.load('npc_guanping', 'assets_v2/npc_guanping.png?v=53', undefined, undefined, 'sheet', true);
  PIX.load('npc_fazheng', 'assets_v2/npc_fazheng.png?v=53', undefined, undefined, 'sheet', true);
  PIX.load('props', 'assets_v2/props.png?v=50');
  ['gate-dongling-v77.png', 'gate-luoyang-v77.png', 'gate-sishui-v77.png', 'gate-xingyang-v77.png', 'gate-yellowriver-v77.png']
    .forEach(function (f, i) { PIX.load('gate' + i, 'assets_v2/' + f, false, 1, undefined, true); });
  PIX.load('gateRuin', 'assets_v2/gate-ruin.png?t=' + Date.now(), false, 1, undefined, true);
  PIX.load('shield', 'assets_v2/shield.png?v=22', false, 1);
  PIX.load('xt', 'assets_v2/xt.png?v=35', false, 1);
  PIX.load('sword', 'assets_v2/sword.png?v=53', false, 1, undefined, true);
  PIX.load('fire', 'assets_v2/fire.png?v=35', false);
  PIX.load('water', 'assets_v2/water.png?v=45', true);
  /* 俯視古代房子＝滿格平鋪的原畫（4 檔損壞 × 4 色變體），整張都不許摳：
     摳了會順着瓦縫往裏灌，把屋頂啃成網。場外民房與大本營房區共用這一張。 */
  PIX.load('house', 'assets_v2/house.png', true);
  /* 障礙物＝純俯視 2D（石堆／松樹冠／巖脊／拒馬），黑底自動摳掉 */
  PIX.load('terr3', 'assets_v2/terr3.png?v=50');
  /* 村莊地圖（參考他給的 RPG 村莊圖）：地面磚（草地/碎石路/水/泥地，滿格不透明一張都不許摳）
     ＋點綴物（柵欄/井/木堆/罐/石/花/草垛，透明底正常切片） */
  PIX.load('vg', 'assets_v2/village_ground.png?v=53', true);
  PIX.load('vp', 'assets_v2/village_props.png?v=51');
  PIX.load('bridge', 'assets_v2/bridge.png?v=50', true);
  PIX.load('deck', 'assets_v2/deck.png?v=50', false, 1);
  /* 敵將頭像＝4×4 大圖 1024²（一格 256 px，一人一格），彈窗要能看清臉 */
  PIX.load('boss', 'assets_v2/boss-v69.png', true, 4);
}

var C = {
  dirt: '#c7a77a', dirt2: '#b8956a', grass: '#3e9b4f', grass2: '#24683a',
  brick: '#a65a2e', brick2: '#7a3f1f', stone: '#9a9a9a', stone2: '#5a5a5a',
  rub: '#6b5a44', water: '#5fa8c8', water2: '#3a6ea5',
  red: '#c0392b', darkred: '#7b1e17', cream: '#f4efe2', ink: '#1c1c1c',
  skin: '#f0c8a0', armor: '#6e7a88', gold: '#e0c46a', yellow: '#e8c33a',
  blue: '#3a6ea5', purple: '#8a5fc0', white: '#ffffff'
};

/* 格子類型（數值是對外校驗尺子 __GRID 讀的協議號，不能改）：
   HOUSE＝場外草堆（可拆，拆完就是空地）；WALL＝大本營城牆（四面各有耐久，塌光＝屋塌）。 */
var EMPTY = 0, HOUSE = 1, STONE = 2, WALL = 3, WATER = 4, RUBBLE = 5, MOUNT = 6, PINE = 7, ABAT = 8;
/* 兩種新地形（設計劇本 §6.3 的「高臺」與「火柵」，第 3／7 章的signature 機制要靠它們）：
   ABUT＝墩臺，不可走、不可拆，但站在那一格的弓兵射程 ×1.5（定軍山「高臺射程×1.5」）；
   BURN＝火柵，不可走，會把貼着火的敵人與民房燒掉，自己按 burnT 秒燒盡退場（濮陽火／赤壁火船）。
   編號接在 8 後面＝不動 __GRID 校驗尺子的既有協議號。 */
var ABUT = 9, BURN = 10;
/* 視野限制（§6.3 沙暴 5 格／夜戰 6 格）：GRID＝null 表示不限制，否則是一張 "c,r"→1 的可見表。
   放在這裡是因為 draw 與 AI 都要讀它，而 AI 只讀不寫（寫在 updateFog）。 */
var GRID = null;
function solidAt(t) { return t === HOUSE || t === STONE || t === WALL || t === WATER || t === MOUNT || t === PINE || t === ABAT || t === ABUT || t === BURN; }
/* 能被拆的：民房＋拒馬（§6.3）；石堆／山岩／松樹／墩臺／火柵拆不動 */
function breakable(t) { return t === HOUSE || t === ABAT; }

/* 遊戲名（11-25 他定：三國將臣錄）。屏上標題、分享文案、頁title 全讀這一枚，
   免得再出現「改了畫面的字、分享出去還是舊名」那種兩處口徑。 */
var GAME_TITLE = '一將當關';
var GAME_SUB = '看到好名將，守得住孤城';

var BASE = { c0: 5, c1: 9, r0: 16, r1: 18 };      /* 大本營＝外牆環，5 列 × 3 行（世界座標） */
var KEEP = { c0: 6, c1: 8, r0: 17, r1: 17 };      /* 內城＝主角那一格院子，中間只留 NPC */
var LORD = { c: 7, r: 17 };
var SPAWN = { c: 7, r: 13 };
/* 城池擺在哪一格由關卡數據自己寫（base/spawn），不再永遠貼在屏幕下方；
   負行號＝從世界下緣往上數，保證"貼城南"這一檔在任何屏高都成立。 */
function lay(v, n) { return v < 0 ? n + v : v; }
function layout(nr) {
  ROWS = nr; H = ROWS * T + HUD + FOOT;
  WROWS = Math.max(20, nr + 6);
  var L = (level && level.def) ? level.def : LEVELS[0];
  var b = L.base || [5, -4], s = L.spawn || [b[0] + 2, lay(b[1], WROWS) - 3];
  if (L.special === 'awakening' && L.room) {
    BASE.c0 = L.room[0]; BASE.r0 = L.room[1]; BASE.c1 = L.room[2]; BASE.r1 = L.room[3];
    KEEP.c0 = BASE.c0 + 1; KEEP.c1 = BASE.c1 - 1; KEEP.r0 = BASE.r0 + 1; KEEP.r1 = BASE.r1 - 1;
    LORD.c = Math.floor((BASE.c0 + BASE.c1) / 2); LORD.r = Math.floor((BASE.r0 + BASE.r1) / 2);
    SPAWN.c = LORD.c; SPAWN.r = LORD.r;
  } else {
    BASE.c0 = b[0]; BASE.c1 = b[0] + 4; BASE.r0 = lay(b[1], WROWS); BASE.r1 = BASE.r0 + 2;
    KEEP.c0 = BASE.c0 + 1; KEEP.c1 = BASE.c1 - 1; KEEP.r0 = BASE.r0 + 1; KEEP.r1 = BASE.r0 + 1;
    LORD.c = BASE.c0 + 2; LORD.r = BASE.r0 + 1;
    SPAWN.c = Math.max(0, Math.min(WCOLS - 1, s[0]));
    SPAWN.r = Math.max(0, Math.min(WROWS - 1, lay(s[1], WROWS)));
  }
  followCam(true);
}
/* 鏡頭＝跟着人走，四邊拉不出世界。位置取整像素，別把格子推成半像素。 */
function camMax() { return { x: Math.max(0, (WCOLS - COLS) * T), y: Math.max(HUD, HUD + (WROWS - ROWS) * T) }; }
function followCam(snap) {
  var M = camMax(), px = P ? P.x : cx(SPAWN.c), py = P ? P.y : HUD + SPAWN.r * T + T / 2;
  var tx = Math.max(0, Math.min(M.x, px - W / 2)), ty = Math.max(HUD, Math.min(M.y, py - ROWS * T / 2));
  if (snap) { cam.x = Math.round(tx); cam.y = Math.round(ty); return; }
  cam.x = Math.round(cam.x + (tx - cam.x) * .16);
  cam.y = Math.round(cam.y + (ty - cam.y) * .16);
  cam.x = Math.max(0, Math.min(M.x, cam.x)); cam.y = Math.max(HUD, Math.min(M.y, cam.y));
}
/* 一格是不是壓在城池（含環外一格緩衝）上：緩衝帶裏不許長障礙，否則敵兵繞牆會被自己人堵死 */
function inKeepZone(c, r) { return c >= BASE.c0 - 1 && c <= BASE.c1 + 1 && r >= BASE.r0 - 1 && r <= BASE.r1 + 1; }

var fires = [];                                   /* 火柵格子：{c,r,t}，t＝還燒幾秒 */
var grid, sideOf, wall, wallMax = 25, hdmg = {}, destroyed = {};   /* hdmg＝民房損壞進度；destroyed＝已拆平，跨旋轉重建不復活 */
var P, enemies, arrows, chests, fx, level, state, elapsed, stars, hintT, tip, plaqueT, resKind, reviveUsed, shakeT, kills, chestT, bossCard, bossT, alertT, alertSide, bossBox;

/* ---------------------------------------------------------------- 關卡
   過關條件（v0.6 起）＝十分鐘內把這一關的敵軍全部殲滅：total 是寫死的敵軍總數，
   波次＋流兵加起來發到 total 就停，場上清零＝過關；時辰到了還有殘敵＝敗。
   下面這三行 wall／total 是量出來的，不是拍的（bot＝會回防／會撿箱，
   `TIMES=600,600,600 node /tmp/sweep.js 6 bot 0,1,2`，6 種子×3 關，2026-11-24）：
     涿郡   wall 420／total 56 → 3/6 勝（敗因 屋塌 2、跑滿 600s 1），均殲 45 只／279 s ＝ 0.16 只每秒
     虎牢關 wall 300／total 120 → 3/6 勝（敗因全是 命盡），均殲 89 只／105 s ＝ 0.85 只每秒
     長坂坡 wall 420／total 80 ＋流兵 3.0s／cap 15 → 0/6 勝（命盡 4、屋塌 1、跑滿 1），均殲 39 只／192 s
   演進：200/200/260 那版 12 把只贏 1 把（屋舍 40～110 秒就塌，全殲指標根本跑不完）；
   300/300/420 ＋ 72/120/110 是 0/4、1/4、0/4。長坂坡 0/6 是**已知未解**：bot 三條命在
   190 秒內耗盡，不是數值不夠，是它不會躲騎兵海——這一關的鬆緊等他手機上手再定，
   不拿 bot 的噪聲先改數值。改任何一個數都要重跑上面那條命令。 */
/* 關卡表（11-25 起照設計劇本 §8 九章＋隱藏空城＋番外荊州全部落地）。
   前三關的 wall／total 是 bot 量出來的（見上方註釋），後面幾章按同一條坡度排：
   殲滅名額 36→92、城防 260~460、時辰 210~300 s。每章自帶一個 §6.3/§8 的新機制欄位：
     fog:N＝視野壓到 N 格（潼關沙暴 5／五丈原夜戰 6）　　rain:true＝大雨（上方谷，連弩卡弦只給 2 s）
     fire:{at,row,dir,iv}＝火柵推進（濮陽，每 iv 秒燒過一排）　water:true＝江面/船格（赤壁、荊州）
     abut:true＝墩臺（定軍山，弓兵站上去射程 ×1.5）　　　　shot:true＝主角自帶遠程（黃忠限定）
     win:'survive'＝撐過 surviveT 秒就過關（五丈原「續命」、空城），不必全殲
     noKill:true＝禁攻（空城：揮兵器只擋不殺）　　　　　chestEvery:N＝幾殺保底一箱（赤壁箱量 ×2）
     rocket:true＝連弩變火箭（赤壁）　　　　　　　　　　　bias:[…]＝寶箱樣式偏向（首掉哪件寫在第一格）
   新欄位缺省＝不啟動，所以舊三關的行為一格沒動。 */
var CHAPTERS = ['桃園結義・烽火初燃', '諸侯逐鹿・火起濮陽', '赤壁鏖兵・鼎足初定', '漢中風雲・將星隕落', '蜀漢餘暉・後主覺醒'];
var CHAPTER_COLORS = ['#5fd36f', '#e0c46a', '#5fa8c8', '#b77ac9', '#d96a52'];
function wv(t, kind, n, from) { return { t: t, kind: kind, n: n, from: from }; }
var LEVELS = [
  {
    id: 'zhuo', chapter: 1, name: '涿郡', sub: '桃園初陣', banner: '桃園初陣', protect: '劉備', hero: '張飛', time: 210, wall: 420, total: 42,
    base: [5, -4], spawn: [7, -7], sides: ['N', 'W', 'E'], bosses: [], archers: [],
    waves: [wv(1, 'inf', 3, 'N'), wv(7, 'inf', 3, 'W'), wv(13, 'inf', 3, 'E'), wv(19, 'inf', 4, 'N'), wv(28, 'cav', 2, 'W'), wv(38, 'inf', 4, 'E')],
    flow: { at: 10, iv: 3.2, n: 2, kinds: ['inf', 'inf', 'cav'], cap: 10 },
    tips: ['拖動屏幕走位，鏡頭會跟著你', '正面自動砍、自動擋；背面挨一下掉一條命', '步兵在砸屋！回防守住發光缺口', '三分半內全殲敵軍，三星看你掉幾條命']
  },
  {
    id: 'yingchuan', chapter: 1, name: '潁川', sub: '黃巾烈火', banner: '黃巾烈火', protect: '盧植', hero: '關羽', time: 220, wall: 380, total: 52,
    base: [5, -4], spawn: [7, -7], sides: ['N', 'W', 'E'],
    fire: { at: 24, row: 3, dir: 1, iv: 6.0, holes: 4 },
    bosses: [{ kind: 'gen', hp: 84, t: 30, from: 'N', name: '張角', pic: 0, wu: 91, title: '黃巾道首 · 大賢良師', intro: '火頭借著蘆葦與風勢逼近，先斷他的火路。' }],
    archers: [{ c: 2, r: 6 }, { c: 12, r: 6 }, { c: 4, r: 14 }, { c: 10, r: 14 }],
    waves: [wv(2, 'inf', 3, 'N'), wv(10, 'inf', 3, 'W'), wv(18, 'arc', 2, 'E'), wv(28, 'cav', 2, 'N'), wv(40, 'inf', 4, 'E'), wv(54, 'arc', 2, 'W'), wv(70, 'cav', 2, 'N')],
    flow: { at: 12, iv: 4.6, n: 2, kinds: ['inf', 'arc', 'cav'], cap: 9 },
    tips: ['蘆葦與火船會把火線推向糧寨', '弓手拉弓時有紅線，橫向走位躲開', '關羽掃面寬，適合站在糧寨前攔人', '火格不能走，留著來的縫就是退路']
  },
  {
    id: 'hulao', chapter: 2, name: '虎牢關', sub: '三英戰呂布', banner: '三英戰呂布', protect: '袁紹', hero: '劉備', time: 240, wall: 300, total: 180, spawnRate: 1.35,
    team: ['關羽', '張飛'],
    base: [5, 8], spawn: [7, 5], sides: ['N', 'W', 'E', 'S'],
    bosses: [{ kind: 'gen', hp: 220, t: 28, from: 'N', name: '呂布', pic: 1, wu: 100, title: '飛將 · 幷州狼騎', intro: '第一次登場，三英聯手也要頂住這陣衝擊。' },
             { kind: 'gen', hp: 320, t: 150, from: 'S', name: '呂布', pic: 1, wu: 100, title: '飛將 · 再臨虎牢', intro: '第二次出場，耐久更高，戰場只剩最後一波死戰。' }],
    archers: [{ c: 3, r: 7 }, { c: 11, r: 7 }, { c: 3, r: 12 }, { c: 11, r: 12 }],
    waves: [wv(1, 'inf', 5, 'N'), wv(6, 'cav', 4, 'E'), wv(12, 'inf', 6, 'W'), wv(20, 'arc', 4, 'N'),
            wv(28, 'cav', 6, 'S'), wv(38, 'inf', 8, 'E'), wv(50, 'cav', 6, 'W'), wv(64, 'inf', 8, 'N'),
            wv(80, 'arc', 6, 'S'), wv(96, 'cav', 8, 'E'), wv(114, 'inf', 10, 'W'), wv(132, 'cav', 8, 'N'),
            wv(150, 'inf', 10, 'S'), wv(170, 'arc', 8, 'E'), wv(190, 'cav', 10, 'W'), wv(210, 'inf', 12, 'N')],
    flow: { at: 4, iv: 2.6, n: 3, kinds: ['inf', 'cav', 'inf'], cap: 30 }, bias: ['xb', 'nd', 'sh', 'xb'],
    tips: ['劉備主控，關羽與張飛跟隨並自動攻擊', '城防吃緊時，玄鐵能立即修牆', '呂布兩次出場，第二次耐久更高', '兵力持續增加，進城敵兵要優先清掉']
  },
  {
    id: 'xuzhou', chapter: 2, name: '徐州', sub: '雨夜守城', banner: '雨夜守城', protect: '陶謙', hero: '張飛', time: 230, wall: 360, total: 50,
    base: [5, -4], spawn: [7, -7], sides: ['N', 'W', 'E'], rain: true,
    bosses: [{ kind: 'gen', hp: 88, t: 32, from: 'E', name: '曹仁', pic: 2, wu: 89, title: '魏之虎將 · 守城如鐵', intro: '雨夜看不清遠路，他的兵卻專挑街巷縫隙鑽。' }],
    archers: [{ c: 2, r: 7 }, { c: 12, r: 7 }, { c: 5, r: 14 }, { c: 9, r: 14 }],
    waves: [wv(2, 'inf', 3, 'N'), wv(12, 'inf', 3, 'W'), wv(24, 'cav', 2, 'E'), wv(38, 'arc', 2, 'N'), wv(52, 'inf', 4, 'E'), wv(68, 'cav', 2, 'W')],
    flow: { at: 10, iv: 4.8, n: 2, kinds: ['inf', 'inf', 'cav'], cap: 9 },
    tips: ['雨夜泥地路窄，撞牆後會沿另一軸滑行', '曹仁會從東側街巷突入，聽到腳步先回頭', '百姓在城內，缺口比追殺更重要', '張飛攻速快，適合頂住連續步兵']
  },
  {
    id: 'puyang', chapter: 2, name: '博望坡', sub: '火燒博望', banner: '火燒博望', protect: '諸葛亮', hero: '關羽', time: 250, wall: 380, total: 56,
    base: [5, 9], spawn: [7, 6], sides: ['N', 'W', 'E'], fire: { at: 20, row: 3, dir: 1, iv: 5.5, holes: 3 },
    bosses: [{ kind: 'gen', hp: 90, t: 26, from: 'E', name: '夏侯惇', pic: 3, wu: 96, title: '獨眼蒼狼 · 博望先鋒', intro: '他率軍追入林道，火起時仍不肯捨棄追兵。' }],
    archers: [{ c: 2, r: 5 }, { c: 12, r: 5 }, { c: 4, r: 14 }, { c: 10, r: 14 }],
    waves: [wv(2, 'inf', 2, 'N'), wv(16, 'inf', 2, 'W'), wv(30, 'inf', 2, 'E'), wv(46, 'inf', 2, 'N'), wv(62, 'cav', 2, 'E'), wv(80, 'inf', 2, 'W'), wv(98, 'inf', 2, 'N'), wv(116, 'cav', 2, 'W')],
    flow: { at: 12, iv: 5.2, n: 1, kinds: ['inf', 'inf', 'cav'], cap: 6 }, bias: ['xb', 'sh', 'nd', 'xt'],
    tips: ['博望坡林道狹窄，火線會一路往南推', '諸葛亮在城內觀局，關羽負責守住林道口', '火格走不進去，只能從留著的縫過', '夏侯惇的紅痕招式必須躲，別硬接']
  },
  {
    id: 'changban', chapter: 3, name: '長坂坡', sub: '單騎救主', banner: '單騎救主', protect: '阿斗', hero: '趙雲', time: 240, wall: 420, total: 56,
    base: [2, 4], spawn: [4, 9], sides: ['N', 'E', 'S'],
    bosses: [{ kind: 'gen', hp: 96, t: 32, from: 'E', name: '張郃', pic: 4, wu: 92, title: '曹營五良將 · 儁乂', intro: '最會找你陣型的縫，忽東忽西，別把背留給他。' }],
    archers: [],
    waves: [wv(3, 'cav', 2, 'E'), wv(9, 'cav', 3, 'S'), wv(15, 'cav', 2, 'E'), wv(21, 'inf', 4, 'E'), wv(27, 'cav', 2, 'S'), wv(33, 'inf', 4, 'N'), wv(39, 'cav', 2, 'N'), wv(50, 'cav', 3, 'S')],
    flow: { at: 8, iv: 3.4, n: 2, kinds: ['cav', 'inf', 'inf'], cap: 12 }, bias: ['nd', 'nd', 'xb', 'sh'],
    tips: ['騎兵 0.3 秒撞碎一間屋，步兵要 2 秒', '這一關一個弓手沒有，全是衝城口的馬', '馬鐙一開主角上馬，跑得比平時快', '四分鐘全殲，張郃的紅痕招式必須躲']
  },
  {
    id: 'dangyang', chapter: 3, name: '當陽橋', sub: '喝斷橋梁', banner: '喝斷橋梁', protect: '劉備', hero: '張飛', time: 230, wall: 340, total: 54,
    base: [5, -4], spawn: [7, -7], sides: ['N', 'W', 'E'], bridge: { r: 10, c0: 6, c1: 8 },
    bosses: [{ kind: 'gen', hp: 96, t: 30, from: 'N', name: '許褚', pic: 5, wu: 97, title: '虎癡 · 曹操親衛', intro: '橋窄馬快，他寧可撞開拒馬也不肯繞路。' }],
    archers: [{ c: 2, r: 6 }, { c: 12, r: 6 }, { c: 3, r: 13 }, { c: 11, r: 13 }],
    waves: [wv(2, 'cav', 2, 'N'), wv(12, 'inf', 3, 'W'), wv(24, 'cav', 2, 'E'), wv(38, 'arc', 2, 'N'), wv(52, 'inf', 4, 'W'), wv(68, 'cav', 2, 'N')],
    flow: { at: 10, iv: 4.6, n: 2, kinds: ['cav', 'inf', 'arc'], cap: 9 },
    tips: ['木橋只有三格寬，騎兵會沿橋直衝', '拒馬能拖住馬，拆之前先看身後', '張飛正面掃面寬，守橋頭最合算', '劉備與百姓在城內，別追兵追過橋']
  },
  {
    id: 'jiangxia', chapter: 3, name: '江夏', sub: '樓船列陣', banner: '樓船列陣', protect: '孫權', hero: '黃蓋', time: 250, wall: 340, total: 66,
    base: [5, 11], spawn: [7, 8], sides: ['N', 'W', 'E'], water: true, boat: 'deck', decks: [[4, 7], [10, 7], [4, 12], [10, 12]],
    bosses: [{ kind: 'gen', hp: 86, t: 28, from: 'W', name: '蔡瑁', pic: 6, wu: 84, title: '荊州水軍都督', intro: '他熟悉每一道水寨，專從你顧不到的水路來。' },
             { kind: 'gen', hp: 82, t: 84, from: 'E', name: '張允', pic: 7, wu: 82, title: '荊州水軍將領', intro: '樓船相連，箭與火會沿甲板一路燒過來。' }],
    archers: [{ c: 2, r: 4 }, { c: 12, r: 4 }, { c: 2, r: 9 }, { c: 12, r: 9 }, { c: 7, r: 3 }],
    waves: [wv(2, 'inf', 3, 'N'), wv(14, 'cav', 2, 'W'), wv(28, 'arc', 3, 'E'), wv(44, 'inf', 3, 'N'), wv(60, 'cav', 2, 'W'), wv(78, 'arc', 3, 'E'), wv(96, 'inf', 4, 'N')],
    flow: { at: 10, iv: 5.0, n: 2, kinds: ['inf', 'cav', 'arc'], cap: 8 }, bias: ['xb', 'sh', 'nd', 'xt'],
    tips: ['你站在小甲板上，可在江面自由移動', '兩員敵將輪流從東西兩路登陸', '黃蓋揮刀範圍寬，守住樓船之間的缺口', '水師帥旗在城內，別被兩面包夾']
  },
  {
    /* 11-25 p20 口徑修正：本關 kills 恆 0（靠收箭取勝），面板頂部卻寫「全殲守城」＝假話。
       與五丈原／空城／麥城同一條規矩：殺不了人的關，標題要換成對應口徑。 */
    id: 'caochuan', chapter: 3, name: '濡須口', sub: '萬箭歸舟', banner: '萬箭歸舟', cityName: '濡須口', protect: '周瑜', hero: '諸葛亮', time: 120, wall: 300, total: 20,
    special: 'straw', winTitle: '滿載而歸', boat: true, fog: 4, base: [5, -4], spawn: [7, 14], sides: ['N', 'W', 'E'],
    stations: [
      { c: 3, r: 4, archers: [[1, 3], [1, 5], [2, 2], [2, 6]] },
      { c: 11, r: 6, archers: [[13, 5], [13, 7], [12, 4], [12, 8]] },
      { c: 3, r: 11, archers: [[1, 10], [1, 12], [2, 9], [2, 13]] },
      { c: 11, r: 13, archers: [[13, 12], [13, 14], [12, 11], [12, 15]] },
      { c: 7, r: 2, archers: [[5, 1], [6, 1], [8, 1], [9, 1]] }
    ],
    bosses: [], archers: [],
    waves: [wv(1, 'arc', 0, 'N')], flow: { at: 0, iv: 0, n: 0, kinds: ['arc'], cap: 0 }, bias: ['sh', 'xt', 'xb', 'nd'],
    tips: ['靠近一處岸邊開始借箭，每處只射兩千支', '收滿兩千支就回周瑜大本營繳箭', '再去下一處岸邊，五處共一萬支', '兩分鐘內完成，船只能走水面']
  },
  {
    id: 'chibi', chapter: 3, name: '赤壁', sub: '連環江', banner: '連環江', protect: '諸葛亮', hero: '趙雲', time: 270, wall: 340, total: 140, spawnRate: 1.9,
    base: [5, 10], spawn: [7, 7], sides: ['N', 'W', 'E'], water: true, boat: 'deck', rocket: true, denseFire: true, chestEvery: 4,
    decks: [[2, 5], [4, 6], [6, 5], [8, 5], [10, 6], [12, 5], [3, 9], [5, 8], [9, 8], [11, 9], [4, 13], [10, 13], [2, 14], [12, 14]],
    bosses: [{ kind: 'gen', hp: 108, t: 30, from: 'E', name: '曹仁', pic: 2, wu: 94, title: '魏之水軍統帥', intro: '他不沖陣，他等你自己把船連起來。' }],
    archers: [{ c: 2, r: 6 }, { c: 12, r: 6 }, { c: 2, r: 15 }, { c: 12, r: 15 }, { c: 7, r: 3 }],
    waves: [wv(2, 'inf', 2, 'N'), wv(16, 'inf', 2, 'W'), wv(32, 'inf', 2, 'E'), wv(48, 'inf', 2, 'N'), wv(64, 'cav', 2, 'E'), wv(82, 'inf', 2, 'W'), wv(100, 'inf', 2, 'E'), wv(118, 'cav', 2, 'N'), wv(136, 'inf', 2, 'W')],
    flow: { at: 10, iv: 2.8, n: 2, kinds: ['inf', 'inf', 'cav'], cap: 12 }, bias: ['xb', 'xb', 'sh', 'xt'],
    tips: ['江面火船會不斷燃起，火路就是敵人的絞肉線', '這一關的連弩是火箭，射程翻倍', '水上也會掉寶物，靠近即可拾取', '敵軍兵力翻倍，守住連環船之間的缺口']
  },
  {
    id: 'jingzhou', chapter: 3, name: '荊州', sub: '夜襲', banner: '夜襲', protect: '劉備', hero: '關羽', time: 290, wall: 280, total: 80,
    base: [5, 8], spawn: [7, 5], sides: ['N', 'W', 'E', 'S'], water: true, fog: 6,
    bosses: [{ kind: 'gen', hp: 116, t: 34, from: 'S', name: '曹仁', pic: 2, wu: 98, title: '魏之虎將 · 夜色偷城', intro: '四路兵同時進，江水那一路你之前沒守過。' }],
    archers: [{ c: 3, r: 5 }, { c: 11, r: 5 }, { c: 2, r: 11 }, { c: 12, r: 11 }, { c: 7, r: 3 }],
    waves: [wv(2, 'inf', 2, 'S'), wv(16, 'inf', 2, 'N'), wv(30, 'cav', 2, 'W'), wv(44, 'inf', 2, 'E'), wv(58, 'inf', 2, 'S'), wv(74, 'inf', 2, 'N'), wv(90, 'cav', 2, 'E'), wv(106, 'inf', 2, 'W'), wv(122, 'inf', 2, 'S'), wv(138, 'inf', 2, 'N')],
    flow: { at: 10, iv: 5.0, n: 1, kinds: ['inf', 'cav', 'inf', 'inf'], cap: 8 }, bias: ['sh', 'xb', 'nd', 'xt'],
    tips: ['夜霧只看六格，箭卻始終看得見', '南邊那一排是江水，第四入口就在那兒', '四面同時進兵，城防還是全場最薄', '關羽一刀兩傷、掃面最寬，站著就能擋一路']
  },
  {
    id: 'maicheng', chapter: 4, name: '麥城', sub: '孤騎突圍', banner: '孤騎突圍', cityName: '麥城', protect: '王甫', hero: '關羽', time: 180, wall: 320, total: 90,
    special: 'retreat', noWallLoss: true, rain: true, fog: 5, bridge: { r: 11, c0: 6, c1: 8 }, base: [5, 8], spawn: [7, 11], sides: ['N', 'W', 'E', 'S'],
    bosses: [{ kind: 'gen', hp: 96, t: 24, from: 'N', name: '呂蒙', pic: 8, wu: 93, title: '白衣渡江 · 吳大都督', intro: '烽煙四起，他要把每一條退路都變成死路。' },
             { kind: 'gen', hp: 88, t: 88, from: 'E', name: '潘璋', pic: 9, wu: 88, title: '吳之伏兵將領', intro: '斷橋之後，追兵仍會從泥地兩側包上來。' }],
    archers: [{ c: 2, r: 5 }, { c: 12, r: 5 }, { c: 2, r: 13 }, { c: 12, r: 13 }],
    waves: [wv(2, 'cav', 3, 'N'), wv(14, 'inf', 4, 'W'), wv(28, 'arc', 3, 'E'), wv(44, 'cav', 3, 'S'), wv(62, 'inf', 5, 'N'), wv(82, 'arc', 3, 'W'), wv(104, 'cav', 4, 'E')],
    flow: { at: 8, iv: 3.8, n: 2, kinds: ['cav', 'inf', 'arc'], cap: 12 }, win: 'survive', surviveT: 180, winTitle: '孤騎突圍', bias: ['nd', 'sh', 'xb', 'xt'],
    tips: ['這一關敵人會追你，別站在城裏等', '三分鐘內保住三條命，王甫與殘部就會突圍', '雨夜只能看五格，馬蹄與弓線是預警', '馬鐙能拉開距離，玄鐵來不及補牆就先別撿']
  },
  {
    id: 'tongguan', chapter: 4, name: '潼關', sub: '雪割鬚', banner: '雪割鬚', protect: '諸葛亮', hero: '馬超', time: 270, wall: 340, total: 66,
    base: [5, 9], spawn: [7, 6], sides: ['N', 'W', 'E', 'S'], fog: 5, snow: true, bridge: { r: 12, c0: 6, c1: 8 },
    bosses: [{ kind: 'gen', hp: 100, t: 28, from: 'S', name: '許褚', pic: 5, wu: 97, title: '虎癡 · 曹操親衛', intro: '看不見他的時候，他已經撞到你面前了。' }],
    archers: [{ c: 3, r: 5 }, { c: 11, r: 5 }, { c: 3, r: 14 }, { c: 11, r: 14 }],
    waves: [wv(3, 'cav', 2, 'N'), wv(18, 'inf', 2, 'W'), wv(34, 'cav', 2, 'S'), wv(50, 'inf', 2, 'E'), wv(66, 'inf', 2, 'N'), wv(84, 'cav', 2, 'W'), wv(102, 'inf', 2, 'S'), wv(120, 'inf', 2, 'E')],
    flow: { at: 12, iv: 5.0, n: 1, kinds: ['cav', 'inf', 'inf'], cap: 8 }, bias: ['sh', 'sh', 'nd', 'xt'],
    tips: ['暴雪裏只能看見身邊五格', '窄橋兩側都是積雪隘口，別被包夾', '馬超移速最快，靠跑位補正面窄角', '金鐘罩一開＝十五秒誰也碰不死你']
  },
  {
    id: 'dingjun', chapter: 4, name: '定軍山', sub: '老當益壯', banner: '老當益壯', protect: '法正', hero: '黃忠', time: 280, wall: 320, total: 136, spawnRate: 1.9,
    base: [5, 11], spawn: [7, 8], sides: ['N', 'W', 'E'], abut: true, shot: true,
    bosses: [{ kind: 'gen', hp: 56, t: 40, from: 'N', name: '夏侯淵', pic: 10, wu: 93, title: '征西將軍 · 妙才', intro: '他佔著高臺不放，你得上來把他請下來。' }],
    archers: [{ c: 5, r: 4 }, { c: 9, r: 4 }],
    waves: [wv(2, 'inf', 1, 'N'), wv(20, 'inf', 1, 'W'), wv(38, 'inf', 1, 'E'), wv(56, 'inf', 1, 'N'), wv(74, 'cav', 1, 'W'), wv(92, 'inf', 1, 'E'), wv(110, 'inf', 1, 'N'), wv(128, 'cav', 1, 'E')],
    flow: { at: 12, iv: 3.2, n: 2, kinds: ['inf', 'inf', 'cav'], cap: 14 }, bias: ['xb', 'nd', 'sh', 'xt'],
    tips: ['墩臺上的弓手射程 ×1.5、彈幕更密', '黃忠默認單箭，吃連弩才五箭齊射', '敵軍兵力翻倍，密集來襲', '糧臺在城內，先處理高臺弓手']
  },
  {
    id: 'jieting', chapter: 4, name: '街亭', sub: '孤軍斷後', banner: '孤軍斷後', protect: '諸葛亮', hero: '馬謖', time: 270, wall: 300, total: 74,
    base: [5, -4], spawn: [7, -7], sides: ['N', 'W', 'E'], fog: 5,
    bosses: [{ kind: 'gen', hp: 104, t: 32, from: 'E', name: '司馬懿', pic: 11, wu: 99, title: '大將軍 · 鷹視', intro: '他不急著破城，他要先把糧道一寸寸掐斷。' }],
    archers: [{ c: 2, r: 5 }, { c: 12, r: 5 }, { c: 4, r: 14 }, { c: 10, r: 14 }],
    waves: [wv(2, 'inf', 3, 'N'), wv(16, 'cav', 2, 'W'), wv(32, 'arc', 3, 'E'), wv(50, 'inf', 4, 'N'), wv(70, 'cav', 3, 'W'), wv(92, 'arc', 3, 'E'), wv(114, 'inf', 4, 'N')],
    flow: { at: 10, iv: 4.8, n: 2, kinds: ['inf', 'cav', 'arc'], cap: 9 }, bias: ['xb', 'sh', 'xt', 'nd'],
    tips: ['山道狹窄，守住糧道比追殺更重要', '霧裏只看得見五格，紅線會先於箭出現', '馬謖沿用黃蓋身形，攻守更偏向穩固正面', '司馬懿會追蹤，別把背留給他']
  },
  {
    id: 'kongcheng', chapter: 5, name: '空城', sub: '琴退司馬', banner: '琴退司馬', noProtect: true, hero: '諸葛亮', time: 180, wall: 520, total: 201, spawnRate: 1.5,
    special: 'empty', noKill: true, noWallLoss: true, win: 'persuade', surviveT: 180, winTitle: '琴聲退敵', base: [5, 9], spawn: [7, 10], startDir: 0, sides: ['N', 'E', 'W'], fog: 6,
    bosses: [{ kind: 'gen', hp: 160, t: 20, from: 'N', name: '司馬懿', pic: 11, wu: 99, title: '大將軍 · 鷹視', intro: '百步兵與百騎兵持續壓場，琴音只能覆蓋正面最近一層。' }],
    archers: [],
    waves: [wv(1, 'inf', 10, 'N'), wv(9, 'cav', 10, 'E'), wv(17, 'inf', 10, 'W'), wv(25, 'cav', 10, 'N'),
            wv(33, 'inf', 10, 'E'), wv(41, 'cav', 10, 'W'), wv(49, 'inf', 10, 'N'), wv(57, 'cav', 10, 'E'),
            wv(65, 'inf', 10, 'W'), wv(73, 'cav', 10, 'N'), wv(81, 'inf', 10, 'E'), wv(89, 'cav', 10, 'W'),
            wv(97, 'inf', 10, 'N'), wv(105, 'cav', 10, 'E'), wv(113, 'inf', 10, 'W'), wv(121, 'cav', 10, 'N'),
            wv(129, 'inf', 10, 'E'), wv(137, 'cav', 10, 'W'), wv(145, 'inf', 10, 'N'), wv(153, 'cav', 10, 'E')],
    flow: { at: 0, iv: 0, n: 0, kinds: ['cav'], cap: 0 }, bias: ['sh', 'sh', 'nd', 'xt'],
    tips: ['百步兵與百騎兵持續出現，司馬懿也會壓場', '琴音覆蓋正面 120°、全場射程，先看清方向', '三分鐘內勸退全部敵軍即勝，轉向清下一面', '彈琴時援兵暫停入場，被覆蓋的敵人會轉身退走']
  },
  {
    id: 'shangfang', chapter: 5, name: '岐山', sub: '火困司馬', banner: '火困司馬', protect: '諸葛亮', hero: '魏延', time: 280, wall: 300, total: 78,
    base: [5, 9], spawn: [7, 6], sides: ['N', 'W', 'E'], fire: { at: 12, row: 4, dir: 1, iv: 5.5, holes: 4 },
    bosses: [{ kind: 'gen', hp: 112, t: 32, from: 'E', name: '司馬師', pic: 12, wu: 95, title: '世子 · 大將軍', intro: '雨滅了火攻，他帶著親兵反撲伏兵營。' },
             { kind: 'gen', hp: 104, t: 112, from: 'N', name: '司馬懿', pic: 11, wu: 99, title: '大將軍 · 絕境反擊', intro: '他看過火路，也看過雨水；這一回不會再上當。' }],
    archers: [{ c: 4, r: 5 }, { c: 10, r: 5 }, { c: 7, r: 3 }],
    waves: [wv(2, 'inf', 2, 'N'), wv(17, 'inf', 2, 'W'), wv(33, 'cav', 2, 'E'), wv(50, 'inf', 2, 'N'), wv(67, 'inf', 2, 'W'), wv(85, 'cav', 2, 'E'), wv(103, 'inf', 2, 'N'), wv(121, 'inf', 2, 'W')],
    flow: { at: 12, iv: 5.2, n: 1, kinds: ['inf', 'inf', 'cav'], cap: 6 }, bias: ['nd', 'sh', 'xt', 'sh'],
    tips: ['岐山伏兵點火，火線會沿谷地推進', '魏延沿用關興身形，正面攻守更兇猛', '火路會遮住退線，先處理兩側弓手', '諸葛亮在城內調度，守住缺口就能反包圍']
  },
  {
    id: 'wuzhang', chapter: 5, name: '五丈原', sub: '星落秋風', banner: '星落秋風', protect: '諸葛亮', hero: '姜維', time: 300, wall: 320, total: 92,
    base: [5, 9], spawn: [7, 6], sides: ['N', 'W', 'E', 'S'], fog: 6, win: 'survive', surviveT: 210, winTitle: '將星未墜',
    bosses: [{ kind: 'gen', hp: 96, t: 26, from: 'N', name: '司馬懿', pic: 11, wu: 99, title: '大將軍 · 鷹視', intro: '他不急，他等你把糧盡的那一步走出來。' },
             { kind: 'gen', hp: 84, t: 96, from: 'E', name: '司馬師', pic: 12, wu: 95, title: '世子 · 繼志', intro: '父親拖住正面，他從背面繞上來。' }],
    archers: [{ c: 3, r: 6 }, { c: 11, r: 6 }, { c: 2, r: 12 }, { c: 12, r: 12 }, { c: 7, r: 16 }],
    waves: [wv(2, 'inf', 2, 'N'), wv(16, 'inf', 2, 'E'), wv(30, 'cav', 2, 'W'), wv(44, 'inf', 2, 'S'), wv(58, 'inf', 2, 'N'), wv(74, 'cav', 2, 'E'), wv(90, 'inf', 2, 'W'), wv(106, 'inf', 2, 'S'), wv(122, 'cav', 2, 'N'), wv(140, 'inf', 2, 'E')],
    flow: { at: 10, iv: 5.0, n: 1, kinds: ['inf', 'inf', 'cav'], cap: 8 }, bias: ['sh', 'nd', 'xb', 'xt'],
    tips: ['夜戰只看得見六格，司馬懿在等你出縫', '這一關不用全殲，撐到將星落下就贏', '姜維攻守均衡，適合四面回防', '兩員敵將輪流上，第一條血條只是開始']
  },
  {
    id: 'jiange', chapter: 5, name: '劍閣', sub: '一夫當關', banner: '一夫當關', protect: '阿斗', hero: '姜維', time: 270, wall: 300, total: 82,
    base: [5, 11], spawn: [7, 8], sides: ['N', 'W', 'E'], bridge: { r: 9, c0: 6, c1: 8 }, fog: 5,
    bosses: [{ kind: 'gen', hp: 112, t: 34, from: 'N', name: '鍾會', pic: 13, wu: 90, title: '魏之謀將 · 劍閣攻關', intro: '棧道只有一條，他要用兵力把這條縫徹底填滿。' }],
    archers: [{ c: 2, r: 5 }, { c: 12, r: 5 }, { c: 3, r: 13 }, { c: 11, r: 13 }],
    waves: [wv(2, 'inf', 3, 'N'), wv(18, 'cav', 2, 'W'), wv(36, 'arc', 3, 'E'), wv(56, 'inf', 4, 'N'), wv(78, 'cav', 3, 'W'), wv(102, 'arc', 3, 'E'), wv(128, 'inf', 4, 'N')],
    flow: { at: 10, iv: 4.8, n: 2, kinds: ['inf', 'cav', 'arc'], cap: 9 }, bias: ['xb', 'sh', 'xt', 'nd'],
    tips: ['棧道窄口最適合姜維堵住多名敵軍', '鍾會帶攻城隊，拒馬能多拖半拍', '兩側山壁不能走，別被擠到死角', '敵人衝進內院不會直接判負，命盡或四面城牆盡失才失敗']
  },
  {
    id: 'chengdu', chapter: 5, name: '成都', sub: '後主覺醒', banner: '後主覺醒', noProtect: true, hero: '阿斗', time: 300, wall: 720, total: 260, spawnRate: 2.2,
    special: 'awakening', wallDamageScale: 0.5, searchTime: 60, room: [2, 5, 12, 13], bossRush: true, base: [7, 11], spawn: [7, 11], sides: ['N', 'W', 'E', 'S'], fog: 5,
    bosses: [{ kind: 'gen', hp: 108, t: 30, from: 'E', name: '鄧艾', pic: 14, wu: 96, title: '偷渡陰平 · 鄧士載', intro: '他以為成都已無戰士，卻忘了城中還藏著七星寶劍。' },
             { kind: 'gen', hp: 112, t: 110, from: 'N', name: '司馬昭', pic: 15, wu: 94, title: '晉公 · 司馬昭', intro: '寶劍出鞘那一刻，他才發現後主並非毫無準備。' }],
    archers: [{ c: 2, r: 5 }, { c: 12, r: 5 }, { c: 3, r: 15 }, { c: 11, r: 15 }],
    waves: [wv(1, 'inf', 6, 'N'), wv(8, 'cav', 5, 'E'), wv(16, 'arc', 4, 'W'), wv(24, 'inf', 8, 'N'),
            wv(34, 'cav', 6, 'E'), wv(46, 'arc', 5, 'W'), wv(60, 'inf', 8, 'N'), wv(76, 'cav', 7, 'E'),
            wv(94, 'arc', 6, 'W'), wv(114, 'inf', 10, 'N'), wv(136, 'cav', 8, 'E'), wv(160, 'arc', 8, 'W'),
            wv(186, 'inf', 12, 'N'), wv(214, 'cav', 10, 'E'), wv(244, 'inf', 12, 'S')],
    flow: { at: 0, iv: 1.6, n: 4, kinds: ['inf', 'cav', 'arc'], cap: 80 }, bias: ['xb', 'sh', 'xt', 'nd'],
    tips: ['一分鐘內翻開城內十四個隨機寶箱，找出七星寶劍', '敵軍會持續尋找並奪走寶物，先下手為強', '四面城牆總耐久歸零才會失敗，進城敵兵要清掉', '持劍後永久無敵，五分鐘內清場']
  },
  {
    id: 'wuguan', chapter: 5, name: '斬五關', sub: '隱藏關・過五關', banner: '過五關', hidden: true, winTitle: '五關皆破',
    protect: '曹操', hero: '關羽', time: 300, wall: 520, total: 101, spawnRate: 1,
    special: 'hidden', noWallLoss: true, cityName: '曹操大本營', base: [5, -4], spawn: [7, -5], sides: ['N', 'E', 'W', 'S'],
    gates: [{ name: '東嶺關', c: 2, r: 13 }, { name: '洛陽', c: 13, r: 10 }, { name: '汜水關', c: 7, r: 8 },
            { name: '滎陽', c: 12, r: 3 }, { name: '黃河渡口', c: 2, r: 2 }],
    road: [[7, 15], [6, 15], [5, 14], [4, 14], [3, 13], [2, 13], [3, 12], [5, 11], [7, 11], [9, 11], [11, 11], [13, 11], [13, 10],
           [12, 10], [11, 9], [9, 8], [7, 8], [8, 7], [10, 6], [11, 5], [12, 4], [12, 3], [11, 2], [9, 2], [7, 2], [5, 2], [2, 2]],
    bosses: [{ kind: 'gen', hp: 120, t: 9999, from: 'N', name: '夏侯惇', pic: 3, wu: 96, title: '獨眼蒼狼 · 博望先鋒', intro: '五關已破，他率百餘騎步攔住去路。' }],
    archers: [], waves: [], flow: { at: 0, iv: 0, n: 0, kinds: [], cap: 0 }, bias: ['xb', 'sh', 'nd', 'xt'],
    tips: ['前二十關全三星解鎖，通關時間不計排名', '沿路破東嶺關、洛陽、汜水關、滎陽、黃河渡口', '破關前只有射手不斷出現，敵軍不會攻擊曹操大本營', '五關全破後夏侯惇與百名騎步決戰，五分鐘內清場']
  }
];

var hiddenIdx = 0;
for (var hi = 0; hi < LEVELS.length; hi++) if (LEVELS[hi].hidden) { hiddenIdx = hi; break; }

function allBossQueue() {
  var seen = {}, out = [], sides = ['N', 'E', 'S', 'W'];
  LEVELS.forEach(function (d) {
    (d.bosses || []).forEach(function (b) {
      if (seen[b.name]) return;
      seen[b.name] = 1;
      out.push(Object.assign({}, b, { t: 6 + out.length * 7, from: sides[out.length % 4], quick: true }));
    });
  });
  return out;
}

var HERO = {
  '張飛': { half: 58, atk: 0.30, spd: 3.0, dmg: 1, reach: 2.4, pierce: 2, robe: C.red },
  '劉備': { half: 70, atk: 0.34, spd: 3.2, dmg: 2, reach: 2.3, pierce: 1, robe: C.cream },
  '關羽': { half: 88, atk: 0.45, spd: 3.0, dmg: 2, reach: 2.1, pierce: 1, robe: '#2f7d4f' },
  '趙雲': { half: 70, atk: 0.22, spd: 3.6, dmg: 1, reach: 2.4, pierce: 1, robe: C.cream },
  '馬超': { half: 34, atk: 0.35, spd: 4.5, dmg: 2, reach: 3.0, pierce: 1, robe: '#dfe3ea' },
  '黃忠': { half: 32, atk: 0.50, spd: 2.6, dmg: 1, reach: 2.2, pierce: 1, robe: '#8a6a3a', shot: 1 },
  '黃蓋': { half: 66, atk: 0.42, spd: 3.0, dmg: 2, reach: 2.5, pierce: 1, robe: C.darkred },
  '姜維': { half: 62, atk: 0.34, spd: 3.4, dmg: 2, reach: 2.6, pierce: 1, robe: '#3a6ea5' },
  '關興': { half: 64, atk: 0.36, spd: 3.3, dmg: 2, reach: 2.5, pierce: 1, robe: '#8a3f2a' },
  '諸葛亮': { half: 50, atk: 0.68, spd: 2.7, dmg: 1, reach: 2.0, pierce: 1, robe: C.cream },
  '阿斗': { half: 48, atk: 0.56, spd: 3.5, dmg: 1, reach: 1.9, pierce: 1, robe: C.gold },
  '呂布': { half: 86, atk: 0.40, spd: 2.4, dmg: 3, reach: 2.6, pierce: 2, robe: '#7b1e17' }
};
HERO['馬謖'] = Object.assign({}, HERO['黃蓋']);
HERO['魏延'] = Object.assign({}, HERO['關興']);

var ET = {
  inf: { hp: 2, spd: 0.9, wallCd: 1.2, atk: 2.4, w: 11 },
  cav: { hp: 3, spd: 1.75, wallCd: 1.8, atk: 1.8, w: 13 },
  gen: { hp: 12, spd: 1.2, wallCd: 0.8, atk: 2.0, w: 15 },
  /* 波裡刷出來的弓兵（§8 濮陽「弓箭手×8」就是靠這條纔進得了場）：arcAI 只鎖定不走位，
     spd=0＝站在出生那一格放箭，要清場就得自己走過去砍——與定點墩臺弓手同一套行爲。
     11-25 補：ET 原本沒有 arc，spawn('arc') 當場 TypeError（六關的波次都寫了 arc）。 */
  arc: { hp: 1, spd: 0, wallCd: 0, atk: 0, w: 11 }
};
function wallDamage(kind) { return wallMax * (kind === 'gen' ? 0.20 : kind === 'cav' ? 0.15 : 0.05) * (level && level.def.wallDamageScale || 1); }

/* 四件寶物：連弩＝自動放箭，金鐘罩＝三面免死，馬鐙＝上馬（移速 1.5 倍＋馬蹄聲），
   玄鐵＝即時修城、不佔 buff 槽。前三件時長統一 15 秒（11-24 他定「寶物時間太短」）。
   ⚠11-25 15:4x 的雷：另一趟把上面這四行整塊插進了舊三行「上面」而沒刪舊的，
   同作用域 var 重複賦值＝後面那份（沒有 xt）贏 ⇒ 凡 bias 寫了 'xt' 的關卡、
   以及危機箱那句 dropChest(⋯, 'xt')，都在 drawChest 讀 CHESTS['xt'].name 當場 TypeError，
   loop 第一幀就抛＝畫面凍住。舊塊已整塊刪除，此處只留一份，別再抄第二份。 */
var CHESTS = {
  xb: { name: '連弩', dur: 15, col: C.blue },
  sh: { name: '金鐘罩', dur: 15, col: C.gold },
  nd: { name: '馬鐙', dur: 15, col: C.darkred },
  xt: { name: '玄鐵', dur: 0, col: '#7b8794' }
};
var CHESTKEYS = ['xb', 'sh', 'nd', 'xt'];

/* 生產調試隔離：本機/無 hostname 的 Node 沙盒纔開鉤子；外網 agentsbin.cn 一律關。
   URL 跳關／推進／傳送／Buff／破牆只屬於開發構建，不能隨正式包出去。 */
var DEV = !location.hostname || location.hostname === '127.0.0.1' || location.hostname === 'localhost';
var SAVE_KEY = 'sanguo.save.v2';
var HERO_KEYS = Object.keys(HERO);
var OLD_LEVEL_MAP = [0, 2, 4, 5, 9, 12, 13, 16, 17, 15, 10];
var saveData = { version: 2, unlocked: 1, stars: {}, best: {}, tutorialDone: false, hero: '張飛', totalKills: 0, rankName: '' };
try {
  var rawSave = localStorage.getItem(SAVE_KEY) || localStorage.getItem('sanguo.save.v1');
  if (rawSave) {
    var parsedSave = JSON.parse(rawSave), oldSave = parsedSave.version !== 2;
    saveData.unlocked = Math.max(1, Math.min(oldSave ? OLD_LEVEL_MAP.length : LEVELS.length, parseInt(parsedSave.unlocked, 10) || 1));
    if (oldSave && saveData.unlocked > 1) saveData.unlocked = Math.min(LEVELS.length, OLD_LEVEL_MAP[saveData.unlocked - 1] + 1);
    saveData.tutorialDone = !!parsedSave.tutorialDone;
    saveData.hero = HERO_KEYS.indexOf(parsedSave.hero) >= 0 ? parsedSave.hero : '張飛';
    saveData.rankName = String(parsedSave.rankName || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    saveData.totalKills = Math.max(0, parseInt(parsedSave.totalKills, 10) || 0);
    for (var si = 0; si < LEVELS.length; si++) {
      var oldI = oldSave ? OLD_LEVEL_MAP.indexOf(si) : si;
      var starV = oldSave && oldI < 0 ? 0 : parsedSave.stars && parsedSave.stars[oldI];
      var bestV = oldSave && oldI < 0 ? 0 : parsedSave.best && parsedSave.best[oldI];
      saveData.stars[si] = Math.max(0, Math.min(3, parseInt(starV, 10) || 0));
      saveData.best[si] = Math.max(0, Number(bestV) || 0);
    }
  }
} catch (e) { saveData = { version: 2, unlocked: 1, stars: {}, best: {}, tutorialDone: false, hero: '張飛', totalKills: 0 }; }
function persistSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData)); } catch (e) {} }
var selectedHero = saveData.hero;
var TITLE_HEROES = [];
LEVELS.forEach(function (d) { if (HERO[d.hero] && TITLE_HEROES.indexOf(d.hero) < 0) TITLE_HEROES.push(d.hero); });
var titleHeroIndex = Math.max(0, TITLE_HEROES.indexOf(selectedHero));
var titleHeroVisual = titleHeroIndex, titleSwipe = null;
var hiddenBackdoorTaps = 0, hiddenBackdoorArmed = false;
var tutorialActive = false, tutorialStarted = false, tutorialStep = 0, tutorialStart = null, tutorialKillMark = 0, tutorialT = 0;
var shareMsg = '', shareMsgT = 0;

function levelUnlocked(idx) {
  var d = LEVELS[idx];
  return idx < saveData.unlocked || (d.hidden && (allMainPerfect() || hiddenBackdoorArmed));
}
function initNesBoot() {
  if (!window.createNesBoot || !window.__NESDATA) return;
  try {
    boot = window.createNesBoot({
      canvas: bootCanvas,
      assetBase: 'assets_v2/title_boot/',
      data: window.__NESDATA,
      levels: LEVELS,
      getSave: function () { return saveData; },
      isReachable: levelUnlocked,
      hiddenIdx: hiddenIdx,
      isHiddenOpen: function () { return allMainPerfect() || hiddenBackdoorArmed; },
      onGuanTap: function (n) {
        hiddenBackdoorTaps = Math.max(0, n | 0);
        hiddenBackdoorArmed = hiddenBackdoorTaps >= 10;
      },
      onSecretTap: function (n) {
        hiddenBackdoorTaps = Math.max(0, n | 0);
        hiddenBackdoorArmed = hiddenBackdoorTaps >= 10;
      },
      onStartLevel: function (idx) { startLevel(idx); },
      onToggleMute: function () { toggleMute(); },
      onToast: function (text) { shareMsg = text; shareMsgT = 2; bootToastText = text; bootToastT = 2; },
      drawTitleHero: function (g, frame) {
        var col = ((frame >> 5) & 1) ? 1 : 0;
        PX.draw(g, 'h_fei', 4 + col, 340, 726, 128, {});
      },
      rankProvider: {
        available: function () { return true; },
        canRegister: function () { return allMainComplete(); },
        getRows: function () {
          if (!allMainComplete()) return [];
          var total = formatRankTime(rankTotalSeconds());
          return [{ rank: '01', name: saveData.rankName || '', best: total, total: total }];
        },
        getTotalAll: function () { return allMainComplete() ? formatRankTime(rankTotalSeconds()) : ''; },
        registerName: function (nm) {
          var name = String(nm || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
          if (!allMainComplete() || name.length !== 3) return false;
          saveData.rankName = name;
          persistSave();
          return true;
        }
      }
    });
  } catch (e) { boot = null; if (DEV) console.error(e); }
}
function bootPoint(e) {
  var b = cv.getBoundingClientRect();
  if (!bootDisplay.w) return { x: (e.clientX - b.left) / b.width * 414, y: (e.clientY - b.top) / b.height * 894 };
  var sx = b.width / cv.width, sy = b.height / cv.height;
  var x = b.left + bootDisplay.x * sx, y = b.top + bootDisplay.y * sy;
  var w = bootDisplay.w * sx, h = bootDisplay.h * sy;
  return { x: (e.clientX - x) / w * 414, y: (e.clientY - y) / h * 894 };
}
function drawBoot() {
  boot.render();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0d0f14'; ctx.fillRect(0, 0, cv.width, cv.height);
  var sc = Math.min(cv.width / 414, cv.height / 894), dw = 414 * sc, dh = 894 * sc;
  var dx = Math.round((cv.width - dw) / 2), dy = Math.round((cv.height - dh) / 2);
  bootDisplay = { x: dx, y: dy, w: dw, h: dh };
  ctx.drawImage(bootCanvas, dx, dy, dw, dh);
  if (bootToastT > 0 && bootToastText) {
    var fs = Math.max(12, Math.round(7 * sc));
    ctx.font = 'bold ' + fs + 'px "PingFang TC","Heiti TC",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var tw = Math.min(dw - 24 * sc, ctx.measureText(bootToastText).width + 18 * sc);
    var tx = dx + (dw - tw) / 2, ty = dy + dh - 42 * sc;
    ctx.fillStyle = 'rgba(13,15,20,0.9)'; ctx.fillRect(tx, ty, tw, 28 * sc);
    ctx.fillStyle = '#e0c46a'; ctx.fillRect(tx, ty, tw, Math.max(1, sc));
    ctx.fillStyle = '#f4efe2'; ctx.fillText(bootToastText, dx + dw / 2, ty + 14 * sc, dw - 30 * sc);
  }
}
if (new URLSearchParams(location.search).get('title') !== 'classic') initNesBoot();

/* ── 付費續關（11-25 他定：復活環節，每次 1 元）──────────────────────────────
   服务端复用图麦克那套支付宝渠道，四枪，逐字按 main.py 现有契约：
     POST /v1/auth/h5/guest        匿名身份 → 签名 token，存 localStorage（换 token 就找不到自己买的那枚权益）
     POST /v1/payment/create-order {product_id:'prod_game_revive', platform:'alipay'} → {order_id, pay_url}
     POST /v1/game/revive/status   {order_id} → 服务端替玩家向支付宝查单（浏览器回跳常比异步通知先到）
     POST /v1/game/revive/consume  {order_id} → 销掉权益，销成功才 doRevive()
   ⚠ 支付宝那两道闸（应用未上线／【AI 网页应用收款】未开通）没开之前，只有沙箱跑得通。
   ⚠ 收银台开在新标签页：本页活着才谈得上"付完接着打"；被拦弹窗就整页跳过去，
      回来靠 localStorage 里那笔 order 续上，绝不第二次下单。 */
var PAY = {
  api: (function () {
    var h = location.hostname || '';
    return h === 'agentsbin.cn' || h === 'www.agentsbin.cn' ? 'https://api.agentsbin.cn' : 'http://127.0.0.1:8080';
  })(),
  /* 外站域名（itch.io 之类）下 api 只会退到 127.0.0.1:8080，下单必被混合内容拦死；
     所以续关那一整枚按钮在非本站／非本机环境直接不画，不留一枚点不动的 ¥1。 */
  on: (function () {
    var h = location.hostname || '';
    return DEV || h === 'agentsbin.cn' || h === 'www.agentsbin.cn';
  })(),
  product: 'prod_game_revive', priceText: '¥1',
  tokenKey: 'sanguo.pay.token', orderKey: 'sanguo.pay.order',
  token: '', order: '', state: '', msg: '', env: '', tries: 0, timer: 0
};
try { PAY.token = localStorage.getItem(PAY.tokenKey) || ''; PAY.order = localStorage.getItem(PAY.orderKey) || ''; } catch (e) {}
var PAY_POLL_MS = 2000, PAY_POLL_TRIES = 300;   /* 2 秒一发、最多 10 分钟；超时不取消权益，再点一次照样能核销 */

function payLabel() {
  if (reviveUsed) return '本次已續關';
  if (PAY.state === 'granted') return '已付款・續關';
  if (PAY.timer || PAY.state === 'pending' || PAY.state === 'waiting') return '等待付款…';
  return '續關一次 ' + PAY.priceText;
}
function payBusy() { return !!PAY.timer; }
/* 服务端这几条 detail 是给工程看的英文，屏幕最下面那一行是给玩家看的：
   现网支付宝键位没装齐时回的就是 alipay_not_configured，直接把英文甩上去等于报错脸。 */
function payFailText(detail) {
  var d = String(detail || '');
  if (d === 'alipay_not_configured' || d === 'payment_not_configured') return '付費續關暫時未開通，稍後再試';
  if (d === 'game_revive_requires_alipay' || d === 'Invalid product_id') return '付費續關參數不被接受，稍後再試';
  if (d === 'HTTP 401' || d === 'HTTP 403') return '付款身分失效，重新進入遊戲即可';
  return '下單失敗：' + (d || '無回應');
}
function payClear() {
  PAY.order = ''; PAY.state = ''; PAY.tries = 0;
  try { localStorage.removeItem(PAY.orderKey); } catch (e) {}
}
function payStopTimer() { if (PAY.timer) { clearTimeout(PAY.timer); PAY.timer = 0; } }
function payPost(path, body) {
  var headers = { 'Content-Type': 'application/json' };
  if (PAY.token) headers.Authorization = 'Bearer ' + PAY.token;
  return fetch(PAY.api + path, { method: 'POST', headers: headers, body: JSON.stringify(body || {}) })
    .then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) d.detail = d.detail || ('HTTP ' + r.status);
        return d;
      });
    });
}
function payEnsureToken() {
  if (PAY.token) return Promise.resolve(true);
  return fetch(PAY.api + '/v1/auth/h5/guest', { method: 'POST' })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (d) {
      PAY.token = d && d.token ? String(d.token) : '';
      if (!PAY.token) { PAY.msg = '付款暫時不可用（拿不到身分）'; return false; }
      try { localStorage.setItem(PAY.tokenKey, PAY.token); } catch (e) {}
      return true;
    }, function () { PAY.msg = '連不上付款服務'; return false; });
}
function payConsume() {
  return payPost('/v1/game/revive/consume', { order_id: PAY.order }).then(function (d) {
    if (d && d.consumed) { payStopTimer(); payClear(); PAY.msg = ''; doRevive(); return; }
    /* 钱已经付了、核销这一枪没打出去：权益行还是 granted，再点一次「已付款・續關」会重新核销，不重复收钱。
       这句回话必须同时带上"再点一次"，只甩服务端那串 revive_not_granted:xxx 玩家看不懂、只会以为钱白花了。 */
    PAY.state = 'granted';
    PAY.msg = '錢已付・再點一次續關即可' + (d && d.detail ? '（' + d.detail + '）' : '');
  }, function () { PAY.state = 'granted'; PAY.msg = '網路異常・再點一次續關即可'; });
}
function payCheck() {
  return payPost('/v1/game/revive/status', { order_id: PAY.order }).then(function (d) {
    PAY.state = d && d.state ? String(d.state) : 'none';
    if (PAY.state === 'granted') return payConsume();
    if (PAY.state === 'consumed') { payClear(); PAY.msg = '這枚續關已經用過了'; return; }
    if (PAY.state === 'pending' || PAY.state === 'waiting') return;
    if (PAY.state === 'refunded') { payClear(); PAY.msg = '這筆已退款'; return; }
    if (PAY.state === 'none' || PAY.state === 'not_game_order') { payClear(); return; }
  }, function () { PAY.msg = '查不到付款結果，稍後再點一次'; });
}
function payPoll() {
  PAY.tries++;
  if (PAY.tries > PAY_POLL_TRIES) { PAY.timer = 0; PAY.state = 'pending'; PAY.msg = '沒等到付款結果・付款完成後再點一次續關'; return; }
  PAY.timer = setTimeout(function () {
    PAY.timer = 0;
    payCheck().then(function () {
      if (PAY.state === 'pending' || PAY.state === 'waiting') payPoll();
    });
  }, PAY_POLL_MS);
}
function requestRevive() {
  if (reviveUsed || payBusy()) return;
  PAY.msg = '付款處理中…';
  payEnsureToken().then(function (ok) {
    if (!ok) return;
    if (PAY.order) return payCheck().then(function () {
      /* 手上已经有一笔单：先问钱到没到，绝不第二次下单；还没到就接着排队，
         不能让玩家每回都要再点一次才看得到钱进来 */
      if (PAY.state === 'pending' || PAY.state === 'waiting') payPoll();
    });
    return payPost('/v1/payment/create-order', { product_id: PAY.product, platform: 'alipay' }).then(function (d) {
      if (!d || !d.order_id || !d.pay_url) {
        PAY.msg = payFailText(d && d.detail);
        return;
      }
      PAY.order = String(d.order_id);
      PAY.env = d.alipay_env ? String(d.alipay_env) : '';
      try { localStorage.setItem(PAY.orderKey, PAY.order); } catch (e) {}
      PAY.state = 'waiting';
      var win = window.open(d.pay_url, '_blank');
      if (!win) { location.href = d.pay_url; return; }   /* 整页跳过去，回来由 payRestore 续上 */
      payPoll();
    }, function () { PAY.msg = '連不上付款服務（下單）'; });
  });
}
/* 回到本页（或刷新）时那笔单还挂在 localStorage：只问一次，不静默扣第二回 */
function payRestore() {
  if (!PAY.order || !PAY.token) return;
  PAY.state = 'waiting';
  payCheck().then(function () {
    if (PAY.state === 'pending' || PAY.state === 'waiting') payPoll();
  });
}

/* ---------------------------------------------------------------- 工具 */
function rnd(n) { return Math.random() * n; }
function ri(a, b) { return a + Math.floor(rnd(b - a + 1)); }
function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
function cx(c) { return c * T + T / 2; }
function px(v) { return Math.round(v); }
/* 方塊＝線條質量的總閘：把左上角和右下角各自取整再相減，而不是"左上取整＋寬單獨四捨五入"。
   後者會讓相鄰兩塊要麼疊一像素、要麼漏一像素縫——放大 5.4 倍就是滿屏"線條粗糙"的來源。
   col 省略時沿用當前 fillStyle（防禦扇形那幾處就是這麼用的）。 */
function rect(x, y, w, h, col) {
  var x0 = Math.round(x), y0 = Math.round(y), x1 = Math.round(x + w), y1 = Math.round(y + h);
  if (col) ctx.fillStyle = col;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}
function txt(s, x, y, size, col, align) {
  ctx.fillStyle = col; ctx.font = 'bold ' + size + 'px "PingFang SC","Heiti SC",sans-serif';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'top'; ctx.fillText(s, px(x), px(y));
}

/* 正面扇形判定：offset 是否在朝向 cone 內 */
var DIRV = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
function dirName(d) { return ['上', '下', '左', '右'][d]; }
function inCone(ox, oy, dir, halfDeg, reach) {
  var v = DIRV[dir], along = ox * v.x + oy * v.y;
  if (along <= 0 || along > reach) return false;
  var perp = Math.abs(ox * v.y - oy * v.x);
  var tan = Math.tan(halfDeg * Math.PI / 180);
  return perp <= Math.max(6, along * tan);
}

/* ---------------------------------------------------------------- 聲音
   全部現場合成（WebAudio），不下載任何音頻素材＝沒有版權和體積問題。
   四條規矩：
   1) AudioContext 必須由手勢創建／恢復（iOS 不恢復就一聲不出），所以 audio() 掛在 pointerdown／keydown 上；
   2) 每個聲音都帶"最小間隔"節流——一刀能穿兩隻兵，一秒七八次命中如果不節流就是一團噪音牆，
      而且節點開太多會直接把 Safari 的音頻線程拖死；
   3) 任何一步拋異常只當這聲沒響，絕不讓遊戲因爲沒聲音而停擺；
   4) 金屬聲＝噪聲＋帶通＋兩條快速衰減的分音；喊聲＝鋸齒波掃過三個共振峯（這就是"人聲"的來源）。 */
var AC = null, master = null, noiseBuf = null, sndAt = {};
/* 靜音開關（11-24 他定"提供關閉聲音的按鈕"）：落 localStorage，下次進來還是那個狀態。
   閘在 snd() 與 BGM 兩處，按鈕本身畫在 HUD／首屏同一個位置。 */
var muted = 0;
try {
  var savedMute = localStorage.getItem('sanguo.mute');
  muted = DEV ? (savedMute === '0' ? 0 : 1) : (savedMute === '1' ? 1 : 0);
} catch (e) { muted = DEV ? 1 : 0; }
/* 真音效（11-24 他定：合成音太假，去外網找音效庫）。h5/sfx/*.m4a 在拿到 AudioContext
   後異步拉取解碼；哪一條沒下到／解不開，snd() 裏自動回落到下面的合成音，不會啞。
   ⚠11-24 深夜他定"人聲太亂，不要喊聲，要兵器聲"：yell_inf／yell_cav／yell_gen（三具喊叫素材）
   與 lose（敗亡痛呼）從清單裏撤下，文件已刪——殺敵那一聲改金鐵交擊，敗北改大鐘。 */
var SFX = {}, SFXFILES = ['swing', 'hit', 'block', 'bow', 'chest', 'wall', 'crash', 'die', 'win', 'plaque', 'bossin', 'gallop'];
function loadSfx() {
  for (var i = 0; i < SFXFILES.length; i++) (function (k) {
    fetch('sfx/' + k + '.m4a').then(function (r) { return r.ok ? r.arrayBuffer() : null; })
      .then(function (b) { if (b) AC.decodeAudioData(b).then(function (buf) { SFX[k] = buf; }, function () {}); }, function () {});
  })(SFXFILES[i]);
}
function playSfx(name, vol, rate) {
  var buf = SFX[name]; if (!buf || !AC) return false;
  try {
    var s = AC.createBufferSource(), g = AC.createGain();
    s.buffer = buf; s.playbackRate.value = rate || 1;
    g.gain.value = vol == null ? 1 : vol;
    s.connect(g); g.connect(master); s.start();
    return true;
  } catch (e) { return false; }
}
function muteRect() { return { x: 3, y: H - FOOT + 2, w: 20, h: FOOT - 4 }; }
function hitMute(p) { var b = muteRect(); return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
function toggleMute() {
  muted = muted ? 0 : 1;
  try { localStorage.setItem('sanguo.mute', muted ? '1' : '0'); } catch (e) {}
  if (master) master.gain.value = muted ? 0 : 0.42;
  if (muted) { stopBgm(); } else { startBgm(); }
  if (!muted) { audio(); snd('chest'); }        /* 取消靜音給一聲確認，靜音時不響——否則關不掉 */
}
function drawMute() {
  var b = muteRect();
  rect(b.x, b.y, b.w, b.h, 'rgba(13,15,20,0.86)');
  rect(b.x, b.y, b.w, 1, '#3a4250');
  rect(b.x + 3, b.y + 5, 3, 4, C.cream);
  rect(b.x + 6, b.y + 3, 1, 8, C.cream); rect(b.x + 7, b.y + 4, 1, 6, C.cream); rect(b.x + 8, b.y + 5, 1, 4, C.cream);
  if (muted) {
    for (var i = 0; i < 5; i++) rect(b.x + 10 + i, b.y + 3 + i, 1, 1, C.red);
    for (var k = 0; k < 5; k++) rect(b.x + 10 + k, b.y + 7 - k, 1, 1, C.red);
  } else {
    rect(b.x + 11, b.y + 5, 1, 4, C.gold); rect(b.x + 13, b.y + 4, 1, 6, C.gold); rect(b.x + 15, b.y + 3, 1, 8, '#8a7a3a');
  }
}

function audio() {
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = muted ? 0 : 0.42; master.connect(AC.destination);
      loadSfx(); loadBgm(bgmTrackFor());
    }
    if (AC.state === 'suspended') AC.resume();
    if (!muted) startBgm();          /* 首觸手勢之後才允許出聲，BGM 也掛在這 */
  } catch (e) { AC = null; }
  return AC;
}
function noiseBank() {
  if (noiseBuf || !AC) return noiseBuf;
  var n = Math.floor(AC.sampleRate * 0.7), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  noiseBuf = b; return b;
}
/* 一條包絡：0 → peak（attack）→ 0（decay） */
function adsr(g, t0, peak, atk, dur) {
  try {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  } catch (e) {}
}
/* 一個振盪音：可從 f0 滑到 f1 */
function osc(t0, type, f0, f1, dur, peak, atk, dest) {
  if (!AC) return;
  try {
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    adsr(g, t0, peak, atk || 0.006, dur);
    o.connect(g); g.connect(dest || master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (e) {}
}
/* 一段噪聲：可選帶通／低通 */
function nz(t0, dur, peak, filt, f, q, atk) {
  if (!AC) return;
  try {
    var src = AC.createBufferSource(), g = AC.createGain();
    src.buffer = noiseBank(); src.loop = true;
    if (filt === 'bp' || filt === 'hp' || filt === 'lp') {
      var bq = AC.createBiquadFilter();
      bq.type = filt === 'bp' ? 'bandpass' : filt === 'hp' ? 'highpass' : 'lowpass';
      bq.frequency.value = f; bq.Q.value = q || 1;
      src.connect(bq); bq.connect(g);
    } else src.connect(g);
    adsr(g, t0, peak, atk || 0.004, dur);
    g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  } catch (e) {}
}
function gate(key, ms) {
  var t = performance.now();
  if (sndAt[key] && t - sndAt[key] < ms) return false;
  sndAt[key] = t; return true;
}
function snd(n, arg) {
  if (DEV) window.__SNDCNT[n] = (window.__SNDCNT[n] || 0) + 1;
  if (muted) return;                       /* 靜音＝一個節點都不開，不是把音量調 0 還繼續建節點 */
  if (!audio() || !AC) return;
  var t = AC.currentTime;
  try {
    if (n === 'swing') { if (!gate('swing', 90)) return; if (playSfx('swing', .5)) return; nz(t, .09, .05, 'hp', 900, 1); }
    else if (n === 'hit') {                       // 刀刃入肉＝金屬短擊＋悶底
      if (!gate('hit', 55)) return;
      if (playSfx('hit', .8)) return;
      nz(t, .07, .10, 'bp', 2600, 6);
      osc(t, 'square', 1500, 900, .07, .045);
      osc(t, 'triangle', 320, 180, .10, .05);
    } else if (n === 'block') {                   // 兵器相擋＝更亮更長的一記金鐵聲
      if (!gate('block', 70)) return;
      if (playSfx('block', .8)) return;
      nz(t, .16, .12, 'bp', 3300, 9);
      osc(t, 'square', 2200, 1500, .13, .05);
      osc(t, 'square', 3100, 2200, .10, .035);
      osc(t, 'triangle', 500, 300, .18, .04);
    } else if (n === 'clank') {                   // 敵兵被殺＝兵器砸地（11-24 他定：不要喊聲，要兵器聲）
      if (!gate('clank', 60)) return;
      var cr = arg === 'gen' ? .62 : arg === 'cav' ? .78 : 1.05;
      if (playSfx('block', .55, cr)) return;
      nz(t, .13, .10, 'bp', 2900, 8);
      osc(t, 'square', 1900 * cr, 1200 * cr, .11, .04);
      osc(t, 'triangle', 620 * cr, 380 * cr, .17, .05);
    } else if (n === 'die') {                     // 玩家挨一刀：悶響＋一聲痛呼
      if (!gate('die', 120)) return;
      if (playSfx('die', .9)) return;
      osc(t, 'sine', 170, 60, .22, .16);
      nz(t, .12, .08, 'lp', 700, 1);
      nz(t + .03, .09, .07, 'bp', 2400, 6);   /* 11-24 去人聲：這聲換成甲片震響 */
    } else if (n === 'bow') {
      if (!gate('bow', 60)) return;
      if (playSfx('bow', .6)) return;
      nz(t, .05, .06, 'hp', 2200, 1);
      osc(t, 'sawtooth', 900, 260, .06, .03);
    } else if (n === 'chest') {
      if (playSfx('chest', .7)) return;
      osc(t, 'triangle', 660, 0, .09, .06); osc(t + .07, 'triangle', 880, 0, .09, .06);
      osc(t + .14, 'triangle', 1320, 0, .16, .06);
    } else if (n === 'wall') {                    // 砸屋＝磚木碎裂
      if (!gate('wall', 90)) return;
      if (playSfx('wall', .8)) return;
      nz(t, .13, .10, 'bp', 900, 1.4);
      osc(t, 'triangle', 210, 120, .12, .05);
    } else if (n === 'crash') {                   // 一整片屋塌＝低頻轟＋木樑散架
      if (playSfx('crash', .9)) return;
      nz(t, .55, .16, 'lp', 900, 1);
      osc(t, 'sine', 120, 40, .5, .18);
      for (var i = 0; i < 4; i++) nz(t + .06 + i * .09, .12, .07, 'bp', 1400 + i * 300, 2);
    } else if (n === 'war') {                     // 敵將鎖定追蹤＝戰鼓一記＋銅鑼（舊 here 是長吼，已去人聲）
      if (!gate('war', 220)) return;
      if (playSfx('plaque', .7, .9)) return;
      osc(t, 'sine', 150, 55, .18, .20); nz(t, .06, .10, 'lp', 400, 1);
      nz(t + .12, .5, .09, 'bp', 620, 3); osc(t + .12, 'sine', 311, 300, .5, .06);
    } else if (n === 'bossin') {                  // 敵將出擊＝戰鼓兩下＋低沉號角
      if (playSfx('bossin', .9)) return;
      osc(t, 'sine', 150, 55, .18, .20); nz(t, .06, .10, 'lp', 400, 1);
      osc(t + .22, 'sine', 150, 55, .18, .20); nz(t + .22, .06, .10, 'lp', 400, 1);
      osc(t + .1, 'sawtooth', 110, 110, .8, .05);
      osc(t + .1, 'sawtooth', 165, 165, .8, .04);
      osc(t + .1, 'sawtooth', 220, 220, .7, .03);
    } else if (n === 'win') {                     // 過關＝三音上行號角＋鼓＋鑼
      if (playSfx('win', .7)) return;
      var seq = [[392, .16], [523, .16], [659, .34]], k;
      for (k = 0; k < 3; k++) {
        var st = t + k * .17;
        osc(st, 'square', seq[k][0], seq[k][0], seq[k][1], .05);
        osc(st, 'sawtooth', seq[k][0] * 2, seq[k][0] * 2, seq[k][1], .02);
      }
      osc(t, 'sine', 140, 50, .3, .20);
      nz(t + .52, .5, .10, 'bp', 620, 3);
      osc(t + .52, 'sine', 311, 300, .55, .07);
      osc(t + .52, 'sine', 622, 600, .45, .04);
    } else if (n === 'lose') {                    /* 舊 lose.m4a 是一聲人聲痛呼，已撤；換大鐘一記 */
      if (playSfx('plaque', .85, .72)) return;
      osc(t, 'sawtooth', 220, 150, .35, .06);
      osc(t + .3, 'sawtooth', 160, 90, .55, .06);
      osc(t, 'sine', 110, 40, .5, .18);
    } else if (n === 'qin') {
      if (!gate('qin', 180)) return;
      var qn = [196, 220, 262, 294][Math.floor(elapsed * 2) % 4];
      osc(t, 'triangle', qn, qn, .45, .07); osc(t + .02, 'sine', qn * 2, qn * 2, .32, .025);
    } else if (n === 'plaque') {
      if (playSfx('plaque', .6)) return;
      osc(t, 'sine', 150, 60, .22, .16); nz(t, .05, .07, 'lp', 500, 1);
      osc(t + .18, 'triangle', 700, 700, .18, .04);
    } else if (n === 'tick') {
      if (!gate('tick', 70)) return;
      nz(t, .04, .05, 'hp', 3000, 1); osc(t, 'square', 1800, 1200, .04, .02);
    }
  } catch (e) {}
}

/* ── BGM（11-24 他定：找一些遊戲 BGM，古風類型）
   真素材這一輪沒拿到：這臺機器直連 archive.org 不通（000）、OpenGameArt 全站"中國風"音樂只有兩條、
   國內素材站（愛給網／光廠／熊貓）清一色要商用授權、incompetech 目錄 403。
   所以先按五聲音階現場合成三條循環（宮商角徵羽；古箏撥絃＝三角波＋噪聲起振＋低通收口，戰鼓＝低頻下滑＋悶噪），
   同時把真素材通道留死：往 h5/bgm/ 放 title.m4a／b1.m4a／b2.m4a，解碼成功就優先播文件、合成自動閉嘴。 */
var BGM_BASE = 196, BGM_FILES = ['title', 'b1', 'b2'];
var bgmBuf = {}, bgmTimer = null, bgmSrc = null, bgmGain = null, bgmWhich = '', bgmStep = 0, bgmNextT = 0, bgmNodes = [];
var BGM_TRACKS = {
  /* mel／bass＝[第幾拍, 音級（每八度 5 級，0＝宮）]，drum＝[第幾拍]，loop＝循環拍數 */
  title: { bpm: 58, loop: 16, dur: 2.6, vol: .16, mel: [[0, 15], [3, 17], [6, 19], [8, 18], [11, 16], [13, 14], [14, 15]], drum: [], bass: [[0, 3], [8, 5]] },
  b1: { bpm: 92, loop: 16, dur: 1.15, vol: .13, mel: [[0, 12], [2, 14], [4, 16], [6, 17], [8, 16], [10, 14], [12, 12], [13, 14], [14, 15]], drum: [0, 8], bass: [[0, 0], [8, 2]] },
  b2: { bpm: 116, loop: 16, dur: .85, vol: .13, mel: [[0, 16], [1, 17], [2, 19], [4, 18], [6, 16], [7, 15], [8, 14], [10, 16], [12, 19], [13, 21], [14, 20], [15, 18]], drum: [0, 2, 4, 6, 8, 10, 12, 14], bass: [[0, 0], [4, 0], [8, 2], [12, 2]] },
  /* b3＝第五章往後的壓場樂（11-25 補關時加）。沒有對應的 m4a 素材，走合成五聲音階，
     慢速＋無小鼓、低兩度，跟 b1/b2 拉開層次；startBgm 拿到真素材檔會優先播檔案。 */
  b3: { bpm: 76, loop: 16, dur: 1.4, vol: .13, mel: [[0, 14], [2, 12], [4, 10], [6, 12], [8, 15], [10, 14], [12, 12], [13, 10], [14, 9], [15, 10]], drum: [0, 6, 8], bass: [[0, 1], [6, 3], [12, 1]] }
};
function pentaHz(i) {
  var oct = Math.floor(i / 5), deg = i % 5, semi = [0, 2, 4, 7, 9][deg];
  return BGM_BASE * Math.pow(2, oct - 2 + semi / 12);
}
function loadBgm(which) {
  var files = which ? [which] : BGM_FILES;
  for (var i = 0; i < files.length; i++) (function (k) {
    if (bgmBuf[k]) return;
    fetch('bgm/' + k + '.m4a').then(function (r) { return r.ok ? r.arrayBuffer() : null; })
      .then(function (b) {
        if (!b) return;
        AC.decodeAudioData(b).then(function (buf) {
          bgmBuf[k] = buf;
          if (bgmWhich === k && bgmTimer) { stopBgm(); bgmWhich = ''; startBgm(k); }
        }, function () {});
      }, function () {});
  })(files[i]);
}
function trackBgmNode(node) {
  bgmNodes.push(node);
  node.onended = function () { var i = bgmNodes.indexOf(node); if (i >= 0) bgmNodes.splice(i, 1); };
}
function pluck(t0, hz, dur, vol) {
  if (DEV) window.__BGMCNT.pluck++;
  var o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
  o.type = 'triangle'; o.frequency.value = hz;
  f.type = 'lowpass'; f.frequency.setValueAtTime(hz * 7, t0);
  f.frequency.exponentialRampToValueAtTime(Math.max(120, hz * 1.6), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + .01);
  g.gain.exponentialRampToValueAtTime(.0004, t0 + dur);
  o.connect(f); f.connect(g); g.connect(bgmGain); o.start(t0); o.stop(t0 + dur + .05); trackBgmNode(o);
  var n = AC.createBufferSource(), ng = AC.createGain(), nb = AC.createBiquadFilter();
  n.buffer = noiseBank();
  nb.type = 'bandpass'; nb.frequency.value = hz * 2.6; nb.Q.value = 1.1;
  ng.gain.setValueAtTime(vol * .55, t0); ng.gain.exponentialRampToValueAtTime(.0004, t0 + .09);
  n.connect(nb); nb.connect(ng); ng.connect(bgmGain); n.start(t0); n.stop(t0 + .1); trackBgmNode(n);
}
function bgmDrum(t0, vol) {
  if (DEV) window.__BGMCNT.drum++;
  var o = AC.createOscillator(), g = AC.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(112, t0); o.frequency.exponentialRampToValueAtTime(44, t0 + .17);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0004, t0 + .22);
  o.connect(g); g.connect(bgmGain); o.start(t0); o.stop(t0 + .25); trackBgmNode(o);
  var n = AC.createBufferSource(), ng = AC.createGain(), nf = AC.createBiquadFilter();
  n.buffer = noiseBank(); nf.type = 'lowpass'; nf.frequency.value = 380;
  ng.gain.setValueAtTime(vol * .5, t0); ng.gain.exponentialRampToValueAtTime(.0004, t0 + .1);
  n.connect(nf); nf.connect(ng); ng.connect(bgmGain); n.start(t0); n.stop(t0 + .12); trackBgmNode(n);
}
function bgmTrackFor() {
  if (state === 'title') return 'title';
  /* 三檔配樂按章分：首章中板、2~4 章重鼓、5 章往後（水／沙／夜）另一檔。
     只有三支曲子（bgm/*.m4a），所以是分段不是逐關。 */
  if (!level) return 'b1';
  return level.idx >= 4 ? 'b3' : (level.idx >= 1 ? 'b2' : 'b1');
}
function stopBgm() {
  if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  if (bgmSrc) { try { bgmSrc.stop(); } catch (e) {} bgmSrc = null; }
  var old = bgmNodes.slice(); bgmNodes = [];
  for (var i = 0; i < old.length; i++) { try { old[i].stop(); } catch (e) {} }
}
function startBgm(which) {
  which = which || bgmTrackFor();
  if (!AC || muted) { stopBgm(); bgmWhich = which; return; }
  if (!bgmGain) { bgmGain = AC.createGain(); bgmGain.connect(master); }
  bgmGain.gain.value = 1;
  if (bgmWhich === which && (bgmTimer || bgmSrc)) return;
  stopBgm(); bgmWhich = which;
  if (bgmBuf[which]) {                                  /* 真素材到位＝優先播文件，無縫循環 */
    try {
      var t = AC.currentTime + .06, b = bgmBuf[which], g = AC.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.7, t + 1.2);
      bgmSrc = AC.createBufferSource(); bgmSrc.buffer = b; bgmSrc.loop = true;
      bgmSrc.connect(g); g.connect(bgmGain); bgmSrc.start(t); if (DEV) window.__BGMCNT.file++;
      return;
    } catch (e) { stopBgm(); }
  }
  var tr = BGM_TRACKS[which], spb = 60 / tr.bpm;
  bgmStep = 0; bgmNextT = AC.currentTime + .08;
  var sched = function () {
    if (!AC || muted) return;
    var ahead = AC.currentTime + 1.2;
    while (bgmNextT < ahead) {
      var beat = bgmStep % tr.loop, dt = beat * spb;
      for (var i = 0; i < tr.mel.length; i++) if (tr.mel[i][0] === beat) pluck(bgmNextT + dt, pentaHz(tr.mel[i][1]), tr.dur, tr.vol);
      for (var k = 0; k < tr.bass.length; k++) if (tr.bass[k][0] === beat) pluck(bgmNextT + dt, pentaHz(tr.bass[k][1]) / 2, tr.dur * 1.6, tr.vol * .8);
      for (var d = 0; d < tr.drum.length; d++) if (tr.drum[d] === beat) bgmDrum(bgmNextT + dt, tr.vol * 1.5);
      bgmNextT += spb; bgmStep++;
    }
  };
  sched();
  bgmTimer = setInterval(sched, 250);
}
document.addEventListener('visibilitychange', function () {
  if (document.hidden) stopBgm();
  else if (!muted) startBgm();
});

/* ---------------------------------------------------------------- 地圖 */
function buildMap() {
  grid = []; sideOf = [];
  for (var r = 0; r < WROWS; r++) {
    grid[r] = []; sideOf[r] = [];
    for (var c = 0; c < WCOLS; c++) { grid[r][c] = EMPTY; sideOf[r][c] = null; }
  }
  // 大本營＝一圈城牆（11-24 他定：大本營是城牆圍住，房屋在牆外空地上；四面各留一份耐久，砸穿＝那一面破）
  for (var c = BASE.c0; c <= BASE.c1; c++) { grid[BASE.r0][c] = WALL; sideOf[BASE.r0][c] = 'N'; grid[BASE.r1][c] = WALL; sideOf[BASE.r1][c] = 'S'; }
  for (var r = BASE.r0 + 1; r <= BASE.r1 - 1; r++) { grid[r][BASE.c0] = WALL; sideOf[r][BASE.c0] = 'W'; grid[r][BASE.c1] = WALL; sideOf[r][BASE.c1] = 'E'; }
  // 內院：主角那一格院子，左右兩枚石墩＝第二層（拆不動，只留中間一格站 NPC）
  wall = { N: wallMax, E: wallMax, S: wallMax, W: wallMax };

  /* 戰場地形：每關寫死（可學習），行列號是世界座標（15 列 × 20 行）。
     世界第一／最後一列和邊緣一行留空＝進兵走廊；山巖／松林／石堆＝拆不動，民房／拒馬＝可拆。
     城池連同一圈緩衝帶裏永遠不放障礙——敵兵要能繞着屋舍走。 */
  var L = level.def, i;
  /* 11-24 他定"走路被擋"：主路（主角列）上的障礙全部挪走——
     lvl0 (7,4)山→(8,4)、(7,7)石→(8,7)、(7,14)拒馬→(5,14)；
     lvl1 (7,13)石→(6,12)、(7,17)山→(6,17)；lvl2 主路是 c4：(4,11)松→(3,11)、(4,13)房→(5,13)。
     原位數量不變（除 lvl0 那行三連拒馬讓出中路一格）。 */
  var TERRAIN = [
    /* 0 涿郡（舊 TER[0]，一格不動：它過關率 3/6 是量出來的） */
    { mount: [[2, 12], [12, 12], [8, 4], [1, 6], [13, 7]],
      pine: [[3, 14], [4, 13], [11, 14], [12, 13], [1, 10], [6, 9], [9, 9], [13, 10], [2, 8]],
      stone: [[4, 11], [10, 11], [8, 7], [13, 5], [1, 3]],
      house: [[2, 16], [3, 16], [11, 16], [12, 16], [6, 12], [8, 12]],
      abat: [[6, 14], [5, 14], [8, 14], [3, 9], [11, 9]] },
    /* 1 虎牢關（舊 TER[1]，四面進兵＋四座弓臺） */
    { mount: [[2, 4], [12, 4], [2, 15], [12, 15], [6, 17]],
      pine: [[1, 9], [1, 10], [13, 9], [13, 10], [4, 13], [10, 13], [6, 2], [8, 2]],
      stone: [[5, 5], [9, 5], [5, 14], [9, 14], [6, 12]],
      house: [[3, 6], [11, 6], [3, 13], [11, 13], [1, 6], [13, 6]],
      abat: [[6, 6], [8, 6], [6, 13], [8, 13], [4, 12], [10, 12]] },
    /* 2 濮陽·火：南高北低，火從第 3 排往下推；掩體成對擺在東西兩翼，燒穿哪一翼就棄哪一路 */
    { mount: [[2, 4], [12, 4], [1, 14], [13, 14]],
      pine: [[3, 7], [11, 7], [4, 15], [10, 15], [2, 6], [12, 6]],
      stone: [[6, 5], [8, 5], [3, 13], [11, 13], [6, 17], [8, 17]],
      house: [[2, 12], [3, 12], [11, 12], [12, 12], [4, 5], [10, 5]],
      abat: [[5, 13], [9, 13], [2, 16], [12, 16], [6, 7], [8, 7]] },
    /* 3 長坂坡（舊 TER[2]，一格不動：騎兵走廊靠的就是這一版摆位） */
    { mount: [[9, 2], [13, 4], [12, 10], [8, 14], [3, 16]],
      pine: [[9, 4], [11, 6], [13, 8], [9, 8], [3, 11], [1, 13], [6, 12], [11, 12], [8, 6]],
      stone: [[10, 5], [12, 3], [8, 9], [5, 10], [10, 13], [2, 15]],
      house: [[9, 7], [9, 10], [7, 11], [8, 12], [3, 13], [5, 13], [11, 8]],
      abat: [[8, 4], [10, 8], [12, 6], [1, 10], [5, 14]] },
    /* 4 赤壁·連環：江面切成幾塊「船臺」，中間只留窄橋；本關水軍從北/東/西來 */
    { mount: [[2, 4], [12, 4]],
      pine: [[6, 4], [8, 4], [2, 13], [12, 13]],
      stone: [[5, 7], [9, 7], [5, 14], [9, 14]],
      house: [[3, 9], [11, 9], [6, 16], [8, 16]],
      abat: [[4, 12], [10, 12], [2, 7], [12, 7]],
      water: [[4, 6], [4, 7], [10, 6], [10, 7], [3, 15], [4, 15], [10, 15], [11, 15],
              [1, 18], [2, 18], [3, 18], [11, 18], [12, 18], [13, 18]] },
    /* 5 潼關·雪：沙暴 5 格 ⇒ 障礙要「近」才有意義，中場一排拒馬當聽聲的参照物 */
    { mount: [[1, 4], [13, 4], [1, 15], [13, 15], [6, 2], [8, 2]],
      pine: [[3, 6], [11, 6], [2, 11], [12, 11], [4, 16], [10, 16]],
      stone: [[5, 5], [9, 5], [6, 14], [8, 14], [3, 13], [11, 13]],
      house: [[2, 7], [12, 7], [5, 13], [9, 13]],
      abat: [[6, 6], [8, 6], [4, 15], [10, 15], [6, 17], [8, 17]] },
    /* 6 定軍山：六座墩臺＝def.archers 那一組（buildMap 會把它們鋪成 ABUT），山道兩側壓石 */
    { mount: [[2, 3], [12, 3], [1, 9], [13, 9], [6, 16], [8, 16]],
      pine: [[4, 7], [10, 7], [3, 15], [11, 15]],
      stone: [[6, 8], [8, 8], [2, 12], [12, 12], [5, 17], [9, 17]],
      house: [[2, 7], [12, 7], [4, 16], [10, 16]],
      abat: [[6, 5], [8, 5], [3, 11], [11, 11]] },
    /* 7 上方谷·雨：谷地＝東西兩壁壓山，中路寬、兩側屋舍（雨裏燒不起火，火栅不在本關） */
    { mount: [[2, 5], [12, 5], [1, 12], [13, 12]],
      pine: [[3, 4], [11, 4], [4, 14], [10, 14], [2, 8], [12, 8]],
      stone: [[5, 6], [9, 6], [6, 16], [8, 16], [3, 17], [11, 17]],
      house: [[2, 13], [3, 13], [11, 13], [12, 13], [5, 15], [9, 15]],
      abat: [[6, 7], [8, 7], [4, 11], [10, 11], [2, 16], [12, 16]] },
    /* 8 五丈原：四面進兵 ⇒ 中間留十字寬道，四角壓山把兵擠向四門 */
    { mount: [[2, 4], [12, 4], [2, 16], [12, 16], [6, 2], [8, 2]],
      pine: [[4, 6], [10, 6], [3, 12], [11, 12], [5, 17], [9, 17]],
      stone: [[2, 8], [12, 8], [6, 14], [8, 14], [1, 13], [13, 13]],
      house: [[3, 10], [11, 10], [4, 15], [10, 15], [2, 14], [12, 14]],
      abat: [[5, 6], [9, 6], [5, 13], [9, 13]] },
    /* 9 空城：城門大开＝場子要空。只有兩側松林與一排屋基，讓騎兵一路衝到門前 */
    { mount: [[1, 5], [13, 5], [1, 15], [13, 15]],
      pine: [[3, 4], [11, 4], [2, 12], [12, 12]],
      stone: [[6, 6], [8, 6], [6, 15], [8, 15]],
      house: [[4, 14], [10, 14], [3, 16], [11, 16], [5, 16], [9, 16]],
      abat: [[5, 5], [9, 5], [5, 13], [9, 13]] },
    /* 10 荊州·江水：下緣一條江，留中段一道堤當第四入口 ⇒ 四路裏最遠的那一路從水上來 */
    { mount: [[2, 4], [12, 4], [1, 10], [13, 10]],
      pine: [[4, 5], [10, 5], [3, 13], [11, 13], [6, 16], [8, 16]],
      stone: [[6, 6], [8, 6], [2, 14], [12, 14], [5, 12], [9, 12]],
      house: [[3, 7], [11, 7], [4, 15], [10, 15], [2, 17], [12, 17]],
      abat: [[5, 7], [9, 7], [6, 12], [8, 12], [4, 17], [10, 17]],
      water: [[2, 18], [3, 18], [4, 18], [10, 18], [11, 18], [12, 18], [1, 16], [13, 16],
              [1, 12], [2, 12], [3, 12], [4, 12], [5, 12], [9, 12], [10, 12], [11, 12], [12, 12], [13, 12]] }
  ];
  function waterBand(c0, c1, r0, r1) {
    var out = [], r, c;
    for (r = r0; r <= r1; r++) for (c = c0; c <= c1; c++) out.push([c, r]);
    return out;
  }
  var TER_BY_ID = {
    zhuo: TERRAIN[0], hulao: TERRAIN[1], puyang: TERRAIN[2], changban: TERRAIN[3],
    tongguan: TERRAIN[5], dingjun: TERRAIN[6], shangfang: TERRAIN[7], wuzhang: TERRAIN[8], kongcheng: TERRAIN[9], jingzhou: TERRAIN[10],
    yingchuan: {
      mount: [[2, 3], [12, 3], [1, 12], [13, 12]],
      pine: [[3, 6], [11, 6], [4, 14], [10, 14], [2, 9], [12, 9], [6, 4], [8, 4]],
      stone: [[5, 5], [9, 5], [6, 15], [8, 15]],
      house: [[2, 13], [3, 13], [11, 13], [12, 13], [4, 8], [10, 8]],
      abat: [[5, 14], [9, 14], [2, 16], [12, 16]],
      water: [[8, 6], [9, 6], [10, 6], [8, 7], [9, 7], [10, 7], [9, 8], [10, 8]]
    },
    xuzhou: {
      mount: [[1, 4], [13, 4], [2, 14], [12, 14]],
      pine: [[3, 7], [11, 7], [2, 11], [12, 11], [5, 3], [9, 3]],
      stone: [[6, 5], [8, 5], [6, 12], [8, 12], [3, 15], [11, 15]],
      house: [[2, 8], [3, 8], [11, 8], [12, 8], [4, 13], [10, 13], [2, 16], [12, 16]],
      abat: [[5, 10], [9, 10], [4, 16], [10, 16], [2, 13], [12, 13]]
    },
    dangyang: {
      mount: [[2, 3], [12, 3], [1, 12], [13, 12], [3, 17], [11, 17]],
      pine: [[4, 6], [10, 6], [3, 9], [11, 9], [5, 14], [9, 14], [2, 15], [12, 15]],
      stone: [[5, 5], [9, 5], [5, 12], [9, 12], [6, 15], [8, 15]],
      house: [[2, 7], [12, 7], [4, 13], [10, 13], [2, 16], [12, 16]],
      abat: [[5, 9], [9, 9], [4, 15], [10, 15]],
      water: waterBand(1, 5, 10, 10).concat(waterBand(9, 13, 10, 10))
    },
    jiangxia: {
      mount: [], pine: [], stone: [],
      house: [[2, 6], [12, 6], [3, 14], [11, 14]],
      abat: [[4, 9], [10, 9]],
      water: waterBand(2, 12, 3, 16)
    },
    caochuan: {
      mount: [], pine: [[1, 1], [13, 1], [1, 18], [13, 18]], stone: [], house: [], abat: [],
      water: waterBand(3, 11, 2, 17)
    },
    chibi: {
      mount: [], pine: [], stone: [], house: [],
      abat: [[2, 4], [12, 4], [2, 15], [12, 15]],
      water: waterBand(2, 12, 3, 16)
    },
    maicheng: {
      mount: [[2, 3], [12, 3], [1, 14], [13, 14], [3, 17], [11, 17]],
      pine: [[4, 6], [10, 6], [3, 10], [11, 10], [5, 15], [9, 15]],
      stone: [[6, 5], [8, 5]],
      house: [[2, 8], [12, 8], [4, 15], [10, 15]],
      abat: [[5, 9], [9, 9], [4, 12], [10, 12]],
      water: waterBand(1, 5, 10, 12).concat(waterBand(9, 13, 10, 12))
    },
    jieting: {
      mount: [[2, 3], [12, 3], [1, 10], [13, 10], [3, 16], [11, 16]],
      pine: [[4, 6], [10, 6], [2, 9], [12, 9], [5, 13], [9, 13]],
      stone: [[6, 4], [8, 4], [5, 11], [9, 11], [4, 15], [10, 15]],
      house: [[2, 7], [12, 7], [3, 13], [11, 13]],
      abat: [[5, 8], [9, 8], [4, 12], [10, 12]]
    },
    jiange: {
      mount: [[1, 3], [13, 3], [2, 6], [12, 6], [1, 13], [13, 13], [3, 17], [11, 17]],
      pine: [[4, 5], [10, 5], [2, 11], [12, 11], [5, 15], [9, 15]],
      stone: [[5, 4], [9, 4], [5, 12], [9, 12], [4, 14], [10, 14], [3, 7], [11, 7], [2, 15], [12, 15], [6, 16], [8, 16]],
      house: [[2, 8], [12, 8], [3, 14], [11, 14]],
      abat: [[5, 7], [9, 7], [4, 10], [10, 10]]
    },
    chengdu: {
      mount: [[1, 3], [13, 3], [1, 16], [13, 16]],
      pine: [[3, 5], [11, 5], [2, 14], [12, 14], [4, 3], [10, 3]],
      stone: [[5, 6], [9, 6], [4, 15], [10, 15], [2, 17], [12, 17]],
      house: [[2, 8], [3, 8], [11, 8], [12, 8], [4, 13], [10, 13]],
      abat: [[5, 15], [9, 15], [2, 12], [12, 12]]
    },
    wuguan: {
      mount: [[1, 3], [13, 3], [1, 9], [13, 9], [1, 15], [13, 15]],
      pine: [[3, 5], [11, 5], [3, 12], [11, 12]], stone: [[5, 4], [9, 4], [5, 10], [9, 10]],
      house: [], abat: []
    }
  };
  var TER = TER_BY_ID[L.id] || TERRAIN[level.idx] || TERRAIN[0];
  var reserved = {};
  [TER.mount, TER.pine, TER.stone, TER.house, TER.abat].forEach(function (list) {
    for (var ri = 0; ri < list.length; ri++) reserved[list[ri][1] * WCOLS + list[ri][0]] = 1;
  });
  function put(list, t) {
    for (var j = 0; j < list.length; j++) {
      var c = list[j][0], r = list[j][1];
      if (c < 1 || c > WCOLS - 2 || r < 1 || r > WROWS - 2 || inKeepZone(c, r)) continue;
      /* 主路擴成三格寬：中間走人，兩側留擦身冗餘；撞到主路的障礙自動挪到最近空位，不直接刪掉。 */
      if (L.special !== 'hidden' && Math.abs(c - LORD.c) <= 1) {
        var moved = false;
        for (var rad = 2; rad <= 3 && !moved; rad++) {
          for (var dx = -rad; dx <= rad && !moved; dx++) for (var dy = -rad; dy <= rad; dy++) {
            var nc = c + dx, nr = r + dy;
            if (nc < 1 || nc > WCOLS - 2 || nr < 1 || nr > WROWS - 2 || inKeepZone(nc, nr) || Math.abs(nc - LORD.c) <= 1 || reserved[nr * WCOLS + nc]) continue;
            if (grid[nr][nc] === EMPTY) { c = nc; r = nr; moved = true; break; }
          }
        }
        if (!moved) continue;
      }
      if (grid[r][c] === EMPTY) grid[r][c] = t;
    }
  }
  put(TER.mount, MOUNT); put(TER.pine, PINE); put(TER.stone, STONE);
  put(TER.house, HOUSE); put(TER.abat, ABAT); put(TER.abut || [], ABUT);
  /* 江面／船格（§6.3「河/海：雙方都不能過」）：水線自己留窄橋，且永遠不壓大本營那一圈，
     否則敵兵 BFS 到不了城、這一關就變成"等時間"。留縫的位置寫在 terrain 表裏，
     由 mapcheck 那把尺子逐關驗證（連不通行＝紅）。 */
  if (TER.water) for (i = 0; i < TER.water.length; i++) {
    var wc = TER.water[i][0], wr = TER.water[i][1];
    if (wc < 0 || wc >= WCOLS || wr < 0 || wr >= WROWS || inKeepZone(wc, wr)) continue;
    if (wr === WROWS - 1 || wc === 0 || wc === WCOLS - 1) continue;   // 四邊進兵走廊永遠是水外空地
    if (L.id === 'jiangxia' || L.id === 'chibi') { if (wc === LORD.c) continue; }   // 水戰留一格敵軍登岸棧道，其餘大面積水面
    else if (!L.boat && Math.abs(wc - LORD.c) <= 1) continue;   // 其他非船關留三格寬主路
    if (grid[wr][wc] === EMPTY) grid[wr][wc] = WATER;
  }
  // 弓箭手高臺（世界座標；這一格強制成石臺，塔才必現）
  for (i = 0; i < L.archers.length; i++) {
    var a = L.archers[i];
    /* 弓兵點位永遠強制成實心臺（塔才必現）。定軍山把它鋪成墩臺＝§6.3「高臺射程×1.5」的實體依據，
       其餘關保持石堆外觀，行為一格沒變。 */
    if (a.c >= 0 && a.c < WCOLS && a.r >= 0 && a.r < WROWS && !inKeepZone(a.c, a.r))
      grid[a.r][a.c] = L.abut ? ABUT : STONE;
  }
  grid[SPAWN.r][SPAWN.c] = EMPTY; grid[LORD.r][LORD.c] = EMPTY;   /* 出生位與主角位永遠可走 */
  if (L.special === 'awakening') grid[BASE.r1][LORD.c] = EMPTY;   /* 成都南門大開，阿斗要先出城尋劍 */
  if (L.special === 'hidden') {
    level.hiddenRoad = {}; level.hiddenRoadPath = [];
    function roadTile(c, r) {
      if (c < 0 || c >= WCOLS || r < 0 || r >= WROWS) return;
      var key = r * WCOLS + c;
      grid[r][c] = EMPTY; level.hiddenRoad[key] = 1;
      var last = level.hiddenRoadPath[level.hiddenRoadPath.length - 1];
      if (!last || last.c !== c || last.r !== r) level.hiddenRoadPath.push({ c: c, r: r });
    }
    var rp = L.road || [];
    for (var hi = 0; hi < rp.length; hi++) {
      var prev = hi ? rp[hi - 1] : [LORD.c, BASE.r0 - 1], tc = rp[hi][0], tr = rp[hi][1];
      var rc = prev[0], rr = prev[1]; roadTile(rc, rr);
      while (rc !== tc) { rc += tc > rc ? 1 : -1; roadTile(rc, rr); }
      while (rr !== tr) { rr += tr > rr ? 1 : -1; roadTile(rc, rr); }
    }
  }
  for (var dk in destroyed) {
    var dr = Math.floor(dk / WCOLS), dc = dk % WCOLS;
    if (dr >= 0 && dr < WROWS && dc >= 0 && dc < WCOLS) grid[dr][dc] = EMPTY;
  }
}
/* 主幹道（純視覺）：主角列＝南北大道（穿過大本營院內的那格鋪成院內石板）＋
   世界四邊一圈環道（11-24 他定"路線不清晰、加一點冗餘"：c0/c14/r0/r19 是 put()
   永遠不放障礙的走廊，鋪上路磚等於把"保證能走"的備用通道畫出來）；交叉口鋪十字。
   只鋪在空地格上，牆/障礙格自然跳過。 */
function isRoad(c, r) {
  if (level && level.def.special === 'hidden') {
    var road = level.hiddenRoad || {}, key = r * WCOLS + c;
    if (!road[key]) return 0;
    var lr = road[r * WCOLS + c - 1] || road[r * WCOLS + c + 1];
    var ur = road[(r - 1) * WCOLS + c] || road[(r + 1) * WCOLS + c];
    if (lr && ur) return 7;
    if (lr) return 4;
    return 5;
  }
  var vert = c === LORD.c || c === 0 || c === WCOLS - 1;
  var horiz = r === 0 || r === WROWS - 1;
  if (vert && horiz) return 7;
  if (vert) return 5;
  if (horiz) return 4;
  return 0;
}
function tileAt(x, y) {
  var c = Math.floor(x / T), r = Math.floor((y - HUD) / T);
  if (c < 0 || c >= WCOLS || r < 0 || r >= WROWS) return -1;
  return grid[r][c];
}
/* ── 章節機制（§8 新機制那一欄）：火柵推進／沙暴夜戰視野／大雨。全部只在 def 有值時啟動。 ──
   火柵（§6.3「每 1.0s 推進 1 格，燒穿一切（含屋舍 5 點/秒）」）：在 15×20 的地圖上
   一秒一排會兩分鐘燒完全場，所以按「排」推、每排留 def.fire.holes 個縫＋主路那條永遠留縫，
   火頭存活 7 秒退場留成空地。火不奪主角性命（§3.1 鐵律只有近身兵／箭／屋塌會掉命）：
   它是「把一路掩體和通路燒掉」的地形，不是第四種死亡來源。 */
function firePutRow(row, holes) {
  var i;
  for (i = 1; i <= WCOLS - 2; i++) {
    if (inKeepZone(i, row) || i === LORD.c) continue;
    if (grid[row][i] === WALL || grid[row][i] === WATER) continue;
    if ((hash2(i * 5 + 3, row * 11 + 7) % 13) < holes) continue;   // 確定性留縫：同一關每次火線位置一樣
    if (breakable(grid[row][i])) { fires.push({ c: i, r: row, t: 7, eat: 1 }); continue; }
    grid[row][i] = BURN; fires.push({ c: i, r: row, t: 7 });
  }
}
/* 火箭點火（§8 赤壁「可點燃木船」）：本機沒有船甲板，可燃的就是屋舍與拒馬。
   命中的那一格多半是兵站着的空地，所以掃本格＋前後左右一格裡的第一個可燃物。
   點着的火走 updateFire 的 eat 支（只啃掩體、不寫 BURN）⇒ 地形只減不增：
   既不會憑空多出一堵火牆把敵兵圈死，也不會燒到主角（§3.1 鐵律：掉命的只有近身兵／箭／屋塌；
   濮陽那種 BURN 平火會燒兵，eat 火只拆掩體）。 */
function rocketIgnite(x, y) {
  var c = Math.floor(x / T), r = Math.floor((y - HUD) / T);
  var near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]], i;
  for (i = 0; i < near.length; i++) {
    var cc = c + near[i][0], rr = r + near[i][1];
    if (cc < 0 || cc >= WCOLS || rr < 0 || rr >= WROWS) continue;
    if (!breakable(grid[rr][cc])) continue;
    fires.push({ c: cc, r: rr, t: 4, eat: 1 });
    return true;
  }
  return false;
}
function updateFire(dt) {
  var F = level.def.fire, i, k;
  if (level.def.denseFire) {
    level.denseFireT -= dt;
    var waterFires = 0;
    for (i = 0; i < fires.length; i++) if (fires[i].water) waterFires++;
    if (level.denseFireT <= 0 && waterFires < 28) {
      level.denseFireT = 0.22;
      for (var ft = 0; ft < 8; ft++) {
        var fc = ri(2, WCOLS - 3), fr = ri(2, WROWS - 3);
        if (grid[fr][fc] === WATER) { fires.push({ c: fc, r: fr, t: 1.4 + rnd(1.8), water: 1 }); break; }
      }
    }
  }
  if (F) {
    level.fireT -= dt;
    if (level.fireT <= 0 && elapsed >= F.at && level.fireRow <= WROWS - 2) {
      level.fireT = F.iv;
      firePutRow(level.fireRow, F.holes || 3);
      level.fireRow += (F.dir || 1);
      snd('wall');
    }
  }
  for (i = fires.length - 1; i >= 0; i--) {
    var f = fires[i]; f.t -= dt;
    if (f.eat) {                                                       // 火苗舔著屋舍／拒馬：跟兵砸同一套 hdmg
      if (!breakable(grid[f.r][f.c]) || f.t <= 0) { fires.splice(i, 1); continue; }
      k = hkey(f.c, f.r);
      hdmg[k] = Math.min(1, (hdmg[k] || 0) + dt / 2.0);
      if (hdmg[k] >= 1) {
        grid[f.r][f.c] = EMPTY; destroyed[k] = 1; delete hdmg[k];
        fx.push({ k: 'smoke', x: cx(f.c), y: HUD + f.r * T + T / 2, t: 0.3 });
        fires.splice(i, 1);
      }
      continue;
    }
    if (f.water) { if (f.t <= 0) fires.splice(i, 1); continue; }
    if (grid[f.r][f.c] !== BURN) { fires.splice(i, 1); continue; }
    if (f.t <= 0) { grid[f.r][f.c] = EMPTY; fires.splice(i, 1); continue; }
    var fxx = cx(f.c), fyy = HUD + f.r * T + T / 2;
    for (k = 0; k < enemies.length; k++) {
      var en = enemies[k];
      if (Math.abs(en.x - fxx) < T * 0.95 && Math.abs(en.y - fyy) < T * 0.95) en.burn = 0.7;
    }
  }
  for (k = 0; k < enemies.length; k++) {                               // 火燒到兵：1.6 hp/s
    var eq = enemies[k];
    if (eq.burn && eq.burn > 0) {
      eq.burn -= dt; eq.hp -= dt * 1.6;
      if (eq.hp <= 0 && !eq.dead) killEnemy(eq);
    }
  }
}
/* 視野（§6.3 沙暴 5 格／夜 6 格）：只壓「看不見」，不壓判定——兵在霧外照樣走、照樣射，
   但箭一定照畫（看不見的箭＝隨機死亡，違反 §3.2「一次只能解一個」）。 */
function fogOn() { return !!(level && level.def && level.def.fog && P && (state === 'play' || state === 'plaque')); }
function seeXY(x, y) {
  if (!fogOn()) return true;
  var R = level.def.fog * T;
  return Math.abs(x - P.x) <= R && Math.abs(y - P.y) <= R;
}
function drawFog(r0v, r1v, c0v, c1v) {
  if (!fogOn()) return;
  var soft = level.def.fog <= 5 ? 'rgba(10,12,17,0.70)' : 'rgba(10,12,17,0.55)';
  for (var r = r0v; r <= r1v; r++) for (var c = c0v; c <= c1v; c++) {
    if (seeXY(cx(c), HUD + r * T + T / 2)) continue;
    rect(c * T, HUD + r * T, T, T, soft);
  }
  if (level.def.fog <= 5) {                       // 沙暴＝在暗底上再撒一層會動的砂粒
    for (var i = 0; i < 46; i++) {
      var sx = (i * 37 + Math.floor(elapsed * 90) * 3 + (i & 3) * 11) % W;
      var sy = HUD + (i * 53 + Math.floor(elapsed * 130) * 2) % (H - HUD - FOOT);
      rect(sx, sy, 2, 1, 'rgba(214,188,146,0.20)');
    }
  }
}
function drawRain() {
  if (!level || !level.def || !level.def.rain) return;
  var t = Math.floor(elapsed * 26);
  for (var i = 0; i < 40; i++) {
    var x0 = (i * 41 + ((i & 3) * 7)) % W;
    var y0 = HUD + (t * 3 + i * 29) % (H - HUD - FOOT);
    rect(x0, y0, 1, 4, 'rgba(178,206,230,0.34)');
  }
  rect(0, HUD, W, H - HUD - FOOT, 'rgba(60,86,116,0.14)');
}
function drawSnow() {
  if (!level || !level.def || !level.def.snow) return;
  var t = Math.floor(elapsed * 18);
  for (var i = 0; i < 52; i++) {
    var x0 = (i * 37 + Math.floor(elapsed * 9) + (i & 3) * 5) % W;
    var y0 = HUD + (t * 2 + i * 23) % (H - HUD - FOOT);
    rect(x0, y0, i % 4 ? 1 : 2, i % 4 ? 1 : 2, 'rgba(239,244,248,0.72)');
  }
  rect(0, HUD, W, H - HUD - FOOT, 'rgba(170,196,220,0.12)');
}
function gateAt(c, r) {
  if (!level || !level.gates) return null;
  for (var i = 0; i < level.gates.length; i++) {
    var g = level.gates[i];
    if (!g.broken && g.c === c && g.r === r) return g;
  }
  return null;
}
function blocked(x, y, w, waterPass) {
  var h = w / 2 - 1;
  var pts = [[x - h, y - h], [x + h, y - h], [x - h, y + h], [x + h, y + h]];
  for (var i = 0; i < 4; i++) {
    var c = Math.floor(pts[i][0] / T), r = Math.floor((pts[i][1] - HUD) / T);
    if (c < 0 || c >= WCOLS || r < 0 || r >= WROWS) return true;
    if (level && level.gates) for (var gi = 0; gi < level.gates.length; gi++) {
      var gate = level.gates[gi]; if (!gate.broken && gate.c === c && gate.r === r) return true;
    }
    var t = grid[r][c];
    if (solidAt(t) && !(waterPass && t === WATER)) return true;
  }
  return false;
}
function boatBlocked(x, y, w) {
  var h = w / 2 - 1;
  var pts = [[x - h, y - h], [x + h, y - h], [x - h, y + h], [x + h, y + h]];
  for (var i = 0; i < 4; i++) {
    var c = Math.floor(pts[i][0] / T), r = Math.floor((pts[i][1] - HUD) / T);
    if (c < 0 || c >= WCOLS || r < 0 || r >= WROWS) return true;
    if (grid[r][c] === WATER) continue;
    if (c === SPAWN.c && r === SPAWN.r) continue;
    return true;
  }
  return false;
}
function moveEnt(e, dx, dy, spd, dt) {
  var nx = e.x + dx * spd * dt, ny = e.y + dy * spd * dt, w = e.w;
  if (dx && !blocked(nx, e.y, w)) e.x = nx;
  if (dy && !blocked(e.x, ny, w)) e.y = ny;
}
/* 玩家專用移動：斜向輸入不再只走主軸；撞牆時保留另一軸滑行，邊角再加一格橫向冗餘。 */
function movePlayer(dx, dy, spd, dt) {
  var len = Math.hypot(dx, dy) || 1, mx = dx / len, my = dy / len;
  var ox = P.x, oy = P.y, step = spd * dt, boat = !!(level && level.def.boat);
  var hit = boat ? boatBlocked : blocked;
  if (!hit(P.x + mx * step, P.y + my * step, P.w)) { P.x += mx * step; P.y += my * step; }
  else {
    if (!hit(P.x + mx * step, P.y, P.w)) P.x += mx * step;
    if (!hit(P.x, P.y + my * step, P.w)) P.y += my * step;
    if (Math.abs(P.x - ox) + Math.abs(P.y - oy) < 0.01) {
      var side = Math.abs(mx) > Math.abs(my) ? my : mx;
      if (!hit(P.x + side * step, P.y + side * step, P.w)) { P.x += side * step; P.y += side * step; }
    }
  }
}
function updateAllies(dt) {
  if (!level || !level.allies.length) return;
  var v = DIRV[P.dir], side = { x: -v.y, y: v.x };
  for (var i = 0; i < level.allies.length; i++) {
    var a = level.allies[i], spread = i % 2 ? 17 : -17;
    a.atk -= dt; a.swing -= dt; a.xbCd = Math.max(0, (a.xbCd || 0) - dt);
    for (var ab in a.buffs) if (a.buffs[ab] > 0) a.buffs[ab] -= dt;
    var tx = P.x + v.x * 9 + side.x * spread, ty = P.y + v.y * 9 + side.y * spread;
    if (blocked(tx, ty, 12)) { tx = P.x + side.x * spread; ty = P.y + side.y * spread; }
    var dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
    if (d > 3) {
      var step = Math.min(d, P.spd * 0.92 * (a.buffs.nd > 0 ? 1.5 : 1) * dt), mx = dx / d, my = dy / d;
      if (!blocked(a.x + mx * step, a.y, 12)) a.x += mx * step;
      if (!blocked(a.x, a.y + my * step, 12)) a.y += my * step;
      a.wt += step / T;
    }
    var target = null, best = 2.8 * T;
    for (var j = 0; j < enemies.length; j++) {
      var e = enemies[j]; if (e.dead) continue;
      var ex = e.x - a.x, ey = e.y - a.y, ed = Math.hypot(ex, ey);
      if (ed < best) { best = ed; target = e; }
    }
    if (target) {
      a.dir = Math.abs(target.x - a.x) > Math.abs(target.y - a.y) ? (target.x > a.x ? 3 : 2) : (target.y > a.y ? 1 : 0);
      if (a.buffs.xb > 0 && a.xbCd <= 0 && best < 10 * T) {
        a.xbCd = 0.55;
        var ax = target.x - a.x, ay = target.y - a.y, al = Math.hypot(ax, ay) || 1;
        arrows.push({ x: a.x, y: a.y - 4, vx: ax / al * 11 * T, vy: ay / al * 11 * T, mine: true, t: 1.4, w: 8 });
        snd('bow');
      }
      if (a.atk <= 0 && best < 2.4 * T) {
        a.atk = a.buffs.xb > 0 ? 0.30 : 0.58; a.swing = 0.16;
        hitEnemy(target, a.buffs.xb > 0 ? 2 : 1, a.x, a.y); snd('swing');
      }
    } else a.dir = P.dir;
  }
}
function drawAllies() {
  if (!level || !level.allies.length) return;
  for (var i = 0; i < level.allies.length; i++) {
    var a = level.allies[i], frame = a.swing > 0.08 ? 2 : (a.swing > 0 ? 3 : Math.floor(a.wt * 4) & 1);
    shadow(a.x, a.y + 10, 14);
    drawHeroUnit(a.hero, a.dir, a.x, a.y + 11, 26, frame);
    if (a.buffs.sh > 0) {
      ctx.globalAlpha = .55;
      for (var si = 0; si < 8; si++) { var sa = elapsed * 2.4 + si * Math.PI / 4; rect(a.x + Math.cos(sa) * 13 - 1, a.y + Math.sin(sa) * 14 - 1, 2, 2, C.gold); }
      ctx.globalAlpha = 1;
    }
    if (a.swing > 0) slash(a.x, a.y + 4, a.dir, 1 - a.swing / 0.16, 18, false);
    txt(a.name, a.x, Math.max(cam.y + 3, a.y - 20), 4, C.gold, 'center');
  }
}
function wallTiles(side) {
  var out = [], r, c;
  if (side === 'N') { for (c = BASE.c0; c <= BASE.c1; c++) out.push([c, BASE.r0]); }
  if (side === 'S') { for (c = BASE.c0; c <= BASE.c1; c++) out.push([c, BASE.r1]); }
  if (side === 'W') { for (r = BASE.r0 + 1; r <= BASE.r1 - 1; r++) out.push([BASE.c0, r]); }
  if (side === 'E') { for (r = BASE.r0 + 1; r <= BASE.r1 - 1; r++) out.push([BASE.c1, r]); }
  return out;
}
function breach(side) {
  var t = wallTiles(side);
  for (var i = 0; i < t.length; i++) { grid[t[i][1]][t[i][0]] = RUBBLE; }
  fx.push({ k: 'breach', x: cx(side === 'W' ? BASE.c0 : side === 'E' ? BASE.c1 : BASE.c0 + 2),
            y: HUD + (side === 'N' ? BASE.r0 : side === 'S' ? BASE.r1 : BASE.r0 + 1) * T + T / 2, t: 1.2 });
  alertT = 4; alertSide = side;                       /* 塌牆持續提示：缺口可能不在屏內，底部紅字兜底 */
  snd('crash'); shakeT = 0.5;
}

/* ---------------------------------------------------------------- 初始化 */
function startLevel(idx) {
  payStopTimer();   /* 开新局就不许再自动续关：钱可能已经付了，权益还在，由玩家在失败页自己点 */
  idx = Math.max(0, Math.min(LEVELS.length - 1, idx | 0));
  var D = LEVELS[idx];
  if (!DEV && !levelUnlocked(idx)) { idx = saveData.unlocked - 1; D = LEVELS[idx]; }
  level = { idx: idx, def: D, spawned: 0, waveI: 0, bossIn: false, done: false, hpPeak: 0, flowT: 0, archersIn: false, hits: {}, timeBonus: 0,
            nextChestKill: D.chestEvery || 6, chestCycle: 0, crisisT: 0,
            /* 本關新增的三條狀態：敵將佇列游標／火柵推到第幾排／本關斬落的將名 */
            bossQ: (D.bossRush ? allBossQueue() : (D.bosses || (D.boss ? [D.boss] : [])).slice()), bossI: 0, bossDown: [],
            fireRow: D.fire ? D.fire.row : 0, fireT: D.fire ? D.fire.at : 0,
            arrows: 0, persuade: 0, retreated: 0, swordTaken: false, swordChest: -1, denseFireT: 0, chestsEaten: 0, treasureT: 3.5,
            allies: (D.team || []).map(function (name) { return { name: name, hero: name, x: 0, y: 0, dir: 1, atk: 0, swing: 0, wt: 0, xbCd: 0, buffs: { xb: 0, sh: 0, nd: 0, xt: 0 } }; }),
            strawStations: (D.stations || []).map(function (s) { return { c: s.c, r: s.r, archers: s.archers, shot: 0, collected: 0, active: false, done: false }; }),
            strawI: 0, deposited: 0,
            gates: (D.gates || []).map(function (g) { return { name: g.name, c: g.c, r: g.r, hp: 6, breakHp: 6, max: 6, broken: false, flash: 0 }; }), gatesBroken: 0,
            hiddenStage: 0, hiddenRushT: 300, hiddenRushSpawned: 0, hiddenRushCav: 0, hiddenRushInf: 0, hiddenSpawnT: 0 };
  fires = [];
  wallMax = LEVELS[idx].wall || 25;
  destroyed = {}; hdmg = {};
  layout(ROWS);            /* 每關的城池擺位不同：先按關卡數據重排世界，再鋪地圖 */
  buildMap();
  var heroName = LEVELS[idx].hero;   /* 舊劇本定死：涿郡張飛／虎牢關關羽／長坂坡趙雲，不再跨關串用 */
  selectedHero = heroName;
  var h = HERO[heroName];
  P = {
    x: cx(SPAWN.c), y: HUD + SPAWN.r * T + T / 2, dir: D.startDir == null ? 1 : D.startDir, w: 12, spd: h.spd * T,
    atk: 0, swing: 0, lives: 3, inv: 1.2, buffs: { xb: 0, sh: 0, nd: 0, xt: 0 },
    xb: 0, wt: 0, hero: heroName, h: h, immune: false,
    upgrades: { dmg: 0, spd: 0, guard: 0 }, upgradeCount: 0, nextUpgrade: 12, livesLost: 0,
    qinT: 0, qinSndT: 0, awakened: false
  };
  followCam(true);         /* 開局鏡頭釘在出生位，不許從上一關的位置慢慢飄過來 */
  enemies = []; arrows = []; chests = []; fx = [];
  for (var ai = 0; ai < level.allies.length; ai++) {
    var al = level.allies[ai], side = ai % 2 ? 1 : -1;
    al.x = P.x + DIRV[P.dir].y * side * 18; al.y = P.y - DIRV[P.dir].x * side * 18;
    if (blocked(al.x, al.y, 12)) { al.x = P.x; al.y = P.y; }
  }
  if (D.special === 'awakening') setupAwakeningChests();
  elapsed = 0; state = 'plaque'; plaqueT = 1.3; snd('plaque');
  reviveUsed = 0; stars = 0; hintT = 0; alertT = 0; kills = 0; chestT = 30; bossCard = null;
  tutorialActive = idx === 0 && !saveData.tutorialDone && (!DEV || location.search.indexOf('tutorial=1') >= 0);
  tutorialStarted = false; tutorialStep = 0; tutorialStart = null; tutorialKillMark = 0; tutorialT = 0;
  shareMsg = ''; shareMsgT = 0;
  tip = level.def.tips[0];
  if (AC && !muted) { loadBgm(bgmTrackFor()); startBgm(); }   /* 換關＝換曲子（首屏慢板／涿郡中板／兩關以後重鼓） */
}
function levelTime() { return level ? level.def.time + (level.timeBonus || 0) : 0; }
function spawn(kind, from, hp, name) {
  var x, y, tries = 0;
  /* 出生點必須在場內：貼邊的盒子會壓到 HUD 外（blocked 判定爲越界＝不可走），單位會卡死。
     試過把上路／左右路的出生行整體下移一行來躲"頭頂被 HUD 面板蓋掉＝沒騎手的馬"，
     但那一刀同時把行軍距離縮短了一格，實測勝率跟着掉（虎牢關 5/12→1/12、長坂坡 3/12→1/12），
     所以幾何不動，改用 draw 側的 topClamp()：只把畫出來的位置往下挪，邏輯位置一格都不動。 */
  do {
    if (from === 'N') { x = cx(ri(1, WCOLS - 2)); y = HUD + T / 2; }
    else if (from === 'S') { x = cx(ri(1, WCOLS - 2)); y = HUD + (WROWS - 1) * T + T / 2; }
    else if (from === 'W') { x = T / 2; y = HUD + ri(0, WROWS - 1) * T + T / 2; }
    else { x = WW - T / 2; y = HUD + ri(0, WROWS - 1) * T + T / 2; }
    tries++;
  } while (tries < 16 && blocked(x, y, 12));
  var t = ET[kind];
  level.spawned++;
  enemies.push({
    k: kind, x: x, y: y, w: t.w, hp: hp || t.hp, hpMax: hp || t.hp, dir: 1, cd: rnd(0.5), wind: 0, push: 0, wt: 0,
    spd: t.spd * T, axis: (from === 'N' ? 'y' : 'x'), ax: 1, ay: 0, volley: rnd(1.2), phase: 0, hurt: 0, lane: from,
    retreating: 0, retreatT: 0, qin: 0,
    /* name 由呼叫端傳（多將關卡每一棒有自己的名字）；boss=1 只給劇本裏點名的敵將，
       結算頁那句「斬將」和頭頂名牌都讀它，波次裏湊數的 gen 仍叫「敵將」。 */
    boss: name ? 1 : 0,
    name: kind === 'gen' ? (name || '敵將') : '',
    thief: level.def.special === 'awakening' && kind !== 'gen' && level.spawned % 2 === 0
  });
}
function spawnArchers() {
  if (level.def.special === 'straw') {
    for (var si = 0; si < level.strawStations.length; si++) {
      var st = level.strawStations[si];
      for (var ai = 0; ai < st.archers.length; ai++) {
        var a = st.archers[ai];
        level.spawned++;
        enemies.push({ k: 'arc', x: cx(a[0]), y: HUD + a[1] * T + T / 2, w: 11, hp: 1, hpMax: 1, dir: 1, wt: 0, cd: 0, wind: 0, spd: 0,
                       volley: 999, phase: ai % 2, hurt: 0, name: '', aim: 0, tx: 0, ty: 0, station: si });
      }
    }
    return;
  }
  for (var i = 0; i < level.def.archers.length; i++) {
    var p = level.def.archers[i];
    level.spawned++;
    enemies.push({ k: 'arc', x: cx(p.c), y: HUD + p.r * T + T / 2, w: 11, hp: 1, hpMax: 1, dir: 1, wt: 0, cd: 0, wind: 0, spd: 0, volley: 1.6 + i * 0.9, phase: i % 2, hurt: 0, name: '', aim: 0, tx: 0, ty: 0,
                   abut: grid[p.r][p.c] === ABUT ? 1 : 0 });
  }
}

/* ---------------------------------------------------------------- 輸入 */
var pad = { down: false, id: -1, sx: 0, sy: 0, dx: 0, dy: 0, moved: 0, t0: 0 };
var qinHold = -1;
function qinRect(dir) { return { x: dir === 2 ? 4 : W - 28, y: H - FOOT - 30, w: 24, h: 24 }; }
function playQin(side) {
  if (state !== 'play' || !level || level.def.special !== 'empty') return;
  P.dir = side === 2 ? (P.dir + 3) & 3 : (P.dir + 1) & 3;
  P.qinT = 0.7; P.qinSndT = 0.34;
  fx.push({ k: 'qin', x: P.x, y: P.y, t: 0.55 }); snd('qin');
}
var keys = {};
function setDirFromVec(dx, dy) {
  if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
  P.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 + 1 : 2) : (dy > 0 ? 1 : 0);
  pad.dx = dx; pad.dy = dy;
}
function pt(e) { var b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * FLDW - OFFX, y: (e.clientY - b.top) / b.height * H }; }
cv.addEventListener('pointerdown', function (e) {
  e.preventDefault(); audio();
  var p = pt(e);
  if (state === 'title' && boot) { var bp = bootPoint(e); boot.pointerDown(bp.x, bp.y); return; }
  if (hitMute(p)) { toggleMute(); return; }              /* 11-24 他定：要一枚關聲音的按鈕，任何一屏都按得動 */
  if (state === 'title') {
    if (!titleSwipe && inRect(p, titleHeroBand())) {
      titleSwipe = { id: e.pointerId, sx: p.x, sy: p.y, dx: 0, moved: false };
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    } else tapTitle(p);
    return;
  }
  if (state === 'result') { tapResult(p); return; }
  if (state === 'lost') { tapLost(p); return; }
  if (state === 'bossin') {
    if (bossT <= 0.8) { state = 'play'; bossT = 0; }   /* 2.8s 总时长，前 2s 不许秒点跳过 */
    return;
  }
  if (state !== 'play') return;
  if (level.def.special === 'empty') {
    if (inRect(p, qinRect(2))) { qinHold = 2; playQin(2); return; }
    if (inRect(p, qinRect(3))) { qinHold = 3; playQin(3); return; }
  }
  if (pad.down) return;
  pad.down = true; pad.id = e.pointerId; pad.sx = p.x; pad.sy = p.y; pad.moved = 0; pad.t0 = Date.now();
});
cv.addEventListener('pointermove', function (e) {
  if (state === 'title' && boot) { var bp = bootPoint(e); boot.pointerMove(bp.x, bp.y); return; }
  if (titleSwipe && e.pointerId === titleSwipe.id && state === 'title') {
    var tp = pt(e); titleSwipe.dx = tp.x - titleSwipe.sx;
    if (Math.abs(titleSwipe.dx) > 6) titleSwipe.moved = true;
    return;
  }
  if (!pad.down || e.pointerId !== pad.id || state !== 'play') return;
  var p = pt(e), dx = p.x - pad.sx, dy = p.y - pad.sy;
  pad.moved = Math.max(pad.moved, Math.sqrt(dx * dx + dy * dy));
  setDirFromVec(dx, dy);
});
function endPad(e) {
  qinHold = -1;
  if (state === 'title' && boot) {
    var bp = bootPoint(e);
    if (e.type === 'pointerup') boot.pointerUp(bp.x, bp.y);
    else boot.pointerCancel();
    return;
  }
  if (titleSwipe && (!e || e.pointerId === titleSwipe.id)) {
    var sw = titleSwipe; titleSwipe = null;
    if (e && e.type === 'pointerup') {
      if (sw.moved) { if (Math.abs(sw.dx) > 24) shiftTitleHero(sw.dx < 0 ? 1 : -1); }
      else tapTitle(pt(e));
    }
    return;
  }
  if (!pad.down || (e && e.pointerId !== pad.id)) return;
  pad.down = false; pad.id = -1; pad.dx = 0; pad.dy = 0;
}
cv.addEventListener('pointerup', endPad); cv.addEventListener('pointercancel', endPad);
window.addEventListener('keydown', function (e) {
  audio();
  keys[e.key] = 1;
  if (state === 'title' && boot && boot.keyDown(e.key)) { e.preventDefault(); return; }
  if (state === 'title' && (e.key === 'Enter' || e.key === ' ')) { startLevel(continueLevel()); }
  if (state === 'title' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    if (!e.repeat) shiftTitleHero(e.key === 'ArrowRight' ? 1 : -1);
    e.preventDefault();
  }
  if (state === 'play') {
    if (e.key === 'ArrowUp' || e.key === 'w') P.dir = 0;
    if (e.key === 'ArrowDown' || e.key === 's') P.dir = 1;
    if (e.key === 'ArrowLeft' || e.key === 'a') { if (level.def.special === 'empty') { if (!e.repeat) playQin(2); } else P.dir = 2; }
    if (e.key === 'ArrowRight' || e.key === 'd') { if (level.def.special === 'empty') { if (!e.repeat) playQin(3); } else P.dir = 3; }
  }
  if ((state === 'result' || state === 'lost') && e.key === 'Enter') {
    if (state === 'result') { var n = level.idx + 1; startLevel(n >= LEVELS.length ? level.idx : n); }
    else if (PAY.on && !reviveUsed) requestRevive(); else startLevel(level.idx);
  }
});
window.addEventListener('keyup', function (e) { keys[e.key] = 0; });
function keyDir() {
  var dx = 0, dy = 0;
  if (keys.ArrowUp || keys.w) dy = -1; if (keys.ArrowDown || keys.s) dy = 1;
  if (keys.ArrowLeft || keys.a) dx = -1; if (keys.ArrowRight || keys.d) dx = 1;
  if (dx || dy) { P.dir = dx ? (dx > 0 ? 3 : 2) : (dy > 0 ? 1 : 0); return { x: dx, y: dy }; }
  return null;
}

/* 標題頁只留一個開始入口；選關/選將是獨立小按鈕，不再"點下半屏任意處就開局"。 */
function titleStartRect() { return { x: W / 2 - 52, y: H - 72, w: 104, h: 28 }; }
/* 五章二十關＝4 列 × 5 行，第二十一格放總星數。行距 17，底邊仍避開開始按鈕。 */
function titleLevelRect(i) {
  var w = 32, gap = 2, cols = 4, col = i % cols, row = Math.floor(i / cols);
  var x = W / 2 - (w * cols + gap * (cols - 1)) / 2 + col * (w + gap);
  return { x: x, y: H - 177 + row * 17, w: w, h: 15 };
}
function titleHeroBand() {
  var y = 50, bottom = Math.min(196, titleLevelRect(0).y - 8);
  return { x: 3, y: y, w: W - 6, h: Math.max(0, bottom - y) };
}
function titleHeroStep() { return Math.min(92, W * 0.27); }
function titleHeroPrevRect() { return { x: 5, y: 88, w: 28, h: 44 }; }
function titleHeroNextRect() { return { x: W - 33, y: 88, w: 28, h: 44 }; }
function shiftTitleHero(delta) {
  hiddenBackdoorTaps = 0; hiddenBackdoorArmed = false;
  titleHeroIndex = (titleHeroIndex + delta + TITLE_HEROES.length) % TITLE_HEROES.length;
}
function titleHiddenRect() { return { x: W / 2 - 16, y: H - 92, w: 32, h: 15 }; }
function inRect(p, b) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
function allMainPerfect() {
  for (var i = 0; i < LEVELS.length; i++) if (!LEVELS[i].hidden && saveData.stars[i] !== 3) return false;
  return true;
}
function allMainComplete() {
  for (var i = 0; i < LEVELS.length; i++) if (!LEVELS[i].hidden && !(saveData.best[i] > 0)) return false;
  return true;
}
function rankTotalSeconds() {
  var total = 0;
  for (var i = 0; i < LEVELS.length; i++) if (!LEVELS[i].hidden) total += Math.max(0, Number(saveData.best[i]) || 0);
  return total;
}
function formatRankTime(sec) {
  var n = Math.max(0, Math.floor(Number(sec) || 0));
  var h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
  return (h ? h + ':' + (m < 10 ? '0' : '') : m) + ':' + (s < 10 ? '0' : '') + s;
}
function continueLevel() {
  var last = 0;
  for (var i = 0; i < LEVELS.length; i++) if (!LEVELS[i].hidden) last = i;
  return Math.max(0, Math.min(last, saveData.unlocked - 1));
}
function tapTitle(p) {
  if (!inRect(p, titleHeroBand()) && !inRect(p, titleHiddenRect())) {
    hiddenBackdoorTaps = 0; hiddenBackdoorArmed = false;
  }
  if (inRect(p, titleHeroPrevRect())) { shiftTitleHero(-1); return; }
  if (inRect(p, titleHeroNextRect())) { shiftTitleHero(1); return; }
  if (inRect(p, titleHeroBand())) {
    if (TITLE_HEROES[titleHeroIndex] === '關羽' && Math.abs(p.x - W / 2) <= titleHeroStep() * 0.45) {
      hiddenBackdoorTaps++;
      if (hiddenBackdoorTaps >= 10) hiddenBackdoorArmed = true;
      return;
    }
    hiddenBackdoorTaps = 0; hiddenBackdoorArmed = false;
    if (p.x < W / 2 - titleHeroStep() * 0.45) { shiftTitleHero(-1); return; }
    if (p.x > W / 2 + titleHeroStep() * 0.45) { shiftTitleHero(1); return; }
    return;
  }
  if (inRect(p, titleHiddenRect())) {
    if (allMainPerfect() || DEV || hiddenBackdoorArmed) startLevel(hiddenIdx);
    else { hiddenBackdoorTaps = 0; hiddenBackdoorArmed = false; shareMsg = '前二十關全三星解鎖隱藏關'; shareMsgT = 2; }
    return;
  }
  for (var j = 0; j < LEVELS.length; j++) if (!LEVELS[j].hidden && inRect(p, titleLevelRect(j))) {
    if (j < saveData.unlocked || DEV) startLevel(j);
    else { shareMsg = '先守住前一關，拿到 1 星解鎖'; shareMsgT = 2; }
    return;
  }
  if (inRect(p, titleStartRect())) startLevel(continueLevel());
}
function goTitle() {
  hiddenBackdoorTaps = 0; hiddenBackdoorArmed = false;
  bootToastText = ''; bootToastT = 0;
  if (boot) boot.showMenu();
  payStopTimer(); state = 'title'; selectedHero = LEVELS[continueLevel()].hero;
  titleHeroIndex = Math.max(0, TITLE_HEROES.indexOf(selectedHero)); titleHeroVisual = titleHeroIndex; titleSwipe = null;
  stopBgm(); if (!muted) { if (AC) loadBgm('title'); startBgm('title'); }
}

function openWorldRank() {
  if (!boot || typeof boot.openRank !== 'function') return;
  state = 'title';
  boot.openRank();
}

/* 結果頁按鈕命中 */
function resultLayout() {
  /* ph 只這一處定（btns 讀同一個 resultLayout）：178 是「標題＋章名＋三星＋立像＋一行數據＋兩排按鈕」
     排緊的高度。矮屏（他手機瀏覽器帶工具欄）avail 會小於 178，此時面板縮、內容照樣按 ph 反推，
     不再出現「數據行被按鈕壓住」——11-25 矮屏 390×700 實測過那一幕。 */
  var avail = H - HUD - FOOT - 12, ph = Math.min(178, avail), pw = Math.min(W - 24, 132);
  var py = HUD + 6 + (avail - ph) / 2;
  return { pw: pw, ph: ph, py: py };
}
/* 屏矮到放不下「24 號標題＋五行行距」時，失敗頁整套行距收緊一檔。
   唯一一處判據：btns('lost') 與 drawLost 都讀它，兩邊不會各說各話。 */
function lostCompact() { return H - HUD < 196; }
function btns(stateName) {
  var out = [];
  if (stateName === 'result') {
    var last = level.idx >= LEVELS.length - 1, rl = resultLayout(), by = rl.py + rl.ph - 46;
    var rankReady = level.idx === LEVELS.length - 2 && allMainComplete();
    out.push({ id: 'next', x: W / 2 - 60, y: by, w: 58, h: 20, label: rankReady ? '世界排名' : (last ? '再守一遍' : '下一關 ▶') });
    out.push({ id: 'restart', x: W / 2 + 2, y: by, w: 58, h: 20, label: '重新開局' });
    out.push({ id: 'home', x: W / 2 - 50, y: rl.py + rl.ph - 24, w: 100, h: 16, label: '返回主頁' });
  } else if (stateName === 'lost') {
    /* 矮屏（他手機瀏覽器帶工具欄）把三枚按鈕整体上移一檔，給上面的文案讓出位置；
       寬度取 min(156, W-24)：144 寬的屏上原來 156 會兩側各出界 6 px。 */
    var c = lostCompact(), lw = Math.min(156, W - 24), lx = W / 2 - lw / 2;
    if (PAY.on) out.push({ id: 'revive', x: lx, y: H - (c ? 92 : 104), w: lw, h: c ? 22 : 24, label: payLabel() });
    out.push({ id: 'restart', x: lx, y: H - (c ? 66 : 74), w: lw, h: c ? 20 : 22, label: '重新開始本關' });
    out.push({ id: 'home', x: lx, y: H - (c ? 42 : 46), w: lw, h: c ? 18 : 20, label: '返回主頁' });
  }
  return out;
}
function hitBtn(p, list) { for (var i = 0; i < list.length; i++) { var b = list[i]; if (inRect(p, b)) return b.id; } return null; }
function tapResult(p) {
  var id = hitBtn(p, btns('result'));
  if (id === 'next') {
    if (level.idx === LEVELS.length - 2 && allMainComplete()) openWorldRank();
    else { var n = level.idx + 1; startLevel(n >= LEVELS.length ? level.idx : n); }
  }
  else if (id === 'home') goTitle();
  else if (id === 'restart') startLevel(level.idx);
}
function tapLost(p) {
  var id = hitBtn(p, btns('lost'));
  if (id === 'revive') requestRevive();
  else if (id === 'restart') startLevel(level.idx);
  else if (id === 'home') goTitle();
}
function doRevive() {
  if (reviveUsed >= 1) { startLevel(level.idx); return; }
  reviveUsed++;
  level.done = false;
  if (resKind === 'time' && level.def.special !== 'straw' && level.def.special !== 'empty' && level.def.special !== 'retreat') level.timeBonus = (level.timeBonus || 0) + 45;
  var sides = ['N', 'E', 'S', 'W'];
  for (var i = 0; i < 4; i++) {
    var s = sides[i];
    if (wall[s] <= 0) { wall[s] = 8; var t = wallTiles(s); for (var j = 0; j < t.length; j++) grid[t[j][1]][t[j][0]] = WALL; }
    else wall[s] = Math.max(wall[s], 8);
  }
  /* 11-24 他抓到：復活重鋪牆時，正站在缺口 RUBBLE 上的敵兵會被新牆封在院內——
     先把院內敵兵按最近一面挪到牆外一格（c4..c10×r15..r19 是 put() 保證無障礙的緩衝帶），再走下面的外推。 */
  for (var k = 0; k < enemies.length; k++) {
    var e = enemies[k];
    if (e.k === 'arc') continue;
    if (e.x > BASE.c0 * T && e.x < (BASE.c1 + 1) * T && e.y > HUD + BASE.r0 * T && e.y < HUD + (BASE.r1 + 1) * T) {
      var dW = e.x - BASE.c0 * T, dE = (BASE.c1 + 1) * T - e.x;
      var dN = e.y - (HUD + BASE.r0 * T), dS = (HUD + (BASE.r1 + 1) * T) - e.y;
      var m = Math.min(dW, dE, dN, dS);
      var tx = e.x, ty = e.y;
      if (m === dW) tx = (BASE.c0 - 0.5) * T;
      else if (m === dE) tx = (BASE.c1 + 1.5) * T;
      else if (m === dN) ty = HUD + (BASE.r0 - 0.5) * T;
      else ty = HUD + (BASE.r1 + 1.5) * T;
      if (!blocked(tx, ty, e.w)) { e.x = tx; e.y = ty; }
    }
  }
  for (var k = 0; k < enemies.length; k++) {
    var e = enemies[k];
    if (e.k === 'arc') continue;
    var vx = e.x - cx(LORD.c), vy = e.y - (HUD + LORD.r * T), d = Math.sqrt(vx * vx + vy * vy) || 1;
    for (var step = 0; step < 4 * T; step += 8) { var nx = e.x + vx / d * 8, ny = e.y + vy / d * 8; if (blocked(nx, ny, e.w)) break; e.x = nx; e.y = ny; }
  }
  P.lives = 3; P.inv = 3; P.x = cx(SPAWN.c); P.y = HUD + SPAWN.r * T + T / 2; P.dir = 1;
  state = 'play'; snd('win');
  fx.push({ k: 'text', x: W / 2, y: H / 2, t: 1.6, s: '援軍趕到 · 房區勉強守住' });
}

/* ---------------------------------------------------------------- 新手教學與局內成長 */
function spawnTutorialInf(hp) {
  spawn('inf', 'N', hp || 1);
  var e = enemies[enemies.length - 1], v = DIRV[P.dir];
  var tx = P.x + v.x * 42, ty = P.y + v.y * 42;
  if (blocked(tx, ty, e.w)) { tx = P.x - v.x * 42; ty = P.y - v.y * 42; }
  e.x = tx; e.y = ty; e.lane = null; e.cd = 1.2; e.hp = hp || 1; e.hpMax = e.hp;
  return e;
}
function startTutorial() {
  tutorialStarted = true; tutorialStep = 0; tutorialStart = { x: P.x, y: P.y }; tutorialKillMark = kills;
  fx.push({ k: 'text', x: P.x, y: P.y - 20, t: 1.6, s: '先拖動屏幕，讓張飛走起來' });
}
function updateTutorial(dt) {
  if (!tutorialStarted || tutorialStep === 0) {
    if (tutorialStart && (Math.hypot(P.x - tutorialStart.x, P.y - tutorialStart.y) > 20 || elapsed > 10)) {
      tutorialStep = 1; spawnTutorialInf(1);
      fx.push({ k: 'text', x: P.x, y: P.y - 20, t: 1.6, s: '讓敵人進入正面，自動揮刀' });
    }
    return;
  }
  if (tutorialStep === 1) {
    if (kills > tutorialKillMark) {
      tutorialStep = 2; tutorialT = 0;
      spawnTutorialInf(2); spawnTutorialInf(2);
      fx.push({ k: 'text', x: P.x, y: P.y - 20, t: 1.8, s: '最後回到大本營，守住缺口' });
    }
    return;
  }
  tutorialT += dt;
  var inside = P.x > BASE.c0 * T && P.x < (BASE.c1 + 1) * T && P.y > HUD + BASE.r0 * T && P.y < HUD + (BASE.r1 + 1) * T;
  if (inside || tutorialT > 12) {
    tutorialActive = false; saveData.tutorialDone = true; persistSave();
    elapsed = 0; level.waveI = 0; level.flowT = 0; chestT = 30; tip = level.def.tips[0];
    fx.push({ k: 'text', x: P.x, y: P.y - 20, t: 2, s: '守城入門完成 · 正式開戰' });
  }
}
function autoUpgrade() {
  P.upgradeCount++;
  if (P.upgradeCount === 1) {
    P.upgrades.dmg++;
    fx.push({ k: 'text', x: P.x, y: P.y - 18, t: 1.2, s: '戰意 · 傷害 +1' });
  } else {
    P.upgrades.spd++;
    fx.push({ k: 'text', x: P.x, y: P.y - 18, t: 1.2, s: '戰意 · 攻速 +15%' });
  }
  snd('chest');
}
function recordWin() {
  var breached = !level.def.noWallLoss && (wall.N <= 0 || wall.E <= 0 || wall.S <= 0 || wall.W <= 0);
  stars = (P.livesLost === 0 && reviveUsed === 0 && !breached) ? 3 : (P.livesLost <= 1 && reviveUsed === 0 ? 2 : 1);
  saveData.stars[level.idx] = Math.max(saveData.stars[level.idx] || 0, stars);
  if (!level.def.hidden) {
    var prevBest = saveData.best[level.idx] || 0;
    saveData.best[level.idx] = prevBest ? Math.min(prevBest, elapsed) : elapsed;
    saveData.unlocked = Math.max(saveData.unlocked, Math.min(LEVELS.length, level.idx + 2));
  }
  saveData.totalKills += kills; persistSave();
}

function qinReach() { return Math.max(WCOLS, WROWS) * T * 2; }
function qinCandidates(dir) {
  var v = DIRV[dir], reach = qinReach(), out = [];
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i]; if (e.dead || e.retreating) continue;
    var dx = e.x - P.x, dy = e.y - P.y;
    var along = dx * v.x + dy * v.y, side = Math.abs(dx * v.y - dy * v.x);
    if (along <= 0 || along > reach + e.w || side > Math.max(20, along * 1.7)) continue;
    out.push({ e: e, along: along });
  }
  return out;
}
function qinFrontLayer() {
  var candidates = qinCandidates(P.dir);
  if (!candidates.length) return [];
  var nearest = Infinity, i;
  for (i = 0; i < candidates.length; i++) if (candidates[i].along < nearest) nearest = candidates[i].along;
  var layerEnd = nearest + T, out = [];
  for (i = 0; i < candidates.length; i++) if (candidates[i].along <= layerEnd) out.push(candidates[i].e);
  return out;
}
function qinFrontCount() { return qinFrontLayer().length; }
function setupAwakeningChests() {
  var cells = [], c, r;
  for (r = BASE.r0 + 1; r < BASE.r1; r++) for (c = BASE.c0 + 1; c < BASE.c1; c++) {
    if (c === LORD.c && r === LORD.r) continue;
    if (grid[r][c] === EMPTY) cells.push([c, r]);
  }
  for (var i = cells.length - 1; i > 0; i--) {
    var j = ri(0, i), tmp = cells[i]; cells[i] = cells[j]; cells[j] = tmp;
  }
  level.swordChest = ri(0, 13);
  for (i = 0; i < 14; i++) {
    var p = cells[i];
    chests.push({ k: 'sh', reward: CHESTKEYS[ri(0, CHESTKEYS.length - 1)],
                  x: cx(p[0]), y: HUD + p[1] * T + T / 2, t: 70, sword: i === level.swordChest });
  }
}
function spawnAwakeningTreasure() {
  var cells = [], c, r;
  for (r = BASE.r0 + 1; r < BASE.r1; r++) for (c = BASE.c0 + 1; c < BASE.c1; c++) {
    if (grid[r][c] !== EMPTY) continue;
    var x = cx(c), y = HUD + r * T + T / 2, used = false;
    for (var i = 0; i < chests.length; i++) if (!chests[i].gone && Math.abs(chests[i].x - x) < T && Math.abs(chests[i].y - y) < T) { used = true; break; }
    if (!used) cells.push([c, r]);
  }
  if (!cells.length) return;
  var p = cells[ri(0, cells.length - 1)];
  chests.push({ k: 'sh', reward: CHESTKEYS[ri(0, CHESTKEYS.length - 1)], x: cx(p[0]), y: HUD + p[1] * T + T / 2, t: 45, sword: false });
}
function collectSword() {
  level.swordTaken = true; P.awakened = true; P.immune = true; P.lives = 3; P.inv = 2;
  P.h = { half: 76, atk: 0.36, spd: 3.7, dmg: 4, reach: 3.2, pierce: 2, robe: C.gold };
  chests = [];
  fx.push({ k: 'text', x: P.x, y: P.y - 22, t: 2.2, s: '七星出鞘 · 後主覺醒' });
  fx.push({ k: 'awaken', x: P.x, y: P.y, t: 1.2 }); snd('win');
}
function updateSpecial(dt) {
  var D = level.def, i, e, front = 0;
  P.qinT = Math.max(0, (P.qinT || 0) - dt);
  P.qinSndT = Math.max(0, (P.qinSndT || 0) - dt);
  if (D.special === 'awakening' && !level.swordTaken) {
    level.treasureT -= dt;
    if (level.treasureT <= 0) { level.treasureT = 3.5; if (chests.length < 8) spawnAwakeningTreasure(); }
  }
  if (D.special === 'straw') {
    var st = level.strawStations[level.strawI];
    if (st) {
      var stx = cx(st.c), sty = HUD + st.r * T + T / 2;
      if (!st.active && !st.done && Math.hypot(P.x - stx, P.y - sty) < 4 * T) {
        st.active = true;
        for (i = 0; i < enemies.length; i++) if (enemies[i].station === level.strawI) enemies[i].volley = rnd(0.2);
        fx.push({ k: 'text', x: stx, y: sty - 18, t: 1.4, s: '借箭 ' + (level.strawI + 1) + '/5 · 每處兩千支' });
      }
      var flying = false;
      for (i = 0; i < arrows.length; i++) if (!arrows[i].gone && arrows[i].station === level.strawI) { flying = true; break; }
      if (st.shot >= 2000 && st.collected < 2000 && !flying) {
        level.arrows += 2000 - st.collected; st.collected = 2000;
        fx.push({ k: 'text', x: P.x, y: P.y - 20, t: 1.2, s: '箭已借滿 · 回營繳箭' });
      }
      if (st.collected >= 2000) {
        st.active = false;
        var hx = cx(SPAWN.c), hy = HUD + SPAWN.r * T + T / 2;
        if (Math.hypot(P.x - hx, P.y - hy) < 22) {
          var oldStation = level.strawI;
          level.deposited += 2000; st.done = true; level.strawI++;
          arrows = arrows.filter(function (a) { return a.station !== oldStation; });
          fx.push({ k: 'text', x: hx, y: hy - 20, t: 1.6, s: '繳箭 ' + level.deposited + ' / 10000' });
          if (level.strawI < level.strawStations.length)
            fx.push({ k: 'text', x: hx, y: hy - 34, t: 1.8, s: '前往下一處岸邊' });
          snd('chest');
        }
      }
    }
  }
  if (D.special === 'empty') {
    if (qinHold >= 0) {
      P.qinT = 0.7;
      if (P.qinSndT <= 0) { P.qinSndT = 0.34; snd('qin'); }
    } else if (keys.ArrowLeft || keys.a || keys.ArrowRight || keys.d || keys.ArrowUp || keys.w || keys.ArrowDown || keys.s) {
      P.qinT = 0.7;
      if (P.qinSndT <= 0) { P.qinSndT = 0.34; snd('qin'); }
    } else if (pad.down && Math.abs(pad.dx) > 8 && Math.abs(pad.dx) > Math.abs(pad.dy)) {
      P.dir = pad.dx > 0 ? 3 : 2; P.qinT = 0.55;
      if (P.qinSndT <= 0) { P.qinSndT = 0.34; snd('qin'); }
    }
    if (P.qinT > 0) {
      var layer = qinFrontLayer();
      front = layer.length;
      for (i = 0; i < layer.length; i++) {
        e = layer[i]; e.qin = (e.qin || 0) + dt;
        var need = e.k === 'gen' ? 2.0 : 0.32;
        if (e.qin >= need) {
          e.retreating = 1; e.retreatT = e.k === 'gen' ? 1.4 : 0.85; e.qin = 0;
          level.retreated++;
          fx.push({ k: 'text', x: e.x, y: e.y - (e.k === 'gen' ? 24 : 15), t: 0.9, s: '退', col: C.gold });
        }
      }
      level.persuade = Math.min(100, Math.round((level.retreated || 0) / level.def.total * 1000) / 10);
    }
  }
}

function hiddenSpawnArcher() {
  var sides = ['N', 'E', 'W', 'S'];
  spawn('arc', sides[ri(0, sides.length - 1)]);
}
function startHiddenRush() {
  level.hiddenStage = 1; level.hiddenRushT = 300; level.hiddenRushSpawned = 0;
  level.hiddenRushCav = 0; level.hiddenRushInf = 0; level.hiddenSpawnT = 0;
  for (var i = 0; i < enemies.length; i++) if (enemies[i].k === 'arc') {
    enemies[i].retreating = 1; enemies[i].retreatT = 0.6;
  }
  var b = level.bossQ[0];
  level.bossI++; spawn('gen', 'N', b.hp, b.name);
  var boss = enemies[enemies.length - 1]; boss.x = cx(7); boss.y = HUD + T * 2;
  bossCard = b; bossT = 2.8; state = 'bossin'; snd('bossin');
}
function updateHidden(dt) {
  if (level.hiddenStage === 0) {
    level.hiddenSpawnT -= dt;
    var archers = 0;
    for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead && enemies[i].k === 'arc') archers++;
    if (level.hiddenSpawnT <= 0 && archers < 14) { hiddenSpawnArcher(); level.hiddenSpawnT = 0.72; }
    for (i = 0; i < level.gates.length; i++) {
      var g = level.gates[i]; if (g.broken) continue;
      g.flash = Math.max(0, g.flash - dt);
      var gx = cx(g.c), gy = HUD + g.r * T + T / 2;
      if (P.atk <= 0 && inCone(gx - P.x, gy - P.y, P.dir, P.h.half, P.h.reach * T + 10)) {
        P.atk = P.h.atk; P.swing = 0.16; snd('swing');
        g.hp -= 1 + P.upgrades.dmg; g.breakHp -= 1 + P.upgrades.dmg; g.flash = 0.12;
        fx.push({ k: 'spark', x: gx, y: gy, t: 0.14 });
        if (g.breakHp <= 0) {
          g.broken = true; level.gatesBroken++;
          fx.push({ k: 'text', x: gx, y: gy - 18, t: 1.4, s: g.name + ' 已破', col: C.gold });
          snd('crash');
          if (level.gatesBroken >= level.gates.length) { startHiddenRush(); return; }
        }
      }
    }
  } else if (level.hiddenStage === 1) {
    level.hiddenRushT -= dt; level.hiddenSpawnT -= dt;
    if (level.hiddenRushSpawned < 100 && level.hiddenSpawnT <= 0 && enemies.length < 101) {
      var cav = level.hiddenRushSpawned % 2 === 0;
      spawn(cav ? 'cav' : 'inf', level.def.sides[ri(0, level.def.sides.length - 1)]);
      level.hiddenRushSpawned++;
      if (cav) level.hiddenRushCav++; else level.hiddenRushInf++;
      level.hiddenSpawnT = 0.22;
    }
  }
}

/* ---------------------------------------------------------------- 更新 */
function update(dt) {
  if (state === 'title') {
    if (boot) { boot.update(dt); bootToastT = Math.max(0, bootToastT - dt); return; }
    if (titleSwipe) titleHeroVisual = titleHeroIndex + titleSwipe.dx / titleHeroStep();
    else titleHeroVisual += (titleHeroIndex - titleHeroVisual) * Math.min(1, dt * 14);
    return;
  }
  if (state === 'plaque') {
    plaqueT -= dt;
    if (plaqueT <= 0) {
      state = 'play';
      if (tutorialActive && !tutorialStarted) startTutorial();
    }
    return;
  }
  if (state === 'bossin') { bossT -= dt; if (bossT <= 0) state = 'play'; return; }   /* 敵將彈窗期間暫停：不計時、不推進 */
  if (state !== 'play') return;
  elapsed += dt; shakeT = Math.max(0, shakeT - dt);
  hintT += dt; alertT = Math.max(0, alertT - dt); shareMsgT = Math.max(0, shareMsgT - dt);
  var tips = level.def.tips;
  tip = tips[Math.min(tips.length - 1, Math.floor(elapsed / 9))];
  var searching = level.def.special === 'awakening' && !level.swordTaken;
  if (searching) {
    tip = '尋劍 ' + Math.max(0, Math.ceil((level.def.searchTime || 60) - elapsed)) + ' 秒 · 寶物 ' + chests.length + ' · 敵軍已奪 ' + level.chestsEaten;
    if (elapsed >= (level.def.searchTime || 60)) {
      level.done = true; resKind = 'time'; state = 'lost'; snd('lose'); return;
    }
  }
  if (level.def.special === 'straw') {
    var curSt = level.strawStations[level.strawI];
    tip = !curSt ? '全部箭矢已繳，準備返航' : curSt.collected >= 2000 ? '借滿兩千支 · 回周瑜大本營繳箭' : curSt.active ? '保持在岸邊收箭 · 每處只射兩千支' : '尋找下一處發光岸邊 · 靠近開始借箭';
  }
  if (tutorialActive) updateTutorial(dt);
  updateSpecial(dt);
  if (level.def.special === 'hidden') { updateHidden(dt); if (state !== 'play') return; }

  /* 波次（劇本寫死）＋流兵（不停出現），但總數＝total 封頂：發完就沒有了，
     剩下的仗是"清場"——十分鐘內把場上清零纔算守住。
     場上同時存活數封頂＝同屏壓力可控；塞不下的兵不丟掉，下一幀接着補，所以永遠"不停出現"。 */
  var wv = level.def.waves, FL = level.def.flow, TOT = level.def.total;
  var pace = level.def.spawnRate || (level.idx >= 6 ? 1.75 : 1.5), spawnAt = elapsed * pace;
  var LIVE = (level.def.special === 'empty' ? 220 : ((FL ? FL.cap : 9) + 20));
  var spawningBlocked = level.def.special === 'hidden' || searching && level.def.special !== 'awakening' ||
    (level.def.special === 'empty' && P.qinT > 0);
  if (!spawningBlocked && !tutorialActive && level.spawned < TOT && level.waveI < wv.length && spawnAt >= wv[level.waveI].t) {
    var w = wv[level.waveI], put0 = 0;
    if (!level.archersIn) { level.archersIn = true; spawnArchers(); }
    while (put0 < w.n && level.spawned < TOT && enemies.length < LIVE) { spawn(w.kind, w.from); put0++; }
    if (put0 >= w.n) level.waveI++;
    else level.flowT = Math.min(level.flowT, 0.6);   // 卡在波次中間時，流兵先別搶位置
  }
  if (!spawningBlocked && !tutorialActive && FL && level.spawned < TOT && spawnAt >= FL.at && elapsed < levelTime() && enemies.length < FL.cap + 18) {
    level.flowT -= dt * pace;
    if (level.flowT <= 0) {
      level.flowT = FL.iv;
      var sidesF = level.def.sides || ['N', 'W', 'E'];
      for (var g = 0; g < FL.n && level.spawned < TOT && enemies.length < FL.cap + 18; g++)
        spawn(FL.kinds[ri(0, FL.kinds.length - 1)], sidesF[ri(0, sidesF.length - 1)]);
    }
  }
  /* 敵將出擊＝先彈窗亮明身份（頭像＋介紹＋武力值），模擬暫停，看完接着打。
     直接把人扔進場裏玩家只會看到一個"血特別厚的兵"，認不出這是這一關的主角對手。 */
  /* 敵將出擊改成佇列（§8 第九章要「司馬懿＋司馬師」雙將輪流上）。
     舊的 def.boss 仍可用（bossList 兼容），所以前三關的數據一行沒改行為。 */
  var BQ = level.bossQ[level.bossI];
  var clearBeforeBoss = BQ && level.spawned >= TOT && enemies.length === 0 && elapsed < BQ.t;
  if (level.def.special !== 'hidden' && !searching && !tutorialActive && BQ && (elapsed >= BQ.t || clearBeforeBoss)) {
    level.bossI++;
    spawn('gen', BQ.from, BQ.hp, BQ.name);
    if (level.def.special === 'empty') {
      var qb = enemies[enemies.length - 1];
      if (BQ.from === 'N') { qb.x = P.x; qb.y = HUD + T / 2; }
      else if (BQ.from === 'S') { qb.x = P.x; qb.y = HUD + (WROWS - 1) * T + T / 2; }
      else if (BQ.from === 'W') { qb.x = T / 2; qb.y = P.y; }
      else { qb.x = WW - T / 2; qb.y = P.y; }
    }
    if (level.def.bossRush) {
      level.bossIn = false;
      fx.push({ k: 'text', x: P.x, y: P.y - 26, t: 1.8, s: BQ.name + ' 出動！' });
      snd('bossin');
    } else {
      level.bossIn = true; bossCard = BQ; bossT = 2.8; state = 'bossin'; snd('bossin');
      return;
    }
  }

  /* 玩家 */
  var kd = keyDir(), mv = kd || (pad.down && pad.moved > 8 ? { x: pad.dx, y: pad.dy } : null);
  if (mv && level.def.special === 'empty' && Math.abs(mv.x) > Math.abs(mv.y)) mv = mv.y ? { x: 0, y: mv.y } : null;
  if (mv) {
    var len = Math.sqrt(mv.x * mv.x + mv.y * mv.y) || 1, mx = mv.x / len, my = mv.y / len;
    var pb = { x: P.x, y: P.y };
    var pspd = P.spd * (P.buffs.nd > 0 ? 1.5 : 1);   /* 馬鐙＝上馬：移速 1.5 倍（騎馬的本義，11-24 他定） */
    movePlayer(mx, my, pspd, dt);
    var pmv = Math.abs(P.x - pb.x) + Math.abs(P.y - pb.y);
    P.wt += pmv / T;
    if (pmv > 0.5 && P.buffs.nd > 0) {               /* 馬蹄聲四拍：騎着且在移動纔有 */
      P.gallopT = (P.gallopT || 0) - dt;
      if (P.gallopT <= 0) { P.gallopT = 0.34; snd('gallop'); }
    }
  }
  followCam(false);          /* 鏡頭跟人不跟格：地圖比屏大，走到哪看到哪 */
  P.inv -= dt; P.swing -= dt;
  for (var bk in P.buffs) if (P.buffs[bk] > 0) P.buffs[bk] -= dt;
  P.atk -= dt;
  if (P.atk <= 0 && level.def.special !== 'straw') {
    /* 近身才出刀（11-24 他定：不是永久開打）：正前方扇形裏沒有活敵就不揮刀，
       刀光和揮刀聲只在真要砍到人的時候出現。空揮一律省掉。 */
    var reachP = P.h.reach * T, anyNear = 0, e0, en0;
    for (e0 = 0; e0 < enemies.length && !anyNear; e0++) {
      en0 = enemies[e0];
      if (!en0.dead && inCone(en0.x - P.x, en0.y - P.y, P.dir, P.h.half, reachP + en0.w / 2)) anyNear = 1;
    }
    if (anyNear) {
      P.atk = P.h.atk * Math.max(0.65, 1 - P.upgrades.spd * 0.15); P.swing = 0.16; snd('swing');
      var reach = P.h.reach * T, hits = 0, v = DIRV[P.dir];
      for (var e2 = 0; e2 < enemies.length && hits < P.h.pierce; e2++) {
        var en = enemies[e2]; if (en.dead) continue;
        var ox = en.x - P.x, oy = en.y - P.y;
        if (inCone(ox, oy, P.dir, P.h.half, reach + (en.w / 2))) {
          hitEnemy(en, P.h.dmg + P.upgrades.dmg, P.x + v.x * 6, P.y + v.y * 6); hits++;
        }
      }
    }
  }
  /* 連弩 */
  if (P.buffs.xb > 0) {
    P.xb -= dt;
    if (P.xb <= 0) { P.xb = 0.33; var pv = DIRV[P.dir]; /* 11-24 他定：連弩太慢、射程要長——彈速 5T→11T、存活 1.1s→1.4s（射程 88→246px≈15 格） */ /* §8 第五章赤壁：本關連弩＝火箭，存活 1.4s→2.8s（射程翻倍），命中額外點一把火 */
        arrows.push({ x: P.x + pv.x * 8, y: P.y + pv.y * 8, vx: pv.x * 11 * T, vy: pv.y * 11 * T, mine: true, life: 5 / (P.h.spd ? 5 : 5), t: level.def.rocket ? 2.8 : 1.4, w: 8, fire: level.def.rocket ? 1 : 0 }); }
  }

  /* 黃忠：無限射程；默認單箭，只有連弩生效時才五箭扇形齊射。 */
  if (P.h.shot) {
    P.shotT = (P.shotT || 0) - dt;
    if (P.shotT <= 0) {
      var tgt = null, tb = 1e9, e3, en3;
      for (e3 = 0; e3 < enemies.length; e3++) {
        en3 = enemies[e3]; if (en3.dead) continue;
        var lx0 = en3.x - P.x, ly0 = en3.y - P.y, ld = Math.hypot(lx0, ly0);
        if (ld < P.h.reach * T) continue;
        if (!inCone(lx0, ly0, P.dir, 60, 1e9)) continue;
        if (ld < tb) { tb = ld; tgt = en3; }
      }
      if (tgt) {
        var multiShot = P.buffs.xb > 0;
        P.shotT = P.h.atk * (multiShot ? 1.2 : 1);
        var hv = DIRV[P.dir], baseA = Math.atan2(tgt.y - P.y, tgt.x - P.x), spd = 11 * T;
        if (multiShot) {
          for (var sa = -2; sa <= 2; sa++) {
            var aa = baseA + sa * 0.13;
            arrows.push({ x: P.x + hv.x * 7, y: P.y + hv.y * 7, vx: Math.cos(aa) * spd, vy: Math.sin(aa) * spd,
                          mine: true, t: 8, w: 8, bow: 1, fan: 1 });
          }
        } else {
          arrows.push({ x: P.x + hv.x * 7, y: P.y + hv.y * 7, vx: Math.cos(baseA) * spd, vy: Math.sin(baseA) * spd,
                        mine: true, t: 8, w: 8, bow: 1, fan: 0 });
        }
        snd('bow');
      }
    }
  }

  updateAllies(dt);

  /* 敵人 */
  fieldT -= dt;
  if (!siegeField || !lordField || fieldT <= 0) rebuildSiegeFields();
  var lordX = cx(LORD.c), lordY = HUD + LORD.r * T + T / 2;
  for (var j = 0; j < enemies.length; j++) {
    var e = enemies[j]; if (e.dead) continue;
    var eb = { x: e.x, y: e.y };
    e.hurt -= dt; e.cd = Math.max(0, e.cd - dt); e.strike = (e.strike || 0) - dt;
    if (e.retreating) {
      e.retreatT -= dt;
      var rdx = e.x - P.x, rdy = e.y - P.y, rd = Math.hypot(rdx, rdy) || 1;
      var rux = rd > 0.1 ? rdx / rd : DIRV[e.dir].x, ruy = rd > 0.1 ? rdy / rd : DIRV[e.dir].y;
      e.dir = Math.abs(rux) > Math.abs(ruy) ? (rux > 0 ? 3 : 2) : (ruy > 0 ? 1 : 0);
      moveEnt(e, rux, ruy, e.spd * 1.8, dt);
      e.wt += Math.hypot(e.x - eb.x, e.y - eb.y) / T;
      if (e.retreatT <= 0) { e.dead = 1; fx.push({ k: 'smoke', x: e.x, y: e.y, t: 0.3 }); }
      continue;
    }
    if (level.def.special === 'empty') approachAI(e, dt);
    else if (level.def.special === 'awakening' && e.thief && chestThiefAI(e, dt)) {}
    else if (e.k === 'arc') arcAI(e, dt, lordX, lordY);
    else { meleeAI(e, dt, lordX, lordY); }
    e.wt += (Math.abs(e.x - eb.x) + Math.abs(e.y - eb.y)) / T;
  }
  separate();          /* 同格疊羅漢會糊成一團，先把彼此推開一點 */
  enemies = enemies.filter(function (q) { return !q.dead; });

  /* 箭 */
  for (var a2 = 0; a2 < arrows.length; a2++) {
    var ar = arrows[a2];
    if (ar.homing && !ar.mine) {
      var ha = Math.atan2(P.y - ar.y, P.x - ar.x), hs = Math.hypot(ar.vx, ar.vy) || 1;
      var hx = ar.vx / hs, hy = ar.vy / hs, nx = hx + (Math.cos(ha) - hx) * 0.12, ny = hy + (Math.sin(ha) - hy) * 0.12;
      var nl = Math.hypot(nx, ny) || 1; ar.vx = nx / nl * hs; ar.vy = ny / nl * hs;
    }
    ar.x += ar.vx * dt; ar.y += ar.vy * dt; ar.t -= dt; ar.age = (ar.age || 0) + dt;
    if (ar.t <= 0) { ar.gone = 1; continue; }
    if (level.def.special === 'straw' && !ar.mine && Math.abs(P.x - ar.x) < 26 && Math.abs(P.y - ar.y) < 26) {
      var ast = level.strawStations[ar.station];
      if (ast && !ast.done && level.strawI === ar.station && ast.collected < 2000) { ast.collected++; level.arrows++; }
      ar.gone = 1;
      if (level.arrows % 200 === 0) { fx.push({ k: 'text', x: P.x, y: P.y - 20, t: 0.8, s: '收箭 ' + level.arrows }); snd('tick'); }
      continue;
    }
    var arrowTile = tileAt(ar.x, ar.y);
    var arrowGate = gateAt(Math.floor(ar.x / T), Math.floor((ar.y - HUD) / T));
    if (arrowGate && ar.age > 0.05) {
      ar.gone = 1; arrowGate.flash = 0.06;
      if (!ar.mine && arrowGate.hp > 1) {
        arrowGate.hp--;
        fx.push({ k: 'text', x: arrowGate.c * T + T / 2, y: HUD + arrowGate.r * T - 4, t: 0.7, s: '-1', col: C.red });
      }
      fx.push({ k: 'tick', x: ar.x, y: ar.y, t: 0.12 }); continue;
    }
    if (ar.mine) {
      for (var q = 0; q < enemies.length; q++) { var en2 = enemies[q]; if (!en2.dead && Math.abs(en2.x - ar.x) < 8 && Math.abs(en2.y - ar.y) < 8) {
        hitEnemy(en2, 1, ar.x - ar.vx * .02, ar.y - ar.vy * .02);
        if (ar.fire && rocketIgnite(en2.x, en2.y)) fx.push({ k: 'smoke', x: en2.x, y: en2.y, t: 0.3 });
        ar.gone = 1; break;
      } }
      if (ar.gone) continue;
    }
    if (ar.age > 0.22 && solidAt(arrowTile) && !(level.def.special === 'straw' && arrowTile === WATER)) { ar.gone = 1; fx.push({ k: 'tick', x: ar.x, y: ar.y, t: 0.12 }); continue; }
    if (!ar.mine && !P.immune && P.inv <= 0 && P.buffs.sh <= 0 && Math.abs(P.x - ar.x) < 6 && Math.abs(P.y - ar.y) < 6) {
      ar.gone = 1; hurtPlayer('箭');
    } else if (!ar.mine && P.buffs.sh > 0 && Math.abs(P.x - ar.x) < 9 && Math.abs(P.y - ar.y) < 9) { ar.gone = 1; fx.push({ k: 'tick', x: ar.x, y: ar.y, t: 0.12 }); }
  }
  arrows = arrows.filter(function (q) { return !q.gone; });

  /* 寶箱 */
  for (var c2 = 0; c2 < chests.length; c2++) {
    var ch = chests[c2]; ch.t -= dt;
    if (ch.t <= 0) { ch.gone = 1; continue; }
    if (Math.abs(P.x - ch.x) < 11 && Math.abs(P.y - ch.y) < 11) {
      ch.gone = 1;
      if (ch.sword) collectSword(); else takeChest(ch.reward || ch.k);
    }
  }
  chests = chests.filter(function (q) { return !q.gone; });
  /* 補給確定性：每 6 殺保底一箱；城牆低於 25% 時 5 秒內必在城內安全格補一箱。
     不再每 45 秒隨機空投，避免玩家爲了看不見的箱子橫穿地圖送命。 */
  chestT -= dt;
  if (chestT <= 0) { chestT = 30; if (chests.length === 0 && !(level.def.special === 'awakening' && !level.swordTaken)) dropChest(P.x, P.y); }
  level.crisisT -= dt;
  var lowWall = Math.min(wall.N, wall.E, wall.S, wall.W) <= wallMax * 0.25;
  if (lowWall && level.crisisT <= 0 && chests.length === 0 && !(level.def.special === 'awakening' && !level.swordTaken)) {
    level.crisisT = 5; dropChest(cx(LORD.c), HUD + (BASE.r0 - 1) * T, 'xt');
    fx.push({ k: 'text', x: cx(LORD.c), y: HUD + BASE.r0 * T - 18, t: 1.4, s: '城防補給！' });
  }

  updateFire(dt);
  var cityHp = Math.max(0, wall.N) + Math.max(0, wall.E) + Math.max(0, wall.S) + Math.max(0, wall.W);
  if (!level.def.noWallLoss && cityHp <= 0) {
    level.done = true; resKind = 'breach'; state = 'lost'; snd('lose'); shakeT = .6; return;
  }
  /* 勝負：發完＋場上清零＝過關；敵人衝進內院不再直接判負，
     只有主角三條命耗盡或四面城牆總耐久歸零才失守。 */
  if (P.lives <= 0) { resKind = 'lives'; state = 'lost'; snd('lose'); return; }
  if (!level.done && level.def.special === 'hidden' && level.hiddenStage === 1) {
    var xiahouDown = level.bossDown.indexOf('夏侯惇') >= 0;
    if (level.hiddenRushSpawned >= 100 && xiahouDown && enemies.length === 0) {
      level.done = true; recordWin(); state = 'result'; arrows = []; chests = []; snd('win');
    } else if (level.hiddenRushT <= 0) {
      level.done = true; resKind = 'time'; state = 'lost'; snd('lose');
    }
  }
  if (!level.done && level.def.special !== 'hidden' && level.def.special !== 'straw' && level.def.special !== 'empty' &&
      (level.def.special !== 'awakening' || P.awakened) && level.spawned >= TOT && enemies.length === 0 &&
      (!level.bossQ || !level.bossQ.length || level.bossI >= level.bossQ.length)) {
    level.done = true;
    recordWin();
    state = 'result'; arrows = []; chests = []; snd('win');
  }
  if (!level.done && level.def.special === 'straw' && level.deposited >= 10000) {
    level.done = true; recordWin(); state = 'result'; arrows = []; chests = []; snd('win');
  }
  if (!level.done && level.def.special === 'empty' && level.persuade >= 100) {
    level.done = true; recordWin(); state = 'result'; arrows = []; chests = []; snd('win');
  }
  /* §8 第五丈原／空城：win='survive' ⇒ 撐過 surviveT 秒直接過關（"續命"），不必全殲。
     殲滅名額在這種關裏變成"邊打邊漲的血條"，HUD 那一欄改讀將星倒數。 */
  if (!level.done && level.def.win === 'survive' && elapsed >= level.def.surviveT) {
    level.done = true;
    recordWin();
    state = 'result'; arrows = []; chests = []; snd('win');
  }
  if (!level.done && P.upgradeCount < 2 && kills >= P.nextUpgrade) {
    P.nextUpgrade += 12; autoUpgrade();
  }
  if (!level.done && level.def.special !== 'hidden' && elapsed >= levelTime()) {
    level.done = true; resKind = 'time'; state = 'lost'; snd('lose');
  }
  for (var f = 0; f < fx.length; f++) { fx[f].t -= dt; if (fx[f].v) fx[f].y += fx[f].v * dt; }
  fx = fx.filter(function (q) { return q.t > 0; });
}

/* 命中三件套：白閃＋擊退＋飄數字（用戶原話：射箭看不到傷害對方） */
function hitEnemy(en, dmg, fromX, fromY) {
  if (level.def.noKill) {                       /* 空城：兵器照揮、人照推開，一刀都殺不死 */
    var bx = en.x - fromX, by = en.y - fromY, bd = Math.hypot(bx, by) || 1;
    var nx0 = en.x + bx / bd * 10, ny0 = en.y + by / bd * 10;
    if (!blocked(nx0, ny0, en.w)) { en.x = nx0; en.y = ny0; }
    en.hurt = 0.16;
    fx.push({ k: 'dmg', x: en.x, y: en.y - 13, t: 0.6, v: -14, s: '擋', col: C.cream });
    snd('block');
    return;
  }
  en.hp -= dmg; en.hurt = 0.16;
  var dx = en.x - fromX, dy = en.y - fromY, d = Math.hypot(dx, dy) || 1;
  var kb = en.k === 'gen' ? 3 : 7;
  var nx = en.x + dx / d * kb, ny = en.y + dy / d * kb;
  if (!blocked(nx, ny, en.w)) { en.x = nx; en.y = ny; }
  fx.push({ k: 'dmg', x: en.x, y: en.y - (en.k === 'cav' ? 16 : 13), t: 0.75, v: -16, s: '-' + dmg,
            col: en.hp <= 0 ? C.gold : C.white });
  fx.push({ k: 'spark', x: en.x, y: en.y, t: 0.14 });
  snd('hit');
  if (en.hp <= 0) killEnemy(en);
}
function killEnemy(e) {
  e.dead = 1; fx.push({ k: 'smoke', x: e.x, y: e.y, t: 0.3 });
  snd('clank', e.k);                       /* 被砍倒＝兵器砸地（11-24 他定：不要喊聲） */
  kills++;                                /* 敵將也算在"殲敵"裏：清場計數少一隻就永遠過不了關 */
  if (level.def.special === 'awakening' && !level.swordTaken) return;
  if (e.k === 'gen') {
    if (e.boss && level.bossDown) level.bossDown.push(e.name);   // 結算頁「斬將」讀它
    dropChest(e.x - 20, e.y, 'sh'); dropChest(e.x + 20, e.y);
    fx.push({ k: 'text', x: e.x, y: e.y - 14, t: 1.4, s: e.name + ' 敗退！' });
  } else if (kills >= level.nextChestKill) {
    var schedule = ['xb', 'sh', 'nd', 'xt'];
    dropChest(e.x, e.y, schedule[level.chestCycle % schedule.length]);
    level.chestCycle++; level.nextChestKill += (level.def.chestEvery || 6);   // 赤壁箱量×2
  }
}
function dropChest(x, y, force) {
  if (chests.length >= 3) return;
  var pool = LEVELS[level.idx].bias || CHESTKEYS;   /* 關卡可偏置掉落：長坂坡多給馬鐙（騎兵的解藥） */
  var k = force || pool[ri(0, pool.length - 1)];
  var best = null, near = null, visibleBest = null;
  /* 院內外不互串：院外殺敵掉的箱不許刷進院心（截圖裏那枚馬鐙正好壓在主角身上，字牌還蓋住名匾），
     院心塌口衝進來的兵被打死，箱子也留在院心，玩家不用爲了撿箱再擠回門洞。 */
  var anchorIn = inKeepZone(Math.floor(x / T), Math.floor((y - HUD) / T));
  function apart(tx, ty) {
    for (var j = 0; j < chests.length; j++)
      if (Math.abs(chests[j].x - tx) < T * 1.5 && Math.abs(chests[j].y - ty) < T * 1.5) return false;
    return true;
  }
  var offs = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]];
  var ac = Math.floor(x / T), ar = Math.floor((y - HUD) / T);
  for (var i = 0; i < offs.length; i++) {
    var c = ac + offs[i][0], r = ar + offs[i][1];
    if (c < 1 || c >= WCOLS - 1 || r < 1 || r >= WROWS - 1) continue;
    var tx = cx(c), ty = HUD + r * T + T / 2;
    if (solidAt(grid[r][c]) && !(level.def.boat && grid[r][c] === WATER)) continue;
    if (inKeepZone(c, r) !== anchorIn) continue;
    if (!apart(tx, ty)) continue;
    if (!near) near = { x: tx, y: ty };
    var onScreen = tx >= cam.x - T && tx <= cam.x + W + T && ty >= cam.y - T && ty <= cam.y + ROWS * T + T;
    if (onScreen && !visibleBest) visibleBest = { x: tx, y: ty };
    if (onScreen) { best = { x: tx, y: ty }; break; }
    if (!best) best = { x: tx, y: ty };
  }
  if (!best) best = visibleBest || near || { x: x, y: y };
  chests.push({ k: k, x: best.x, y: best.y, t: 20 });
}
function repairWall() {
  var sides = ['N', 'E', 'S', 'W'].sort(function (a, b) { return wall[a] - wall[b]; });
  var budget = wallMax * 2, healed = 0, i, s, add;
  for (i = 0; i < sides.length && budget > 0; i++) {
    s = sides[i]; add = Math.min(wallMax - wall[s], budget);
    if (add > 0) {
      var wasZero = wall[s] <= 0;
      wall[s] += add; budget -= add; healed += add;
      if (wasZero) { var tiles = wallTiles(s); for (var ti = 0; ti < tiles.length; ti++) grid[tiles[ti][1]][tiles[ti][0]] = WALL; }
    }
  }
  if (healed > 0 && P && state === 'play') {
    var inCity = P.x > BASE.c0 * T && P.x < (BASE.c1 + 1) * T && P.y > HUD + BASE.r0 * T && P.y < HUD + (BASE.r1 + 1) * T;
    if (inCity || blocked(P.x, P.y, P.w)) {
      var minX = BASE.c0 * T + 8, maxX = (BASE.c1 + 1) * T - 8, minY = HUD + BASE.r0 * T + 8, maxY = HUD + (BASE.r1 + 1) * T - 8;
      var exits = [
        { x: Math.max(minX, Math.min(maxX, P.x)), y: HUD + (BASE.r0 - 0.5) * T },
        { x: Math.max(minX, Math.min(maxX, P.x)), y: HUD + (BASE.r1 + 1.5) * T },
        { x: (BASE.c0 - 0.5) * T, y: Math.max(minY, Math.min(maxY, P.y)) },
        { x: (BASE.c1 + 1.5) * T, y: Math.max(minY, Math.min(maxY, P.y)) }
      ];
      exits.sort(function (a, b) { return Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y); });
      var exit = null, ei;
      for (ei = 0; ei < exits.length; ei++) if (!blocked(exits[ei].x, exits[ei].y, P.w)) { exit = exits[ei]; break; }
      for (var rad = 2; rad <= 5 && !exit; rad++) {
        for (var ec = BASE.c0 - rad; ec <= BASE.c1 + rad && !exit; ec++) {
          var ers = [BASE.r0 - rad, BASE.r1 + rad];
          for (ei = 0; ei < ers.length; ei++) {
            var ex = cx(ec), ey = HUD + ers[ei] * T + T / 2;
            if (ec >= 0 && ec < WCOLS && ers[ei] >= 0 && ers[ei] < WROWS && !blocked(ex, ey, P.w)) { exit = { x: ex, y: ey }; break; }
          }
        }
        for (var er = BASE.r0 - rad; er <= BASE.r1 + rad && !exit; er++) {
          var ecs = [BASE.c0 - rad, BASE.c1 + rad];
          for (ei = 0; ei < ecs.length; ei++) {
            var ex2 = cx(ecs[ei]), ey2 = HUD + er * T + T / 2;
            if (ecs[ei] >= 0 && ecs[ei] < WCOLS && er >= 0 && er < WROWS && !blocked(ex2, ey2, P.w)) { exit = { x: ex2, y: ey2 }; break; }
          }
        }
      }
      if (exit) {
        P.x = exit.x; P.y = exit.y; P.inv = Math.max(P.inv, 0.8); followCam(true);
        fx.push({ k: 'text', x: P.x, y: P.y - 18, t: 1.4, s: '玄鐵修復 · 自動退至城外' });
      }
    }
  }
  return healed;
}
function takeChest(k) {
  snd('chest');
  var info = CHESTS[k];
  if (k === 'xt') {
    var healed = repairWall();
    fx.push({ k: 'text', x: P.x, y: P.y - 16, t: 1.4, s: healed > 0 ? '玄鐵 · 城防 +' + Math.round(healed / wallMax * 100) + '%' : '城防已滿' });
    return;
  }
  /* §8 第八章上方谷：大雨讓連弩卡弦——撿到只撐 2 秒（標註寫在 HUD 那行名字後面）。 */
  P.buffs[k] = (level && level.def.rain && k === 'xb') ? 2 : info.dur;
  if (level && level.def.team) {
    for (var ti = 0; ti < level.allies.length; ti++) level.allies[ti].buffs[k] = P.buffs[k];
  }
  fx.push({ k: 'text', x: P.x, y: P.y - 16, t: 1.2, s: info.name + ' ' + info.dur + 's' });
}
function hurtPlayer(by) {
  if (P.immune || P.inv > 0 || P.buffs.sh > 0) return;
  P.lives--; P.livesLost++; P.inv = 2.5; snd('die'); shakeT = .35; level.hits[by] = (level.hits[by] || 0) + 1;
  fx.push({ k: 'hurt', x: P.x, y: P.y, t: 0.5, s: by });
  P.x = cx(SPAWN.c); P.y = HUD + SPAWN.r * T + T / 2;
  /* 復活點清場：身邊兩格內的兵朝"遠離主公"的方向推開並重新起手，
     否則剛復活又挨一刀，三條形同虛設；推的方向絕不能朝城，否則是把兵塞進內城 */
  var lx = cx(LORD.c), ly = HUD + (KEEP.r0 + 0.5) * T;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i], dx = e.x - P.x, dy = e.y - P.y;
    if (Math.hypot(dx, dy) > 44) continue;
    var vx = e.x - lx, vy = e.y - ly, d = Math.hypot(vx, vy);
    if (d < 1) { vx = dx; vy = dy - 1; d = Math.hypot(vx, vy) || 1; }
    var nx = e.x + vx / d * 30, ny = e.y + vy / d * 30;
    if (!blocked(nx, ny, e.w)) { e.x = nx; e.y = ny; }
    e.cd = Math.max(e.cd, 1.2); e.wind = 0;
  }
  if (P.lives <= 0) { resKind = 'lives'; state = 'lost'; }
}

/* 敵兵之間輕推開：疊在同一格會糊成一團，"數量多"就變成"看不清"。
   固定弓手不挪窩（那是關卡設計的位置），只讓移動兵讓位。 */
function separate() {
  for (var i = 0; i < enemies.length; i++) {
    var a = enemies[i]; if (a.dead) continue;
    for (var j = i + 1; j < enemies.length; j++) {
      var b = enemies[j]; if (b.dead) continue;
      var min = (a.w + b.w) * 0.66, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      if (d < 0.5) { dx = (i % 2 ? 1 : -1); dy = 0.4; d = 1.08; }
      var ux = dx / d, uy = dy / d, push = (min - d) * 0.34;
      if (a.k !== 'arc') { var ax = a.x - ux * push, ay = a.y - uy * push; if (!blocked(ax, ay, a.w)) { a.x = ax; a.y = ay; } }
      if (b.k !== 'arc') { var bx = b.x + ux * push, by = b.y + uy * push; if (!blocked(bx, by, b.w)) { b.x = bx; b.y = by; } }
    }
  }
}

/* 攻城尋路：世界格 15×20，兵數又封頂，BFS 足夠便宜。
   HOUSE/ABAT 對尋路視爲可走（下一步會拆），石/山/松/水/完整城牆不可走。
   每個兵只存一條路徑，1.2s 或目標改變時重算；騎兵不再隨機換軸。 */
function enemyPassable(c, r) {
  if (c < 0 || c >= WCOLS || r < 0 || r >= WROWS || gateAt(c, r)) return false;
  var t = grid[r][c];
  return !solidAt(t) || breakable(t);
}
function cellGoalsAround(c, r) {
  var out = [], d = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  for (var i = 0; i < d.length; i++) {
    var nc = c + d[i][0], nr = r + d[i][1];
    if (enemyPassable(nc, nr)) out.push({ c: nc, r: nr, x: cx(nc), y: HUD + nr * T + T / 2 });
  }
  return out;
}
function bfsEnemyPath(e, goals) {
  if (!goals || !goals.length) return null;
  var sc = Math.max(0, Math.min(WCOLS - 1, Math.floor(e.x / T)));
  var sr = Math.max(0, Math.min(WROWS - 1, Math.floor((e.y - HUD) / T)));
  var start = sr * WCOLS + sc, total = WROWS * WCOLS;
  var prev = new Int16Array(total); prev.fill(-2); prev[start] = -1;
  var queue = new Int16Array(total), qh = 0, qt = 0; queue[qt++] = start;
  var goalMap = {};
  for (var gi = 0; gi < goals.length; gi++) goalMap[goals[gi].r * WCOLS + goals[gi].c] = goals[gi];
  var end = -1, found = null;
  while (qh < qt) {
    var cur = queue[qh++], c = cur % WCOLS, r = (cur / WCOLS) | 0;
    if (goalMap[cur]) { end = cur; found = goalMap[cur]; break; }
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var d = 0; d < 4; d++) {
      var nc = c + dirs[d][0], nr = r + dirs[d][1];
      if (!enemyPassable(nc, nr)) continue;
      var ni = nr * WCOLS + nc;
      if (prev[ni] !== -2) continue;
      prev[ni] = cur; queue[qt++] = ni;
    }
  }
  if (end < 0) return null;
  var path = [], at = end;
  while (at !== start && at >= 0) {
    path.push({ c: at % WCOLS, r: (at / WCOLS) | 0, x: cx(at % WCOLS), y: HUD + ((at / WCOLS) | 0) * T + T / 2 });
    at = prev[at];
  }
  path.reverse();
  return { path: path, goal: found };
}
function refreshEnemyPath(e, spec) {
  var r = bfsEnemyPath(e, spec.goals);
  e.goalKey = spec.key; e.repath = 3.0;
  if (!r) { e.path = []; e.pathI = 0; e.goal = null; e.atGoal = false; e.pathFail = spec.key; return false; }
  e.pathFail = '';
  e.path = r.path; e.pathI = 0; e.goal = r.goal; e.atGoal = e.path.length === 0;
  if (e.atGoal && e.goal.kind === 'wall') e.goal.key = 'wall:' + e.goal.side;
  return true;
}
function stepToEnemyCell(e, wp, dt, spd) {
  var dx = wp.x - e.x, dy = wp.y - e.y;
  if (Math.abs(dx) + Math.abs(dy) < 2.2) return true;
  var vertical = Math.abs(dy) >= Math.abs(dx), sx = 0, sy = 0;
  if (vertical && Math.abs(dx) > 1.2) sx = dx > 0 ? 1 : -1;
  else if (!vertical && Math.abs(dy) > 1.2) sy = dy > 0 ? 1 : -1;
  else if (vertical) sy = dy > 0 ? 1 : -1;
  else sx = dx > 0 ? 1 : -1;
  e.dir = sx ? (sx > 0 ? 3 : 2) : (sy > 0 ? 1 : 0);
  var ox = e.x, oy = e.y;
  moveEnt(e, sx, sy, spd, dt);
  if (Math.abs(e.x - ox) + Math.abs(e.y - oy) < 0.05) {
    if (!smashHouse(e, sx, sy, dt)) { e.repath = 0; e.path = null; }
  } else e.push = 0;
  return false;
}
var siegeField = null, lordField = null, fieldT = 0;
function buildFlowField(goals) {
  var total = WROWS * WCOLS, dist = new Int16Array(total); dist.fill(32767);
  var q = new Int16Array(total), qh = 0, qt = 0;
  for (var i = 0; i < goals.length; i++) {
    var id = goals[i].r * WCOLS + goals[i].c;
    if (dist[id] === 32767) { dist[id] = 0; q[qt++] = id; }
  }
  var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (qh < qt) {
    var cur = q[qh++], c = cur % WCOLS, r = (cur / WCOLS) | 0, nd = dist[cur] + 1;
    for (var d = 0; d < 4; d++) {
      var nc = c + dirs[d][0], nr = r + dirs[d][1];
      if (!enemyPassable(nc, nr)) continue;
      var ni = nr * WCOLS + nc;
      if (dist[ni] <= nd) continue;
      dist[ni] = nd; q[qt++] = ni;
    }
  }
  return dist;
}
function rebuildSiegeFields() {
  var sides = ['N', 'E', 'S', 'W'], wallGoals = [], breachGoals = [], seen = {};
  for (var i = 0; i < sides.length; i++) {
    var side = sides[i], tiles = wallTiles(side);
    if (wall[side] <= 0) {
      for (var t = 0; t < tiles.length; t++) if (enemyPassable(tiles[t][0], tiles[t][1])) breachGoals.push({ c: tiles[t][0], r: tiles[t][1] });
    } else {
      for (t = 0; t < tiles.length; t++) {
        var around = cellGoalsAround(tiles[t][0], tiles[t][1]);
        for (var a = 0; a < around.length; a++) {
          var id = around[a].r * WCOLS + around[a].c;
          if (seen[id]) continue; seen[id] = 1; wallGoals.push(around[a]);
        }
      }
    }
  }
  siegeField = buildFlowField(breachGoals.length ? breachGoals : wallGoals);
  lordField = buildFlowField(cellGoalsAround(LORD.c, LORD.r));
  fieldT = 0.5;
}
function wallSideAtCell(c, r) {
  var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (var i = 0; i < 4; i++) {
    var nc = c + dirs[i][0], nr = r + dirs[i][1];
    if (nc >= 0 && nc < WCOLS && nr >= 0 && nr < WROWS && grid[nr][nc] === WALL) return sideOf[nr][nc];
  }
  return null;
}
function attackAdjacentWall(e, c, r) {
  var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (var i = 0; i < 4; i++) {
    var nc = c + dirs[i][0], nr = r + dirs[i][1];
    if (nc < 0 || nc >= WCOLS || nr < 0 || nr >= WROWS || grid[nr][nc] !== WALL) continue;
    var side = sideOf[nr][nc];
    if (!side) continue;
    if (e.cd <= 0) {
      wall[side] -= wallDamage(e.k); e.cd = ET[e.k].wallCd; snd('wall');
      fx.push({ k: 'chips', x: cx(nc), y: HUD + nr * T + T / 2, t: 0.3 });
      if (wall[side] <= 0) { wall[side] = 0; breach(side); }
    }
    return true;
  }
  return false;
}
function cellCrowd(c, r, self) {
  var n = 0;
  for (var i = 0; i < enemies.length; i++) {
    var q = enemies[i];
    if (q === self || q.dead || q.k === 'arc') continue;
    if (Math.floor(q.x / T) === c && Math.floor((q.y - HUD) / T) === r) n++;
  }
  return n;
}
function followEnemyPath(e, dt, lordX, lordY) {
  var c = Math.max(0, Math.min(WCOLS - 1, Math.floor(e.x / T)));
  var r = Math.max(0, Math.min(WROWS - 1, Math.floor((e.y - HUD) / T)));
  var inBase = e.x > BASE.c0 * T && e.x < (BASE.c1 + 1) * T && e.y > HUD + BASE.r0 * T && e.y < HUD + (BASE.r1 + 1) * T;
  if (!inBase && attackAdjacentWall(e, c, r)) { e.path = null; e.goalKey = 'city'; e.atGoal = true; return true; }
  var field = inBase ? lordField : siegeField, id = r * WCOLS + c;
  e.path = null; e.pathI = 0; e.goalKey = inBase ? 'lord' : 'city'; e.atGoal = field[id] === 0;
  if (field[id] === 0) {
    if (!inBase) {
      var side = wallSideAtCell(c, r);
      if (side && e.cd <= 0) {
        var tiles = wallTiles(side), wx = cx(tiles[0][0]), wy = HUD + tiles[0][1] * T + T / 2;
        wall[side] -= wallDamage(e.k); e.cd = ET[e.k].wallCd; snd('wall');
        fx.push({ k: 'chips', x: wx, y: wy, t: 0.3 });
        if (wall[side] <= 0) { wall[side] = 0; breach(side); }
      }
    }
    return true;
  }
  var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], best = null, bd = field[id];
  for (var d = 0; d < 4; d++) {
    var nc = c + dirs[d][0], nr = r + dirs[d][1];
    if (!enemyPassable(nc, nr)) continue;
    var nd = field[nr * WCOLS + nc];
    if (nd > bd) continue;
    var score = nd + cellCrowd(nc, nr, e) * 0.35;
    if (!best || score < bd) { bd = score; best = { c: nc, r: nr, x: cx(nc), y: HUD + nr * T + T / 2 }; }
  }
  if (!best) best = { c: c, r: r, x: cx(c), y: HUD + r * T + T / 2 };
  stepToEnemyCell(e, best, dt, e.spd * (e.hunt > 0 ? 1.5 : 1));
  return true;
}

function nearestChest(e) {
  var best = null, bd = Infinity;
  for (var i = 0; i < chests.length; i++) {
    var ch = chests[i]; if (ch.gone || ch.sword) continue;
    var d = Math.hypot(ch.x - e.x, ch.y - e.y);
    if (d < bd) { bd = d; best = ch; }
  }
  return best;
}
function eatChest(e, ch) {
  ch.gone = 1; level.chestsEaten++;
  e.cd = Math.max(e.cd, 0.75);
  fx.push({ k: 'text', x: ch.x, y: ch.y - 14, t: 1.2, s: '敵軍吃掉寶物' });
  snd('chest');
}
function chestThiefAI(e, dt) {
  var ch = nearestChest(e);
  if (!ch) return false;
  var c = Math.floor(ch.x / T), r = Math.floor((ch.y - HUD) / T), key = 'chest:' + c + ',' + r;
  if (!e.path || e.goalKey !== key || e.repath <= 0) {
    if (!refreshEnemyPath(e, { key: key, goals: [{ c: c, r: r }] })) return false;
  }
  if (e.path && e.pathI < e.path.length) {
    var wp = e.path[e.pathI];
    if (stepToEnemyCell(e, wp, dt, e.spd * 0.9)) e.pathI++;
    return true;
  }
  var dx = ch.x - e.x, dy = ch.y - e.y, d = Math.hypot(dx, dy) || 1;
  e.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 1 : 0);
  if (d > 9) moveEnt(e, dx / d, dy / d, e.spd * 0.9, dt);
  else if (e.cd <= 0) eatChest(e, ch);
  return true;
}
function approachAI(e, dt) {
  var c = Math.max(0, Math.min(WCOLS - 1, Math.floor(e.x / T)));
  var r = Math.max(0, Math.min(WROWS - 1, Math.floor((e.y - HUD) / T)));
  var id = r * WCOLS + c, field = siegeField, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  e.dir = Math.abs(cx(LORD.c) - e.x) > Math.abs(HUD + LORD.r * T - e.y) ? (cx(LORD.c) > e.x ? 3 : 2) : (HUD + LORD.r * T > e.y ? 1 : 0);
  e.path = null; e.goalKey = 'approach'; e.atGoal = field[id] === 0;
  if (!field[id]) return;
  var best = null, bd = field[id];
  for (var d = 0; d < dirs.length; d++) {
    var nc = c + dirs[d][0], nr = r + dirs[d][1];
    if (!enemyPassable(nc, nr)) continue;
    var nd = field[nr * WCOLS + nc];
    if (nd > bd) continue;
    var score = nd + cellCrowd(nc, nr, e) * 0.35;
    if (!best || score < bd) { bd = score; best = { c: nc, r: nr, x: cx(nc), y: HUD + nr * T + T / 2 }; }
  }
  if (best) stepToEnemyCell(e, best, dt, e.spd * T);
}

/* 近戰兵 AI：默認永遠以城池/缺口/主公爲目標；只有貼身玩家或 BOSS 追蹤技能才臨時打玩家。 */
function meleeAI(e, dt, lordX, lordY) {
  var isGen = e.k === 'gen', isCav = e.k === 'cav';
  if (isGen && e.stun > 0) { e.stun -= dt; return; }
  if (isGen) {
    var inBaseP0 = P.x > BASE.c0 * T && P.x < (BASE.c1 + 1) * T && P.y > HUD + BASE.r0 * T && P.y < HUD + (BASE.r1 + 1) * T;
    if (e.hunt > 0) {
      e.hunt -= dt; e.trailT = (e.trailT || 0) - dt;
      if (e.trailT <= 0) { e.trailT = 0.07; fx.push({ k: 'huntrail', x: e.x, y: e.y + 8, t: 0.6 }); }
    } else {
      e.huntCd = (e.huntCd === undefined ? 6 : e.huntCd) - dt;
      if (e.huntCd <= 0 && Math.hypot(P.x - e.x, P.y - e.y) < 9 * T && !inBaseP0) {
        e.hunt = 2.4; e.huntCd = 9; snd('war');
        fx.push({ k: 'text', x: e.x, y: e.y - EBOX.gen, t: 1.2, s: '追蹤！' });
      }
    }
  }
  if (e.wind > 0) {
    e.wind -= dt;
    if (e.wind <= 0) {
      var ox = e.x - P.x, oy = e.y - P.y;
      e.strike = 0.18;
      if (isGen && e.tell === 'charge') {
        var cd0 = Math.hypot(P.x - e.x, P.y - e.y) || 1, ux0 = (P.x - e.x) / cd0, uy0 = (P.y - e.y) / cd0;
        for (var cs = 0; cs < 5; cs++) {
          var nx3 = e.x + ux0 * 9, ny3 = e.y + uy0 * 9;
          if (blocked(nx3, ny3, e.w)) break;
          e.x = nx3; e.y = ny3;
        }
        fx.push({ k: 'huntrail', x: e.x, y: e.y + 8, t: 0.5 });
        if (Math.hypot(P.x - e.x, P.y - e.y) < 24) hurtPlayer(e.name);
      } else {
        fx.push({ k: 'slash', x: e.x, y: e.y, d: e.dir, r: isCav ? 21 : (isGen ? 27 : 19), thrust: isCav ? 1 : 0, t: 0.2, t0: 0.2 });
        if (isGen ? inCone(ox, oy, e.dir, 75, 34) : (Math.abs(ox) < 20 && Math.abs(oy) < 20)) {
          if (inCone(ox, oy, P.dir, P.h.half, P.h.reach * T + 6) || P.buffs.sh > 0) {
            fx.push({ k: 'block', x: P.x + ox / 2, y: P.y + oy / 2, t: 0.16 }); snd('block');
            hitEnemy(e, 1, P.x, P.y);
            if (isCav) { e.x -= ox * .4; e.y -= oy * .4; }
          } else hurtPlayer(e.name || (isCav ? '騎兵' : '步兵'));
        }
      }
      e.cd = ET[e.k].atk;
      if (isGen) { e.stun = 0.7; e.tell = null; }
    }
    return;
  }

  var inBaseP = P.x > BASE.c0 * T && P.x < (BASE.c1 + 1) * T && P.y > HUD + BASE.r0 * T && P.y < HUD + (BASE.r1 + 1) * T;
  var enemyInBase = e.x > BASE.c0 * T && e.x < (BASE.c1 + 1) * T && e.y > HUD + BASE.r0 * T && e.y < HUD + (BASE.r1 + 1) * T;
  var dpx = P.x - e.x, dpy = P.y - e.y, dp = Math.hypot(dpx, dpy);
  var playerTarget = (isGen && e.hunt > 0) || level.def.special === 'retreat' || level.def.special === 'hidden' || (level.def.special === 'awakening' && enemyInBase);
  if (playerTarget) {
    e.repath -= dt;
    var pg = cellGoalsAround(Math.floor(P.x / T), Math.floor((P.y - HUD) / T));
    for (var pi = 0; pi < pg.length; pi++) { pg[pi].kind = 'player'; pg[pi].key = 'player'; }
    if (!e.path || e.goalKey !== 'player' || e.repath <= 0) refreshEnemyPath(e, { key: 'player', goals: pg });
    if (e.path && e.pathI < e.path.length) {
      var pw = e.path[e.pathI];
      if (stepToEnemyCell(e, pw, dt, e.spd * (e.hunt > 0 ? 1.5 : 1))) e.pathI++;
    }
  } else followEnemyPath(e, dt, lordX, lordY);

  if (isGen && dp < 3 * T && e.cd <= 0) {
    e.dir = Math.abs(dpx) > Math.abs(dpy) ? (dpx > 0 ? 3 : 2) : (dpy > 0 ? 1 : 0);
    e.bossAttack = (e.bossAttack || 0) + 1; e.tell = e.bossAttack % 2 ? 'charge' : 'sweep';
    e.wind = e.tell === 'charge' ? 0.82 : 0.62;
    fx.push({ k: 'text', x: e.x, y: e.y - EBOX.gen, t: 0.8, s: e.tell === 'charge' ? '衝撞！' : '橫掃！' });
    return;
  }
  if (!isCav && !isGen && Math.abs(dpx) < 14 && Math.abs(dpy) < 14 && e.cd <= 0 && (Math.abs(dpx) < 10 || Math.abs(dpy) < 10)) {
    e.dir = Math.abs(dpx) > Math.abs(dpy) ? (dpx > 0 ? 3 : 2) : (dpy > 0 ? 1 : 0); e.wind = 0.24; return;
  }
  if (isCav && dp < 16 && e.cd <= 0) {
    e.dir = Math.abs(dpx) > Math.abs(dpy) ? (dpx > 0 ? 3 : 2) : (dpy > 0 ? 1 : 0); e.wind = 0.18;
  }
}
/* 正前方是民房／拒馬才停下拆：步兵 2.0s、騎兵 0.3s、敵將 0.5s（石堆、山岩、松樹拆不動）。
   拆的進度記在 hdmg 裏（0→1），渲染按進度換屋頂原畫的損壞檔——"能被打爛"必須看得見爛到幾成。 */
function hkey(c, r) { return r * WCOLS + c; }
function smashHouse(e, dx, dy, dt) {
  if (!dx && !dy) return false;
  var c = Math.floor((e.x + dx * (e.w / 2 + 3)) / T), r = Math.floor((e.y - HUD + dy * (e.w / 2 + 3)) / T);
  if (r < 0 || r >= WROWS || c < 0 || c >= WCOLS || !breakable(grid[r][c])) return false;
  var isAbat = grid[r][c] === ABAT;
  var need = isAbat ? 0.6 : (e.k === 'inf' ? 2.0 : e.k === 'cav' ? 0.3 : 0.5);
  var k = hkey(c, r);
  hdmg[k] = Math.min(1, (hdmg[k] || 0) + dt / need);
  e.push = hdmg[k];
  if (hdmg[k] >= 1) {
    grid[r][c] = EMPTY; destroyed[k] = 1; delete hdmg[k]; e.push = 0;
    fx.push({ k: 'chips', x: cx(c), y: HUD + r * T + T / 2, t: 0.3 });
    if (isAbat) snd('wall');
    else { snd('crash'); fx.push({ k: 'smoke', x: cx(c), y: HUD + r * T + T / 2, t: 0.3 }); }
  }
  return true;
}
function arcAI(e, dt, lordX, lordY) {
  var straw = level.def.special === 'straw', st = straw ? level.strawStations[e.station] : null;
  if (straw && (!st || st.done || !st.active || level.strawI !== e.station || st.shot >= 2000)) {
    e.aim = 0; e.volley = 999; return;
  }
  if (e.aim > 0) {
    e.aim -= dt;
    if (e.aim <= 0) {
      var dx = e.tx - e.x, dy = e.ty - e.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      var pxv = -uy, pyv = ux, spd = straw ? 5 * T : 4 * T, shift = (e.phase ? 0.65 : 0) * T;
      e.phase ^= 1;
      if (straw) {
        var n = Math.min(20, 2000 - st.shot);
        for (var i = 0; i < n; i++) {
          var off = (i - (n - 1) / 2) * 3.2;
          var ax = e.x + pxv * off, ay = e.y + pyv * off;
          arrows.push({ x: ax, y: ay, vx: ux * spd, vy: uy * spd, mine: false, t: 4, w: 8, age: 0, station: e.station, homing: 1 });
        }
        st.shot += n;
      } else {
        for (var j = -1; j <= 1; j++) {
          var off2 = j * 1.8 * T + shift;
          var ax2 = e.x + pxv * off2, ay2 = e.y + pyv * off2;
          arrows.push({ x: ax2, y: ay2, vx: ux * spd, vy: uy * spd, mine: false, t: 3.2, w: 8, age: 0 });
        }
      }
      e.volley = straw ? 0.12 : (e.abut ? 1.7 : 2.4); snd('bow');
    }
    return;
  }
  e.volley -= dt;
  if (e.volley > 0) return;
  if (!straw && Math.hypot(P.x - e.x, P.y - e.y) < 1.25 * T) { e.volley = 1.0; return; }
  var pInBase = P.x > BASE.c0 * T && P.x < (BASE.c1 + 1) * T && P.y > HUD + BASE.r0 * T && P.y < HUD + (BASE.r1 + 1) * T;
  var rng = e.abut ? 1.5 : 1;
  var near = straw || level.def.special === 'hidden' || (!pInBase && Math.abs(P.x - e.x) < 4 * T * rng && Math.abs(P.y - e.y) < 5 * T * rng);
  e.tx = near ? P.x : lordX; e.ty = near ? P.y : lordY;
  e.dir = Math.abs(e.tx - e.x) > Math.abs(e.ty - e.y) ? (e.tx > e.x ? 3 : 2) : (e.ty > e.y ? 1 : 0);
  e.aim = straw ? 0.22 : 0.78;
}

/* ---------------------------------------------------------------- 繪製 */
/* 圖集行/格號：4 格一行＝[正面, 背面, 朝左, 朝右]；遊戲 dir＝[上,下,左,右] */
/* 原畫 v2 的格子語義：行＝朝向（0 正面／1 背面／2 朝右／3 朝左），列＝動作幀。
   遊戲 dir＝[上,下,左,右]，朝上＝背對鏡頭。 */
var DIRROW = [1, 0, 3, 2];
var ESHEET = { inf: 'e_inf', arc: 'e_arc', cav: 'e_cav', gen: 'e_gen' };
/* 武將→原畫。馬超使用已確認的紅披風新版；馬謖借用黃蓋、魏延借用關興，
   名字與數值仍分開，避免把借用形象誤當成同一角色。 */
var HSHEET = { '張飛': 'h_fei', '關羽': 'h_guan', '趙雲': 'h_zhao', '馬超': 'h_machao_v2', '黃忠': 'h_huangzhong',
  '黃蓋': 'h_huanggai', '姜維': 'h_jiangwei', '關興': 'h_guanxing', '諸葛亮': 'h_zhugeliang', '阿斗': 'h_adou', '呂布': 'h_lubu',
  '馬謖': 'h_huanggai', '魏延': 'h_guanxing' };
var EBOX = { inf: 21, arc: 21, cav: 38, gen: 34 };   /* 顯示高（邏輯 px）：無馬兵種小一號、騎馬兵種大一號（11-24 他定）；碰撞 w 在 ET 裏不動 */
var HBOX = 28;
/* HUD 那塊面板不透明：精靈頂邊越進去多少就少畫多少。騎兵顯示高 34、腳底在 y+11，
   站在第 0 行時頭頂 15 邏輯 px 被蓋掉，屏上讀成一匹"沒騎手的馬"（截圖逐張看過才現形）。
   只把**畫出來的**位置往下挪，邏輯座標一格不動——判定／行軍／勝率都不受影響；
   試過把出生行整體下移一行，那是幾何改動，實測虎牢關 5/12→1/12，所以不走那條路。 */
/* 可視上沿＝鏡頭頂（cam.y）：世界比屏大，越界要按鏡頭算，HUD 歸 HUD、戰場歸戰場。
   ⚠只在鏡頭貼世界頂（cam.y==HUD，視口上沿就是 HUD 面板下沿）時才許往下挪。
   鏡頭一旦滾進世界內部，"頭超出視口上沿"的兵本來就該被 clip 掉；照舊往下挪等於把它釘死在
   屏幕頂邊（畫出來的 y 恆等於 cam.y+12，與它自己的世界 y 無關）——鏡頭一動整排兵跟着屏幕走，
   這就是他 11-24 報的"移動自己還是會拖拽對方"（實測涿郡一幀 14 只有 9 只被釘在屏頂一條線上）。 */
function topClamp(foot, h) {
  if (cam.y > HUD + 1) return 0;
  var d = cam.y + 1 - (foot - h);
  return d > 0 ? d : 0;
}
var CHESTROW = { xb: 0, sh: 1, nd: 2, xt: 3 };
var LORDROW = { '劉備': 0, '袁紹': 1, '阿斗': 2, '諸葛亮': 3, '陶謙與百姓': 0, '曹操中軍': 0,
  '劉備與百姓': 0, '關平與殘部': 0, '蜀軍伏兵': 0, '諸葛亮與百姓': 3 };
function hash2(c, r) { var h = (c * 73856093) ^ (r * 19349663); h ^= h >> 13; return Math.abs(h) & 255; }
/* 腳下硬邊投影（不用模糊）：兩行收窄，別畫成一塊木板 */
function shadow(x, y, w) {
  /* 三行階梯的半透接觸影（不用 ctx.ellipse：無頭校驗腳本的畫布樁沒這個方法，
     而且像素畫本來就該是階梯邊）。原來兩行等寬硬邊木色方塊，兵一擠（尤其踩在城牆上）
     就被讀成地上鋪的木板；現在只讓土色變暗，收腰的形狀不再像獨立物件。 */
  ctx.save();
  ctx.globalAlpha = .3;
  var n = Math.max(2, w - 4);
  rect(x - n / 2, y, n, 1, '#3a2a16');
  rect(x - w / 2, y + 1, w, 1, '#3a2a16');
  rect(x - n / 2, y + 2, n, 1, '#2c1f10');
  ctx.restore();
}
/* 一格原畫＝一個動作幀：走＝0/1 交替，蓄力＝2，落刀＝3。
   舊版每向只有一格，只能靠整體抬 1px 假裝走路，這就是"人物動作生硬"的根因。 */
function unit(sheet, dir, x, foot, h, frame, opts) {
  var o = opts || {};
  /* 朝左＝拿"朝右"那行水平鏡像（11-24 他定"地圖兵必須與首屏人物 1:1"）。
     原畫每張表的第 4 行根本是另一個人：e_inf 第 4 行是白袍＋另一杆槍（前三行全是黃巾褐衣），
     e_cav 第 4 行末格馬還立起來了。鏡像既保證左右是同一個人，也不必重畫整張表。 */
  var row = DIRROW[dir], fl = !!o.flip;
  if (dir === 2) { row = 2; fl = true; }
  var idx = row * 4 + ((frame + animOff) & 3);
  if (!PX.has(sheet, idx)) return false;
  /* 受擊＝先照常畫本體、再疊一層半透奶白剪影。只畫剪影的話整個人變成一塊白板，
     四肢和兵器全丟了，反而"看不清對方有沒有被打到"。 */
  PX.draw(ctx, sheet, idx, x, foot, h, { flip: fl });
  if (o.flash) PX.draw(ctx, sheet, idx, x, foot, h, { flip: fl, flash: true });
  return true;
}
function drawHeroUnit(name, dir, x, foot, h, frame) {
  if (name === '劉備' && PX.has('npc', (frame + animOff) & 3)) {
    return PX.draw(ctx, 'npc', (frame + animOff) & 3, x, foot, h, { flip: dir === 2 });
  }
  return unit(HSHEET[name] || 'h_fei', dir, x, foot, h, frame);
}
/* 手部砍殺弧：沿朝向掃過 ±0.75 弧度，量化成 5 枚像素塊拖尾（不旋轉、不抗鋸齒） */
function slash(x, y, dir, prog, rad, thrust) {
  var v = DIRV[dir], i;
  if (thrust) {   // 槍刺＝一條前頂的白尖（兩像素，不再是一坨三像素方塊）
    var r = rad * Math.sin(prog * Math.PI);
    rect(x + v.x * r - 1, y + v.y * r - 1, 2, 2, C.white);
    rect(x + v.x * r * 0.55 - 1, y + v.y * r * 0.55 - 1, 1, 1, '#cfcfcf');
    return;
  }
  var base = Math.atan2(v.y, v.x), cur = base + (prog - 0.5) * 1.5;
  /* 18 段、每段退 0.045 弧度：9 段時相鄰兩點在弧上隔 19×0.085≈1.6 邏輯 px，而筆寬只有 1~2 px，
     放大 5.4 倍後就是"一串斷開的白點"——用戶那句"線條太粗糙"量的正是這條弧。
     加密到 0.85 px 一步，方塊首尾相接，讀成"一刀掃過的白痕"。刀頭仍 2 px、拖尾 1 px。 */
  for (i = 0; i < 18; i++) {
    var a = cur - i * 0.045, rr = rad * (1 - i * 0.015), bw = i < 4 ? 2 : 1;
    rect(x + Math.cos(a) * rr - bw / 2, y + Math.sin(a) * rr - bw / 2, bw, bw, i === 0 ? C.white : (i < 8 ? '#e6e2d6' : '#9a9488'));
  }
}
/* 邁步時的腳下塵：兩格交替，讀得出"在走" */
function stepDust(x, foot, step, col) {
  rect(x - 4 + step * 7, foot, 3, 1, col || '#b0875c');
  rect(x - 3 + step * 7, foot - 1, 1, 1, col || '#8a6a3a');
}
/* 磚塊：4px 高的磚層＋錯縫豎縫＋上沿高光（照 P2 的磚紋） */
function brickBlock(x, y, w, h, body, hi, lo) {
  rect(x, y, w, h, body); rect(x, y, w, 1, hi); rect(x, y + h - 1, w, 1, lo);
}
/* 大本營那一圈＝城牆（11-24 他定：大本營是城牆圍住，房屋在牆外空地上，不再用房子當院牆）。
   俯視一格城牆＝青灰磚石＋錯縫砌法；sideOf 記着這一格朝哪一面，垛口齒畫在朝外那側；
   耐久掉檔（和 1104 行 drawHouse 同一套 f/tier 換算）出現裂縫，塌了歸 RUBBLE＝磚礫堆。 */
function drawWallTile(c, r, x, y) {
  var i, h = hash2(c, r);
  rect(x, y, T, T, '#8d8a7d');
  rect(x, y, T, 1, '#b8b4a6'); rect(x, y + T - 1, T, 1, '#5c584e');
  for (i = 0; i < 4; i++) {
    var by = y + 1 + i * 4;
    rect(x, by + 3, T, 1, '#6f6b60');
    var off = (i % 2) ? 4 : 9;
    rect(x + off, by, 1, 3, '#6f6b60');
    rect(x + (off + 6) % T, by, 1, 3, '#6f6b60');
  }
  var s = sideOf[r][c];
  if (s) {
    for (i = 0; i < 3; i++) {
      if (s === 'N' || s === 'S') {
        var mx = x + 1 + i * 5, my = s === 'N' ? y : y + T - 3;
        rect(mx, my, 3, 3, '#a5a193'); rect(mx, my, 3, 1, '#c9c5b6');
      } else {
        var my2 = y + 1 + i * 5, mx2 = s === 'W' ? x : x + T - 3;
        rect(mx2, my2, 3, 3, '#a5a193');
        if (s === 'W') rect(mx2, my2, 1, 3, '#c9c5b6'); else rect(mx2 + 2, my2, 1, 3, '#c9c5b6');
      }
    }
    var f = Math.max(0, wall[s]) / wallMax, tier = f <= 0 ? 3 : f > .66 ? 0 : f > .33 ? 1 : 2;
    if (tier >= 1) { rect(x + 4 + (h & 3), y + 5, 1, 4, '#4a463e'); rect(x + 9, y + 9 + (h & 1), 1, 3, '#4a463e'); }
    if (tier >= 2) { rect(x + 2, y + 11, 2, 1, '#4a463e'); rect(x + 11, y + 3, 2, 1, '#4a463e'); }
    if (tier >= 3) { rect(x + 6, y + 2, 3, 5, '#3a3730'); rect(x + 3, y + 9, 4, 4, '#3a3730'); }
  }
}
/* 破牆後的那一格：一眼能看出"這裏塌了個口"——焦黑大坑＋散磚，與好牆相接的邊留撕扯殘牆。
   之前那版（土底＋幾粒碎磚）在截圖裏跟好牆分不出來，敵兵站進環裏看不出是怎麼進來的。 */
function drawWallRubble(c, r, x, y) {
  var i;
  rect(x, y, T, T, C.dirt);
  rect(x + 2, y + 2, T - 4, T - 4, '#4a463e');
  rect(x + 3, y + 4, T - 6, T - 6, '#35322c');
  rect(x + 5, y + 6, T - 10, T - 10, '#26241f');
  for (i = 0; i < 9; i++) {
    var a = (i * 47 + hash2(c, r) * 13) % (T * 4 - 8), px2, py2, w2, h2;
    if (a < T - 4) { px2 = x + 1 + a; py2 = y; w2 = 3; h2 = 2; }
    else if (a < (T - 4) * 2) { px2 = x + T - 3; py2 = y + 1 + (a - (T - 4)); w2 = 2; h2 = 3; }
    else if (a < (T - 4) * 3) { px2 = x + 1 + (a - (T - 4) * 2); py2 = y + T - 2; w2 = 3; h2 = 2; }
    else { px2 = x; py2 = y + 1 + (a - (T - 4) * 3); w2 = 2; h2 = 3; }
    rect(px2, py2, w2, h2, i % 3 ? '#8d8a7d' : '#6f6b60');
    rect(px2, py2, w2, 1, i % 3 ? '#b8b4a6' : '#a5a193');
  }
  var nb = [[c, r - 1, 0], [c + 1, r, 1], [c, r + 1, 2], [c - 1, r, 3]];
  for (i = 0; i < 4; i++) {
    var nc = nb[i][0], nr = nb[i][1];
    if (nc < 0 || nc >= WCOLS || nr < 0 || nr >= WROWS) continue;
    if (grid[nr][nc] !== WALL) continue;
    var s2 = nb[i][2];
    if (s2 === 0) { rect(x, y, T, 2, '#8d8a7d'); rect(x + 2, y, 3, 3, '#8d8a7d'); rect(x + 9, y, 4, 2, '#8d8a7d'); }
    if (s2 === 2) { rect(x, y + T - 2, T, 2, '#8d8a7d'); rect(x + 4, y + T - 3, 3, 3, '#8d8a7d'); rect(x + 11, y + T - 2, 3, 2, '#8d8a7d'); }
    if (s2 === 3) { rect(x, y, 2, T, '#8d8a7d'); rect(x, y + 3, 3, 3, '#8d8a7d'); rect(x, y + 10, 2, 4, '#8d8a7d'); }
    if (s2 === 1) { rect(x + T - 2, y, 2, T, '#8d8a7d'); rect(x + T - 3, y + 4, 3, 3, '#8d8a7d'); rect(x + T - 2, y + 11, 2, 3, '#8d8a7d'); }
  }
}
function drawTile(c, r, t) {
  var x = c * T, y = HUD + r * T, h = hash2(c, r), i;
  if (t === WATER) {
    var waterFrame = (Math.floor(elapsed * 6) + (h & 3)) & 15;
    if (PX.drawCell(ctx, 'water', waterFrame, x, y, T)) return;
    rect(x, y, T, T, C.water);
    var drift = Math.floor(elapsed * 7 + h) % 12;
    for (i = 0; i < 4; i++) rect(x + ((h + i * 4 + drift) % 13), y + i * 4 + 1, 3, 1, C.water2);
    rect(x, y, T, 1, '#7fc0dc');
    return;
  }
  if (t === EMPTY && level.def.bridge && r === level.def.bridge.r && c >= level.def.bridge.c0 && c <= level.def.bridge.c1) {
    if (PX.drawCell(ctx, 'bridge', h & 15, x, y, T)) return;
    rect(x, y + 2, T, T - 4, '#6b4a26'); rect(x, y + 3, T, 1, '#c9a06a');
    for (i = 0; i < 4; i++) rect(x + 1 + i * 4, y + 3, 1, T - 5, '#8a6a3a');
    rect(x, y + 2, 2, T - 4, '#5c3517'); rect(x + T - 2, y + 2, 2, T - 4, '#5c3517');
    return;
  }
  if (t === EMPTY && level.def.special === 'awakening') {
    rect(x, y, T, T, '#8d7760'); rect(x + 1, y + 1, T - 2, 1, '#b59a78');
    rect(x, y + T - 1, T, 1, '#6f5b45'); rect(x + T - 1, y, 1, T, '#6f5b45');
    return;
  }
  /* 村莊地面（11-24 參考他給的 RPG 村莊圖改版）：草地磚打底（4 變體按格哈希），
     主幹道＝碎石路，點綴小件撒草地。全部純視覺，判定一格不動；
     素材缺＝退回舊的程序化土黃基盤＋撒點。 */
  var grassOK = PX.drawCell(ctx, 'vg', h & 3, x, y, T);
  if (!grassOK) {
    // 土黃基盤：亮頂邊＋砂點＋偶爾一顆石礫（P2 的地面不是純色）
    rect(x, y, T, T, C.dirt);
    rect(x, y, T, 1, '#d3b184');
    for (i = 0; i < 3; i++) {
      var sx = 1 + ((h * (i + 5)) % 13), sy = 2 + ((h * (i + 3)) % 12);
      rect(x + sx, y + sy, 1, 1, i === 2 ? '#b0875c' : C.dirt2);
    }
    if (h % 11 === 0) { rect(x + 4, y + 7, 4, 2, '#b0875c'); rect(x + 5, y + 6, 2, 1, '#dcc296'); }
    /* 空地再撒一層裝飾（不參與判定，只爲破掉大片空土的死板感）：草叢／碎石／車轍。
       位置全部由格子哈希決定，所以每幀畫在同一處、不會閃。 */
    if (t === EMPTY) {
      var d = hash2(c * 3 + 1, r * 5 + 7);
      if (d < 24) {
        var gxp = x + (d % 9) + 3;
        rect(gxp, y + 10, 1, 4, '#4a8f4a'); rect(gxp + 1, y + 9, 1, 3, C.grass);
        rect(gxp + 2, y + 11, 1, 3, '#2c6b33');
      } else if (d < 40) {
        rect(x + (d % 10) + 3, y + (d % 6) + 5, 2, 2, '#9c8258');
        rect(x + (d % 10) + 4, y + (d % 6) + 4, 1, 1, '#8a7350');
      } else if (d < 52) {
        rect(x + 1, y + 12, 14, 1, '#bd9a6e');
      }
    }
  }
  if (t === EMPTY && grassOK) {
    /* 碎石路（vg 第 2 行：4 橫 5 豎 7 十字）只鋪在空地格上；路口與路段不撒小件 */
    var rd = isRoad(c, r);
    if (rd && PX.drawCell(ctx, 'vg', rd, x, y, T)) {
      /* 路面自帶草角，直接整格蓋 */
    } else if (!rd) {
      /* 草地點綴小件（參考圖要素：草垛/木堆/罐/石/花/灌木/木牌/草垛），
         概率與位置全按格哈希，每幀畫在同一處；尺寸 9~14 邏輯 px，敵人踩過無判定 */
      var d2 = hash2(c * 3 + 1, r * 5 + 7);
      if (d2 % 19 === 3) {
        var kind = (d2 >> 3) % 8, sz = 9 + (d2 & 5), prop = [11, 5, 6, 7, 8, 9, 10, 11][kind];
        if (prop === 11) {
          rect(x + T / 2 - 3, y + T - 6, 6, 4, '#5c3517');
          rect(x + T / 2 - 2, y + T - 8, 4, 2, '#5c3517');
        }
        PX.draw(ctx, 'vp', prop, x + T / 2, y + T - 2, sz);
      }
    }
  }
  /* 城牆＝大本營那一圈（11-24 重畫：院牆不再是房子）；RUBBLE 按出身分屋基／磚礫。 */
  if (t === WALL) { drawWallTile(c, r, x, y); return; }
  if (t === RUBBLE && sideOf[r][c]) { drawWallRubble(c, r, x, y); return; }
  if (t === HOUSE || t === RUBBLE) {
    drawHaystack(c, r, x, y, t === RUBBLE ? 3 : -1);
    return;
  }
  /* 障礙＝terr3 俯視平面原畫：四類各佔一行（巖塊／松冠／山脊／拒馬），同類按格子哈希換變體 */
  var oi = t === STONE ? 0 : t === PINE ? 4 : t === MOUNT ? 8 : t === ABAT ? 12 : -1;
  if (oi >= 0 && PX.drawBox(ctx, 'terr3', oi + (h & 3), x + T / 2, y + T, T, T)) return;
  if (t === STONE) {
    rect(x, y, T, T, C.stone2);
    for (var sr = 0; sr < 3; sr++) {
      var sh = sr === 2 ? 6 : 5, sy2 = y + (sr === 0 ? 0 : sr === 1 ? 5 : 10);
      var so = (sr % 2) ? 0 : 5;
      for (var sb = -1; sb < 3; sb++) {
        var bx2 = x + so + sb * 8 - (sr % 2 ? 0 : 0), bw2 = 7;
        if (bx2 < x) { bw2 -= (x - bx2); bx2 = x; }
        if (bx2 + bw2 > x + T) bw2 = x + T - bx2;
        if (bw2 > 0) brickBlock(bx2, sy2, bw2, sh - 1, C.stone, '#bcbcbc', '#767676');
      }
    }
  } else if (t === MOUNT) {
    /* 山岩：底座＋兩塊錯落的巖體，暗面用棋盤抖動而不是漸變 */
    rect(x, y + 10, T, 6, '#6b6252');
    rect(x + 2, y + 4, 11, 8, C.stone);
    rect(x + 6, y + 1, 6, 6, C.stone);
    rect(x + 6, y + 1, 4, 1, '#cfcfcf'); rect(x + 3, y + 5, 3, 1, '#bcbcbc');
    for (i = 0; i < 6; i++) rect(x + 3 + (i % 3) * 3 + (i > 2 ? 1 : 0), y + 8 + (i % 2) * 2, 1, 1, C.stone2);
    rect(x + 2, y + 12, 11, 1, '#4a4a4a');
    if (h % 3 === 0) { rect(x + 12, y + 8, 3, 4, C.stone); rect(x + 12, y + 8, 3, 1, '#bcbcbc'); }
  } else if (t === PINE) {
    /* 松樹：樹幹＋三層針葉，葉尖一顆亮色；同排哈希錯開高低 */
    var ph2 = h % 4 === 0 ? 0 : 1;
    rect(x + 7, y + 11, 2, 5, '#5c3517');
    rect(x + 3, y + 8 + ph2, 10, 3, '#2c6b33');
    rect(x + 4, y + 5 + ph2, 8, 3, C.grass);
    rect(x + 5, y + 2 + ph2, 6, 3, '#2c6b33');
    rect(x + 6, y + 1 + ph2, 4, 1, C.grass);
    rect(x + 7, y + 0 + ph2, 2, 1, '#7fbf7f');
    rect(x + 4, y + 6 + ph2, 1, 1, '#7fbf7f'); rect(x + 10, y + 9 + ph2, 1, 1, '#7fbf7f');
    for (i = 0; i < 3; i++) rect(x + 4 + i * 3, y + 10 + ph2, 1, 1, '#1f4f26');
  } else if (t === ABAT) {
    /* 拒馬：交叉木＋鐵尖。斜線用 1px 階梯畫（像素畫不旋轉、不抗鋸齒） */
    rect(x + 2, y + 12, 12, 2, '#6b4a26');
    for (i = 0; i < 8; i++) {
      rect(x + 2 + i, y + 12 - i, 2, 2, '#8a6a3a');
      rect(x + 12 - i, y + 12 - i, 2, 2, '#a5824f');
    }
    rect(x + 4, y + 4, 2, 2, C.stone); rect(x + 10, y + 4, 2, 2, C.stone);   // 鐵尖
    rect(x + 7, y + 7, 2, 3, '#5c3517');                                     // 中栓
  } else if (t === ABUT) {
    /* 墩臺（潼關起）：土檯＋垛口＋木梯。弓手站上去射程×1.5，所以必須一眼讀得出「高」——
       亮頂面、暗底座、垛口一排小方塊，右側哈希決定是否插一面小旗。terr3 原畫沒有這一類，
       所以走程序畫法（和 STONE/MOUNT 的兜底同一套路）。 */
    rect(x + 1, y + 7, 14, 9, '#7a6647');
    rect(x + 1, y + 7, 14, 1, '#b59a6a');
    rect(x + 1, y + 15, 14, 1, '#4a3f2a');
    for (i = 0; i < 4; i++) { rect(x + 1 + i * 4, y + 4, 3, 3, '#9c865c'); rect(x + 1 + i * 4, y + 4, 3, 1, '#c9ae7e'); }
    for (i = 0; i < 3; i++) rect(x + 10, y + 9 + i * 2, 4, 1, '#a5824f');   // 梯級
    rect(x + 10, y + 8, 1, 7, '#6b4a26'); rect(x + 13, y + 8, 1, 7, '#6b4a26');
    if (h % 2) { rect(x + 2, y + 1, 1, 5, '#5c3517'); rect(x + 3, y + 1, 4, 3, '#b8433a'); rect(x + 3, y + 1, 4, 1, '#d96a52'); }
  } else if (t === BURN) {
    /* 火柵：16 幀精緻火焰原畫；素材缺失才回退程序化火苗。 */
    rect(x + 1, y + 12, 14, 4, '#3a2a1a');
    rect(x + 1, y + 14, 14, 2, '#241a10');
    var fireFrame = (Math.floor(elapsed * 12) + (h & 3)) & 15;
    if (!PX.drawCell(ctx, 'fire', fireFrame, x, y, T)) {
      var fk = Math.floor(elapsed * 8) & 1;
      for (i = 0; i < 4; i++) {
        var fx2 = x + 2 + i * 3 + (fk ? 1 : 0), fh = 6 + ((i + fk) % 3) * 2;
        rect(fx2, y + 13 - fh, 2, fh, '#c9402a');
        rect(fx2, y + 13 - fh + 2, 2, fh - 3, '#e88a2a');
        rect(fx2, y + 13 - fh + 4, 2, fh - 5, '#f7d24a');
      }
    }
  }
}
/* 場外障礙＝草堆（11-25 他定：水井中間透明，換草堆）。仍佔一格、仍可被砸壞；
   hdmg 0/1/2/3 ＝ 完好／草繩鬆動／草堆破損／散成草稈。 */
function drawHaystack(c, r, x, y, force) {
  var dmg = hdmg[hkey(c, r)] || 0, tier = force;
  if (tier < 0) tier = dmg <= 0 ? 0 : dmg < .45 ? 1 : dmg < .8 ? 2 : 3;
  var hh = hash2(c * 7 + 3, r * 13 + 5);
  if (tier < 3) {
    /* 先墊實心草堆輪廓：原畫草稈之間有 alpha 縫，直接蓋會把棋盤格/草地透出來。 */
    rect(x + 4, y + 1, 8, 2, '#5c3517'); rect(x + 2, y + 3, 12, 3, '#5c3517');
    rect(x + 1, y + 6, 14, 6, '#5c3517'); rect(x + 3, y + 12, 10, 2, '#5c3517');
    PX.draw(ctx, 'vp', 11, x + T / 2, y + T - 1, 16);
    if (tier === 1) {
      rect(x + 3, y + 8, 1, 4, '#3a2a1a'); rect(x + 4, y + 11, 4, 1, '#3a2a1a');
    } else if (tier === 2) {
      rect(x + 2, y + 6, 1, 6, '#3a2a1a'); rect(x + 3, y + 11, 4, 1, '#3a2a1a');
      rect(x + 10, y + 2, 1, 7, '#3a2a1a'); rect(x + 7, y + 7, 4, 1, '#3a2a1a');
    }
    return;
  }
  /* 已拆：散草稈＋斷繩，不再畫屋頂或水井。 */
  for (var i = 0; i < 7; i++) {
    var sx = x + 2 + (hh * (i + 3) % 11), sy = y + 8 + (i * 3 % 6);
    rect(sx, sy, 4, 1, i & 1 ? '#c79a4a' : '#8a5f38');
    rect(sx + 1, sy + 1, 2, 1, '#5c3517');
  }
}
function drawBoatDeck(c, r) {
  var x = c * T, y = HUD + r * T;
  if (PX.drawBox(ctx, 'deck', 0, x + T / 2, y + T, T, T)) return;
  var i;
  rect(x + 1, y + 4, T - 2, 10, '#3a2414'); rect(x + 2, y + 3, T - 4, 9, '#8a5f38');
  for (i = 0; i < 4; i++) rect(x + 3 + i * 3, y + 4, 1, 7, '#c99a5a');
  rect(x + 3, y + 3, T - 6, 1, '#e0b877'); rect(x + 1, y + 12, T - 2, 2, '#5c3517');
  rect(x + 6, y + 1, 1, 5, '#5c3517'); rect(x + 7, y + 1, 5, 3, '#b8433a');
}
function drawStrawMarkers() {
  if (level.def.special !== 'straw') return;
  var hx = cx(SPAWN.c), hy = HUD + SPAWN.r * T + T / 2;
  rect(hx - 12, hy + 5, 24, 5, '#5c3517'); rect(hx - 10, hy + 4, 20, 3, '#c99a5a');
  txt('回營繳箭', hx, hy - 14, 5, C.gold, 'center');
  for (var i = 0; i < level.strawStations.length; i++) {
    var st = level.strawStations[i], x = cx(st.c), y = HUD + st.r * T + T / 2;
    var active = i === level.strawI && st.active, ready = i === level.strawI && st.collected >= 2000;
    var col = st.done ? '#4a5568' : active || ready ? C.gold : '#7a8aa0';
    rect(x - 6, y + 3, 12, 4, '#5c3517'); rect(x - 5, y + 2, 10, 3, '#a5824f');
    rect(x + 4, y - 12, 1, 15, '#5c3517'); rect(x + 5, y - 12, 7, 5, col);
    txt((st.done ? '已繳' : '借箭點 ' + (i + 1)), x, y - 22, 5, col, 'center');
    if (!st.done) txt(st.collected + '/2000', x, y + 10, 4, col, 'center');
    if (active) {
      ctx.globalAlpha = .25 + Math.sin(elapsed * 6) * .1;
      rect(x - 14, y - 14, 28, 28, C.gold); ctx.globalAlpha = 1;
    }
  }
}
function drawSwordMarker() {
  var D = level.def; if (D.special !== 'awakening' || !D.sword || level.swordTaken) return;
  var x = cx(D.sword[0]), y = HUD + D.sword[1] * T + T / 2, pulse = Math.floor(elapsed * 4) & 1;
  rect(x - 8, y + 2, 16, 4, '#5c5144'); rect(x - 6, y, 12, 3, '#9c865c');
  ctx.globalAlpha = 0.28 + pulse * 0.18; rect(x - 10, y - 15, 20, 22, C.gold); ctx.globalAlpha = 1;
  rect(x - 1, y - 15, 3, 14, '#eef1f4'); rect(x, y - 17, 1, 3, '#fff8d8');
  rect(x - 4, y - 3, 9, 2, C.gold); rect(x - 1, y - 1, 3, 5, '#8a5f38');
  txt('七星寶劍', x, y - 25, 5, C.gold, 'center');
}
function drawDynamicFires() {
  if (!level.def.denseFire) return;
  var fk = Math.floor(elapsed * 12) & 15;
  for (var i = 0; i < fires.length; i++) {
    var f = fires[i]; if (!f.water) continue;
    var x = f.c * T, y = HUD + f.r * T;
    if (!PX.drawCell(ctx, 'fire', (fk + f.c * 3 + f.r) & 15, x - 2, y - 3, T + 4)) {
      var blink = Math.floor(elapsed * 9) & 1;
      for (var j = 0; j < 3; j++) {
        var fx = x + 3 + j * 4 + (blink ? 1 : 0), fh = 5 + ((j + blink) % 3) * 2;
        rect(fx, y + 13 - fh, 2, fh, '#c9402a'); rect(fx, y + 12 - fh, 2, fh - 2, '#e88a2a');
        rect(fx, y + 10 - fh, 2, Math.max(1, fh - 4), '#f7d24a');
      }
    }
  }
}
function protectLabel() {
  if (!level.def.noProtect) return '保護 ' + level.def.protect;
  if (level.def.special === 'empty') return '一人進城';
  return P && P.awakened ? '持劍反殺' : '城內尋劍';
}
function protectionTargetPos() {
  var tx = cx(LORD.c), ty = HUD + BASE.r1 * T + T / 2;
  if (level.def.special === 'empty') { tx = cx(BASE.c1 - 1); ty = HUD + (BASE.r0 + 1) * T + T / 2; }
  if (level.def.special === 'awakening') { tx = cx(BASE.c0 + 1); ty = HUD + (BASE.r0 + 1) * T + T / 2; }
  return { x: tx, y: ty };
}
function drawBase() {
  drawGate(cx(LORD.c) - T / 2, HUD + BASE.r1 * T);
  if (!level.def.noProtect) {
    var pos = protectionTargetPos();
    drawProtectionTarget(pos.x, pos.y);
  }
  drawCitySign();
}
/* 城池名稱直接掛在大本營商門外側上方：玩家一眼知道"我守的是哪座城"，
   不用把 HUD 那塊匾和場上的院子對來對去。位置跟鏡頭走（世界層），壓住屋脊那一行。 */
function drawRuinSmoke(x, base, h, seed) {
  var t = elapsed * 0.65 + seed * 0.41;
  for (var i = 0; i < 3; i++) {
    var phase = (t + i / 3) % 1;
    var rise = phase * 18;
    var alpha = Math.sin(Math.PI * phase) * 0.28;
    var sc = 1 + phase;
    var sx = x + Math.sin(phase * Math.PI * 2 + i) * (3 + phase * 4);
    var sy = base - h - 2 - rise;
    var blocks = [[-2, 0, 5, 3], [0, -2, 4, 5], [3, -1, 4, 4], [-1, 2, 6, 2]];
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = '#7f8794';
    for (var b = 0; b < blocks.length; b++) {
      var q = blocks[b];
      ctx.fillRect(Math.round(sx + q[0] * sc), Math.round(sy + q[1] * sc), Math.max(1, Math.round(q[2] * sc)), Math.max(1, Math.round(q[3] * sc)));
    }
    ctx.restore();
  }
}
function drawHiddenGates() {
  if (level.def.special !== 'hidden') return;
  var gh = 34;
  for (var i = level.gates.length - 1; i >= 0; i--) {
    var g = level.gates[i], x = cx(g.c), base = HUD + (g.r + 1) * T + 2;
    shadow(x, base + 1, 38);
    if (!g.broken) {
      var drew = PX.draw(ctx, 'gate' + i, 0, x, base, gh, { flash: g.flash > 0 });
      if (!drew) {
        rect(x - 17, base - 25, 34, 25, '#69717b'); rect(x - 17, base - 25, 34, 3, '#9aa3ad');
        rect(x - 20, base - 31, 40, 7, '#283b55'); rect(x - 23, base - 28, 46, 3, '#3f5878');
        rect(x - 5, base - 13, 10, 13, '#241608'); rect(x - 3, base - 11, 6, 11, '#5c3517');
      }
      var w = Math.max(34, 6 * g.name.length + 10), py = base - gh - 11;
      rect(x - w / 2 - 1, py - 1, w + 2, 11, '#0d0f14');
      rect(x - w / 2, py, w, 9, '#5c3517'); rect(x - w / 2 + 1, py + 1, w - 2, 7, '#c9a06a');
      txt((i + 1) + '・' + g.name, x, py + 1, 5, '#2a1a0a', 'center');
      rect(x - 12, py + 10, 24, 2, '#232a36'); rect(x - 12, py + 10, 24 * Math.max(0, g.hp / g.max), 2, C.gold);
      if (g.hp <= 4) { rect(x - 2, base - 25, 1, 6, '#241608'); rect(x - 2, base - 21, 5, 1, '#241608'); }
      if (g.hp <= 2) { rect(x + 5, base - 18, 1, 5, '#241608'); rect(x + 1, base - 15, 5, 1, '#241608'); }
    } else {
      var rh = 16;
      var ruinDrew = PX.drawBox(ctx, 'gateRuin', 0, x, base, 36, 16, {});
      if (!ruinDrew) {
        rect(x - 18, base - 8, 36, 9, '#3f4650'); rect(x - 16, base - 7, 32, 2, '#69717b');
        rect(x - 14, base - 5, 7, 4, '#7b838c'); rect(x - 3, base - 6, 8, 5, '#59616b'); rect(x + 8, base - 4, 6, 3, '#7b838c');
        rect(x - 10, base - 12, 4, 9, '#5c3517'); rect(x + 7, base - 10, 4, 7, '#5c3517');
        rect(x - 8, base - 14, 17, 3, '#7e2a20');
      }
      drawRuinSmoke(x, base, rh, i);
      txt(g.name + ' 已破', x, base - 23, 5, '#9aa3ad', 'center');
    }
  }
}
function drawCitySign() {
  var city = level.def.cityName || level.def.name;
  var w = 3 + 6 * city.length;
  var x = cx(LORD.c), y = Math.max(HUD + 1, HUD + BASE.r0 * T - 10);
  rect(x - w / 2 - 1, y - 1, w + 2, 11, '#0d0f14');
  rect(x - w / 2, y, w, 9, '#5c3517');
  rect(x - w / 2 + 1, y + 1, w - 2, 7, '#c9a06a');
  rect(x - w / 2 + 1, y + 1, w - 2, 1, '#e0c46a');
  txt(city, x, y + 1, 7, '#2a1a0a', 'center');
}
/* 門樓＝俯視的一枚紅瓦屋頂壓在南面那一格屋舍上（和屋舍同一套平面畫法）；
   那一面塌了就不蓋，露出塌平的屋基。 */
function drawGate(x, y) {
  if (wall.S <= 0) return;
  rect(x + 1, y + 2, T - 2, T - 4, '#7e2a20');
  rect(x + 1, y + 2, T - 2, 1, '#c4583f');
  rect(x + 1, y + T - 3, T - 2, 1, '#4e1a14');
  rect(x + T / 2 - 1, y + 2, 2, T - 4, '#a8432f');            /* 正脊 */
  for (var i = 0; i < 3; i++) rect(x + 3 + i * 4, y + 4, 1, T - 8, '#63201a');   /* 瓦壟：1 px，不畫成條紋布 */
  rect(x + T / 2 - 3, y + T - 3, 6, 2, '#241608');            /* 門洞在朝外那一側 */
  rect(x + T / 2 - 3, y + T - 3, 6, 1, '#3e2a12');
}
function lordArt(name) {
  var idle = Math.floor(elapsed * 1.5) % 4;
  if (name === '周瑜') return { sheet: 'npc_zhouyu', idx: 0, h: 26 };
  if (name === '阿斗' && level.def.id === 'changban') return { sheet: 'npc', idx: 8, h: 18 };
  var extraRow = { '盧植': 0, '陶謙': 4, '曹操': 8, '孫權': 12 }[name];
  if (extraRow !== undefined) return { sheet: 'npc_extra', idx: extraRow, h: 26 };
  if (name === '關平') return { sheet: 'npc_guanping', idx: 0, h: 26 };
  if (name === '法正' || name === '王甫') return { sheet: 'npc_fazheng', idx: 0, h: 26 };
  if (HSHEET[name]) return { sheet: HSHEET[name], idx: idle, h: 26 };
  var row = LORDROW[name];
  if (row !== undefined) return { sheet: 'npc', idx: row * 4 + idle, h: name === '阿斗' ? 18 : 26 };
  return null;
}
function drawLord(x, y) {
  var name = level.def.protect;
  shadow(x, y, 14);
  var art = lordArt(name);
  if (art && PX.draw(ctx, art.sheet, art.idx, x, y, art.h)) return;
  if (name === '阿斗') { drawCradle(x, y); return; }   /* 素材沒到位時的兜底：程序化搖籃 */
  var robe = { '劉備': C.cream, '袁紹': '#8fa0d0', '阿斗': C.gold, '黃蓋': C.darkred, '關平': '#2f7d4f', '曹操': '#4a4a5a', '司馬懿': C.purple, '諸葛亮': C.cream }[name] || C.cream;
  rect(x - 5, y - 2, 10, 11, robe);
  rect(x - 3, y - 7, 6, 6, C.skin);
  rect(x - 4, y - 8, 8, 2, C.ink);
  rect(x - 5, y + 8, 10, 1, C.ink);
}
function drawProtectionTarget(x, y) {
  var name = level.def.protect, i;
  shadow(x, y + 2, 18);
  if (name.indexOf('旗') >= 0 || name === '劍閣關隘') {
    var flagRow = name === '諸侯帥旗' ? 1 : 0, flagIdle = Math.floor(elapsed * 1.5) % 4;
    if (!PX.draw(ctx, 'npc', flagRow * 4 + flagIdle, x, y, 26)) drawLord(x, y);
    rect(x + 9, y - 25, 2, 26, '#5c3517'); rect(x + 10, y - 24, 11, 7, C.darkred);
    rect(x + 10, y - 24, 11, 1, '#e06a52'); rect(x + 18, y - 20, 3, 3, C.gold);
  } else if (name.indexOf('糧') >= 0) {
    rect(x - 10, y - 9, 20, 8, '#6b4a26'); rect(x - 8, y - 12, 16, 4, '#c99a5a');
    rect(x - 6, y - 16, 12, 5, '#d8b86a'); rect(x - 4, y - 18, 8, 3, '#f0d88a');
    for (i = 0; i < 4; i++) { rect(x - 10 + i * 2, y - 1, 2, 2, '#3a2414'); rect(x + 4 + i * 2, y - 1, 2, 2, '#3a2414'); }
    rect(x - 13, y - 5, 3, 2, '#5c3517');
  } else if (name.indexOf('戰船') >= 0 || name === '草船') {
    rect(x - 13, y - 5, 26, 8, '#3a2414'); rect(x - 11, y - 8, 22, 7, '#8a5f38');
    rect(x - 9, y - 7, 18, 1, '#d0a464'); rect(x - 1, y - 23, 2, 16, '#5c3517');
    rect(x + 1, y - 22, 10, 8, '#b8433a'); rect(x + 1, y - 22, 10, 1, '#e06a52');
    rect(x - 11, y + 3, 22, 1, C.water2);
  } else if (name === '荊州城') {
    rect(x - 11, y - 15, 22, 15, '#8d8a7d'); rect(x - 12, y - 18, 24, 4, '#5c584e');
    rect(x - 4, y - 10, 8, 10, '#241608'); rect(x - 2, y - 12, 4, 3, C.gold);
  } else if (name === '七星寶劍') {
    rect(x - 1, y - 22, 3, 19, '#eef1f4'); rect(x, y - 24, 1, 3, '#fff8d8');
    rect(x - 5, y - 5, 11, 2, C.gold); rect(x - 1, y - 3, 3, 6, '#8a5f38');
  } else {
    drawLord(x, y);
  }
}
function drawProtectionLabel() {
  if (level.def.noProtect) return;
  var name = level.def.protect, pos = protectionTargetPos();
  var lw = Math.min(W - 8, 5 + name.length * 5), ly = (level.def.special === 'empty' || level.def.special === 'awakening') ? pos.y + 13 : pos.y - 34;
  rect(pos.x - lw / 2 - 1, ly - 1, lw + 2, 10, '#0d0f14'); rect(pos.x - lw / 2, ly, lw, 8, '#3a2a1a');
  rect(pos.x - lw / 2, ly, lw, 1, C.gold); txt(name, pos.x, ly + 1, 5, C.cream, 'center');
}
/* 阿斗＝木籃＋襁褓＋小臉：這關守的就是個嬰兒，必須一眼看懂在守什麼 */
function drawCradle(x, y) {
  rect(x - 9, y - 8, 18, 8, '#8a6a3a');
  rect(x - 9, y - 8, 18, 1, '#c9a06a');
  rect(x - 9, y - 2, 18, 1, '#5c3517');
  for (var i = 0; i < 4; i++) rect(x - 7 + i * 4, y - 7, 1, 5, '#6f5230');
  rect(x - 5, y - 13, 10, 6, C.cream);
  rect(x - 5, y - 13, 10, 1, '#fffaf0');
  rect(x - 3, y - 11, 4, 3, C.skin);
  rect(x - 3, y - 13, 4, 2, C.darkred);
}
/* 起手＝原畫第 3 列（舉兵過頂），落刀＝第 4 列（橫掃到位），平時＝第 1/2 列交替邁步 */
function playerFrame() {
  return P.swing > 0.08 ? 2 : (P.swing > 0 ? 3 : Math.floor(P.wt * 4) & 1);
}
/* 金鐘罩：一枚小盾牌圍繞人物轉圈，不再畫環形邊框；後半圈畫在人物後，近側畫在人物前。 */
function drawOrbitShield(x, y, a) {
  var sx = x + Math.cos(a) * 22, sy = y + Math.sin(a) * 24;
  var fade = Math.max(0.35, (Math.sin(a) + 1) * 0.5);
  ctx.globalAlpha = fade;
  if (!PX.draw(ctx, 'shield', 0, sx, sy + 7, 16)) {
    /* 素材缺失兜底：金邊小盾。 */
    rect(sx - 5, sy - 6, 10, 2, C.gold); rect(sx - 6, sy - 4, 12, 7, C.gold);
    rect(sx - 4, sy - 3, 8, 7, '#263b5e'); rect(sx - 2, sy - 3, 4, 6, C.cream);
  }
  ctx.globalAlpha = 1;
}
function drawShieldBack(x, y) {
  if (P.buffs.sh <= 0) return;
  ctx.globalAlpha = 0.08;
  rect(x - 7, y + 8, 14, 3, C.gold);
  ctx.globalAlpha = 1;
  var a = elapsed * 2.4;
  if (Math.sin(a) < 0) drawOrbitShield(x, y, a);
}
function drawShieldFront(x, y) {
  if (P.buffs.sh <= 0) return;
  var a = elapsed * 2.4;
  if (Math.sin(a) >= 0) drawOrbitShield(x, y, a);
  for (var i = 1; i <= 2; i++) {
    var ta = a - i * 0.28;
    ctx.globalAlpha = 0.35 / i;
    rect(x + Math.cos(ta) * 22 - 1, y + Math.sin(ta) * 24 - 1, 2, 2, C.gold);
  }
  ctx.globalAlpha = 1;
}
function drawQinControls() {
  if (!level || level.def.special !== 'empty' || state !== 'play') return;
  var dirs = [2, 3];
  for (var i = 0; i < 2; i++) {
    var b = qinRect(dirs[i]), active = qinHold === dirs[i] || (P.qinT > 0 && P.dir === dirs[i]);
    rect(b.x, b.y, b.w, b.h, '#0d0f14'); rect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, active ? C.gold : '#3a2a1a');
    txt(i ? '右' : '左', b.x + b.w / 2, b.y + 3, 8, active ? C.ink : C.cream, 'center');
    txt('琴', b.x + b.w / 2, b.y + 13, 5, active ? C.ink : C.gold, 'center');
  }
}
function drawHeldSword(x, y, v) {
  if (!P.awakened) return;
  var sx = x + v.x * 10, sy = y + v.y * 10 - 5;
  if (PX.has('sword', 0)) { PX.draw(ctx, 'sword', 0, sx, sy, 24, { flip: v.x < 0 }); return; }
  if (v.y) {
    rect(sx - 1, sy + (v.y < 0 ? -12 : 2), 3, 13, '#eef1f4');
    rect(sx - 3, sy + (v.y < 0 ? 0 : 14), 7, 2, C.gold);
  } else {
    rect(sx + (v.x < 0 ? -12 : 2), sy - 1, 13, 3, '#eef1f4');
    rect(sx + (v.x < 0 ? 0 : 14), sy - 3, 2, 7, C.gold);
  }
}
function drawPlayer() {
  var x = P.x, y = P.y, v = DIRV[P.dir], h = P.h;
  var dyp = topClamp(y + 11, HBOX + 9);
  if (dyp) y += dyp;                       /* 同上：貼 HUD 那一行時只挪畫法、不挪判定，預留頭頂名字 */
  txt(P.hero, x, Math.max(cam.y + 2, y - HBOX - 3), 5, C.gold, 'center');
  if (P.inv > 0 && Math.floor(P.inv * 12) % 2) return;
  // 攻擊氣流（11-24 他定：不要半透明扇區）：三道弧形流光沿攻擊面流動，揮刀時加速變亮＝刀風；
  // 覆蓋角＝實際傷害扇形（P.h.half 全角），氣流讀到哪裏就打到哪裏；全部 rect 量化（無頭畫布樁沒有 arc/ellipse）
  if (state === 'play') {
    var L = Math.round(h.reach * T), a0 = h.half * Math.PI / 180;
    var base = v.y < 0 ? -Math.PI / 2 : v.y > 0 ? Math.PI / 2 : (v.x < 0 ? Math.PI : 0);
    var gust = P.swing > 0 ? 1 : 0;
    var gspd = gust ? 2.6 : 1.3, gal = gust ? 0.72 : 0.55;
    for (var g = 0; g < 3; g++) {
      var R = L * (0.45 + 0.27 * g);
      var ph = (elapsed * gspd + g * 0.61) % 1;
      var back = g % 2 ? 1 : -1;                       // 一道反向流＝湍流，不是車輪
      for (var s2 = 0; s2 < 12; s2++) {
        var tt = ph - s2 * 0.05 * back;
        if (tt < 0 || tt > 1) continue;
        var aa = base + (-a0 + 2 * a0 * tt);
        var aw = Math.max(1, Math.round((1 - s2 / 12) * (gust ? 2.6 : 2.2)));
        ctx.globalAlpha = gal * (1 - s2 / 12);
        rect(Math.round(x + Math.cos(aa) * R - aw / 2), Math.round(y + 5 + Math.sin(aa) * R - aw / 2), aw, aw, s2 === 0 ? C.white : C.cream);
      }
    }
    for (var m = 0; m < 3; m++) {                      // 三粒順風塵：從身前向外飄，讀出"氣往攻擊方向送"
      var mp = (elapsed * 0.55 + m * 0.33) % 1;
      var mr = L * (0.25 + mp * 0.85);
      var ma = base + Math.sin(elapsed * 2.1 + m * 2.4) * a0 * 0.45;
      ctx.globalAlpha = 0.5 * (1 - mp);
      rect(Math.round(x + Math.cos(ma) * mr), Math.round(y + 5 + Math.sin(ma) * mr), 1, 1, C.cream);
    }
    ctx.globalAlpha = 1;
  }
  var stp = Math.floor(P.wt * 4) & 1;
  if (level.def.boat) {
    var boatY = y + 13 + Math.sin(elapsed * 3.2) * 1.2;
    if (level.def.boat === 'deck') PX.drawBox(ctx, 'deck', 0, x, boatY, 36, 24);
    else if (!PX.drawBox(ctx, 'straw_boat', 0, x, boatY, 48, 28)) {
      rect(x - 12, y + 5, 24, 7, '#3a2414'); rect(x - 10, y + 3, 20, 7, '#8a5f38');
      rect(x - 8, y + 4, 16, 1, '#d0a464'); rect(x - 11, y + 11, 22, 2, '#5c3517');
      rect(x - 6, y + 12, 12, 1, C.water2);
    }
  }
  if (P.awakened) {
    var au = Math.floor(elapsed * 8) & 3;
    ctx.globalAlpha = .55;
    for (var ai = 0; ai < 6; ai++) {
      var aa = elapsed * 1.8 + ai * Math.PI / 3, ar = 13 + (ai & 1) * 4;
      rect(x + Math.cos(aa) * ar, y + Math.sin(aa) * ar - 4, 1 + (ai === au ? 1 : 0), 2, C.gold);
    }
    ctx.globalAlpha = 1;
  }
  if (level.def.special === 'empty') {
    var qx = x + v.x * 10, qy = y + v.y * 7;
    rect(qx - 7, qy, 14, 3, '#5c3517'); rect(qx - 6, qy - 2, 12, 2, '#c9a06a');
    for (var qi = 0; qi < 4; qi++) rect(qx - 5 + qi * 3, qy - 1, 1, 1, C.cream);
  }
  shadow(x, y + 11, 13);
  drawShieldBack(x, y);
  if (Math.abs(P.wt) > 0) stepDust(x, y + 11, stp);
  /* 起手＝原畫第 3 列（舉兵過頂），落刀＝第 4 列（橫掃到位），平時＝第 1/2 列交替邁步 */
  var hf = playerFrame();
  if (!drawHeroUnit(P.hero, P.dir, x, y + 11, HBOX, hf)) {
    rect(x - 6, y - 1, 12, 11, h.robe);
    rect(x - 4, y - 7, 8, 7, C.skin);
    rect(x - 5, y - 8, 10, 3, P.dir === 0 ? C.ink : C.darkred);
    if (P.dir === 1) rect(x - 4, y - 6, 8, 2, C.ink);
    rect(x - 4 + stp * 3, y + 10, 3, 2, C.ink);          // 兩幀交替的腳
    rect(x + 1 - stp * 3, y + 10, 3, 2, C.ink);
    var wl = P.swing > 0 ? 17 : 13, ox = v.x * 8, oy = v.y * 8;
    ctx.fillStyle = '#cfcfcf';
    if (v.y) ctx.fillRect(px(x + ox - 1), px(y + (oy < 0 ? -wl : 1)), 2, wl);
    else ctx.fillRect(px(x + (ox < 0 ? -wl : 1)), px(y + oy - 1), wl, 2);
  }
  drawHeldSword(x, y, v);
  if (P.swing > 0) slash(x + v.x * 4, y + v.y * 4, P.dir, 1 - P.swing / 0.16, h.reach * T * 0.8, false);
  drawShieldFront(x, y);
}
/* 每個兵種一套幀語義：步／將＝走 0-1、蓄 2、砍 3；騎＝四幀奔跑、舉槍 3；弓＝搭箭→拉滿→放 0-1-2-3。
   單獨抽出來是爲了讓 __POSE() 能和繪製讀到同一個數——"動作在變"這句話要能用數字自證。 */
function enemyFrame(e) {
  var stp = e.spd ? (Math.floor(e.wt * 4) & 1) : 0;
  if (e.k === 'cav') return e.wind > 0 || (e.strike || 0) > 0 ? 3 : Math.floor(e.wt * 5) % 4;
  if (e.k === 'arc') return e.aim > 0 ? (e.aim > 0.38 ? 2 : 1) : (e.volley < 0.9 ? 2 : e.volley < 1.5 ? 1 : 0);
  return (e.strike || 0) > 0 ? 3 : e.wind > 0 ? 2 : stp;
}
function drawAimLine(e) {
  if (!e.aim || e.aim <= 0) return;
  var dx = e.tx - e.x, dy = e.ty - e.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  ctx.globalAlpha = 0.55 + Math.sin(elapsed * 18) * 0.2;
  for (var d = 8; d < Math.min(L, 90); d += 7) rect(e.x + ux * d - 1, e.y + uy * d - 1, 2, 2, C.red);
  ctx.globalAlpha = 1;
}
function drawBossTell(e) {
  if (!e.tell || e.wind <= 0) return;
  var pulse = 0.55 + Math.sin(elapsed * 20) * 0.25;
  ctx.globalAlpha = pulse;
  if (e.tell === 'charge') {
    var dx = P.x - e.x, dy = P.y - e.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    for (var d = 10; d < Math.min(L, 74); d += 6) rect(e.x + ux * d - 2, e.y + uy * d - 1, 4, 2, C.red);
    rect(P.x - 8, P.y - 8, 16, 1, C.red); rect(P.x - 8, P.y + 7, 16, 1, C.red);
    rect(P.x - 8, P.y - 8, 1, 16, C.red); rect(P.x + 7, P.y - 8, 1, 16, C.red);
  } else {
    var v = DIRV[e.dir];
    for (var k = 0; k < 6; k++) {
      var rr = 12 + k * 4.5, aa = (k - 2.5) * 0.52;
      var bx = e.x + v.x * Math.cos(aa) * rr - v.y * Math.sin(aa) * rr;
      var by = e.y + v.y * Math.cos(aa) * rr + v.x * Math.sin(aa) * rr;
      rect(bx - 2, by - 2, 4, 4, C.red);
    }
  }
  ctx.globalAlpha = 1;
}
function drawEnemy(e) {
  drawAimLine(e); drawBossTell(e);
  var x = e.x, y = e.y, fl = e.hurt > 0, v = DIRV[e.dir], hh = EBOX[e.k];
  var stp = e.spd ? (Math.floor(e.wt * 4) & 1) : 0;
  var foot = y + (e.k === 'cav' ? 11 : 10);
  var dyc = topClamp(foot, EBOX[e.k]);
  if (dyc) { y += dyc; foot += dyc; }
  var fr = enemyFrame(e);
  if (PX.has(ESHEET[e.k], 0)) {
    shadow(x, foot, e.k === 'cav' ? 18 : (e.k === 'gen' ? 14 : 11));
    if (stp) stepDust(x, foot, stp, '#8a6a3a');
    if (unit(ESHEET[e.k], e.dir, x, foot, hh, fr, { flash: fl })) return drawEnemyTail(e, x, y);
  }
  if (e.k === 'inf') {
    rect(x - 5, y - 1, 10, 10, '#c8b28a'); rect(x - 4, y - 7, 8, 6, fl ? C.white : C.skin);
    rect(x - 5, y - 8, 10, 3, C.yellow);
    rect(x - 4 + stp * 3, y + 9, 3, 2, '#5c3517'); rect(x + 1 - stp * 3, y + 9, 3, 2, '#5c3517');
    ctx.fillStyle = '#8a6a3a';
    if (v.y) ctx.fillRect(px(x + v.x * 5 - 1), px(y + (v.y < 0 ? -12 : 2)), 2, 10); else ctx.fillRect(px(x + (v.x < 0 ? -12 : 2)), px(y + v.y * 5 - 1), 10, 2);
  } else if (e.k === 'arc') {
    rect(x - 5, y - 1, 10, 10, C.blue); rect(x - 4, y - 7, 8, 6, fl ? C.white : C.skin);
    rect(x - 5, y - 8, 10, 3, '#2b4f7a');
    ctx.fillStyle = '#d8c07a';
    if (v.x) { ctx.fillRect(px(x + v.x * 7 - 1), px(y - 6), 2, 12); } else { ctx.fillRect(px(x - 6), px(y + v.y * 7 - 1), 12, 2); }
  } else if (e.k === 'cav') {
    rect(x - 7, y + 2, 14, 6, '#7a4a22'); rect(x - 6, y - 4, 8, 7, fl ? C.white : C.red);
    rect(x - 5, y - 9, 6, 5, C.skin); rect(x - 6, y - 10, 8, 2, C.darkred);
    rect(x + 4, y + 1, 4, 4, '#7a4a22');
    rect(x - 6 + stp * 2, y + 8, 2, 4, '#5c3517'); rect(x + 3 - stp * 2, y + 8, 2, 4, '#5c3517');
    ctx.fillStyle = '#cfcfcf';
    if (v.x) ctx.fillRect(px(x + (v.x < 0 ? -16 : 6)), px(y - 2), 10, 2); else ctx.fillRect(px(x - 1), px(y + (v.y < 0 ? -16 : 4)), 2, 12);
  } else {
    rect(x - 8, y - 2, 16, 13, fl ? C.white : C.armor); rect(x - 6, y - 9, 12, 8, fl ? C.white : C.gold);
    rect(x - 2, y - 14, 4, 6, C.red); rect(x - 8, y - 2, 16, 2, C.ink);
    ctx.fillStyle = '#e2e2e2';
    if (v.x) ctx.fillRect(px(x + (v.x < 0 ? -18 : 8)), px(y - 3), 10, 3); else ctx.fillRect(px(x - 1), px(y + (v.y < 0 ? -18 : 5)), 3, 12);
    rect(x + 5, y + 1, 5, 6, C.red); rect(x + 6, y + 2, 3, 4, C.gold);
  }
  if (e.wind > 0) {   // 拉弓/蓄力紅框
    ctx.fillStyle = C.red;
    var l = e.w / 2 + 3;
    rect(x - l, y - l, 4, 1); rect(x - l, y - l, 1, 4);
    rect(x + l - 3, y - l, 4, 1); rect(x + l, y - l, 1, 4);
    rect(x - l, y + l, 4, 1); rect(x - l, y + l - 3, 1, 4);
    rect(x + l - 3, y + l, 4, 1); rect(x + l, y + l - 3, 1, 4);
  }
  drawEnemyTail(e, x, y);
}
function drawEnemyTail(e, x, y) {
  if (e.retreating) txt('退！', x, Math.round(y - EBOX[e.k] * 0.92) - 7, 6, C.gold, 'center');
  if (e.k === 'gen' && e.name) txt(e.name, x, Math.round(y - EBOX.gen * 0.92), 7, C.gold, 'center');
  if (e.hunt > 0) txt('追蹤！', x, Math.round(y - EBOX.gen * 0.92) - 9, 7, C.red, 'center');
}
function drawChest(ch) {
  var x = ch.x, y = ch.y, blink = ch.t < 3 && Math.floor(ch.t * 8) % 2;
  if (blink) return;
  var info = CHESTS[ch.k], f = ch.t / 16;
  shadow(x, y + 10, 10);
  var cs = f > .6 ? 1 : f > .25 ? 0 : 3;   /* 原畫列＝箱子的四種狀態：亮／常／（跳過）／將熄 */
  /* 高 13（11-24 他定：寶箱太大，壓縮）：連弩那格的原畫頂部還翹着一具弩 */
  if (ch.k === 'xt') PX.draw(ctx, 'xt', 0, x, y + 10, 15);
  else if (!PX.draw(ctx, 'props', CHESTROW[ch.k] * 4 + cs, x, y + 10, 13)) {
    rect(x - 7, y - 3, 14, 10, '#7a4a22'); rect(x - 7, y - 3, 14, 3, C.brick2); rect(x - 2, y - 3, 4, 10, C.gold);
    rect(x - 5, y - 13, 10, 8, '#000'); rect(x - 4, y - 12, 8, 6, info.col);
  }
  /* 字牌寬度跟着名字走：固定 26 寬（1.6 格）會把旁邊那格的兵和箱子整塊蓋掉。
     頂到 HUD 就貼着戰場上沿，不許挪到箱子下面——那裏常常正好是另一隻箱子。 */
  var lw = 5 + 6 * info.name.length;
  /* 同 topClamp 那條閘門：只有鏡頭貼在世界頂（視口上沿就是 HUD 面板下沿）才需要貼住，
     鏡頭滾進世界內部後箱子本來就被 clip 掉，字牌跟着走纔是"綁地圖"；照舊貼住＝字牌釘在屏幕頂邊。 */
  var ly = cam.y <= HUD + 1 ? Math.max(cam.y + 2, y - 18) : y - 18;
  rect(x - lw / 2, ly, lw, 9, '#0d0f14');
  rect(x - lw / 2, ly, lw, 1, info.col);              // 顏色放在字牌上沿，字本身一律奶白（深紅字壓黑底看不見）
  txt(info.name, x, ly + 2, 6, C.cream, 'center');
  rect(x - lw / 2 + 2, ly + 10, Math.max(1, (lw - 4) * f), 2, f > .5 ? info.col : f > .25 ? C.gold : C.red);
}
/* 箭（11-24 他定"重畫"）：細木杆＋兩階鋼鏃＋尾羽兩撮。舊版尖後塞灰塊，放大後讀成
   "灰頭子彈"；現在杆 1 px 木色、鏃最前一 px 亮鋼＋後退一 px 鋼青、羽＝垂直方向
   兩點奶油色＋再退兩點的暗紅羽——遠看是一支細箭，不是一根柴。 */
function drawArrow(ar) {
  var LEN = 10, i, horiz = ar.vx !== 0;
  var ux = horiz ? (ar.vx > 0 ? 1 : -1) : 0, uy = horiz ? 0 : (ar.vy > 0 ? 1 : -1);
  var X = Math.round(ar.x), Y = Math.round(ar.y);
  var shaft = ar.mine ? '#caa66e' : '#a8813f';
  var tx = X - ux * (LEN - 1), ty = Y - uy * (LEN - 1);
  for (i = 2; i < LEN; i++) rect(X - ux * i, Y - uy * i, 1, 1, shaft);
  if (ar.fire) {                                   /* 火箭：尾焰兩段、按幀跳，一眼和普通高校生的箭分得開 */
    var fk = Math.floor(Date.now() / 90) & 1;
    rect(tx - ux * 2, ty - uy * 2 + fk, 2, 1, '#e0572a');
    rect(tx - ux * 3, ty - uy * 3 - fk, 1, 2, '#f2b13c');
  }
  if (horiz) { rect(X, Y, 1, 1, '#eef1f4'); rect(X - ux, Y, 1, 1, '#b9c2cc'); }
  else { rect(X, Y, 1, 1, '#eef1f4'); rect(X, Y - uy, 1, 1, '#b9c2cc'); }
  if (horiz) { rect(tx, ty - 1, 1, 1, C.cream); rect(tx, ty + 1, 1, 1, C.cream); rect(tx - ux * 2, ty - 1, 1, 1, '#d8b7b0'); rect(tx - ux * 2, ty + 1, 1, 1, '#d8b7b0'); }
  else { rect(tx - 1, ty, 1, 1, C.cream); rect(tx + 1, ty, 1, 1, C.cream); rect(tx - 1, ty - uy * 2, 1, 1, '#d8b7b0'); rect(tx + 1, ty - uy * 2, 1, 1, '#d8b7b0'); }
}
/* 整屏特效（挨一刀的紅閃／天雷的白閃）是蓋在視口上的，不屬於世界層，
   所以 drawFx 只把它們記下來，由 draw() 在 HUD 之後按屏幕座標畫一次。 */
var fxHurt = null, fxBolt = 0;
function drawFieldFlash() {
  if (fxHurt) {
    ctx.fillStyle = 'rgba(192,57,43,0.35)'; ctx.fillRect(0, HUD, W, ROWS * T);
    txt('-1 命 · ' + fxHurt, W / 2, HUD + 40, 9, C.red, 'center');
    fxHurt = null;
  }
  if (fxBolt) {
    ctx.fillStyle = 'rgba(244,239,226,0.5)'; ctx.fillRect(0, HUD, W, ROWS * T);
    for (var k = 0; k < 6; k++) rect(ri(0, W), HUD, 2, ROWS * T, C.purple);
    fxBolt = 0;
  }
}
function drawFx() {
  for (var i = 0; i < fx.length; i++) {
    var f = fx[i];
    if (f.k === 'smoke') {   // 陣亡灰煙：菱形三行，隨壽命擴大並淡出（三塊錯位方塊會被讀成地上一堆碎石）
      var sp = 1 - f.t / 0.3, sw = 3 + Math.round(sp * 4);
      ctx.globalAlpha = .8 * (f.t / 0.3);
      rect(f.x - sw / 2, f.y - 3, sw, 2, '#c4c4c4');
      rect(f.x - sw / 2 - 1, f.y - 1, sw + 2, 2, '#9a9a9a');
      rect(f.x - sw / 2, f.y + 1, sw, 2, '#6d6d6d');
      ctx.globalAlpha = 1;
    } else if (f.k === 'spark') {
      rect(f.x - 4, f.y - 1, 8, 2, C.white); rect(f.x - 1, f.y - 4, 2, 8, C.white);
      rect(f.x - 4, f.y - 4, 2, 2, C.cream); rect(f.x + 3, f.y + 3, 2, 2, C.cream);
    } else if (f.k === 'block') {   // 擋格：奶白十字＋四角火星
      rect(f.x - 5, f.y - 1, 10, 2, C.cream); rect(f.x - 1, f.y - 5, 2, 10, C.cream);
      rect(f.x - 5, f.y - 5, 2, 2, C.gold); rect(f.x + 4, f.y + 4, 2, 2, C.gold);
    } else if (f.k === 'tick') { rect(f.x - 2, f.y - 2, 4, 4, C.stone2); }
    else if (f.k === 'slash') { slash(f.x, f.y, f.d, 1 - f.t / f.t0, f.r, f.thrust); }
    else if (f.k === 'chips') {
      rect(f.x - 4, f.y + 1, 3, 3, C.brick); rect(f.x + 1, f.y - 3, 2, 2, C.brick2);
      rect(f.x - 1, f.y + 3, 2, 2, C.stone2); rect(f.x + 3, f.y + 1, 3, 2, C.rub);
    } else if (f.k === 'huntrail') {   // BOSS 追蹤紅痕：三行紅塊隨壽命縮小淡出（太細會被當成噪聲）
      var hp2 = f.t / 0.6;
      ctx.globalAlpha = .8 * hp2;
      rect(f.x - 3, f.y - 3, 6, 2, C.red);
      rect(f.x - 2, f.y - 1, 5, 2, '#c0392b');
      rect(f.x - 1, f.y + 1, 3, 1, '#7a1f16');
      ctx.globalAlpha = 1;
    } else if (f.k === 'qin') {
      var qr = 8 + (1 - f.t / 0.55) * 22;
      ctx.globalAlpha = Math.max(0, f.t / 0.55);
      rect(f.x - qr, f.y - qr, 2, qr * 2, C.gold); rect(f.x + qr - 2, f.y - qr, 2, qr * 2, C.gold);
      rect(f.x - qr, f.y - qr, qr * 2, 1, C.gold); rect(f.x - qr, f.y + qr, qr * 2, 1, C.gold);
      ctx.globalAlpha = 1;
    } else if (f.k === 'awaken') {
      var ar = 10 + (1 - f.t / 1.2) * 38;
      ctx.globalAlpha = Math.max(0, f.t / 1.2);
      for (var axi = 0; axi < 8; axi++) {
        var aa = axi * Math.PI / 4; rect(f.x + Math.cos(aa) * ar - 1, f.y + Math.sin(aa) * ar - 1, 3, 3, C.gold);
      }
      ctx.globalAlpha = 1;
    } else if (f.k === 'hurt') { fxHurt = f.s; }
    else if (f.k === 'bolt') { fxBolt = 1; }
    else if (f.k === 'breach') { txt('城牆破了！', f.x, f.y - 20, 9, C.red, 'center'); }
    else if (f.k === 'dmg') {   // 飄走的傷害數字：暗底＋亮字，0.75s 上浮
      ctx.globalAlpha = Math.min(1, f.t / 0.3);
      txt(f.s, f.x + 1, f.y + 1, 7, '#0d0f14', 'center');
      txt(f.s, f.x, f.y, 7, f.col || C.white, 'center');
      ctx.globalAlpha = 1;
    }
    else if (f.k === 'text') { txt(f.s, f.x, f.y, 8, C.cream, 'center'); }
  }
}
function drawHUD() {
  rect(0, 0, W, HUD, C.ink);
  drawMute();
  rect(0, 0, W, 1, '#2a2f3a');
  rect(0, HUD - 2, W, 1, '#3a4250');
  rect(0, HUD - 1, W, 1, '#0d0f14');
  var pw = 46, ph = 15, py = 25, i, q;
  /* ══ 屏幕最頂兩排＝敵情（血條在牌匾之上，用戶點名要的位置）══
     第一排：場上敵人總血量段條＋只數；第二排：將軍在場單獨一條，否則顯示守護目標。 */
  var hp = 0, cnt = 0, boss = null;
  for (i = 0; i < enemies.length; i++) {
    q = enemies[i]; if (q.dead) continue; cnt++; hp += Math.max(0, q.hp);
    if (q.k === 'gen' && (!boss || q.hp > boss.hp)) boss = q;
  }
  level.hpPeak = Math.max(hp, level.hpPeak || 0, 1);
  rect(0, 1, W, 22, '#0a0c10');
  txt('敵', 3, 2, 6, '#7a8aa0');
  txt(cnt + ' 只', W - 3, 2, 6, cnt >= 9 ? C.red : C.cream, 'right');
  var nseg = 18, f = hp / level.hpPeak, lit = Math.round(f * nseg);
  var sw = Math.floor((W - 6) / nseg);
  for (i = 0; i < nseg; i++) {
    var sc = i < lit ? (f > .5 ? C.red : f > .22 ? C.gold : '#5fd36f') : '#232a36';
    rect(3 + i * sw, 10, sw - 1, 3, sc);
    if (i < lit) rect(3 + i * sw, 10, sw - 1, 1, i < lit - 1 ? sc : '#f0e8d8');
  }
  if (boss) {
    var bm = boss.hpMax || boss.hp || 1, bf = Math.max(0, boss.hp) / bm, blit = Math.round(bf * 12);
    txt(boss.name, 3, 15, 6, C.gold);
    for (i = 0; i < 12; i++) rect(20 + i * 10, 16, 9, 4, i < blit ? (bf > .5 ? C.darkred : C.red) : '#232a36');
    rect(20, 16, 12 * 10 - 1, 1, '#3a4250');
  } else {
    txt(protectLabel(), 3, 15, 6, '#5a6a80');
    var left = Math.max(0, level.def.total - kills);
    var objective = level.def.special === 'straw' ? '繳箭 ' + level.deposited + ' / 10000'
      : level.def.special === 'empty' ? '勸退 ' + (level.retreated || 0) + '/' + level.def.total + ' · 正面 ' + qinFrontCount()
      : level.def.special === 'hidden' ? (level.hiddenStage === 0 ? '破關 ' + level.gatesBroken + '/5 · 弓手 ' + cnt : '決戰 ' + Math.max(0, Math.ceil(level.hiddenRushT)) + '秒 · 待出 ' + Math.max(0, 100 - level.hiddenRushSpawned))
      : level.def.special === 'awakening' ? (P.awakened ? '持劍反殺 · 還需 ' + Math.max(0, level.def.total - kills) : '尋劍 ' + Math.max(0, Math.ceil((level.def.searchTime || 60) - elapsed)) + ' 秒 · 寶 ' + chests.length)
      : '還需殲 ' + left + ' 只';
    txt(level.def.win === 'survive'
          ? '將星 ' + Math.max(0, Math.ceil(level.def.surviveT - elapsed)) + ' 秒'
          : objective,
        W - 3, 15, 6, (level.def.special === 'straw' || level.def.special === 'empty' || level.def.special === 'hidden' || level.def.special === 'awakening' || left > 0 || level.def.win === 'survive') ? C.cream : '#5fd36f', 'right');
  }
  // 左：木匾＋地名（一眼知道在打哪座城）。匾心用程序化畫法——
  // 原畫那塊匾內容比例 1.55:1，硬塞進 46×15 的 HUD 行會壓成一塊木板餅。
  rect(3, py, pw, ph, '#5c3517'); rect(4, py + 1, pw - 2, ph - 2, '#8a6a3a');
  rect(4, py + 1, pw - 2, 1, '#a5824f'); rect(4, py + ph - 2, pw - 2, 1, '#6b4a26');
  txt(level.def.cityName || level.def.name, 3 + pw / 2, py + 4, 8, C.cream, 'center');
  // 三枚虎符＝三條命（原畫虎符內容比例 1.44:1，按 11×8 擺纔不會壓扁）
  for (i = 0; i < 3; i++) {
    var on = i < P.lives, tx2 = 3 + pw + 5 + i * 12;
    ctx.globalAlpha = on ? 1 : 0.22;
    if (!PX.drawBox(ctx, 'props', 12, tx2 + 5, py + 13, 11, 8)) rect(tx2, py + 3, 10, 10, C.gold);
    ctx.globalAlpha = 1;
  }
  // 右：剩餘時限（短局 3~4 分鐘；續關加時也會在這裏實時反映）
  var t = level.def.special === 'hidden' ? Math.max(0, Math.ceil(level.hiddenStage === 1 ? level.hiddenRushT : 300)) : Math.max(0, Math.ceil(levelTime() - elapsed)), ccx = W - 46;
  rect(ccx - 4, py + 3, 9, 11, C.gold); rect(ccx - 5, py + 4, 11, 9, C.gold);
  rect(ccx - 5, py + 4, 11, 1, C.yellow); rect(ccx - 1, py + 7, 3, 3, C.ink);
  txt(Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60), W - 5, py + 2, 11, t <= 30 ? C.red : C.cream, 'right');
  /* 第二條固定條＝城池總耐久（11-25 他定：第二條血條換成城池血條）。
     四面牆求和／(4×wallMax)，10 格顯示；殲敵進度仍由上方"還需殲 N只"文字表達。 */
  var wy = py + ph + 4, wallTotal = 0, ws = ['N', 'E', 'S', 'W'];
  for (i = 0; i < ws.length; i++) wallTotal += Math.max(0, wall[ws[i]]);
  var specialBar = level.def.special === 'straw' || level.def.special === 'empty' || level.def.special === 'hidden';
  var wf = specialBar ? (level.def.special === 'straw' ? level.deposited / 10000 : level.def.special === 'empty' ? level.persuade / 100
    : level.hiddenStage === 0 ? level.gatesBroken / 5 : (level.hiddenRushSpawned + (level.bossDown.indexOf('夏侯惇') >= 0 ? 1 : 0)) / 101)
    : Math.max(0, Math.min(1, wallTotal / (wallMax * 4)));
  var wn = 10, wlit = Math.round(wf * wn);
  var wx0 = 15, ww = W - wx0 - 23, wgap = 1, wsw = Math.floor((ww - (wn - 1) * wgap) / wn);
  rect(3, wy - 1, 11, 6, '#0a0c10'); txt(specialBar ? (level.def.special === 'straw' ? '箭' : level.def.special === 'empty' ? '琴' : level.hiddenStage === 0 ? '關' : '戰') : '城', 8, wy, 5, '#7a8aa0', 'center');
  for (i = 0; i < wn; i++) {
    var wcol = i < wlit ? (wf > .66 ? '#5fd36f' : wf > .33 ? C.gold : C.red) : '#232a36';
    rect(wx0 + i * (wsw + wgap), wy, wsw, 3, wcol);
    if (i < wlit) rect(wx0 + i * (wsw + wgap), wy, wsw, 1, i < wlit - 1 ? wcol : '#f0e8d8');
  }
  txt(Math.round(wf * 100) + '%', W - 3, wy - 1, 5, wf > .33 ? C.cream : C.red, 'right');
  // buff 槽：只有三種
  var bx = 3, by = wy + 6;
  for (i = 0; i < CHESTKEYS.length; i++) {
    var k = CHESTKEYS[i], dur = P.buffs[k];
    if (k === 'xt' || dur <= 0) continue;
    if (!PX.draw(ctx, 'props', CHESTROW[k] * 4, bx + 6, by + 11, 11)) rect(bx, by, 12, 11, CHESTS[k].col);
    rect(bx, by + 11, 12, 2, '#0d0f14');
    rect(bx, by + 11, Math.max(1, 12 * dur / CHESTS[k].dur), 2, CHESTS[k].col);
    txt(CHESTS[k].name + (level.def.rain && k === 'xb' ? '·卡弦' : ''), bx + 13, by + 3, 5,
        level.def.rain && k === 'xb' ? '#7a8aa0' : C.cream);
    bx += 34;
  }
}
function drawPlaque() {
  ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fillRect(0, 0, W, H);
  var drop = plaqueT > 1.0 ? (plaqueT - 1.0) / 0.3 * 90 : 0;
  var y = H / 2 - 46 - Math.max(0, drop), pw = 140, ph = 46, i;
  rect(W / 2 - pw / 2 - 4, y - 4, pw + 8, ph + 8, '#0d0f14');
  rect(W / 2 - pw / 2, y, pw, ph, '#5c3517');                 // 匾框
  rect(W / 2 - pw / 2 + 3, y + 3, pw - 6, ph - 6, '#c9a06a');  // 匾心
  for (i = 0; i < 5; i++) rect(W / 2 - pw / 2 + 3, y + 6 + i * 8, pw - 6, 1, '#b8956a');  // 木紋
  rect(W / 2 - pw / 2, y, pw, 2, '#e0c46a');
  for (i = 0; i < 4; i++) {   // 四角銅釘
    var sx = W / 2 - pw / 2 + (i % 2 ? pw - 7 : 3), sy = y + (i < 2 ? 3 : ph - 6);
    rect(sx, sy, 4, 4, C.gold); rect(sx + 1, sy + 1, 2, 2, '#cfae7a');
  }
  txt(level.def.name, W / 2, y + 9, 20, '#2a1a0a', 'center');
  txt(level.def.sub, W / 2, y + 33, 7, '#4a2f14', 'center');
  // 匾下掛兩枚幡（原畫幡內容比例 0.77:1，按 14×18 擺；再拉高就成了旗杆）
  PX.drawBox(ctx, 'props', 15, W / 2 - pw / 2 - 13, y + 20, 14, 18);
  PX.drawBox(ctx, 'props', 15, W / 2 + pw / 2 + 13, y + 20, 14, 18, { flip: true });
  txt(protectLabel() + ' · 你操控 ' + level.def.hero, W / 2, y + ph + 12, 8, C.cream, 'center');
  txt(level.def.special === 'straw' ? '兩分鐘 · 五處岸邊各借兩千支 · 回營繳箭'
      : level.def.special === 'empty' ? '左右按鍵轉向彈琴 · 三分鐘勸退敵軍'
      : level.def.special === 'hidden' ? '沿路破五關 · 敵軍只射箭 · 五關全破後五分鐘決戰'
      : level.def.special === 'awakening' ? '一分鐘翻箱尋劍 · 持劍後無敵 · 五分鐘清場'
      : '正面自動砍、自動擋 · 其他三面碰即死', W / 2, y + ph + 26, 7, '#9fb0c8', 'center');
}
/* 三星（11-25 他定：「星星設計精美一點」）。舊版那張 8 行的圖沒有左右兩翼，
   輪廓是一把向下的鏟子，亮暗只差一個顏色、邊上全是鋸齒，放大到結算頁就是一坨黃豆。
   新版是一枚真正的五角星位圖（11 寬 × 10 高，每行左右嚴格鏡像），分四層：
   ①每段左右各外擴 1 格點的深褐描邊——把階梯鋸齒收進輪廓裏
   ②主面金色 ③左上八段提亮＋右下六段壓暗（同一顆星上有明暗，纔有琺瑯感）＋星尖一格高光
   ④未点亮不塗死黑：描邊 #242a36、面 #3a4250，形狀照樣讀得出（舊版在深底上幾乎看不見）。
   全部 rect() 整數格點——無頭畫布樁沒有 arc/ellipse，像素風也不該有圓。 */
var STAR = [[5, 1], [4, 3], [4, 3], [3, 5], [0, 11], [1, 9], [2, 7], [2, 3, 6, 3], [2, 2, 7, 2], [3, 2, 6, 2]];
var STAR_HI = [[0, 5, 1], [1, 4, 1], [2, 4, 1], [3, 3, 2], [4, 0, 2], [5, 1, 2], [7, 2, 1], [8, 2, 1]];
var STAR_LO = [[4, 9, 2], [5, 8, 2], [6, 6, 3], [7, 6, 3], [8, 7, 2], [9, 6, 2]];
function drawPixelStars(cx0, y0, n, sc) {
  sc = sc || 1;
  var i, r, q, sx, k;
  for (i = 0; i < 3; i++) {
    var lit = i < n;
    /* 一排三枚＝3×11 寬＋2×3 縫＝39 格點；由整排中心反推每枚左沿，纔不會越往右越偏 */
    sx = Math.round(cx0 - ((33 + 6) / 2 - i * 14) * sc);
    var shell = '#6b3c12', face = lit ? C.gold : '#4a5568';
    if (lit) for (r = 0; r < STAR.length; r++) {
      q = STAR[r];
      rect(sx + (q[0] - 1) * sc, y0 + r * sc, (q[1] + 2) * sc, sc, shell);
      if (q.length > 2) rect(sx + (q[2] - 1) * sc, y0 + r * sc, (q[3] + 2) * sc, sc, shell);
    }
    for (r = 0; r < STAR.length; r++) {
      q = STAR[r];
      rect(sx + q[0] * sc, y0 + r * sc, q[1] * sc, sc, face);
      if (q.length > 2) rect(sx + q[2] * sc, y0 + r * sc, q[3] * sc, sc, face);
    }
    if (!lit) { rect(sx + 5 * sc, y0 + 4 * sc, sc, sc, '#2b323f'); continue; }   // 未点亮：灰藍星形＋中心壓一格
    for (k = 0; k < STAR_HI.length; k++) rect(sx + STAR_HI[k][1] * sc, y0 + STAR_HI[k][0] * sc, STAR_HI[k][2] * sc, sc, '#fbe49a');
    rect(sx + 5 * sc, y0, sc, sc, '#fff8d8');
    for (k = 0; k < STAR_LO.length; k++) rect(sx + STAR_LO[k][1] * sc, y0 + STAR_LO[k][0] * sc, STAR_LO[k][2] * sc, sc, '#b8862a');
  }
}
function drawTitle() {
  rect(0, 0, W, H, '#0d0f14');
  rect(0, 0, W, H * 0.42, '#111722');
  for (var i = 0; i < 30; i++) rect((i * 53 + 11) % W, (i * 97) % H, 1, 1, i % 3 ? '#242a36' : '#33405a');
  drawMute();
  txt(GAME_TITLE, W / 2, 8, Math.min(24, Math.round(W / 5.2)), C.cream, 'center');
  txt(GAME_SUB, W / 2, 31, 6, C.gold, 'center');
  var compact = titleLevelRect(0).y < 138;
  if (!compact) txt('拖曳走位 · 朝向擋刀 · 一關一個名將', W / 2, 43, 6, '#9fb0c8', 'center');
  else txt('左右滑動切換武將', W / 2, 43, 4, '#9fb0c8', 'center');
  var band = titleHeroBand();
  if (band.h > 36) {
    rect(band.x, band.y, band.w, band.h, 'rgba(17,23,34,0.62)');
    rect(band.x, band.y, band.w, 1, '#2a3446'); rect(band.x, band.y + band.h - 1, band.w, 1, '#2a3446');
    var uiT = Date.now() / 1000, hf = Math.floor(uiT * 2) & 1, tight = band.h < 118;
    var step = titleHeroStep(), tight = band.h < 118;
    var centerFoot = band.y + band.h - (tight ? 8 : 20);
    var centerH = tight ? Math.max(48, Math.min(62, band.h - 16)) : 76;
    var slots = [-2, 2, -1, 1, 0];
    for (var si = 0; si < slots.length; si++) {
      var near = Math.round(titleHeroVisual) + slots[si], off = near - titleHeroVisual;
      var hi = ((near % TITLE_HEROES.length) + TITLE_HEROES.length) % TITLE_HEROES.length;
      var hn = TITLE_HEROES[hi], dist = Math.min(1, Math.abs(off));
      var hx = W / 2 + off * step;
      var hy = centerFoot - dist * (tight ? 5 : 10) + Math.sin(uiT * 2.4 + hi) * (1 - dist) * 1.2;
      var hh = centerH - dist * (tight ? 14 : 18);
      ctx.save(); ctx.globalAlpha = 1 - dist * 0.58;
      shadow(hx, hy + 2, 14);
      drawHeroUnit(hn, 1, hx, hy, hh, hf);
      ctx.restore();
    }
    if (!tight) {
      txt('‹', 16, centerFoot - 30, 18, C.gold, 'center');
      txt('›', W - 16, centerFoot - 30, 18, C.gold, 'center');
    }
    var shown = TITLE_HEROES[titleHeroIndex];
    txt(shown, W / 2, centerFoot + 2, tight ? 6 : 8, C.gold, 'center');
    if (!tight) {
      txt('傷害 ' + HERO[shown].dmg + ' · 攻速 ' + (1 / HERO[shown].atk).toFixed(1) + '/s · 橫掃 ' + HERO[shown].half + '°', W / 2, centerFoot + 12, 4, '#9fb0c8', 'center');
      var appearances = LEVELS.filter(function (d) { return d.hero === shown; }).length;
      txt('出場 ' + appearances + ' 關', W / 2, band.y + 11, 4, '#9fb0c8', 'center');
    }
  }
  var tl = titleLevelRect(0), all = 0, mainCount = 0;
  for (i = 0; i < LEVELS.length; i++) if (!LEVELS[i].hidden) { all += (saveData.stars[i] || 0); mainCount++; }
  if (!compact) txt('選關 · 將星 ' + all + '/' + mainCount * 3, W / 2, tl.y - 7, 5, C.gold, 'center');
  for (i = 0; i < LEVELS.length; i++) {
    if (LEVELS[i].hidden) continue;
    var lb = titleLevelRect(i), locked = i >= saveData.unlocked && !DEV, chapterCol = CHAPTER_COLORS[LEVELS[i].chapter - 1];
    rect(lb.x, lb.y, lb.w, lb.h, locked ? '#12151d' : '#171d28');
    rect(lb.x, lb.y, lb.w, 1, locked ? '#2a2f3a' : chapterCol);
    txt((i + 1) + ' ' + LEVELS[i].name, lb.x + lb.w / 2, lb.y + 1, 5, locked ? '#4a5568' : C.cream, 'center');
    if (!locked) drawPixelStars(lb.x + lb.w / 2, lb.y + 8, saveData.stars[i] || 0, 0.4);
    else txt('先守前關', lb.x + lb.w / 2, lb.y + 8, 4, '#4a5568', 'center');
  }
  var hb = titleHiddenRect(), hiddenOpen = allMainPerfect() || DEV;
  rect(hb.x, hb.y, hb.w, hb.h, hiddenOpen ? '#241a12' : '#12151d');
  rect(hb.x, hb.y, hb.w, 1, hiddenOpen ? C.gold : '#2a2f3a');
  txt('隱藏 斬五關', hb.x + hb.w / 2, hb.y + 1, 5, hiddenOpen ? C.gold : '#4a5568', 'center');
  if (hiddenOpen) drawPixelStars(hb.x + hb.w / 2, hb.y + 8, saveData.stars[LEVELS.length - 1] || 0, 0.4);
  else txt('全三星解鎖', hb.x + hb.w / 2, hb.y + 8, 4, '#4a5568', 'center');
  var sb = titleStartRect(), cont = continueLevel();
  rect(sb.x, sb.y, sb.w, sb.h, '#0d0f14'); rect(sb.x + 1, sb.y + 1, sb.w - 2, sb.h - 2, C.red);
  rect(sb.x + 1, sb.y + 1, sb.w - 2, 2, '#e06a52'); rect(sb.x + 1, sb.y + sb.h - 3, sb.w - 2, 2, C.darkred);
  txt(saveData.unlocked > 1 || saveData.stars[0] ? '繼續 · ' + LEVELS[cont].name : '開始守城', sb.x + sb.w / 2, sb.y + 8, 11, C.cream, 'center');
  if (shareMsgT > 0) txt(shareMsg, W / 2, H - 38, 6, C.gold, 'center');
  txt('音樂：Asianoriental2 · Tozan (CC0)', W / 2, H - 32, 4, '#5a6a80', 'center');
  txt('Liyan · Sunrise in the Dynasty (CC BY 3.0)', W / 2, H - 25, 4, '#5a6a80', 'center');
}
function fmtTime(sec) {
  var m = Math.floor(sec / 60), s2 = Math.floor(sec % 60);
  return m + ':' + (s2 < 10 ? '0' : '') + s2;
}
function drawResult() {
  ctx.fillStyle = 'rgba(0,0,0,0.58)'; ctx.fillRect(0, 0, W, H);
  var rl = resultLayout(), pw = rl.pw, ph = rl.ph, py = rl.py, px = W / 2 - pw / 2;
  rect(px, py, pw, ph, '#171d28');
  rect(px, py, pw, 2, C.gold); rect(px, py + ph - 2, pw, 2, '#5c3517');
  for (var i = 0; i < 4; i++) rect(px + (i % 2 ? pw - 6 : 2), py + (i < 2 ? 2 : ph - 6), 4, 4, C.gold);
  /* 標題按勝負口徑換字：普通守城關＝「守住城池」，特殊關仍用各自的 winTitle。 */
  txt(level.def.winTitle || '守住城池', W / 2, py + 8, 14, C.cream, 'center');
  txt(level.def.name + ' · ' + level.def.sub, W / 2, py + 25, 6, C.gold, 'center');
  drawPixelStars(W / 2, py + 36, stars, 1);

  var by = py + ph - 46, statY = by - 12;
  var figFoot = Math.max(py + 74, statY - 8), figH = Math.max(24, Math.min(46, figFoot - (py + 50)));
  var rf = Math.floor(Date.now() / 320) & 1;
  drawHeroUnit(P.hero, 1, W / 2, figFoot, figH, rf);
  var best = level.def.hidden ? 0 : (saveData.best[level.idx] || 0);
  var stat = '本局用時 ' + fmtTime(elapsed) + ' · 最佳用時 ' + (best ? fmtTime(best) : '--');
  txt(stat, W / 2, statY, 7, C.cream, 'center');
  var b = btns('result');
  for (var j = 0; j < b.length; j++) {
    rect(b[j].x, b[j].y, b[j].w, b[j].h, '#0d0f14');
    rect(b[j].x + 1, b[j].y + 1, b[j].w - 2, b[j].h - 2, C.red);
    rect(b[j].x + 1, b[j].y + 1, b[j].w - 2, 1, '#e06a52');
    txt(b[j].label, b[j].x + b[j].w / 2, b[j].y + (b[j].id === 'home' ? 4 : 6), b[j].id === 'home' ? 7 : 8, C.cream, 'center');
  }
}
function deathAdvice() {
  if (level.def.special === 'hidden') return level.hiddenStage === 0 ? '先沿路破五關，箭手不會攻擊曹操大本營' : '五分鐘內清掉夏侯惇與百名騎步';
  if (resKind === 'breach') return '四面城牆盡失才會失守，進城的敵兵要優先清掉';
  if (resKind === 'time') return '短局要主動清場，別一直躲在城裏等';
  var keys = ['箭', '騎兵', '步兵', '敵將', '呂布', '張郃', '典韋', '周瑜', '許褚', '夏侯淵', '司馬師', '司馬懿', '陸遜'], best = '', n = 0;
  for (var i = 0; i < keys.length; i++) if ((level.hits[keys[i]] || 0) > n) { n = level.hits[keys[i]]; best = keys[i]; }
  if (level.def.fire && elapsed > (level.def.fire.at || 0)) return '火線已經推過中線，別回頭守那一面，收攏另一路';
  if (best === '箭') return '弓手拉弓時看紅線，橫向移動或貼身停射';
  if (best === '騎兵') return '騎兵衝鋒前先拉開距離，別把正面留給它';
  if (best === '步兵') return '不要背對步兵，拖動時把正面留給它';
  return '敵將紅痕出現後先橫向走位，別硬接';
}
function drawLost() {
  ctx.fillStyle = 'rgba(20,8,8,0.82)'; ctx.fillRect(0, 0, W, H);
  var c = lostCompact(), b = btns('lost'), left = Math.max(0, level.def.total - kills);
  /* 文案塊不許越到按鈕那一排底下：起點取「頂部留白」與「按鈕上沿 − 塊高」兩者裏較小的一個。
     11-25 矮屏截圖里「殲敵 6/36 · 用時 0:20」被免費續關那枚按鈕吃掉一半，就是這段沒錨定。 */
  var off = c ? [0, 24, 36, 47, 58, 67] : [0, 34, 50, 66, 84, 94];
  var blkH = off[5] + 8, y0 = Math.max(HUD + 16, Math.min(H * 0.16, b[0].y - 12 - blkH));
  txt(resKind === 'breach' ? '失守' : resKind === 'time' ? '時辰已到' : '命盡', W / 2, y0, c ? 18 : 24, C.red, 'center');
  txt(level.def.name + ' · ' + protectLabel(), W / 2, y0 + off[1], c ? 7 : 8, C.cream, 'center');
  txt(resKind === 'breach' ? '四面城牆盡失，城池失守'
      : resKind === 'time' ? (level.def.special === 'straw' ? '時辰已到，還差 ' + Math.max(0, 10000 - level.deposited) + ' 支箭'
        : level.def.special === 'empty' ? '琴聲未能勸退敵軍，再試一次'
        : level.def.special === 'hidden' ? (level.hiddenStage === 0 ? '先破五關再挑戰夏侯惇' : '五分鐘已到，敵軍尚未清場')
        : level.def.special === 'awakening' && !P.awakened ? '未取得七星寶劍，成都危矣' : '時間到了，還差 ' + left + ' 只沒殲滅')
      : '命數用完了', W / 2, y0 + off[2], c ? 6 : 8, '#e0a0a0', 'center');
  var lostStat = level.def.special === 'straw' ? '繳箭 ' + level.deposited + ' / 10000 · 用時 ' + fmtTime(elapsed)
    : level.def.special === 'empty' ? '勸退 ' + Math.floor(level.persuade) + '% · 用時 ' + fmtTime(elapsed)
    : level.def.special === 'hidden' ? '破關 ' + level.gatesBroken + '/5 · 決戰 ' + level.hiddenRushSpawned + '/100 · 用時 ' + fmtTime(elapsed)
    : level.def.special === 'awakening' ? (P.awakened ? '已覺醒 · 殲敵 ' + kills + ' · 用時 ' + fmtTime(elapsed) : '尚未取得七星寶劍')
    : '殲敵 ' + kills + ' / ' + level.def.total + ' · 用時 ' + fmtTime(elapsed);
  txt(lostStat, W / 2, y0 + off[3], c ? 6 : 7, '#9fb0c8', 'center');
  var tipLines = deathAdvice(), per = Math.max(10, Math.floor((W - 20) / (c ? 5 : 6)));
  txt(tipLines.slice(0, per), W / 2, y0 + off[4], c ? 5 : 6, C.gold, 'center');
  if (tipLines.length > per) txt(tipLines.slice(per), W / 2, y0 + off[5], c ? 5 : 6, C.gold, 'center');
  for (var j = 0; j < b.length; j++) {
    var pri = j === 0 && !reviveUsed;
    rect(b[j].x, b[j].y, b[j].w, b[j].h, '#0d0f14');
    rect(b[j].x + 1, b[j].y + 1, b[j].w - 2, b[j].h - 2, pri ? C.red : '#2a2f3a');
    rect(b[j].x + 1, b[j].y + 1, b[j].w - 2, 1, pri ? '#e06a52' : '#4a5568');
    txt(b[j].label, b[j].x + b[j].w / 2, b[j].y + 6, pri ? 9 : 8, pri ? C.cream : '#9fb0c8', 'center');
  }
  /* 矮屏這行原本落在 H−17，與左下角靜音框（3..23 × H−14..H−2）同排、角上蹭 3×2 px；
     現在與高屏同一留白口径：按鈕下沿 +4 px 起，字 4。 */
  /* 底部那行只说真话：續關现在是 1 元一枚，原来那句「免費續關 · 不扣費」已经错了。
     付款有回话（下单失败、核销失败、没等到结果）时这一行让给回话，玩家才知道按钮为什么没反应。
     沙箱／正式只在 DEV 包上屏——正式包不该把这格当装饰，但本机自证时必须看得见钱进的是哪个环境。 */
  if (PAY.on) txt(PAY.msg || ('續關一次 ' + PAY.priceText + ' · 每關限一次 · 不強制看廣告' + (DEV && PAY.env ? ' · ' + PAY.env : '')),
      W / 2, H - (c ? 20 : 22), c ? 4 : 6, PAY.msg ? '#e0a0a0' : '#7a8aa0', 'center');
}
function drawTutorial() {
  if (!tutorialActive || state !== 'play') return;
  var lines = ['拖動屏幕，讓張飛走起來', '讓敵人進入正面，自動揮刀', '回到大本營，守住發光缺口'];
  var w = Math.min(W - 12, 128), y = HUD + 14;
  rect(W / 2 - w / 2, y, w, 18, 'rgba(13,15,20,0.9)'); rect(W / 2 - w / 2, y, w, 1, C.gold);
  txt('守城入門 ' + (tutorialStep + 1) + '/3', 5, y + 4, 5, C.gold);
  txt(lines[tutorialStep], W / 2 + 8, y + 4, 6, C.cream, 'center');
}
/* 敵將出場的通報名：頭像（boss.png 4×4＝256 px 一格，pic 就是格號）＋姓名＋字號＋一句介紹＋武力值條。
   這張卡期間 update 直接返回（不計時、不推進），點屏幕任意處或 2.8 s 自動收。 */
function drawBossIn() {
  var b = bossCard; bossBox = null; if (!b) return;
  ctx.fillStyle = 'rgba(8,6,6,0.72)'; ctx.fillRect(0, 0, W, H);
  var pw = Math.min(W - 8, 168), ph = 96, py = Math.max(HUD + 8, Math.round(H * 0.24));
  var inT = Math.min(1, (2.8 - bossT) / .18);                   /* 淡入，不再從屏外滑入而露出半張頭像 */
  var px0 = Math.round(W / 2 - pw / 2);
  ctx.save(); ctx.globalAlpha = inT;
  rect(px0 - 2, py - 2, pw + 4, ph + 4, '#0d0f14');
  rect(px0, py, pw, ph, '#241a12');
  rect(px0, py, pw, 2, C.gold); rect(px0, py + ph - 2, pw, 2, '#5c3517');
  rect(px0, py, 1, ph, '#5c3517'); rect(px0 + pw - 1, py, 1, ph, '#5c3517');
  /* 左：60×60 頭像框；源圖本身是完整半身像，框太小會被看成局部臉。 */
  var ax = px0 + 5, ay = py + 6, as = 60;
  bossBox = [ax, ay, as];                     /* 头像框几何交给 __BOSSBOX：尺子照抄这段，不许自己重算 */
  rect(ax - 1, ay - 1, as + 2, as + 2, '#0d0f14');
  rect(ax, ay, as, as, '#3a2a1a');
  if (!PX.drawCell(ctx, 'boss', b.pic, ax, ay, as)) {
    txt(b.name.slice(-1), ax + as / 2, ay + as / 2 - 8, 24, C.cream, 'center');
  }
  rect(ax, ay, as, 1, C.gold); rect(ax, ay + as - 1, as, 1, '#241a12');
  /* 右：姓名＋字號＋一句介紹 */
  var tx = ax + as + 5;
  txt('敵將出場', px0 + pw - 5, py + 4, 5, C.red, 'right');
  txt(b.name, tx, ay + 2, 13, C.cream);
  txt(b.title, tx, ay + 20, 5, C.gold);
  /* 介紹按卡寬折成兩行，字號隨大頭像版式收到 5。 */
  var per = Math.max(8, Math.floor((px0 + pw - 6 - tx) / 5)), ln1 = b.intro.slice(0, per), ln2 = b.intro.slice(per);
  txt(ln1, tx, ay + 31, 5, '#9fb0c8');
  if (ln2) txt(ln2, tx, ay + 41, 5, '#9fb0c8');
  /* 武力值：滿格 100，格子按 2 點一段 */
  var wy2 = py + ph - 14, segs = 20, lit = Math.round((b.wu / 100) * segs);
  txt('武力', px0 + 5, wy2 + 1, 6, '#9fb0c8');
  for (var i = 0; i < segs; i++) {
    var sw = Math.floor((pw - 34) / segs);
    rect(px0 + 26 + i * sw, wy2, sw - 1, 6, i < lit ? (b.wu >= 95 ? C.darkred : C.gold) : '#3a3a3a');
    if (i < lit) rect(px0 + 26 + i * sw, wy2, sw - 1, 1, '#f0d88a');
  }
  txt(String(b.wu), px0 + pw - 5, wy2 - 1, 8, C.cream, 'right');
  ctx.restore();
  txt(bossT > 0.8 ? '請觀看 ' + Math.ceil(bossT - 0.8) + ' 秒' : '點屏幕繼續', W / 2, py + ph + 8, 6, bossT > 0.8 ? C.gold : '#7a8aa0', 'center');
}
function draw() {
  if (state === 'title' && boot) { drawBoot(); return; }
  ctx.setTransform(S, 0, 0, S, Math.round(OFFX * S), 0);
  if (state === 'title') { drawTitle(); return; }
  var ox = shakeT > 0 ? ri(-2, 3) : 0, oy = shakeT > 0 ? ri(-2, 3) : 0;
  ctx.save(); ctx.translate(ox, oy);
  /* 可視窗＝屏幕那塊戰場；世界層在它裏面按鏡頭平移，HUD／提示／結果永遠不動 */
  ctx.save(); ctx.beginPath(); ctx.rect(0, HUD, W, H - HUD - FOOT + 1); ctx.clip();
  ctx.save(); ctx.translate(-cam.x, HUD - cam.y);
  var c0v = Math.max(0, Math.floor(cam.x / T)), c1v = Math.min(WCOLS - 1, Math.floor((cam.x + W) / T));
  var r0v = Math.max(0, Math.floor((cam.y - HUD) / T)), r1v = Math.min(WROWS - 1, Math.floor((cam.y - HUD + ROWS * T) / T));
  for (var r = r0v; r <= r1v; r++) for (var c = c0v; c <= c1v; c++) drawTile(c, r, grid[r][c]);
  drawHiddenGates();
  if (level.def.decks) for (var dk = 0; dk < level.def.decks.length; dk++) {
    var deck = level.def.decks[dk]; if (deck[0] >= c0v && deck[0] <= c1v && deck[1] >= r0v && deck[1] <= r1v) drawBoatDeck(deck[0], deck[1]);
  }
  drawSwordMarker(); drawDynamicFires();
  /* 只讓戰場範圍內成像：兵從邊上刷出來時半身會被 HUD／底部條帶切，看着像畫歪了 */
  drawBase();
  drawStrawMarkers();
  for (var i = 0; i < chests.length; i++) drawChest(chests[i]);
  for (var j = 0; j < enemies.length; j++) drawEnemy(enemies[j]);
  drawAllies();
  drawPlayer();
  for (var a = 0; a < arrows.length; a++) drawArrow(arrows[a]);   /* 箭永遠照畫：看不見的箭＝隨機死亡 */
  drawFx();
  drawFog(r0v, r1v, c0v, c1v);   /* 沙暴／夜戰：蓋在實體之上，霧裡的兵看不見（箭仍看得見） */
  drawRain();                    /* 上方谷大雨：斜雨絲＋一層冷色罩 */
  drawSnow();
  drawProtectionLabel();
  ctx.restore();
  ctx.restore();
  ctx.restore();
  drawQinControls();
  drawHUD();
  drawFieldFlash();
  if (state === 'play') drawTutorial();
  if (state === 'play' && tip) {
    var tw = tip.length * 8 + 16;
    if (alertT > 0) {
      rect(W / 2 - 160, H - 10, 320, 9, 'rgba(13,15,20,0.88)');
      rect(W / 2 - 160, H - 10, 320, 1, '#5a2020');
      txt(({ N: '北', S: '南', E: '東', W: '西' })[alertSide] + '牆破了！敵軍會從缺口衝進內院', W / 2, H - 9, 6, C.red, 'center');
    } else {
      rect(W / 2 - tw / 2, H - 10, tw, 9, 'rgba(13,15,20,0.88)');
      rect(W / 2 - tw / 2, H - 10, tw, 1, '#3a4250');
      txt(tip, W / 2, H - 9, 6, C.cream, 'center');
    }
  }
  if (state === 'plaque') drawPlaque();
  if (state === 'bossin') drawBossIn();
  if (state === 'result') drawResult();
  if (state === 'lost') drawLost();
}

/* ---------------------------------------------------------------- 循環 */
/* 每幀調用：視口/像素比沒變就直接返回。尺寸一律量畫布自己的盒子（CSS 已經把畫布鋪滿 #wrap），
   不讀 innerWidth——無頭瀏覽器、iPhone 地址欄收起、轉場動畫期間 innerWidth 都可能是舊值，
   按錯的寬度鋪屏就會變成裁切或黑邊。 */
var lastG = '';
function resize() {
  var r = cv.getBoundingClientRect();
  var iw = Math.max(1, Math.round(r.width)), ih = Math.max(1, Math.round(r.height));
  var nd = Math.min(3, window.devicePixelRatio || 1);
  var g = iw + 'x' + ih + '@' + nd;
  if (g === lastG) return;
  lastG = g; dpr = nd;
  var devW = Math.max(64, Math.round(iw * dpr));
  var devH = Math.max(64, Math.round(ih * dpr));
  /* 豎屏＝按屏寬定標（9 列正好鋪滿，多餘的高度變成多幾行行軍路）；
     橫屏／矮屏＝按最少行數＋HUD＋底部條帶的高度定標，寬度富餘的左右留白居中，絕不把城池裁掉。
     底部條帶 FOOT 專門放南牆耐久條＋教學提示，否則提示底板會壓住南牆。 */
  var HUDMIN = 66;                       /* HUD 五排：敵情血條＋Boss 名條＋牌匾/命/表＋城池耐久＋buff 槽 */
  S = Math.min(devW / (COLS * T), devH / (MINROWS * T + HUDMIN + FOOT));
  var fieldH = devH / S, fieldW = devW / S;
  var nr = Math.max(MINROWS, Math.floor((fieldH - HUDMIN - FOOT) / T));
  HUD = Math.max(HUDMIN, Math.round(fieldH - nr * T - FOOT));
  OFFX = Math.floor(Math.max(0, devW - COLS * T * S) / 2) / S;   /* 設備像素取整，別把格子推成半像素 */
  FLDW = fieldW;
  W = COLS * T;
  if (nr !== ROWS || H !== ROWS * T + HUD + FOOT) {
    var keep = wall;
    layout(nr); buildMap();
    if (keep) {
      wall = keep;
      var sides = ['N', 'E', 'S', 'W'];
      for (var wi = 0; wi < sides.length; wi++) if (wall[sides[wi]] <= 0) {
        var tiles = wallTiles(sides[wi]);
        for (var ti = 0; ti < tiles.length; ti++) grid[tiles[ti][1]][tiles[ti][0]] = RUBBLE;
      }
    }
    siegeField = null; lordField = null; fieldT = 0;
  }
  cv.width = devW; cv.height = devH;
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
var last = 0;
var dbg = false;
if (DEV) {
window.__SNDCNT = {};
window.__BGMCNT = { pluck: 0, drum: 0, file: 0 };
window.__SAVE = function () { return JSON.parse(JSON.stringify(saveData)); };
window.__BOOT = function () { return { active: !!boot, phase: boot ? boot.phase() : 'classic' }; };
window.__BOOTHOME = function () { if (boot) boot.showHome(); return window.__BOOT(); };
window.__BOOTMENU = function () { if (boot) boot.showMenu(); return window.__BOOT(); };
window.__BOOTRECT = function () { return boot && boot.rects ? boot.rects() : null; };
window.__BOOTDISPLAY = function () { return bootDisplay; };
window.__RESULTBTNS = function () { return btns('result'); };
window.__GAMEPOINT = function (x, y) { var b = cv.getBoundingClientRect(); return { x: b.left + (x + OFFX) / FLDW * b.width, y: b.top + y / H * b.height }; };
window.__RANKSTATE = function () { return { complete: allMainComplete(), total: rankTotalSeconds(), name: saveData.rankName }; };
/* 付費續關的自證入口（只屬 DEV 包）：讀狀態、把服务端四枪桩掉、强设按钮那一格 */
window.__LOST = function (kind) { state = 'lost'; resKind = kind || 'lives'; return { state: state, resKind: resKind, label: payLabel(), btns: btns('lost') }; };
window.__PAY = function () {
  return { api: PAY.api, product: PAY.product, token: !!PAY.token, order: PAY.order, state: PAY.state,
           msg: PAY.msg, env: PAY.env, busy: payBusy(), tries: PAY.tries, label: payLabel(), reviveUsed: reviveUsed };
};
window.__PAYSET = function (patch) {
  patch = patch || {};
  if ('token' in patch) PAY.token = String(patch.token);
  if ('order' in patch) PAY.order = String(patch.order);
  if ('state' in patch) PAY.state = String(patch.state);
  if ('msg' in patch) PAY.msg = String(patch.msg);
  if ('env' in patch) PAY.env = String(patch.env);
  if ('timer' in patch) { payStopTimer(); if (patch.timer) payPoll(); }
  return window.__PAY();
};
window.__PAYSTUB = function (map) {
  var real = window.fetch;
  window.__PAYCALLS = [];
  window.fetch = function (url, opt) {
    var path = String(url).replace(/^https?:\/\/[^/]+/, '');
    var key = Object.keys(map || {}).filter(function (k) { return path.indexOf(k) === 0; })[0];
    if (!key) return real ? real(url, opt) : Promise.reject(new Error('no fetch'));
    var body = JSON.parse((opt && opt.body) || '{}');
    window.__PAYCALLS.push({ path: path, body: body });
    var out = map[key];
    if (typeof out === 'function') out = out(body);
    out = out || {};
    var status = out.__status || 200;
    var data = {}; for (var k in out) if (k !== '__status') data[k] = out[k];
    return Promise.resolve({ ok: status < 400, status: status, json: function () { return Promise.resolve(data); } });
  };
  return { stubbed: Object.keys(map || {}).length };
};
window.__TITLEHERO = function () { return { state: state, heroes: TITLE_HEROES.slice(), index: titleHeroIndex, name: TITLE_HEROES[titleHeroIndex], visual: titleHeroVisual, swiping: !!titleSwipe }; };
window.__TITLEHERO_SHIFT = function (n) { shiftTitleHero(Number(n) || 0); titleHeroVisual = titleHeroIndex; return window.__TITLEHERO(); };
window.__GEO = function () { return { W: W, H: H, S: S, ROWS: ROWS, HUD: HUD, T: T, COLS: COLS, OFFX: OFFX, FLDW: FLDW, FOOT: FOOT, WCOLS: WCOLS, WROWS: WROWS, cam: [cam.x, cam.y], base: [BASE.c0, BASE.r0, BASE.c1, BASE.r1], spawn: [SPAWN.c, SPAWN.r] }; };
window.__QINCHK = function () { var e = enemies[0]; if (!e) return null; var v = DIRV[P.dir], ox = e.x - P.x, oy = e.y - P.y, along = ox * v.x + oy * v.y, perp = Math.abs(ox * v.y - oy * v.x), tn = 1.7, reach = qinReach() + e.w; return { dir: P.dir, px: P.x, py: P.y, ex: e.x, ey: e.y, ox: ox, oy: oy, along: along, perp: perp, tan: tn, reach: reach, hit: along > 0 && along <= reach && perp <= Math.max(20, along * tn), front: qinFrontCount() }; };
window.__QINCOVER = function (dir) { var old = P.dir; P.dir = (Number(dir) || 0) & 3; var layer = qinFrontLayer(); P.dir = old; return layer.map(function (e) { return enemies.indexOf(e); }); };
window.__QINELIGIBLE = function (dir) { var old = P.dir; P.dir = (Number(dir) || 0) & 3; var out = qinCandidates(P.dir).map(function (c) { return enemies.indexOf(c.e); }); P.dir = old; return out; };
window.__QINFAST = function (seconds) {
  if (state !== 'play' || level.def.special !== 'empty') return null;
  var frames = Math.max(0, Math.min(180 * 60, Math.round((Number(seconds) || 0) * 60)));
  for (var i = 0; i < frames && (state === 'play' || state === 'bossin'); i++) {
    if (state === 'play') {
      var active = false;
      for (var a = 0; a < enemies.length; a++) if (!enemies[a].dead && !enemies[a].retreating) { active = true; break; }
      if (active) {
        var best = 0, score = -1;
        for (var d = 0; d < 4; d++) { P.dir = d; var n = qinFrontCount(); if (n > score) { score = n; best = d; } }
        P.dir = best; qinHold = 0; P.qinT = 0.7;
      } else { qinHold = -1; P.qinT = 0; }
    }
    update(1 / 60);
  }
  qinHold = -1;
  return window.__DBG();
};
window.__DBG = function () {
  return { state: state, hero: P.hero, mute: muted, bgm: bgmWhich, bossT: Math.round(bossT * 10) / 10, elapsed: Math.round(elapsed * 10) / 10, waveI: level.waveI, spawned: level.spawned, total: level.def.total, enemies: enemies.length, arrows: arrows.length, chests: chests.length, lives: P.lives, wall: wall, dir: dirName(P.dir), res: resKind, stars: stars, kills: kills, hits: level.hits,
           tutorial: tutorialActive ? tutorialStep : -1, upgrades: P.upgrades, upgradeCount: P.upgradeCount, nextUpgrade: P.nextUpgrade, time: levelTime(), unlocked: saveData.unlocked, share: shareMsgT > 0 ? shareMsg : '', revive: reviveUsed,
           special: level.def.special || '', collected: level.arrows, deposited: level.deposited, strawI: level.strawI, chestsEaten: level.chestsEaten || 0,
           straw: (level.strawStations || []).map(function (s) { return { shot: s.shot, collected: s.collected, active: s.active, done: s.done }; }),
           persuade: Math.round(level.persuade * 10) / 10, retreated: level.retreated || 0, retreating: enemies.filter(function (e) { return e.retreating && !e.dead; }).length, qin: Math.round((P.qinT || 0) * 100) / 100, qinFront: level.def.special === 'empty' ? qinFrontCount() : 0, awakened: !!P.awakened, swordTaken: !!level.swordTaken,
           immune: !!P.immune, allies: (level.allies || []).map(function (a) { return { name: a.name, x: Math.round(a.x), y: Math.round(a.y), atk: Math.round(a.atk * 10) / 10, buffs: Object.assign({}, a.buffs) }; }), bossI: level.bossI, bossTotal: (level.bossQ || []).length };
};
window.__DUMP = function () {
  var nb = 0;
  for (var r = 0; r < WROWS; r++) for (var c = 0; c < WCOLS; c++) if (grid[r][c] === HOUSE) nb++;
  return {
    p: [Math.round(P.x), Math.round(P.y)], dir: P.dir, kills: kills, houses: nb, cam: [cam.x, cam.y],
    buffs: Object.keys(P.buffs).filter(function (b) { return P.buffs[b] > 0; }),
    e: enemies.map(function (q) { return [q.k, Math.round(q.x), Math.round(q.y), Math.round(q.cd), q.wind ? 1 : 0, Math.round(q.hunt || 0), q.path ? q.path.length : 0, q.goalKey || '', q.pathI || 0, q.goal ? [q.goal.c, q.goal.r, q.goal.kind, q.goal.side || ''] : null, q.pathFail || '', q.atGoal ? 1 : 0, Math.round((q.repath || 0) * 10) / 10, q.path ? q.path.slice(q.pathI, q.pathI + 2) : null, q.retreating ? 1 : 0, Math.round((q.qin || 0) * 100) / 100]; }),
    ch: chests.map(function (q) { return [Math.round(q.x), Math.round(q.y), q.sword ? 1 : 0]; }),
    ar: arrows.map(function (q) { return [Math.round(q.x), Math.round(q.y), q.mine ? 1 : 0, q.fan ? 1 : 0]; })
  };
};
/* 通报名上那张脸的框：坐标＝drawBossIn 自己刚用的那三个数（逻辑像素），
   乘 S 才是画布设备像素；S 与画布尺寸一并给出，免得测试里再推一遍缩放。 */
window.__BOSSBOX = function () {
  return bossBox ? { x: bossBox[0], y: bossBox[1], w: bossBox[2], S: S, cv: [cv.width, cv.height] } : null;
};
window.__BOSS = function () {
  for (var i = 0; i < enemies.length; i++) if (enemies[i].k === 'gen') {
    var g = enemies[i];
    return { hp: g.hp, hpMax: g.hpMax, hunt: Math.round((g.hunt || 0) * 100) / 100, cd: g.huntCd === undefined ? -1 : Math.round(g.huntCd * 10) / 10, x: Math.round(g.x), y: Math.round(g.y) };
  }
  return null;
};
window.__POSE = function () {
  return {
    animOff: animOff,
    p: [Math.round(P.x), Math.round(P.y), playerFrame()],
    e: enemies.map(function (q) { return [q.k, Math.round(q.x), Math.round(q.y), enemyFrame(q)]; })
  };
};
window.__HIDDENUNLOCK = function () { return allMainPerfect(); };
window.__HIDDENFAST = function (seconds) { if (state !== 'play' || level.def.special !== 'hidden') return null; var frames = Math.max(0, Math.min(360 * 60, Math.round((Number(seconds) || 0) * 60))); for (var i = 0; i < frames && (state === 'play' || state === 'bossin'); i++) update(1 / 60); return window.__HIDDEN(); };
window.__HIDDEN = function () { return { stage: level.hiddenStage, gatesBroken: level.gatesBroken, gates: level.gates.map(function (g) { return { name: g.name, c: g.c, r: g.r, hp: g.hp, breakHp: g.breakHp, broken: g.broken }; }), rushT: level.hiddenRushT, rushSpawned: level.hiddenRushSpawned, cav: level.hiddenRushCav, inf: level.hiddenRushInf, bossDown: level.bossDown.slice(), enemies: enemies.length }; };
window.__HIDDENROAD = function () { return (level.hiddenRoadPath || []).map(function (p) { return [p.c, p.r]; }); };
window.__GATEARROWTEST = function (breakGate) {
  if (state !== 'play' || level.def.special !== 'hidden') return null;
  var g = null;
  for (var i = 0; i < level.gates.length; i++) if (!level.gates[i].broken) { g = level.gates[i]; break; }
  if (!g) return null;
  if (breakGate) { g.broken = true; level.gatesBroken++; }
  arrows = []; P.inv = 999;
  var y = HUD + g.r * T + T / 2;
  arrows.push({ x: cx(g.c) - T * 1.5, y: y, vx: 180, vy: 0, t: 0.5, age: 0, mine: false });
  return { gate: g.name, broken: g.broken, hp: g.hp, breakHp: g.breakHp, arrows: arrows.length };
};
window.__BREAKGATES = function () { if (state !== 'play' || level.def.special !== 'hidden') return null; for (var i = 0; i < level.gates.length; i++) level.gates[i].broken = true; level.gatesBroken = level.gates.length; startHiddenRush(); return window.__HIDDEN(); };
window.__HIDDENFINISH = function () { if (state !== 'play' || level.def.special !== 'hidden' || level.hiddenStage !== 1) return null; level.hiddenRushSpawned = 100; level.hiddenRushCav = 50; level.hiddenRushInf = 50; level.bossDown = ['夏侯惇']; enemies = []; return window.__HIDDEN(); };
window.__DEF = function () { var d = level.def, n = { water: 0, burn: 0, abut: 0, house: 0, abat: 0 };
  for (var r = 0; r < WROWS; r++) for (var c = 0; c < WCOLS; c++) { var t = grid[r][c];
    if (t === WATER) n.water++; else if (t === BURN) n.burn++; else if (t === ABUT) n.abut++; else if (t === HOUSE) n.house++; else if (t === ABAT) n.abat++; }
  return { idx: level.idx, sides: d.sides, total: d.total, time: d.time, win: d.win || 'kill', surviveT: d.surviveT || 0,
    fire: d.fire || null, fog: d.fog || 0, rain: !!d.rain, snow: !!d.snow, rocket: !!d.rocket, chestEvery: d.chestEvery || 0, noKill: !!d.noKill, special: d.special || '', chapter: d.chapter, tiles: n,
           boat: !!d.boat, water: !!d.water, noWallLoss: !!d.noWallLoss, name: d.name };
};
window.__FIRE = function () { var i, eat = 0, burn = 0, water = 0;
  for (i = 0; i < fires.length; i++) { if (fires[i].eat) eat++; else if (fires[i].water) water++; else burn++; }
  var tiles = 0; for (var r = 0; r < WROWS; r++) for (var c = 0; c < WCOLS; c++) if (grid[r][c] === BURN) tiles++;
  return { live: fires.length, eat: eat, plain: burn, water: water, burnTiles: tiles, rocket: !!level.def.rocket }; };
window.__TESTROCKET = function (c, r) {   /* 只為自證這條線：著火口→fires→屋舍被啃，正负控制都打這個口 */
  var ok = rocketIgnite(cx(c), HUD + r * T + T / 2);
  return { lit: ok ? 1 : 0, eat: window.__FIRE().eat };
};
window.__GRID = function () { return { g: grid, cols: WCOLS, rows: WROWS, base: [BASE.c0, BASE.r0, BASE.c1, BASE.r1], keep: [KEEP.c0, KEEP.c1, KEEP.r0, KEEP.r1], spawn: [SPAWN.c, SPAWN.r], lord: [LORD.c, LORD.r] }; };
window.__LORDART = function () { return { name: level.def.protect, art: lordArt(level.def.protect) }; };
/* 自動驗證鉤子：__BREACH('E') 強制砸穿一面（拖拽 bug 復現用）、__BUFF('nd') 直髮一件寶物
   （騎馬移速驗證用）、__SNDCNT 記每次 snd 的次數（近身才出刀＝沒人時不許有 swing 計數）。 */
window.__GOD = function () { if (state === 'play') { P.inv = 999; level.def.noWallLoss = true; } };
window.__BREACH = function (s) { if (state === 'play' && (s === 'N' || s === 'E' || s === 'S' || s === 'W')) { wall[s] = 0; breach(s); } };
window.__RULETEST = function (kind) {
  if (state !== 'play') return false;
  if (kind === 'inner') {
    spawn('inf', 'N', 1);
    var e = enemies[enemies.length - 1];
    e.x = cx(LORD.c); e.y = HUD + LORD.r * T + T / 2; e.cd = 999; e.spd = 0; P.inv = 999;
    return { state: state, ex: e.x, ey: e.y, lordX: cx(LORD.c), lordY: HUD + LORD.r * T + T / 2 };
  }
  if (kind === 'lives') { P.lives = 0; return true; }
  if (kind === 'walls') { wall.N = 0; wall.E = 0; wall.S = 0; wall.W = 0; return true; }
  if (kind === 'qin') { P.dir = 0; qinHold = 0; P.qinT = 0.7; return { dir: P.dir, front: qinFrontCount(), enemies: enemies.length }; }
  if (kind === 'qinOff') { qinHold = -1; P.qinT = 0; return { qin: P.qinT }; }
  return false;
};
window.__BUFF = function (k) { if (state === 'play' && CHESTS[k]) takeChest(k); };
window.__CHEST = function (k) { if (state === 'play' && CHESTS[k]) dropChest(P.x + 18, P.y, k); };
window.__THIEF = function () {
  if (state !== 'play' || level.def.special !== 'awakening' || !chests.length) return null;
  spawn('inf', 'N', 1); var e = enemies[enemies.length - 1], ch = nearestChest(e);
  e.thief = true; e.x = ch.x + 6; e.y = ch.y; e.cd = 0;
  return { ex: e.x, ey: e.y, cx: ch.x, cy: ch.y, sword: !!ch.sword };
};
window.__TP = function (x, y) { if (state === 'play' && !(level.def.boat ? boatBlocked(x, y, P.w) : blocked(x, y, P.w))) { P.x = x; P.y = y; followCam(true); } };
window.__REPAIR = function () { var before = wall.N + wall.E + wall.S + wall.W, healed = repairWall(); return { before: before, after: wall.N + wall.E + wall.S + wall.W, healed: healed, wall: wall }; };
window.__UPGRADE = function () { if (state === 'play') autoUpgrade(); };
window.__TESTEND = function (k, sec) { if (k === 'result') { if (sec != null) elapsed = Math.max(0, Number(sec) || 0); level.done = true; recordWin(); state = 'result'; } else { resKind = k || 'lives'; state = 'lost'; } };
window.__TESTBOSS = function () { if (state !== 'play') return; var b0 = level.bossQ && level.bossQ.length ? level.bossQ[0] : null; spawn('gen', 'N', b0 ? b0.hp : 72); var e = enemies[enemies.length - 1]; e.x = P.x + 34; e.y = P.y; e.tell = 'charge'; e.wind = 1.2; };
window.__FARENEMY = function () { if (state !== 'play') return; spawn('gen', 'N', 12); var e = enemies[enemies.length - 1]; e.x = P.x; e.y = Math.max(HUD + T / 2, P.y - 220); e.dir = 1; return { x: e.x, y: e.y, hp: e.hp }; };
window.__BOSSCARDS = function () { return (level.bossQ || []).map(function (b) { return { name: b.name, pic: b.pic, hp: b.hp, t: b.t, from: b.from, loaded: PX.has('boss', b.pic) }; }); };
window.__CARD = function (i) {
  if ((state !== 'play' && state !== 'bossin') || !level.bossQ || !level.bossQ.length) return null;
  var n = Math.max(0, Math.min(level.bossQ.length - 1, Number(i) || 0));
  bossCard = level.bossQ[n]; bossT = 2.8; state = 'bossin';
  return { name: bossCard.name, pic: bossCard.pic, index: n };
};
window.__SHOTPROBE = function (multi) {
  if (state !== 'play' || !P.h.shot) return null;
  P.dir = 0; P.buffs.xb = multi ? 15 : 0; P.shotT = 0;
  spawn('inf', 'N', 1); var e = enemies[enemies.length - 1];
  e.x = P.x; e.y = P.y - 64; e.spd = 0; e.cd = 999; e.hp = 99;
  return { x: Math.round(e.x), y: Math.round(e.y), multi: !!multi };
};
window.__WALLDMG = function (kind) { var d = wallDamage(kind); return { wallMax: wallMax, dmg: d, pct: d / wallMax }; };
window.__TESTAIM = function () { var found = false; for (var i = 0; i < enemies.length; i++) if (enemies[i].k === 'arc') { found = true; break; } if (!found) spawnArchers(); for (var j = 0; j < enemies.length; j++) if (enemies[j].k === 'arc') { var e = enemies[j]; e.aim = 1.2; e.tx = P.x; e.ty = P.y; return true; } return false; };
/* BGM 自證（不看源碼幾何、不靠"我相信它在響"）：
   ①__BGMCNT＝調度器真的在排音符（靜音時必須一口不動）；
   ②__BGMTEST＝把同一段合成離線渲染成 PCM，量響度＋用 Goertzel 逐音符比"在五聲音階上"與"高半音（不在階上）"兩把能量——
     只有前者明顯大，才說明出來的確實是宮商角徵羽，而不是一團隨機頻率。 */
window.__BGMTEST = function (which) {
  return new Promise(function (res) {
    var Oc = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Oc) { res({ err: 'no OfflineAudioContext' }); return; }
    var secs = 4, sr = 44100, oc = new Oc(1, sr * secs, sr);
    var oldAC = AC, oldMaster = master, oldGain = bgmGain, oldNoise = noiseBuf;
    try {
      AC = oc; noiseBuf = null;
      master = oc.createGain(); master.gain.value = 1; master.connect(oc.destination);
      bgmGain = oc.createGain(); bgmGain.connect(master);
      var tr = BGM_TRACKS[which] || BGM_TRACKS.b1, spb = 60 / tr.bpm, want = [];
      for (var i = 0; i < tr.mel.length; i++) { var hz = pentaHz(tr.mel[i][1]); pluck(tr.mel[i][0] * spb, hz, tr.dur, tr.vol * 4); want.push([tr.mel[i][0] * spb, hz]); }
      for (var d = 0; d < tr.drum.length; d++) bgmDrum(tr.drum[d] * spb, tr.vol * 6);
      var pr = oc.startRendering();
      pr.then(function (buf) {
        var ch = buf.getChannelData(0), sum = 0, peak = 0, j;
        for (j = 0; j < ch.length; j++) { var v = ch[j]; sum += v * v; if (Math.abs(v) > peak) peak = Math.abs(v); }
        function goertzel(t0, dur, f) {
          var n = Math.floor(dur * sr), i0 = Math.floor(t0 * sr), w = 2 * Math.PI * f / sr, cw = Math.cos(w), s0 = 0, s1 = 0, s2 = 0;
          for (var k = 0; k < n; k++) { var idx = i0 + k; if (idx >= ch.length) break; s0 = ch[idx] + 2 * cw * s1 - s2; s2 = s1; s1 = s0; }
          return Math.sqrt(s1 * s1 + s2 * s2 - 2 * cw * s1 * s2);
        }
        var rows = [];
        for (j = 0; j < want.length; j++) {
          var t0 = want[j][0] + .05, f = want[j][1];
          var on = goertzel(t0, .35, f), off = goertzel(t0, .35, f * Math.pow(2, 1 / 12));
          rows.push([Math.round(f), Math.round(on * 1000), Math.round(off * 1000)]);
        }
        res({ rms: Math.round(Math.sqrt(sum / ch.length) * 1e5) / 1e5, peak: Math.round(peak * 1e4) / 1e4, notes: rows });
      }, function (e) { res({ err: String(e) }); });
    } catch (e) { res({ err: String(e) }); }
    AC = oldAC; master = oldMaster; bgmGain = oldGain; noiseBuf = oldNoise;
  });
};
}
function loop(t) {
  var dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
  resize();
  if (!freeze) update(dt);
  draw();
  if (dbg) {
    txt(JSON.stringify(window.__DBG()), 4, HUD + 2, 5, C.cream);
    var g = cv.getBoundingClientRect();
    txt('box' + Math.round(g.width) + 'x' + Math.round(g.height) + ' dpr' + dpr + ' W' + W + ' H' + H + ' ROWS' + ROWS + ' HUD' + HUD, 4, HUD + 10, 5, C.gold);
  }
  requestAnimationFrame(loop);
}
state = 'title'; level = { idx: 0, def: LEVELS[0] }; grid = []; sideOf = [];
wall = { N: wallMax, E: wallMax, S: wallMax, W: wallMax };
P = { x: 0, y: 0, dir: 1, w: 12, spd: 48, atk: 0, swing: 0, lives: 3, inv: 0, buffs: { xb: 0, sh: 0, nd: 0, xt: 0 }, xb: 0, wt: 0, hero: '張飛', h: HERO['張飛'] };
enemies = []; arrows = []; chests = []; fx = [];
elapsed = 0; stars = 0; shakeT = 0; tip = ''; hintT = 0; alertT = 0; plaqueT = 0; resKind = ''; reviveUsed = 0;
buildMap();
resize();
payRestore();   /* 收银台跳回来（或刷新）时那笔单还在 localStorage：先问一次钱到没到，别让人再付一遍 */
/* 調試入口只屬於開發構建：外網正式包忽略 lvl/shot/seed/bot/hold 等參數。 */
if (DEV) try {
  var q = new URLSearchParams(location.search);
  /* ?seed=N：把隨機數釘成可復現序列。同一 seed＋同一 shot 秒數必須出同一張圖，
     否則"兩張截圖不一樣"根本不能當證據——分不清是動作變了還是這局本來就不同。 */
  if (q.has('seed')) {
    var rs = (parseInt(q.get('seed'), 10) || 1) >>> 0 || 1;
    Math.random = function () { rs ^= rs << 13; rs >>>= 0; rs ^= rs >>> 17; rs ^= rs << 5; rs >>>= 0; return rs / 4294967296; };
  }
  if (q.has('lvl')) {
    startLevel(Math.min(LEVELS.length - 1, Math.max(0, parseInt(q.get('lvl'), 10) || 0)));
    if (q.get('fast') === '1') { state = 'play'; plaqueT = 0; }
    if (q.get('god') === '1') window.__GOD();
    dbg = q.get('dbg') === '1';
    animOff = Math.max(0, Math.min(3, parseInt(q.get('anim'), 10) || 0));
  }
  /* ?lost=1[&pay=granted|waiting|timeout&msg=..]：無頭截圖專用，把失敗頁與付費按鈕那幾種狀態釘出來。
     只為自證"屏幕上到底写了什么"，正式包（DEV=false）根本读不到这两个参数。 */
  if (q.has('lost')) {
    state = 'lost'; resKind = q.get('res') || 'lives';
    if (q.get('used') === '1') reviveUsed = 1;
    var patch = {};
    if (q.has('pay')) patch.state = q.get('pay');
    if (q.has('msg')) patch.msg = q.get('msg');
    if (q.has('env')) patch.env = q.get('env');
    if (q.has('order')) patch.order = q.get('order');
    if (Object.keys(patch).length) window.__PAYSET(patch);
  }
  /* ?shot=秒：無頭截圖用，先把模擬推進到指定時刻再出圖；&bot=1 讓角色自動追最近敵人（真機不走這裏） */
  if (q.has('shot') && (state === 'play' || state === 'plaque')) {
    resize();
    if (q.get('hold') === '1') freeze = 1;
    var n = Math.round((parseFloat(q.get('shot')) || 0) * 60), auto = q.get('bot') === '1';
    var lx = P.x, ly = P.y, stuck = 0, jit = 0, botRoadI = 0, botGateI = -1;
    for (var si = 0; si < n && (state === 'play' || state === 'bossin'); si++) {
      if (auto) {
        if (Math.abs(P.x - lx) + Math.abs(P.y - ly) < 1) { stuck++; } else { stuck = 0; }
        lx = P.x; ly = P.y;
        if (stuck > 30 && !(level.def.special === 'hidden' && level.hiddenStage === 0)) { jit = (jit + 1) % 4; stuck = 0; }
        var botx = null, boty = null, bds = 1e9;
        if (level.def.special === 'hidden' && level.hiddenStage === 0) {
          var targetGate = null, targetGateI = -1;
          for (var gs = 0; gs < level.gates.length; gs++) if (!level.gates[gs].broken) { targetGate = level.gates[gs]; targetGateI = gs; break; }
          if (targetGate) {
            if (targetGateI !== botGateI) { botGateI = targetGateI; botRoadI = 0; }
            var gx = cx(targetGate.c), gy = HUD + targetGate.r * T + T / 2;
            bds = Math.hypot(gx - P.x, gy - P.y);
            var road = level.hiddenRoadPath || [];
            while (botRoadI < road.length - 1 && Math.hypot(cx(road[botRoadI].c) - P.x, HUD + road[botRoadI].r * T + T / 2 - P.y) < 8) botRoadI++;
            var wp = road[botRoadI] || targetGate;
            botx = cx(wp.c); boty = HUD + wp.r * T + T / 2;
          }
        } else {
        for (var sj = 0; sj < enemies.length; sj++) {
          if (enemies[sj].k === 'arc') continue;
          var sd = Math.hypot(enemies[sj].x - cx(LORD.c), enemies[sj].y - (HUD + LORD.r * T));
          if (sd < bds) { bds = sd; botx = enemies[sj].x; boty = enemies[sj].y; }
        }
        }
        if (botx !== null) {
          var sx = botx - P.x, sy = boty - P.y, sl = Math.hypot(sx, sy) || 1;
          sx /= sl; sy /= sl;
          if (jit) { var cs = Math.cos(jit * Math.PI / 2), sn = Math.sin(jit * Math.PI / 2), rx = sx * cs - sy * sn, ry = sx * sn + sy * cs; sx = rx; sy = ry; }
          setDirFromVec(sx * 26, sy * 26);
          var atGate = level.def.special === 'hidden' && level.hiddenStage === 0 && bds < P.h.reach * T + 8;
          pad.down = !atGate; pad.moved = atGate ? 0 : 20;
        }
      }
      update(1 / 60);
    }
  }
} catch (e) {
  /* 這段調試塊整個包在 try 裏：真拋異常時畫面會停在第 0 幀，看起來像"跑完了但什麼都沒發生"。
     把異常掛到全局，截圖工具必須把它念出來，否則假綠。 */
  window.__SHOTERR = '' + ((e && (e.stack || e.message)) || e);
}
requestAnimationFrame(loop);
})();
