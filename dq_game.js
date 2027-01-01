"use strict";
/* ================= 音 ================= */
let AC=null,bgmMode=null,bgmTimer=null,bgmStep=0,bgmNext=0,bgmOn=true;
try{bgmOn=localStorage.getItem("dq_bgm")!=="off";}catch(e){}
const VOLS=[1,.55,.25],VOL_ICON=["🔊","🔉","🔈"];
let volLv=0,MG=null;
try{const v=+localStorage.getItem("dq_vol");if(v>=0&&v<VOLS.length)volLv=v;}catch(e){}
function applyVol(){if(MG&&MG.gain)MG.gain.value=VOLS[volLv];}
function ac(){try{
  if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();try{MG=AC.createGain();MG.connect(AC.destination);applyVol();}catch(e){MG=null;}}
  if(AC.state==="suspended")AC.resume();return AC;}catch(e){return null;}}
function toneAt(f,when,dur,type,vol){
  const c=ac();if(!c)return;
  const o=c.createOscillator(),g=c.createGain();
  o.connect(g);g.connect(MG||c.destination);
  o.type=type||"square";o.frequency.setValueAtTime(f,when);
  g.gain.setValueAtTime(vol||.06,when);g.gain.exponentialRampToValueAtTime(.001,when+dur);
  o.start(when);o.stop(when+dur+.02);
}
function tone(f,t0,dur,type,vol){toneAt(f,t0,dur,type,vol);}
function se(type){
  const c=ac();if(!c)return;const t=c.currentTime;
  const N={move:()=>tone(440,t,.05,"square",.025),talk:()=>tone(520,t,.07,"square",.05),
    hit:()=>{tone(160,t,.12,"sawtooth",.1);tone(90,t,.15,"square",.08);},
    slash:()=>{tone(900,t,.06,"sawtooth",.07);tone(1400,t+.05,.08,"sawtooth",.06);},
    fire:()=>{tone(300,t,.2,"sawtooth",.09);tone(150,t+.05,.25,"sawtooth",.09);},
    heal:()=>{tone(523,t,.12,"sine",.09);tone(659,t+.1,.12,"sine",.09);tone(784,t+.2,.2,"sine",.09);},
    gold:()=>{tone(1200,t,.08,"square",.06);tone(1600,t+.08,.12,"square",.06);},
    chest:()=>{tone(392,t,.12,"square",.07);tone(523,t+.12,.12,"square",.07);tone(659,t+.24,.2,"square",.07);},
    win:()=>{[523,659,784,1047].forEach((f,i)=>tone(f,t+i*.12,.15,"square",.07));},
    lvl:()=>{[523,659,784,1047,1319].forEach((f,i)=>tone(f,t+i*.1,.18,"square",.08));},
    lose:()=>{[400,350,300,200].forEach((f,i)=>tone(f,t+i*.2,.25,"sawtooth",.09));},
    run:()=>{tone(600,t,.1,"square",.06);tone(900,t+.08,.12,"square",.06);},
    curse:()=>{tone(110,t,.5,"sawtooth",.1);tone(92,t+.1,.5,"sawtooth",.1);},
    crit:()=>{tone(1200,t,.05,"sawtooth",.09);tone(1800,t+.04,.1,"sawtooth",.09);tone(120,t,.18,"square",.1);},
    gira:()=>{tone(400,t,.3,"sawtooth",.09);tone(800,t+.05,.3,"sawtooth",.08);tone(1200,t+.1,.25,"square",.06);tone(150,t,.35,"sawtooth",.09);},
    bossfire:()=>{tone(80,t,.6,"sawtooth",.12);tone(200,t+.05,.5,"sawtooth",.1);tone(60,t+.2,.5,"square",.1);},
    ice:()=>{tone(1400,t,.15,"triangle",.08);tone(1800,t+.05,.2,"sine",.07);tone(900,t+.1,.25,"triangle",.07);},
    die:()=>{[600,500,400,300,200].forEach((f,i)=>tone(f,t+i*.05,.1,"square",.06));}
  };
  (N[type]||N.talk)();
}
// BGM: 簡易ステップシーケンサ (midi, 0=休符)
const SONGS={
  field:{ms:210,seq:[72,76,79,76,81,79,76,74,72,76,79,76,81,84,81,79],bass:[48,55,53,55]},
  town:{ms:300,seq:[48,55,60,55,53,57,60,57,55,60,64,60,57,55,53,0],bass:[48,55,53,57]},
  dungeon:{ms:260,seq:[45,0,45,48,0,47,45,0,43,0,43,47,0,46,0,0],bass:[45,45,43,43]},
  battle:{ms:140,seq:[45,45,48,45,43,43,47,46,45,45,48,52,50,48,47,46],bass:[45,43,45,47]},
  boss:{ms:130,seq:[44,44,47,46,44,44,50,49,44,44,47,52,50,49,47,46],bass:[44,43,44,50]}
};
const mf=m=>440*Math.pow(2,(m-69)/12);
const EL_NAME={fire:"火",ice:"氷"};
function playBgm(mode){
  if(mode===bgmMode)return;stopBgm();
  if(!mode||!bgmOn)return;
  const s=SONGS[mode];if(!s)return;
  bgmMode=mode;bgmStep=0;
  const c=ac();bgmNext=(c?c.currentTime:0)+0.08;
  bgmTimer=setInterval(()=>{
    if(!bgmOn||bgmMode!==mode||document.hidden)return; // 画面を 見ていない間は 鳴らさない
    const c2=ac();if(!c2)return;
    if(bgmNext<c2.currentTime-0.25)bgmNext=c2.currentTime+0.05; // 長時間停止後のバースト防止
    const stepDur=s.ms/1000;
    while(bgmNext<c2.currentTime+0.35){
      const n=s.seq[bgmStep%s.seq.length],bn=s.bass[bgmStep%s.bass.length];
      if(n)toneAt(mf(n),bgmNext,.16,"square",.035);
      if(bn)toneAt(mf(bn-12),bgmNext,.22,"triangle",.05);
      bgmNext+=stepDur;bgmStep++;
    }
  },100);
}
function stopBgm(){if(bgmTimer)clearInterval(bgmTimer);bgmTimer=null;bgmMode=null;}
function refreshBgmBtn(){document.getElementById("btn-bgm").textContent=bgmOn?"🎵ON":"🎵OFF";}
function refreshVolBtn(){const b=document.getElementById("btn-vol");b.textContent=VOL_ICON[volLv];b.title="おんりょう: "+["大","中","小"][volLv];}
function cycleVol(){volLv=(volLv+1)%VOLS.length;try{localStorage.setItem("dq_vol",String(volLv));}catch(e){}applyVol();refreshVolBtn();se("talk");}

/* ================= データ ================= */
const T=24;
const cv=document.getElementById("game"),ctx=cv.getContext("2d");
ctx.imageSmoothingEnabled=false;
const msgbox=document.getElementById("msgbox"),cmdbox=document.getElementById("cmdbox"),overlay=document.getElementById("overlay");
const MAPS={field:FIELD,town:TOWN,dungeon:DUNGEON,cave:CAVE,volcano:VOLCANO,ice:ICE,tower:TOWER,temple:TEMPLE};
const isDun=m=>m==="dungeon"||m==="cave"||m==="volcano"||m==="ice"||m==="tower"||m==="temple";
const MAPEXIT={dungeon:{x:22,y:19,n:"魔王城"},cave:{x:5,y:23,n:"水晶の ほこら"},volcano:{x:14,y:2,n:"ほのおの火山"},ice:{x:26,y:12,n:"氷の洞くつ"},tower:{x:27,y:17,n:"天空の塔"},temple:{x:22,y:14,n:"海神の神殿"}};
const mapBgm=()=>S.map==="town"?"town":isDun(S.map)?"dungeon":"field";
const WEAPONS=[{n:"ひのきのぼう",atk:2,price:0},{n:"どうのつるぎ",atk:5,price:60},{n:"はがねのつるぎ",atk:10,price:200,fx:{crit:.03}},{n:"ほのおのつるぎ",atk:16,price:480,fx:{crit:.06}},{n:"ゆうしゃのつるぎ",atk:24,price:1200,fx:{crit:.10}},{n:"りゅうのつるぎ",atk:32,price:2400,fx:{crit:.12,vamp:.10}},{n:"えいえんのつるぎ",atk:42,price:0,fx:{crit:.15,vamp:.15}}];
const ARMORS=[{n:"ぬののふく",def:1,price:0},{n:"かわのよろい",def:4,price:80},{n:"くさりかたびら",def:8,price:240,fx:{pres:.25}},{n:"はがねのよろい",def:13,price:520,fx:{pres:.5}},{n:"ひかりのよろい",def:20,price:1300,fx:{pres:.75,regen:.01}},{n:"りゅうのよろい",def:27,price:2600,fx:{pres:1,regen:.02}},{n:"えいえんのよろい",def:36,price:0,fx:{pres:1,regen:.03}}];
/* ---- パーティ(仲間) ---- */
const ALLY={
  warrior:{gw:1,n:"ガイ",e:"🛡️",job:"せんし",hp:L=>Math.round(30+6*(L-1)),mp:L=>0,atk:L=>Math.round(4+2.0*(L-1)),def:L=>Math.round(3+1.7*(L-1))},
  priest:{gw:0.6,n:"ミナ",e:"🧙",job:"そうりょ",hp:L=>Math.round(20+4*(L-1)),mp:L=>Math.round(10+3.5*(L-1)),atk:L=>Math.round(2+1.2*(L-1)),def:L=>Math.round(2+1.5*(L-1))},
  mage:{gw:0.8,n:"リノ",e:"🔮",job:"まほうつかい",hp:L=>Math.round(18+3.5*(L-1)),mp:L=>Math.round(14+4.5*(L-1)),atk:L=>Math.round(2+1.0*(L-1)),def:L=>Math.round(2+1.2*(L-1))},
  thief:{gw:0.8,n:"ガルド",e:"🗡️",job:"とうぞく",hp:L=>Math.round(24+4.5*(L-1)),mp:L=>0,atk:L=>Math.round(3+1.7*(L-1)),def:L=>Math.round(2+1.3*(L-1))}};
/* 仲間の装備(段階0〜4)。ぶきやで買える */
const ALLY_GEAR={
  warrior:{w:["こんぼう","てつのおの","はがねのおの","ほのおのおの","ぐんしんのおの"],a:["ぬののふく","かわのたて","てつのよろい","はがねのよろい","ぐんしんのよろい"]},
  priest:{w:["きのつえ","まけんのつえ","せいなるつえ","ひかりのつえ","ほしのつえ"],a:["ぬののローブ","ぎんのローブ","せいなるローブ","ひかりのローブ","ほしのローブ"]},
  mage:{w:["ひのきのつえ","まほうのつえ","ほのおのつえ","こおりのつえ","いかずちのつえ"],a:["ぬののローブ","まほうのローブ","ぎんのローブ","げんじゅつのローブ","けんじゃのローブ"]},
  thief:{w:["ナイフ","どくばり","ブーメラン","ぎんのダガー","ようへいのやいば"],a:["たびのふく","かわのこて","ぬのマント","かげのよろい","やみのマント"]}};
const GEAR_W=[0,4,9,15,22],GEAR_WP=[0,80,220,500,1100],GEAR_A=[0,3,6,10,16],GEAR_AP=[0,70,200,450,1000];
const allyAtk=a=>ALLY[a.id].atk(S.lv)+Math.round(GEAR_W[a.w||0]*ALLY[a.id].gw);
const allyDef=a=>ALLY[a.id].def(S.lv)+GEAR_A[a.a||0];
const spellBonus=a=>(a.w||0)*(a.id==="mage"?5:2); // 杖で呪文が強くなる
const MAXPARTY=4;
const PARTY_BOSS_HP=[0,0.7,1.4,2.7,3.3]; // 仲間の人数ごとのボスHP上乗せ
const KING_PARTY_HP=[0,0.7,1.4,2.6,2.7]; // 番竜と魔王だけ: 低レベルで 人数が多いほど 不利に ならないように
/* ---- 仲間イベント: 条件を満たして まちに入ると 1回だけ ---- */
const ALLY_EVENTS=[
  {id:"warrior",who:"warrior",lv:10,t:"🛡️ガイ「むかし おれは あるじを まもれなかった。こんどこそ…おまえを まもる！」\n(ガイの ちかいで こうげき+2)",fn:()=>{S.atk+=2;}},
  {id:"priest",who:"priest",lv:12,t:"🧙ミナ「みちで ひろった せいすいです。みんなで つかって ください。」\n(やくそう+5・まほうすい+3)",fn:()=>{S.herb+=5;S.mwater+=3;}},
  {id:"mage",who:"mage",lv:14,t:"🔮リノ「けんきゅうの せいかが でたよ！ きみの まりょくも のばせるはず。」\n(さいだいMP+6)",fn:()=>{S.maxmp+=6;S.mp+=6;}},
  {id:"thief",who:"thief",lv:12,t:"🗡️ガルド「…じつは むかし ためた へそくりが ある。おまえに やるよ。」\n(600G てにいれた)",fn:()=>{S.gold+=600;}},
  {id:"warrior2",who:"warrior",lv:18,t:"🛡️ガイ「あしたも けいこを つけてくれ。おまえと いると つよく なれる気がする。」\n(ガイの くんれんで しゅび+2)",fn:()=>{S.def+=2;}},
  {id:"priest2",who:"priest",lv:20,t:"🧙ミナ「ねがいを こめて いのりました。みんなの ぶじを…」\n(いのりの ちからで さいだいHP+10)",fn:()=>{S.maxhp+=10;S.hp+=10;}},
  {id:"thief2",who:"thief",lv:18,t:"🗡️ガルド「おたからの ありかを みつけたぜ。ぶんどり品だ、うけとれ！」\n(1500G てにいれた)",fn:()=>{S.gold+=1500;}},
  {id:"mage2",who:"mage",lv:22,t:"🔮リノ「あたらしい まじゅつの ていこうりょくを あみだしたよ！」\n(まほうの ちからで さいだいMP+8)",fn:()=>{S.maxmp+=8;S.mp+=8;}},
  {id:"warrior3",who:"warrior",lv:24,t:"🛡️ガイ「おまえの かげに なれて よかった。これからも ともに だ。」\n(ともの ちかいで こうげき+3)",fn:()=>{S.atk+=3;}},
  {id:"priest3",who:"priest",lv:24,t:"🧙ミナ「ほしの ひかりが わたしに かたりかけて くれました。」\n(ほしの ひかりで さいだいHP+15)",fn:()=>{S.maxhp+=15;S.hp+=15;}},
  {id:"thief3",who:"thief",lv:24,t:"🗡️ガルド「おれの かくしだからを ぜんぶ くれてやる。ふるい なかまの おんがえし さ。」\n(3000G てにいれた)",fn:()=>{S.gold+=3000;}},
  {id:"mage3",who:"mage",lv:26,t:"🔮リノ「ぼくの けんきゅうは かんせいした。さいごの まりょくを きみに…」\n(さいだいMP+12)",fn:()=>{S.maxmp+=12;S.mp+=12;}}];
function allyEventText(){
  S.flag.aev=S.flag.aev||{};
  const e=ALLY_EVENTS.find(x=>!S.flag.aev[x.id]&&S.lv>=x.lv&&partyList().some(a=>a.id===x.who));
  if(!e)return "";
  S.flag.aev[e.id]=true;e.fn();return "\n\n"+e.t;
}
function banterLine(){
  const al=aliveAllies();if(!al.length)return "";
  const k=Math.floor(S.steps/90),a=al[k%al.length],m=BANTER_MAP[S.map];
  const pool=BANTER[a.id];
  const r=Math.floor(k/al.length),line=(m&&r%2===0&&m[a.id])?m[a.id]:pool[r%pool.length];
  return ALLY[a.id].e+ALLY[a.id].n+line;
}
function entryLine(map){ // 初めて入ったダンジョンで 仲間が ひとこと
  const al=aliveAllies();if(!al.length||!BANTER_MAP[map])return "";
  if(S.flag.entry&&S.flag.entry[map])return "";
  const a=al[0];return "\n"+ALLY[a.id].e+ALLY[a.id].n+BANTER_MAP[map][a.id];
}
function markEntry(map){S.flag.entry=S.flag.entry||{};S.flag.entry[map]=true;} // 台詞を出した後に呼ぶ
const partyList=()=>S.party||[];
const aliveAllies=()=>partyList().filter(a=>a.hp>0);
function makeAlly(id){const L=S.lv;return {id,hp:ALLY[id].hp(L),mp:ALLY[id].mp(L),maxhp:ALLY[id].hp(L),maxmp:ALLY[id].mp(L),w:0,a:0};}
function syncParty(full){ // レベルに合わせて能力を更新。full=全回復+復活
  partyList().forEach(a=>{const d=ALLY[a.id];a.maxhp=d.hp(S.lv);a.maxmp=d.mp(S.lv);if(full){a.hp=a.maxhp;a.mp=a.maxmp;}else{a.hp=Math.min(a.hp,a.maxhp);a.mp=Math.min(a.mp,a.maxmp);}});
}
function healParty(){partyList().forEach(a=>{a.hp=a.maxhp;a.mp=a.maxmp;});}
const wfx=()=>WEAPONS[S.wi].fx||{},afx=()=>ARMORS[S.ai].fx||{};
const critRate=()=>0.12+(wfx().crit||0);
const fxText=f=>f?[f.crit?"会心+"+Math.round(f.crit*100)+"%":"",f.vamp?"吸血"+Math.round(f.vamp*100)+"%":"",f.pres?(f.pres>=1?"どく無効":"どく耐性"+Math.round(f.pres*100)+"%"):"",f.regen?"毎ターン回復"+Math.round(f.regen*100)+"%":""].filter(Boolean).join("・"):"";
/* ショップに並ぶ次の装備。段階5はクリア後、段階6は宝箱のみ */
const nextWeap=()=>{const w=WEAPONS[S.wi+1];return w&&(S.wi+1<=4||(S.wi+1===5&&S.cleared))?w:null;};
const nextArmor=()=>{const a=ARMORS[S.ai+1];return a&&(S.ai+1<=4||(S.ai+1===5&&S.cleared))?a:null;};
const CHEST_FIXED={
  "field:10,16":{t:"gold",v:100},"field:15,26":{t:"herb",v:2},
  "dungeon:17,22":{t:"gold",v:50},"dungeon:15,22":{t:"herb",v:2},
  "dungeon:16,18":{t:"gold",v:120},"dungeon:13,14":{t:"mwater",v:2},
  "dungeon:11,16":{t:"gold",v:200},"dungeon:9,16":{t:"weap",v:1},
  "dungeon:13,10":{t:"gold",v:250},"dungeon:15,6":{t:"armor",v:1},
  "dungeon:5,22":{t:"gold",v:300},"dungeon:17,6":{t:"mwater",v:2},
  "dungeon:3,22":{t:"gold",v:350},"dungeon:14,2":{t:"weap",v:2},
  "dungeon:8,6":{t:"gold",v:400},"dungeon:4,18":{t:"armor",v:2},
  "dungeon:3,10":{t:"gold",v:500},"dungeon:12,2":{t:"mwater",v:3},
  "dungeon:6,6":{t:"weap",v:3},"dungeon:1,10":{t:"armor",v:3},
  "dungeon:5,14":{t:"gold",v:600},"dungeon:3,14":{t:"weap",v:4},
  "dungeon:2,2":{t:"armor",v:4},
  "cave:1,7":{t:"up",k:"maxhp",v:8,n:"いのちのきのみ"},"cave:19,7":{t:"gold",v:350},
  "cave:7,16":{t:"up",k:"def",v:2,n:"まもりのたね"},"cave:13,16":{t:"herb",v:3},
  "cave:8,1":{t:"up",k:"atk",v:3,n:"ちからのたね"},"cave:12,1":{t:"up",k:"maxmp",v:6,n:"ふしぎなきのみ"},
  "volcano:4,3":{t:"up",k:"maxhp",v:10,n:"ほのおのきのみ"},"volcano:22,3":{t:"gold",v:1200},
  "volcano:2,10":{t:"mwater",v:4},"volcano:22,10":{t:"gold",v:900},
  "volcano:8,17":{t:"up",k:"def",v:2,n:"まもりのたね"},"volcano:16,17":{t:"up",k:"maxmp",v:8,n:"ふしぎなきのみ"},
  "volcano:10,1":{t:"weap",v:5},"volcano:14,1":{t:"armor",v:5},
  "volcano:22,14":{t:"weap",v:6},"volcano:22,16":{t:"armor",v:6},
  "ice:5,13":{t:"gold",v:700},"ice:15,13":{t:"mwater",v:5},"ice:1,5":{t:"up",k:"def",v:2,n:"こおりのたね"},"ice:19,9":{t:"gold",v:900},
  "ice:5,1":{t:"up",k:"maxhp",v:12,n:"ゆきのきのみ"},"ice:15,1":{t:"up",k:"atk",v:3,n:"ちからのこおり"},
  "tower:5,13":{t:"gold",v:1200},"tower:15,13":{t:"mwater",v:6},"tower:1,5":{t:"up",k:"def",v:3,n:"くものよろい"},"tower:19,9":{t:"gold",v:1500},
  "tower:5,1":{t:"up",k:"maxhp",v:20,n:"てんくうのみ"},"tower:15,1":{t:"up",k:"atk",v:4,n:"かぜのはね"},
  "temple:5,13":{t:"gold",v:1800},"temple:15,13":{t:"mwater",v:7},"temple:1,5":{t:"up",k:"def",v:3,n:"しんじゅのうろこ"},"temple:19,9":{t:"gold",v:2200},
  "temple:5,1":{t:"up",k:"maxhp",v:25,n:"うみのいのち"},"temple:15,1":{t:"up",k:"maxmp",v:12,n:"しおかぜのたま"}
};
const SPELLS=[
 {id:"hoimi",n:"ホイミ",mp:3,minLv:2,t:"heal",d:"HPを25+Lv×2回復"},
 {id:"mera",n:"メラ",mp:4,minLv:3,t:"atk",el:"fire",d:"12+Lv×3ダメージ(火)"},
 {id:"kiari",n:"キアリー",mp:3,minLv:4,t:"heal",d:"どくを なおす"},
 {id:"ril",n:"リレミト",mp:6,minLv:5,t:"field",d:"ダンジョンから脱出(場外用)"},
 {id:"scara",n:"スカラ",mp:4,minLv:5,t:"sup",d:"4ターン しゅび1.5倍"},
 {id:"gira",n:"ギラ",mp:8,minLv:6,t:"atk",el:"fire",d:"20+Lv×4ダメージ(火)"},
 {id:"hyado",n:"ヒャド",mp:6,minLv:7,t:"atk",el:"ice",d:"20+Lv×3ダメージ(氷)"},
 {id:"lucani",n:"ルカニ",mp:5,minLv:7,t:"sup",d:"てきの しゅびを 半分に"},
 {id:"behoimi",n:"ベホイミ",mp:8,minLv:8,t:"heal",d:"HPを70回復"},
 {id:"rariho",n:"ラリホー",mp:5,minLv:8,t:"sup",d:"てきを ねむらせる(ボスには きかない)"},
 {id:"bikilt",n:"バイキルト",mp:6,minLv:9,t:"sup",d:"4ターン こうげき1.6倍"},
 {id:"meramy",n:"メラミ",mp:9,minLv:10,t:"atk",el:"fire",d:"28+Lv×4ダメージ(火)"},
 {id:"begiram",n:"ベギラマ",mp:12,minLv:13,t:"atk",el:"fire",d:"45+Lv×5ダメージ(火)"},
 {id:"behoma",n:"ベホマ",mp:14,minLv:14,t:"heal",d:"HPを ぜんかいふく"}];
const maouDown=()=>!!(S.flag.maou||(S.cleared&&!S.ng)); // この冒険で 魔王を たおしたか
// 次の目的。to は目的のあるマップ、pos はそのマップ内の座標(レベル上げなど場所がない目的は to なし)
function goalInfo(){
  const at=(text,to,pos)=>({text,to:to||null,pos:pos||null});
  const f=S.flag;
  if(maouDown()){ // 魔王をたおしたあと: 残っている強敵を順に案内
    if(!f.guardian)return at("南西の 水晶の ほこらの ぬしに いどむ","cave",[10,3]);
    if(!S.boat)return at("まちの 船長に 話して ふねを かりる","town",[16,13]);
    if(!f.majin)return at("北の ほのおの火山の 魔神を たおす(Lv13めやす)","volcano",[12,5]);
    if(!f.queen)return at("東の 氷の洞くつの 女王を たおす(Lv14めやす)","ice",[10,3]);
    if(!f.zeph)return at("東の はての 天空の塔の 嵐のりゅうを たおす(Lv18めやす)","tower",[10,3]);
    if(S.cleared&&!f.secret)return at("ほのおの火山の とびらの おくの 竜王に いどむ(Lv20めやす)","volcano",[18,15]);
    if(!f.posei)return at("東の 小島の 海神の神殿で 海の神を たおす(Lv24めやす)","temple",[10,3]);
    if(!f.chrono)return at("天空の塔の 時の番人に いどむ(Lv26めやす)","tower",[10,7]);
    return at("すべての 強敵を たおした！ずかんや クエストを きわめよう");
  }
  if(!S.metKing)return at("まち(北西)で 王様に会う","town",[9,9]);
  if(S.lv<5)return at("レベル5をめざす(スライム・ゴブリン狩り)");
  if(S.wi<2||S.ai<2)return at("はがね装備を買う(ぶきや)","town",[5,4]);
  if(S.lv<10)return at("レベル10をめざす(北・東エリア)");
  if(S.wi<3||S.ai<3)return at("ほのお・はがね装備を そろえる(ぶきや・魔王城の宝箱)","town",[5,4]);
  if(S.lv<11)return at("レベル11をめざす(魔王城で修行)","dungeon",[17,13]);
  return at("北東の魔王城で ひめを救え！","dungeon",[17,13]);
}
function nextGoal(){return "つぎの目的: "+goalInfo().text;}
// いまのマップで しるしを つける座標。別の場所なら 入口か 出口を指す
const FIELD_GATE={cave:"C",volcano:"V",ice:"I",tower:"T",temple:"S"};
function tilesOf(map,ch){const r=[];MAPS[map].forEach((row,y)=>{for(let x=0;x<row.length;x++)if(row[x]===ch)r.push([x,y]);});return r;}
function goalMarker(){
  const g=goalInfo();
  if(!g.to)return null;
  if(S.map===g.to)return g.pos;
  if(S.map==="field")return g.to==="town"?[3,7]:g.to==="dungeon"?[22,23]:tilesOf("field",FIELD_GATE[g.to])[0];
  const ex=tilesOf(S.map,"6");
  return ex[Math.floor(ex.length/2)]||null;
}

/* ================= 状態 ================= */
let S=null,B=null,npcs=[];
let safeSteps=0;
let helpOpen=false; // あそびかたを 開いている間は 操作を うけつけない
function newGame(){
  S={map:"field",x:7,y:5,rx:7,ry:5,dir:"down",lv:1,hp:24,maxhp:24,mp:7,maxmp:7,
    atk:3,def:2,exp:0,gold:40,wi:0,ai:0,herb:3,mwater:1,metKing:false,kills:0,
    tactic:null,dex:{},quests:{},poison:false,antidote:0,luck:0,rested:0,blessed:false,bank:0,party:[],boat:false,sail:false,cleared:false,fish:{n:0,rare:0},
    flag:{chest:{}},steps:0,mode:"walk",t0:Date.now(),ptime:0,bossTurn:0};
}
const SLOT_KEYS=["dq_save2","dq_save_s2","dq_save_s3"]; // 1番目は旧セーブと同じキー(互換)
let curSlot=0;
try{const v=+localStorage.getItem("dq_slot");if(v>=0&&v<SLOT_KEYS.length)curSlot=v;}catch(e){}
const slotKey=i=>SLOT_KEYS[i==null?curSlot:i];
function readSlot(i){try{const s=localStorage.getItem(slotKey(i));if(!s)return null;const o=JSON.parse(s);return o&&o.lv?o:null;}catch(e){return null;}}
function setSlot(i){curSlot=i;try{localStorage.setItem("dq_slot",String(i));}catch(e){}}
function save(){try{S.ptime=(S.ptime||0)+Math.max(0,Date.now()-S.t0);S.t0=Date.now();localStorage.setItem(slotKey(),JSON.stringify(S));}catch(e){}}
function load(i){try{const s=localStorage.getItem(slotKey(i));if(!s)return false;const o=JSON.parse(s);if(!o||!o.lv)return false;if(i!=null)setSlot(i);S=o;S.rx=S.x;S.ry=S.y;S.t0=Date.now();if(S.ptime==null)S.ptime=0;if(S.kills==null)S.kills=0;if(S.mwater==null)S.mwater=0;if(!S.dex)S.dex={};if(!S.quests)S.quests={};if(!S.fish)S.fish={n:0,rare:0};if(S.antidote==null)S.antidote=0;if(S.luck==null)S.luck=0;if(S.rested==null)S.rested=0;if(S.bank==null)S.bank=0;if(!S.party)S.party=[];S.party.forEach(a=>{if(a.w==null)a.w=0;if(a.a==null)a.a=0;});if(!S.flag)S.flag={chest:{}};if(S.mode==="clear")S.cleared=true;if(S.mode!=="walk")S.mode="walk";return true;}catch(e){return false;}}
const playMs=()=>(S.ptime||0)+Math.max(0,Date.now()-S.t0);
const expNeed=()=>S.lv*S.lv*8+30;
const atkV=()=>S.atk+WEAPONS[S.wi].atk;
const defV=()=>S.def+ARMORS[S.ai].def;
const knownSpells=()=>SPELLS.filter(s=>S.lv>=s.minLv);
const gainHp=v=>{const r=Math.max(0,Math.min(v,S.maxhp-S.hp));S.hp+=r;return r;}; // 実際に ふえた量を 返す
const gainMp=v=>{const r=Math.max(0,Math.min(v,S.maxmp-S.mp));S.mp+=r;return r;};

/* ================= メッセージ(タイプライター) ================= */
let typeInt=null,typing=false,fullText="",shown=0,sayCb=null;
function renderMsg(done){msgbox.textContent=fullText.slice(0,shown)+(done?"\n▼":"");}
function say(text,cb){
  fullText=text;shown=0;sayCb=cb||null;typing=true;hideCmd();
  clearInterval(typeInt);
  typeInt=setInterval(()=>{
    shown+=2;
    if(shown>=fullText.length){
      shown=fullText.length;typing=false;clearInterval(typeInt);
      renderMsg(true);
      // さくせん中は自動で進行
      if(S&&S.tactic&&S.mode==="battle"&&sayCb){
        const cb=sayCb;
        const auto=()=>{if(sayCb!==cb||!S||!S.tactic||S.mode!=="battle")return;if(helpOpen){setTimeout(auto,300);return;}sayCb=null;cb();};
        setTimeout(auto,950);
      }
      return;
    }
    renderMsg(false);
  },18);
  renderMsg(false);
}
function advance(){
  ac();
  if(typing){shown=fullText.length;typing=false;clearInterval(typeInt);renderMsg(true);se("talk");return;}
  if(sayCb){const f=sayCb;sayCb=null;se("talk");f();}
}
const BACK_LABELS=["もどる","やめる","やめておく","とじる","みせを でる","あとで","まだ じゅんびする"];
function showCmd(list){
  sayCb=null;cmdbox.innerHTML="";cmdbox.classList.add("show");
  cmdbox.classList.toggle("long",list.some(c=>c.label.includes("\n"))); // 説明つきの ボタンは せまい画面でも 2列
  list.forEach(c=>{
    const b=document.createElement("button");b.className="cmd";b.textContent=c.label;
    b.onclick=ev=>{ev.stopPropagation();ac();se("talk");hideCmd();c.fn();};
    cmdbox.appendChild(b);
  });
}
function hideCmd(){cmdbox.classList.remove("show");cmdbox.innerHTML="";}
function updateStatus(){
  if(!S)return;
  document.getElementById("st-lv").textContent=S.lv;
  document.getElementById("st-exp").textContent="つぎ"+(expNeed()-S.exp);
  document.getElementById("st-hp").textContent=S.hp+"/"+S.maxhp+(S.poison?" ☠":"");
  document.getElementById("st-mp").textContent=S.mp+"/"+S.maxmp;
  document.getElementById("st-g").textContent=S.gold;
  document.getElementById("st-item").textContent="💊"+S.herb+" 🧪"+S.mwater+(S.antidote>0?" 🌿"+S.antidote:"");
  document.querySelector("#hpbar i").style.width=Math.max(0,S.hp/S.maxhp*100)+"%";
  document.querySelector("#mpbar i").style.width=Math.max(0,S.mp/S.maxmp*100)+"%";
  const pb=document.getElementById("partybar");
  if(pb){
    if(partyList().length){
      pb.classList.remove("hidden");
      pb.innerHTML=partyList().map(a=>"<span"+(a.hp<=0?" class='dead'":"")+">"+ALLY[a.id].e+ALLY[a.id].n+" "+(a.hp<=0?"💤":a.hp+"/"+a.maxhp)+"</span>").join("");
    }else{pb.classList.add("hidden");pb.innerHTML="";}
  }
}

/* ================= NPC ================= */
const NPC_EMOJI={shop:"🧙",inn:"🧑‍🦰",church:"⛪",king:"🤴",girl:"👸",gate:"💂",sage:"🧓",sign:"🪧"};
function setupNPCs(){
  if(S.map==="town")npcs=[
    {x:9,y:9,t:"king"},{x:5,y:4,t:"shop"},{x:14,y:7,t:"inn"},
    {x:13,y:4,t:"church"},{x:7,y:12,t:"girl"},{x:3,y:10,t:"sage"},
    {x:16,y:10,t:"boy"},{x:12,y:11,t:"villager"},{x:16,y:13,t:"captain"},{x:11,y:13,t:"scholar"},{x:17,y:12,t:"fisher"},{x:7,y:2,t:"item"},{x:16,y:5,t:"bank"},{x:6,y:9,t:"fortune"}].concat(
      (S.flag.recruit&&S.flag.recruit.warrior)?[]:[{x:4,y:12,t:"warrior"}],
      (S.flag.recruit&&S.flag.recruit.priest)?[]:[{x:9,y:6,t:"priest"}],
      (S.flag.recruit&&S.flag.recruit.mage)?[]:[{x:13,y:9,t:"mage"}],
      (S.flag.recruit&&S.flag.recruit.thief)?[]:[{x:10,y:2,t:"thief"}]);
  else if(S.map==="field")npcs=[
    {x:19,y:20,t:"gate"},
    {x:18,y:14,t:"sign",msg:"🪧「→ 東の みずうみの 小島に 海神の神殿。ふねで わたれ(天空の塔の 竜を たおした 者のみ)」"},
    {x:25,y:16,t:"sign",msg:"🪧「→ 東の はてに 天空の塔(Lv18め安)。氷の女王を たおした 者だけが 入れる」"},
    {x:24,y:11,t:"sign",msg:"🪧「→ 東の 雪原に 氷の洞くつ(Lv14め安)。女王が 宝を まもる」"},
    {x:10,y:13,t:"sign",msg:"🪧「↑ 北の湖をこえると 魔王城が近い。まわりこんで 北東へ すすめ」"},
    {x:6,y:16,t:"sign",msg:"🪧「← 西に まち / 北東に 魔王城。夜道(ダンジョン)は きけん！」"}];
  else if(S.map==="volcano"){
    npcs=[{x:10,y:16,t:"sign",msg:"🪧「ほのおの火山。ようがんの 床は ダメージを うける(死にはしない)。おくの 魔神を たおせば 伝説の 武具が…」"}];
    if(!S.flag.majin)npcs.push({x:12,y:5,t:"majin"});
    if(!S.cleared)npcs.push({x:18,y:15,t:"sign",msg:"🪧「とびらは かたく とざされている…(魔王を たおした 者の ためだけに ひらく)」"});
    else if(!S.flag.secret)npcs.push({x:18,y:15,t:"secret"});
  }
  else if(S.map==="temple"){
    npcs=[{x:9,y:14,t:"sign",msg:"🪧「海神の神殿。さいおくの 海の神を たおせば 宝が…。ふねで しか たどりつけぬ 島に ある」"}];
    if(!S.flag.posei)npcs.push({x:10,y:3,t:"posei"});
  }
  else if(S.map==="tower"){
    npcs=[{x:9,y:14,t:"sign",msg:"🪧「天空の塔。さいじょうかいの 嵐の竜を たおせば 宝が…。魔王を たおした 者の前には 時の番人が あらわれるという」"}];
    if(!S.flag.zeph)npcs.push({x:10,y:3,t:"zeph"});
    if(S.cleared&&!S.flag.chrono)npcs.push({x:10,y:7,t:"chrono"});
  }
  else if(S.map==="ice"){
    npcs=[{x:9,y:14,t:"sign",msg:"🪧「氷の洞くつ。こおりの 呪文は きかない…ほのおが 弱点だ。おくの 女王を たおせば 宝が…！」"}];
    if(!S.flag.queen)npcs.push({x:10,y:3,t:"queen"});
  }
  else if(S.map==="cave"){
    npcs=[{x:8,y:14,t:"sign",msg:"🪧「水晶の ほこら。さいおくの おたからの間は 番人が まもっている。たおせば 力の たねが…！」"}];
    if(!S.flag.guardian)npcs.push({x:10,y:3,t:"guardian"});
  }
  else if(S.map==="dungeon")npcs=[
    {x:17,y:13,t:"girl",boss:true},
    {x:18,y:15,t:"sign",msg:"🪧「ひめは 北の行き止まりに とらわれている。番竜と 魔王が まちかまえるぞ」"}];
  else npcs=[];
}
function npcText(n){
  if(n.msg)return n.msg;
  switch(n.t){
    case "king":
      if(maouDown())return "🤴「ゆうしゃよ、よくぞ 魔王を たおしてくれた！だが 世界には まだ つよき ものが ひそんで おる。」\n"+nextGoal();
      if(!S.metKing)return "🤴「おお ゆうしゃよ！よくぞ もどった。魔王バーンは 北東の城に おる。わしからの はなむけに やくそうを さずけよう。レベル11と ほのお装備を そなえて 挑むのじゃ！」";
      return "🤴「魔王城は フィールド北東じゃ。ひめの前には 番竜ドラゴンが ひかえているぞ。ダンジョンの たからばこには 伝説の装備が ねむる。教会で こまめに きろくするのじゃぞ」";
    case "shop":return "🧙「ぶきやへ ようこそ！」";
    case "inn":return "🧑‍🦰「やどやへ ようこそ！一泊15Gです」";
    case "church":return "⛪「きょうかいです。おいのり(セーブ)しましょう」";
    case "girl":if(S.map==="dungeon"&&maouDown())return "👸「ここには まだ 魔王の まぼろしが のこっています…。うちかてば もういちど クリアとなり、つよくてニューゲームも えらべます。」";
      return S.map==="dungeon"?"👸「きてくれたのね…！でも 魔王の気配が ちかづいてくる…！」":"👧「ひめさまは 魔王城の おくに とらわれています…たすけてあげて！」";
    case "gate":if(maouDown())return "💂「魔王は たおれたが、城には まだ まものが うろついている。ゆだんするな。」";
      return "💂「この先が 魔王城だ。レベル11・ほのお装備が めやすだ。ダンジョン内は 強敵ぞろい。やくそうと まほうすいを 忘れるな」";
    case "posei":return "🔱「ひさしく 人の子が おとずれて いなかった…わが うずしおに のまれるが よい！」";
    case "zeph":return "🌪️「ここまで 登って きたか…わが かぜで ふきとばして くれよう！」";
    case "chrono":return "⏳「われは ときの 番人。魔王を うちたおした 力…われに みせてみよ。」";
    case "queen":return "❄️「…よくぞ ここまで 来た。わらわの こおりで ひえきるが よい！」";
    case "majin":return "👿「…ここを とおすわけには いかぬ。ほのおの ちからを みせてみよ！」";
    case "secret":return "🐲「…よくぞ ここまで きた。さいごの しれんだ。わが ほのおを うけてみよ！」";
    case "warrior":return "🛡️「おれは せんしの ガイ。うでに おぼえが ある。たびに ついて いってやっても いいぜ。」";
    case "thief":return "🗡️「おれは とうぞくの ガルド。けんと すばやさには じしんが ある。おたからの においがするぜ…ついていって いいか？」";
    case "mage":return "🔮「ぼくは まほうつかいの リノ。まほうの けんきゅうで 世界を まわっている。きみの たびに きょうりょく しようか？」";
    case "priest":return "🧙「わたしは そうりょの ミナ。きずついた なかまを いやすのが つとめです。」";
    case "item":return "🧑‍💼「どうぐやへ ようこそ！」";
    case "bank":return "🏦「ぎんこうへ ようこそ。」";
    case "fortune":return "🔮「ほしが ささやいておる…」";
    case "fisher":return "🎣「みずうみの そばで 水に むかって Aボタンを おすと つりが できるぞ。」";
    case "captain":return "⚓「ふねを かりたければ ほこらの ぬしを たおして みせろ！」";
    case "scholar":return "📚「ずかんを うめるのが わしの ゆめじゃ…」";
    case "guardian":return "💎「……ここから さきは とおさぬ。ちからを しめせ……」";
    case "boy":return "🧒「こんにちは！」";
    case "villager":{
      const L=["🧑‍🌾「北の湖の ほとりの 花畑は なぜか 傷が いえるんだ。(1回だけ ふしぎな力が ある)」",
        "🧑‍🌾「ぎんこうに あずけた おかねは 敗北しても へらないよ。」",
        "🧑‍🌾「毒を もつ 敵が いるぞ。どくけしそうか キアリーを わすれるな。」",
        "🧑‍🌾「宿屋は 15G。教会では おいのりで きろくできるよ。」",
        "🧑‍🌾「魔王城の たからばこには 強い そうびが ねむっているらしい。」",
        "🧑‍🌾「金色に かがやく スライムを 見た者がいる。すぐ にげるから 魔法で しとめるのが いいらしい。」",
        "🧑‍🌾「南西の 草原に 水晶の ほこらが あるそうじゃ。ぬしを たおすと 力の たねが 手に入るらしい。」",
        "🧑‍🌾「みずうみで つりが できるらしい。きんいろの さかなは 500Gで うれるとか。」",
        "🧑‍🌾「北の 湖の 小島には ほのおの 火山が あるそうじゃ。ふねが なければ いけんがな。」",
        "🧑‍🌾「ぬしの大蛇は 魔王城の 奥の方に すんでいるそうじゃ。」",
        "🧑‍🌾「"+nextGoal().replace("つぎの目的: ","旅の ヒントじゃ。")+"」"];
      return L[Math.floor(Math.random()*L.length)];}
    case "sage":return "🧓「じゅもんは レベルで おぼえる。メラ・ヒャドなどの こうげき、ホイミなどの かいふく、スカラなどの ほじょ。Bメニューの「つよさ・そうび」で いちらんを みられるじゃ。リレミトは ダンジョン脱出に べんりじゃぞ」";
  }
  return "……";
}

/* ================= マップ移動 ================= */
function tileAt(map,x,y){const m=MAPS[map];if(y<0||y>=m.length||x<0||x>=m[0].length)return "4";return m[y][x];}
function isWalk(ch,map){const w=isDun(map)?"036798L":"0356978CVITS";return w.indexOf(ch)>=0;}
function moving(){return Math.abs(S.x-S.rx)>0.03||Math.abs(S.y-S.ry)>0.03;}
function tryMove(dir){
  if(!S||helpOpen||S.mode!=="walk"||moving())return;
  if(fishState)cancelFish();
  S.dir=dir;
  const dx={left:-1,right:1,up:0,down:0}[dir],dy={up:-1,down:1,left:0,right:0}[dir];
  const nx=S.x+dx,ny=S.y+dy,m=MAPS[S.map];
  if(ny<0||ny>=m.length||nx<0||nx>=m[0].length)return;
  if(npcs.some(n=>n.x===nx&&n.y===ny))return;
  const ch=m[ny][nx];
  if(S.map==="field"&&ch==="S"&&!S.flag.zeph){say("うずまく 潮が 行く手を はばんでいる…\n(天空の塔の 嵐のりゅうを たおせば しずまるかも)");return;}
  if(S.map==="field"&&ch==="T"&&!S.flag.queen){say("天まで のびる 塔だ。入口は つよい 冷気で とざされている…\n(氷の洞くつの 女王を たおせば あくかも)");return;}
  if(S.map==="field"&&ch==="2"){                        // 水面: ふねが あれば すすめる
    if(!S.boat){say("そこは いけない！(みずうみだ)");return;}
    if(!S.sail){S.sail=true;se("talk");}
  }else{
    if(!isWalk(ch,S.map)){say("そこは いけない！");return;}
    if(S.sail){S.sail=false;se("talk");}                // 陸に ついたら おりる
  }
  se("move");S.x=nx;S.y=ny;S.steps++;if(safeSteps>0)safeSteps--;
  if(S.poison&&S.hp>1){S.hp--;updateStatus();}
  sayCb=null;hideCmd(); // 古い会話の続きを破棄
  // 遷移判定
  if(S.map==="field"&&nx>=1&&nx<=5&&ny>=5&&ny<=9){
    S.map="town";S.x=2;S.y=12;S.rx=2;S.ry=12;setupNPCs();se("talk");playBgm("town");
    say("まちに ついた！\n王様(🤴)に 会おう。ぶきや・やどや・教会あり。"+allyEventText());save();updateStatus();return;
  }
  if(S.map==="field"&&nx>=20&&nx<=25&&ny>=20&&ny<=26){
    S.map="dungeon";S.x=21;S.y=23;S.rx=21;S.ry=23;setupNPCs();se("curse");playBgm("dungeon");
    say("魔王城に しんにゅう した！\nひめ(👸)を さがせ！階段(金色)で 脱出できる。"+entryLine("dungeon"));markEntry("dungeon");updateStatus();return;
  }
  if(S.map==="field"&&ch==="V"){
    S.map="volcano";S.x=12;S.y=17;S.rx=12;S.ry=17;S.sail=false;setupNPCs();se("curse");playBgm("dungeon");
    say("ほのおの火山に はいった！\nようがんの 床は ダメージを うける。階段(金色)で 脱出できる。"+entryLine("volcano"));markEntry("volcano");updateStatus();return;
  }
  if(S.map==="field"&&ch==="S"){
    S.map="temple";S.x=10;S.y=14;S.rx=10;S.ry=14;S.sail=false;setupNPCs();se("curse");playBgm("dungeon");
    say("海神の神殿に はいった！\nさいおくに 海の神が まつられている…。階段(金色)で 脱出できる。"+entryLine("temple"));markEntry("temple");updateStatus();return;
  }
  if(S.map==="field"&&ch==="T"){
    S.map="tower";S.x=10;S.y=14;S.rx=10;S.ry=14;S.sail=false;setupNPCs();se("curse");playBgm("dungeon");
    say("天空の塔に はいった！\nさいじょうかいに 嵐の竜が いるらしい…。階段(金色)で 脱出できる。"+entryLine("tower"));markEntry("tower");updateStatus();return;
  }
  if(S.map==="field"&&ch==="I"){
    S.map="ice";S.x=10;S.y=14;S.rx=10;S.ry=14;S.sail=false;setupNPCs();se("curse");playBgm("dungeon");
    say("氷の洞くつに はいった！\nおくに 氷の女王が いるらしい…。階段(金色)で 脱出できる。"+entryLine("ice"));markEntry("ice");updateStatus();return;
  }
  if(S.map==="field"&&ch==="C"){
    S.map="cave";S.x=10;S.y=16;S.rx=10;S.ry=16;setupNPCs();se("curse");playBgm("dungeon");
    say("水晶の ほこらに はいった！\nさいおくに ぬしが いるらしい…。階段(金色)で 脱出できる。"+entryLine("cave"));markEntry("cave");updateStatus();return;
  }
  if(ch==="6"){
    if(S.map==="temple"){S.map="field";S.x=22;S.y=14;S.rx=22;S.ry=14;S.sail=false;setupNPCs();playBgm("field");say("海神の神殿から 出た！\n(ふねで 沖へ もどれる)");}
    else if(S.map==="tower"){S.map="field";S.x=27;S.y=17;S.rx=27;S.ry=17;setupNPCs();playBgm("field");say("天空の塔から 出た！");}
    else if(S.map==="ice"){S.map="field";S.x=26;S.y=12;S.rx=26;S.ry=12;setupNPCs();playBgm("field");say("氷の洞くつから 出た！");}
    else if(S.map==="volcano"){S.map="field";S.x=14;S.y=2;S.rx=14;S.ry=2;setupNPCs();playBgm("field");say("ほのおの火山から 出た！\n(ふねで みずうみに もどれる)");}
    else if(S.map==="cave"){S.map="field";S.x=5;S.y=23;S.rx=5;S.ry=23;setupNPCs();playBgm("field");say("水晶の ほこらから 出た！");}
    else if(S.map==="town"){S.map="field";S.x=2;S.y=4;S.rx=2;S.ry=4;setupNPCs();playBgm("field");say("フィールドに でた！");}
    else if(S.map==="dungeon"){S.map="field";S.x=22;S.y=19;S.rx=22;S.ry=19;setupNPCs();playBgm("field");say("魔王城から 脱出した！\nじゅんびを ととのえて 再挑戦しよう。");}
    updateStatus();return;
  }
  const key=S.map+":"+nx+","+ny;
  if(ch==="L"){                                          // ようがん: ダメージ床(死なない)
    const d=Math.min(6,Math.max(0,S.hp-1));S.hp-=d;se("hit");hurtT=.5;updateStatus();
    say("あつい！ ようがんで "+d+"ダメージ！");return;
  }
  if(ch==="7"&&!S.flag.chest[key]){openChest(key);return;}
  // せいなるいずみ(フィールドの花畑): 各1回HP15回復
  if(S.map==="field"&&ch==="8"){
    const ik="izumi:"+nx+","+ny;
    if(!S.flag.chest[ik]&&S.hp<S.maxhp){
      S.flag.chest[ik]=true;S.hp=Math.min(S.maxhp,S.hp+15);se("heal");save();updateStatus();
      say("🌸せいなるいずみ！ HPが 15かいふくした！",null);return;
    }
  }
  if(S.map!=="town"&&(ch==="0"||ch==="9")&&safeSteps<=0){
    const rate=S.map==="dungeon"?0.13:S.map==="volcano"?0.12:(S.map==="cave"||S.map==="ice"||S.map==="tower"||S.map==="temple")?0.11:0.08;
    if(Math.random()<rate){startBattle({terrain:ch});return;}
  }
  if(S.steps>0&&S.steps%90===0&&partyList().length&&S.map!=="town"){const bl=banterLine();if(bl)say(bl);}
  updateStatus();
}
function openChest(key){
  S.flag.chest[key]=true;
  const loot=CHEST_FIXED[key]||{t:"gold",v:800};
  se("chest");
  let t="たからばこを あけた！\n";
  if(loot.t==="gold"){S.gold+=loot.v;t+=loot.v+"G てにいれた！";}
  else if(loot.t==="herb"){S.herb+=loot.v;t+="やくそう×"+loot.v+" てにいれた！";}
  else if(loot.t==="mwater"){S.mwater+=loot.v;t+="まほうすい×"+loot.v+" てにいれた！";}
  else if(loot.t==="up"){
    S[loot.k]+=loot.v;if(loot.k==="maxhp")S.hp+=loot.v;if(loot.k==="maxmp")S.mp+=loot.v;
    t+=loot.n+"を てにいれた！\n"+({atk:"ちから",def:"まもり",maxhp:"さいだいHP",maxmp:"さいだいMP"})[loot.k]+"が "+loot.v+" あがった！";
  }
  else if(loot.t==="weap"){
    if(loot.v>S.wi){S.wi=loot.v;t+=WEAPONS[loot.v].n+"を てにいれた！こうげき"+atkV()+"に！";}
    else{S.gold+=300;t+="(すでにもっているので 300Gに かえた)";}
  }
  else if(loot.t==="armor"){
    if(loot.v>S.ai){S.ai=loot.v;t+=ARMORS[loot.v].n+"を てにいれた！しゅび"+defV()+"に！";}
    else{S.gold+=300;t+="(すでにもっているので 300Gに かえた)";}
  }
  save();say(t);updateStatus(); // 中身を 入れてから きろくする(先に きろくすると 中身が 消える)
}

/* ================= 会話・施設 ================= */
/* ---- 釣り(みずうみ・川のそばで水に向かってA) ---- */
let fishState=null,fishTimer=null;
const FISH_LOOT=[ // 累積確率
  {p:.45,n:"こざかな",fn:()=>{S.gold+=20;return "20G で うれそうだ！";}},
  {p:.70,n:"くすりそう",fn:()=>{S.herb++;return "やくそう×1 を てにいれた！";}},
  {p:.85,n:"まほうのこけ",fn:()=>{S.mwater++;return "まほうすい×1 を てにいれた！";}},
  {p:.95,n:"おおきな さかな",fn:()=>{S.gold+=120;return "120G で うれそうだ！";}},
  {p:1.01,n:"きんいろの さかな",rare:true,fn:()=>{S.gold+=500;return "500G の かちが ある！";}}];
const FISH_DEEP=[ // 沖(ふねの上)の 累積確率
  {p:.30,n:"おおきな さかな",fn:()=>{S.gold+=150;return "150G で うれそうだ！";}},
  {p:.55,n:"マグロ",fn:()=>{S.gold+=300;return "300G の かちが ある！";}},
  {p:.75,n:"まほうのさかな",fn:()=>{S.mwater+=3;return "まほうすい×3 を てにいれた！";}},
  {p:.90,n:"しんじゅがい",fn:()=>{S.gold+=600;return "600G の かちが ある！";}},
  {p:1.01,n:"うみの ぬし",rare:true,fn:()=>{S.gold+=1500;return "1500G の だいものだ！";}}];
function waterAhead(){
  if(!S||S.map!=="field")return false;
  const dx={left:-1,right:1,up:0,down:0}[S.dir],dy={up:-1,down:1,left:0,right:0}[S.dir];
  const m=MAPS.field,x=S.x+dx,y=S.y+dy;
  return !!m[y]&&m[y][x]==="2";
}
function cancelFish(){clearTimeout(fishTimer);fishTimer=null;fishState=null;}
function startFishing(){
  cancelFish();fishState={phase:"wait"};se("talk");
  say("ウキを たらした…\n(さかなが かかったら Aボタン！)");
  fishTimer=setTimeout(()=>{
    if(!fishState)return;
    fishState.phase="bite";se("heal");say("💦 ヒット！ いまだ！");
    fishTimer=setTimeout(()=>{if(!fishState)return;cancelFish();say("さかなに にげられた…");},900);
  },1200+Math.floor(Math.random()*2300));
}
function fishPress(){
  if(!fishState)return;
  if(fishState.phase==="wait"){cancelFish();say("はやすぎた！ さかなが にげてしまった…");return;}
  cancelFish();
  const r=Math.random();const loot=(S.sail?FISH_DEEP:FISH_LOOT).find(l=>r<l.p);
  S.fish=S.fish||{n:0,rare:0};S.fish.n++;if(loot.rare)S.fish.rare++;
  se(loot.rare?"win":"gold");
  const msg=loot.fn();save();updateStatus();
  say("🎣 "+loot.n+" を つりあげた！\n"+msg+"\n(これまで "+S.fish.n+"ひき)");
}
function drawBobber(t){
  const dx={left:-1,right:1,up:0,down:0}[S.dir],dy={up:-1,down:1,left:0,right:0}[S.dir];
  const ox=S.rx-9.5,oy=S.ry-7,bx=(S.x+dx-ox)*T+T/2,by=(S.y+dy-oy)*T+T/2;
  const bite=fishState&&fishState.phase==="bite",o=bite?Math.sin(t/40)*3:Math.sin(t/300)*1.5;
  ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(bx,by+o,5,0,7);ctx.fill();
  ctx.fillStyle="#e33";ctx.beginPath();ctx.arc(bx,by+o,5,Math.PI,0);ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.7)";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(bx,by+7,8+(bite?4:0)*Math.abs(Math.sin(t/120)),0,7);ctx.stroke();
  if(bite){ctx.font="bold 22px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineWidth=4;ctx.strokeStyle="#000";ctx.strokeText("!",bx,by-20);ctx.fillStyle="#ff0";ctx.fillText("!",bx,by-20);}
}

/* ---- クエスト ---- */
const TOTAL_CHESTS=Object.keys(CHEST_FIXED).length;
const dexKills=i=>(S.dex&&S.dex[i]?S.dex[i].k:0);
const chestsOpened=()=>Object.keys(S.flag.chest).filter(k=>CHEST_FIXED[k]).length;
const QUESTS={
  A:{npc:"boy",title:"スライムたいじ",
    ask:"🧒「ぼく スライムが こわいんだ…！スライムを 10ひき たおしてくれたら おれいするよ！」",
    base:()=>dexKills(0),done:q=>dexKills(0)-q.base>=10,prog:q=>Math.min(10,dexKills(0)-q.base)+"/10",
    thanks:"🧒「ありがとう！ほんとうに たおしてくれたんだね！」\n🎁 150G と やくそう×3 を もらった！",
    reward:()=>{S.gold+=150;S.herb+=3;},after:"🧒「スライムが いなくなって あんしんだよ！」"},
  B:{npc:"sage",minLv:3,title:"きんいろの かがやき",
    ask:"🧓「この あたりには きんいろに かがやく スライムが おるという…たおして みせてくれぬか？ひみつの ちからを さずけよう。(ぼうけんが すすんだら また来なさい)」",
    base:()=>dexKills(17),done:q=>dexKills(17)-q.base>=1,prog:q=>Math.min(1,dexKills(17)-q.base)+"/1",
    thanks:"🧓「おお…！ほんとうに たおしたのか！やくそくじゃ。」\n🎁 さいだいMP+8 と まほうすい×3 を もらった！",
    reward:()=>{S.maxmp+=8;S.mp=Math.min(S.maxmp,S.mp+8);S.mwater+=3;},after:"🧓「じゅもんは レベルで おぼえる。メラ・ヒャドなどの こうげき、ホイミなどの かいふく、スカラなどの ほじょ。Bメニューの「つよさ・そうび」で いちらんを みられるじゃ。きんいろスライム たいじ、みごとじゃった。」"},
  D:{npc:"captain",title:"ふねの かしだし",instant:true,need:()=>S.flag.guardian,
    ask:"⚓「ほこらの ぬしを たおしたか！ならば この ふねを かそう。北の みずうみの うきしまに ほのおの 火山が ある。」",
    base:()=>0,done:()=>true,prog:()=>"1/1",
    thanks:"⚓「ふねを たくす！みずうみに むかって あるけば のりこめるぞ。陸に ちかづくと おりられる。」\n🚤 ふねを てにいれた！",
    reward:()=>{S.boat=true;},after:"⚓「ふねは だいじに つかってくれよ！北の うきしまが めじるしだ。」"},
  E:{npc:"scholar",title:"モンスターずかん",
    ask:"📚「世界じゅうの モンスターを みつけて 図鑑を ぜんぶ うめておくれ！ごほうびを あげよう。」",
    base:()=>0,done:()=>DEX_ORDER.every(i=>S.dex&&S.dex[i]&&S.dex[i].s>0),
    prog:()=>DEX_ORDER.filter(i=>S.dex&&S.dex[i]&&S.dex[i].s>0).length+"/"+DEX_ORDER.length,
    thanks:"📚「おお…ぜんぶ そろった！これが わしの かんしゃじゃ！」\n🎁 さいだいHP+20・さいだいMP+10・3000G を もらった！",
    reward:()=>{S.maxhp+=20;S.hp+=20;S.maxmp+=10;S.mp+=10;S.gold+=3000;},after:"📚「きみは まさに モンスターはかせじゃ！」"},
  F:{npc:"fisher",title:"つり名人への みち",
    ask:"🎣「みずうみで つりを してみないか？水に むかって Aボタンを おして、ウキが ひいたら もういちど A！10ひき つれたら ごほうびを やろう。」",
    base:()=>S.fish?S.fish.n:0,done:q=>(S.fish?S.fish.n:0)-q.base>=10,prog:q=>Math.min(10,(S.fish?S.fish.n:0)-q.base)+"/10",
    thanks:"🎣「みごとだ！もう 立派な つり名人だな。」\n🎁 800G と さいだいHP+5 を もらった！",
    reward:()=>{S.gold+=800;S.maxhp+=5;S.hp+=5;},after:"🎣「きんいろの さかなが つれたら ラッキーだぞ！」"},
  C:{npc:"girl",title:"たからばこ めぐり",
    ask:"👧「せかいじゅうの たからばこは ぜんぶで "+TOTAL_CHESTS+"こ あるそうよ。魔王を たおさないと 行けない 場所も あるんだって。ぜんぶ あけたら すてきな おまもりを あげる！」",
    base:()=>0,done:()=>chestsOpened()>=TOTAL_CHESTS,prog:()=>chestsOpened()+"/"+TOTAL_CHESTS,
    thanks:"👧「すごい！ぜんぶ あけたのね！これは ひかりの おまもり。きっと あなたを まもってくれるわ。」\n🎁 しゅび+3 と 1000G を もらった！",
    reward:()=>{S.def+=3;S.gold+=1000;},after:"👧「おまもり、にあってる！これからも 気を つけてね！」"}
};
function questFor(n){return S.map==="town"?Object.keys(QUESTS).find(id=>QUESTS[id].npc===n.t):null;}
function questTalk(n){
  const id=questFor(n);if(!id)return false;
  const Q=QUESTS[id];S.quests=S.quests||{};const q=S.quests[id];
  if(!q&&Q.minLv&&S.lv<Q.minLv)return false;           // まだ依頼されない: 通常の会話
  if(!q&&Q.need&&!Q.need())return false;
  if(!q){
    say(Q.ask,()=>showCmd([
      {label:"✅ うける",fn:()=>{
        if(Q.instant){S.quests[id]={st:2,base:0};Q.reward();se("win");save();updateStatus();say(Q.thanks);return;}
        S.quests[id]={st:1,base:Q.base()};save();say("🎯 クエスト「"+Q.title+"」を うけた！\n(Bメニュー→つよさ・そうび で かくにんできる)");}},
      {label:"あとで",fn:()=>say("また きてね！")}]));
    return true;
  }
  if(q.st===1){
    if(Q.done(q)){q.st=2;Q.reward();se("win");save();updateStatus();say(Q.thanks);}
    else say("(クエスト「"+Q.title+"」 しんこう "+Q.prog(q)+")");
    return true;
  }
  say(Q.after);return true;
}
function questLines(){
  const L=[];S.quests=S.quests||{};
  for(const id in QUESTS){const q=S.quests[id],Q=QUESTS[id];
    if(!q)continue;L.push((q.st===2?"✅ ":"🔸 ")+Q.title+(q.st===2?" (たっせい)":" "+Q.prog(q)));}
  return L.length?L.join("\n"):"うけているクエストは ない。\nまちの ひとに 話しかけてみよう。";
}
function talk(){
  if(!S||S.mode!=="walk"||moving())return;
  const dx={left:-1,right:1,up:0,down:0}[S.dir],dy={up:-1,down:1,left:0,right:0}[S.dir];
  const n=npcs.find(n=>n.x===S.x+dx&&n.y===S.y+dy)||npcs.find(n=>n.x===S.x&&n.y===S.y);
  if(!n){if(waterAhead()){startFishing();return;}say("だれも いない。荒野の 風が ふいている…");return;}
  se("talk");
  if(n.boss){say(npcText(n),()=>princessTalk());return;}
  if(n.t==="posei"){say(npcText(n),()=>startBattle({fixed:47,after:"posei",intro:"かいていの神ポセイドスが あらわれた！"}));return;}
  if(n.t==="zeph"){say(npcText(n),()=>startBattle({fixed:41,after:"zeph",intro:"嵐のりゅうゼフィロスが あらわれた！"}));return;}
  if(n.t==="chrono"){say(npcText(n),()=>startBattle({fixed:42,after:"chrono",intro:"ときの番人クロノスが あらわれた！"}));return;}
  if(n.t==="queen"){say(npcText(n),()=>startBattle({fixed:36,after:"queen",intro:"こおりの女王ヴィーナが あらわれた！"}));return;}
  if(n.t==="majin"){say(npcText(n),()=>startBattle({fixed:31,after:"majin",intro:"ほのおの魔神が あらわれた！"}));return;}
  if(n.t==="secret"){say(npcText(n),()=>startBattle({fixed:32,after:"secret",intro:"えいえんの りゅうおうが あらわれた！"}));return;}
  if(n.t==="guardian"){say(npcText(n),()=>startBattle({fixed:18,after:"guardian",intro:"ほこらの ぬしだ！"}));return;}
  if(n.t==="shop"){say(npcText(n),openShop);return;}
  if(n.t==="warrior"||n.t==="priest"||n.t==="mage"||n.t==="thief"){recruitTalk(n);return;}
  if(n.t==="item"){say(npcText(n),openItemShop);return;}
  if(n.t==="bank"){say(npcText(n),openBank);return;}
  if(n.t==="fortune"){say(npcText(n),openFortune);return;}
  if(n.t==="inn"){say(npcText(n),openInn);return;}
  if(n.t==="church"){say(npcText(n),openChurch);return;}
  if(n.t==="king"&&!S.metKing){
    S.metKing=true;S.herb+=2;S.hp=S.maxhp;S.mp=S.maxmp;healParty();save();
    say(npcText(n)+"\n(やくそう+2・HP/MP全回復・きろくした！)",null);updateStatus();return;
  }
  if(n.t==="king"){S.hp=S.maxhp;S.mp=S.maxmp;S.poison=false;healParty();save();say(npcText(n)+"\n(HP/MP全回復・きろくした！)",null);updateStatus();return;}
  if(questTalk(n))return;
  say(npcText(n));
}
function allyShop(){
  say("🧙「だれの そうびを そろえる？」\n"+S.gold+"G",()=>showCmd(partyList().map(a=>({label:ALLY[a.id].n+"("+ALLY[a.id].job+")\n武:"+ALLY_GEAR[a.id].w[a.w||0]+" 防:"+ALLY_GEAR[a.id].a[a.a||0],fn:()=>allyGear(a)})).concat([{label:"もどる",fn:()=>openShop()}])));
}
function allyGear(a){
  const g=ALLY_GEAR[a.id],o=[],nm=ALLY[a.id].n;
  if(a.w<4)o.push({label:g.w[a.w+1]+" "+GEAR_WP[a.w+1]+"G\n攻+"+(GEAR_W[a.w+1]-GEAR_W[a.w]),fn:()=>{
    if(S.gold>=GEAR_WP[a.w+1]){S.gold-=GEAR_WP[a.w+1];a.w++;se("gold");save();updateStatus();say(nm+"は "+g.w[a.w]+"を そうび！",()=>allyGear(a));}else say("お金が たりない！",()=>allyGear(a));}});
  if(a.a<4)o.push({label:g.a[a.a+1]+" "+GEAR_AP[a.a+1]+"G\n守+"+(GEAR_A[a.a+1]-GEAR_A[a.a]),fn:()=>{
    if(S.gold>=GEAR_AP[a.a+1]){S.gold-=GEAR_AP[a.a+1];a.a++;se("gold");save();updateStatus();say(nm+"は "+g.a[a.a]+"を そうび！",()=>allyGear(a));}else say("お金が たりない！",()=>allyGear(a));}});
  o.push({label:"もどる",fn:()=>allyShop()});
  say(nm+" 武:"+g.w[a.w]+" 防:"+g.a[a.a]+"\n"+S.gold+"G",()=>showCmd(o));
}
function openShop(){
  say("🧙「"+S.gold+"G おもちだね」\nぶき:"+WEAPONS[S.wi].n+" ぼうぐ:"+ARMORS[S.ai].n,()=>{
    const opts=[];
    const w=nextWeap(),a=nextArmor();
    if(w)opts.push({label:w.n+" "+w.price+"G\n攻+"+w.atk+(w.fx?" "+fxText(w.fx):""),fn:()=>{
      if(S.gold>=w.price){S.gold-=w.price;S.wi++;se("gold");save();say(w.n+"を そうび！こうげき"+atkV(),openShop);}else say("お金が たりない！",openShop);updateStatus();}});
    if(a)opts.push({label:a.n+" "+a.price+"G\n守+"+a.def+(a.fx?" "+fxText(a.fx):""),fn:()=>{
      if(S.gold>=a.price){S.gold-=a.price;S.ai++;se("gold");save();say(a.n+"を そうび！しゅび"+defV(),openShop);}else say("お金が たりない！",openShop);updateStatus();}});
    if(partyList().length)opts.push({label:"👥 なかまの そうび",fn:()=>allyShop()});
    opts.push({label:"💊やくそう 20G\nHP30回復",fn:()=>{
      if(S.gold>=20){S.gold-=20;S.herb++;se("gold");save();say("やくそうを かった！("+S.herb+"個)",openShop);}else say("お金が たりない！",openShop);updateStatus();}});
    opts.push({label:"🧪まほうすい 30G\nMP10回復",fn:()=>{
      if(S.gold>=30){S.gold-=30;S.mwater++;se("gold");save();say("まほうすいを かった！("+S.mwater+"個)",openShop);}else say("お金が たりない！",openShop);updateStatus();}});
    opts.push({label:"みせを でる",fn:()=>say("🧙「またきてくれ！」")});
    showCmd(opts);
  });
  updateStatus();
}
function openInn(){
  showCmd([
    {label:"とまる 15G\nHP・MP全回復・どくも なおる",fn:()=>{
      if(S.gold>=15){S.gold-=15;S.hp=S.maxhp;S.mp=S.maxmp;S.poison=false;healParty();se("heal");save();say("ゆっくり やすんだ！\nHP・MPが かいふくした！★きろくした");}else say("お金が たりない！");updateStatus();}},
    {label:"ごうかな へや 50G\n全回復+5戦 経験値×1.25",fn:()=>{
      if(S.gold>=50){S.gold-=50;S.hp=S.maxhp;S.mp=S.maxmp;S.poison=false;healParty();S.rested=5;se("heal");save();say("ふかふかの ベッドで ぐっすり！\nHP・MPが かいふくした！\n✨ちからが みなぎる！(つぎの5戦 経験値×1.25)\n★きろくした");}else say("お金が たりない！");updateStatus();}},
    {label:"やめる",fn:()=>say("🧑‍🦰「またどうぞ！」")}]);
}
function openChurch(){
  say("⛪「いらっしゃいませ。どうなさいますか？」",()=>showCmd([
    {label:"🙏 おいのり\nきろく・すこし かいふく",fn:()=>{
      S.hp=Math.min(S.maxhp,S.hp+10);S.mp=Math.min(S.maxmp,S.mp+3);save();se("heal");updateStatus();
      say("⛪「おいのり しましょう」\n★ きろく しました ★\nHP・MPが すこし かいふく！");}},
    {label:"🌿 どくを なおす\nむりょう",fn:()=>{
      if(!S.poison){say("⛪「どくには おかされていませんよ。」");return;}
      S.poison=false;se("heal");save();updateStatus();say("⛪「どくを ときはなちました。」");}},
    {label:"💖 かいふく 80G\nHP・MP全回復",fn:()=>{
      if(S.gold<80){say("⛪「おふせが たりません…」");return;}
      S.gold-=80;S.hp=S.maxhp;S.mp=S.maxmp;S.poison=false;healParty();se("heal");save();updateStatus();say("⛪「かみの めぐみを。」\nHP・MPが ぜんかいふくした！★きろくした");}},
    {label:"🛡 かごを うける 200G\n敗北時 Gが へらない",fn:()=>{
      if(S.blessed){say("⛪「すでに かごを うけています。」");return;}
      if(S.gold<200){say("⛪「おふせが たりません…」");return;}
      S.gold-=200;S.blessed=true;se("win");save();updateStatus();say("⛪「かみの かごが あなたと ともに あらんことを。」\n✨つぎに たおれても Gは へらない！");}},
    {label:"😇 なかまを いきかえらせる 40G\n倒れた なかまを HP半分で",fn:()=>{
      const dead=partyList().filter(a=>a.hp<=0);
      if(!dead.length){say("⛪「たおれている なかまは いませんよ。」");return;}
      if(S.gold<40){say("⛪「おふせが たりません…」");return;}
      S.gold-=40;dead.forEach(a=>{a.hp=Math.max(1,Math.floor(a.maxhp/2));});se("win");save();updateStatus();
      say("⛪「いのちの ひかりを…」\n"+dead.map(a=>ALLY[a.id].n).join("・")+" が いきかえった！");}},
    {label:"やめる",fn:()=>say("⛪「またいらしてください。」")}]));
}
/* ---- 道具屋・ぎんこう・うらない ---- */
function recruitTalk(n){
  const id=n.t,d=ALLY[id];S.flag.recruit=S.flag.recruit||{};
  const need={warrior:2,priest:4,mage:6,thief:8}[id];
  if(!S.metKing){say(npcText(n)+"\n\n"+d.n+"「…まずは 王様に あいさつを しておくんだな。」");return;}
  if(S.lv<need){say(npcText(n)+"\n\n"+d.n+"「だが いまの あんたでは まだ ふあんだ。Lv"+need+"に なったら また こい。」");return;}
  if(partyList().length>=MAXPARTY){say(d.n+"「なかまが いっぱいのようだな。」");return;}
  say(npcText(n)+"\n\n"+d.n+"「いっしょに いこうか？」",()=>showCmd([
    {label:"✅ なかまにする",fn:()=>{
      S.party.push(makeAlly(id));S.flag.recruit[id]=true;setupNPCs();se("win");save();updateStatus();
      say("🎉 "+d.n+"("+d.job+") が なかまに くわわった！\n(なかまは たたかいで じどうで うごく)");}},
    {label:"やめておく",fn:()=>say(d.n+"「そうか。きが かわったら また こい。」")}]));
}
function openItemShop(){
  say("🧑‍💼「いらっしゃい！ どうぐなら おまかせ！」\n"+S.gold+"G・💊"+S.herb+" 🧪"+S.mwater+" 🌿"+S.antidote,()=>{
    const buy=(label,price,fn,msg)=>({label,fn:()=>{if(S.gold>=price){S.gold-=price;fn();se("gold");save();updateStatus();say(msg,openItemShop);}else{say("お金が たりない！",openItemShop);}}});
    showCmd([
      buy("💊やくそう 20G\nHP30回復",20,()=>{S.herb++;},"やくそうを かった！("+(S.herb+1)+"個)"),
      buy("🧪まほうすい 30G\nMP10回復",30,()=>{S.mwater++;},"まほうすいを かった！("+(S.mwater+1)+"個)"),
      buy("🌿どくけしそう 12G\nどくを なおす",12,()=>{S.antidote++;},"どくけしそうを かった！("+(S.antidote+1)+"個)"),
      buy("💊×5 まとめがい 90G",90,()=>{S.herb+=5;},"やくそう×5 を かった！"),
      buy("🌿×5 まとめがい 50G",50,()=>{S.antidote+=5;},"どくけしそう×5 を かった！"),
      {label:"みせを でる",fn:()=>say("🧑‍💼「まいど あり！」")}]);
  });
  updateStatus();
}
function openBank(){
  say("🏦「ぎんこうへ ようこそ。あずけた おかねは 敗北しても へりません。」\nもちがね "+S.gold+"G・よきん "+S.bank+"G",()=>{
    const dep=n=>({label:"あずける "+(n==="all"?"ぜんぶ":n+"G"),fn:()=>{
      const v=n==="all"?S.gold:n;if(v<=0||S.gold<v){say("🏦「あずけられる おかねが ありません。」",openBank);return;}
      S.gold-=v;S.bank+=v;se("gold");save();updateStatus();say("🏦「"+v+"G あずかりました。」",openBank);}});
    const wd=n=>({label:"ひきだす "+(n==="all"?"ぜんぶ":n+"G"),fn:()=>{
      const v=n==="all"?S.bank:n;if(v<=0||S.bank<v){say("🏦「よきんが たりません。」",openBank);return;}
      S.bank-=v;S.gold+=v;se("gold");save();updateStatus();say("🏦「"+v+"G おかえしします。」",openBank);}});
    showCmd([dep(100),dep("all"),wd(100),wd("all"),{label:"やめる",fn:()=>say("🏦「またの おこしを。」")}]);
  });
}
function openFortune(){
  say("🔮「ほしを よんで しんぜよう…50Gじゃ。」",()=>showCmd([
    {label:"🔮 うらなう 50G\n5戦 もらえるG×1.5",fn:()=>{
      if(S.gold<50){say("🔮「おかねが たりぬ…」");return;}
      S.gold-=50;S.luck=5;se("win");save();updateStatus();
      say("🔮「見える…見えるぞ…！」\n✨ほしの かごで つぎの5戦 Gが 1.5ばいに！\n"+nextGoal().replace("つぎの目的: ","📜 おつげ: "));}},
    {label:"やめる",fn:()=>say("🔮「また いつでも くるが よい…」")}]));
}
function showDex(pg){
  pg=pg||0;
  const per=6,total=DEX_ORDER.length,pages=Math.ceil(total/per);
  pg=Math.max(0,Math.min(pages-1,pg));
  let t="📖モンスター図鑑 "+(pg+1)+"/"+pages+"\n";
  for(let k=0;k<per;k++){
    const n=pg*per+k;if(n>=total)break;
    const idx=DEX_ORDER[n],d=S.dex&&S.dex[idx];
    if(d&&d.s>0){const e=ENEMIES[idx];t+=(n+1)+"."+e.e+e.n+" HP"+e.hp+" 遭遇"+d.s+" 撃破"+d.k+(d.k>0&&e.weak?" 弱:"+EL_NAME[e.weak]:"")+(d.k>0&&e.res?" 耐:"+EL_NAME[e.res]:"")+"\n";}
    else t+=(n+1)+".？？？ 未遭遇\n";
  }
  const seen=DEX_ORDER.filter(i=>S.dex&&S.dex[i]&&S.dex[i].s>0).length;
  t+="(発見 "+seen+"/"+total+")";
  say(t,()=>{
    const o=[];
    if(pg<pages-1)o.push({label:"つぎへ",fn:()=>showDex(pg+1)});
    if(pg>0)o.push({label:"まえへ",fn:()=>showDex(pg-1)});
    o.push({label:"とじる",fn:()=>{}});
    showCmd(o);
  });
}
function showDetail(pg){
  pg=Math.max(0,Math.min(3,pg||0));
  let t;
  if(pg===0){
    const mins=Math.floor(playMs()/60000);
    t="📋つよさ Lv"+S.lv+"\nHP "+S.hp+"/"+S.maxhp+"  MP "+S.mp+"/"+S.maxmp+
      "\nこうげき "+atkV()+" (ちから"+S.atk+" + ぶき"+WEAPONS[S.wi].atk+")\nしゅび "+defV()+" (まもり"+S.def+" + ぼうぐ"+ARMORS[S.ai].def+")"+
      "\nつぎの Lv まで "+(expNeed()-S.exp)+"EXP\n"+mins+"分・"+S.steps+"歩・"+S.kills+"匹撃破・ふね:"+(S.boat?"あり":"まだ ない")+"・つり:"+(S.fish?S.fish.n:0)+"ひき"+(partyList().length?"\nなかま: "+partyList().map(a=>ALLY[a.id].n+"("+ALLY[a.id].job+") "+(a.hp<=0?"たおれている":a.hp+"/"+a.maxhp)).join("・"):"")+"\nよきん "+S.bank+"G・どくけし×"+S.antidote+(S.poison?"・☠どく":"")+(S.luck>0?"・🔮"+S.luck:"")+(S.rested>0?"・💤"+S.rested:"")+(S.blessed?"・🛡かご":"");
  }else if(pg===1){
    const w=nextWeap(),a=nextArmor();
    t="🗡そうび\nぶき: "+WEAPONS[S.wi].n+" (攻+"+WEAPONS[S.wi].atk+")"+(WEAPONS[S.wi].fx?"\n  "+fxText(WEAPONS[S.wi].fx):"")+"\nぼうぐ: "+ARMORS[S.ai].n+" (守+"+ARMORS[S.ai].def+")"+(ARMORS[S.ai].fx?"\n  "+fxText(ARMORS[S.ai].fx):"")+
      "\nつぎの ぶき: "+(w?w.n+" "+w.price+"G":"さいきょう！")+"\nつぎの ぼうぐ: "+(a?a.n+" "+a.price+"G":"さいきょう！")+partyList().map(x=>"\n"+ALLY[x.id].n+" 武:"+ALLY_GEAR[x.id].w[x.w||0]+" 防:"+ALLY_GEAR[x.id].a[x.a||0]).join("");
  }else if(pg===3){
    t="📜クエスト\n"+questLines();
  }else{
    const known=SPELLS.filter(sp=>S.lv>=sp.minLv),nxt=SPELLS.filter(sp=>S.lv<sp.minLv).sort((a,b)=>a.minLv-b.minLv)[0];
    t="✨じゅもん\n"+known.map(sp=>sp.n+" "+sp.mp+"MP "+sp.d).join("\n")+(nxt?"\n？？？ (Lv"+nxt.minLv+"で おぼえる)":"");
  }
  say(t,()=>{
    const o=[];
    if(pg<3)o.push({label:"つぎへ",fn:()=>showDetail(pg+1)});
    if(pg>0)o.push({label:"まえへ",fn:()=>showDetail(pg-1)});
    o.push({label:"もどる",fn:()=>showStatus()});
    showCmd(o);
  });
}
function showStatus(){
  if(!S||S.mode!=="walk"||moving())return;
  say("ゆうしゃ Lv"+S.lv+" HP"+S.hp+"/"+S.maxhp+" MP"+S.mp+"/"+S.maxmp+"\n攻"+atkV()+"("+WEAPONS[S.wi].n+") 守"+defV()+"("+ARMORS[S.ai].n+")\n"+S.gold+"G・💊"+S.herb+" 🧪"+S.mwater+"・"+S.kills+"匹撃破\nさくせん:"+(S.tactic?tacticName():"じぶんで")+"\n"+nextGoal(),()=>{
    const o=[{label:"とじる",fn:()=>{}}];
    if(S.herb>0&&S.hp<S.maxhp)o.unshift({label:"💊やくそうを使う",fn:()=>{S.herb--;const r=gainHp(30);se("heal");updateStatus();say("HPが "+r+"かいふく！("+S.hp+"/"+S.maxhp+")");}});
    if(S.mwater>0&&S.mp<S.maxmp)o.unshift({label:"🧪まほうすいを使う",fn:()=>{S.mwater--;const r=gainMp(10);se("heal");updateStatus();say("MPが "+r+"かいふく！("+S.mp+"/"+S.maxmp+")");}});
    const hurtA=partyList().filter(a=>a.hp>0&&a.hp<a.maxhp);
    if(S.herb>0&&hurtA.length)o.unshift({label:"💊なかまに やくそう",fn:()=>{
      say("だれに つかう？",()=>showCmd(hurtA.map(a=>({label:ALLY[a.id].n+" "+a.hp+"/"+a.maxhp,fn:()=>{S.herb--;const r=Math.min(30,a.maxhp-a.hp);a.hp+=r;se("heal");updateStatus();say(ALLY[a.id].n+"の HPが "+r+"かいふくした！("+a.hp+"/"+a.maxhp+")");}})).concat([{label:"もどる",fn:()=>showStatus()}])));
    }});
    if(S.antidote>0&&S.poison)o.unshift({label:"🌿どくけしそうを使う",fn:()=>{S.antidote--;S.poison=false;se("heal");updateStatus();say("どくが きえた！");}});
    const fs=knownSpells().filter(s=>s.id==="hoimi"||s.id==="behoimi"||s.id==="ril"||s.id==="kiari"||s.id==="behoma");
    if(fs.length)o.unshift({label:"✨じゅもんをつかう",fn:()=>{
      say("どの じゅもん？(MP:"+S.mp+")",()=>{
        showCmd(fs.map(s=>({label:s.n+" "+s.mp+"MP\n"+s.d,fn:()=>castFieldSpell(s)})).concat([{label:"もどる",fn:()=>showStatus()}]));
      });
    }});
    o.unshift({label:"📖ずかんをみる",fn:()=>showDex(0)});
    o.unshift({label:"📋つよさ・そうび",fn:()=>showDetail(0)});
    showCmd(o);
  });
}
function castFieldSpell(s){
  if(S.mp<s.mp){say("MPが たりない！",()=>showStatus());return;}
  if(s.t==="field"){
    if(!isDun(S.map)){say("ここでは つかえない！(ダンジョン専用)",()=>showStatus());return;}
    const ex=MAPEXIT[S.map];
    S.mp-=s.mp;se("heal");
    S.map="field";S.x=ex.x;S.y=ex.y;S.rx=S.x;S.ry=S.y;S.sail=false;setupNPCs();save();playBgm("field");updateStatus();
    say("✨リレミト！ "+ex.n+"から 脱出した！",null);return;
  }
  if(s.id==="kiari"){
    if(!S.poison){say("どくに かかっていない！",()=>showStatus());return;}
    S.mp-=s.mp;S.poison=false;se("heal");updateStatus();say("✨キアリー！ どくが きえた！",null);return;
  }
  const v=s.id==="hoimi"?25+S.lv*2:s.id==="behoma"?S.maxhp:70;
  if(S.hp>=S.maxhp){say("HPは まんたんだ！",()=>showStatus());return;}
  S.mp-=s.mp;const r=gainHp(v);healT=1;se("heal");updateStatus();
  say("✨"+s.n+"！ HPが "+r+"かいふく！("+S.hp+"/"+S.maxhp+")",null);
}

/* ================= バトル ================= */
let transT=0,flashT=0,shakeT=0,slashT=0,fireT=0,healT=0,dmgPops=[];
let hurtT=0,critT=0,lungeT=0,enterT=1,lvFxT=0,fireKind="mera",deathFx=null;
const bt={atk:0,def:0,defNow:false}; // 戦闘中の補助効果(スカラ/バイキルト)
function pickEnemy(){
  let pool;
  if(S.map==="cave"){
    pool=S.lv<6?[3,4,19,20,26]:S.lv<9?[5,6,13,19,20,26]:[6,7,13,19,20,26];
  }else if(S.map==="temple"){
    pool=S.lv<24?[43,44,45]:[43,44,45,46];
  }else if(S.map==="tower"){
    pool=S.lv<20?[37,38,39]:[37,38,39,40];
  }else if(S.map==="ice"){
    pool=S.lv<14?[26,33,34]:[33,34,35,24];
  }else if(S.map==="volcano"){
    pool=S.lv<12?[27,28,15,24]:[27,28,29,30,25];
  }else if(S.map==="dungeon"){
    if(S.lv>=10)pool=[7,8,9,14,15,16,24,25];else if(S.lv>=9)pool=[5,6,7,8,14,15,24];else if(S.lv>=6)pool=[4,5,6,7,13,14];else pool=[2,3,4,5,13];
  }else{
    const north=S.y<10;
    if(S.lv<2)pool=[0,1,11,21];
    else if(S.lv<3)pool=north?[0,1,11,21]:[0,1,2,11,21];
    else if(S.lv<6)pool=north?[1,2,3,12,22]:[1,2,3,4,12,22];
    else pool=[2,3,4,5,6,23];
  }
  if(S.lv>=3&&Math.random()<0.04)pool=[17]; // きんいろスライム(レア)
  const i=pool[Math.floor(Math.random()*pool.length)];
  const e=ENEMIES[i];
  const c=Object.assign({i:i},e,{maxhp:e.hp});
  if(S.ng){c.hp=c.maxhp=Math.round(e.hp*1.6);c.atk=e.atk+5;c.exp=e.exp*2;c.gold=e.gold*2;}
  return c;
}
function dexSeen(i){if(!S.dex)S.dex={};const d=S.dex[i]||(S.dex[i]={s:0,k:0});d.s++;}
function dexKill(i){if(!S.dex)S.dex={};const d=S.dex[i]||(S.dex[i]={s:0,k:0});d.k++;}
const isKingFight=b=>b.i===9||b.i===10; // 番竜・魔王
function startBattle(spec){
  spec=spec||{};
  S.mode="trans";transT=0;sayCb=null;hideCmd();clearAuto();
  playBgm(null);se("curse");
  setTimeout(()=>{
    let b;
    if(spec.boss){
      const e=ENEMIES[10];
      b=Object.assign({i:10,terrain:"5",after:null},e,{maxhp:e.hp});
      if(S.ng){b.hp=b.maxhp=Math.round(e.hp*1.4);b.atk=e.atk+4;}
    }else if(spec.fixed!=null){
      const e=ENEMIES[spec.fixed];
      b=Object.assign({i:spec.fixed,terrain:"5",after:spec.after||null},e,{maxhp:e.hp});
      if(S.ng){b.hp=b.maxhp=Math.round(e.hp*1.4);b.atk=e.atk+4;}
    }else{
      b=pickEnemy();
      b.terrain=spec.terrain||"0";
      b.after=null;
    }
    // 仲間がいるとボス・中ボスは手ごわくなる(HPが仲間1人につき+PARTY_BOSS_HP)
    if((b.boss||spec.fixed!=null)&&partyList().length){const m=1+(isKingFight(b)?KING_PARTY_HP:PARTY_BOSS_HP)[Math.min(MAXPARTY,partyList().length)];b.hp=b.maxhp=Math.round(b.maxhp*m);}
    B=b;
    dexSeen(B.i);
    dmgPops=[];deathFx=null;enterT=0;hurtT=critT=lungeT=0;bt.atk=bt.def=0;bt.defNow=false;
    S.bossTurn=0;S.mode="battle";
    playBgm(B.boss?"boss":"battle");
    say((spec.intro||(spec.fixed!=null?"魔王の罠だ！":""))+B.n+" が あらわれた！",battleMenu);
  },650);
}
function princessTalk(){
  if(S.flag.dragon){confirmBoss();return;}
  say("👸「きてくれたのね…きゃっ！？ 様子が おかしい…罠だわ！」",()=>startBattle({fixed:9,after:"dragon"}));
}
function confirmBoss(){
  showCmd([
    {label:"⚔ 魔王と たたかう！",fn:()=>startBattle({boss:true})},
    {label:"まだ じゅんびする",fn:()=>say("👸「きっと かってね…！」")}]);
}
function tacticName(){return {gangan:"がんがんいけ",inochi:"いのちだいじに"}[S.tactic]||"じぶんで";}
let autoTimer=null;
function clearAuto(){if(autoTimer){clearTimeout(autoTimer);autoTimer=null;}}
function stopTactic(){
  const waiting=!!autoTimer; // 自動で 行動する直前なら、すぐに 手動のコマンドへ
  S.tactic=null;clearAuto();se("talk");
  if(waiting)battleMenu();else floatText("さくせん ていし","#9df","hero");
}
function tacticMenu(){
  say("さくせんを えらんでね(記憶される)",()=>{
    showCmd([
      {label:"⚔がんがんいけ\n自動で攻撃重視",fn:()=>{S.tactic="gangan";save();say("さくせん「がんがんいけ！」",()=>battleMenu());}},
      {label:"💚いのちだいじに\n自動で回復優先",fn:()=>{S.tactic="inochi";save();say("さくせん「いのちだいじに！」",()=>battleMenu());}},
      {label:"🙋じぶんでたたかう",fn:()=>{S.tactic=null;clearAuto();save();battleMenu();}}
    ]);
  });
}
function autoAct(){
  autoTimer=null;
  if(!B||S.mode!=="battle"||!S.tactic)return;
  if(helpOpen){autoTimer=setTimeout(autoAct,300);return;}
  const sp=id=>SPELLS.find(s=>s.id===id);
  const lowHp=S.hp<S.maxhp*0.45,pinch=S.hp<S.maxhp*0.25;
  const canBe=S.mp>=8&&S.lv>=8,canHo=S.mp>=3&&S.lv>=2;
  if(S.tactic==="inochi"&&S.poison&&!pinch){
    if(S.lv>=4&&S.mp>=3){castSpell(sp("kiari"));return;}
    if(S.antidote>0){S.antidote--;S.poison=false;healT=1;se("heal");updateStatus();
      say("どくけしそうで どくが きえた！",()=>{if(!endBattleCheck()&&!bossPhase())setTimeout(enemyTurn,350);});return;}
  }
  if((S.tactic==="inochi"&&lowHp)||pinch){ // つよい回復から じゅんに。MPが無ければ やくそう
    if(S.lv>=14&&S.mp>=14){castSpell(sp("behoma"));return;}
    if(canBe){castSpell(sp("behoimi"));return;}
    if(canHo){castSpell(sp("hoimi"));return;}
    if(S.herb>0){S.herb--;const r=gainHp(30);healT=1;se("heal");updateStatus();
      say("やくそうで HP"+r+"かいふく！("+S.hp+"/"+S.maxhp+")",()=>{if(!endBattleCheck()&&!bossPhase())setTimeout(enemyTurn,350);});return;}
  }
  let atkSp=null,best=0;
  const baseHit=Math.max(1,atkV()+2-B.def);
  for(const sp2 of knownSpells().filter(x=>x.t==="atk"&&S.mp>=x.mp)){
    const d=Math.floor(spellDmg(sp2)*elemMul(sp2.el))+2;
    if(d>baseHit*1.2&&d>best){best=d;atkSp=sp2;}
  }
  if(atkSp&&(S.tactic==="gangan"||S.mp>S.maxmp*0.3)){castSpell(atkSp);return;}
  playerAttack();
}
let roundNo=0,allyRound=-1;
function battleMenu(){
  if(!B)return;
  roundNo++;
  say(B.n+" HP:"+Math.max(0,B.hp)+"/"+B.maxhp+"\nゆうしゃ HP:"+S.hp+" MP:"+S.mp+(S.tactic?"\n(さくせん:"+tacticName()+" 実行中・Bで とめる)":"\nどうする？"),()=>{
    if(S.tactic){
      showCmd([{label:"⏸ さくせん停止",fn:stopTactic}]);
      clearAuto();autoTimer=setTimeout(autoAct,700);
      return;
    }
    const o=[
      {label:"⚔ たたかう",fn:playerAttack},
      {label:"✨ じゅもん",fn:spellMenu},
      {label:"🎒 どうぐ",fn:itemMenu},
      {label:"📋 さくせん",fn:tacticMenu},
      {label:"🏃 にげる",fn:playerRun}];
    showCmd(o);
  });
}
function elemMul(el){return !el?1:(B.weak===el?1.5:(B.res===el?0.5:1));}
function spellDmg(s){const L=S.lv;return {mera:12+L*3,gira:20+L*4,hyado:20+L*3,meramy:28+L*4,begiram:45+L*5}[s.id]||0;}
function spellMenu(){
  const ks=knownSpells().filter(s=>s.t!=="field");
  if(!ks.length){say("たたかいで つかえる じゅもんが ない！",()=>battleMenu());return;}
  const list=(arr,back)=>say("どの じゅもん？(MP:"+S.mp+")",()=>{
    const o=arr.map(s=>({label:s.n+" "+s.mp+"MP\n"+s.d,fn:()=>castSpell(s)}));
    o.push({label:"もどる",fn:back});
    showCmd(o);
  });
  if(ks.length<=6){list(ks,()=>battleMenu());return;}
  say("どの しゅるい？(MP:"+S.mp+")",()=>{
    const cat=[["atk","⚔ こうげき"],["heal","💚 かいふく"],["sup","🛡 ほじょ"]].filter(([t])=>ks.some(s=>s.t===t));
    showCmd(cat.map(([t,l])=>({label:l,fn:()=>list(ks.filter(s=>s.t===t),()=>spellMenu())})).concat([{label:"もどる",fn:()=>battleMenu()}]));
  });
}
function castSpell(s){
  if(s.t==="field"){say("たたかいの最中は つかえない！",()=>battleMenu());return;}
  if(S.mp<s.mp){say("MPが たりない！",()=>battleMenu());return;}
  if(s.id==="kiari"&&!S.poison){say("どくに かかっていない！",()=>battleMenu());return;}
  if(s.id==="lucani"&&B.lucani){say(B.n+" の しゅびは すでに さがっている！",()=>battleMenu());return;}
  S.mp-=s.mp;
  const next=()=>{if(!endBattleCheck()&&!bossPhase())setTimeout(enemyTurn,350);};
  if(s.id==="kiari"){
    S.poison=false;healT=1;se("heal");updateStatus();
    say("✨キアリー！ どくが きえた！",next);
  }else if(s.t==="heal"){
    const v=s.id==="hoimi"?25+S.lv*2:s.id==="behoimi"?70:S.maxhp;
    const real=Math.min(v,S.maxhp-S.hp);
    S.hp=Math.min(S.maxhp,S.hp+v);healT=1;se("heal");updateStatus();
    floatText("+"+real,"#6f6","hero",true);
    say("✨"+s.n+"！ HPが "+real+"かいふく！",next);
  }else if(s.id==="scara"){
    bt.def=4;healT=1;se("heal");say("✨スカラ！ しゅびりょくが あがった！(4ターン)",next);
  }else if(s.id==="bikilt"){
    bt.atk=4;healT=1;se("heal");say("✨バイキルト！ こうげき力が あがった！(4ターン)",next);
  }else if(s.id==="lucani"){
    B.lucani=true;B.def=Math.floor(B.def/2);shakeT=.6;se("curse");
    say("✨ルカニ！ "+B.n+"の しゅびが さがった！",next);
  }else if(s.id==="rariho"){
    if(!B.boss&&Math.random()<0.65){B.sleep=2;se("heal");say("✨ラリホー！ "+B.n+"は ねむってしまった！",next);}
    else say("✨ラリホー！ …しかし "+B.n+"には きかなかった！",next);
  }else{
    const mul=elemMul(s.el);
    const v=Math.max(1,Math.floor(spellDmg(s)*mul))+Math.floor(Math.random()*5);
    B.hp-=v;
    fireKind=s.el==="ice"?"ice":(s.id==="gira"||s.id==="begiram"?"gira":"mera");
    fireT=1;shakeT=1;flashT=1;se(s.el==="ice"?"ice":(fireKind==="gira"?"gira":"fire"));
    floatText(v+"ダメージ",mul>1?"#7ff":"#fc3","e",fireKind==="gira"||mul>1);
    say("✨"+s.n+"！ "+B.n+"に "+v+"ダメージ！"+(mul>1?"\nこうかは ばつぐんだ！":mul<1?"\nあまり きいていない…":""),next);
  }
  updateStatus();
}
function itemMenu(){
  say("どれを つかう？(💊"+S.herb+" 🧪"+S.mwater+" 🌿"+S.antidote+")",()=>{
    showCmd([
      {label:"💊やくそう HP30回復",fn:()=>{
        if(S.herb<=0){say("やくそうが ない！",()=>battleMenu());return;}
        if(S.hp>=S.maxhp){say("HPは まんたんだ！",()=>battleMenu());return;}
        S.herb--;const r=gainHp(30);healT=1;se("heal");updateStatus();
        say("やくそうで HP"+r+"かいふく！("+S.hp+"/"+S.maxhp+")",()=>{if(!endBattleCheck())setTimeout(enemyTurn,350);});}},
      {label:"🧪まほうすい MP10回復",fn:()=>{
        if(S.mwater<=0){say("まほうすいが ない！",()=>battleMenu());return;}
        if(S.mp>=S.maxmp){say("MPは まんたんだ！",()=>battleMenu());return;}
        S.mwater--;const r=gainMp(10);healT=1;se("heal");updateStatus();
        say("まほうすいで MP"+r+"かいふく！",()=>{if(!endBattleCheck())setTimeout(enemyTurn,350);});}},
      {label:"🌿どくけしそう どくを なおす",fn:()=>{
        if(S.antidote<=0){say("どくけしそうが ない！",()=>battleMenu());return;}
        if(!S.poison){say("どくに かかっていない！",()=>battleMenu());return;}
        S.antidote--;S.poison=false;healT=1;se("heal");updateStatus();
        say("どくけしそうで どくが きえた！",()=>{if(!endBattleCheck())setTimeout(enemyTurn,350);});}},
      {label:"もどる",fn:()=>battleMenu()}]);
  });
}
function floatText(txt,color,side,big){dmgPops.push({txt:txt,color:color||"#fff",t:0,side:side||"e",big:!!big});}
function bossPhase(cont){ // cont: 変身の台詞のあとに 続ける処理(省略すると 敵のターン)
  if(B&&B.boss&&!B.phase2&&B.hp>0&&B.hp<=B.maxhp/2){
    B.phase2=true;B.atk+=6;fireKind="boss";fireT=1;shakeT=2;critT=1;hurtT=.6;se("curse");
    say(B.n+"は 真の姿を あらわした！\nこうげき力が あがった！",cont||(()=>setTimeout(enemyTurn,350)));
    return true;
  }
  return false;
}
function playerAttack(){
  const crit=Math.random()<critRate();
  const dmg=Math.floor(Math.max(1,atkV()+Math.floor(Math.random()*5)-B.def)*(crit?2:1)*(bt.atk>0?1.6:1));
  B.hp-=dmg;slashT=1;shakeT=1;flashT=1;se("slash");
  if(crit){critT=1;shakeT=1.6;se("crit");}
  floatText((crit?"かいしん！":"")+dmg,crit?"#fd0":"#fff","e",crit);
  const vh=wfx().vamp?Math.max(1,Math.floor(dmg*wfx().vamp)):0;
  if(vh){S.hp=Math.min(S.maxhp,S.hp+vh);updateStatus();}
  say("ゆうしゃ の こうげき！\n"+B.n+"に "+dmg+"ダメージ！"+(vh?"\n(きゅうけつ HP+"+vh+")":""),()=>{if(!endBattleCheck()&&!bossPhase())setTimeout(enemyTurn,350);});
}
function playerRun(){
  if(B.boss){say(B.n+"からは にげられない！",()=>setTimeout(enemyTurn,350));return;}
  if(Math.random()<0.62){se("run");clearAuto();B=null;S.mode="walk";safeSteps=4;playBgm(mapBgm());say("うまく にげきれた！");updateStatus();}
  else say("にげきれなかった！",()=>setTimeout(enemyTurn,350));
}
function turnEffects(){
  let t="";
  if(S.poison){const d=Math.max(1,Math.floor(S.maxhp*0.04));S.hp-=d;t+="\nどくの ダメージ "+d+"！";floatText("-"+d,"#b7f","hero");}
  const rg=afx().regen;
  if(rg&&S.hp>0&&S.hp<S.maxhp){const h=Math.max(1,Math.floor(S.maxhp*rg));S.hp=Math.min(S.maxhp,S.hp+h);t+="\nよろいの ちからで HP"+h+"かいふく";}
  return t;
}
function allyAct(a,next){
  const d=ALLY[a.id],L=S.lv;
  const dmgTo=(base,el)=>{const v=Math.max(1,Math.floor(base*elemMul(el)))+Math.floor(Math.random()*4);B.hp-=v;return v;};
  if(a.id==="priest"){
    const cands=[{hp:S.hp,max:S.maxhp,hero:true}].concat(aliveAllies().map(x=>({hp:x.hp,max:x.maxhp,ally:x})));
    cands.sort((p,q)=>p.hp/p.max-q.hp/q.max);
    const low=cands[0];
    if(low.hp<low.max*0.5&&a.mp>=3){
      const big=L>=8&&a.mp>=8,sp={n:big?"ベホイミ":"ホイミ",mp:big?8:3,v:big?70:25+L*2};
      a.mp-=sp.mp;
      const real=Math.min(sp.v,low.max-low.hp);
      if(low.hero){S.hp=Math.min(S.maxhp,S.hp+sp.v);}else{low.ally.hp=Math.min(low.ally.maxhp,low.ally.hp+sp.v);}
      healT=1;se("heal");floatText("+"+real,"#6f6","hero",true);updateStatus();
      say(d.n+" は "+sp.n+"を となえた！\n"+(low.hero?"ゆうしゃ":ALLY[low.ally.id].n)+"の HPが "+real+"かいふく！",next);return;
    }
    if(S.poison&&L>=4&&a.mp>=3){
      a.mp-=3;S.poison=false;healT=1;se("heal");updateStatus();
      say(d.n+" は キアリーを となえた！\nゆうしゃの どくが きえた！",next);return;
    }
    const useIce=L>=7&&a.mp>=6&&elemMul("ice")>elemMul("fire");   // 火に強い敵にはヒャド
    if(useIce||(L>=3&&a.mp>=4)){
      const sp=useIce?{n:"ヒャド",mp:6,base:20+L*3+spellBonus(a),el:"ice"}:{n:"メラ",mp:4,base:12+L*3+spellBonus(a),el:"fire"};
      a.mp-=sp.mp;const v=dmgTo(sp.base,sp.el);fireKind=useIce?"ice":"mera";fireT=1;shakeT=1;flashT=1;se(useIce?"ice":"fire");floatText(v+"ダメージ","#fc3","e");
      say(d.n+" は "+sp.n+"を となえた！\n"+B.n+"に "+v+"ダメージ！",next);return;
    }
  }
  if(a.id==="mage"){ // 使える攻撃呪文のうち 最も効くものを選ぶ(MPが足りなければ杖で殴る)
    const c=[["mera",12+L*3,4,"fire",3],["hyado",20+L*3,6,"ice",7],["gira",20+L*4,8,"fire",6],["meramy",28+L*4,9,"fire",10],["begiram",45+L*5,12,"fire",13]]
      .filter(x=>L>=x[4]&&a.mp>=x[2]).map(x=>({id:x[0],base:x[1]+spellBonus(a),mp:x[2],el:x[3],d:Math.floor((x[1]+spellBonus(a))*elemMul(x[3]))})).sort((p,q)=>q.d-p.d)[0];
    if(c){
      const sp=SPELLS.find(x=>x.id===c.id),mul=elemMul(c.el);
      a.mp-=c.mp;const v=dmgTo(c.base,c.el);
      fireKind=c.el==="ice"?"ice":(c.id==="gira"||c.id==="begiram"?"gira":"mera");fireT=1;shakeT=1;flashT=1;
      se(c.el==="ice"?"ice":(fireKind==="gira"?"gira":"fire"));floatText(v+"ダメージ",mul>1?"#7ff":"#fc3","e",mul>1);
      say(d.n+" は "+sp.n+"を となえた！\n"+B.n+"に "+v+"ダメージ！"+(mul>1?"\nこうかは ばつぐんだ！":mul<1?"\nあまり きいていない…":""),next);return;
    }
  }
  const hit=(base,range)=>{const c=Math.random()<0.1;const v=Math.floor(Math.max(1,base+Math.floor(Math.random()*range)-B.def)*(c?2:1));B.hp-=v;return {v,c};};
  const strikeFx=(tot,c)=>{slashT=1;shakeT=1;flashT=1;se(c?"crit":"slash");if(c)critT=1;floatText((c?"かいしん！":"")+tot,c?"#fd0":"#fff","e",c);};
  if(a.id==="thief"){ // 2回こうげき。ときどき お金を ぬすむ
    const h1=hit(Math.round(allyAtk(a)*0.7),4),h2=hit(Math.round(allyAtk(a)*0.7),4),tot=h1.v+h2.v;
    strikeFx(tot,h1.c||h2.c);
    let st="";if(Math.random()<0.3){const g=4+L*2;S.gold+=g;st="\nおまけに "+g+"Gを ぬすんだ！";updateStatus();}
    say(d.n+" の れんぞくぎり！\n"+B.n+"に "+tot+"ダメージ！"+st,next);return;
  }
  const h=hit(allyAtk(a),5);strikeFx(h.v,h.c);
  say(d.n+" の こうげき！\n"+B.n+"に "+h.v+"ダメージ！",next);
}
function allyPhase(done){
  const list=aliveAllies();
  const step=i=>{
    if(!B||S.mode!=="battle")return;
    if(i>=list.length){done();return;}
    if(list[i].hp<=0){step(i+1);return;}
    allyAct(list[i],()=>{if(endBattleCheck())return;if(bossPhase(()=>step(i+1)))return;step(i+1);});
  };
  step(0);
}
function enemyTurn(){ // 勇者の行動のあと: 味方が行動してから敵のターン(1ラウンドに1回)
  if(!B||S.mode!=="battle")return;
  if(allyRound===roundNo||!aliveAllies().length){enemyCore();return;}
  allyRound=roundNo;
  allyPhase(()=>{if(B&&S.mode==="battle")enemyCore();});
}
function enemyCore(){
  if(!B||S.mode!=="battle")return;
  S.bossTurn++;
  bt.defNow=bt.def>0;if(bt.def>0)bt.def--;if(bt.atk>0)bt.atk--;
  if(B.sleep>0){B.sleep--;const ts=turnEffects();updateStatus();say(B.n+" は ぐうぐう ねむっている…"+ts,()=>{if(!endBattleCheck())battleMenu();});return;}
  if(B.rare&&S.bossTurn>=2&&Math.random()<0.45){
    se("run");
    say(B.n+" は にげだした！",()=>{clearAuto();B=null;S.mode="walk";playBgm(mapBgm());updateStatus();});
    return;
  }
  // ボスAI: 3ターン毎に火炎 + HP半分以下で回復
  if(B.boss&&B.hp<B.maxhp*0.45&&Math.random()<0.25){
    const hv=Math.min(B.heal||40,B.maxhp-B.hp);B.hp+=hv;healT=1;se("heal");
    const th=turnEffects();updateStatus();
    say(B.n+" は "+(B.healMsg||"あんこくのちから")+"で HPを "+hv+"かいふくした！"+th,()=>{if(!endBattleCheck())battleMenu();});return;
  }
  if(B.boss&&S.bossTurn%3===0){
    const dmg=(B.fire||18)+Math.floor(Math.random()*(B.fireW||12));
    S.hp-=dmg;fireKind="boss";fireT=1;hurtT=1.2;shakeT=1.2;se("bossfire");floatText("-"+dmg,"#f64","hero",true);
    let ft="";
    aliveAllies().forEach(a=>{const ad=Math.max(1,Math.floor(dmg*0.8));a.hp=Math.max(0,a.hp-ad);ft+="\n"+ALLY[a.id].n+"にも "+ad+"ダメージ！"+(a.hp<=0?" "+ALLY[a.id].n+"は たおれた！":"");});
    const tf=turnEffects();updateStatus();
    say(B.n+"の "+(B.brk||"しゃくねつのほのお")+"！ "+dmg+"ダメージ！"+ft+tf,()=>{if(!endBattleCheck())battleMenu();});return;
  }
  const crit=Math.random()<(B.boss?0.15:0.08);
  const al=aliveAllies();
  const tgt=al.length&&Math.random()<al.length/(al.length+1)?al[Math.floor(Math.random()*al.length)]:null; // 仲間がいると 狙いが分散
  if(tgt){
    const dd=ALLY[tgt.id];
    const dmgA=Math.max(1,B.atk+Math.floor(Math.random()*5)-Math.floor(allyDef(tgt)/2))*(crit?2:1);
    tgt.hp=Math.max(0,tgt.hp-dmgA);se("hit");lungeT=1;hurtT=.4;floatText("-"+dmgA,"#f88","hero",crit);
    const te2=turnEffects();updateStatus();
    say(B.n+" の こうげき！\n"+dd.n+"に "+dmgA+"ダメージ！"+(crit?"(つうこん！)":"")+(tgt.hp<=0?"\n"+dd.n+" は たおれた！":"")+te2+"\nゆうしゃ HP:"+Math.max(0,S.hp),()=>{if(!endBattleCheck())battleMenu();});
    return;
  }
  const dmg=Math.max(1,B.atk+Math.floor(Math.random()*5)-Math.floor(defV()*(bt.defNow?1.5:1)/2))*(crit?2:1);
  S.hp-=dmg;se("hit");lungeT=1;hurtT=crit?1.3:.8;if(crit)shakeT=1;floatText("-"+dmg,crit?"#f64":"#f88","hero",crit);updateStatus();
  let pz="";
  if(B.poison&&!S.poison&&S.hp>0&&Math.random()<B.poison*(1-(afx().pres||0))){S.poison=true;pz="\n☠ どくに おかされた！";}
  const te=turnEffects();updateStatus();
  say(B.n+" の こうげき！ "+dmg+"ダメージ！"+(crit?"(つうこん！)":"")+pz+te+"\nゆうしゃ HP:"+Math.max(0,S.hp),()=>{if(!endBattleCheck())battleMenu();});
}
function endBattleCheck(){
  updateStatus();
  if(B&&B.hp<=0){
    const boss=B.boss,bi=B.i,after=B.after;
    deathFx={e:B.e,boss:!!B.boss,terrain:B.terrain,t:0};se("die");
    const gGain=S.luck>0?Math.floor(B.gold*1.5):B.gold,eGain=S.rested>0?Math.floor(B.exp*1.25):B.exp;
    if(S.luck>0)S.luck--;if(S.rested>0)S.rested--;
    S.exp+=eGain;S.gold+=gGain;S.kills++;dexKill(bi);safeSteps=6;se("win");clearAuto();
    let t=B.n+" を たおした！\n"+eGain+"EXP・"+gGain+"G てにいれた！";
    B=null;S.mode="walk";playBgm(mapBgm());
    let lvMsg="";const lv0=S.lv;
    while(S.exp>=expNeed()){
      S.exp-=expNeed();S.lv++;
      S.maxhp+=5+Math.floor(Math.random()*4);S.maxmp+=2+Math.floor(Math.random()*2);
      S.atk+=2;S.def+=1+Math.floor(Math.random()*2);S.hp=S.maxhp;S.mp=S.maxmp;se("lvl");
    }
    if(S.lv>lv0){ // 一気に 何レベルも あがっても、メッセージは 1つに まとめる
      const ns=SPELLS.filter(s=>s.minLv>lv0&&s.minLv<=S.lv);
      lvMsg="\n🎉 レベル"+S.lv+"に あがった！("+(S.lv-lv0>1?(S.lv-lv0)+"レベルぶん・":"")+"HP・MP全回復)"+(ns.length?"\n✨"+ns.map(x=>x.n).join("・")+"を おぼえた！":"");
      lvFxT=1.6;syncParty(true);
    }
    if(boss&&bi===10){S.cleared=true;S.flag.maou=true;} // クリア画面の前に とじても きろくに のこす
    save();updateStatus();
    if(boss&&bi===10){say(t+lvMsg+"\n\n👑 魔王を たおし ひめを すくった！",showClear);return true;}
    if(after==="posei"){
      S.flag.posei=true;setupNPCs();save();updateStatus();
      say(t+lvMsg+"\n\n🔱 海の神は うみへと かえっていった！ さいおくの たからの間が ひらいた！");
      return true;
    }
    if(after==="zeph"){
      S.flag.zeph=true;setupNPCs();save();updateStatus();
      say(t+lvMsg+"\n\n🌪️ 嵐のりゅうは そらの かなたへ きえた！ さいじょうかいの たからの間が ひらいた！");
      return true;
    }
    if(after==="chrono"){
      S.flag.chrono=true;S.maxhp+=20;S.hp+=20;S.atk+=5;S.def+=5;S.gold+=5000;setupNPCs();save();updateStatus();
      say(t+lvMsg+"\n\n⏳ 時の番人は みとめた。「その力…まことの 勇者だ」\n(さいだいHP+20・こうげき+5・しゅび+5・5000G)");
      return true;
    }
    if(after==="queen"){
      S.flag.queen=true;setupNPCs();save();updateStatus();
      say(t+lvMsg+"\n\n❄️ 女王は こおりの かけらと なって くだけた！ おくの たからの間が ひらいた！");
      return true;
    }
    if(after==="majin"){
      S.flag.majin=true;setupNPCs();save();updateStatus();
      say(t+lvMsg+"\n\n👿 ほのおの魔神は ほのおと ともに きえさった！ おくの たからの間が ひらいた！");
      return true;
    }
    if(after==="secret"){
      S.flag.secret=true;setupNPCs();save();updateStatus();
      say(t+lvMsg+"\n\n🐲 えいえんの りゅうおうが たおれた…！ とびらの おくの 伝説の 武具は きみの ものだ！");
      return true;
    }
    if(after==="guardian"){
      S.flag.guardian=true;setupNPCs();save();updateStatus();
      say(t+lvMsg+"\n\n💎 ばんにんは くだけちった！ おくの おたからの間が ひらいた！");
      return true;
    }
    if(after==="dragon"){
      S.flag.dragon=true;save();updateStatus();
      say(t+lvMsg+"\n\n👸「番竜を たおしてくれたのね！でも…魔王の気配が 近づいてくる！」",()=>confirmBoss());
      return true;
    }
    save();updateStatus();
    say(t+lvMsg+"\n(つぎまで "+(expNeed()-S.exp)+"EXP)",null);
    return true;
  }
  if(S.hp<=0){
    se("lose");clearAuto();B=null;hideCmd();S.mode="walk";
    const bl=S.blessed;S.blessed=false;S.poison=false;S.luck=0;S.rested=0;
    partyList().forEach(a=>{a.hp=Math.max(1,Math.ceil(a.maxhp/2));a.mp=a.maxmp;});
    S.hp=Math.ceil(S.maxhp/2);if(!bl)S.gold=Math.floor(S.gold/2);
    S.map="town";S.x=9;S.y=10;S.rx=9;S.ry=10;S.sail=false;setupNPCs();save();playBgm("town");updateStatus();
    say("ゆうしゃは しんでしまった…\n王様に たすけられた。("+(bl?"教会の かごで Gは そのまま・HP半分":"G半分・HP半分")+"で まち復活)\n教会で きろくしよう！");
    return true;
  }
  return false;
}
function clearRank(){
  const mins=playMs()/60000;
  if(S.lv<=8)return "S";
  if(S.lv<=10&&mins<=90)return "A";
  if(S.lv<=12)return "B";
  return "C";
}
function showClear(){
  S.mode="clear";S.cleared=true;S.flag.maou=true;save();stopBgm();se("win");
  const mins=Math.floor(playMs()/60000),secs=Math.floor(playMs()/1000)%60;
  overlay.innerHTML="<div class='sub'>— CLEAR! —</div><h1>🏆 冒険クリア！</h1>"+
    "<p>ひめを すくい 世界に 平和が もどった！<br>Lv"+S.lv+"・"+S.kills+"匹撃破・"+S.steps+"歩・"+mins+"分"+secs+"秒<br>つよさ 攻"+atkV()+" 守"+defV()+"<br>ぼうけんランク:<b style='color:#ffd700;font-size:22px'>"+clearRank()+"</b></p>"+
    "<button id='btn-again'>▶ もういちど遊ぶ</button><button id='btn-ng'>▶つよくてニューゲーム</button><button id='btn-title2'>タイトルへ</button>";
  overlay.classList.remove("hidden");
  document.getElementById("btn-again").onclick=()=>{S.mode="title";showSlots("new");}; // クリアの きろくを 確認なしで 上書きしない
  document.getElementById("btn-ng").onclick=()=>{ngPlus();};
  document.getElementById("btn-title2").onclick=()=>{location.reload();};
}
function ngPlus(){
  const keep={lv:S.lv,maxhp:S.maxhp,maxmp:S.maxmp,atk:S.atk,def:S.def,wi:S.wi,ai:S.ai,
    gold:S.gold,dex:S.dex,kills:S.kills,tactic:S.tactic,boat:S.boat,cleared:S.cleared,party:partyList().map(a=>({id:a.id,w:a.w||0,a:a.a||0})),aev:(S.flag&&S.flag.aev)||{},chrono:!!(S.flag&&S.flag.chrono),
    bank:S.bank||0,herb:S.herb,mwater:S.mwater,antidote:S.antidote||0,blessed:!!S.blessed,fish:S.fish,quests:S.quests||{}};
  newGame();
  S.lv=keep.lv;S.maxhp=keep.maxhp;S.maxmp=keep.maxmp;S.mp=keep.maxmp;S.atk=keep.atk;S.def=keep.def;
  S.wi=keep.wi;S.ai=keep.ai;S.gold=keep.gold;S.dex=keep.dex;S.kills=keep.kills;S.tactic=keep.tactic;S.boat=keep.boat;S.cleared=keep.cleared;
  S.flag.aev=keep.aev;if(keep.chrono)S.flag.chrono=true;S.flag.recruit={};S.party=keep.party.map(x=>{S.flag.recruit[x.id]=true;const al=makeAlly(x.id);al.w=x.w;al.a=x.a;return al;});
  S.bank=keep.bank;S.herb=Math.max(5,keep.herb);S.mwater=Math.max(3,keep.mwater);S.antidote=keep.antidote;S.blessed=keep.blessed;if(keep.fish)S.fish=keep.fish;
  ["D","E"].forEach(id=>{const q=keep.quests[id];if(q&&q.st===2)S.quests[id]=q;}); // ふね・ずかんは 引き継ぐので ほうびは 1回だけ
  S.metKing=true;S.ng=true;S.hp=S.maxhp;S.mode="walk";
  startPlay();save();
  say("つよくてニューゲーム！\n敵が パワーアップしている…魔王城へ いそげ！");
}

/* ================= 描画 ================= */
function hash(x,y){let h=(x*374761393+y*668265263)|0;h=(h^(h>>13))*1274126177;return ((h^(h>>16))>>>0)%100;}
function drawTile(ch,px,py,mx,my,t){
  const cave=S&&S.map==="cave",vol=S&&S.map==="volcano",ice=S&&S.map==="ice",tower=S&&S.map==="tower",temple=S&&S.map==="temple";
  if(temple&&ch==="0"){
    ctx.fillStyle=((mx+my)%2===0)?"#1d5a6a":"#1a5262";ctx.fillRect(px,py,T,T);
    if(hash(mx,my)<10){ctx.fillStyle="rgba(160,240,255,.6)";ctx.fillRect(px+7,py+10,3,2);}
  }else if(temple&&ch==="5"){
    ctx.fillStyle="#2a7a8a";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#5ab8c8";ctx.fillRect(px,py,T,4);ctx.fillStyle="#17505e";ctx.fillRect(px,py+T-4,T,4);
    if(hash(mx,my)<14){ctx.strokeStyle="rgba(190,245,255,"+(.5+.3*Math.sin(t/300+mx+my))+")";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px+4,py+12);ctx.quadraticCurveTo(px+12,py+6,px+20,py+12);ctx.stroke();}
  }else if(ch==="S"){
    ctx.fillStyle="#2a7ad0";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#d8c890";ctx.beginPath();ctx.ellipse(px+12,py+17,11,6,0,0,7);ctx.fill();
    ctx.fillStyle="#b8b0d8";ctx.fillRect(px+8,py+5,8,12);ctx.fillStyle="#8a82b0";ctx.fillRect(px+6,py+3,12,3);
    ctx.fillStyle="rgba(120,230,255,"+(.5+.4*Math.sin(t/260))+")";ctx.fillRect(px+10,py+10,4,4);
  }else if(tower&&ch==="0"){
    ctx.fillStyle=((mx+my)%2===0)?"#e6dcc4":"#ddd2b8";ctx.fillRect(px,py,T,T);
    if(hash(mx,my)<8){ctx.fillStyle="rgba(255,255,255,.8)";ctx.fillRect(px+8,py+9,3,2);}
  }else if(tower&&ch==="5"){
    ctx.fillStyle="#8a82b0";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#b8b0dc";ctx.fillRect(px,py,T,4);ctx.fillStyle="#5a5280";ctx.fillRect(px,py+T-4,T,4);
    if(hash(mx,my)<14){ctx.fillStyle="rgba(255,255,255,"+(.5+.3*Math.sin(t/260+mx+my*2))+")";ctx.fillRect(px+9,py+9,6,2);}
  }else if(ch==="T"){
    ctx.fillStyle="#3aa845";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#cfc8e8";ctx.fillRect(px+7,py+2,10,T-2);ctx.fillStyle="#8a82b0";ctx.fillRect(px+5,py+T-5,14,5);
    ctx.fillStyle="#5a5280";ctx.fillRect(px+10,py+14,4,T-14);
    ctx.fillStyle="rgba(255,255,255,"+(.5+.4*Math.sin(t/300))+")";ctx.fillRect(px+10,py+6,4,3);
  }else if(ice&&ch==="0"){
    ctx.fillStyle=((mx+my)%2===0)?"#cfe3f4":"#c4dbef";ctx.fillRect(px,py,T,T);
    if(hash(mx,my)<10){ctx.fillStyle="rgba(255,255,255,.9)";ctx.fillRect(px+7,py+10,3,2);}
  }else if(ice&&ch==="5"){
    ctx.fillStyle="#7fb2dc";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#b8dcf5";ctx.fillRect(px,py,T,4);ctx.fillStyle="#4f82b0";ctx.fillRect(px,py+T-4,T,4);
    if(hash(mx,my)<14){ctx.fillStyle="rgba(255,255,255,"+(.6+.3*Math.sin(t/240+mx*2+my))+")";ctx.beginPath();ctx.moveTo(px+12,py+5);ctx.lineTo(px+16,py+12);ctx.lineTo(px+12,py+19);ctx.lineTo(px+8,py+12);ctx.closePath();ctx.fill();}
  }else if(ch==="I"){
    ctx.fillStyle="#e8f1fa";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#8fc3ec";ctx.beginPath();ctx.arc(px+12,py+16,11,Math.PI,0);ctx.lineTo(px+23,py+T);ctx.lineTo(px+1,py+T);ctx.closePath();ctx.fill();
    ctx.fillStyle="#0c1a33";ctx.beginPath();ctx.arc(px+12,py+17,7,Math.PI,0);ctx.lineTo(px+19,py+T);ctx.lineTo(px+5,py+T);ctx.closePath();ctx.fill();
    ctx.fillStyle="rgba(255,255,255,"+(.5+.4*Math.sin(t/280))+")";ctx.fillRect(px+10,py+16,3,3);
  }else if(vol&&ch==="0"){
    ctx.fillStyle=((mx+my)%2===0)?"#3a2626":"#352222";ctx.fillRect(px,py,T,T);
    if(hash(mx,my)<8){ctx.fillStyle="rgba(255,140,60,.45)";ctx.fillRect(px+8,py+9,2,2);}
  }else if(vol&&ch==="5"){
    ctx.fillStyle="#5a2f2a";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#7a443a";ctx.fillRect(px,py,T,4);ctx.fillStyle="#3a1c1a";ctx.fillRect(px,py+T-4,T,4);
    if(hash(mx,my)<14){ctx.strokeStyle="rgba(255,"+(120+Math.floor(60*Math.sin(t/300+mx)))+",40,.85)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px+4,py+6);ctx.lineTo(px+11,py+12);ctx.lineTo(px+8,py+20);ctx.stroke();}
  }else if(ch==="L"){
    ctx.fillStyle="#c03000";ctx.fillRect(px,py,T,T);
    for(let i=0;i<3;i++){const o=Math.sin(t/400+mx*2+my+i*2)*5;ctx.fillStyle=i%2?"#ff9d00":"#ffcf4a";ctx.beginPath();ctx.arc(px+6+i*6+o*.3,py+7+i*5+o*.4,3+i%2,0,7);ctx.fill();}
  }else if(ch==="V"){
    ctx.fillStyle="#3aa845";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#6a4a3a";ctx.beginPath();ctx.moveTo(px+1,py+T);ctx.lineTo(px+12,py+3);ctx.lineTo(px+23,py+T);ctx.closePath();ctx.fill();
    ctx.fillStyle="rgba(255,"+(120+Math.floor(80*Math.sin(t/260)))+",30,.95)";ctx.beginPath();ctx.moveTo(px+8,py+8);ctx.lineTo(px+12,py+3);ctx.lineTo(px+16,py+8);ctx.closePath();ctx.fill();
  }else if(cave&&ch==="0"){
    ctx.fillStyle=((mx+my)%2===0)?"#2d3b5e":"#28365a";ctx.fillRect(px,py,T,T);
    if(hash(mx,my)<8){ctx.fillStyle="rgba(170,230,255,.55)";ctx.fillRect(px+8,py+9,2,2);}
  }else if(cave&&ch==="5"){
    ctx.fillStyle="#44608f";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#6f8fc4";ctx.fillRect(px,py,T,4);ctx.fillStyle="#2a3c5f";ctx.fillRect(px,py+T-4,T,4);
    if(hash(mx,my)<14){ctx.fillStyle="rgba(190,235,255,"+(.65+.3*Math.sin(t/260+mx*3+my))+")";ctx.beginPath();ctx.moveTo(px+12,py+4);ctx.lineTo(px+17,py+12);ctx.lineTo(px+12,py+20);ctx.lineTo(px+7,py+12);ctx.closePath();ctx.fill();}
  }else if(ch==="C"){
    ctx.fillStyle="#3aa845";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#555a70";ctx.beginPath();ctx.arc(px+12,py+16,11,Math.PI,0);ctx.lineTo(px+23,py+T);ctx.lineTo(px+1,py+T);ctx.closePath();ctx.fill();
    ctx.fillStyle="#0a0e1c";ctx.beginPath();ctx.arc(px+12,py+17,7,Math.PI,0);ctx.lineTo(px+19,py+T);ctx.lineTo(px+5,py+T);ctx.closePath();ctx.fill();
    ctx.fillStyle="rgba(150,225,255,"+(.5+.4*Math.sin(t/300))+")";ctx.fillRect(px+10,py+16,3,3);
  }else if(ch==="0"){
    ctx.fillStyle=((mx+my)%2===0)?"#3aa845":"#34a03e";ctx.fillRect(px,py,T,T);
    const h=hash(mx,my);
    if(h<12){ctx.fillStyle="#2c8a35";ctx.fillRect(px+5,py+6,3,5);}
    else if(h<16){ctx.fillStyle="#ff8ac2";ctx.fillRect(px+10,py+8,4,4);}
    else if(h<20){ctx.fillStyle="#fff";ctx.fillRect(px+14,py+14,2,2);}
  }else if(ch==="1"){
    ctx.fillStyle="#3aa845";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#5c3a1e";ctx.fillRect(px+10,py+15,4,7);
    ctx.fillStyle="#1d6b2a";ctx.beginPath();ctx.arc(px+12,py+10,9,0,7);ctx.fill();
    ctx.fillStyle="#2fa04a";ctx.beginPath();ctx.arc(px+9,py+7,4,0,7);ctx.fill();
  }else if(ch==="2"){
    ctx.fillStyle="#2a7de1";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="rgba(255,255,255,.55)";
    const o=Math.floor(t/400+mx+my)%2;
    ctx.fillRect(px+3+o*4,py+5,7,2);ctx.fillRect(px+12-o*4,py+15,7,2);
  }else if(ch==="3"){
    ctx.fillStyle="#c9a86a";ctx.fillRect(px,py,T,T);
    ctx.strokeStyle="rgba(120,80,30,.5)";ctx.lineWidth=1;
    ctx.strokeRect(px+.5,py+.5,T-1,T-1);
    ctx.beginPath();ctx.moveTo(px,py+12);ctx.lineTo(px+T,py+12);ctx.stroke();
  }else if(ch==="4"){
    ctx.fillStyle="#6b6b7d";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#9a9ab0";ctx.fillRect(px,py,T,5);
    ctx.fillStyle="#3a3a48";ctx.fillRect(px,py+T-5,T,5);
    ctx.strokeStyle="rgba(0,0,0,.35)";ctx.strokeRect(px+4.5,py+7.5,T-9,9);
  }else if(ch==="5"){
    ctx.fillStyle="#4a3a5e";ctx.fillRect(px,py,T,T);
    ctx.strokeStyle="#2c2138";ctx.lineWidth=1;
    ctx.strokeRect(px+.5,py+.5,T-1,T-1);
    ctx.beginPath();ctx.moveTo(px,py+12);ctx.lineTo(px+T,py+12);ctx.stroke();
    if(hash(mx,my)<10){ // たいまつ
      const f=Math.sin(t/150+mx)*2;
      ctx.fillStyle="#3a2a10";ctx.fillRect(px+10,py+12,4,8);
      ctx.fillStyle="#ff9d00";ctx.beginPath();ctx.arc(px+12,py+9+f,4,0,7);ctx.fill();
      ctx.fillStyle="#ffe27a";ctx.beginPath();ctx.arc(px+12,py+9+f,2,0,7);ctx.fill();
    }
  }else if(ch==="6"){
    ctx.fillStyle="#222";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#ffd700";ctx.fillRect(px+3,py+3,T-6,T-6);
    ctx.fillStyle="#222";ctx.beginPath();
    ctx.moveTo(px+7,py+9);ctx.lineTo(px+17,py+9);ctx.lineTo(px+12,py+16);ctx.closePath();ctx.fill();
  }else if(ch==="7"){
    const opened=S&&S.flag.chest[S.map+":"+mx+","+my];
    ctx.fillStyle=ch==="7"?"#3a2a5e":"#000";ctx.fillRect(px,py,T,T);
    ctx.fillStyle=opened?"#555":"#8b5a2b";ctx.fillRect(px+3,py+9,18,12);
    ctx.fillStyle=opened?"#333":"#a06a35";ctx.fillRect(px+3,py+9,18,4);
    ctx.fillStyle=opened?"#222":"#ffd700";ctx.fillRect(px+10,py+9,4,12);
  }else if(ch==="8"){
    ctx.fillStyle="#3aa845";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="#2c8a35";ctx.fillRect(px+11,py+12,2,8);
    ctx.fillStyle="#ff8ac2";
    ctx.fillRect(px+7,py+6,4,4);ctx.fillRect(px+13,py+6,4,4);ctx.fillRect(px+10,py+9,4,4);
    ctx.fillStyle="#ffe27a";ctx.fillRect(px+11,py+7,2,2);
  }else if(ch==="9"){
    ctx.fillStyle="#b8935a";ctx.fillRect(px,py,T,T);
    ctx.fillStyle="rgba(0,0,0,.12)";
    if((mx+my)%2===0)ctx.fillRect(px+4,py+4,5,3);else ctx.fillRect(px+14,py+15,5,3);
  }else{ctx.fillStyle="#000";ctx.fillRect(px,py,T,T);}
}
function drawHero(px,py,frame,dir){
  const bob=frame?1:0;
  if(S&&S.sail){ // ふね
    ctx.fillStyle="#8b5a2b";ctx.beginPath();ctx.moveTo(px-14,py+1);ctx.lineTo(px+14,py+1);ctx.lineTo(px+9,py+11);ctx.lineTo(px-9,py+11);ctx.closePath();ctx.fill();
    ctx.fillStyle="#5c3a1e";ctx.fillRect(px-14,py,28,2);
    ctx.fillStyle="#f4f4f4";ctx.beginPath();ctx.moveTo(px+2,py-20+bob);ctx.lineTo(px+12,py-4);ctx.lineTo(px+2,py-4);ctx.closePath();ctx.fill();
    ctx.fillStyle="#5c3a1e";ctx.fillRect(px+1,py-21+bob,2,18);
  }
  ctx.fillStyle="rgba(0,0,0,.35)";ctx.beginPath();ctx.ellipse(px,py+10,8,3,0,0,7);ctx.fill();
  ctx.fillStyle="#3a2a1a";ctx.fillRect(px-5,py-8+bob,10,3); // くつ
  ctx.fillStyle="#2456c8";ctx.fillRect(px-6,py-6+bob,12,9); // からだ
  ctx.fillStyle="#ffd9a0";ctx.fillRect(px-5,py-14+bob,10,8); // かお
  ctx.fillStyle="#5a3a1a";ctx.fillRect(px-5,py-15+bob,10,3); // かみ
  ctx.fillStyle="#222";ctx.fillRect(px-3,py-11+bob,2,2);ctx.fillRect(px+1,py-11+bob,2,2);
  ctx.fillStyle="#c0c0c0";
  if(dir==="left")ctx.fillRect(px-10,py-6+bob,4,3);
  if(dir==="right")ctx.fillRect(px+6,py-6+bob,4,3);
  if(dir==="up")ctx.fillRect(px-6,py-14+bob,12,2);
}
function drawNPCIcon(type,px,py,t){
  const bob=Math.sin(t/400+px)*1.5;
  if(type==="sign"){
    ctx.fillStyle="rgba(0,0,0,.3)";ctx.beginPath();ctx.ellipse(px,py+10,7,2.5,0,0,7);ctx.fill();
    ctx.fillStyle="#5c3a1e";ctx.fillRect(px-2,py-2,4,12);
    ctx.fillStyle="#8b5a2b";ctx.fillRect(px-11,py-12,22,11);
    ctx.strokeStyle="#3a2410";ctx.lineWidth=1;ctx.strokeRect(px-11.5,py-12.5,23,12);
    ctx.fillStyle="#3a2410";ctx.fillRect(px-7,py-9,14,2);ctx.fillRect(px-7,py-5,10,2);
    return;
  }
  ctx.fillStyle="rgba(0,0,0,.3)";ctx.beginPath();ctx.ellipse(px,py+10,8,3,0,0,7);ctx.fill();
  const robe={king:"#c02020",shop:"#5a3aa0",inn:"#c07030",church:"#e8e8e8",girl:"#ff8ac2",gate:"#3a6ac0",sage:"#4a8a4a",guardian:"#58a4e8",majin:"#c03020",queen:"#9fe6ff",zeph:"#5aa0e0",posei:"#2a8aa0",chrono:"#c8a040",thief:"#3a3a4a",secret:"#f0c040",captain:"#2a6aa0",scholar:"#7a4aa0",fisher:"#3a9a8a",item:"#c08a30",warrior:"#b04a2a",priest:"#e0e0ff",mage:"#6a4ad0",bank:"#2a7a4a",fortune:"#8a3aa0",boy:"#3a8ac0",villager:"#a08040"}[type]||"#888";
  ctx.fillStyle=robe;ctx.fillRect(px-6,py-5+bob,12,14);
  ctx.fillStyle="#ffd9a0";ctx.beginPath();ctx.arc(px,py-8+bob,6,0,7);ctx.fill();
  if(type==="king"){ctx.fillStyle="#ffd700";ctx.fillRect(px-5,py-16+bob,10,4);}
  if(type==="girl"){ctx.fillStyle="#8a4a1a";ctx.fillRect(px-6,py-13+bob,12,5);}
  if(type==="gate"){ctx.fillStyle="#c0c0c0";ctx.fillRect(px-6,py-12+bob,12,3);}
  if(type==="church"){ctx.fillStyle="#ffd700";ctx.fillRect(px-1,py-3+bob,2,6);ctx.fillRect(px-3,py-1+bob,6,2);}
}
function drawMap(t){
  const m=MAPS[S.map];
  const ox=S.rx-9.5,oy=S.ry-7;
  for(let sy=0;sy<16;sy++)for(let sx=0;sx<22;sx++){
    const mx=Math.floor(ox+sx),my=Math.floor(oy+sy);
    const px=(sx-(ox-Math.floor(ox)))*T,py=(sy-(oy-Math.floor(oy)))*T;
    let ch="4";
    if(my>=0&&my<m.length&&mx>=0&&mx<m[0].length)ch=m[my][mx];
    drawTile(ch,px,py,mx,my,t);
  }
  npcs.forEach(n=>{
    const sx=(n.x-ox)*T,sy=(n.y-oy)*T;
    if(sx<-T||sy<-T||sx>480+T||sy>360+T)return;
    drawNPCIcon(n.t,sx,sy,t);
  });
  const frame=Math.floor(t/220)%2;
  drawHero(9.5*T,7*T+T/2,frame,S.dir);
  // ひやまマーカー
  if(S.map==="field"){
    const vx=(14.5-ox)*T,vy=(2-oy)*T;
    if(vx>0&&vx<480&&vy>0&&vy<360){ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.fillStyle="#ffa050";ctx.fillText("▼かざん",vx,vy-20+Math.sin(t/300)*3);}
  }
  // ほこらマーカー
  if(S.map==="field"){
    const hx=(5.5-ox)*T,hy=(24-oy)*T;
    if(hx>0&&hx<480&&hy>0&&hy<360){ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.fillStyle="#7fd8ff";ctx.fillText("▼ほこら",hx,hy-18+Math.sin(t/300)*3);}
  }
  // 魔王城マーカー
  if(S.map==="field"){
    const cx=(22.5-ox)*T,cy=(23-oy)*T;
    if(cx>0&&cx<480&&cy>0&&cy<360){
      ctx.font="bold 11px sans-serif";ctx.textAlign="center";
      ctx.fillStyle="#ff4040";ctx.fillText("▼魔王城",cx,cy-24+Math.sin(t/300)*3);
    }
  }
}
function drawBattle(t,dt){
  const dun=isDun(S.map),cave=S.map==="cave",vol=S.map==="volcano",ice=S.map==="ice",tower=S.map==="tower",temple=S.map==="temple";
  const bt=B||deathFx,road=!dun&&bt&&bt.terrain==="9";
  const g=ctx.createLinearGradient(0,0,0,360);
  if(temple){g.addColorStop(0,"#06243a");g.addColorStop(.6,"#0f6a8a");g.addColorStop(1,"#08334a");}
  else if(tower){g.addColorStop(0,"#2a4a8a");g.addColorStop(.6,"#9cc4f0");g.addColorStop(1,"#4a6a9a");}
  else if(ice){g.addColorStop(0,"#16314f");g.addColorStop(.6,"#4d86b8");g.addColorStop(1,"#1d3b5c");}
  else if(cave){g.addColorStop(0,"#0c1a33");g.addColorStop(.6,"#1d3a66");g.addColorStop(1,"#10203a");}
  else if(vol){g.addColorStop(0,"#2a0a0a");g.addColorStop(.6,"#5a1a10");g.addColorStop(1,"#2a0e0a");}
  else if(dun){g.addColorStop(0,"#1a0a20");g.addColorStop(.6,"#3a1525");g.addColorStop(1,"#201018");}
  else if(road){g.addColorStop(0,"#3a9de0");g.addColorStop(.55,"#7ec8f0");g.addColorStop(.56,"#b8935a");g.addColorStop(1,"#8a6a3a");}
  else{g.addColorStop(0,"#3a9de0");g.addColorStop(.55,"#7ec8f0");g.addColorStop(.56,"#3aa845");g.addColorStop(1,"#2c7a32");}
  ctx.fillStyle=g;ctx.fillRect(0,0,480,360);
  if(!dun){ctx.fillStyle="#fff";for(let i=0;i<5;i++){const cx=((i*137+t/60)%520)-20;ctx.fillRect(cx,30+i*14,34,8);}}
  if(road){ctx.fillStyle="rgba(120,80,30,.5)";for(let i=0;i<8;i++){ctx.fillRect((i*61+t/90)%480,215+((i*37)%120),10,4);}}
  else{for(let i=0;i<6;i++){const fx=(i*80+40);const fl=Math.sin(t/150+i)*2;ctx.fillStyle="#ff9d00";ctx.beginPath();ctx.arc(fx,60+fl,6,0,7);ctx.fill();ctx.fillStyle="#ffe27a";ctx.beginPath();ctx.arc(fx,60+fl,3,0,7);ctx.fill();}}
  ctx.fillStyle="rgba(0,0,0,.3)";ctx.beginPath();ctx.ellipse(240,290,130,22,0,0,7);ctx.fill();
  // 敵
  if(B){
    const bob=Math.sin(t/500)*8;
    const en=Math.min(1,enterT),easeIn=1-Math.pow(1-en,3);
    let ex=240,ey=190+bob+(1-easeIn)*-50+Math.sin(lungeT*Math.PI)*34;
    if(shakeT>0)ex+=(Math.random()-.5)*16*Math.min(1,shakeT);
    // 真の姿: 赤いオーラ
    if(B.phase2){const a=.25+.12*Math.sin(t/120);const rg=ctx.createRadialGradient(ex,ey,10,ex,ey,170);rg.addColorStop(0,"rgba(255,40,20,"+a+")");rg.addColorStop(1,"rgba(255,40,20,0)");ctx.fillStyle=rg;ctx.fillRect(ex-180,ey-180,360,360);}
    ctx.save();ctx.globalAlpha=easeIn;
    const base=B.boss?150:120,fs=base*(.45+.55*easeIn);
    ctx.font=fs+"px serif";ctx.textAlign="center";ctx.textBaseline="middle";
    if(flashT>0){ctx.globalAlpha=easeIn*(.4+Math.random()*.5);}
    ctx.fillText(B.e,ex,ey);
    ctx.restore();
    if(slashT>0){ctx.strokeStyle=critT>0?"#fd0":"#fff";ctx.lineWidth=critT>0?9:5;ctx.beginPath();ctx.moveTo(ex-70,ey-70+(1-slashT)*140);ctx.lineTo(ex+70,ey+70-(1-slashT)*140);ctx.stroke();
      if(critT>0){ctx.beginPath();ctx.moveTo(ex+70,ey-70+(1-slashT)*140);ctx.lineTo(ex-70,ey+70-(1-slashT)*140);ctx.stroke();}}
    if(fireT>0&&fireKind!=="boss"){
      const k=1-fireT;
      if(fireKind==="ice"){
        for(let i=0;i<16;i++){const ox=(i%8-3.5)*18+(Math.random()-.5)*8,oy=-70+k*140+(i>7?-20:0)+Math.random()*10;ctx.fillStyle=["#9df","#fff","#6cf"][i%3];ctx.beginPath();ctx.moveTo(ex+ox,ey+oy-9);ctx.lineTo(ex+ox+5,ey+oy);ctx.lineTo(ex+ox,ey+oy+9);ctx.lineTo(ex+ox-5,ey+oy);ctx.closePath();ctx.fill();}
      }else if(fireKind==="gira"){
        ctx.strokeStyle="rgba(255,240,160,"+fireT+")";ctx.lineWidth=10*fireT+2;ctx.beginPath();ctx.arc(ex,ey,30+k*130,0,7);ctx.stroke();
        for(let i=0;i<18;i++){const a=i/18*6.283+k*2,r=20+k*120+Math.random()*20;ctx.fillStyle=["#fff","#ffe27a","#ff9d00"][i%3];ctx.beginPath();ctx.arc(ex+Math.cos(a)*r,ey+Math.sin(a)*r,6+Math.random()*8*fireT,0,7);ctx.fill();}
      }else{
        for(let i=0;i<14;i++){const ox=(i%7-3)*20+(Math.random()-.5)*10,oy=70-k*150-(i>6?25:0)+Math.random()*12;ctx.fillStyle=["#f33","#ff9d00","#ffe27a"][i%3];ctx.beginPath();ctx.arc(ex+ox,ey+oy,7+Math.random()*9*fireT,0,7);ctx.fill();}
      }
    }
  }else if(deathFx){
    // 撃破: 上昇しながら消える + 光の粒
    const d=deathFx,ex=240,ey=190-d.t*50;
    ctx.save();ctx.globalAlpha=Math.max(0,1-d.t);ctx.font=((d.boss?150:120)*(1+d.t*.25))+"px serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(d.e,ex,ey);ctx.restore();
    for(let i=0;i<16;i++){const a=i/16*6.283,r=d.t*150;ctx.fillStyle="rgba(255,"+(200+(i%3)*20)+",120,"+Math.max(0,1-d.t)+")";ctx.beginPath();ctx.arc(ex+Math.cos(a)*r,ey+Math.sin(a)*r*.8,5*(1-d.t)+1,0,7);ctx.fill();}
  }
  if(healT>0){for(let i=0;i<8;i++){ctx.fillStyle="#6f6";ctx.beginPath();ctx.arc(200+i*12+Math.random()*6,300-((1-healT)*160)-Math.random()*20,5,0,7);ctx.fill();}}
  // 敵ステータス枠
  if(B){
    ctx.fillStyle="rgba(0,0,0,.85)";ctx.fillRect(60,14,360,52);
    ctx.strokeStyle="#fff";ctx.lineWidth=3;ctx.strokeRect(60,14,360,52);
    ctx.fillStyle="#fff";ctx.font="bold 17px sans-serif";ctx.textAlign="left";ctx.textBaseline="middle";
    ctx.fillText(B.n,74,34);
    ctx.fillStyle="#400";ctx.fillRect(74,46,332,10);
    ctx.fillStyle=B.hp/B.maxhp>0.3?"#3f6":"#f44";ctx.fillRect(74,46,332*Math.max(0,B.hp/B.maxhp),10);
  }
  // 仲間
  partyList().forEach((a,i)=>{
    const x=40+i*88,y=326,dead=a.hp<=0;
    ctx.save();ctx.globalAlpha=dead?.35:1;ctx.font="22px serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#fff";ctx.fillText(ALLY[a.id].e,x,y-10);
    ctx.fillStyle="#400";ctx.fillRect(x-30,y+6,60,6);ctx.fillStyle=a.hp/a.maxhp>0.3?"#3f6":"#f44";ctx.fillRect(x-30,y+6,60*Math.max(0,a.hp/a.maxhp),6);ctx.restore();
  });
  // ダメージ数字
  ctx.textAlign="center";
  dmgPops=dmgPops.filter(p=>p.t<1);
  dmgPops.forEach(p=>{p.t+=dt*0.0012;const hero=p.side==="hero",y=hero?318-p.t*55:150-p.t*70,pop=p.t<.12?1+(.12-p.t)*5:1;
    ctx.font="bold "+Math.round((p.big?32:22)*pop)+"px sans-serif";ctx.lineWidth=4;ctx.strokeStyle="rgba(0,0,0,.8)";ctx.strokeText(p.txt,240,y);ctx.fillStyle=p.color;ctx.fillText(p.txt,240,y);});
  if(transT>0&&S.mode==="trans"){
    ctx.fillStyle="rgba(255,255,255,"+Math.min(.9,transT*2)+")";ctx.fillRect(0,0,480,360);
  }
}
function draw(t,dt){
  if(!S)return;
  dt=(dt>0&&dt<=100)?dt:16.7;
  ctx.clearRect(0,0,480,360);
  if(S.mode==="battle"||S.mode==="trans"||(S.mode==="clear"&&B)||deathFx){
    ctx.save();
    if(hurtT>0||critT>0){const m=Math.max(hurtT,critT*.8);ctx.translate((Math.random()-.5)*12*m,(Math.random()-.5)*8*m);}
    drawBattle(t,dt);
    ctx.restore();
    if(hurtT>0){const hg=ctx.createRadialGradient(240,180,90,240,180,300);hg.addColorStop(0,"rgba(255,0,0,0)");hg.addColorStop(1,"rgba(255,30,30,"+Math.min(.7,hurtT*.6)+")");ctx.fillStyle=hg;ctx.fillRect(0,0,480,360);}
    if(critT>0){ctx.fillStyle="rgba(255,230,120,"+(critT*.3)+")";ctx.fillRect(0,0,480,360);}
  }else{drawMap(t);if(fishState)drawBobber(t);}
  if(lvFxT>0&&!deathFx&&S.mode==="walk"){
    const k=Math.min(1,lvFxT),cx=9.5*T,cy=7*T+T/2;
    ctx.strokeStyle="rgba(255,235,120,"+k+")";ctx.lineWidth=3;ctx.beginPath();ctx.arc(cx,cy,(1.6-lvFxT)*55,0,7);ctx.stroke();
    for(let i=0;i<8;i++){const a=i/8*6.283;ctx.strokeStyle="rgba(255,255,200,"+k*.8+")";ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*20,cy+Math.sin(a)*20);ctx.lineTo(cx+Math.cos(a)*(30+(1.6-lvFxT)*50),cy+Math.sin(a)*(30+(1.6-lvFxT)*50));ctx.stroke();}
    ctx.font="bold 20px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineWidth=4;ctx.strokeStyle="#820";ctx.strokeText("LEVEL UP!",cx,cy-30-(1.6-lvFxT)*30);ctx.fillStyle="#ffd700";ctx.fillText("LEVEL UP!",cx,cy-30-(1.6-lvFxT)*30);
    lvFxT-=dt*0.0009;
  }
  if(deathFx){deathFx.t+=dt*0.0016;if(deathFx.t>=1)deathFx=null;}
  if(enterT<1)enterT+=dt*0.003;
  if(hurtT>0)hurtT-=dt*0.0035;if(critT>0)critT-=dt*0.005;if(lungeT>0)lungeT-=dt*0.0045;
  if(flashT>0)flashT-=dt*0.0036;if(shakeT>0)shakeT-=dt*0.0048;if(slashT>0)slashT-=dt*0.0042;
  if(fireT>0)fireT-=dt*0.003;if(healT>0)healT-=dt*0.0024;
  if(S.mode==="trans")transT+=dt*0.0018;
}
/* ミニマップ */
let miniOn=false,miniEl=null,miniCtx=null;
function toggleMini(){
  if(!S)return;
  miniOn=!miniOn;document.getElementById("mini").classList.toggle("hidden",!miniOn);const cap=document.getElementById("minigoal");if(cap)cap.classList.toggle("hidden",!miniOn);se("talk");
}
const MINI_C={V:"#ff7a30",L:"#ff5a00",C:"#7ad8ff",0:"#3aa845",1:"#1d6b2a",2:"#2a7de1",3:"#c9a86a",4:"#555",5:"#7a5a9e",6:"#ffd700",7:"#ff8c00",8:"#e255a0",9:"#b8935a"};
function drawMini(t){
  if(!miniOn||!S)return;
  if(!miniEl)miniEl=document.getElementById("mini");
  if(!miniEl||miniEl.classList.contains("hidden"))return;
  if(!miniCtx)miniCtx=miniEl.getContext("2d");
  const cap=document.getElementById("minigoal"),vis=S.mode==="walk"?"":"hidden"; // 戦闘中は 敵の名前やHPに かぶらないよう かくす
  if(miniEl.style)miniEl.style.visibility=vis;
  if(cap&&cap.style)cap.style.visibility=vis;
  const g=miniCtx;if(!g||vis)return;
  const m=MAPS[S.map],W=miniEl.width,H=miniEl.height;
  g.fillStyle="#000";g.fillRect(0,0,W,H);
  const tw=W/m[0].length,th=H/m.length;
  for(let y=0;y<m.length;y++)for(let x=0;x<m[y].length;x++){
    g.fillStyle=MINI_C[m[y][x]]||"#000";
    g.fillRect(x*tw,y*th,Math.ceil(tw),Math.ceil(th));
  }
  g.fillStyle="#f00";
  npcs.forEach(n=>{g.fillRect(n.x*tw-1,n.y*th-1,3,3);});
  g.fillStyle="#ff0";g.fillRect(S.rx*tw-2,S.ry*th-2,4,4);
  const mk=goalMarker();
  if(mk){ // 目的地: 点滅する わ
    const cx=(mk[0]+.5)*tw,cy=(mk[1]+.5)*th,r=5+2*Math.sin((t||0)/180);
    g.lineWidth=3;g.strokeStyle="#000";g.beginPath();g.arc(cx,cy,r,0,7);g.stroke();
    g.lineWidth=1.5;g.strokeStyle="#ff4dff";g.beginPath();g.arc(cx,cy,r,0,7);g.stroke();
    g.fillStyle="#fff";g.fillRect(cx-1,cy-1,3,3);
  }
  const txt="◎ "+goalInfo().text;
  if(cap&&cap.textContent!==txt)cap.textContent=txt;
  g.strokeStyle="#fff";g.lineWidth=1;g.strokeRect(.5,.5,W-1,H-1);
}
// 戦闘中・メニュー表示中の クラス(せまい画面では 十字キーを かくして、コマンドと A/B が 1画面に おさまるようにする)
function syncLayout(){
  const w=document.getElementById("wrap").classList;
  w.toggle("battle",S.mode==="battle"||S.mode==="trans");
  w.toggle("menu",cmdbox.classList.contains("show"));
}
/* メインループ: 滑らか移動補間 */
let lastT=0;
function loop(t){
  if(S){
    let dt=t-lastT;lastT=t;
    if(!(dt>0)||dt>100)dt=16.7;
    const k=1-Math.pow(0.7,dt/16.67);
    S.rx+=(S.x-S.rx)*k;S.ry+=(S.y-S.ry)*k;
    if(Math.abs(S.x-S.rx)<0.02)S.rx=S.x;
    if(Math.abs(S.y-S.ry)<0.02)S.ry=S.y;
    draw(t,dt);drawMini(t);syncLayout();
  }
  requestAnimationFrame(loop);
}

/* ================= 入力 ================= */
function pressA(){
  if(!S||helpOpen)return;
  if(S.mode==="clear")return;
  if(fishState&&S.mode==="walk"){fishPress();return;}
  if(typing||sayCb){advance();return;}
  if(cmdbox.classList.contains("show"))return;
  if(S.mode==="battle")return;
  talk();
}
function pressB(){
  if(!S||helpOpen)return;
  if(fishState){cancelFish();say("つりを やめた。");return;}
  if(S.mode==="battle"&&S.tactic){stopTactic();return;} // 自動戦闘は いつでも 止められる
  if(typing||sayCb){advance();return;}
  if(cmdbox.classList.contains("show")){ // メニュー: もどる・やめる が あれば それを えらぶ
    const back=Array.from(cmdbox.children).find(b=>BACK_LABELS.includes(b.textContent));
    if(back)back.onclick({stopPropagation(){}});
    return;
  }
  if(S.mode==="walk")showStatus();
}
document.getElementById("a-btn").addEventListener("click",e=>{e.preventDefault();pressA();});
document.getElementById("b-btn").addEventListener("click",e=>{e.preventDefault();pressB();});
msgbox.addEventListener("click",()=>{if(typing||sayCb)advance();});
cv.addEventListener("pointerdown",e=>{e.preventDefault();if(typing||sayCb)advance();});
const DIRS={up:"up",down:"down",left:"left",right:"right"};
let holdTimer=null,holdId=null;
// 十字キーの 長おし。戦闘で キーが かくれると ボタンに pointerup が 届かないので、画面全体でも 受けて 止める
function stopHold(){clearInterval(holdTimer);holdTimer=null;holdId=null;}
function startHold(d,id){
  stopHold();tryMove(d);holdId=id;
  holdTimer=setInterval(()=>{if(!S||S.mode!=="walk"||helpOpen){stopHold();return;}tryMove(d);},175);
}
["pointerup","pointercancel"].forEach(ev=>window.addEventListener(ev,e=>{if(e.pointerId===holdId)stopHold();}));
window.addEventListener("blur",stopHold);
document.querySelectorAll("#dpad button").forEach(b=>{
  const d=b.dataset.dir;
  b.addEventListener("pointerdown",e=>{e.preventDefault();ac();startHold(d,e.pointerId);});
  ["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,stopHold));
});
window.addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return; // ブラウザの ショートカットは そのまま
  const k=e.key;
  if(helpOpen){if(k==="Escape"||k==="x"||k==="X")setHelp(false);return;}
  if(!S||S.mode==="title"||S.mode==="clear")return; // タイトルと クリア画面のボタンは Enterキーでも おせるようにする
  if(e.repeat&&!(typing||sayCb)&&!/^(Arrow|[wasdWASD]$)/.test(k)){e.preventDefault();return;} // おしっぱなしで 買い物や つりが くりかえさない(会話おくりと 移動は 可)
  if(k==="ArrowUp"||k==="w"||k==="W"){e.preventDefault();ac();tryMove("up");}
  else if(k==="ArrowDown"||k==="s"||k==="S"){e.preventDefault();ac();tryMove("down");}
  else if(k==="ArrowLeft"||k==="a"||k==="A"){e.preventDefault();ac();tryMove("left");}
  else if(k==="ArrowRight"||k==="d"||k==="D"){e.preventDefault();ac();tryMove("right");}
  else if(k==="z"||k==="Z"||k===" "||k==="Enter"){e.preventDefault();pressA();}
  else if(k==="x"||k==="X"||k==="Escape"){e.preventDefault();pressB();}
  else if(k==="m"||k==="M"){toggleMini();}
  else if(k>="1"&&k<="9"&&cmdbox.classList.contains("show")){const b=cmdbox.children[+k-1];if(b){e.preventDefault();b.click();}}
});
document.getElementById("btn-bgm").onclick=()=>{
  bgmOn=!bgmOn;try{localStorage.setItem("dq_bgm",bgmOn?"on":"off");}catch(e){}
  refreshBgmBtn();if(!bgmOn)stopBgm();
  else{if(S&&S.mode==="walk")playBgm(mapBgm());else if(S&&S.mode==="battle")playBgm(B&&B.boss?"boss":"battle");}
};
document.getElementById("btn-vol").onclick=cycleVol;
document.getElementById("btn-map").onclick=()=>{ac();toggleMini();};
function setHelp(on){if(on&&fishState){cancelFish();say("つりを やめた。");}helpOpen=on;document.getElementById("help").classList.toggle("hidden",!on);}
document.getElementById("btn-help").onclick=()=>setHelp(true);
document.getElementById("btn-help-close").onclick=()=>setHelp(false);

/* ================= 開始 ================= */
function startPlay(){
  cancelFish();
  overlay.classList.add("hidden");
  setupNPCs();updateStatus();
  playBgm(mapBgm());
  say("ゆうしゃ よみがえる！\nまずは 左上の まちで 王様に 会おう。");
}
/* ---- タイトル / セーブスロット ---- */
const TITLE_HTML=overlay.innerHTML;
const MAPNAME={field:"フィールド",town:"まち",dungeon:"魔王城",cave:"ほこら",volcano:"かざん",ice:"こおり",tower:"とう",temple:"しんでん"};
function slotSummary(o){
  if(!o)return "― からっぽ ―";
  return "Lv"+o.lv+" "+(MAPNAME[o.map]||"")+" "+Math.floor((o.ptime||0)/60000)+"分"+(o.ng?" ★":"")+(o.flag&&o.flag.dragon?" 🐉":"");
}
function startNewIn(i){ac();se("lvl");setSlot(i);newGame();S.mode="walk";startPlay();save();}
function loadFrom(i){
  ac();
  if(load(i)){S.mode="walk";startPlay();say("おかえり！ぼうけんを つづけよう。(Lv"+S.lv+")");return true;}
  say("そのスロットには きろくが ない！");return false;
}
/* ---- きろくの ひっこし(ほかの スマホや パソコンへ) ---- */
const MOVE_HEAD="DQ1:";
function saveToCode(o){return MOVE_HEAD+btoa(encodeURIComponent(JSON.stringify(o)).replace(/%([0-9A-F]{2})/g,(m,h)=>String.fromCharCode(parseInt(h,16))));}
function codeToSave(code){ // こわれた・まちがった コードは null
  try{
    const c=String(code).replace(/\s/g,"");if(!c.startsWith(MOVE_HEAD))return null;
    const o=JSON.parse(decodeURIComponent(Array.from(atob(c.slice(MOVE_HEAD.length)),ch=>"%"+ch.charCodeAt(0).toString(16).padStart(2,"0")).join("")));
    return validSave(o)?o:null;
  }catch(e){return null;}
}
function validSave(o){
  const num=v=>typeof v==="number"&&isFinite(v)&&v>=0,int=v=>num(v)&&Math.floor(v)===v,has=(t,k)=>Object.prototype.hasOwnProperty.call(t,k);
  const obj=v=>!!v&&typeof v==="object"&&!Array.isArray(v),opt=(v,f)=>v==null||f(v);
  if(!obj(o)||!int(o.lv)||o.lv<1||!["hp","maxhp","mp","maxmp","atk","def","exp","gold","herb"].every(k=>num(o[k]))||o.maxhp<1||o.hp<1)return false;
  if(!["kills","steps","mwater","bank","ptime","antidote","luck","rested"].every(k=>opt(o[k],num)))return false;
  if(!int(o.wi)||!WEAPONS[o.wi]||!int(o.ai)||!ARMORS[o.ai])return false;
  if(typeof o.map!=="string"||!has(MAPS,o.map)||!int(o.x)||!int(o.y)||!MAPS[o.map][o.y]||!MAPS[o.map][o.y][o.x])return false;
  if(!["up","down","left","right"].includes(o.dir)||!opt(o.tactic,t=>t==="gangan"||t==="inochi"))return false;
  if(!obj(o.flag)||!obj(o.flag.chest))return false;
  if(!opt(o.fish,f=>obj(f)&&num(f.n)&&num(f.rare)))return false;
  if(!opt(o.dex,d=>obj(d)&&Object.values(d).every(e=>obj(e)&&num(e.s)&&num(e.k))))return false;
  if(!opt(o.quests,q=>obj(q)&&Object.values(q).every(e=>obj(e)&&num(e.st)&&num(e.base))))return false;
  return opt(o.party,p=>Array.isArray(p)&&p.length<=MAXPARTY&&p.every(a=>obj(a)&&typeof a.id==="string"&&has(ALLY,a.id)&&["hp","mp","maxhp","maxmp"].every(k=>num(a[k]))&&["w","a"].every(k=>opt(a[k],v=>int(v)&&v<GEAR_W.length))));
}
function showMove(note){
  const data=[0,1,2].map(readSlot);
  overlay.innerHTML="<div class='sub'>— きろくの ひっこし —</div><p id='mv-note'>うつしたい きろくを おすと コードが でる。<br>もう一方の スマホで はりつけて「よみこむ」</p>"+
    "<div class='slotrow'>"+data.map((o,i)=>"<button class='slot' id='mv"+i+"'"+(o?"":" disabled")+">"+(i+1)+". "+(o?"Lv"+o.lv:"―")+"</button>").join("")+"</div>"+
    "<textarea id='mv-code' rows='3' spellcheck='false' autocapitalize='off' autocomplete='off' placeholder='ここに コードを はりつける' aria-label='ひっこしコード'></textarea>"+
    "<button id='mv-load'>📥 よみこむ</button><button id='mv-back'>◀ もどる</button>";
  const box=document.getElementById("mv-code"),msg=t=>{document.getElementById("mv-note").textContent=t;};
  if(note)msg(note);
  data.forEach((o,i)=>{if(o)document.getElementById("mv"+i).onclick=()=>{
    ac();se("talk");box.value=saveToCode(o);
    const hand=()=>{msg((i+1)+"番の コードを だした。下の 文字を ぜんぶ コピーしてね");if(box.select)box.select();};
    try{navigator.clipboard.writeText(box.value).then(()=>msg((i+1)+"番の コードを コピーした！ メールなどで もう一方へ おくってね"),hand);}catch(e){hand();}
  };});
  document.getElementById("mv-load").onclick=()=>{
    ac();const o=codeToSave(box.value||"");
    if(!o){se("lose");msg(box.value?"コードが ちがうか、とちゅうで きれている":"さきに コードを はりつけてね");return;}
    se("talk");showMoveTo(o);
  };
  document.getElementById("mv-back").onclick=()=>{se("talk");showSlots("load");};
}
function showMoveTo(o){ // どの スロットに いれるか(うわがきは 2回 おす)
  overlay.innerHTML="<div class='sub'>— きろくの ひっこし —</div><p>"+slotSummary(o)+"<br>どこに いれる？</p>"+
    [0,1,2].map(i=>"<div class='slotrow'><button class='slot' id='to"+i+"'>"+(i+1)+". "+slotSummary(readSlot(i))+"</button></div>").join("")+"<button id='to-back'>◀ もどる</button>";
  [0,1,2].forEach(i=>{const b=document.getElementById("to"+i);let armed=!readSlot(i);b.onclick=()=>{
    if(!armed){armed=true;se("talk");b.textContent="⚠ うわがき する？ もういちど おす";return;}
    try{localStorage.setItem(slotKey(i),JSON.stringify(o));}catch(e){se("lose");showMove("この ブラウザには ほぞん できなかった");return;}
    se("win");showSlots("load");
  };});
  document.getElementById("to-back").onclick=()=>{se("talk");showMove();};
}
function bindTitle(){
  document.getElementById("btn-new").onclick=()=>{ac();se("talk");showSlots("new");};
  document.getElementById("btn-load").onclick=()=>{ac();se("talk");showSlots("load");};
}
function showSlots(mode){
  let h="<div class='sub'>— "+(mode==="new"?"はじめから":"つづきから")+" —</div><p>きろくを えらんでね</p>";
  const data=[0,1,2].map(readSlot);
  data.forEach((o,i)=>{
    h+="<div class='slotrow'><button class='slot' id='slot"+i+"'"+(mode==="load"&&!o?" disabled":"")+">"+(i+1)+". "+slotSummary(o)+"</button>"+(o?"<button class='slotdel' id='del"+i+"' title='けす'>🗑</button>":"")+"</div>";
  });
  const back="<button id='slot-back'"+(mode==="load"?" class='slot'":"")+">◀ もどる</button>";
  h+=mode==="load"?"<div class='slotrow'><button class='slot' id='slot-move'>📦 ひっこし</button>"+back+"</div>":back;
  overlay.innerHTML=h;
  data.forEach((o,i)=>{
    const b=document.getElementById("slot"+i);let armed=false;
    b.onclick=()=>{
      if(mode==="load"){if(o)loadFrom(i);return;}
      if(o&&!armed){armed=true;se("talk");b.textContent="⚠ うわがき する？ もういちど おす";return;}
      startNewIn(i);
    };
    const d=document.getElementById("del"+i);
    if(d){let da=false;d.onclick=()=>{
      if(!da){da=true;se("talk");d.textContent="⚠";b.textContent="ほんとうに けす？ 🗑を もういちど";return;}
      try{localStorage.removeItem(slotKey(i));}catch(e){}
      se("lose");showSlots(mode);};}
  });
  if(mode==="load")document.getElementById("slot-move").onclick=()=>{ac();se("talk");showMove();};
  document.getElementById("slot-back").onclick=()=>{se("talk");overlay.innerHTML=TITLE_HTML;bindTitle();};
}
bindTitle();
refreshBgmBtn();refreshVolBtn();
newGame();S.mode="title"; // タイトル中は 操作を うけつけない(うら で 歩くと セーブを上書きしてしまう)
requestAnimationFrame(loop);
updateStatus();
