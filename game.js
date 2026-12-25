// 純遊戲邏輯＋角色 SVG：host / player / duel 共用，node test.js 也能直接跑
// 每個角色：groups 裡每組最多戴一件（頭上一頂、脖子一條），other 是其餘配件
const MAX_ITEMS = 8;                                  // 配件數 1–8，乘數 1–10，乘積不超過 100

function shuffle(arr, rng = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// 1–100 洗牌後切成 25 張、每張 4 個數字，跟實體桌遊一樣
function makeBoard(rng = Math.random) {
    const nums = shuffle(Array.from({ length: 100 }, (_, i) => i + 1), rng);
    return Array.from({ length: 25 }, (_, i) => nums.slice(i * 4, i * 4 + 4));
}

// 大字盤面：每題重洗，9 張各一個數字；干擾數字取答案附近，才需要真的算對
function makeBigBoard(answer, rng = Math.random) {
    const lo = Math.max(1, answer - 6);
    const others = shuffle(Array.from({ length: 13 }, (_, i) => lo + i).filter((n) => n !== answer), rng).slice(0, 8);
    return shuffle([answer, ...others], rng).map((n) => [n]);
}

function pickItems(rng = Math.random, char = 'croc', maxItems = MAX_ITEMS) {
    const c = CHARS[char];
    const count = 1 + Math.floor(rng() * maxItems);
    const pool = shuffle([...c.groups.map((g) => g[Math.floor(rng() * g.length)]), ...c.other], rng);
    return pool.slice(0, count);
}

// 乘數卡每 3 題換一張，跟桌遊「疊上新的乘數卡」的節奏差不多
function makeRound(n, prevMult, rng = Math.random, char = 'croc', set = {}) {
    const mult = (n - 1) % 3 === 0 || !prevMult ? 1 + Math.floor(rng() * 10) : prevMult;
    const round = { n, items: pickItems(rng, char, set.maxItems || MAX_ITEMS), mult, char, op: set.op || 'mul' };
    if (set.board === 'big') round.board = makeBigBoard(answerOf(round), rng);
    return round;
}

function answerOf(round, op = round.op) {
    const k = round.items.length;
    return op === 'count' ? k : op === 'add' ? k + round.mult : k * round.mult;
}

// 大字盤面跟著題目走，25 張盤面整局固定
function boardOf(round, gameBoard) { return (round && round.board) || gameBoard; }

const OP_SIGN = { add: '+', mul: '×' };
function equationText(round) {
    const k = round.items.length;
    return round.op === 'count' ? `一共 ${k} 件` : `${k} ${OP_SIGN[round.op]} ${round.mult} = ${answerOf(round)}`;
}
function promptText(round) {
    const name = CHARS[round.char || 'croc'].name;
    return round.op === 'count' ? `${name}身上有幾件配件？` : `數一數${name}身上的配件，${OP_SIGN[round.op]} 乘數卡，找出答案！`;
}

function findCard(board, answer) {
    return board.findIndex((card) => card.includes(answer));
}

// 依名次給分：第 1 名 3 分、第 2 名 2 分、其他答對 1 分；答錯 0 分
// ranked = false 時不比快，答對一律 1 分
const RANK_POINTS = [3, 2];
function scoreAnswers(answers, correctCard, ranked = true) {
    const correct = Object.entries(answers || {})
        .filter(([, a]) => a && a.card === correctCard)
        .sort((x, y) => x[1].at - y[1].at);
    const pts = {};
    Object.keys(answers || {}).forEach((uid) => { pts[uid] = 0; });
    correct.forEach(([uid], i) => { pts[uid] = ranked ? RANK_POINTS[i] ?? 1 : 1; });
    return pts;
}

// ── 角色 SVG：方塊動畫畫風（深咖啡墨線 #3A2E2A、圓角方塊身、左上高光、豆豆眼、腮紅、影片色票）──
// 原點在腳底中央，身體 210×320、圓角 74；底圖分層畫（'base' 一定畫），配件依 items 開關
const INK = '#3A2E2A';
const stk = (w) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const BODY_RECT = 'x="-105" y="-320" width="210" height="320" rx="74"';
let svgClipSeq = 0;

const CROC_PARTS = [
    // 尾巴＋背刺（在身體後方）
    ['base', `<path d="M84,-34 Q152,-38 164,-126 Q132,-102 96,-88 Z" fill="#4E9C95" ${stk(5)}/><path d="M114,-96 l16,-14 l-2,22 M136,-110 l15,-14 l-2,22" fill="#E8A33A" ${stk(3.5)}/>`],
    ['tailbow', `<path d="M154,-126 l-22,-13 v26 z M154,-126 l22,-13 v26 z" fill="#F28C8C" ${stk(4)}/><circle cx="154" cy="-126" r="6" fill="#E5533D" ${stk(3.5)}/>`],
    // 雙腳
    ['base', `<rect x="-62" y="-14" width="26" height="36" rx="8" fill="#6CBF84" ${stk(4.5)}/><rect x="36" y="-14" width="26" height="36" rx="8" fill="#6CBF84" ${stk(4.5)}/>`],
    ['socks', `<rect x="-62" y="0" width="26" height="16" fill="#9B7BD0" ${stk(3.5)}/><rect x="36" y="0" width="26" height="16" fill="#9B7BD0" ${stk(3.5)}/><rect x="-62" y="0" width="26" height="5" fill="#F08A3C"/><rect x="36" y="0" width="26" height="5" fill="#F08A3C"/>`],
    ['boots', `<path d="M-64,12 h30 v14 h-36 a6,6 0 0 1 6,-14z" fill="#4F86C6" ${stk(4)}/><path d="M34,12 h30 v14 h-36 a6,6 0 0 1 6,-14z" fill="#4F86C6" ${stk(4)}/>`],
    // 方塊身體＋奶油肚皮＋底部陰影帶
    ['base', `<defs><clipPath id="__CLIP__"><rect ${BODY_RECT}/></clipPath></defs><rect ${BODY_RECT} fill="#6CBF84"/><g clip-path="url(#__CLIP__)"><ellipse cx="0" cy="-115" rx="76" ry="102" fill="#F3DDA6" ${stk(3.5)}/><rect x="-105" y="-76" width="210" height="76" fill="${INK}" opacity=".09"/></g>`],
    // 上衣／褲子／皮帶（裁切在身體內）
    ['shirt', `<g clip-path="url(#__CLIP__)"><rect x="-105" y="-186" width="210" height="122" fill="#FFFBF1" ${stk(4)}/><path d="M-36,-186 Q0,-152 36,-186" fill="#6CBF84" ${stk(4)}/></g>`],
    ['pants', `<g clip-path="url(#__CLIP__)"><path d="M-105,-68 h210 v68 h-86 l-19,-22 l-19,22 h-86 z" fill="#4F86C6" ${stk(4)}/></g>`],
    ['belt', `<g clip-path="url(#__CLIP__)"><rect x="-105" y="-74" width="210" height="18" fill="#9B7BD0" ${stk(3.5)}/></g><rect x="-14" y="-78" width="28" height="26" rx="4" fill="#F2C14E" ${stk(4)}/><rect x="-6" y="-71" width="12" height="12" rx="2" fill="#FFFBF1" ${stk(2.5)}/>`],
    // 身體外框＋左上高光＋眼睛／腮紅／鱷魚微笑牙齒
    ['base', `<rect ${BODY_RECT} fill="none" ${stk(5.5)}/><path d="M-76,-296 Q-92,-282 -92,-254" fill="none" stroke="#FFFBF1" stroke-width="8" stroke-linecap="round" opacity=".82"/><ellipse cx="-42" cy="-254" rx="9" ry="10" fill="${INK}"/><ellipse cx="42" cy="-254" rx="9" ry="10" fill="${INK}"/><circle cx="-45" cy="-258" r="2.8" fill="#FFFBF1"/><circle cx="39" cy="-258" r="2.8" fill="#FFFBF1"/><ellipse cx="-66" cy="-232" rx="14" ry="8" fill="#F28C8C" opacity=".55"/><ellipse cx="66" cy="-232" rx="14" ry="8" fill="#F28C8C" opacity=".55"/><path d="M-46,-222 Q0,-198 46,-222" fill="none" ${stk(4.5)}/><polygon points="-24,-213 -16,-199 -8,-210" fill="#FFFBF1" ${stk(3)}/><polygon points="8,-210 16,-199 24,-213" fill="#FFFBF1" ${stk(3)}/>`],
    // 耳環／項鍊／領結
    ['earring', `<circle cx="110" cy="-254" r="10" fill="none" stroke="#F08A3C" stroke-width="5"/><circle cx="110" cy="-254" r="10" fill="none" ${stk(2)}/>`],
    ['necklace', `<path d="M-54,-186 Q0,-138 54,-186" fill="none" ${stk(4.5)}/><circle cx="0" cy="-152" r="14" fill="#F2C14E" ${stk(4)}/><text x="0" y="-146" font-size="16" font-weight="900" text-anchor="middle" fill="${INK}" font-family="sans-serif">$</text>`],
    ['bowtie', `<path d="M0,-182 l-26,-15 v30 z M0,-182 l26,-15 v30 z" fill="#E5533D" ${stk(4)}/><circle cx="0" cy="-182" r="7" fill="#F2C14E" ${stk(3.5)}/>`],
    // 火柴手臂＋手＋手錶＋包包
    ['base', `<path d="M-102,-152 Q-132,-130 -138,-92 M102,-152 Q132,-130 138,-92" fill="none" ${stk(5.5)}/><circle cx="-138" cy="-92" r="11" fill="#6CBF84" ${stk(4)}/><circle cx="138" cy="-92" r="11" fill="#6CBF84" ${stk(4)}/>`],
    ['watch', `<rect x="-10" y="-7" width="20" height="14" rx="3" fill="#F2C14E" ${stk(3.5)} transform="translate(130 -112) rotate(-60)"/><circle cx="130" cy="-112" r="4" fill="#FFFBF1" ${stk(2)}/>`],
    ['bag', `<path d="M-154,-88 Q-138,-116 -122,-88" fill="none" ${stk(4.5)}/><rect x="-166" y="-88" width="56" height="38" rx="7" fill="#C9A274" ${stk(4)}/><path d="M-166,-72 h56" ${stk(3)}/>`],
    // 頭上配件三選一
    ['hat', `<ellipse cx="0" cy="-316" rx="148" ry="20" fill="#F2C14E" ${stk(4.5)}/><path d="M-68,-318 Q-60,-394 0,-394 Q60,-394 68,-318 Z" fill="#F2C14E" ${stk(4.5)}/><rect x="-66" y="-338" width="132" height="14" fill="#E5533D" ${stk(3.5)}/>`],
    ['cap', `<path d="M-82,-314 Q0,-394 82,-314 Z" fill="#4F86C6" ${stk(4.5)}/><path d="M36,-322 h86 a8,8 0 0 1 0,16 h-94 z" fill="#3E7F79" ${stk(4.5)}/>`],
    ['hairbow', `<path d="M-56,-322 l-26,-16 v32 z M-56,-322 l26,-16 v32 z" fill="#F28C8C" ${stk(4)}/><circle cx="-56" cy="-322" r="7" fill="#E5533D" ${stk(3.5)}/>`],
];

// ── 摺耳貓：照影片定稿配色與比例改寫成 SVG ──
const whiskers = [-1, 1].map((sd) => [0, 1, 2].map((i) => {
    const y0 = -230 + i * 11;
    return `M${sd * 63},${y0} Q${sd * 105},${y0 - 6 + i * 4} ${sd * 131},${y0 - 8 + i * 8}`;
}).join(' ')).join(' ');
const CAT_PARTS = [
    ['base', `<path d="M80,-30 Q160,-40 150,-130" fill="none" stroke="${INK}" stroke-width="26" stroke-linecap="round"/><path d="M80,-30 Q160,-40 150,-130" fill="none" stroke="#F3DDA6" stroke-width="16" stroke-linecap="round"/>`],
    ['tailbow', `<path d="M150,-132 l-22,-13 v26 z M150,-132 l22,-13 v26 z" fill="#F28C8C" ${stk(3.5)}/><circle cx="150" cy="-132" r="6" fill="#E5533D" ${stk(3.5)}/>`],
    ['base', `<rect x="-62" y="-14" width="26" height="36" rx="8" fill="#F3DDA6" ${stk(4.5)}/><rect x="36" y="-14" width="26" height="36" rx="8" fill="#F3DDA6" ${stk(4.5)}/>`],
    ['socks', `<rect x="-62" y="0" width="26" height="16" fill="#9B7BD0" ${stk(3.5)}/><rect x="36" y="0" width="26" height="16" fill="#9B7BD0" ${stk(3.5)}/><rect x="-62" y="0" width="26" height="5" fill="#F08A3C"/><rect x="36" y="0" width="26" height="5" fill="#F08A3C"/>`],
    ['boots', `<path d="M-64,12 h30 v14 h-36 a6,6 0 0 1 6,-14z" fill="#4F86C6" ${stk(3.5)}/><path d="M34,12 h30 v14 h-36 a6,6 0 0 1 6,-14z" fill="#4F86C6" ${stk(3.5)}/>`],
    ['base', `<defs><clipPath id="__CLIP__"><rect ${BODY_RECT}/></clipPath><linearGradient id="__BLUSH__" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0A060" stop-opacity=".55"/><stop offset="1" stop-color="#F0A060" stop-opacity="0"/></linearGradient></defs><rect ${BODY_RECT} fill="#F3DDA6"/><rect x="-105" y="-320" width="210" height="60" fill="url(#__BLUSH__)" clip-path="url(#__CLIP__)"/>`],
    ['coat', `<g clip-path="url(#__CLIP__)"><rect x="-105" y="-170" width="210" height="170" fill="#EDCF8E"/><rect x="-105" y="-64" width="210" height="64" fill="${INK}" opacity=".08"/></g><path d="M4,-160 Q6,-96 3,-6" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="3"/>${[-122, -80, -38].map((y) => `<circle cx="-10" cy="${y}" r="9" fill="#FFFBF1" ${stk(3)}/>`).join('')}<rect x="-20" y="-7" width="40" height="14" rx="4" fill="#E6E2D8" ${stk(3)} transform="translate(63 -26) rotate(22)"/><rect x="-20" y="-7" width="40" height="14" rx="4" fill="#E6E2D8" ${stk(3)} transform="translate(-63 -26) rotate(-22)"/>`],
    ['belt', `<g clip-path="url(#__CLIP__)"><rect x="-105" y="-62" width="210" height="16" fill="#9B7BD0" ${stk(3)}/></g><rect x="-12" y="-66" width="24" height="24" rx="3" fill="none" stroke="#F2C14E" stroke-width="4.5"/>`],
    ['base', `<rect ${BODY_RECT} fill="none" ${stk(5.5)}/><path d="M-76,-296 Q-92,-282 -92,-254" fill="none" stroke="#FFFBF1" stroke-width="7" stroke-linecap="round" opacity=".75"/><path d="M99,-298 Q121,-290 117,-262 Q103,-270 91,-268 Z" fill="#F3DDA6" ${stk(4)}/><path d="M-99,-298 Q-121,-290 -117,-262 Q-103,-270 -91,-268 Z" fill="#F3DDA6" ${stk(4)}/><path d="M-50,-256 A8,8 0 0 0 -34,-256 Z M34,-256 A8,8 0 0 0 50,-256 Z" fill="${INK}"/><path d="M-64,-254 L-22,-257 M20,-258 L62,-255" ${stk(4.5)}/><ellipse cx="-66" cy="-232" rx="13" ry="7.5" fill="#F28C8C" opacity=".45"/><ellipse cx="66" cy="-232" rx="13" ry="7.5" fill="#F28C8C" opacity=".45"/><path d="M-7,-234 Q0,-237 7,-234 Q2,-225 0,-225 Q-2,-225 -7,-234 Z" fill="${INK}"/><path d="M0,-225 V-220 M0,-220 Q-6,-214 -13,-218 M0,-220 Q6,-214 13,-218 ${whiskers}" fill="none" ${stk(3.5)}/>`],
    ['glasses', `<circle cx="-42" cy="-254" r="21" fill="#fff" fill-opacity=".25" ${stk(4)}/><circle cx="42" cy="-254" r="21" fill="#fff" fill-opacity=".25" ${stk(4)}/><path d="M-21,-256 Q0,-264 21,-256" fill="none" ${stk(4)}/>`],
    ['earring', `<circle cx="112" cy="-256" r="8" fill="none" stroke="#F08A3C" stroke-width="4.5"/>`],
    ['scarf', `<path d="M-111,-190 Q0,-170 111,-190 L109,-158 Q0,-136 -109,-158 Z" fill="#9E2F4E" ${stk(4)}/><g transform="translate(-55 -162) rotate(7)"><rect x="-18" y="0" width="36" height="84" rx="6" fill="#9E2F4E" ${stk(4)}/><path d="M-12,84 l1,14 M-4,84 l1,14 M4,84 l1,14 M12,84 l1,14" ${stk(3)}/></g>`],
    ['bowtie', `<path d="M0,-178 l-26,-15 v30 z M0,-178 l26,-15 v30 z" fill="#4F86C6" ${stk(3.5)}/><circle cx="0" cy="-178" r="6" fill="#3E7F79" ${stk(3.5)}/>`],
    ['base', `<path d="M-100,-150 Q-130,-130 -138,-92 M100,-150 Q130,-130 138,-92" fill="none" ${stk(5.5)}/>`],
    ['coat', `<circle cx="-134" cy="-104" r="12" fill="#EDCF8E" ${stk(3.5)}/><circle cx="134" cy="-104" r="12" fill="#EDCF8E" ${stk(3.5)}/>`],
    ['base', `<circle cx="-138" cy="-92" r="10.5" fill="#F3DDA6" ${stk(4)}/><circle cx="138" cy="-92" r="10.5" fill="#F3DDA6" ${stk(4)}/>`],
    ['mitten', `<circle cx="138" cy="-92" r="13" fill="#3F3D40" ${stk(3.5)}/>`],
    ['watch', `<rect x="-8" y="-6" width="16" height="12" rx="3" fill="#F2C14E" ${stk(3)} transform="translate(-130 -112) rotate(60)"/>`],
    ['bag', `<path d="M-152,-88 Q-138,-114 -124,-88" fill="none" ${stk(4)}/><rect x="-164" y="-88" width="52" height="36" rx="5" fill="#C9A274" ${stk(3.5)}/>`],
    ['beanie', `<path d="M-94.5,-308 Q-92.4,-382 10.5,-384 Q88.2,-380 98.7,-308 Z" fill="#6E6D72" ${stk(4)}/><path d="M-52,-324 Q-58,-354 -32,-376 M0,-324 Q0,-354 0,-376 M52,-324 Q58,-354 32,-376" fill="none" stroke="${INK}" stroke-opacity=".25" stroke-width="3"/><rect x="-105" y="-328" width="210" height="30" rx="14" fill="#FFFBF1" ${stk(4)}/><circle cx="97" cy="-342" r="21" fill="#FFFBF1" ${stk(4)}/>`],
    ['strawhat', `<ellipse cx="0" cy="-316" rx="150" ry="20" fill="#F2C14E" ${stk(4)}/><path d="M-70,-318 Q-62,-395 0,-395 Q62,-395 70,-318 Z" fill="#F2C14E" ${stk(4)}/><rect x="-68" y="-338" width="136" height="14" fill="#E5533D" ${stk(3)}/>`],
    ['hairbow', `<path d="M-60,-322 l-26,-16 v32 z M-60,-322 l26,-16 v32 z" fill="#F28C8C" ${stk(3.5)}/><circle cx="-60" cy="-322" r="7" fill="#E5533D" ${stk(3.5)}/>`],
];

const CHARS = {
    croc: {
        name: '鱷魚', emoji: '🐊', viewBox: '-175 -400 350 432', parts: CROC_PARTS,
        groups: [['hat', 'cap', 'hairbow']],
        other: ['bowtie', 'necklace', 'shirt', 'pants', 'belt', 'bag', 'watch', 'earring', 'socks', 'boots', 'tailbow'],
    },
    cat: {
        name: '摺耳貓', emoji: '🐱', viewBox: '-175 -400 350 432', parts: CAT_PARTS,
        groups: [['beanie', 'strawhat', 'hairbow'], ['scarf', 'bowtie']],
        other: ['coat', 'mitten', 'glasses', 'earring', 'bag', 'belt', 'socks', 'boots', 'tailbow', 'watch'],
    },
};

function charSVG(items, char = 'croc') {
    const c = CHARS[char] || CHARS.croc;
    const on = new Set(items || []);
    const seq = ++svgClipSeq;
    const body = c.parts
        .filter(([id]) => id === 'base' || on.has(id))
        .map(([, svg]) => svg)
        .join('')
        .replace(/__CLIP__/g, `charClip_${seq}`)
        .replace(/__BLUSH__/g, `charBlush_${seq}`);
    return `<svg viewBox="${c.viewBox}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${c.name}">${body}</svg>`;
}
function boardHTML(board) {
    const big = board[0].length === 1;
    return `<div class="board${big ? ' big' : ''}">${board.map((card, i) =>
        `<button class="ncard" data-card="${i}">${card.map((n) => `<span>${n}</span>`).join('')}</button>`
    ).join('')}</div>`;
}

// ── 難度設定：三種預設，也可以逐項調 ──
const PRESETS = {
    elder: { op: 'count', board: 'big', secs: 0, maxItems: 5, ranked: false },
    kid: { op: 'add', board: 'full', secs: 30, maxItems: 8, ranked: true },
    adult: { op: 'mul', board: 'full', secs: 10, maxItems: 8, ranked: true },
};
const PRESET_NAMES = { elder: '長者', kid: '兒童', adult: '一般' };
const SETTING_FIELDS = [
    ['char', '角色', [['cat', '🐱 摺耳貓'], ['croc', '🐊 鱷魚']]],
    ['op', '玩法', [['count', '只數配件'], ['add', '數完加乘數'], ['mul', '數完乘乘數']]],
    ['board', '盤面', [['big', '大字 9 張'], ['full', '25 張（1–100）']]],
    ['secs', '計時', [[0, '不計時'], [30, '30 秒'], [20, '20 秒'], [10, '10 秒']]],
    ['maxItems', '配件', [[5, '最多 5 件'], [8, '最多 8 件']]],
    ['ranked', '計分', [[false, '答對就 1 分'], [true, '越快分越高']]],
];
const DEFAULT_SETTINGS = { char: 'cat', ...PRESETS.kid };

function settingsHTML(cur, skip = []) {
    const presets = Object.keys(PRESETS).map((k) => `<button type="button" class="btn alt" data-preset="${k}">${PRESET_NAMES[k]}</button>`).join('');
    const fields = SETTING_FIELDS.filter(([key]) => !skip.includes(key)).map(([key, label, opts]) =>
        `<label>${label} <select data-set="${key}">${opts.map(([v, t]) => `<option value="${v}"${String(cur[key]) === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`
    ).join('');
    return `<div class="settings"><div class="row">快速選：${presets}</div><div class="row">${fields}</div></div>`;
}

const parseSetting = (key, v) => (key === 'secs' || key === 'maxItems' ? Number(v) : key === 'ranked' ? v === 'true' : v);

// 表單改了就寫回 cur（同一個物件），畫面重畫時再用 cur 畫，選過的值不會跳掉
function bindSettings(root, cur) {
    const sync = () => root.querySelectorAll('[data-set]').forEach((el) => { el.value = String(cur[el.dataset.set]); });
    root.querySelectorAll('[data-set]').forEach((el) => {
        el.onchange = () => { cur[el.dataset.set] = parseSetting(el.dataset.set, el.value); saveSettings(cur); };
    });
    root.querySelectorAll('[data-preset]').forEach((b) => {
        b.onclick = () => { Object.assign(cur, PRESETS[b.dataset.preset]); saveSettings(cur); sync(); };
    });
}

// 記住上次的設定只是方便，讀不到就用預設
function loadSettings() {
    try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('outfit-settings') || '{}') }; } catch { return { ...DEFAULT_SETTINGS }; }
}
function saveSettings(cur) { try { localStorage.setItem('outfit-settings', JSON.stringify(cur)); } catch { /* 私密模式存不了就算了 */ } }

if (typeof module !== 'undefined') {
    module.exports = { shuffle, makeBoard, makeBigBoard, pickItems, makeRound, answerOf, boardOf, equationText, findCard, scoreAnswers, charSVG, CHARS, MAX_ITEMS, PRESETS };
}
