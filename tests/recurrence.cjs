'use strict';
const assert=require('node:assert/strict');
const {applies,monthlyWeekRule,validRepeat,repeatDates,plus,blank,newItem,onDate,validateArchive}=require('../app/src/main/assets/model.js');
const t=newItem('Seminar','Seminar','','2023-01-01','09:00');
t.remind=true;
const db={...blank(),items:[t]};
let checks=0;
for(let y=2023;y<=2028;y++)for(let m=1;m<=12;m++){
 const dates=Array.from({length:new Date(y,m,0).getDate()},(_,i)=>plus(y+'-'+String(m).padStart(2,'0')+'-01',i));
 const verify=(rule,expected)=>{
  t.repeat=[rule];assert(validRepeat(rule));assert.deepEqual(dates.filter(s=>applies(t,s)),expected);checks++;
 };
 for(let wd=0;wd<7;wd++){
  const group=dates.filter(s=>new Date(s+'T12:00:00').getDay()===wd);
  for(let n=1;n<=4;n++)verify(monthlyWeekRule(wd,n),[group[n-1]]);
  verify(monthlyWeekRule(wd,'L'),[group.at(-1)]);
 }
 for(let d=1;d<=31;d++)verify('day'+d,dates.slice(d-1,d));
 verify('monthEnd',[dates.at(-1)]);
}
t.repeat=['last','m4w0','day28','monthEnd'];
assert.equal(onDate(db,'all','2027-02-28').length,1);
t.repeat=['day31'];assert.deepEqual(repeatDates(t,'2024-01-31'),['2024-01-31','2024-03-31','2024-05-31']);
t.until='2024-03-30';assert.deepEqual(repeatDates(t,'2024-02-01'),[]);
t.until='2024-03-31';assert.deepEqual(repeatDates(t,'2024-02-01'),['2024-03-31']);
validateArchive(JSON.parse(JSON.stringify(db)));
for(const invalid of ['day0','day32','day03','m5w6','mLw7','anything',null]){
 t.repeat=[invalid];assert.throws(()=>validateArchive(db));
}
t.repeat=['second','last','day20'];validateArchive(db);
t.time='';assert.throws(()=>validateArchive(db));
console.log(checks+' monthly combinations, overlap, boundaries, older rules and invalid imports passed in '+process.env.TZ);
