'use strict';
// Friday: Jumu’ah in place of Dhuhr, what a missed one becomes, and how records are counted.
const assert=require('node:assert/strict'),m=require('../app/src/main/assets/model.js'),{dailyStats,sunnahRows,editPrayer}=require('../app/src/main/assets/prayers.js');
const fri='2026-12-25',sat='2026-12-26',now=Date.parse('2026-12-25T15:00:00Z'),J='Jumu’ah';
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++},bad=f=>{assert.throws(f);checks++};
const fresh=()=>({...m.blank(),balance:[0,0,0,0,0,0]});
let d=fresh();
eq(m.prayerOn(d,fri,1),{name:J,units:2,jumuah:true});eq(m.prayerOn(d,sat,1),{name:'Dhuhr',units:4,jumuah:false});eq(m.prayerOn(d,fri,2).name,'Asr');
// Jumu’ah counts 2 rakats.
m.recordDay(d,fri,1,'offered',{jumuah:true,at:{1:'masjid'}},now);
eq(m.isJumuah(d.logs[fri]),true);eq(dailyStats(d.logs[fri],m.units).main,2);eq(m.rakatsOf(d.logs[fri],1),2);m.validateArchive(structuredClone(d));checks++;
// Dhuhr instead counts 4, and the Friday mark goes.
m.recordDay(d,fri,1,'offered',{jumuah:undefined},now);
eq('jumuah' in d.logs[fri],false);eq(dailyStats(d.logs[fri],m.units).main,4);eq(m.prayerOn(d,fri,1).name,'Dhuhr');
// A missed Friday adds one Dhuhr of 4 rakats, never a Jumu’ah.
m.recordDay(d,fri,1,'missed',{jumuah:true},now);
eq(d.balance,[0,1,0,0,0,0]);eq(m.rakats(d.balance),4);eq('jumuah' in d.logs[fri],false);eq(m.prayerOn(d,fri,1).name,'Dhuhr');
m.makeUp(d,1,sat,fri);eq(d.balance[1],0);eq(m.prayerOn(d,fri,1).name,'Dhuhr');m.validateArchive(structuredClone(d));checks++;
// Fridays saved by an earlier version stay as they were.
d=fresh();d.logs[fri]={0:true,1:true};eq(m.prayerOn(d,fri,1),{name:'Dhuhr',units:4,jumuah:false});eq(dailyStats(d.logs[fri],m.units).main,6);
// Records that cannot be true are refused in a backup.
for(const log of [{1:false,jumuah:true},{jumuah:true},{1:true,jumuah:false}])bad(()=>m.validateArchive({...fresh(),logs:{[fri]:log}}));
bad(()=>m.validateArchive({...fresh(),logs:{[sat]:{1:true,jumuah:true}}}));
for(const n of [-1,181,1.5,'60',null])bad(()=>m.validate({...fresh(),jumuah:n}));
m.validate({...fresh(),jumuah:75});checks++;
// Sunnah: 12 rakats on most days, 14 with Jumu’ah.
const total=rows=>rows.reduce((n,r)=>n+r[2],0);
eq(total(sunnahRows(false)),12);eq(total(sunnahRows(true)),14);
eq(editPrayer({checked:['jumuahBefore','duha']},1,true,['dhuhrAfter']).checked,['duha','dhuhrAfter']);
eq([0,1,2,3,4].map(m.qulsTimes),[3,1,1,3,1]);
m.validateArchive({...fresh(),logs:{[fri]:{0:true,adhkar:{0:['kursi','tasbih','ainni','quls']}}}});checks++;
console.log(checks+' Friday checks passed.');
