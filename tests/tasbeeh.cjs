'use strict';
// Record rules for the tasbeeh, and a check of every built-in text against its cited narration.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const assets=path.resolve(__dirname,'../app/src/main/assets');
const m=require('../app/src/main/assets/model.js');
let n=0;
const eq=(a,b,why)=>{assert.deepEqual(a,b,why);n++},bad=(f,why)=>{assert.throws(f,undefined,why);n++};
const d=m.blank();
// Counting 100 and resetting adds 100 to the total, and starts again from 0.
for(let i=0;i<100;i++)m.countDhikr(d,'durood',1,'2026-12-24T21:40');
eq(d.dhikr.now.durood,['2026-12-24T21:40',100]);eq(m.dhikrTotals(d,['durood'],'2026-12-24').total,0);
eq(m.saveDhikr(d,'durood'),100);eq(d.dhikr.now,{});eq(d.dhikr.log.durood,[['2026-12-24T21:40',100]]);
for(let i=0;i<57;i++)m.countDhikr(d,'durood',1,'2026-12-25T06:10');
for(let i=0;i<33;i++)m.countDhikr(d,'subhanallah',1,'2026-12-25T06:12');
eq(m.saveDhikr(d,'durood'),57);
eq(m.dhikrTotals(d,['durood'],'2026-12-25'),{today:57,week:157,month:157,total:157,times:2});
eq(d.dhikr.now.subhanallah[1],33,'another counter is untouched');
eq(m.saveDhikr(d,'durood'),0,'an empty counter adds nothing');eq(d.dhikr.log.durood.length,2);
// Undo gives the count back once, and keeps anything counted since.
m.countDhikr(d,'durood',1,'2026-12-25T06:20');m.returnDhikr(d,'durood');
eq(d.dhikr.now.durood[1],58);eq(d.dhikr.log.durood,[['2026-12-24T21:40',100]]);
m.saveDhikr(d,'durood');
// Taking one off stops at 0 and never reaches the log.
m.countDhikr(d,'hawqala',1,'2026-12-25T07:00');for(let i=0;i<3;i++)m.countDhikr(d,'hawqala',-1,'2026-12-25T07:00');
eq(d.dhikr.now.hawqala,undefined);eq(d.dhikr.log.hawqala,undefined);
// Periods: 7 days include today. Older entries always stay in the total.
m.countDhikr(d,'old',5,'2025-01-01T10:00');m.saveDhikr(d,'old');
for(const [day,c] of [['2026-12-18',1],['2026-12-19',2],['2026-11-30',4]])d.dhikr.log.old.push([day,c]);
eq(m.dhikrTotals(d,['old'],'2026-12-25'),{today:0,week:2,month:3,total:12,times:4});
// Only an exact match is deleted.
bad(()=>m.dropDhikr(d,'old',0,'2025-01-01T10:00',6));bad(()=>m.dropDhikr(d,'none',0,'2025-01-01',1));
m.dropDhikr(d,'old',0,'2025-01-01T10:00',5);eq(m.dhikrTotals(d,['old'],'2026-12-25').total,7);
// Backups: valid records survive a round trip and damaged ones are refused.
const own={id:'mine-1',name:'Ya Lateef',ar:'يا لطيف',note:''};d.dhikr.own.push(own);d.dhikr.goals['mine-1']=129;
const copy=()=>JSON.parse(JSON.stringify(d));
eq(m.validateArchive(copy()),d);eq(m.validate(m.blank()).dhikr,undefined,'older records need no tasbeeh data');
for(const [why,spoil] of Object.entries({
 'text count':x=>x.log.durood[0][1]='100','zero':x=>x.log.durood[0][1]=0,'negative':x=>x.now.subhanallah[1]=-1,'too large':x=>x.log.durood[0][1]=1000000,
 'bad date':x=>x.log.durood[0][0]='2026-02-30T10:00','bad time':x=>x.log.durood[0][0]='2026-02-20T25:00','extra field':x=>x.log.durood[0].push(1),
 'empty log':x=>x.log.durood=[],'list as log':x=>x.log=[],'no name':x=>x.own[0].name=' ','two alike':x=>x.own.push(x.own[0]),
 'script id':x=>x.own[0].id='a"><b','bad target':x=>x.goals.durood=1.5,'missing part':x=>delete x.hidden})){
 const c=copy();spoil(c.dhikr);bad(()=>m.validateArchive(c),why)
}
// Sources. Every Arabic text must appear in one of the narrations it links to.
const box={window:{},document:{addEventListener(){}},db:m.blank()};box.window.addEventListener=()=>{};vm.createContext(box);
const load=f=>vm.runInContext(fs.readFileSync(path.join(assets,f),'utf8').replace(/^'use strict';/,''),box);
load('words.js');load('model.js');load('catalog.js');load('volumes.js');load('tasbeeh.js');
const get=s=>vm.runInContext(s,box),volumes=get('volumeData'),plain=s=>s.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640\u200e\u200f،."‏]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/\s+/g,' ').trim();
const passage=ref=>{const [k,i]=ref.split('|'),q=k[0]==='q',part=q?k:k+'_'+Math.floor((i-1)/100);
 return JSON.parse(zlib.gunzipSync(Buffer.from(volumes[part],'base64')))[q?i-1:(i-1)%100]};
const list=get('builtIn'),after=['subhanallah','alhamdulillah','allahuakbar'];
eq(new Set(list.map(x=>x.id)).size,list.length);
for(const x of list){
 const rows=x.refs.map(passage);assert(rows.every(Boolean),x.id);
 if(x.ar&&!after.includes(x.id)){assert(rows.some(r=>plain(r[3]).includes(plain(x.ar))),x.id+' wording');n++}
}
const said=(id,words)=>{const x=list.find(y=>y.id===id);assert(x.refs.some(r=>words.test(passage(r)[2].replace(/\s+/g,' '))),id+' count');n++;return x.goal};
eq(said('subhanallah',/Glory be to Allah" thirty-three times/),33);eq(said('alhamdulillah',/Praise be to Allah" thirty-three times/),33);
eq(said('allahuakbar',/Allah is most Great" thirty-four times/),34);eq(said('istighfar',/seek forgiveness from Allah a hundred times a day/),100);
eq(said('bihamdihi',/one hundred times a day/),100);eq(said('tahlil',/one hundred times/),100);
eq(said('bismillah',/three times/i),3);eq(said('quls',/three times/i),3);said('durood',/blesses me once, Allah would bless him ten times/);
console.log(n+' tasbeeh record and source checks passed.');
