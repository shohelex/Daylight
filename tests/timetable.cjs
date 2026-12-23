'use strict';
const assert=require('node:assert/strict');
const lib=require('../app/src/main/assets/adhan.js');
const {prayerDay,placeFor,dayWindows,nightParts,livePrayerDay,prayerCountdown,shiftPrayerDate,timesFor}=require('../app/src/main/assets/prayers.js');
const {blank,validateArchive}=require('../app/src/main/assets/model.js');
let checks=0;
function eq(a,b){assert.deepEqual(a,b);checks++}
const sample=(iso,mode='Dhaka',method='Karachi')=>{
 const settings={mode,method,asr:'hanafi'};
 return prayerDay(settings,placeFor(settings),iso,lib)
};
const d=sample('2026-12-19'),prior=sample('2026-12-18'),next=sample('2026-12-20');
const at=t=>livePrayerDay(d,prior,next,+t);
const m=60000;
eq(shiftPrayerDate('2028-03-01',-1),'2028-02-29');
eq(shiftPrayerDate('2026-12-31',1),'2027-01-01');
eq(prayerCountdown(4000,3001),'00:00:01');eq(prayerCountdown(4000,4000),'00:00:00');eq(prayerCountdown(4000,4100),'00:00:00');
eq(prayerCountdown(25*60*m,0),'25:00:00');
eq(at(d.values[0]-1).fajr.at,+d.values[0]);eq(at(d.values[0]).fajr.at,+next.values[0]);
eq(at(d.values[0]).activeFajr,true);eq(at(d.sunrise).activeFajr,false);
eq(at(d.values[4]-1).iftar.at,+d.values[4]);eq(at(d.values[4]).iftar.at,+next.values[4]);
eq(at(d.values[5]).next.at,+next.values[0]);eq(at(d.values[5]).next.name,'Fajr');
eq(dayWindows(d).duha,{from:+d.sunrise+20*m,to:+d.zenith-10*m});
eq(dayWindows(d,{rise:15,noon:7,set:21}).duha,{from:+d.sunrise+15*m,to:+d.zenith-7*m});
for(const w of dayWindows(d).avoid){
 eq(at(w.from-1).caution,undefined);eq(at(w.from).caution.label,w.label);
 eq(at(w.to-1).caution.label,w.label);eq(at(w.to).caution,undefined)
}
eq(at(+d.sunrise+20*m).activeDuha,true);eq(at(+d.zenith-10*m).activeDuha,false);
eq(at(d.sunset).night.end,+next.values[0]);eq(at(d.values[0]-1).night.start,+prior.sunset);
eq(at(d.values[0]-1).inThird,true);eq(at(d.values[0]).inThird,false);
eq(nightParts(0,12*60*m),{start:0,end:12*60*m,mid:6*60*m,third:8*60*m});
eq(nightParts(NaN,+d.values[0]),null);eq(nightParts(2,1),null);
eq(livePrayerDay(d,null,null,+d.values[5]).next,undefined);
for(const method of ['Karachi','MuslimWorldLeague','Egyptian','NorthAmerica','Dubai','Singapore','UmmAlQura','MoonsightingCommittee']){
 const row=sample('2026-12-19','Dhaka',method);
 eq(+row.sunset<=+row.values[4],true);eq(dayWindows(row).avoid[1].to,+row.values[2]);
 eq(row.zenith<=row.values[2],true);
}
const dubai=sample('2026-12-19','Dubai','Dubai');
eq(dubai.values[4]-dubai.sunset,3*m);eq(at(d.values[0]).next.name,'Dhuhr');
eq(dubai.sunrise-dubai.values[1],3*m);
for(const [city,iso] of [['London','2026-03-28'],['London','2026-10-24'],['New York','2026-03-07'],['New York','2026-10-31'],['Sydney','2026-04-04']]){
 const day=sample(iso,city),tomorrow=sample(shiftPrayerDate(iso,1),city),before=sample(shiftPrayerDate(iso,-1),city);
 const live=livePrayerDay(day,before,tomorrow,+day.values[5]+1);
 eq(live.fajr.at,+tomorrow.values[0]);eq(live.iftar.at,+tomorrow.values[4]);
 eq(live.night.third,Math.round((+day.sunset+(tomorrow.values[0]-day.sunset)*2/3)/m)*m)
}
assert.throws(()=>prayerDay({method:'Karachi'},{lat:89,lon:10,zone:'Europe/Oslo'},'2026-06-21',lib));checks++;
const db=blank();db.prayerMargins={rise:21,noon:7,set:30};eq(validateArchive(JSON.parse(JSON.stringify(db))).prayerMargins,db.prayerMargins);
for(const n of [0,-1,91,1.5,'7',null]){db.prayerMargins.set=n;assert.throws(()=>validateArchive(db));checks++}
console.log(checks+' timetable checks passed in '+process.env.TZ);
