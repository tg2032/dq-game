/* dq_game.html 自動テスト (依存なし: node dq_game.test.js)
 * DOM/タイマー/乱数をスタブ化し、ゲームのスクリプトをそのまま実行して検証する。
 */
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const HTML = process.env.DQ_HTML || path.join(__dirname, "dq_game.html");
const JS = process.env.DQ_JS || path.join(path.dirname(HTML), "dq_game.js");
const DATA = path.join(path.dirname(JS), "dq_data.js");
const src = fs.existsSync(JS) ? (fs.existsSync(DATA) ? fs.readFileSync(DATA, "utf8") + "\n" : "") + fs.readFileSync(JS, "utf8") : fs.readFileSync(HTML, "utf8").match(/<script>([\s\S]*)<\/script>/)[1];

/* ---------- スタブ ---------- */
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeEnv(seed) {
  const els = {}, listeners = {}, store = {};
  const rng = mulberry32(seed || 1);
  let now = 0, nextId = 1, timers = [];
  class El {
    constructor(id) {
      this.id = id; this.children = []; this.style = {}; this.dataset = {}; this.onclick = null;
      this._cls = new Set(); this._text = ""; this._html = ""; this.listeners = {};
      const self = this;
      this.classList = {
        add: c => self._cls.add(c), remove: c => self._cls.delete(c),
        contains: c => self._cls.has(c), toggle: (c, f) => { (f === undefined ? !self._cls.has(c) : f) ? self._cls.add(c) : self._cls.delete(c); }
      };
    }
    get textContent() { return this._text; } set textContent(v) { this._text = String(v); }
    get innerHTML() { return this._html; } set innerHTML(v) { this._html = String(v); if (v === "") this.children = []; }
    get innerText() { return this._text || this._html; }
    appendChild(c) { this.children.push(c); return c; }
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
    getContext() { return ctx2d; }
    click() { if (this.onclick) this.onclick({ stopPropagation() {}, preventDefault() {} }); (this.listeners.click || []).forEach(f => f({ preventDefault() {}, stopPropagation() {} })); }
  }
  const ctx2d = new Proxy({}, { get: (t, k) => k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const get = id => els[id] || (els[id] = new El(id));
  const document = {
    getElementById: get,
    querySelector: sel => get("q:" + sel),
    querySelectorAll: () => [],
    createElement: () => new El("new" + nextId++),
    documentElement: get("html"), body: get("body"), hidden: false
  };
  class FakeAudio {
    constructor() { this.currentTime = 0; this.state = "running"; this.destination = {}; }
    resume() {}
    createOscillator() { return { connect() {}, start() {}, stop() {}, frequency: { setValueAtTime() {} } }; }
    createGain() { return { connect() {}, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} } }; }
  }
  const win = {
    addEventListener: (t, f) => (listeners[t] = listeners[t] || []).push(f),
    AudioContext: FakeAudio
  };
  const sandbox = {
    document, window: win, AudioContext: FakeAudio, console,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    location: { reload() { sandbox.__reloaded = true; } },
    requestAnimationFrame: () => 0,
    setTimeout: (f, ms) => { const id = nextId++; timers.push({ id, at: now + (ms || 0), f, rep: 0 }); return id; },
    setInterval: (f, ms) => { const id = nextId++; timers.push({ id, at: now + ms, f, rep: ms }); return id; },
    clearTimeout: id => { timers = timers.filter(t => t.id !== id); },
    clearInterval: id => { timers = timers.filter(t => t.id !== id); },
    btoa, atob,
    Math: Object.assign(Object.create(Math), { random: rng }),
    Date: class extends Date { static now() { return 1.7e12 + now; } }
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(src, ctx, { filename: "dq_game.html" });
  const env = {
    ctx, els, store, get,
    run: code => vm.runInContext(code, ctx),
    tick(ms) {
      const end = now + ms;
      for (;;) {
        let next = null;
        for (const t of timers) if (t.at <= end && (!next || t.at < next.at)) next = t;
        if (!next) break;
        now = Math.max(now, next.at);
        if (next.rep) next.at += next.rep; else timers = timers.filter(t => t !== next);
        next.f();
      }
      now = end;
    },
    key(k, mods) { (listeners.keydown || []).forEach(f => f({ key: k, preventDefault() {}, ...mods })); },
    fire(type, ev) { (listeners[type] || []).forEach(f => f(ev || {})); },
    cmds() { return get("cmdbox").children.map(b => b.textContent); },
    pressCmd(label) { const b = get("cmdbox").children.find(b => b.textContent.includes(label)); if (!b) throw new Error("コマンドなし: " + label + " / " + env.cmds()); b.onclick({ stopPropagation() {} }); },
    pressA() { get("a-btn").listeners.click.forEach(f => f({ preventDefault() {} })); },
    /* 条件が満たされるまで会話送り・コマンド選択をしながら進める */
    play(cond, maxMs, onCmd) {
      const limit = now + (maxMs || 600000);
      while (now < limit && !cond()) {
        env.tick(30);
        if (env.run("typing||!!sayCb")) env.pressA();
        else if (get("cmdbox").classList.contains("show") && onCmd) onCmd();
      }
      return cond();
    }
  };
  return env;
}

/* ---------- テスト基盤 ---------- */
const results = [];
const [SHARD, SHARDS] = (process.env.DQ_SHARD || "1/1").split("/").map(Number); // 例: DQ_SHARD=2/4 で 4分の1ずつ
let testNo = 0;
function test(name, fn) {
  if (testNo++ % SHARDS !== SHARD - 1) return;
  try { fn(); results.push([true, name]); console.log("  ok   " + name); }
  catch (e) { results.push([false, name]); console.log("  FAIL " + name + "\n         " + (e && e.message)); }
}
function assert(c, m) { if (!c) throw new Error(m || "assertion failed"); }

function newPlayer(env, lv, wi, ai, opts = {}) {
  const k = lv - 1;
  env.run(`S.lv=${lv};S.maxhp=${Math.round(24 + k * 6.5)};S.hp=S.maxhp;S.maxmp=${Math.round(7 + k * 2.5)};S.mp=S.maxmp;
    S.atk=${3 + 2 * k};S.def=${Math.round(2 + 1.5 * k)};S.wi=${wi};S.ai=${ai};S.herb=${opts.herb ?? 5};S.mwater=${opts.mw ?? 3};
    S.tactic=${JSON.stringify(opts.tactic === undefined ? "inochi" : opts.tactic)};S.metKing=true;`);
}

function start(seed) {
  const env = makeEnv(seed);
  env.get("btn-new").onclick();      // スロット選択画面
  env.run("startNewIn(0)");
  return env;
}

/* ================= テスト ================= */
console.log("== マップ・データ ==");
test("全マップが矩形で、開始位置が歩ける", () => {
  const env = start(1);
  env.run(`for(const k in MAPS){const m=MAPS[k];for(const r of m)if(r.length!==m[0].length)throw new Error(k+" が矩形でない");}`);
  assert(env.run(`isWalk(MAPS.field[S.y][S.x],"field")`), "開始位置が歩行不可");
  assert(env.run(`S.mode`) === "walk", "開始時モードが walk でない");
});

test("宝箱は全て CHEST_FIXED に登録され、到達可能", () => {
  const env = start(1);
  const r = env.run(`(()=>{
    const bad=[];
    const reach=(m,sx,sy,mapName,blk)=>{const seen=new Set([sx+","+sy]),q=[[sx,sy]];
      while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+","+ny;
        if(ny<0||ny>=m.length||nx<0||nx>=m[0].length||seen.has(k)||blk.has(k))continue;
        const ch=m[ny][nx];if(!isWalk(ch,mapName))continue;if(ch==="6")continue;seen.add(k);q.push([nx,ny]);}}return seen;};
    const maps={field:[7,5,new Set(["19,20"])],dungeon:[21,23,new Set(["17,13"])]};
    for(const mn in maps){const m=MAPS[mn],[sx,sy,blk]=maps[mn],seen=reach(m,sx,sy,mn,blk);
      m.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==="7"){const key=mn+":"+x+","+y;
        if(!CHEST_FIXED[key])bad.push("未登録 "+key);if(!seen.has(x+","+y))bad.push("到達不可 "+key);}}));}
    const ids=Object.keys(CHEST_FIXED);
    ids.forEach(k=>{const[mn,xy]=k.split(":");const[x,y]=xy.split(",").map(Number);if(MAPS[mn][y][x]!=="7")bad.push("宝箱でない座標 "+k);});
    return bad;})()`);
  assert(r.length === 0, r.join(" / "));
});

test("氷・塔・神殿: 宝箱は全て登録済みで、ボスの先の2個以外は最初から到達でき、ボスを倒せば全て届く", () => {
  const env = start(2);
  const r = env.run(`(()=>{
    const bad=[];
    const reach=(mn,blocked)=>{const m=MAPS[mn],seen=new Set(["10,14"]),q=[[10,14]];
      while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+","+ny;
        if(ny<0||ny>=m.length||nx<0||nx>=m[0].length||seen.has(k)||(blocked&&k==="10,3"))continue;
        const ch=m[ny][nx];if(!isWalk(ch,mn)||ch==="6")continue;seen.add(k);q.push([nx,ny]);}}return seen;};
    for(const mn of ["ice","tower","temple"]){
      const before=reach(mn,true),after=reach(mn,false);
      MAPS[mn].forEach((row,y)=>[...row].forEach((c,x)=>{if(c!=="7")return;const k=x+","+y;
        if(!CHEST_FIXED[mn+":"+k])bad.push("未登録 "+mn+":"+k);
        if(!after.has(k))bad.push("到達不可 "+mn+":"+k);
        if(!before.has(k)&&!(y===1))bad.push("ボス前に届かない "+mn+":"+k);}));
    }
    return bad;})()`);
  assert(r.length === 0, r.join(" / "));
});

test("ダンジョンのひめの隣に到達できる", () => {
  const env = start(1);
  const ok = env.run(`(()=>{const m=MAPS.dungeon,seen=new Set(["21,23"]),q=[[21,23]];
    while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+","+ny;
      if(seen.has(k)||k==="17,13"||!m[ny]||!isWalk(m[ny][nx]||"5","dungeon")||m[ny][nx]==="6")continue;seen.add(k);q.push([nx,ny]);}}
    return seen.has("17,12");})()`);
  assert(ok, "ひめの手前 (17,12) に到達できない");
});

console.log("== 基本操作 ==");
test("開始直後に上へ動ける / 木には入れない", () => {
  const env = start(1);
  env.run(`S.x=7;S.y=5;S.rx=7;S.ry=5;safeSteps=999;`);
  env.run(`tryMove("up")`);
  assert(env.run(`S.y`) === 4, "上に動けない");
  env.run(`S.rx=S.x;S.ry=S.y;S.x=6;S.y=6;S.rx=6;S.ry=6;`); // (6,6) の右は木
  env.run(`tryMove("right")`);
  assert(env.run(`S.x`) === 6, "木を通り抜けた");
});

test("話しかけてから歩き去ると、古い会話の続きが消える", () => {
  const env = start(1);
  env.tick(2000); // 開始メッセージの表示を終わらせる
  env.run(`S.map="town";S.x=5;S.y=5;S.rx=5;S.ry=5;S.dir="up";setupNPCs();safeSteps=999;`);
  env.pressA(); env.tick(800);
  assert(env.run(`!!sayCb`), "ぶきやの会話が始まっていない");
  env.run(`tryMove("right")`);
  assert(env.run(`sayCb===null`), "移動後も sayCb が残っている");
  env.pressA(); env.tick(800);
  assert(!env.cmds().length, "歩き去ったのにショップが開いた");
});

test("BGM: OFF→マップ移動→ON で再生が始まる", () => {
  const env = start(1);
  env.get("btn-bgm").onclick();                       // OFF
  assert(env.run(`bgmOn`) === false, "OFFにならない");
  env.run(`S.map="town";playBgm("town")`);            // OFF中に町へ移動
  env.get("btn-bgm").onclick();                       // ON
  assert(env.run(`bgmOn&&bgmMode==="town"&&!!bgmTimer`), "ONにしても再生されない");
});

test("数字キーでコマンドを選べる", () => {
  const env = start(5);
  env.run(`startBattle({terrain:"0"})`); env.tick(800);
  env.play(() => env.cmds().length > 0, 20000);
  const hp0 = env.run(`B.hp`);
  env.key("1"); env.tick(800);
  assert(env.run(`!B||B.hp<${hp0}`), "数字キー1で攻撃されていない");
});

console.log("== 戦闘 ==");
test("通常戦闘に勝つと経験値とゴールドが増える", () => {
  const env = start(3);
  newPlayer(env, 6, 2, 2, { tactic: null });
  env.run(`startBattle({terrain:"0"})`); env.tick(800);
  const g0 = env.run(`S.gold`);
  const won = env.play(() => env.run(`S.mode`) === "walk", 120000, () => { try { env.pressCmd("たたかう"); } catch (e) { } });
  assert(won, "戦闘が終わらない");
  assert(env.run(`S.gold`) > g0 && env.run(`S.kills`) === 1, "報酬が入っていない");
});

test("経験値が足りるとレベルアップし、HP/MPが全回復する", () => {
  const env = start(4);
  newPlayer(env, 3, 1, 1, { tactic: null });
  env.run(`S.hp=1;S.exp=expNeed()-1;startBattle({terrain:"0"})`); env.tick(800);
  env.run(`B.hp=1`);
  env.play(() => env.run(`S.mode`) === "walk", 120000, () => { try { env.pressCmd("たたかう"); } catch (e) { } });
  assert(env.run(`S.lv`) === 4, "レベルが上がっていない");
  assert(env.run(`S.hp===S.maxhp&&S.mp===S.maxmp`), "全回復していない");
});

test("敗北すると町で復活し、所持金が半分になる", () => {
  const env = start(6);
  newPlayer(env, 1, 0, 0, { tactic: null, herb: 0 });
  env.run(`S.gold=100;S.hp=1;startBattle({fixed:9})`); env.tick(800);
  env.play(() => env.run(`S.map`) === "town" && env.run(`S.mode`) === "walk", 120000, () => { try { env.pressCmd("たたかう"); } catch (e) { } });
  assert(env.run(`S.map`) === "town", "町に戻っていない");
  assert(env.run(`S.gold`) === 50, "所持金が半分になっていない: " + env.run(`S.gold`));
});

/* ---- ボス戦: 勝率の統計テスト (バランスの回帰検知) ---- */
function bossWinRate(lv, wi, ai, n) {
  let win = 0;
  for (let i = 0; i < n; i++) {
    const env = start(1000 + i * 7);
    newPlayer(env, lv, wi, ai);
    env.run(`S.map="dungeon";setupNPCs();`);
    env.run(`startBattle({fixed:9,after:"dragon"})`); env.tick(800);
    env.play(() => env.run(`S.mode`) !== "battle" && env.run(`S.mode`) !== "trans" && env.cmds().length > 0, 600000);
    if (env.run(`S.map`) === "town") continue;              // ドラゴンに敗北
    env.pressCmd("魔王と たたかう"); env.tick(800);
    env.play(() => { const m = env.run(`S.mode`); return m === "clear" || env.run(`S.map`) === "town" || (m === "walk" && env.run(`S.kills`) >= 2); }, 900000);
    if (env.run(`S.kills`) >= 2) win++;
  }
  return win / n;
}
console.log("== ボス戦 (ドラゴン→魔王の連戦, 自動戦闘 いのちだいじに) ==");
const N = 60;
const r10 = bossWinRate(10, 2, 2, N), r12 = bossWinRate(12, 3, 3, N), r14 = bossWinRate(14, 4, 4, N);
console.log(`     Lv10 装備2: ${(r10 * 100).toFixed(0)}%  Lv12 装備3: ${(r12 * 100).toFixed(0)}%  Lv14 装備4: ${(r14 * 100).toFixed(0)}%`);
test("魔王戦: 準備不足(Lv10・はがね装備)では勝率が低い", () => assert(r10 <= 0.5, `勝率 ${(r10 * 100).toFixed(0)}% が高すぎる`));
test("魔王戦: Lv12・ほのお装備なら十分勝てる", () => assert(r12 >= 0.6, `勝率 ${(r12 * 100).toFixed(0)}% が低すぎる`));
test("魔王戦: Lv14・最強装備ならほぼ勝てる", () => assert(r14 >= 0.9, `勝率 ${(r14 * 100).toFixed(0)}% が低すぎる`));


console.log("== セーブスロット ==");
test("スロットは独立していて、概要が表示される", () => {
  const env = start(11);
  newPlayer(env, 5, 1, 1); env.run(`S.gold=111;save()`);       // スロット1
  env.run(`startNewIn(1)`); newPlayer(env, 9, 2, 2); env.run(`S.gold=999;save()`); // スロット2
  assert(env.run(`readSlot(0).lv`) === 5 && env.run(`readSlot(1).lv`) === 9, "スロットが混ざった");
  assert(env.run(`readSlot(2)`) === null, "空スロットが null でない");
  env.get("btn-new").onclick();
  assert(env.get("overlay").innerHTML.includes("Lv9") && env.get("overlay").innerHTML.includes("からっぽ"), "スロット概要が出ない");
  env.run(`loadFrom(0)`);
  assert(env.run(`S.gold`) === 111 && env.run(`curSlot`) === 0, "スロット1を読めない");
  env.run(`loadFrom(1)`);
  assert(env.run(`S.gold`) === 999 && env.run(`curSlot`) === 1, "スロット2を読めない");
});

test("つづきから: 空スロットは選べず、上書き・消去は2度押しで確定", () => {
  const env = start(12);
  env.run(`save()`);                                          // スロット1に保存
  env.get("btn-load").onclick();
  assert(env.get("overlay").innerHTML.includes("id='slot1' disabled"), "空スロットが無効化されていない");
  env.get("btn-new").onclick();                               // 新規: 既存スロットを上書き
  env.run(`S.lv=7;save()`);
  env.get("btn-new").onclick();
  env.get("slot0").onclick();                                 // 1回目: 確認表示のみ
  assert(env.run(`readSlot(0).lv`) === 7, "1回目の押下で上書きされた");
  env.get("slot0").onclick();                                 // 2回目: 実行
  assert(env.run(`readSlot(0).lv`) === 1, "2回目で上書きされない");
  env.get("btn-new").onclick();
  env.get("del0").onclick(); assert(env.run(`readSlot(0)`) !== null, "1回目の押下で消去された");
  env.get("del0").onclick(); assert(env.run(`readSlot(0)`) === null, "2回目で消去されない");
});

test("タイトル画面では キーや十字ボタンを押しても 動かず、セーブも上書きされない", () => {
  const env = makeEnv(14);
  const saved = JSON.stringify({ map: "town", x: 9, y: 10, lv: 20, hp: 90, maxhp: 90, mp: 40, maxmp: 40, atk: 50, def: 30, exp: 0, gold: 5000, wi: 4, ai: 4, herb: 1, mwater: 0, metKing: true, kills: 300, steps: 5000, flag: { chest: {} }, mode: "walk", t0: 1, ptime: 5000, bossTurn: 0 });
  env.store["dq_save2"] = saved;
  for (const k of ["ArrowLeft", "ArrowLeft", "ArrowLeft", "a", "ArrowDown", "z", "x", "Enter"]) { env.run(`S.rx=S.x;S.ry=S.y;`); env.key(k); env.tick(500); }
  for (let i = 0; i < 4; i++) { env.run(`S.rx=S.x;S.ry=S.y;tryMove("left")`); env.tick(500); }
  assert(env.store["dq_save2"] === saved, "タイトル画面の操作で セーブが上書きされた");
  assert(env.run(`S.mode`) === "title" && env.run(`S.x`) === 7 && env.run(`S.y`) === 5, "タイトル画面で主人公が動いた");
  env.run(`loadFrom(0)`);
  assert(env.run(`S.lv`) === 20 && env.run(`S.mode`) === "walk", "このあと つづきから 読み込めない");
});

test("あそびかたを 開いている間は 動かず、閉じると 動ける", () => {
  const env = start(15); env.tick(2000);
  env.run(`safeSteps=999;S.map="field";S.x=7;S.y=5;S.rx=7;S.ry=5;setupNPCs();`);
  env.get("btn-help").onclick();
  env.key("ArrowUp"); env.tick(500); env.run(`tryMove("up")`); env.pressA(); env.tick(500);
  assert(env.run(`S.y`) === 5, "あそびかたの 裏で 動いた");
  env.key("Escape"); env.tick(500);
  assert(env.get("help").classList.contains("hidden"), "Escで 閉じない");
  env.run(`tryMove("up")`);
  assert(env.run(`S.y`) === 4, "閉じたあと 動けない");
});

test("旧セーブ(キー dq_save2)がスロット1として読める", () => {
  const env = makeEnv(13);
  env.store["dq_save2"] = JSON.stringify({ map: "town", x: 9, y: 10, lv: 4, hp: 30, maxhp: 30, mp: 5, maxmp: 5, atk: 8, def: 5, exp: 0, gold: 77, wi: 1, ai: 1, herb: 1, mwater: 0, metKing: true, kills: 3, steps: 50, flag: { chest: {} }, mode: "walk", t0: 1, ptime: 5000, bossTurn: 0 });
  env.run(`loadFrom(0)`);
  assert(env.run(`S.lv`) === 4 && env.run(`S.map`) === "town", "旧セーブを読めない");
});

console.log("== ステータス・図鑑・敵 ==");
test("つよさ・そうび・じゅもんの詳細ページが表示できる", () => {
  const env = start(14);
  newPlayer(env, 6, 2, 1, { tactic: null }); env.tick(2000);
  const pages = [0, 1, 2].map(i => { env.run(`showDetail(${i})`); env.tick(1500); return env.get("msgbox").textContent; });
  env.pressA(); env.tick(100);
  assert(pages[0].includes("つよさ Lv6") && pages[0].includes("こうげき"), "つよさページ");
  assert(pages[1].includes("はがねのつるぎ") && pages[1].includes("つぎの ぶき"), "そうびページ");
  assert(pages[2].includes("ギラ") && pages[2].includes("？？？"), "じゅもんページ(未習得は伏せる)");
  assert(env.cmds().some(c => c.includes("もどる")), "もどるボタンがない");
});

test("敵データの整合性: 全敵のパラメータが正で、図鑑順に全員含まれる", () => {
  const env = start(15);
  const r = env.run(`(()=>{const bad=[];
    ENEMIES.forEach((e,i)=>{if(!(e.hp>0&&e.atk>0&&e.def>=0&&e.exp>0&&e.gold>0&&e.e&&e.n))bad.push("不正 "+i);});
    const o=DEX_ORDER.slice().sort((a,b)=>a-b);if(o.length!==ENEMIES.length||o.some((v,i)=>v!==i))bad.push("DEX_ORDER が全敵を網羅していない");
    if(DEX_ORDER[DEX_ORDER.length-2]!==10||DEX_ORDER[DEX_ORDER.length-1]!==32)bad.push("魔王→裏ボスの順で最後になっていない");
    return bad;})()`);
  assert(r.length === 0, r.join(" / "));
});

test("通常の出現: 追加した敵が全て出現し、魔王・ドラゴンは通常戦に出ない", () => {
  const env = start(16);
  const seen = env.run(`(()=>{const seen=new Set();
    for(const map of ["field","dungeon","cave"])for(const lv of [1,2,3,5,6,8,9,10,12])for(const y of [3,15])for(let n=0;n<400;n++){S.map=map;S.lv=lv;S.y=y;seen.add(pickEnemy().i);}
    return [...seen].sort((a,b)=>a-b);})()`);
  for (const i of [11, 12, 13, 14, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25, 26]) assert(seen.includes(i), "敵 " + i + " が出現しない");
  assert(!seen.includes(10), "魔王が通常戦に出る");
});

test("レアスライム: 2ターン目以降に逃げることがある / 倒すと大きな報酬", () => {
  const env = start(17);
  newPlayer(env, 8, 2, 2, { tactic: null });
  env.run(`startBattle({fixed:17})`); env.tick(800);
  env.run(`S.bossTurn=5;Math.random=()=>0.0;enemyTurn()`); env.tick(1500); env.pressA(); env.tick(300);
  assert(env.run(`S.mode`) === "walk" && env.run(`B`) === null, "レアスライムが逃げない");
  assert(env.run(`S.kills`) === 0, "逃げたのに撃破扱い");
  env.run(`startBattle({fixed:17})`); env.tick(800);
  assert(env.run(`B.exp>=150&&B.def>=20`), "レア敵の報酬/防御が設定されていない");
});

console.log("== 通常戦のバランス ==");
function lossRate(map, lv, wi, ai, y, n) {
  let loss = 0;
  for (let i = 0; i < n; i++) {
    const env = start(5000 + i * 13);
    newPlayer(env, lv, wi, ai);
    env.run(`S.map="${map}";S.y=${y};S.hp=S.maxhp;S.mp=S.maxmp;`);
    env.run(`startBattle({terrain:"0"})`); env.tick(800);
    env.play(() => env.run(`S.mode`) === "walk" || env.run(`S.map`) === "town" && env.run(`S.mode`) !== "battle", 300000);
    if (env.run(`S.hp`) <= env.run(`Math.ceil(S.maxhp/2)`) && env.run(`S.map`) === "town" && "${map}" !== "town") loss++;
  }
  return loss / n;
}
const areas = [["field", 3, 1, 1, 15, "Lv3 フィールド"], ["field", 6, 2, 2, 15, "Lv6 フィールド"], ["dungeon", 6, 2, 2, 8, "Lv6 魔王城"], ["dungeon", 9, 2, 2, 8, "Lv9 魔王城"], ["dungeon", 11, 3, 3, 8, "Lv11 魔王城"]];
for (const [map, lv, wi, ai, y, label] of areas) {
  const r = lossRate(map, lv, wi, ai, y, 80);
  test(`通常戦の敗北率が低い (${label}): ${(r * 100).toFixed(0)}%`, () => assert(r <= 0.08, `敗北率 ${(r * 100).toFixed(0)}% が高すぎる`));
}

{ // 対照実験: 明らかに力不足なら敗北が検出できること(テスト自体の健全性)
  const r = lossRate("dungeon", 1, 0, 0, 8, 40);
  test(`(対照) Lv1で魔王城に入ると敗北が検出される: ${(r * 100).toFixed(0)}%`, () => assert(r >= 0.5, "敗北を検出できていない"));
}
console.log("== クエスト・会話・音量 ==");
function talkTo(env, type) { // 町のNPCの隣に立って話しかける
  env.tick(2000); // 直前のメッセージ表示を終わらせる
  if (env.run(`typing||!!sayCb`)) { env.pressA(); env.tick(300); }
  env.run(`S.map="town";setupNPCs();S.mode="walk";`);
  const n = env.run(`npcs.find(n=>n.t==="${type}")`);
  env.run(`S.x=${n.x - 1};S.y=${n.y};S.rx=S.x;S.ry=S.y;S.dir="right";safeSteps=999;`);
  env.pressA(); env.tick(3000);
}
test("町の新NPCは歩ける床の上にいて、通路をふさがない", () => {
  const env = start(21);
  env.run(`S.map="town";setupNPCs();`);
  const bad = env.run(`npcs.filter(n=>n.t!=="church"&&(!isWalk(TOWN[n.y][n.x],"town")||TOWN[n.y][n.x]==="6")).map(n=>n.t)`);
  assert(bad.length === 0, "不正な位置: " + bad);
  // 町の入口から全NPCの隣へ到達できる
  const ok = env.run(`(()=>{const m=TOWN,blk=new Set(npcs.map(n=>n.x+","+n.y)),seen=new Set(["2,12"]),q=[[2,12]];
    while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+","+ny;
      if(seen.has(k)||blk.has(k)||!m[ny]||!isWalk(m[ny][nx]||"4","town")||m[ny][nx]==="6")continue;seen.add(k);q.push([nx,ny]);}}
    return npcs.every(n=>[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>seen.has((n.x+dx)+","+(n.y+dy))));})()`);
  assert(ok, "到達できないNPCがいる");
});

test("クエストA: スライム10匹で報酬(受注前の討伐は数えない)", () => {
  const env = start(22);
  env.run(`S.dex[0]={s:20,k:20};S.gold=0;S.herb=0`);
  talkTo(env, "boy"); env.pressA(); env.tick(300);
  env.pressCmd("うける"); env.tick(1500);
  assert(env.run(`S.quests.A.st`) === 1, "受注できていない");
  env.run(`S.dex[0].k+=9`); env.run(`S.mode="walk"`);
  env.tick(2000); env.pressA(); env.tick(2000);
  assert(env.run(`S.quests.A.st`) === 1 && env.get("msgbox").textContent.includes("9/10"), "進行表示が違う: " + env.get("msgbox").textContent);
  env.run(`S.dex[0].k+=1`);
  talkTo(env, "boy");
  assert(env.run(`S.quests.A.st`) === 2 && env.run(`S.gold`) === 150 && env.run(`S.herb`) === 3, "報酬が違う");
  talkTo(env, "boy");
  assert(env.run(`S.gold`) === 150, "報酬が二重に出た");
});

test("クエストB: Lv3未満では出ず、きんいろスライム撃破でMP+8", () => {
  const env = start(23);
  env.run(`S.lv=2`); talkTo(env, "sage");
  assert(env.run(`!S.quests.B`) && !env.cmds().length, "Lv2で依頼が出た");
  env.run(`S.lv=3;S.maxmp=10;S.mp=10`); talkTo(env, "sage"); env.pressA(); env.tick(300);
  env.pressCmd("うける"); env.tick(1500);
  env.run(`S.dex[17]={s:1,k:1}`);
  talkTo(env, "sage");
  assert(env.run(`S.quests.B.st`) === 2 && env.run(`S.maxmp`) === 18 && env.run(`S.mwater`) === 4, "報酬が違う");
});

test("クエストC: 宝箱を全て開けると おまもり(守+3)と1000G", () => {
  const env = start(24);
  env.run(`S.gold=0;S.def=5`);
  talkTo(env, "girl"); env.pressA(); env.tick(300);
  env.pressCmd("うける"); env.tick(1500);
  env.run(`S.flag.chest["izumi:1,1"]=true;for(const k in CHEST_FIXED)S.flag.chest[k]=true;`); // 泉などは数えない
  talkTo(env, "girl");
  assert(env.run(`S.quests.C.st`) === 2 && env.run(`S.def`) === 8 && env.run(`S.gold`) === 1000, "報酬が違う");
});

test("クエスト一覧ページと、旧セーブ(quests無し)の互換", () => {
  const env = start(25);
  env.run(`showDetail(3)`); env.tick(1500);
  assert(env.get("msgbox").textContent.includes("うけているクエストは ない"), "空の一覧が出ない");
  env.run(`S.quests.A={st:1,base:0};S.quests.C={st:2,base:0};showDetail(3)`); env.tick(1500);
  const t = env.get("msgbox").textContent;
  assert(t.includes("🔸 スライムたいじ") && t.includes("✅ たからばこ めぐり"), "一覧の表示が違う: " + t);
  const env2 = makeEnv(26);
  env2.store["dq_save2"] = JSON.stringify({ map: "town", x: 9, y: 10, lv: 4, hp: 30, maxhp: 30, mp: 5, maxmp: 5, atk: 8, def: 5, exp: 0, gold: 1, wi: 0, ai: 0, herb: 1, mwater: 0, metKing: true, kills: 0, steps: 0, flag: { chest: {} }, mode: "walk", t0: 1, ptime: 0, bossTurn: 0 });
  env2.run(`loadFrom(0)`);
  assert(env2.run(`typeof S.quests==="object"`), "quests が補われない");
});

test("村人は毎回 ちがう うわさ話をする(複数種類)", () => {
  const env = start(27);
  const lines = env.run(`(()=>{const set=new Set();for(let i=0;i<200;i++)set.add(npcText({t:"villager"}));return set.size;})()`);
  assert(lines >= 5, "うわさ話の種類が少ない: " + lines);
});

test("おんりょう: ボタンで 大→中→小 と切り替わり、保存される", () => {
  const env = start(28);
  assert(env.run(`volLv`) === 0, "初期値が大でない");
  env.get("btn-vol").onclick(); assert(env.run(`volLv`) === 1 && env.get("btn-vol").textContent === "🔉", "中にならない");
  env.get("btn-vol").onclick(); assert(env.run(`volLv`) === 2 && env.get("btn-vol").textContent === "🔈", "小にならない");
  env.get("btn-vol").onclick(); assert(env.run(`volLv`) === 0, "大に戻らない");
  env.get("btn-vol").onclick();
  assert(env.store["dq_vol"] === "1", "保存されない");
  env.run(`ac()`);
  assert(env.run(`MG&&MG.gain.value`) === 0.55, "マスター音量が反映されない");
  const env2 = makeEnv(29); Object.assign(env2.store, env.store);
  const env3 = (() => { const e = makeEnv(30); return e; })();
  assert(env3.run(`volLv`) === 0, "別環境へ漏れた");
});

console.log("== 水晶のほこら (新ダンジョン) ==");
test("ほこらの地図: 宝箱は登録済みで、番人の先の2個以外は最初から到達できる", () => {
  const env = start(41);
  const r = env.run(`(()=>{const m=MAPS.cave,bad=[];
    const reach=blk=>{const seen=new Set(["10,16"]),q=[[10,16]];
      while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+","+ny;
        if(seen.has(k)||blk.has(k)||!m[ny]||!isWalk(m[ny][nx]||"5","cave")||m[ny][nx]==="6")continue;seen.add(k);q.push([nx,ny]);}}return seen;};
    const before=reach(new Set(["10,3"])),after=reach(new Set());
    const chests=[];m.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==="7")chests.push([x,y]);}));
    chests.forEach(([x,y])=>{if(!CHEST_FIXED["cave:"+x+","+y])bad.push("未登録 "+x+","+y);if(!after.has(x+","+y))bad.push("到達不可 "+x+","+y);});
    const behind=chests.filter(([x,y])=>!before.has(x+","+y)).map(c=>c.join(","));
    return {bad,behind,n:chests.length,exit:m[17][10],start:m[16][10]};})()`);
  assert(r.bad.length === 0, r.bad.join(" / "));
  assert(r.n === 6 && r.behind.sort().join("|") === "12,1|8,1", "番人の奥の宝箱が想定と違う: " + r.behind);
  assert(r.exit === "6" && r.start === "0", "出口/開始位置が不正");
});

test("フィールドの洞くつ入口(C)に到達でき、入る→出るで元の位置に戻る", () => {
  const env = start(42);
  env.run(`safeSteps=999;S.x=5;S.y=23;S.rx=5;S.ry=23;`);
  env.run(`tryMove("down")`);
  assert(env.run(`S.map`) === "cave" && env.run(`S.x`) === 10 && env.run(`S.y`) === 16, "ほこらに入れない");
  env.run(`S.rx=S.x;S.ry=S.y;S.x=10;S.y=16;S.rx=10;S.ry=16;`);
  env.run(`tryMove("down")`);
  assert(env.run(`S.map`) === "field" && env.run(`S.x`) === 5 && env.run(`S.y`) === 23, "出口の遷移が違う");
  // 入口は最初の位置から歩いて到達できる
  const ok = env.run(`(()=>{const m=FIELD,seen=new Set(["7,5"]),q=[[7,5]];
    while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+","+ny;
      if(seen.has(k)||!m[ny]||!isWalk(m[ny][nx]||"1","field"))continue;if(nx>=20&&nx<=25&&ny>=20&&ny<=26)continue;seen.add(k);q.push([nx,ny]);}}
    return seen.has("5,24");})()`);
  assert(ok, "洞くつの入口に到達できない");
});

test("番人: 倒す前は通路をふさぎ、倒すと消えて報酬・フラグが残る", () => {
  const env = start(43);
  newPlayer(env, 12, 3, 3, { tactic: "gangan" });
  env.run(`S.map="cave";S.x=10;S.y=5;S.rx=10;S.ry=5;S.dir="up";setupNPCs();safeSteps=999;`);
  assert(env.run(`npcs.some(n=>n.t==="guardian")`), "番人がいない");
  env.run(`S.y=4;S.ry=4;`);                                   // 番人(10,3)の前
  env.run(`tryMove("up")`);
  assert(env.run(`S.y`) === 4, "番人をすり抜けた");
  env.tick(2000); if (env.run(`typing||!!sayCb`)) { env.pressA(); env.tick(300); }
  env.run(`S.dir="up"`); env.pressA(); env.tick(2500);
  env.play(() => env.run(`S.flag.guardian===true`), 600000);
  assert(env.run(`S.flag.guardian`) === true, "番人を倒せない");
  assert(!env.run(`npcs.some(n=>n.t==="guardian")`), "倒しても番人が残っている");
  env.play(() => !env.run(`typing||!!sayCb`), 20000, () => {});
  env.run(`S.mode="walk";S.x=10;S.y=4;S.rx=10;S.ry=4;`);
  env.run(`tryMove("up")`);
  assert(env.run(`S.y`) === 3, "倒したのに通れない");
  const save = env.store["dq_save2"];
  assert(JSON.parse(save).flag.guardian === true, "フラグが保存されていない");
});

test("たね・きのみの宝箱で能力が上がる", () => {
  const env = start(44);
  env.run(`S.map="cave";setupNPCs();S.atk=10;S.def=5;S.maxhp=30;S.hp=30;S.maxmp=10;S.mp=10;`);
  env.run(`openChest("cave:8,1")`);  assert(env.run(`S.atk`) === 13, "ちからのたね");
  env.run(`openChest("cave:7,16")`); assert(env.run(`S.def`) === 7, "まもりのたね");
  env.run(`openChest("cave:1,7")`);  assert(env.run(`S.maxhp===38&&S.hp===38`), "いのちのきのみ");
  env.run(`openChest("cave:12,1")`); assert(env.run(`S.maxmp===16&&S.mp===16`), "ふしぎなきのみ");
});

test("ほこらでも リレミトで脱出でき、ほこら専用の敵が出る", () => {
  const env = start(45);
  newPlayer(env, 9, 2, 2, { tactic: null }); env.tick(2000);
  env.run(`S.map="cave";S.x=3;S.y=5;`);
  env.run(`castFieldSpell(SPELLS.find(s=>s.id==="ril"))`);
  assert(env.run(`S.map`) === "field" && env.run(`S.x`) === 5 && env.run(`S.y`) === 23, "リレミトの行き先が違う");
  const seen = env.run(`(()=>{const set=new Set();for(const lv of [3,5,7,10])for(let i=0;i<300;i++){S.map="cave";S.lv=lv;set.add(pickEnemy().i);}return [...set];})()`);
  assert(seen.includes(19) && seen.includes(20), "どくサソリ/ひのたまが出ない");
  assert(!seen.includes(18) && !seen.includes(10), "番人/魔王が通常戦に出る");
});

function guardianRate(lv, wi, ai, n) {
  let win = 0;
  for (let i = 0; i < n; i++) {
    const env = start(7000 + i * 11);
    newPlayer(env, lv, wi, ai);
    env.run(`S.map="cave";setupNPCs();`);
    env.run(`startBattle({fixed:18,after:"guardian"})`); env.tick(800);
    env.play(() => env.run(`S.mode`) === "walk" || env.run(`S.map`) === "town", 600000);
    if (env.run(`S.flag.guardian`) === true) win++;
  }
  return win / n;
}
{
  const g5 = guardianRate(5, 1, 1, 60), g7 = guardianRate(7, 2, 2, 60), g9 = guardianRate(9, 2, 2, 60);
  console.log(`     番人の勝率  Lv5(装備1): ${(g5 * 100).toFixed(0)}%  Lv7(装備2): ${(g7 * 100).toFixed(0)}%  Lv9(装備2): ${(g9 * 100).toFixed(0)}%`);
  test("番人: Lv5では厳しく、Lv9なら安定して勝てる", () => { assert(g5 <= 0.35, `Lv5で ${(g5 * 100).toFixed(0)}% は易しすぎる`); assert(g9 >= 0.8, `Lv9で ${(g9 * 100).toFixed(0)}% は厳しすぎる`); });
}

console.log("== ほのおの火山・ふね・クリア後 ==");
const volcanoReach = (env, blockers) => env.run(`(()=>{const m=MAPS.volcano,blk=new Set(${JSON.stringify(blockers)}),seen=new Set(["12,17"]),q=[[12,17]];
  while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+","+ny;
    if(seen.has(k)||blk.has(k)||!m[ny]||!isWalk(m[ny][nx]||"5","volcano")||m[ny][nx]==="6")continue;seen.add(k);q.push([nx,ny]);}}
  const chests=[];m.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==="7")chests.push(x+","+y);}));
  return {chests,reach:chests.filter(c=>seen.has(c))};})()`);
test("火山の地図: 宝箱10個は登録済み。魔神と封印の奥の4個以外は最初から届く", () => {
  const env = start(51);
  const all = volcanoReach(env, []), gated = volcanoReach(env, ["12,5", "18,15"]);
  assert(all.chests.length === 10 && all.reach.length === 10, "宝箱の到達/個数: " + all.reach.length + "/" + all.chests.length);
  assert(env.run(`${JSON.stringify(all.chests)}.every(k=>!!CHEST_FIXED["volcano:"+k])`), "未登録の宝箱がある");
  const behind = all.chests.filter(c => !gated.reach.includes(c)).sort();
  assert(behind.join("|") === ["10,1", "14,1", "22,14", "22,16"].sort().join("|"), "封印/魔神の奥: " + behind);
  assert(env.run(`MAPS.volcano[18][12]`) === "6" && env.run(`MAPS.volcano[17][12]`) === "0", "出口/開始位置");
});

test("ふね: なければ水に入れず、あれば乗れて陸で降りる(水上は戦闘なし)", () => {
  const env = start(52);
  env.run(`safeSteps=0;S.x=10;S.y=2;S.rx=10;S.ry=2;`);
  env.run(`tryMove("right")`);
  assert(env.run(`S.x`) === 10 && env.run(`S.sail`) === false, "ふね無しで水に入れた");
  env.run(`S.boat=true;`);
  env.run(`tryMove("right")`);
  assert(env.run(`S.x`) === 11 && env.run(`S.sail`) === true, "乗れない");
  for (let r = 0; r < 40; r++) { env.run(`S.x=12;S.y=1;S.rx=12;S.ry=1;S.sail=true;safeSteps=0;`); for (let i = 0; i < 4; i++) env.run(`S.rx=S.x;S.ry=S.y;tryMove("right")`); }
  assert(env.run(`S.mode`) === "walk" && env.run(`S.sail`) === true, "水上で戦闘になった/降りてしまった");
  env.run(`S.x=11;S.y=2;S.rx=11;S.ry=2;S.sail=true;`);
  env.run(`tryMove("left")`);
  assert(env.run(`S.x`) === 10 && env.run(`S.sail`) === false, "陸で降りられない");
});

test("ふねで小島に着くと火山に入れ、出ると小島に戻る / リレミトでも戻れる", () => {
  const env = start(53);
  env.run(`S.boat=true;safeSteps=999;S.x=14;S.y=3;S.rx=14;S.ry=3;S.sail=true;`);
  env.run(`tryMove("up")`);
  assert(env.run(`S.map`) === "volcano" && env.run(`S.sail`) === false && env.run(`S.y`) === 17, "火山に入れない");
  env.run(`S.x=12;S.y=17;S.rx=12;S.ry=17;`); env.run(`tryMove("down")`);
  assert(env.run(`S.map`) === "field" && env.run(`S.x`) === 14 && env.run(`S.y`) === 2, "出口の位置が違う");
  env.run(`S.map="volcano";setupNPCs();S.lv=9;S.mp=20;S.maxmp=20;`);
  env.run(`castFieldSpell(SPELLS.find(s=>s.id==="ril"))`);
  assert(env.run(`S.map`) === "field" && env.run(`S.x`) === 14 && env.run(`S.y`) === 2, "リレミトの行き先が違う");
  const land = env.run(`(()=>{const m=FIELD,seen=new Set(["7,5"]),q=[[7,5]];
    while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+","+ny;
      if(seen.has(k)||!m[ny]||m[ny][nx]==="2"||!isWalk(m[ny][nx]||"1","field"))continue;if(nx>=20&&nx<=25&&ny>=20&&ny<=26)continue;seen.add(k);q.push([nx,ny]);}}
    return seen.has("14,2");})()`);
  assert(land === false, "陸路で小島に行けてしまう");
});

test("溶岩の床: ダメージはあるが、HPは1より下がらない", () => {
  const env = start(54);
  env.run(`S.map="volcano";setupNPCs();S.x=4;S.y=6;S.rx=4;S.ry=6;S.hp=20;S.maxhp=50;safeSteps=999;`);
  env.run(`tryMove("up")`);
  assert(env.run(`S.y`) === 5 && env.run(`S.hp`) === 14, "ダメージが違う: " + env.run(`S.hp`));
  env.run(`S.hp=3;S.rx=S.x;S.ry=S.y;tryMove("up")`);
  assert(env.run(`S.hp`) === 1 && env.run(`S.mode`) === "walk", "溶岩で死んだ/HPが1に残らない");
});

test("船長: ほこらの番人を倒すまで ふねを貸さない。貸すと即もらえる", () => {
  const env = start(55);
  talkTo(env, "captain");
  assert(!env.run(`S.boat`) && !env.cmds().length, "番人を倒す前に貸した");
  env.run(`S.flag.guardian=true`);
  talkTo(env, "captain"); env.pressA(); env.tick(300);
  env.pressCmd("うける"); env.tick(1500);
  assert(env.run(`S.boat`) === true && env.run(`S.quests.D.st`) === 2, "ふねを もらえない");
});

test("魔神: 倒すまで通路をふさぎ、倒すと消えて奥の武具(段階5)が取れる", () => {
  const env = start(56);
  newPlayer(env, 14, 4, 4, { tactic: "gangan" });
  env.run(`S.map="volcano";S.x=12;S.y=7;S.rx=12;S.ry=7;S.dir="up";setupNPCs();safeSteps=999;`);
  env.run(`S.y=6;S.ry=6;tryMove("up")`);
  assert(env.run(`S.y`) === 6, "魔神をすり抜けた");
  env.tick(2000); if (env.run(`typing||!!sayCb`)) { env.pressA(); env.tick(300); }
  env.run(`S.dir="up"`); env.pressA(); env.tick(2500);
  env.play(() => env.run(`S.flag.majin===true`), 900000);
  assert(env.run(`S.flag.majin`) === true, "魔神を倒せない");
  assert(!env.run(`npcs.some(n=>n.t==="majin")`), "倒しても残っている");
  env.run(`S.mode="walk";openChest("volcano:10,1");openChest("volcano:14,1")`);
  assert(env.run(`S.wi`) === 5 && env.run(`S.ai`) === 5, "段階5の武具が手に入らない");
});

test("ショップ: 段階5はクリア後だけ並び、段階6は並ばない", () => {
  const env = start(57);
  newPlayer(env, 12, 4, 4, { tactic: null });
  assert(env.run(`nextWeap()`) === null && env.run(`nextArmor()`) === null, "クリア前に段階5が並ぶ");
  env.run(`S.cleared=true`);
  assert(env.run(`nextWeap().n`) === "りゅうのつるぎ" && env.run(`nextArmor().n`) === "りゅうのよろい", "クリア後に並ばない");
  env.run(`S.wi=5;S.ai=5`);
  assert(env.run(`nextWeap()`) === null && env.run(`nextArmor()`) === null, "段階6がショップに並ぶ");
});

test("封印の扉: クリア前は閉じ、クリア後は裏ボス。倒すと段階6の武具へ", () => {
  const env = start(58);
  env.run(`S.map="volcano";setupNPCs();`);
  assert(env.run(`npcs.some(n=>n.x===18&&n.y===15&&n.t==="sign")`) && !env.run(`npcs.some(n=>n.t==="secret")`), "封印の扉が閉じていない");
  env.run(`S.cleared=true;setupNPCs();`);
  assert(env.run(`npcs.some(n=>n.t==="secret")`), "クリア後に裏ボスが現れない");
  newPlayer(env, 24, 5, 5, { tactic: "gangan" });
  env.run(`S.x=17;S.y=15;S.rx=17;S.ry=15;S.dir="right";safeSteps=999;`);
  env.tick(2000); if (env.run(`typing||!!sayCb`)) { env.pressA(); env.tick(300); }
  env.pressA(); env.tick(2500);
  env.play(() => env.run(`S.flag.secret===true`), 1200000);
  assert(env.run(`S.flag.secret`) === true, "裏ボスを倒せない");
  assert(env.run(`S.mode`) !== "clear" && !env.get("overlay").innerHTML.includes("CLEAR"), "裏ボス撃破でクリア画面が出た");
  env.run(`openChest("volcano:22,14");openChest("volcano:22,16")`);
  assert(env.run(`S.wi`) === 6 && env.run(`S.ai`) === 6, "段階6が手に入らない");
});

test("図鑑コンプのクエストと、つよくてニューゲームでのふね・クリア引き継ぎ", () => {
  const env = start(59);
  talkTo(env, "scholar"); env.pressA(); env.tick(300); env.pressCmd("うける"); env.tick(1500);
  env.run(`DEX_ORDER.forEach(i=>{S.dex[i]={s:1,k:1}});S.gold=0;S.maxhp=30;S.hp=30;`);
  talkTo(env, "scholar");
  assert(env.run(`S.quests.E.st`) === 2 && env.run(`S.gold`) === 3000 && env.run(`S.maxhp`) === 50, "図鑑コンプ報酬が違う");
  env.run(`S.boat=true;S.cleared=true;ngPlus()`);
  assert(env.run(`S.boat&&S.cleared&&S.ng`) === true, "引き継がれない");
});

function bossRate(idx, after, lv, wi, ai, n) {
  let win = 0;
  for (let i = 0; i < n; i++) {
    const env = start(9000 + i * 17);
    newPlayer(env, lv, wi, ai);
    env.run(`S.map="volcano";setupNPCs();`);
    env.run(`startBattle({fixed:${idx},after:"${after}"})`); env.tick(800);
    env.play(() => env.run(`S.mode`) === "walk" || env.run(`S.map`) === "town", 900000);
    if (env.run(`S.flag.${after}`) === true) win++;
  }
  return win / n;
}
{
  const m11 = bossRate(31, "majin", 11, 3, 3, 50), m13 = bossRate(31, "majin", 13, 4, 4, 50);
  const s18 = bossRate(32, "secret", 18, 5, 5, 40), s22 = bossRate(32, "secret", 22, 5, 5, 40);
  console.log(`     魔神 Lv11(装備3): ${(m11 * 100).toFixed(0)}%  Lv13(装備4): ${(m13 * 100).toFixed(0)}%   裏ボス Lv18(装備5): ${(s18 * 100).toFixed(0)}%  Lv22(装備5): ${(s22 * 100).toFixed(0)}%`);
  test("魔神: Lv11では厳しく、Lv13なら勝てる", () => { assert(m11 <= 0.5, `Lv11で ${(m11 * 100).toFixed(0)}%`); assert(m13 >= 0.7, `Lv13で ${(m13 * 100).toFixed(0)}%`); });
  test("裏ボス: Lv18では厳しく、Lv22なら勝てる", () => { assert(s18 <= 0.5, `Lv18で ${(s18 * 100).toFixed(0)}%`); assert(s22 >= 0.6, `Lv22で ${(s22 * 100).toFixed(0)}%`); });
}

console.log("== 釣り ==");
function atShore(env) { env.tick(2000); if (env.run(`typing||!!sayCb`)) { env.pressA(); env.tick(300); } env.run(`S.map="field";S.x=10;S.y=2;S.rx=10;S.ry=2;S.dir="right";S.sail=false;setupNPCs();safeSteps=999;`); }
function waitBite(env, maxMs = 6000) { for (let t = 0; t < maxMs; t += 50) { if (env.run(`fishState&&fishState.phase`) === "bite") return true; env.tick(50); } return false; }
test("水に向かってAで釣りが始まり、ヒットで押すと釣れる", () => {
  const env = start(61); atShore(env);
  env.run(`S.gold=0;S.herb=0;S.mwater=0`);
  env.pressA();
  assert(env.run(`fishState&&fishState.phase`) === "wait", "釣りが始まらない");
  assert(waitBite(env), "ヒットが来ない");
  env.pressA();
  assert(env.run(`fishState`) === null && env.run(`S.fish.n`) === 1, "釣れていない");
  assert(env.run(`S.gold+S.herb+S.mwater`) > 0, "報酬が入っていない");
});

test("釣り: 早押しは失敗、ヒットを逃すと逃げられる、移動・Bで中断", () => {
  const env = start(62); atShore(env);
  env.pressA(); env.pressA();                                    // ヒット前に押す
  assert(env.run(`fishState`) === null && env.run(`S.fish.n`) === 0, "早押しで釣れた");
  atShore(env); env.pressA(); assert(waitBite(env), "ヒット待ち");
  env.tick(1200);                                                // 押さずに見逃す
  assert(env.run(`fishState`) === null && env.run(`S.fish.n`) === 0, "見逃したのに釣れた");
  env.pressA(); env.run(`S.rx=S.x;S.ry=S.y;tryMove("left")`);
  assert(env.run(`fishState`) === null, "移動しても中断されない");
  atShore(env); env.pressA(); assert(env.run(`!!fishState`), "再開できない");
  env.key("x");
  assert(env.run(`fishState`) === null, "Bで中断できない");
  env.tick(5000);
  assert(env.run(`S.fish.n`) === 0 && env.run(`fishState`) === null, "中断後にタイマーが動いた");
});

test("釣り: ふねの上や、水のない方向では始まらない", () => {
  const env = start(63); atShore(env);
  env.run(`S.dir="left"`); env.pressA(); assert(env.run(`fishState`) === null, "陸に向かって釣りが始まった");
  env.run(`S.dir="right";S.sail=true`); env.pressA(); assert(env.run(`fishState`) === null, "ふねの上で釣りが始まった");
});

test("釣りの報酬分布: こざかな中心で、きんいろの さかなは まれ", () => {
  const env = start(64); atShore(env);
  const r = env.run(`(()=>{const cnt={};for(let i=0;i<4000;i++){const x=Math.random();const l=FISH_LOOT.find(l=>x<l.p);cnt[l.n]=(cnt[l.n]||0)+1;}return cnt;})()`);
  assert(r["こざかな"] > 1500 && r["きんいろの さかな"] > 80 && r["きんいろの さかな"] < 320, "分布が想定外: " + JSON.stringify(r));
});

test("つり名人クエスト: 受注後に10ひきで報酬", () => {
  const env = start(65);
  env.run(`S.fish.n=5`);
  talkTo(env, "fisher"); env.pressA(); env.tick(300); env.pressCmd("うける"); env.tick(1500);
  env.run(`S.fish.n=14`); talkTo(env, "fisher");
  assert(env.run(`S.quests.F.st`) === 1, "9ひきで達成扱いになった");
  env.run(`S.gold=0;S.maxhp=30;S.fish.n=15`); talkTo(env, "fisher");
  assert(env.run(`S.quests.F.st`) === 2 && env.run(`S.gold`) === 800 && env.run(`S.maxhp`) === 35, "報酬が違う");
});

test("旧セーブ(fish無し)の互換と、詳細ページの つり表示", () => {
  const env = makeEnv(66);
  env.store["dq_save2"] = JSON.stringify({ map: "town", x: 9, y: 10, lv: 4, hp: 30, maxhp: 30, mp: 5, maxmp: 5, atk: 8, def: 5, exp: 0, gold: 1, wi: 0, ai: 0, herb: 1, mwater: 0, metKing: true, kills: 0, steps: 0, flag: { chest: {} }, mode: "walk", t0: 1, ptime: 0, bossTurn: 0 });
  env.run(`loadFrom(0)`);
  assert(env.run(`S.fish.n`) === 0, "fish が補われない");
  env.tick(2000); env.run(`S.fish.n=3;showDetail(0)`); env.tick(1500);
  assert(env.get("msgbox").textContent.includes("つり:3ひき"), "つりの数が表示されない");
});

console.log("== どく・装備効果・町の施設 ==");
function enemyAttack(env, enemyIdx) { // 指定の敵に1回攻撃させる
  env.run(`S.mode="walk";B=null;startBattle({fixed:${enemyIdx}})`); env.tick(800);
  env.run(`S.tactic=null;B.atk=1;enemyTurn()`); env.tick(2500);
}
test("どく: 毒持ちの敵に毒にされ、耐性が高いほど かかりにくい", () => {
  const rate = (ai) => {
    let n = 0;
    for (let i = 0; i < 120; i++) {
      const env = start(8000 + i);
      newPlayer(env, 8, 2, ai, { tactic: null });
      env.run(`S.poison=false;S.map="cave";startBattle({fixed:19})`); env.tick(800);
      env.run(`B.atk=1;S.hp=S.maxhp;enemyTurn()`); env.tick(2500);
      if (env.run(`S.poison`)) n++;
    }
    return n / 120;
  };
  const r0 = rate(0), r3 = rate(3), r5 = rate(5);
  assert(r0 > 0.25 && r0 < 0.55, "耐性なしで ほぼ想定外: " + r0);
  assert(r3 < r0 && r3 > 0.05, "耐性50%の効きが想定外: " + r3);
  assert(r5 === 0, "どく無効の よろいで毒になった: " + r5);
});

test("どく: 歩くとHP-1(1で止まる)・戦闘では毎ターン減る・☠表示", () => {
  const env = start(71); env.tick(2000);
  env.run(`S.poison=true;S.hp=10;S.maxhp=50;safeSteps=999;S.x=7;S.y=5;S.rx=7;S.ry=5;updateStatus()`);
  assert(env.get("st-hp").textContent.includes("☠"), "☠が表示されない");
  env.run(`tryMove("up")`); assert(env.run(`S.hp`) === 9, "歩いても減らない");
  env.run(`S.hp=1;S.rx=S.x;S.ry=S.y;tryMove("up")`); assert(env.run(`S.hp`) === 1 && env.run(`S.mode`) === "walk", "毒で歩いて死んだ");
  env.run(`S.hp=40;S.maxhp=50;S.ai=0`); env.run(`S.mode="walk";B=null;startBattle({fixed:2})`); env.tick(800);
  env.run(`B.atk=1;enemyTurn()`); env.tick(2500);
  assert(env.run(`S.hp`) < 40, "戦闘中に毒ダメージが入らない");
});

test("どくの治療: どくけしそう・キアリー・宿屋・教会・王様", () => {
  const env = start(72); newPlayer(env, 6, 2, 2, { tactic: null }); env.tick(2000);
  env.run(`S.poison=true;S.antidote=1;`);
  env.run(`S.mode="walk";B=null;startBattle({terrain:"0"})`); env.tick(800);
  env.play(() => env.cmds().length > 0, 20000); env.pressCmd("どうぐ"); env.tick(300); env.pressA(); env.tick(300);
  env.pressCmd("どくけしそう"); env.tick(500);
  assert(env.run(`S.poison`) === false && env.run(`S.antidote`) === 0, "どくけしそうで治らない");
  env.run(`S.mode="walk";B=null;S.poison=true;S.mp=10;S.lv=6;castFieldSpell(SPELLS.find(s=>s.id==="kiari"))`);
  assert(env.run(`S.poison`) === false && env.run(`S.mp`) === 7, "キアリーで治らない/MP");
  env.run(`S.poison=true;S.gold=100;openInn()`); env.pressCmd("とまる"); assert(env.run(`S.poison`) === false, "宿屋で治らない");
  env.run(`S.poison=true;openChurch()`); env.tick(2500); env.pressA(); env.tick(300); env.pressCmd("どくを なおす");
  assert(env.run(`S.poison`) === false, "教会で治らない");
});

test("装備の効果: 会心率・吸血・どく耐性・自然回復", () => {
  const env = start(73); newPlayer(env, 10, 0, 0, { tactic: null });
  assert(Math.abs(env.run(`critRate()`) - 0.12) < 1e-9, "素の会心率");
  env.run(`S.wi=4`); assert(Math.abs(env.run(`critRate()`) - 0.22) < 1e-9, "勇者の剣の会心率");
  env.run(`S.wi=6`); assert(Math.abs(env.run(`critRate()`) - 0.27) < 1e-9, "永遠の剣の会心率");
  env.run(`S.wi=5;S.map="cave";S.hp=10;S.maxhp=100;startBattle({fixed:18})`); env.tick(800);
  env.run(`B.def=0;B.hp=9999;B.maxhp=9999;Math.random=()=>0.9;playerAttack()`); env.tick(2000);
  assert(env.run(`S.hp`) > 10, "吸血で回復しない");
  env.run(`S.ai=4;S.hp=50;S.maxhp=100;S.poison=false`);
  const msg = env.run(`turnEffects()`);
  assert(env.run(`S.hp`) === 51 && msg.includes("かいふく"), "自然回復が違う: " + env.run(`S.hp`));
  assert(env.run(`fxText(ARMORS[5].fx)`).includes("どく無効"), "効果の説明文");
});

const back2 = env => { env.tick(2500); env.pressA(); env.tick(2500); env.pressA(); env.tick(300); }; // 結果メッセージ→メニュー再表示
test("道具屋: どくけしそう・まとめ買い・お金が足りない時", () => {
  const env = start(74); env.tick(2000);
  env.run(`S.gold=100;S.herb=0;S.antidote=0;openItemShop()`); env.tick(2500); env.pressA(); env.tick(300);
  env.pressCmd("どくけしそう 12G"); env.tick(300);
  assert(env.run(`S.antidote`) === 1 && env.run(`S.gold`) === 88, "どくけしそうを買えない");
  back2(env); env.pressCmd("まとめがい 90G"); env.tick(300);
  assert(env.run(`S.herb`) === 0 && env.run(`S.gold`) === 88, "お金が足りないのに買えた");
  env.run(`S.gold=90`); back2(env); env.pressCmd("まとめがい 90G"); env.tick(300);
  assert(env.run(`S.herb`) === 5 && env.run(`S.gold`) === 0, "まとめ買いできない");
});

test("ぎんこう: 預け・引き出し・残高不足、敗北しても預金は減らない", () => {
  const env = start(75); env.tick(2000);
  env.run(`S.gold=500;S.bank=0;openBank()`); env.tick(3000); env.pressA(); env.tick(300);
  env.pressCmd("あずける 100G"); env.tick(300);
  assert(env.run(`S.gold`) === 400 && env.run(`S.bank`) === 100, "預けられない");
  back2(env); env.pressCmd("あずける ぜんぶ"); env.tick(300);
  assert(env.run(`S.gold`) === 0 && env.run(`S.bank`) === 500, "ぜんぶ預けられない");
  back2(env); env.pressCmd("ひきだす 100G"); env.tick(300);
  assert(env.run(`S.gold`) === 100 && env.run(`S.bank`) === 400, "引き出せない");
  newPlayer(env, 1, 0, 0, { tactic: null, herb: 0 });
  env.run(`S.mode="walk";B=null;S.hp=1;startBattle({fixed:9})`); env.tick(800);
  env.play(() => env.run(`S.map`) === "town", 120000, () => { try { env.pressCmd("たたかう"); } catch (e) { } });
  assert(env.run(`S.bank`) === 400 && env.run(`S.gold`) === 50, "敗北で預金が減った/所持金が半分でない");
});

test("うらない: 5戦だけ もらえるGが1.5倍。宿屋のごうかな部屋は経験値1.25倍", () => {
  const env = start(76); newPlayer(env, 8, 3, 3, { tactic: "gangan" }); env.tick(2000);
  env.run(`S.gold=100;openFortune()`); env.tick(2500); env.pressA(); env.tick(300); env.pressCmd("うらなう"); env.tick(300);
  assert(env.run(`S.luck`) === 5 && env.run(`S.gold`) === 50, "うらないが成立しない");
  env.run(`S.gold=0;S.mode="walk";B=null;startBattle({fixed:0})`); env.tick(800);
  env.play(() => env.run(`S.mode`) === "walk", 120000);
  assert(env.run(`S.gold`) === Math.floor(7 * 1.5) && env.run(`S.luck`) === 4, "G1.5倍/残り回数が違う: " + env.run(`S.gold`));
  env.run(`S.luck=0;S.rested=5;S.exp=0;S.lv=8;S.mode="walk";B=null;startBattle({fixed:0})`); env.tick(800);
  env.play(() => env.run(`S.mode`) === "walk", 120000);
  assert(env.run(`S.exp`) === Math.floor(8 * 1.25) && env.run(`S.rested`) === 4, "経験値1.25倍が効いていない: " + env.run(`S.exp`));
});

test("教会のかご: 次の敗北だけ所持金が減らない / 全回復の寄付", () => {
  const env = start(77); newPlayer(env, 1, 0, 0, { tactic: null, herb: 0 }); env.tick(2000);
  env.run(`S.gold=300;openChurch()`); env.tick(2500); env.pressA(); env.tick(300); env.pressCmd("かごを うける"); env.tick(300);
  assert(env.run(`S.blessed`) === true && env.run(`S.gold`) === 100, "かごを受けられない");
  env.run(`S.mode="walk";B=null;S.hp=1;startBattle({fixed:9})`); env.tick(800);
  env.play(() => env.run(`S.map`) === "town", 120000, () => { try { env.pressCmd("たたかう"); } catch (e) { } });
  assert(env.run(`S.gold`) === 100 && env.run(`S.blessed`) === false, "かごで所持金が守られていない");
  env.run(`S.gold=80;S.hp=3;S.mode="walk";openChurch()`); env.tick(2500); env.pressA(); env.tick(300); env.pressCmd("かいふく 80G"); env.tick(300);
  assert(env.run(`S.hp===S.maxhp&&S.gold===0`), "寄付で全回復しない");
});

test("新しい町のNPC(道具屋・ぎんこう・うらない師)が話しかけられ、旧セーブも読める", () => {
  const env = start(78);
  const types = env.run(`(setupNPCs(),S.map="town",setupNPCs(),npcs.map(n=>n.t))`);
  for (const t of ["item", "bank", "fortune"]) assert(types.includes(t), t + " がいない");
  const env2 = makeEnv(79);
  env2.store["dq_save2"] = JSON.stringify({ map: "town", x: 9, y: 10, lv: 4, hp: 30, maxhp: 30, mp: 5, maxmp: 5, atk: 8, def: 5, exp: 0, gold: 1, wi: 0, ai: 0, herb: 1, mwater: 0, metKing: true, kills: 0, steps: 0, flag: { chest: {} }, mode: "walk", t0: 1, ptime: 0, bossTurn: 0 });
  env2.run(`loadFrom(0)`);
  assert(env2.run(`S.bank===0&&S.antidote===0&&S.luck===0&&S.rested===0&&!S.poison&&!S.blessed`), "新フィールドが補われない");
});

console.log("== 魔法 ==");
function inBattle(env, lv, idx, opts = {}) {
  newPlayer(env, lv, opts.wi ?? 2, opts.ai ?? 2, { tactic: null });
  env.run(`S.mode="walk";B=null;S.map="${opts.map || "cave"}";S.mp=S.maxmp=60;startBattle({fixed:${idx}})`); env.tick(800);
  env.run(`B.hp=B.maxhp=${opts.hp || 5000};S.tactic=null`);
}
test("呪文データ: 全呪文に種類があり、習得レベルが昇順で、MPが正", () => {
  const env = start(81);
  const r = env.run(`(()=>{const bad=[];let prev=0;SPELLS.forEach(s=>{if(!["atk","heal","sup","field"].includes(s.t))bad.push("種類 "+s.id);if(!(s.mp>0))bad.push("MP "+s.id);if(s.minLv<prev)bad.push("順序 "+s.id);prev=s.minLv;if(s.t==="atk"&&!spellDmg(s))bad.push("威力 "+s.id);});return bad;})()`);
  assert(r.length === 0, r.join(" / "));
});

test("同じレベルで複数の呪文を覚えると、まとめて通知される(Lv7でヒャド・ルカニ)", () => {
  const env = start(82); newPlayer(env, 6, 2, 2, { tactic: null });
  env.run(`S.exp=expNeed()-1;startBattle({terrain:"0"})`); env.tick(800);
  env.run(`B.hp=0;endBattleCheck()`);
  assert(env.run(`S.lv`) === 7, "レベルが上がっていない");
  assert(env.run(`fullText`).includes("ヒャド・ルカニ"), "まとめて通知されない: " + env.run(`fullText`));
});

test("属性: 火に強い敵にはメラが半減、ヒャドが1.5倍。ゆきだるまは逆", () => {
  const env = start(83);
  inBattle(env, 12, 15);                                          // かえんトカゲ(火に強い・氷に弱い)
  assert(env.run(`elemMul("fire")`) === 0.5 && env.run(`elemMul("ice")`) === 1.5 && env.run(`elemMul()`) === 1, "トカゲの属性");
  const dmg = id => { env.run(`B.hp=5000;S.mp=60;castSpell(SPELLS.find(s=>s.id==="${id}"))`); const d = 5000 - env.run(`B.hp`); env.tick(2500); env.pressA(); env.tick(300); env.run(`S.mode="battle"`); return d; };
  const m = dmg("mera"), h = dmg("hyado");
  assert(m < h, `火に強い敵に メラ(${m}) が ヒャド(${h}) より強い`);
  inBattle(env, 12, 26);                                          // ゆきだるま(氷に強い・火に弱い)
  assert(env.run(`elemMul("fire")`) === 1.5 && env.run(`elemMul("ice")`) === 0.5, "ゆきだるまの属性");
});

test("スカラ/バイキルト: 4ターン効く。ルカニは1回だけ防御を半分にする", () => {
  const env = start(84);
  inBattle(env, 12, 2, { wi: 4 });                               // ゴブリン
  env.run(`B.def=0;Math.random=()=>0`);
  env.run(`S.tactic=null;playerAttack()`); env.tick(2500); const base = 5000 - env.run(`B.hp`);
  env.run(`B.hp=5000;S.mode="battle";bt.atk=4;playerAttack()`); env.tick(2500); const buffed = 5000 - env.run(`B.hp`);
  assert(buffed >= Math.floor(base * 1.6) - 1 && buffed > base, `バイキルトで増えない ${base}→${buffed}`);
  env.run(`bt.atk=0;bt.def=4;S.mode="battle";B.atk=40;S.hp=S.maxhp;S.ai=0`);
  const hit = flag => { env.run(`S.hp=S.maxhp;bt.defNow=${flag};B.hp=5000;S.mode="battle";`); env.run(`bt.def=${flag ? 4 : 0}`); env.run(`enemyTurn()`); env.tick(2500); return env.run(`S.maxhp-S.hp`); };
  const withBuff = hit(true), without = hit(false);
  assert(withBuff < without, `スカラで ダメージが減らない ${without}→${withBuff}`);
  env.run(`S.mode="battle";bt.def=0;B.def=20;B.lucani=false;S.mp=60;castSpell(SPELLS.find(s=>s.id==="lucani"))`); env.tick(2500);
  assert(env.run(`B.def`) === 10 && env.run(`B.lucani`) === true, "ルカニで半分にならない");
  env.run(`S.mode="battle";S.mp=60;castSpell(SPELLS.find(s=>s.id==="lucani"))`); env.tick(2500);
  assert(env.run(`B.def`) === 10, "ルカニが重ねがけできてしまった");
});

test("ラリホー: ザコは眠って攻撃してこない(2ターン)。ボスには効かない", () => {
  const env = start(85);
  inBattle(env, 12, 2);
  env.run(`Math.random=()=>0.1;S.mp=60;castSpell(SPELLS.find(s=>s.id==="rariho"))`); env.tick(2500);
  assert(env.run(`B.sleep`) === 2, "眠らない");
  env.run(`S.mode="battle";S.hp=S.maxhp;enemyTurn()`); env.tick(2500);
  assert(env.run(`S.hp===S.maxhp&&B.sleep===1`), "眠っているのに攻撃した/ターンが減らない");
  inBattle(env, 12, 31, { map: "volcano" });                      // 魔神(ボス)
  env.run(`Math.random=()=>0.1;S.mp=60;castSpell(SPELLS.find(s=>s.id==="rariho"))`); env.tick(2500);
  assert(!env.run(`B.sleep`), "ボスが眠った");
  assert(env.get("msgbox").textContent.includes("きかなかった"), "効かない旨が表示されない");
});

test("ベホマ: 戦闘中・フィールドともに全回復(Lv14で習得)", () => {
  const env = start(86); newPlayer(env, 14, 3, 3, { tactic: null }); env.tick(2000);
  env.run(`S.hp=5;S.mp=40;S.maxmp=40;S.mode="walk";castFieldSpell(SPELLS.find(s=>s.id==="behoma"))`);
  assert(env.run(`S.hp===S.maxhp&&S.mp===26`), "フィールドのベホマ: " + env.run(`S.hp+"/"+S.maxhp+" mp"+S.mp`));
  assert(env.run(`knownSpells().some(s=>s.id==="behoma")`) && !env.run(`(S.lv=13,knownSpells().some(s=>s.id==="behoma"))`), "習得レベルが違う");
});

test("呪文メニュー: 6つまでは一覧、それ以上は種類(こうげき/かいふく/ほじょ)で分かれる", () => {
  const env = start(87);
  inBattle(env, 5, 2); env.play(() => env.cmds().length > 0, 20000);
  env.pressCmd("じゅもん"); env.tick(300); env.pressA(); env.tick(300);
  assert(!env.cmds().some(c => c.includes("こうげき")) && env.cmds().some(c => c.includes("メラ")), "少数なのに種類分けされた: " + env.cmds());
  inBattle(env, 14, 2); env.play(() => env.cmds().length > 0, 20000);
  env.pressCmd("じゅもん"); env.tick(300); env.pressA(); env.tick(300);
  assert(env.cmds().some(c => c.includes("こうげき")) && env.cmds().some(c => c.includes("ほじょ")), "種類分けされない: " + env.cmds());
  env.pressCmd("こうげき"); env.tick(300); env.pressA(); env.tick(300);
  assert(env.cmds().some(c => c.includes("ベギラマ")) && !env.cmds().some(c => c.includes("スカラ")), "こうげきの一覧が違う: " + env.cmds());
});

test("自動戦闘: 火に強い敵には氷、弱点の敵には火を選ぶ", () => {
  const env = start(88);
  inBattle(env, 12, 15);
  env.run(`S.tactic="gangan";S.mp=60;S.hp=S.maxhp;autoAct()`); env.tick(2500);
  assert(env.run(`fireKind`) === "ice", "かえんトカゲに氷を使わない: " + env.run(`fireKind`));
  inBattle(env, 12, 26);
  env.run(`S.tactic="gangan";S.mp=60;S.hp=S.maxhp;autoAct()`); env.tick(2500);
  assert(env.run(`fireKind`) !== "ice", "ゆきだるまに氷を使った");
});

console.log("== パーティ(仲間) ==");
function withParty(env, ids) { env.run(`S.party=${JSON.stringify(ids)}.map(makeAlly);`); }
function partyBattle(env, lv, ids, idx, map) {
  newPlayer(env, lv, 2, 2, { tactic: null });
  withParty(env, ids);
  env.run(`S.mode="walk";B=null;S.map="${map || "cave"}";S.mp=S.maxmp=60;startBattle({fixed:${idx}})`); env.tick(800);
  env.run(`B.hp=B.maxhp=5000;B.def=0;S.tactic=null`);
}
const talkNpc = (env, type) => { env.tick(2000); if (env.run(`typing||!!sayCb`)) { env.pressA(); env.tick(300); } talkTo(env, type); };

test("仲間にする: 王様に会う前・レベル不足は断られ、条件を満たすと加入してNPCが消える", () => {
  const env = start(91);
  newPlayer(env, 1, 0, 0, { tactic: null }); env.run(`S.metKing=false`);
  talkNpc(env, "warrior"); assert(env.run(`S.party.length`) === 0 && !env.cmds().length, "王様に会う前に加入できた");
  env.run(`S.metKing=true;S.lv=1`);
  talkNpc(env, "warrior"); assert(env.run(`S.party.length`) === 0 && !env.cmds().length, "Lv不足で加入できた");
  env.run(`S.lv=2`);
  talkNpc(env, "warrior"); env.pressA(); env.tick(300); env.pressCmd("なかまにする"); env.tick(1500);
  assert(env.run(`S.party.length`) === 1 && env.run(`S.party[0].id`) === "warrior", "加入できない");
  assert(!env.run(`(setupNPCs(),npcs.some(n=>n.t==="warrior"))`), "加入後もNPCが残っている");
  env.run(`S.lv=3`); talkNpc(env, "priest");
  assert(env.run(`S.party.length`) === 1 && !env.cmds().length, "僧侶がLv3で加入できた");
  env.run(`S.lv=4`); talkNpc(env, "priest"); env.pressA(); env.tick(300); env.pressCmd("なかまにする"); env.tick(1500);
  assert(env.run(`S.party.map(a=>a.id).join()`) === "warrior,priest", "僧侶が加入できない");
});

test("仲間の能力はレベルで伸び、レベルアップで全回復・復活する", () => {
  const env = start(92); newPlayer(env, 5, 2, 2, { tactic: null }); env.run(`S.metKing=true`);
  withParty(env, ["warrior", "priest"]);
  const w5 = env.run(`S.party[0].maxhp`), p5 = env.run(`S.party[1].maxmp`);
  env.run(`S.party[0].hp=0;S.party[1].hp=3;S.exp=expNeed()-1;startBattle({terrain:"0"})`); env.tick(800);
  env.run(`B.hp=0;endBattleCheck()`);
  assert(env.run(`S.lv`) === 6, "レベルが上がらない");
  assert(env.run(`S.party[0].maxhp`) > w5 && env.run(`S.party[1].maxmp`) > p5, "能力が伸びない");
  assert(env.run(`S.party.every(a=>a.hp===a.maxhp&&a.mp===a.maxmp)`), "全回復・復活しない");
});

test("戦闘: 勇者のあとに仲間が行動し、敵は1ラウンドに1回だけ動く", () => {
  const env = start(93); partyBattle(env, 8, ["warrior"], 2);
  env.run(`S.hp=S.maxhp;Math.random=()=>0.5`);
  const hp0 = env.run(`B.hp`), me0 = env.run(`S.maxhp`);
  env.run(`playerAttack()`); env.tick(3000); env.pressA(); env.tick(300); env.pressA(); env.tick(300);
  const heroMax = env.run(`atkV()+4`);                         // 勇者1回の最大ダメージ(会心なし)
  assert(hp0 - env.run(`B.hp`) > heroMax, "仲間の攻撃が入っていない: " + (hp0 - env.run(`B.hp`)) + " <= " + heroMax);
  env.play(() => env.cmds().length > 0, 20000);
  assert(env.run(`S.bossTurn`) === 1, "敵が1ラウンドに複数回動いた: " + env.run(`S.bossTurn`));
});

test("僧侶: 傷ついた仲間を回復し、毒を治し、元気なら攻撃する", () => {
  const env = start(94); partyBattle(env, 10, ["priest"], 2);
  env.run(`S.hp=10;`); env.run(`allyAct(S.party[0],()=>{})`); env.tick(2500);
  assert(env.run(`S.hp`) > 10, "勇者を回復しない");
  env.run(`S.hp=S.maxhp;S.poison=true;`); env.run(`allyAct(S.party[0],()=>{})`); env.tick(2500);
  assert(env.run(`S.poison`) === false, "毒を治さない");
  env.run(`S.hp=S.maxhp;B.hp=5000;S.party[0].mp=20;`); env.run(`allyAct(S.party[0],()=>{})`); env.tick(2500);
  assert(env.run(`B.hp`) < 5000, "元気なときに攻撃しない");
  env.run(`S.party[0].mp=0;B.hp=5000;`); env.run(`allyAct(S.party[0],()=>{})`); env.tick(2500);
  assert(env.run(`B.hp`) < 5000, "MP切れでも殴らない");
});

test("僧侶: 火に強い敵にはヒャド、そうでなければメラを使う", () => {
  const env = start(102); partyBattle(env, 10, ["priest"], 15);    // かえんトカゲ(火に強い)
  env.run(`S.hp=S.maxhp;S.party[0].mp=30;allyAct(S.party[0],()=>{})`); env.tick(2500);
  assert(env.run(`fireKind`) === "ice" && env.run(`S.party[0].mp`) === 24, "ヒャドを選ばない: " + env.run(`fireKind`));
  partyBattle(env, 10, ["priest"], 2);                              // ゴブリン
  env.run(`S.hp=S.maxhp;S.party[0].mp=30;allyAct(S.party[0],()=>{})`); env.tick(2500);
  assert(env.run(`fireKind`) === "mera" && env.run(`S.party[0].mp`) === 26, "メラを選ばない");
});

test("仲間の攻撃で敵を倒すと、報酬が入って戦闘が終わる", () => {
  const env = start(95); partyBattle(env, 8, ["warrior"], 2);
  env.run(`B.hp=1;B.maxhp=30;S.gold=0;S.tactic=null`);
  env.run(`S.party[0].hp=S.party[0].maxhp;allyPhase(()=>{})`); env.tick(3000);
  env.play(() => env.run(`S.mode`) === "walk", 30000);
  assert(env.run(`S.mode`) === "walk" && env.run(`S.kills`) === 1 && env.run(`S.gold`) > 0, "仲間が倒しても終わらない");
});

test("敵の攻撃は仲間にも向き、倒れた仲間は狙われない。仲間がいなければ従来通り勇者のみ", () => {
  const env = start(96); partyBattle(env, 8, ["warrior", "priest"], 2);
  env.run(`S.tactic=null;B.atk=20`);
  let onAlly = 0, N = 200;
  for (let i = 0; i < N; i++) {
    env.run(`S.mode="battle";S.hp=S.maxhp;S.party.forEach(a=>{a.hp=a.maxhp});enemyCore()`); env.tick(2500);
    if (env.run(`S.hp`) === env.run(`S.maxhp`)) onAlly++;
  }
  assert(onAlly / N > 0.45 && onAlly / N < 0.85, "仲間に向く割合が想定外: " + onAlly / N);
  env.run(`S.party[0].hp=0;S.party[1].hp=0;S.mode="battle";S.hp=S.maxhp;enemyCore()`); env.tick(2500);
  assert(env.run(`S.hp`) < env.run(`S.maxhp`) && env.run(`S.party.every(a=>a.hp===0)`), "倒れた仲間が狙われた/勇者が狙われない");
  env.run(`S.party=[]`);
  env.run(`S.mode="battle";S.hp=S.maxhp;enemyCore()`); env.tick(2500);
  assert(env.run(`S.hp`) < env.run(`S.maxhp`), "ソロで勇者が狙われない");
});

test("魔王の炎は仲間にも当たり、HP0で倒れる。宿屋・教会で復活・全回復", () => {
  const env = start(97); partyBattle(env, 12, ["warrior", "priest"], 31, "volcano");
  env.run(`S.party.forEach(a=>{a.hp=5});S.hp=S.maxhp;B.atk=1;S.bossTurn=2;enemyCore()`); env.tick(3000);
  assert(env.run(`S.party.every(a=>a.hp===0)`), "炎で仲間が倒れない: " + env.run(`S.party.map(a=>a.hp)`));
  env.run(`S.mode="walk";B=null;S.gold=500;openInn()`); env.pressCmd("とまる"); env.tick(300);
  assert(env.run(`S.party.every(a=>a.hp===a.maxhp)`), "宿屋で復活しない");
  env.run(`S.party[0].hp=0;S.gold=100;openChurch()`); env.tick(2500); env.pressA(); env.tick(300); env.pressCmd("いきかえらせる"); env.tick(300);
  assert(env.run(`S.party[0].hp`) === Math.floor(env.run(`S.party[0].maxhp`) / 2) && env.run(`S.gold`) === 60, "教会の蘇生が違う");
});

test("勇者が倒れると町に戻り、仲間はHP半分で戻る", () => {
  const env = start(98); newPlayer(env, 3, 0, 0, { tactic: null, herb: 0 }); withParty(env, ["warrior"]);
  env.run(`S.party[0].hp=0;S.hp=1;S.mode="walk";B=null;startBattle({fixed:9})`); env.tick(800);
  env.run(`B.atk=999;S.tactic=null;S.party[0].hp=0`);
  env.run(`enemyCore()`); env.tick(3000); env.play(() => env.run(`S.map`) === "town", 30000, () => {});
  assert(env.run(`S.map`) === "town", "町に戻らない");
  assert(env.run(`S.party[0].hp`) === Math.max(1, Math.ceil(env.run(`S.party[0].maxhp`) / 2)), "仲間の復帰HPが違う");
});

test("パーティバー表示・フィールドでやくそう・セーブ/ロード・NG+・旧セーブ互換", () => {
  const env = start(99); newPlayer(env, 6, 2, 2, { tactic: null }); env.tick(2000);
  assert(env.get("partybar").classList.contains("hidden"), "仲間がいないのに表示されている");
  withParty(env, ["warrior", "priest"]); env.run(`S.party[0].hp=10;S.party[1].hp=0;updateStatus()`);
  const html = env.get("partybar").innerHTML;
  assert(html.includes("ガイ") && html.includes("10/") && html.includes("💤") && !env.get("partybar").classList.contains("hidden"), "パーティバー: " + html);
  env.run(`S.herb=1;S.mode="walk";showStatus()`); env.tick(2500); env.pressA(); env.tick(300);
  env.pressCmd("なかまに やくそう"); env.tick(300); env.pressA(); env.tick(300); env.pressCmd("ガイ"); env.tick(300);
  assert(env.run(`S.party[0].hp`) === 40 && env.run(`S.herb`) === 0, "仲間にやくそうが使えない: " + env.run(`S.party[0].hp`));
  env.run(`save()`);
  const env2 = makeEnv(100); Object.assign(env2.store, env.store); env2.run(`loadFrom(0)`);
  assert(env2.run(`S.party.map(a=>a.id).join()`) === "warrior,priest" && env2.run(`S.party[0].hp`) === 40, "ロードで復元されない");
  env2.run(`S.cleared=true;S.boat=true;ngPlus()`);
  assert(env2.run(`S.party.length`) === 2 && env2.run(`S.party.every(a=>a.hp===a.maxhp)`) && env2.run(`!(setupNPCs(),S.map="town",setupNPCs(),npcs.some(n=>n.t==="warrior"||n.t==="priest"))`), "NG+で仲間が引き継がれない/重複する");
  const env3 = makeEnv(101);
  env3.store["dq_save2"] = JSON.stringify({ map: "town", x: 9, y: 10, lv: 4, hp: 30, maxhp: 30, mp: 5, maxmp: 5, atk: 8, def: 5, exp: 0, gold: 1, wi: 0, ai: 0, herb: 1, mwater: 0, metKing: true, kills: 0, steps: 0, flag: { chest: {} }, mode: "walk", t0: 1, ptime: 0, bossTurn: 0 });
  env3.run(`loadFrom(0)`); assert(env3.run(`Array.isArray(S.party)&&S.party.length===0`), "旧セーブにpartyが補われない");
});

{
  const rate = (ids) => { // ドラゴン→魔王の連戦(ボス戦テストと同じ条件)
    let win = 0, N = 50;
    for (let i = 0; i < N; i++) {
      const env = start(11000 + i * 13);
      newPlayer(env, 10, 2, 2); withParty(env, ids);
      env.run(`S.map="dungeon";setupNPCs();`);
      env.run(`startBattle({fixed:9,after:"dragon"})`); env.tick(800);
      env.play(() => env.run(`S.mode`) !== "battle" && env.run(`S.mode`) !== "trans" && env.cmds().length > 0, 600000);
      if (env.run(`S.map`) === "town") continue;
      env.pressCmd("魔王と たたかう"); env.tick(800);
      env.play(() => env.run(`S.mode`) === "clear" || env.run(`S.map`) === "town" || (env.run(`S.mode`) === "walk" && env.run(`S.kills`) >= 2), 900000);
      if (env.run(`S.kills`) >= 2) win++;
    }
    return win / N;
  };
  const solo = rate([]), duo = rate(["warrior", "priest"]);
  console.log(`     ドラゴン→魔王 Lv10・はがね装備  ソロ: ${(solo * 100).toFixed(0)}%  仲間2人: ${(duo * 100).toFixed(0)}%`);
  test("仲間がいると魔王戦が明らかに楽になる(仲間は任意の助け)", () => { assert(solo <= 0.2 && duo >= solo + 0.3, `solo ${solo} / duo ${duo}`); });
}

console.log("== 3人目の仲間・仲間の装備 ==");
test("まほうつかい リノ: Lv6から加入でき、3人でいっぱいになる", () => {
  const env = start(111);
  newPlayer(env, 5, 0, 0, { tactic: null }); env.run(`S.metKing=true`);
  talkNpc(env, "mage"); assert(env.run(`S.party.length`) === 0 && !env.cmds().length, "Lv5で加入できた");
  env.run(`S.lv=6`); talkNpc(env, "mage"); env.pressA(); env.tick(300); env.pressCmd("なかまにする"); env.tick(1500);
  assert(env.run(`S.party.map(a=>a.id).join()`) === "mage", "加入できない");
  assert(!env.run(`(setupNPCs(),S.map="town",setupNPCs(),npcs.some(n=>n.t==="mage"))`), "加入後もNPCが残っている");
  env.run(`S.party=["warrior","priest","mage"].map(makeAlly);S.flag.recruit={};`);
  assert(env.run(`S.party.length`) === 3, "3人にできない");
  env.run(`S.flag.recruit={warrior:true,priest:true};S.party=["warrior","priest","mage"].map(makeAlly);`);
});

test("まほうつかい: MPがあれば最も効く攻撃呪文、弱点属性を優先。MP切れは杖で殴る", () => {
  const env = start(112); partyBattle(env, 13, ["mage"], 15);        // かえんトカゲ(火に強い・氷に弱い)
  env.run(`S.party[0].mp=60;allyAct(S.party[0],()=>{})`); env.tick(2500);
  const used1 = env.run(`60-S.party[0].mp`);
  assert(used1 > 0 && env.run(`B.hp`) < 5000, "呪文を使わない");
  partyBattle(env, 13, ["mage"], 2);                                  // ゴブリン(耐性なし)
  env.run(`S.party[0].mp=60;allyAct(S.party[0],()=>{})`); env.tick(2500);
  assert(env.run(`60-S.party[0].mp`) === 12, "耐性なしの敵に最大火力(ベギラマ)を選ばない: " + env.run(`60-S.party[0].mp`));
  env.run(`S.party[0].mp=3;B.hp=5000;allyAct(S.party[0],()=>{})`); env.tick(2500);
  assert(env.run(`S.party[0].mp`) === 3 && env.run(`B.hp`) < 5000, "MP切れで杖攻撃しない");
  env.run(`S.lv=2;S.party[0].mp=60;B.hp=5000;allyAct(S.party[0],()=>{})`); env.tick(2500);
  assert(env.run(`S.party[0].mp`) === 60, "覚えていない呪文を使った");
});

test("仲間の装備: ぶきやで買える・お金が足りないと買えない・能力に反映される", () => {
  const env = start(113); newPlayer(env, 10, 2, 2, { tactic: null }); env.tick(2000);
  withParty(env, ["warrior", "mage"]);
  const atk0 = env.run(`allyAtk(S.party[0])`), def0 = env.run(`allyDef(S.party[0])`);
  env.run(`S.gold=100;allyGear(S.party[0])`); env.tick(2500); env.pressA(); env.tick(300);
  env.pressCmd("てつのおの"); env.tick(300);
  assert(env.run(`S.party[0].w`) === 1 && env.run(`S.gold`) === 20, "武器を買えない");
  assert(env.run(`allyAtk(S.party[0])`) === atk0 + 4, "攻撃力に反映されない");
  back2(env); env.pressCmd("かわのたて"); env.tick(300);                      // 70G必要だが20Gしかない
  assert(env.run(`S.party[0].a`) === 0 && env.run(`S.gold`) === 20, "お金が足りないのに買えた");
  env.run(`S.gold=5000;S.party[0].w=4;S.party[0].a=3;allyGear(S.party[0])`); env.tick(2500); env.pressA(); env.tick(300);
  env.pressCmd("ぐんしんのよろい"); env.tick(300);
  assert(env.run(`S.party[0].a`) === 4 && env.run(`S.gold`) === 4000, "防具を買えない");
  back2(env);
  assert(env.cmds().length === 1 && env.cmds()[0].includes("もどる"), "最上位なのに買えるものがある: " + env.cmds());
  assert(env.run(`allyDef(S.party[0])`) === def0 + 16, "防御力に反映されない");
});

test("装備の効果: 杖で呪文が強くなり、鎧で敵からの被ダメージが減る", () => {
  const env = start(114); partyBattle(env, 13, ["mage"], 2);
  const dmg = w => { env.run(`S.party[0].w=${w};S.party[0].mp=60;B.hp=5000;Math.random=()=>0;allyAct(S.party[0],()=>{})`); env.tick(2500); return 5000 - env.run(`B.hp`); };
  const d0 = dmg(0), d4 = dmg(4);
  assert(d4 > d0, `杖で強くならない ${d0}→${d4}`);
  const hit = ar => { env.run(`S.mode="battle";S.party[0].a=${ar};S.party[0].hp=S.party[0].maxhp;B.atk=40;S.hp=S.maxhp;Math.random=()=>0.99;enemyCore()`); env.tick(2500); return env.run(`S.party[0].maxhp-S.party[0].hp`) || (env.run(`S.maxhp-S.hp`) ? -1 : 0); };
  env.run(`Math.random=()=>0.0`);                                    // 必ず仲間が狙われる
  const h0 = (() => { env.run(`S.mode="battle";S.party[0].a=0;S.party[0].hp=S.party[0].maxhp;B.atk=40;enemyCore()`); env.tick(2500); return env.run(`S.party[0].maxhp-S.party[0].hp`); })();
  const h4 = (() => { env.run(`S.mode="battle";S.party[0].a=4;S.party[0].hp=S.party[0].maxhp;B.atk=40;enemyCore()`); env.tick(2500); return env.run(`S.party[0].maxhp-S.party[0].hp`); })();
  assert(h0 > 0 && h4 < h0, `鎧で減らない ${h0}→${h4}`);
});

test("仲間の装備はセーブされ、NG+・旧セーブ(w/a無し)でも壊れない", () => {
  const env = start(115); newPlayer(env, 8, 2, 2, { tactic: null }); env.tick(2000);
  withParty(env, ["priest", "mage"]); env.run(`S.party[0].w=2;S.party[1].a=3;save()`);
  const env2 = makeEnv(116); Object.assign(env2.store, env.store); env2.run(`loadFrom(0)`);
  assert(env2.run(`S.party[0].w===2&&S.party[1].a===3`), "ロードで装備が復元されない");
  env2.run(`S.cleared=true;ngPlus()`);
  assert(env2.run(`S.party[0].w===2&&S.party[1].a===3&&S.party.length===2`), "NG+で装備が引き継がれない");
  const env3 = makeEnv(117);
  env3.store["dq_save2"] = JSON.stringify({ map: "town", x: 9, y: 10, lv: 6, hp: 30, maxhp: 30, mp: 5, maxmp: 5, atk: 8, def: 5, exp: 0, gold: 1, wi: 0, ai: 0, herb: 1, mwater: 0, metKing: true, kills: 0, steps: 0, flag: { chest: {} }, mode: "walk", t0: 1, ptime: 0, bossTurn: 0, party: [{ id: "warrior", hp: 40, mp: 0, maxhp: 40, maxmp: 0 }] });
  env3.run(`loadFrom(0)`);
  assert(env3.run(`S.party[0].w===0&&S.party[0].a===0&&allyAtk(S.party[0])>0`), "旧い仲間データが補われない");
});

{
  const rate = (ids) => {
    let win = 0, N = 40;
    for (let i = 0; i < N; i++) {
      const env = start(12000 + i * 13);
      newPlayer(env, 10, 2, 2); withParty(env, ids);
      env.run(`S.map="dungeon";setupNPCs();`);
      env.run(`startBattle({fixed:9,after:"dragon"})`); env.tick(800);
      env.play(() => env.run(`S.mode`) !== "battle" && env.run(`S.mode`) !== "trans" && env.cmds().length > 0, 600000);
      if (env.run(`S.map`) === "town") continue;
      env.pressCmd("魔王と たたかう"); env.tick(800);
      env.play(() => env.run(`S.mode`) === "clear" || env.run(`S.map`) === "town" || (env.run(`S.mode`) === "walk" && env.run(`S.kills`) >= 2), 900000);
      if (env.run(`S.kills`) >= 2) win++;
    }
    return win / N;
  };
  const duo = rate(["warrior", "priest"]), trio = rate(["warrior", "priest", "mage"]);
  console.log(`     ドラゴン→魔王 Lv10・はがね装備  仲間2人: ${(duo * 100).toFixed(0)}%  仲間3人: ${(trio * 100).toFixed(0)}%`);
  test("3人パーティでも、ボス戦は簡単すぎない(仲間の人数でボスが強くなる)", () => { assert(trio >= 0.3 && trio <= 0.9, `3人の勝率 ${trio}`); });
}

console.log("== 4人目の仲間・氷の洞くつ・仲間の会話 ==");
test("とうぞく ガルド: Lv8から加入でき、4人まで。5人目は断られる", () => {
  const env = start(131);
  newPlayer(env, 7, 0, 0, { tactic: null }); env.run(`S.metKing=true`);
  talkNpc(env, "thief"); assert(env.run(`S.party.length`) === 0 && !env.cmds().length, "Lv7で加入できた");
  env.run(`S.lv=8`); talkNpc(env, "thief"); env.pressA(); env.tick(300); env.pressCmd("なかまにする"); env.tick(1500);
  assert(env.run(`S.party.map(a=>a.id).join()`) === "thief", "加入できない");
  assert(!env.run(`(setupNPCs(),npcs.some(n=>n.t==="thief"))`), "加入後もNPCが残っている");
  env.run(`S.flag.recruit={warrior:true,priest:true,mage:true};S.party=["warrior","priest","mage","thief"].map(makeAlly);`);
  assert(env.run(`S.party.length`) === 4 && env.run(`MAXPARTY`) === 4, "4人にできない");
  env.run(`S.flag.recruit={};S.party=["warrior","priest","mage","thief"].map(makeAlly);setupNPCs();`);
  talkNpc(env, "warrior"); assert(env.cmds().length === 0 && env.run(`S.party.length`) === 4, "満員なのに加入できた");
});

test("とうぞく: 1回の行動で2回斬りつけ、ときどき お金を ぬすむ。装備で強くなる", () => {
  const env = start(132); partyBattle(env, 12, ["thief"], 2);
  let stole = 0, dmg = 0;
  for (let i = 0; i < 60; i++) {
    env.run(`B.hp=5000;S.gold=0;allyAct(S.party[0],()=>{})`); env.tick(2500);
    dmg += 5000 - env.run(`B.hp`); if (env.run(`S.gold`) > 0) stole++;
  }
  assert(dmg > 0 && stole > 5 && stole < 40, `ぬすむ回数が不自然 ${stole}/60`);
  const d0 = env.run(`allyAtk(S.party[0])`); env.run(`S.party[0].w=4`);
  assert(env.run(`allyAtk(S.party[0])`) > d0, "装備で強くならない");
});

test("氷の洞くつ: 宝箱は全部登録済み、女王の奥の2個以外は最初から届く。入口と出口が正しい", () => {
  const env = start(133);
  const r = env.run(`(()=>{const m=MAPS.ice,bad=[];
    const reach=blk=>{const seen=new Set(["10,14"]),q=[[10,14]];
      while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+","+ny;
        if(seen.has(k)||blk.has(k)||!m[ny]||!isWalk(m[ny][nx]||"5","ice")||m[ny][nx]==="6")continue;seen.add(k);q.push([nx,ny]);}}return seen;};
    const before=reach(new Set(["10,3"])),after=reach(new Set());
    const chests=[];m.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==="7")chests.push([x,y]);}));
    chests.forEach(([x,y])=>{if(!CHEST_FIXED["ice:"+x+","+y])bad.push("未登録 "+x+","+y);if(!after.has(x+","+y))bad.push("到達不可 "+x+","+y);});
    return {bad,behind:chests.filter(([x,y])=>!before.has(x+","+y)).map(c=>c.join(",")),n:chests.length,exit:m[16][10],start:m[14][10]};})()`);
  assert(r.bad.length === 0, r.bad.join(" / "));
  assert(r.n === 6 && r.behind.sort().join("|") === "15,1|5,1", "女王の奥の宝箱が想定と違う: " + r.behind);
  assert(r.exit === "6" && r.start === "0", "出口/開始位置が不正");
  env.run(`safeSteps=999;S.x=26;S.y=10;S.rx=26;S.ry=10;`); env.run(`tryMove("down")`);
  assert(env.run(`S.map`) === "ice" && env.run(`S.x`) === 10 && env.run(`S.y`) === 14, "洞くつに入れない");
  env.tick(2000); env.run(`S.x=10;S.y=15;S.rx=10;S.ry=15;`); env.run(`tryMove("down")`);
  assert(env.run(`S.map`) === "field" && env.run(`S.x`) === 26 && env.run(`S.y`) === 12, "出口で戻れない");
});

test("氷の洞くつの敵: 出現するのは氷の敵だけで、女王は倒すまで道をふさぐ", () => {
  const env = start(134);
  const seen = env.run(`(()=>{const set=new Set();for(const lv of [10,13,14,18])for(let i=0;i<300;i++){S.map="ice";S.lv=lv;set.add(pickEnemy().i);}return [...set].sort((a,b)=>a-b);})()`);
  assert(seen.every(i => [17, 24, 26, 33, 34, 35].includes(i)), "想定外の敵: " + seen);
  assert(seen.includes(33) && seen.includes(35), "新しい敵が出ない: " + seen);
  env.run(`S.map="ice";setupNPCs();`);
  assert(env.run(`npcs.some(n=>n.t==="queen"&&n.x===10&&n.y===3)`), "女王がいない");
  env.run(`S.flag.queen=true;setupNPCs();`);
  assert(!env.run(`npcs.some(n=>n.t==="queen")`), "倒したのに残っている");
});

test("図鑑: 新しい敵も並び、魔王・裏ボスが最後のまま", () => {
  const env = start(135);
  assert(env.run(`ENEMIES.length`) === 48 && env.run(`DEX_ORDER.length`) === 48, "敵の数が合わない");
  assert(env.run(`[33,34,35,36].every(i=>DEX_ORDER.includes(i))`), "図鑑に載っていない");
});

test("仲間の会話: 90歩ごとに仲間が話し、町では話さない。ダンジョン初入場でもひとこと", () => {
  const env = start(136); newPlayer(env, 10, 2, 2, { tactic: null }); env.tick(2000);
  withParty(env, ["warrior", "priest"]);
  env.run(`safeSteps=9999;S.map="field";S.x=12;S.y=18;S.rx=12;S.ry=18;S.steps=88;setupNPCs();sayCb=null;`);
  env.run(`tryMove("right")`); env.tick(500);
  assert(!/ガイ|ミナ/.test(env.get("msgbox").textContent), "89歩で話した");
  env.tick(3000); env.run(`S.x=12;S.y=18;S.rx=12;S.ry=18;`); env.run(`tryMove("right")`); env.tick(3000);
  assert(/ガイ|ミナ/.test(env.get("msgbox").textContent), "90歩で話さない: " + env.get("msgbox").textContent);
  assert(env.run(`banterLine()`).length > 0, "会話が空");
  env.run(`S.map="town";`); const before = env.get("msgbox").textContent;
  env.run(`S.steps=179;S.x=5;S.y=3;S.rx=5;S.ry=3;`); env.run(`tryMove("right")`); env.tick(500);
  const e2 = start(137); newPlayer(e2, 10, 2, 2, { tactic: null }); withParty(e2, ["mage"]);
  e2.run(`safeSteps=9999;S.map="field";S.x=26;S.y=10;S.rx=26;S.ry=10;`); e2.run(`tryMove("down")`); e2.tick(3000);
  assert(e2.get("msgbox").textContent.includes("リノ"), "初入場のひとことがない");
  assert(e2.run(`entryLine("ice")`) === "", "2回目も話した");
  const e3 = start(138); newPlayer(e3, 10, 2, 2, { tactic: null });
  e3.run(`safeSteps=9999;S.map="field";S.x=26;S.y=10;S.rx=26;S.ry=10;`); e3.run(`tryMove("down")`);
  assert(e3.run(`S.map`) === "ice", "仲間なしでも入れる");
});

test("4人の仲間はセーブ・ロードされ、旧データ(3人)も壊れない", () => {
  const env = start(139); newPlayer(env, 12, 2, 2, { tactic: null }); env.tick(2000);
  withParty(env, ["warrior", "priest", "mage", "thief"]); env.run(`S.party[3].w=3;S.flag.queen=true;save()`);
  const env2 = makeEnv(140); Object.assign(env2.store, env.store); env2.run(`loadFrom(0)`);
  assert(env2.run(`S.party.map(a=>a.id).join()`) === "warrior,priest,mage,thief" && env2.run(`S.party[3].w`) === 3 && env2.run(`S.flag.queen`) === true, "復元されない");
});

{
  const qRate = (lv, wi, ai, ids, n) => {
    let win = 0;
    for (let i = 0; i < n; i++) {
      const env = start(14000 + i * 19);
      newPlayer(env, lv, wi, ai); if (ids.length) withParty(env, ids);
      env.run(`S.map="ice";setupNPCs();`);
      env.run(`startBattle({fixed:36,after:"queen"})`); env.tick(800);
      env.play(() => env.run(`S.mode`) === "walk" || env.run(`S.map`) === "town", 900000);
      if (env.run(`S.flag.queen`) === true) win++;
    }
    return win / n;
  };
  const q14 = qRate(14, 4, 4, [], 40), q18 = qRate(18, 5, 5, [], 40);
  const q4 = qRate(14, 4, 4, ["warrior", "priest", "mage", "thief"], 40);
  console.log(`     女王 ソロ Lv14(装備4): ${(q14 * 100).toFixed(0)}%  Lv18(装備5): ${(q18 * 100).toFixed(0)}%   仲間4人 Lv14: ${(q4 * 100).toFixed(0)}%`);
  test("氷の女王: ソロのLv14では厳しく、Lv18なら勝てる。仲間4人でも楽勝にはならない", () => {
    assert(q14 <= 0.5, `Lv14で ${(q14 * 100).toFixed(0)}%`); assert(q18 >= 0.6, `Lv18で ${(q18 * 100).toFixed(0)}%`);
    assert(q4 >= 0.3 && q4 <= 0.9, `4人で ${(q4 * 100).toFixed(0)}%`);
  });
  const rate4 = () => {
    let win = 0, N = 40;
    for (let i = 0; i < N; i++) {
      const env = start(15000 + i * 13);
      newPlayer(env, 10, 2, 2); withParty(env, ["warrior", "priest", "mage", "thief"]);
      env.run(`S.map="dungeon";setupNPCs();`);
      env.run(`startBattle({fixed:9,after:"dragon"})`); env.tick(800);
      env.play(() => env.run(`S.mode`) !== "battle" && env.run(`S.mode`) !== "trans" && env.cmds().length > 0, 600000);
      if (env.run(`S.map`) === "town") continue;
      env.pressCmd("魔王と たたかう"); env.tick(800);
      env.play(() => env.run(`S.mode`) === "clear" || env.run(`S.map`) === "town" || (env.run(`S.mode`) === "walk" && env.run(`S.kills`) >= 2), 900000);
      if (env.run(`S.kills`) >= 2) win++;
    }
    return win / N;
  };
  const quad = rate4();
  console.log(`     ドラゴン→魔王 Lv10・はがね装備  仲間4人: ${(quad * 100).toFixed(0)}%`);
  test("4人パーティでも、ボス戦は簡単すぎない", () => { assert(quad >= 0.3 && quad <= 0.9, `4人の勝率 ${quad}`); });
}

test("仲間イベント: 条件のLvで まちに入ると1回だけ起き、報酬が入る。仲間がいないと起きない", () => {
  const env = start(141); newPlayer(env, 12, 2, 2, { tactic: null }); env.tick(2000);
  assert(env.run(`allyEventText()`) === "", "仲間なしでイベントが起きた");
  withParty(env, ["thief", "priest"]);
  env.run(`S.gold=0;S.herb=0;S.mwater=0`);
  assert(env.run(`allyEventText()`).includes("ミナ") && env.run(`S.herb`) === 5, "ミナのイベントが起きない");
  assert(env.run(`allyEventText()`).includes("ガルド") && env.run(`S.gold`) === 600, "ガルドのイベントが起きない");
  assert(env.run(`allyEventText()`) === "", "同じイベントが再発した");
  env.run(`S.lv=14;S.party.push(makeAlly("mage"));S.maxmp=10;S.mp=10`);
  assert(env.run(`allyEventText()`).includes("リノ") && env.run(`S.maxmp`) === 16, "リノのイベントが起きない");
});

test("レビュー修正: NG+で仲間イベントが再発しない/2人でも全員が固有・汎用の台詞を話す/女王の回復台詞", () => {
  const env = start(142); newPlayer(env, 14, 4, 4, { tactic: null }); env.tick(2000);
  withParty(env, ["warrior", "mage"]);
  env.run(`allyEventText();allyEventText();`);
  const atk = env.run(`S.atk`); env.run(`S.cleared=true;ngPlus()`);
  assert(env.run(`allyEventText()`) === "" && env.run(`S.atk`) === atk, "NG+でイベントが再発した");
  withParty(env, ["warrior", "priest"]);
  const lines = {};
  for (let k = 0; k < 8; k++) { env.run(`S.map="ice";S.steps=${k * 90}`); const l = env.run(`banterLine()`); const who = l.includes("ガイ") ? "g" : "m"; (lines[who] = lines[who] || new Set()).add(l); }
  assert(lines.g && lines.g.size >= 2 && lines.m && lines.m.size >= 2, "台詞が固定されている: " + JSON.stringify([...(lines.g || []), ...(lines.m || [])]));
  assert(env.run(`ENEMIES[36].healMsg`) === "こおりの ちから", "女王の回復台詞が設定されていない");
});

test("データ表の網羅性: 全仲間・全ダンジョンに台詞があり、イベントの仲間IDが実在する", () => {
  const env = start(143);
  const bad = env.run(`(()=>{const b=[];
    for(const id in ALLY){if(!BANTER[id]||BANTER[id].length<3)b.push("BANTER "+id);if(!ALLY_GEAR[id])b.push("GEAR "+id);if(!(ALLY[id].gw>0))b.push("gw "+id);
      for(const m in BANTER_MAP)if(!BANTER_MAP[m][id])b.push("MAP "+m+" "+id);}
    ALLY_EVENTS.forEach(e=>{if(!ALLY[e.who])b.push("EVENT "+e.id);});
    for(const m in BANTER_MAP)if(!MAPS[m]||!MAPEXIT[m])b.push("map "+m);
    return b;})()`);
  assert(bad.length === 0, bad.join(" / "));
});

console.log("== 天空の塔・時の番人・第2イベント・沖の釣り ==");
test("天空の塔: 宝箱は登録済みで、嵐の竜の奥の2個以外は届く。氷の女王を倒すまで入れない", () => {
  const env = start(150);
  const r = env.run(`(()=>{const m=MAPS.tower,bad=[];
    const reach=blk=>{const seen=new Set(["10,14"]),q=[[10,14]];
      while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+","+ny;
        if(seen.has(k)||blk.has(k)||!m[ny]||!isWalk(m[ny][nx]||"5","tower")||m[ny][nx]==="6")continue;seen.add(k);q.push([nx,ny]);}}return seen;};
    const before=reach(new Set(["10,3"])),after=reach(new Set());
    const chests=[];m.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==="7")chests.push([x,y]);}));
    chests.forEach(([x,y])=>{if(!CHEST_FIXED["tower:"+x+","+y])bad.push("未登録 "+x+","+y);if(!after.has(x+","+y))bad.push("到達不可 "+x+","+y);});
    return {bad,behind:chests.filter(([x,y])=>!before.has(x+","+y)).map(c=>c.join(",")),n:chests.length,exit:m[16][10],start:m[14][10],mid:after.has("10,7")};})()`);
  assert(r.bad.length === 0, r.bad.join(" / "));
  assert(r.n === 6 && r.behind.sort().join("|") === "15,1|5,1", "奥の宝箱が想定と違う: " + r.behind);
  assert(r.exit === "6" && r.start === "0" && r.mid, "出口/開始位置が不正");
  env.run(`safeSteps=999;S.flag.queen=false;S.x=27;S.y=15;S.rx=27;S.ry=15;`); env.run(`tryMove("down")`);
  assert(env.run(`S.map`) === "field" && env.run(`S.y`) === 15, "女王を倒していないのに入れた/動いた");
  env.tick(2000); env.run(`S.flag.queen=true;`); env.run(`tryMove("down")`);
  assert(env.run(`S.map`) === "tower" && env.run(`S.x`) === 10 && env.run(`S.y`) === 14, "塔に入れない");
  env.tick(2000); env.run(`S.x=10;S.y=15;S.rx=10;S.ry=15;`); env.run(`tryMove("down")`);
  assert(env.run(`S.map`) === "field" && env.run(`S.x`) === 27 && env.run(`S.y`) === 17, "出口で戻れない");
});

test("天空の塔の敵・番人・時の番人(クリア後のみ)・NG+でも時の番人は倒したまま", () => {
  const env = start(151);
  const seen = env.run(`(()=>{const set=new Set();for(const lv of [16,19,20,24])for(let i=0;i<300;i++){S.map="tower";S.lv=lv;set.add(pickEnemy().i);}return [...set].sort((a,b)=>a-b);})()`);
  assert(seen.every(i => [17, 37, 38, 39, 40].includes(i)) && seen.includes(40) && seen.includes(37), "出現する敵が想定外: " + seen);
  env.run(`S.map="tower";S.cleared=false;S.flag.zeph=false;S.flag.chrono=false;setupNPCs();`);
  assert(env.run(`npcs.some(n=>n.t==="zeph")`) && !env.run(`npcs.some(n=>n.t==="chrono")`), "クリア前に時の番人がいる");
  env.run(`S.cleared=true;setupNPCs();`);
  assert(env.run(`npcs.some(n=>n.t==="chrono")`), "クリア後に時の番人が現れない");
  newPlayer(env, 20, 5, 5); env.run(`S.flag.chrono=true;S.cleared=true;ngPlus()`);
  env.run(`S.map="tower";setupNPCs();`);
  assert(!env.run(`npcs.some(n=>n.t==="chrono")`), "NG+で時の番人が復活した");
});

test("仲間の第2イベント: 高Lvで1回ずつ起き、第1イベントのあとに発生する", () => {
  const env = start(152); newPlayer(env, 22, 4, 4, { tactic: null }); env.tick(2000);
  withParty(env, ["warrior", "priest", "mage", "thief"]);
  env.run(`S.gold=0;S.maxhp=100;S.def=10;S.maxmp=10`);
  const got = []; for (let i = 0; i < 10; i++) { const t = env.run(`allyEventText()`); if (t) got.push(t.slice(2, 4)); }
  assert(got.length === 8, "イベント数が合わない: " + got.length);
  assert(env.run(`S.def`) === 12 && env.run(`S.maxhp`) === 110 && env.run(`S.maxmp`) === 24 && env.run(`S.gold`) === 2100, "報酬が違う");
});

test("沖の釣り: ふねの上でも釣れて、陸より大きな報酬が出る", () => {
  const env = start(153); newPlayer(env, 12, 3, 3, { tactic: null }); env.tick(2000);
  env.run(`S.map="field";S.boat=true;S.sail=true;S.x=13;S.y=3;S.rx=13;S.ry=3;S.dir="up";setupNPCs();safeSteps=999;S.gold=0;`);
  assert(env.run(`waterAhead()`) === true, "ふねの上で水に向かっても釣れない");
  env.run(`Math.random=()=>0.99;fishState={phase:"bite"};fishPress()`);
  assert(env.run(`S.gold`) === 1500 && env.run(`S.fish.rare`) === 1, "うみの ぬしが出ない");
  env.run(`S.sail=false;S.gold=0;fishState={phase:"bite"};fishPress()`);
  assert(env.run(`S.gold`) === 500, "陸の釣りの表が変わった");
});

{
  const bRate = (idx, after, lv, wi, ai, ids, n, cleared) => {
    let win = 0;
    for (let i = 0; i < n; i++) {
      const env = start(16000 + i * 23);
      newPlayer(env, lv, wi, ai); if (ids.length) withParty(env, ids); if (cleared) env.run(`S.cleared=true`);
      env.run(`S.map="tower";setupNPCs();`);
      env.run(`startBattle({fixed:${idx},after:"${after}"})`); env.tick(800);
      env.play(() => env.run(`S.mode`) === "walk" || env.run(`S.map`) === "town", 900000);
      if (env.run(`S.flag.${after}`) === true) win++;
    }
    return win / n;
  };
  const Q = ["warrior", "priest", "mage", "thief"];
  const z18 = bRate(41, "zeph", 18, 5, 5, [], 40), z22 = bRate(41, "zeph", 22, 5, 5, [], 40), z4 = bRate(41, "zeph", 18, 5, 5, Q, 40);
  const c22 = bRate(42, "chrono", 22, 5, 5, [], 40, true), c27 = bRate(42, "chrono", 27, 6, 6, [], 40, true), c4 = bRate(42, "chrono", 22, 5, 5, Q, 40, true);
  console.log(`     ゼフィロス ソロLv18: ${(z18 * 100).toFixed(0)}% Lv22: ${(z22 * 100).toFixed(0)}% 仲間4人Lv18: ${(z4 * 100).toFixed(0)}%   クロノス ソロLv22: ${(c22 * 100).toFixed(0)}% Lv27(段階6): ${(c27 * 100).toFixed(0)}% 仲間4人Lv22: ${(c4 * 100).toFixed(0)}%`);
  test("嵐のりゅう: ソロLv18では厳しく Lv22なら勝て、仲間4人でも楽勝ではない", () => {
    assert(z18 <= 0.5, `Lv18で ${z18}`); assert(z22 >= 0.6, `Lv22で ${z22}`); assert(z4 >= 0.2 && z4 <= 0.9, `4人で ${z4}`);
  });
  test("時の番人: ソロLv22では厳しく Lv27(最強装備)なら勝て、仲間4人でも楽勝ではない", () => {
    assert(c22 <= 0.5, `Lv22で ${c22}`); assert(c27 >= 0.6, `Lv27で ${c27}`); assert(c4 >= 0.2 && c4 <= 0.9, `4人で ${c4}`);
  });
}

console.log("== 海神の神殿・新しい島・第3イベント ==");
test("海神の神殿: 宝箱は登録済みで、海神の奥の2個以外は届く", () => {
  const env = start(160);
  const r = env.run(`(()=>{const m=MAPS.temple,bad=[];
    const reach=blk=>{const seen=new Set(["10,14"]),q=[[10,14]];
      while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+","+ny;
        if(seen.has(k)||blk.has(k)||!m[ny]||!isWalk(m[ny][nx]||"5","temple")||m[ny][nx]==="6")continue;seen.add(k);q.push([nx,ny]);}}return seen;};
    const before=reach(new Set(["10,3"])),after=reach(new Set());
    const chests=[];m.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==="7")chests.push([x,y]);}));
    chests.forEach(([x,y])=>{if(!CHEST_FIXED["temple:"+x+","+y])bad.push("未登録 "+x+","+y);if(!after.has(x+","+y))bad.push("到達不可 "+x+","+y);});
    return {bad,behind:chests.filter(([x,y])=>!before.has(x+","+y)).map(c=>c.join(",")),n:chests.length,exit:m[16][10],start:m[14][10]};})()`);
  assert(r.bad.length === 0, r.bad.join(" / "));
  assert(r.n === 6 && r.behind.sort().join("|") === "15,1|5,1", "奥の宝箱が想定と違う: " + r.behind);
  assert(r.exit === "6" && r.start === "0", "出口/開始位置が不正");
});

test("新しい島: ふねで しか渡れず、嵐のりゅうを倒すまで入れない。入る→出るで島に戻る", () => {
  const env = start(161); newPlayer(env, 22, 4, 4, { tactic: null }); env.tick(2000);
  assert(env.run(`MAPS.field[14][22]`) === "S", "島のタイルがない");
  const ring = env.run(`[[21,14],[23,14],[22,13],[22,15]].every(([x,y])=>MAPS.field[y][x]==="2")`);
  assert(ring, "島が水に囲まれていない");
  env.run(`safeSteps=999;S.boat=true;S.sail=true;S.flag.zeph=false;S.map="field";S.x=22;S.y=13;S.rx=22;S.ry=13;setupNPCs();`);
  env.run(`tryMove("down")`);
  assert(env.run(`S.map`) === "field" && env.run(`S.y`) === 13, "嵐のりゅうを倒していないのに入れた");
  assert(env.run(`S.sail`) === true, "入れなかっただけで ふねから おりてしまった");
  env.tick(2000); env.run(`S.flag.zeph=true;`); env.run(`tryMove("down")`);
  assert(env.run(`S.map`) === "temple" && env.run(`S.x`) === 10 && env.run(`S.y`) === 14 && env.run(`S.sail`) === false, "神殿に入れない");
  env.tick(2000); env.run(`S.x=10;S.y=15;S.rx=10;S.ry=15;`); env.run(`tryMove("down")`);
  assert(env.run(`S.map`) === "field" && env.run(`S.x`) === 22 && env.run(`S.y`) === 14, "出口で島に戻れない");
  env.tick(2000); env.run(`tryMove("up")`);
  assert(env.run(`S.sail`) === true && env.run(`S.y`) === 13, "島から ふねに乗れない");
});

test("海の上で全滅しても、町では ふねから おりた状態で復活する", () => {
  const env = start(163); newPlayer(env, 10, 4, 4, { tactic: null }); env.tick(2000);
  env.run(`S.boat=true;S.sail=true;S.map="field";S.x=22;S.y=13;S.rx=22;S.ry=13;setupNPCs();startBattle({fixed:0});`);
  env.tick(3000); env.run(`S.hp=0;endBattleCheck();`);
  assert(env.run(`S.map`) === "town" && env.run(`S.sail`) === false, "復活後も ふねに乗ったまま");
});

test("目的地: 本編は王様→ぶきや→魔王城と進み、場所に応じて入口・出口・相手を指す", () => {
  const env = start(164); newPlayer(env, 1, 4, 4, { tactic: null }); env.tick(2000);
  env.run(`S.metKing=false;S.map="field";setupNPCs();`);
  assert(env.run(`goalInfo().to`) === "town" && String(env.run(`goalMarker()`)) === "3,7", "最初は まちを指す");
  env.run(`S.map="town";setupNPCs();`);
  assert(String(env.run(`goalMarker()`)) === "9,9" && env.run(`npcs.some(n=>n.t==="king"&&n.x===9&&n.y===9)`), "町では王様を指す");
  env.run(`S.metKing=true;S.lv=3;`);
  assert(env.run(`goalMarker()`) === null, "レベル上げ中は しるしなし");
  env.run(`S.lv=6;S.wi=1;S.ai=1;`);
  assert(String(env.run(`goalMarker()`)) === "5,4", "ぶきやを指す");
  env.run(`S.lv=12;S.wi=3;S.ai=3;`);
  assert(env.run(`MAPS.town[goalMarker()[1]][goalMarker()[0]]`) === "6", "町にいて目的が外なら出口を指す");
  env.run(`S.map="field";setupNPCs();`);
  assert(String(env.run(`goalMarker()`)) === "22,23", "魔王城の入口を指す");
  env.run(`S.map="dungeon";setupNPCs();`);
  assert(env.run(`npcs.some(n=>n.t==="girl"&&n.x===goalMarker()[0]&&n.y===goalMarker()[1])`), "魔王城ではひめを指す");
});

test("目的地: クリア後は残る強敵を順に案内し、全マップで しるしが有効な座標になる", () => {
  const env = start(165); newPlayer(env, 30, 4, 4, { tactic: null }); env.tick(2000);
  env.run(`S.metKing=true;S.cleared=true;S.ng=false;S.boat=false;S.wi=5;S.ai=5;`);
  const seen = [];
  const steps = ["S.flag.guardian=true", "S.boat=true", "S.flag.majin=true", "S.flag.queen=true", "S.flag.zeph=true", "S.flag.secret=true", "S.flag.posei=true", "S.flag.chrono=true"];
  const npcType = ["guardian", "captain", "majin", "queen", "zeph", "secret", "posei", "chrono"];
  steps.forEach((step, i) => {
    const bad = env.run(`(()=>{const bad=[],g=goalInfo();
      S.map=g.to;setupNPCs();const m=goalMarker();
      if(!npcs.some(n=>n.t==="${npcType[i]}"&&n.x===m[0]&&n.y===m[1]))bad.push("相手がいない "+g.to+":"+m);
      for(const mn in MAPS){S.map=mn;const k=goalMarker();if(!k||MAPS[mn][k[1]]===undefined||k[0]>=MAPS[mn][0].length)bad.push("しるし不正 "+mn);
        else if(mn!==g.to&&mn!=="field"&&MAPS[mn][k[1]][k[0]]!=="6")bad.push("出口でない "+mn+":"+k);}
      return bad;})()`);
    assert(bad.length === 0, npcType[i] + ": " + bad.join(" / "));
    seen.push(env.run(`goalInfo().text`));
    env.run(step);
  });
  assert(new Set(seen).size === 8, "目的が進まない: " + seen.join(" | "));
  assert(env.run(`goalMarker()`) === null, "全部倒したら しるしなし");
});

test("目的地: つよくてニューゲームでは本編の案内に戻り、魔王を倒すと強敵の案内になる", () => {
  const env = start(166); newPlayer(env, 30, 4, 4, { tactic: null }); env.tick(2000);
  env.run(`S.metKing=true;S.wi=5;S.ai=5;showClear();`);
  assert(env.run(`S.flag.maou`) === true && env.run(`goalInfo().to`) === "cave", "クリア直後の案内が違う");
  env.run(`ngPlus();`);
  assert(env.run(`goalInfo().to`) === "dungeon", "NG+で魔王城を案内しない: " + env.run(`goalInfo().text`));
  env.run(`showClear();`);
  assert(env.run(`goalInfo().to`) !== "dungeon", "NG+クリア後も魔王城を案内している");
});

test("一気に何レベルも上がると、メッセージは1つにまとまり、覚えた呪文が全部出る", () => {
  const env = start(167); newPlayer(env, 1, 4, 4, { tactic: null }); env.tick(2000);
  env.run(`S.map="field";setupNPCs();startBattle({fixed:0});`); env.tick(3000);
  env.run(`B.exp=2000;B.hp=0;endBattleCheck();`);
  const r = env.run(`({t:fullText,lv:S.lv,names:SPELLS.filter(s=>s.minLv>1&&s.minLv<=S.lv).map(s=>s.n)})`);
  assert(r.lv > 3, "前提: 複数レベル上がる");
  assert(r.t.split("あがった").length === 2 && r.t.includes("レベル" + r.lv + "に あがった") && r.t.includes((r.lv - 1) + "レベルぶん"), "まとまっていない: " + r.t);
  assert(r.names.length > 0 && r.names.every(n => r.t.includes(n)), "覚えた呪文が抜けている: " + r.t);
});

test("神殿の敵・海神・第3イベント(Lv24〜26)", () => {
  const env = start(162); newPlayer(env, 26, 5, 5, { tactic: null }); env.tick(2000);
  const seen = env.run(`(()=>{const set=new Set();for(const lv of [20,23,24,28])for(let i=0;i<300;i++){S.map="temple";S.lv=lv;set.add(pickEnemy().i);}return [...set].sort((a,b)=>a-b);})()`);
  assert(seen.every(i => [17, 43, 44, 45, 46].includes(i)) && seen.includes(46) && seen.includes(43), "出現する敵が想定外: " + seen);
  env.run(`S.map="temple";S.flag.posei=false;setupNPCs();`);
  assert(env.run(`npcs.some(n=>n.t==="posei"&&n.x===10&&n.y===3)`), "海神がいない");
  withParty(env, ["warrior", "priest", "mage", "thief"]);
  env.run(`S.gold=0;S.maxhp=100;S.maxmp=10;S.atk=10;S.def=10`);
  let n = 0; for (let i = 0; i < 20; i++) if (env.run(`allyEventText()`)) n++;
  assert(n === 12, "イベント総数が合わない: " + n);
  assert(env.run(`S.gold`) === 600 + 1500 + 3000 && env.run(`S.atk`) === 15 && env.run(`S.maxmp`) === 10 + 6 + 8 + 12, "報酬が違う");
});

{
  const pRate = (lv, wi, ai, ids, n) => {
    let win = 0;
    for (let i = 0; i < n; i++) {
      const env = start(17000 + i * 29);
      newPlayer(env, lv, wi, ai); if (ids.length) withParty(env, ids);
      env.run(`S.map="temple";setupNPCs();`);
      env.run(`startBattle({fixed:47,after:"posei"})`); env.tick(800);
      env.play(() => env.run(`S.mode`) === "walk" || env.run(`S.map`) === "town", 900000);
      if (env.run(`S.flag.posei`) === true) win++;
    }
    return win / n;
  };
  const p24 = pRate(24, 5, 5, [], 40), p28 = pRate(28, 6, 6, [], 40), p4 = pRate(24, 5, 5, ["warrior", "priest", "mage", "thief"], 40);
  console.log(`     ポセイドス ソロLv24(装備5): ${(p24 * 100).toFixed(0)}%  Lv28(装備6): ${(p28 * 100).toFixed(0)}%  仲間4人Lv24: ${(p4 * 100).toFixed(0)}%`);
  test("海神ポセイドス: ソロLv24では厳しく Lv28なら勝て、仲間4人でも楽勝ではない", () => {
    assert(p24 <= 0.5, `Lv24で ${p24}`); assert(p28 >= 0.6, `Lv28で ${p28}`); assert(p4 >= 0.2 && p4 <= 0.9, `4人で ${p4}`);
  });
}

console.log("== モンキーテスト (ランダム操作で例外・不正状態が出ない) ==");
const monkeyStats = { kills: 0, steps: 0, maps: new Set() };
function monkey(seed, steps) {
  const env = start(seed);
  const rnd = mulberry32(seed * 31 + 7);
  const pick = a => a[Math.floor(rnd() * a.length)];
  env.run(`S.lv=${4 + (seed % 9)};S.maxhp=${40 + (seed % 9) * 8};S.hp=S.maxhp;S.maxmp=20;S.mp=20;S.atk=${10 + (seed % 9) * 2};S.def=${6 + (seed % 9)};S.herb=3;S.mwater=2;S.gold=500;S.metKing=true;`);
  const _start = (seed % 11 === 6) ? "temple" : (seed % 13 === 3) ? "tower" : (seed % 13 === 7) ? "ice" : null;   // 新ダンジョンから開始
  if (_start) env.run(`S.map="${_start}";S.x=10;S.y=14;S.rx=10;S.ry=14;setupNPCs();`);
  else if (seed % 5 === 4) env.run(`S.boat=true;S.map="field";S.x=10;S.y=2;S.rx=10;S.ry=2;setupNPCs();`);   // ふねで湖から
  else if (seed % 7 === 5) env.run(`S.map="volcano";S.x=12;S.y=17;S.rx=12;S.ry=17;setupNPCs();`);   // 火山から開始
  else if (seed % 4 === 2) env.run(`S.map="cave";S.x=10;S.y=16;S.rx=10;S.ry=16;setupNPCs();`);   // ほこらから開始
  else if (seed % 3 === 0) env.run(`S.map="dungeon";S.x=21;S.y=23;S.rx=21;S.ry=23;setupNPCs();`); // 魔王城から開始
  else if (seed % 3 === 1) env.run(`S.map="town";S.x=9;S.y=10;S.rx=9;S.ry=10;setupNPCs();`);      // 町から開始
  if (seed % 3 === 2) env.run(`S.party=["warrior","priest","mage"].map(makeAlly);`);   // 仲間つきで
  const dirs = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
  const valid = new Set(["walk", "battle", "trans", "clear", "title"]);
  for (let i = 0; i < steps; i++) {
    const r = rnd();
    env.run(`S.rx=S.x;S.ry=S.y;`); // 移動アニメ完了とみなす(描画ループはスタブのため)
    if (r < 0.45) env.key(pick(dirs));
    else if (r < 0.60) env.pressA();
    else if (r < 0.66) env.key("x");
    else if (r < 0.70) env.key(String(1 + Math.floor(rnd() * 5)));
    else if (r < 0.85) { const c = env.get("cmdbox").children; if (c.length && env.get("cmdbox").classList.contains("show")) c[Math.floor(rnd() * c.length)].onclick({ stopPropagation() {} }); }
    env.tick(20 + Math.floor(rnd() * 400));
    const bad = env.run(`(()=>{const e=[];
      if(S.hp>S.maxhp)e.push("hp>max");S.party.forEach(a=>{if(a.hp<0||a.hp>a.maxhp||a.mp<0||a.mp>a.maxmp)e.push("仲間のHP/MPが範囲外");});if(S.mp>S.maxmp)e.push("mp>max");if(S.mp<0)e.push("mp<0");
      if(S.gold<0||S.herb<0||S.mwater<0)e.push("負の所持品");
      if(!Number.isInteger(S.x)||!Number.isInteger(S.y))e.push("座標が整数でない");
      if(!MAPS[S.map])e.push("不明なマップ "+S.map);
      else if(S.mode==="walk"&&!(S.sail&&MAPS[S.map][S.y][S.x]==="2")&&!isWalk(MAPS[S.map][S.y][S.x],S.map))e.push("壁の中 "+S.map+":"+S.x+","+S.y+"="+MAPS[S.map][S.y][S.x]);
      if(S.mode==="battle"&&!B)e.push("戦闘中なのに敵がいない");
      if(S.mode==="walk"&&B)e.push("歩行中に敵が残っている");
      if(S.hp<=0&&S.mode==="walk")e.push("hp<=0 で歩行");
      return e;})()`);
    if (bad.length) return `seed ${seed} step ${i}: ${bad.join(",")}`;
  }
  const st = env.run(`({kills:S.kills,steps:S.steps,map:S.map,gold:S.gold,q:Object.keys(S.quests).length})`);
  monkeyStats.kills += st.kills; monkeyStats.steps += st.steps; monkeyStats.maps.add(st.map);
  return null;
}
test("ランダム操作 40シード×1500手で、例外も不正状態も起きない", () => {
  const errs = [];
  for (let seed = 1; seed <= 40; seed++) {
    try { const r = monkey(seed, 1500); if (r) errs.push(r); }
    catch (e) { errs.push(`seed ${seed}: 例外 ${e && e.message}`); }
  }
  console.log(`     (操作の網羅: 合計 ${monkeyStats.steps}歩・${monkeyStats.kills}戦・最終マップ ${[...monkeyStats.maps].join("/")})`);
  assert(monkeyStats.kills > 50 && monkeyStats.steps > 1000, "ランダム操作が十分に進んでいない");
  assert(errs.length === 0, errs.slice(0, 3).join(" | "));
});

console.log("== クリア・再プレイ・セーブ ==");
test("魔王撃破でクリア画面が出て、「もういちど遊ぶ」で操作できる", () => {
  const env = start(77);
  newPlayer(env, 16, 4, 4);
  env.run(`S.map="dungeon";S.x=17;S.y=12;S.rx=17;S.ry=12;setupNPCs();S.flag.dragon=true;`);
  env.run(`startBattle({boss:true})`); env.tick(800);
  env.play(() => env.run(`S.mode`) === "clear", 900000);
  assert(env.run(`S.mode`) === "clear", "クリア画面に到達しない");
  assert(!env.get("overlay").classList.contains("hidden"), "クリア画面が表示されていない");
  const clearSave = env.store["dq_save2"];
  env.get("btn-again").onclick();                             // スロット選択へ
  env.run(`S.rx=S.x;S.ry=S.y;`); env.key("ArrowUp"); env.tick(500);
  assert(env.run(`S.mode`) === "title" && env.get("overlay").innerHTML.includes("Lv16"), "スロット選択が出ない");
  env.get("slot0").onclick();                                 // 1回目: 確認だけ
  assert(env.store["dq_save2"] === clearSave, "確認なしで クリアの きろくが 上書きされた");
  env.get("slot0").onclick();
  assert(env.run(`S.mode`) === "walk" && env.run(`S.lv`) === 1, "再プレイの初期化に失敗");
  env.run(`S.x=7;S.y=5;S.rx=7;S.ry=5;safeSteps=999;`);
  env.run(`tryMove("up")`);
  assert(env.run(`S.y`) === 4, "再プレイ後に動けない");
});

test("つよくてニューゲームで能力を引き継ぎ、敵が強化される", () => {
  const env = start(78);
  newPlayer(env, 12, 3, 3);
  env.run(`ngPlus()`);
  assert(env.run(`S.lv`) === 12 && env.run(`S.ng`) === true && env.run(`S.map`) === "field", "引き継ぎ失敗");
  env.run(`S.lv=12;`);
  const e = env.run(`(()=>{const b=pickEnemy();return {hp:b.maxhp,base:ENEMIES[b.i].hp,atk:b.atk,batk:ENEMIES[b.i].atk};})()`);
  assert(e.hp > e.base && e.atk > e.batk, "敵が強化されていない");
});

test("セーブ→ロードで状態が復元され、プレイ時間が積算される", () => {
  const env = start(9);
  newPlayer(env, 7, 2, 2);
  env.run(`S.gold=1234;`);
  env.tick(60000);
  env.run(`save()`);
  const env2 = makeEnv(9); // 同じ localStorage を共有させる
  Object.assign(env2.store, env.store);
  env2.get("btn-load").onclick();
  env2.run("loadFrom(0)");
  assert(env2.run(`S.lv`) === 7 && env2.run(`S.gold`) === 1234, "ロード内容が違う");
  assert(env2.run(`playMs()`) >= 59000, "プレイ時間が引き継がれていない: " + env2.run(`playMs()`));
});

console.log("== 記録・引き継ぎ・戦闘の細部 ==");
test("宝箱を あけた直後に とじても、中身は きろくに のこる", () => {
  const env = start(301);
  env.run(`openChest("volcano:10,1")`);
  const o = JSON.parse(env.store["dq_save2"]);
  assert(o.flag.chest["volcano:10,1"] && o.wi === 5, "開封だけ記録され、武器が記録されていない: wi=" + o.wi);
});

test("つよくてニューゲームで 預金・道具・達成ずみの 引き継ぎクエストが 残る", () => {
  const env = start(302);
  newPlayer(env, 20, 4, 4, { herb: 30, mw: 12 });
  env.run(`S.bank=5000;S.antidote=9;S.blessed=true;S.fish={n:14,rare:2};S.boat=true;S.cleared=true;
    S.quests={A:{st:2,base:0},D:{st:2,base:0},E:{st:2,base:0}};ngPlus()`);
  assert(env.run(`S.bank`) === 5000, "預金が消えた: " + env.run(`S.bank`));
  assert(env.run(`S.herb===30&&S.mwater===12&&S.antidote===9&&S.blessed`), "道具・かごが消えた");
  assert(env.run(`S.fish.n`) === 14, "つりの記録が消えた");
  assert(env.run(`S.quests.D&&S.quests.D.st===2&&S.quests.E&&S.quests.E.st===2`), "ふね・図鑑クエストが未達成に戻り、ほうびを 何度も受け取れる");
  assert(env.run(`!S.quests.A`), "くり返せるクエストは 受けなおせる");
});

test("番竜を たおして レベルが あがったときも、レベルアップが 表示される", () => {
  const env = start(303);
  newPlayer(env, 3, 1, 1, { tactic: null });
  env.run(`S.exp=expNeed()-1;startBattle({fixed:9,after:"dragon"})`); env.tick(700);
  env.run(`B.hp=0;endBattleCheck()`);
  assert(env.run(`S.lv`) > 3 && env.run(`fullText`).includes("レベル"), "レベルアップの表示がない: " + env.run(`fullText`));
});

test("仲間の こうげきで ボスが変身しても、残りの仲間は 行動できる", () => {
  const env = start(304);
  newPlayer(env, 12, 3, 3, { tactic: null });
  env.run(`S.party=[makeAlly("warrior"),makeAlly("warrior")];startBattle({boss:true})`); env.tick(700);
  env.run(`const _say=say;globalThis.__msgs=[];say=function(t,cb){__msgs.push(t);_say(t,cb);};
    B.maxhp=2000;B.hp=1001;B.def=0;roundNo=5;allyRound=-1;enemyTurn()`);
  env.play(() => env.get("cmdbox").classList.contains("show"), 60000);
  const n = env.run(`__msgs.filter(m=>m.startsWith("ガイ の こうげき")).length`);
  assert(env.run(`B.phase2`) === true, "変身していない");
  assert(n === 2, "ガイの行動回数: " + n);
});

test("魔王いがいの ボスから にげようとしたときは、その敵の名前で ことわる", () => {
  const env = start(306);
  newPlayer(env, 20, 4, 4, { tactic: null });
  env.run(`startBattle({fixed:36,after:"queen"})`); env.tick(700);
  env.run(`playerRun()`);
  const t = env.run(`fullText`);
  assert(t.includes("ヴィーナ") && !t.includes("魔王"), "メッセージ: " + t);
});

test("たからばこクエストの 説明は、世界中の 宝箱が対象と わかる", () => {
  const env = start(307);
  const t = env.run(`QUESTS.C.ask`);
  assert(t.includes("せかいじゅう") && !t.includes("魔王城に ある"), t);
});

test("魔王を たおしたあとは、まちの人の 台詞が かわる", () => {
  const env = start(308);
  env.run(`S.metKing=true;S.map="town";`);
  const talks = () => env.run(`[npcText({t:"king"}),npcText({t:"gate"}),(S.map="dungeon",npcText({t:"girl"}))]`);
  const before = talks();
  env.run(`S.map="town";S.cleared=true;S.flag.maou=true;`);
  const after = talks();
  for (let i = 0; i < 3; i++) assert(after[i] !== before[i], "台詞が古いまま: " + after[i]);
  assert(after[0].includes(env.run(`goalInfo().text`)), "王様が次の目的を教えない: " + after[0]);
  assert(!env.run(`QUESTS.C.after`).includes("ひめ"), "女の子の お礼の台詞が クリア後に 合わない");
  env.run(`ngPlus();S.map="town";`);
  assert(talks()[1] === before[1], "つよくてニューゲームでは 元の台詞に戻る");
});

test("Ctrl などを 押しながらの キーは、ゲームの操作にしない", () => {
  const env = start(309);
  env.run(`S.x=7;S.y=5;S.rx=7;S.ry=5;safeSteps=999;`);
  env.key("w", { ctrlKey: true }); env.key("s", { metaKey: true }); env.key("a", { altKey: true });
  assert(env.run(`S.x===7&&S.y===5`), "移動してしまった");
  env.key("w");
  assert(env.run(`S.y`) === 4, "通常のキーで移動できない");
});

test("よろいの 毎ターン回復と どくは、敵が どの行動をしても はたらく", () => {
  const env = start(310);
  newPlayer(env, 20, 4, 4, { tactic: null });
  env.run(`startBattle({boss:true})`); env.tick(700);
  env.run(`S.maxhp=300;S.hp=200;S.bossTurn=2;enemyCore()`);
  assert(env.run(`fullText`).includes("よろい"), "炎のターンに回復しない: " + env.run(`fullText`));
  env.run(`S.hp=200;B.sleep=1;enemyCore()`);
  assert(env.run(`fullText`).includes("ねむって") && env.run(`fullText`).includes("よろい"), "ねむりのターンに回復しない: " + env.run(`fullText`));
  env.run(`S.hp=200;S.poison=true;B.sleep=0;B.hp=10;S.bossTurn=0;Math.random=()=>0.01;enemyCore()`);
  const t = env.run(`fullText`);
  assert(t.includes("かいふくした") && t.includes("よろい") && t.includes("どくの"), "敵の回復ターンに 効果が出ない: " + t);
});

test("ねむっている敵のターンに どくで たおれたら、まちに もどる", () => {
  const env = start(311);
  newPlayer(env, 10, 2, 2, { tactic: null });
  env.run(`startBattle({fixed:9})`); env.tick(700);
  env.run(`S.hp=1;S.poison=true;B.sleep=1;enemyCore()`);
  env.play(() => env.run(`S.map`) === "town", 30000);
  assert(env.run(`S.map`) === "town" && env.run(`S.hp`) > 0, "敗北処理されない: HP " + env.run(`S.hp`));
});

test("フィールドで 回復したときは、実際に ふえた量を 表示する", () => {
  const env = start(312);
  newPlayer(env, 14, 3, 3, { tactic: null });
  env.tick(2000);
  env.run(`S.mode="walk";S.hp=S.maxhp-5;castFieldSpell(SPELLS.find(s=>s.id==="behoma"))`);
  assert(env.run(`fullText`).includes("HPが 5かいふく"), "呪文: " + env.run(`fullText`));
  env.run(`S.hp=S.maxhp-7;showStatus()`); env.tick(3000); env.pressA(); env.tick(100); env.pressCmd("やくそうを使う");
  assert(env.run(`fullText`).includes("HPが 7かいふく"), "やくそう: " + env.run(`fullText`));
  env.run(`S.mp=S.maxmp-3;showStatus()`); env.tick(3000); env.pressA(); env.tick(100); env.pressCmd("まほうすいを使う");
  assert(env.run(`fullText`).includes("MPが 3かいふく"), "まほうすい: " + env.run(`fullText`));
  env.run(`S.hp=S.maxhp-4;startBattle({fixed:9})`); env.tick(700);
  env.run(`itemMenu()`); env.tick(3000); env.pressA(); env.tick(100); env.pressCmd("やくそう");
  assert(env.run(`fullText`).includes("HP4かいふく"), "戦闘のやくそう: " + env.run(`fullText`));
});

test("戦闘の どうぐ画面に どくけしそうの 数も 出る", () => {
  const env = start(313);
  newPlayer(env, 8, 2, 2, { tactic: null });
  env.run(`S.antidote=4;startBattle({fixed:9})`); env.tick(700);
  env.run(`itemMenu()`);
  assert(env.run(`fullText`).includes("🌿4"), env.run(`fullText`));
});

test("リレミトの直後に とじても、脱出した場所で きろくされる", () => {
  const env = start(314);
  newPlayer(env, 12, 3, 3);
  env.run(`S.map="cave";S.x=10;S.y=14;S.mode="walk";castFieldSpell(SPELLS.find(s=>s.id==="ril"))`);
  const o = JSON.parse(env.store["dq_save2"]);
  assert(o.map === "field" && o.x === 5 && o.y === 23, "脱出前の位置で記録: " + o.map);
});

test("魔王を たおした直後(クリア画面の前)に とじても、クリアが きろくに のこる", () => {
  const env = start(315);
  newPlayer(env, 16, 4, 4, { tactic: null });
  env.run(`startBattle({boss:true})`); env.tick(700);
  env.run(`B.hp=0;endBattleCheck()`);
  const o = JSON.parse(env.store["dq_save2"]);
  assert(o.cleared === true && o.flag.maou === true, "クリアが記録されていない");
});

test("クリア後の ひめは、再戦すれば クリア画面に すすめると 教える", () => {
  const env = start(316);
  env.run(`S.map="dungeon";S.cleared=true;S.flag.maou=true;`);
  assert(env.run(`npcText({t:"girl"})`).includes("つよくてニューゲーム"), env.run(`npcText({t:"girl"})`));
});

test("がんがんいけでも、ピンチのときは いちばん効く回復を使い、MPが無ければ やくそうを使う", () => {
  const env = start(317);
  newPlayer(env, 20, 4, 4, { tactic: "gangan" });
  env.run(`startBattle({fixed:9})`); env.tick(700);
  env.run(`clearAuto();S.maxhp=300;S.hp=30;S.mp=50;autoAct()`);
  assert(env.run(`fullText`).includes("ベホマ"), "弱い回復を使う: " + env.run(`fullText`));
  env.run(`clearAuto();S.hp=30;S.mp=9;autoAct()`);
  assert(env.run(`fullText`).includes("ベホイミ"), "MP9のとき: " + env.run(`fullText`));
  env.run(`clearAuto();S.hp=30;S.mp=0;S.herb=2;autoAct()`);
  assert(env.run(`fullText`).includes("やくそう") && env.run(`S.herb`) === 1, "MPが無いとき: " + env.run(`fullText`));
});

test("クリア画面の ボタンは Enterキーでも おせる", () => {
  const env = start(318);
  env.run(`showClear()`);
  let blocked = false;
  for (const k of ["Enter", " "]) env.key(k, { preventDefault() { blocked = true; } });
  assert(!blocked, "Enter/スペースが 打ち消されて ボタンが おせない");
});

test("自動戦闘は Bボタン(Xキー)で いつでも 止められる", () => {
  for (const when of ["メッセージ中", "コマンド表示中"]) {
    const env = start(319);
    newPlayer(env, 20, 4, 4, { tactic: "gangan" });
    env.run(`startBattle({fixed:41})`); env.tick(700);
    if (when === "コマンド表示中") { env.tick(3000); env.run(`if(typing||sayCb){advance();advance();}if(!autoTimer)battleMenu();`); env.run(`if(typing)advance();advance();`); assert(env.run(`!!autoTimer`), "前提: 自動行動の待ち状態でない"); }
    env.key("x");
    assert(env.run(`S.tactic`) === null, when + ": 止まらない");
    env.play(() => env.cmds().some(c => c.includes("たたかう")), 60000);
    assert(env.cmds().some(c => c.includes("たたかう")), when + ": 手動コマンドが出ない " + env.cmds());
    const hp = env.run(`B.hp`); env.tick(5000);
    assert(env.run(`B.hp`) === hp && env.cmds().some(c => c.includes("たたかう")), when + ": 勝手に 行動した");
  }
});

test("自動戦闘中は 止め方が 表示される", () => {
  const env = start(320);
  newPlayer(env, 20, 4, 4, { tactic: "inochi" });
  env.run(`startBattle({fixed:41});`); env.tick(700);
  env.run(`battleMenu()`);
  assert(env.run(`fullText`).includes("Bで とめる"), env.run(`fullText`));
});

test("図鑑は、たおしたことのある敵の 弱点と 耐性を 表示する", () => {
  const env = start(321);
  env.run(`S.dex={31:{s:1,k:1},36:{s:1,k:0}};`);
  const line = i => { env.run(`showDex(Math.floor(DEX_ORDER.indexOf(${i})/6))`); const n = env.run(`ENEMIES[${i}].n`); return env.run(`fullText`).split("\n").find(l => l.includes(n)); };
  assert(line(31).includes("弱:氷") && line(31).includes("耐:火"), "弱点が出ない: " + line(31));
  assert(!line(36).includes("弱:"), "たおす前から 弱点が わかる: " + line(36));
});

test("画面を 見ていない間は BGMを 鳴らさず、戻ると また 鳴る", () => {
  const env = start(322);
  env.run(`stopBgm();playBgm("field");globalThis.__n=0;const c=ac(),o=c.createOscillator.bind(c);c.createOscillator=()=>{__n++;return o();};`);
  const play = () => { env.run(`__n=0;AC.currentTime+=5;`); env.tick(500); return env.run(`__n`); };
  env.run(`document.hidden=true`); assert(play() === 0, "かくれていても 鳴る");
  env.run(`document.hidden=false`); assert(play() > 0, "戻っても 鳴らない");
});

test("メニューを 開いているとき、B(Xキー)は「もどる・やめる」になる", () => {
  const env = start(323);
  newPlayer(env, 12, 3, 3, { tactic: null });
  env.tick(3000);
  const open = code => { env.run(code); env.tick(3000); if (env.run(`!!sayCb`)) { env.pressA(); env.tick(3000); } assert(env.cmds().length > 0, code + ": メニューが出ない"); };
  open(`openInn()`); env.key("x"); env.tick(100);
  assert(env.run(`fullText`).includes("またどうぞ"), "やどや: " + env.run(`fullText`));
  open(`openShop()`); env.key("x"); env.tick(100);
  assert(env.run(`fullText`).includes("またきてくれ"), "ぶきや: " + env.run(`fullText`));
  env.run(`startBattle({fixed:9})`); env.tick(700);
  open(`spellMenu()`);
  env.pressCmd("こうげき"); env.tick(3000); if (env.run(`!!sayCb`)) { env.pressA(); env.tick(3000); }
  env.key("x"); env.tick(3000); if (env.run(`!!sayCb`)) { env.pressA(); env.tick(300); }
  assert(env.cmds().some(c => c.includes("かいふく")), "呪文の一覧から 種類選びに 戻れない: " + env.cmds());
  env.key("x"); env.tick(3000); if (env.run(`!!sayCb`)) { env.pressA(); env.tick(300); }
  assert(env.cmds().some(c => c.includes("たたかう")), "戦闘コマンドに 戻れない: " + env.cmds());
  const before = env.cmds().join(); env.key("x"); env.tick(300);
  assert(env.cmds().join() === before, "もどる先が ないメニューで B が 何かを 実行した");
});

test("あそびかたを 開いている間は、自動戦闘と 釣りが すすまない", () => {
  const env = start(324);
  newPlayer(env, 20, 4, 4, { tactic: "gangan" });
  env.run(`startBattle({fixed:41})`); env.tick(700);
  env.run(`setHelp(true)`);
  const snap = () => env.run(`[B.hp,S.hp,S.mp,roundNo].join()`);
  const a = snap(); env.tick(30000);
  assert(snap() === a, "開いている間に 戦闘が 進んだ: " + a + " → " + snap());
  env.run(`setHelp(false)`); env.tick(10000);
  assert(env.run(`!B||[B.hp,S.hp,S.mp,roundNo].join()`) !== a, "閉じても 再開しない");
  const e2 = start(325); e2.tick(3000);
  e2.run(`S.map="field";S.x=10;S.y=2;S.rx=10;S.ry=2;S.dir="right";setupNPCs();startFishing();setHelp(true)`);
  e2.tick(10000); e2.run(`setHelp(false)`);
  assert(e2.run(`fishState`) === null && e2.run(`fullText`).includes("やめた"), "釣り: " + e2.run(`fullText`));
});

test("戦闘中だけ 画面に battle の印が つく(せまい画面の配置用)", () => {
  const env = start(326);
  const on = () => { env.run(`syncLayout()`); return env.get("wrap").classList.contains("battle"); };
  assert(!on(), "歩いているのに 戦闘の配置");
  env.run(`startBattle({fixed:9})`); assert(on(), "戦闘の 切りかえ中"); env.tick(700); assert(on(), "戦闘中");
  env.run(`B=null;S.mode="walk"`); assert(!on(), "戦闘後も 戻らない");
  const menu = () => { env.run(`syncLayout()`); return env.get("wrap").classList.contains("menu"); };
  env.run(`hideCmd()`); assert(!menu(), "メニューが ないのに menu の配置");
  env.run(`showCmd([{label:"やめる",fn:()=>{}}])`); assert(menu(), "メニュー表示中の 印がない");
});

test("仲間3〜4人の上乗せは、番竜と魔王だけ 控えめにする", () => {
  const env = start(327);
  const hp = (spec, i) => { env.run(`B=null;S.mode="walk";S.party=["warrior","priest","mage","thief"].map(makeAlly);startBattle(${spec})`); env.tick(800); return env.run(`B.maxhp/ENEMIES[${i}].hp`); };
  for (const [spec, i, mul] of [[`{fixed:9}`, 9, 3.7], [`{boss:true}`, 10, 3.7], [`{fixed:36}`, 36, 4.3]]) {
    const r = hp(spec, i); assert(Math.abs(r - mul) < 0.01, spec + ": " + r);
  }
});

test("かいものは その場で きろくされる(閉じても 消えない)", () => {
  const env = start(327);
  newPlayer(env, 10, 0, 0, { tactic: null });
  env.tick(3000);
  const saved = () => env.run(`JSON.stringify((o=>[o.wi,o.ai,o.herb,o.gold])(readSlot(curSlot)))`);
  const now = () => env.run(`JSON.stringify([S.wi,S.ai,S.herb,S.gold])`);
  const buy = (open, label) => {
    env.run(`S.gold=5000;${open}()`); env.tick(3000); if (env.run(`!!sayCb`)) { env.pressA(); env.tick(3000); }
    env.pressCmd(label); env.tick(3000);
    assert(saved() === now(), label + ": 記録 " + saved() + " 現在 " + now());
  };
  buy("openShop", "攻+");
  assert(env.run(`S.wi`) === 1, "ぶきを 買えていない");
  for (let k = 0; k < 3 && env.run(`!!sayCb`); k++) { env.pressA(); env.tick(3000); }
  assert(env.cmds().some(c => c.includes("みせを でる")), "買ったあと 店の一覧に 戻らない: " + env.cmds());
  buy("openShop", "守+");
  buy("openShop", "やくそう 20G");
  buy("openItemShop", "まとめがい 90G");
});

test("十字キーの長おしは、戦闘が 始まったり 指を はなしたら 止まる", () => {
  const env = start(328);
  env.tick(3000);
  const held = () => env.run(`holdTimer!==null`);
  const press = () => env.run(`S.mode="walk";startHold("left",7)`);
  press(); assert(held(), "長おしが 始まらない");
  env.run(`startBattle({fixed:9})`); env.tick(900);
  assert(!held(), "戦闘中も 長おしが のこる(戦闘後に 勝手に 歩く)");
  env.run(`B=null`);
  press(); env.fire("pointerup", { pointerId: 8 }); assert(held(), "別の指(Aボタン)で 歩きが 止まった");
  env.fire("pointerup", { pointerId: 7 }); assert(!held(), "ボタンの外で はなすと 止まらない");
  press(); env.fire("blur"); assert(!held(), "画面を はなれても 止まらない");
});

test("まんたんのときは、戦闘中の どうぐを むだにしない", () => {
  const env = start(329);
  newPlayer(env, 10, 3, 3, { tactic: null });
  env.run(`startBattle({fixed:9})`); env.tick(900);
  for (const [label, key] of [["やくそう HP", "herb"], ["まほうすい MP", "mwater"]]) {
    env.run(`itemMenu()`); for (let k = 0; k < 3 && !env.cmds().some(c => c.includes(label)); k++) { env.tick(3000); if (env.run(`!!sayCb`)) env.pressA(); }
    const n = env.run(`S.${key}`), t = env.run(`S.bossTurn`);
    env.pressCmd(label); env.tick(3000);
    assert(env.run(`S.${key}`) === n && env.run(`S.bossTurn`) === t, key + ": まんたんで 使ってしまう");
    assert(env.run(`fullText`).includes("まんたん"), env.run(`fullText`));
    env.pressA(); env.tick(3000);
  }
});

test("キーの おしっぱなしで、決定や もどるは くりかえさない", () => {
  const env = start(330);
  env.tick(3000);
  env.run(`S.map="field";S.x=10;S.y=2;S.rx=10;S.ry=2;S.dir="right";setupNPCs();sayCb=null;typing=false;startFishing()`);
  env.tick(100); env.run(`typing=false;sayCb=null`);
  env.key("z", { repeat: true });
  assert(env.run(`!!fishState`), "おしっぱなしで つりを やめてしまう");
  env.key("z");
  assert(env.run(`!fishState`), "ふつうに おしても きかない");
});

test("回復の 表示は 実際に ふえた量・どくけしそうの 数も 画面に 出る", () => {
  const env = start(331);
  newPlayer(env, 10, 3, 3, { tactic: null });
  env.run(`S.antidote=2;updateStatus()`);
  assert(env.get("st-item").textContent.includes("🌿2"), env.get("st-item").textContent);
  env.run(`S.antidote=0;updateStatus()`);
  assert(!env.get("st-item").textContent.includes("🌿"), "0こ でも 表示");
  env.run(`S.party=[makeAlly("warrior")];S.party[0].hp=S.party[0].maxhp-7;S.herb=3`);
  env.run(`showStatus()`); env.tick(3000); env.pressA(); env.tick(100);
  env.pressCmd("なかまに やくそう"); env.tick(3000); env.pressA(); env.tick(100);
  env.pressCmd("/"); env.tick(3000);
  assert(/HPが 7かいふく/.test(env.run(`fullText`)), env.run(`fullText`));
});

test("オフライン用の ファイル一覧と マニフェストの 参照先が すべて ある", () => {
  const dir = path.dirname(HTML), html = fs.readFileSync(HTML, "utf8");
  const files = JSON.parse(fs.readFileSync(path.join(dir, "dq_sw.js"), "utf8").match(/FILES = (\[[^\]]*\])/)[1]);
  const man = JSON.parse(fs.readFileSync(path.join(dir, "dq_manifest.webmanifest"), "utf8"));
  for (const f of files.concat(man.start_url, man.icons.map(i => i.src))) assert(fs.existsSync(path.join(dir, f)), "ない: " + f);
  for (const m of html.matchAll(/<(?:script src|link [^>]*href)="([^"]+)"/g)) assert(files.includes(m[1]), "オフライン用に 保存されない: " + m[1]);
});

test("きろくの ひっこし: コードで べつの 端末に うつせ、こわれた コードは ことわる", () => {
  const a = start(340);
  newPlayer(a, 15, 3, 3);
  a.run(`S.party=[makeAlly("mage"),makeAlly("thief")];S.fish={n:4,rare:1};S.dex={3:{s:2,k:1}};S.quests={A:{st:1,base:0}};S.bank=777;S.memo="日本語🐉";save()`);
  const code = a.run(`saveToCode(readSlot(0))`);
  const b = makeEnv(341);
  b.run(`showSlots("load")`); b.get("slot-move").onclick();
  const load = c => { b.get("mv-code").value = c; b.get("mv-load").onclick(); };
  for (const bad of ["", "abc", code.slice(0, -9), "DQ1:" + code.slice(40)]) { load(bad); assert(!b.store.dq_save_s2 && !b.get("overlay").innerHTML.includes("どこに いれる"), "こわれた コードを うけつけた"); }
  load(code.replace(/(.{50})/g, "$1\n")); b.get("to1").onclick();
  assert(b.store.dq_save_s2 === a.store.dq_save2, "中身が ちがう");
  b.run(`loadFrom(1)`); b.tick(3000);
  assert(b.run(`S.lv===15&&S.party.length===2&&S.bank===777&&S.memo==="日本語🐉"`), "つづきから あそべない");
  b.run(`showMoveTo(readSlot(1))`); b.store.dq_save2 = b.store.dq_save_s2.replace('"lv":15', '"lv":3'); b.run(`showMoveTo(readSlot(1))`);
  b.get("to0").onclick(); assert(b.store.dq_save2.includes('"lv":3'), "確認なしで うわがきした");
  b.get("to0").onclick(); assert(b.store.dq_save2.includes('"lv":15'), "2回 おしても うわがきしない");
});

test("きろくの ひっこし: どの 場面の セーブも とおり、おかしな 値は ことわる", () => {
  const env = start(342);
  for (const m of env.run(`Object.keys(MAPS)`)) assert(env.run(`validSave(JSON.parse(JSON.stringify({...S,map:"${m}",x:3,y:3})))`), m);
  for (const bad of [`lv:"<img src=x>"`, `lv:0`, `hp:0`, `gold:null`, `gold:-5`, `ptime:"x"`, `wi:99`, `ai:-1`, `map:"toString"`, `map:"none"`, `x:999`, `x:1.5`, `dir:"z"`, `tactic:"z"`, `flag:{}`, `party:[{id:"x",hp:1,mp:1,maxhp:1,maxmp:1}]`, `party:[1]`, `dex:{1:{s:"a",k:0}}`, `quests:{A:1}`])
    assert(!env.run(`validSave({...S,${bad}})`), "とおった: " + bad);
});

/* ---------- 集計 ---------- */
const fail = results.filter(r => !r[0]).length;
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
