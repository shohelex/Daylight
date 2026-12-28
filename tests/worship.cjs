const assert=require('node:assert/strict');
const a=require('../app/src/main/assets/adhan.js');
const {routine,sunnahRows,extras,placeFor,timesFor,zoneDate}=require('../app/src/main/assets/prayers.js');
let n=0;
function eq(x,y){assert.deepEqual(x,y);n++}
function test(value){assert(value);n++}
eq(extras(),{sunnah:0,nafl:0});
for(const [friday,n] of [[false,12],[true,14]])eq(extras({checked:sunnahRows(friday).map(x=>x[0])}),{sunnah:n,nafl:0});
eq(extras({checked:['duha','fajrBefore','fajrBefore','dhuhrBefore'],additional:[2,4]}),{sunnah:6,nafl:8});
eq(extras({sunnah:2,nawafil:4}),{sunnah:2,nafl:4});
const instant=new Date('2026-12-19T03:00:00Z');
function at(mode,asr='hanafi',date=instant){
 const setting={mode,asr,method:'Karachi'};
 return timesFor(setting,placeFor(setting),date,a);
}
const d=at('Dhaka'),l=at('London');
eq(d.local,'2026-12-19');
eq(d.values[0].toISOString(),'2026-12-18T23:14:00.000Z');
eq(d.suhoor,d.times[0]);eq(d.iftar,d.times[4]);
eq(d.next,'Dhuhr');eq(l.next,'Fajr');
test(d.iftar!==l.iftar);
test(d.values[3]>at('Dhaka','standard').values[3]);
eq(at('Dhaka','hanafi',new Date('2026-12-19T17:20:00Z')).next,'Fajr tomorrow');
eq(zoneDate('America/New_York',instant),'2026-12-18');
eq(zoneDate('Asia/Dhaka',instant),'2026-12-19');
eq(placeFor({mode:'auto'},{status:'unavailable'}),null);
eq(placeFor({mode:'auto'},{status:'denied'}),null);
eq(placeFor({mode:'auto'},{status:'ok',lat:2,lon:3}).lat,2);
for(const city of ['Dhaka','Chattogram','London','Makkah','New York','Sydney']){
 for(const time of ['2026-03-08','2026-03-29','2026-10-25','2026-11-01']){
  const t=at(city,'standard',new Date(time+'T12:00:00Z'));
  test(t.values.every((x,i)=>!i||x>t.values[i-1]));
 }
}
assert.throws(()=>timesFor({method:'Karachi'},{lat:91,lon:20,zone:'Asia/Dhaka'},instant,a));n++;
console.log(n+' worship and time checks passed. Times are library regression fixtures, not mosque-certified schedules.');
