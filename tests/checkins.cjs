'use strict';
const assert=require('node:assert/strict');
const {example,validateArchive,blank,units,afterLogged,dateId,reviewState,recordDay,makeUp,reverseMakeUp,reminderPlan,dueChecks,verifyReviewBalance,validate,rakats,sum,plus}=require('../app/src/main/assets/model.js');
let tests=0;
const eq=(a,b)=>{assert.deepEqual(a,b);tests++},invalid=fn=>{assert.throws(fn);tests++};
const date='2026-12-21',now=Date.parse(date+'T08:00:00Z');
for(let i=0;i<6;i++){
 let db=blank();
 const mark=choice=>recordDay(db,date,i,choice,{checked:['fajrBefore']},now,15);
 eq(reviewState(db,date,i),'unlogged');
 mark('later');eq(db.balance,null);eq(db.qaza.length,0);
 eq(dueChecks(db,date,null,now).length,0);
 eq(dueChecks(db,date,null,now+900000),[i]);
 mark('offered');eq(db.balance,null);eq(db.logs[date][i],true);
 mark('missed');mark('missed');
 eq(db.balance[i],1);eq(sum(db.balance),1);eq(rakats(db.balance),units[i]);
 eq(db.logs[date].checked,['fajrBefore']);
 invalid(()=>verifyReviewBalance(db,[0,0,0,0,0,0]));
 mark('offered');eq(sum(db.balance),0);eq(db.qaza.length,0);
 mark('missed');
 db=validate(JSON.parse(JSON.stringify(db)));
 makeUp(db,i,plus(date,1),date);
 eq(sum(db.balance),0);eq(db.qaza.length,1);eq(reviewState(db,date,i),'madeUp');
 invalid(()=>makeUp(db,i,date,date));invalid(()=>mark('offered'));
 const id=db.qaza[0].id;
 reverseMakeUp(db,id,now);reverseMakeUp(db,id,now);
 eq(sum(db.balance),1);eq(db.qaza.length,0);eq(reviewState(db,date,i),'missed');
 mark('later');eq(sum(db.balance),0);
 validate(db);
}
const d=blank();d.balance=[2000,1589,1800,1000,1700,1700];
recordDay(d,date,1,'missed',{},now);
eq(sum(d.balance),9790);eq(rakats(d.balance),32460);
recordDay(d,plus(date,-1),1,'missed',{},now);
makeUp(d,1,date);eq(d.qaza[0].forDay,plus(date,-1));
makeUp(d,1,date);eq(d.qaza[1].forDay,date);
eq(sum(d.balance),9789);eq(rakats(d.balance),32456);
const test=blank(),times=[1,2,3,4,5,5].map(n=>now+n*3600000);
const plan=()=>reminderPlan(test,now,{[date]:now+7200000},{[date]:times});
eq(plan().length,5);
recordDay(test,date,0,'offered',{},now);eq(plan().includes(times[0]),false);
recordDay(test,date,1,'later',{},now);eq(plan().includes(now+1800000),true);
eq(test.balance,null);
recordDay(test,date,1,'missed',{},now);eq(plan().includes(now+1800000),false);eq(plan().includes(now+3600000),true);
makeUp(test,1,date);eq(plan().includes(now+3600000),false);
eq(reviewState(test,date,1),'madeUp');eq(test.logs[date][1],false);
eq(dueChecks(test,date,times,now+10*3600000),[2,3,4,5]);
const archive=()=>example(date);
eq(validateArchive(archive()).items.length,12);
eq(validateArchive(d).qaza.length,2);
for(const change of [
 x=>x.items.push(x.items[0]),x=>x.items[0].project='missing',
 x=>x.items[0].time='25:61',x=>x.items[0].states[date]='unknown',
 x=>x.items[0].date='2026-02-31',x=>x.logs[date]={additional:[-2]},
 x=>x.projects[0].color=5,x=>x.balance=['3',0,0,0,0,0],
 x=>x.alerts={clock:'30:00'},x=>x.goal={target:200,start:date,end:'tomorrow'}
]){const a=archive();change(a);invalid(()=>validateArchive(a))}
const {recordLater}=require('../app/src/main/assets/model.js');
const travel={kind:'within',date,reason:'travel',time:'13:30'},sleep={...travel,kind:'after',time:'08:05',reason:'sleep'};
const record=blank();record.balance=[3,0,0,0,0,0];
recordLater(record,date,1,{},travel,now);
eq(reviewState(record,date,1),'offered');eq(record.qaza.length,0);
recordLater(record,date,0,{},sleep,now);
eq(record.balance[0],3);eq(record.qaza.length,1);eq(record.qaza[0].forDay,date);
recordLater(record,date,0,{}, {...sleep,time:'08:25'},now);
eq(record.qaza.length,1);eq(validateArchive(record).logs[date].timing[0].time,'08:25');
for(const invalidData of [{time:'25:30'},{kind:'unknown'},{reason:'invalid'},{date:'2026-12-20'},{date:'2026-12-28'}])
 invalid(()=>recordLater(record,date,1,{}, {...travel,...invalidData},now));
for(const alerts of [{suhoor:[5,5]},{iftar:[181]},{solar:[1]},{solar:[8]},{checks:3},{suhoor:[0]}])invalid(()=>validateArchive({...blank(),alerts}));
const bad=JSON.parse(JSON.stringify(record));bad.qaza[0].day='2026-12-25';invalid(()=>validateArchive(bad));
reverseMakeUp(record,record.qaza[0].id,now);eq(record.balance[0],4);eq(record.logs[date].timing[0],undefined);
recordLater(record,date,0,{},sleep,now);eq(record.balance[0],3);
recordDay(record,date,1,'offered',{},now);eq(validateArchive(record).logs[date].timing[1],undefined);
console.log(tests+' review, reminder, late-entry, Qaza and restore checks passed.');
