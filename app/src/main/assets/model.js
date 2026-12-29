'use strict';
if(typeof module!=='undefined')Object.assign(globalThis,require('./words.js'));
const pad=n=>String(n).padStart(2,'0');
function key(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
const today=()=>key(new Date());
const date=s=>new Date(s+'T12:00:00');
function plus(s,n){let d=date(s);d.setDate(d.getDate()+n);return key(d)}
function month(s,n){let d=date(s),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);let last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));return key(d)}
const diff=(a,b)=>Math.round((date(b)-date(a))/86400000);
const weekStart=s=>plus(s,-((date(s).getDay()+6)%7));
const monthStart=s=>s.slice(0,8)+'01';
const range=(s,n)=>Array.from({length:n},(_,i)=>plus(s,i));
const prayers=[tr('Fajr'),tr('Dhuhr'),tr('Asr'),tr('Maghrib'),tr('Isha'),tr('Witr')];
const units=[2,4,4,3,4,3];
const sum=a=>a.reduce((total,n)=>total+n,0);
const rakats=a=>sum(a.map((n,i)=>n*units[i]));
// On Friday, Jumu’ah takes the place of Dhuhr: 2 rakats in jamaat. A missed Jumu’ah is prayed
// as Dhuhr, so Qaza always holds Dhuhr with 4 rakats.
const isFriday=day=>date(day).getDay()===5;
const isJumuah=(log,i=1)=>i===1&&log?.jumuah===true&&log[1]===true;
const rakatsOf=(log,i)=>isJumuah(log,i)?2:units[i];
// A Friday expects Jumu’ah until something else is recorded.
function prayerOn(data,day,i){
 const jumuah=i===1&&isFriday(day)&&(isJumuah(data.logs[day])||['unlogged','later'].includes(reviewState(data,day,1)));
 return {name:jumuah?tr('Jumu’ah'):prayers[i],units:jumuah?2:units[i],jumuah}
}
function wholeNumber(v,label,max=999999){
 const str=String(v??'').trim();
 if(!/^\d+$/.test(str)||Number(str)>max)throw Error(tr('Enter a whole number from 0 to {0} for {1}.',max,label));
 return Number(str);
}
function prayerCounts(values){
 if(!Array.isArray(values)||values.length!==6)throw Error(tr('Enter all six prayer counts.'));
 return prayers.map((name,i)=>wholeNumber(values[i],name));
}
function checkedDate(value,asOf){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||key(date(value))!==value||value<'1900-01-01'||value>asOf)
  throw Error(tr('Enter a valid calendar date no later than today.'));
 return value;
}
// All intervals are half open internally. Today is handled by the daily log.
function estimate(input,asOf){
 const {birth,age,regular,years,periods}=input;
 let start;
 if(input.start){
  start=checkedDate(input.start,asOf);
 }else{
  start=month(checkedDate(birth,asOf),12*wholeNumber(age,tr('starting age'),150));
  if(start>asOf)throw Error(tr('That birthday is still in the future. Check the starting age.'));
 }
 const elapsed=diff(start,asOf);
 let spans=[];
 if([years,regular,periods].filter(v=>v!=null).length!==1)throw Error(tr('Choose one way to credit regular prayer.'));
 if(years!=null){
  const from=month(asOf,-12*wholeNumber(years,tr('years prayed regularly'),150));
  if(from<start)throw Error(tr('Those years extend before the start. Use exact dates or reduce the years.'));
  spans=[[from,asOf]];
 }else if(regular!=null){
  const from=checkedDate(regular,asOf);
  if(birth&&from<birth)throw Error(tr('Regular prayer cannot begin before birth.'));
  spans=[[from,asOf]];
 }else{
  if(!Array.isArray(periods)||!periods.length)throw Error(tr('Add a period of regular prayer.'));
  spans=periods.map(([a,b])=>{
   checkedDate(a,asOf);checkedDate(b,asOf);
   if(a>b)throw Error(tr('The end of each period must be on or after its start.'));
   if(birth&&a<birth)throw Error(tr('Regular prayer cannot begin before birth.'));
   return [a,b===asOf?asOf:plus(b,1)];
  });
 }
 let cursor=start,credited=0;
 const covered=[];
 spans.sort(([a],[b])=>a.localeCompare(b));
 for(const [a,b] of spans){
  const first=a<cursor?cursor:a;
  if(first<b){covered.push([first,b]);credited+=diff(first,b);cursor=b}
 }
 const days=elapsed-credited;
 return {start,elapsed,schedule:elapsed+1,credited,covered,days,counts:units.map(()=>days),from:spans.length===1?spans[0][0]:null};
}
// A dated exception changes only its own prayer. The estimate already includes
// every prayer for an uncovered day, but none for a credited day or today.
function historyCounts(data,result,asOf,deduct){
 const uncovered=s=>s>=result.start&&s<asOf&&!result.covered.some(([a,b])=>a<=s&&s<b);
 const counts=result.counts.slice();
 for(const [day,log] of Object.entries(data.logs)){
  if(uncovered(day))counts.forEach((_,i)=>{if(log[i]===true)counts[i]--});
 }
 const left=deduct?afterLogged(counts,data.qaza.filter(l=>!l.forDay||uncovered(l.forDay))):counts;
 return left.map((n,i)=>{
  const confirmed=outstanding(data,i);
  return Math.max(n+confirmed.filter(s=>!uncovered(s)).length,confirmed.length);
 });
}
function afterLogged(counts,logs){
 const left=prayerCounts(counts);
 for(const log of logs){
  if(!Number.isInteger(log.index)||log.index<0||log.index>=6)throw Error(tr('Check your saved Qaza entries.'));
  if(!left[log.index])throw Error(tr('The estimate is smaller than your saved {0} log. Review the dates or use manual counts.',prayers[log.index]));
  left[log.index]--;
 }
 return left;
}
const makeId=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
function blank(){return {v:1,projects:[],items:[],logs:{},balance:null,qaza:[]}}
function pace(logs,goal,asOf){
 const amount=sum(logs.filter(l=>l.day>=goal.start&&l.day<=goal.end&&l.day<=asOf).map(l=>units[l.index]));
 const days=Math.max(0,diff(asOf<goal.start?goal.start:asOf,goal.end)+1);
 const remaining=Math.max(0,goal.target-amount);
 return {amount,days,remaining,daily:days?Math.ceil(remaining/days):0};
}
function validateAlerts(a){
 if(!a)return;
 const valid=(list,max,length,min=0)=>list===undefined||(Array.isArray(list)&&list.length<=length&&new Set(list).size===list.length&&list.every(n=>Number.isInteger(n)&&n>=min&&n<=max));
 if(typeof a!=='object'||Array.isArray(a)||(a.lead!=null&&!valid([a.lead],120,1,1))||['enabled','checks','calendar','salah'].some(key=>a[key]!==undefined&&typeof a[key]!=='boolean')||
   !valid(a.suhoor,180,4,1)||!valid(a.iftar,180,4,1)||!valid(a.solar,7,6,2))throw Error(tr('Check your reminder settings.'));
}
// Minutes from the start of Fajr, Dhuhr, Asr, Maghrib and Isha to the jamaat. null means none is set.
function validateJamaat(list){
 if(list!==undefined&&!(Array.isArray(list)&&list.length===5&&list.every(n=>n===null||(Number.isInteger(n)&&n>=0&&n<=180))))throw Error(tr('Enter 0 to 180 minutes for each jamaat.'))
}
// Minutes from the start of Dhuhr to Jumu’ah. Without one, Friday uses the Dhuhr jamaat.
function validateJumuah(n){
 if(n!==undefined&&!(Number.isInteger(n)&&n>=0&&n<=180))throw Error(tr('Enter 0 to 180 minutes for Jumu’ah.'))
}
// What was recorded beside a prayer: where it was offered and the adhkar after it.
const afterSalah=['kursi','tasbih','ainni','quls'];
// The three Quls are recited three times after Fajr and Maghrib, and once after the others.
const qulsTimes=i=>i===0||i===3?3:1;
function placeAndAdhkar(log={},index,place,adhkar){
 const next={};
 for(const [key,value] of [['at',place],['adhkar',adhkar?.length?adhkar:null]]){
  const list={...log[key]};
  if(value)list[index]=value;else delete list[index];
  if(log[key]||Object.keys(list).length)next[key]=list
 }
 return next
}
// A late entry belongs to its original local prayer date. It never implies a miss.
const dateId=(day,index)=>day+'|'+index;
function reviewState(data,day,index){
 return data.logs[day]?.[index]?'offered':data.reviews?.[dateId(day,index)]?.state||'unlogged';
}
function outstanding(data,index){
 return Object.entries(data.reviews||{}).filter(([k,v])=>v.state==='missed'&&k.endsWith('|'+index)).map(([k])=>k.split('|')[0]).sort();
}
function verifyReviewBalance(data,counts){
 for(let i=0;i<6;i++)if((counts?.[i]||0)<outstanding(data,i).length)throw Error(tr('Your {0} balance must include your confirmed misses. Correct the daily entry first.',prayers[i]));
}
function recordDay(data,day,i,choice,next,now,delayMinutes=30){
 if(!Number.isInteger(i)||i<0||i>5||!['offered','unlogged','later','missed','madeUp'].includes(choice))throw Error(tr('Check this prayer.'));
 const k=dateId(day,i),before=reviewState(data,day,i);
 if((before==='madeUp')!==(choice==='madeUp'))throw Error(tr('Undo the linked Qaza entry first.'));
 data.reviews??={};
 if(before==='missed'&&choice!=='missed'){
  if(!data.balance||data.balance[i]<=0)throw Error(tr('Please check your balance before making this change.'));
  data.balance[i]--;
 }
 if(choice==='missed'&&before!=='missed'){
  if(!data.balance)data.balance=units.map(()=>0);
  data.balance[i]++;
  data.reviews[k]={state:'missed',remindAt:now+3600000};
 }else if(choice==='later'){
  data.reviews[k]={state:'later',remindAt:now+delayMinutes*60000};
 }else if(choice==='offered'||choice==='unlogged')delete data.reviews[k];
 data.logs[day]={...data.logs[day],...next,[i]:choice==='offered'};
 if(choice!=='madeUp'&&data.logs[day].timing)delete data.logs[day].timing[i];
 if(!isJumuah(data.logs[day]))delete data.logs[day].jumuah;
}
function makeUp(data,i,day,forDay=null){
 if(!Number.isInteger(i)||!data.balance?.[i]||data.balance[i]<1)throw Error(tr('No outstanding prayer of this type.'));
 const linked=forDay||outstanding(data,i)[0];
 if(linked&&reviewState(data,linked,i)!=='missed')throw Error(tr('That prayer has already been updated.'));
 const entry={id:makeId(),index:i,day};
 if(linked){
  entry.forDay=linked;
  data.reviews[dateId(linked,i)]={state:'madeUp',id:entry.id};
 }
 data.balance[i]--;data.qaza.push(entry);
}
function reverseMakeUp(data,id,now){
 const pos=data.qaza.findIndex(x=>x.id===id);
 if(pos<0)return;
 const entry=data.qaza[pos];
 if(entry.forDay){
  const k=dateId(entry.forDay,entry.index);
  if(data.reviews?.[k]?.id!==id)throw Error(tr('Please check the linked prayer.'));
  data.reviews[k]={state:'missed',remindAt:now+3600000};
  if(data.logs[entry.forDay]?.timing)delete data.logs[entry.forDay].timing[entry.index];
 }
 data.balance[entry.index]++;data.qaza.splice(pos,1);
}
function checkTiming(day,info){
 if(!info||!['within','after'].includes(info.kind)||!['','travel','sleep','busy','other'].includes(info.reason)||
    typeof info.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(info.date)||key(date(info.date))!==info.date||info.date<day||
    (info.kind==='within'&&info.date>plus(day,1))||
    typeof info.time!=='string'||(info.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(info.time)))throw Error(tr('Check the prayer date and time.'));
}
// Settle only this prayer, even if there is an older balance for the same type.
function recordLater(data,day,i,next,info,now){
 checkTiming(day,info);
 if(info.date>key(new Date(now)))throw Error(tr('Choose today or a past date.'));
 if(reviewState(data,day,i)==='madeUp'){
  if(info.kind!=='after')throw Error(tr('Undo the make-up first.'));
  const entry=data.qaza.find(x=>x.id===data.reviews[dateId(day,i)].id);
  if(!entry)throw Error(tr('Please check the linked prayer.'));
  recordDay(data,day,i,'madeUp',next,now);
  entry.day=info.date;
 }else if(info.kind==='after'){
  recordDay(data,day,i,'missed',next,now);
  makeUp(data,i,info.date,day);
 }else recordDay(data,day,i,'offered',next,now);
 (data.logs[day].timing??={})[i]={...info};
}
function validateReviews(d){
 if(d.balance!==null)prayerCounts(d.balance);
 if(!d.balance&&d.qaza.length)throw Error('Missing Qaza balance');
 const byId=new Map(d.qaza.map(l=>[l.id,l]));
 if(byId.size!==d.qaza.length)throw Error('Duplicate completion');
 for(const entry of d.qaza){
  if(!Number.isInteger(entry.index)||entry.index<0||entry.index>=6||!entry.id||!entry.day)throw Error('Invalid Qaza entry');
  if(entry.forDay){
   const review=d.reviews?.[dateId(entry.forDay,entry.index)];
   if(review?.state!=='madeUp'||review.id!==entry.id||entry.day<entry.forDay)throw Error('Missing link');
  }
 }
 for(const [k,rec] of Object.entries(d.reviews||{})){
  const [s,i]=k.split('|');
  if(!/^\d{4}-\d{2}-\d{2}\|[0-5]$/.test(k)||key(date(s))!==s||d.logs[s]?.[i]||!['later','missed','madeUp'].includes(rec.state))throw Error('Invalid prayer status');
  if(rec.state==='madeUp'){
   const l=byId.get(rec.id);
   if(!l||l.forDay!==s||l.index!==+i)throw Error('Invalid completion');
  }else if(!Number.isFinite(rec.remindAt))throw Error('Invalid reminder time');
 }
 for(const [day,log] of Object.entries(d.logs)){
  if(log.timing===undefined)continue;
  if(!log.timing||typeof log.timing!=='object'||Array.isArray(log.timing))throw Error('Invalid prayer details');
  for(const [i,info] of Object.entries(log.timing)){
   checkTiming(day,info);
   if(!/^[0-5]$/.test(i)||reviewState(d,day,+i)!==(info.kind==='after'?'madeUp':'offered')||
    (info.kind==='after'&&byId.get(d.reviews[dateId(day,i)].id)?.day!==info.date))throw Error('Incorrect prayer link');
  }
 }
 verifyReviewBalance(d,d.balance);
}
function dueChecks(data,day,deadlines,now){
 const due=[];
 for(let i=0;i<6;i++){
  const state=reviewState(data,day,i),rec=data.reviews?.[dateId(day,i)];
  if((state==='unlogged'&&deadlines?.[i]<=now)||(state==='later'&&rec.remindAt<=now)||state==='missed')due.push(i);
 }
 return due;
}
// Only timestamps cross the Android reminder bridge. One alert can cover several prayers.
function reminderPlan(data,now,daily,windows){
 const pending=new Set();
 let openMiss=!!data.balance?.some(n=>n>0);
 for(const rec of Object.values(data.reviews||{})){
  if(rec.state==='missed')openMiss=true;
  if(['missed','later'].includes(rec.state)&&rec.remindAt>now)pending.add(rec.remindAt);
 }
 for(const [day,ends] of Object.entries(windows)){
  for(let i=0;i<6;i++){
   const state=reviewState(data,day,i);
   if(state==='unlogged'&&ends?.[i]>now)pending.add(ends[i]);
  }
 }
 for(const [day,at] of Object.entries(daily)){
  const review=units.some((_,i)=>{
   const state=reviewState(data,day,i);
   return (state==='unlogged'&&!windows[day])||(state==='later'&&data.reviews[dateId(day,i)].remindAt<=at);
  });
  const stillLater=Object.entries(data.reviews||{}).some(([k,v])=>v.state==='later'&&k.slice(0,10)<day&&v.remindAt<=at);
  if(at>now&&(review||openMiss||stillLater))pending.add(at);
 }
 return [...pending].sort((a,b)=>a-b).filter((v,i,arr)=>!i||v-arr[i-1]>=60000);
}
// Tasbeeh. A counter is [time of the last tap, count]. Resetting it moves that pair to the
// end of its dhikr's log. Nothing leaves a log unless the person deletes it.
const maxCount=999999;
const dhikrOf=data=>data.dhikr??={own:[],goals:{},hidden:[],now:{},log:{}};
function countDhikr(data,id,step,at){
 const d=dhikrOf(data),n=Math.min(maxCount,Math.max(0,(d.now[id]?.[1]||0)+step));
 if(n)d.now[id]=[at,n];else delete d.now[id];
 return n
}
function saveDhikr(data,id){
 const d=dhikrOf(data),entry=d.now[id];
 if(!entry)return 0;
 (d.log[id]??=[]).push(entry);delete d.now[id];
 return entry[1]
}
function returnDhikr(data,id){
 const d=dhikrOf(data),entry=d.log[id]?.pop();
 if(!entry)return;
 if(!d.log[id].length)delete d.log[id];
 d.now[id]=[entry[0],Math.min(maxCount,entry[1]+(d.now[id]?.[1]||0))]
}
function dropDhikr(data,id,i,at,n){
 const list=dhikrOf(data).log[id],entry=list?.[i];
 if(!entry||entry[0]!==at||entry[1]!==n)throw Error(tr('This entry has changed. Reopen the history.'));
 list.splice(i,1);if(!list.length)delete data.dhikr.log[id]
}
function dhikrTotals(data,ids,asOf){
 const t={today:0,week:0,month:0,total:0,times:0},week=plus(asOf,-6),first=monthStart(asOf);
 for(const id of ids)for(const [at,n] of data.dhikr?.log[id]||[]){
  const day=at.slice(0,10);
  t.total+=n;t.times++;
  if(day===asOf)t.today+=n;
  if(day>=week&&day<=asOf)t.week+=n;
  if(day>=first&&day<=asOf)t.month+=n
 }
 return t
}
function checkDhikr(d){
 if(d===undefined)return;
 const check=valid=>{if(!valid)throw Error('Invalid tasbeeh records')};
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),text=(x,max)=>typeof x==='string'&&x.length<=max;
 const id=x=>text(x,100)&&/^[a-zA-Z0-9_-]+$/.test(x),whole=(n,min)=>Number.isInteger(n)&&n>=min&&n<=maxCount;
 const entry=e=>Array.isArray(e)&&e.length===2&&whole(e[1],1)&&typeof e[0]==='string'&&
  /^\d{4}-\d\d-\d\d(T([01]\d|2[0-3]):[0-5]\d)?$/.test(e[0])&&key(date(e[0].slice(0,10)))===e[0].slice(0,10);
 check(record(d)&&Array.isArray(d.own)&&Array.isArray(d.hidden)&&[d.goals,d.now,d.log].every(record));
 check(d.own.every(x=>record(x)&&id(x.id)&&text(x.name,80)&&x.name.trim()&&text(x.ar??'',600)&&text(x.note??'',600)));
 check(new Set(d.own.map(x=>x.id)).size===d.own.length&&d.hidden.every(id)&&(d.active===undefined||id(d.active)));
 check([d.goals,d.now,d.log].every(o=>Object.keys(o).every(id)));
 check(Object.values(d.goals).every(n=>whole(n,0))&&Object.values(d.now).every(entry));
 check(Object.values(d.log).every(list=>Array.isArray(list)&&list.length&&list.every(entry)))
}
function validate(d){
 if(!d||d.v!==1||!Array.isArray(d.projects)||!Array.isArray(d.items)||!d.logs||!Array.isArray(d.qaza))throw Error('Unsupported data');
 if(d.items.some(x=>!x.id||!x.name||!x.states||!Array.isArray(x.repeat)||!Array.isArray(x.moves))||d.projects.some(x=>!x.id||!x.name))throw Error('Invalid record');
 validateReviews(d);
 validateAlerts(d.alerts);
 checkDhikr(d.dhikr);
 validateJamaat(d.jamaat);
 validateJumuah(d.jumuah);
 if(d.notes!==undefined&&!(Array.isArray(d.notes)&&d.notes.every(n=>n&&n.id&&typeof n.text==='string'&&n.text.trim()&&n.day)))throw Error('Invalid note');
 return d;
}
// Verify imported records before showing a preview or replacing any local data.
function validateArchive(candidate){
 const d=validate(candidate);
 const check=valid=>{if(!valid)throw Error('Invalid backup records.')};
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const isDate=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&key(date(x))===x;
 const when=x=>!x||isDate(x);
 const time=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
 const text=x=>typeof x==='string';
 const id=x=>text(x)&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
 const ids=list=>{const result=new Set(list.map(row=>row.id));check(result.size===list.length&&[...result].every(id));return result};
 const projects=ids(d.projects);
 ids(d.items);ids(d.qaza);
 check(record(d.logs)&&(!d.reviews||record(d.reviews)));
 for(const p of d.projects)check(text(p.name)&&Number.isInteger(p.color)&&p.color>=0&&p.color<=4&&when(p.due));
 for(const t of d.items){
  check(text(t.name)&&(!t.project||projects.has(t.project))&&when(t.date)&&when(t.until)&&(!t.time||time(t.time)));
  check(record(t.states)&&Object.entries(t.states).every(([day,state])=>when(day)&&['done','skipped'].includes(state)));
  check(t.moves.every(m=>isDate(m.from)&&isDate(m.to))&&t.repeat.every(validRepeat));
  check(t.remind===undefined||typeof t.remind==='boolean'&&(!t.remind||isDate(t.date)&&time(t.time)));
 }
 for(const [day,log] of Object.entries(d.logs)){
  check(isDate(day)&&record(log));
  check(units.every((_,i)=>!(i in log)||typeof log[i]==='boolean'));
  check(log.jumuah===undefined||isFriday(day)&&isJumuah(log));
  check(!log.additional||Array.isArray(log.additional));
  for(const n of [log.sunnah,log.nawafil,...(log.additional||[])])check(n==null||(Number.isSafeInteger(n)&&n>=0));
  check(!log.checked||(Array.isArray(log.checked)&&log.checked.every(text)));
  const beside=(o,valid)=>o===undefined||record(o)&&Object.entries(o).every(([i,v])=>/^[0-4]$/.test(i)&&valid(v));
  check(beside(log.at,v=>['masjid','home'].includes(v)));
  check(beside(log.adhkar,v=>Array.isArray(v)&&v.length&&new Set(v).size===v.length&&v.every(x=>afterSalah.includes(x))));
 }
 if(d.notes){
  ids(d.notes);
  check(d.notes.every(n=>text(n.title)&&n.title.length<=100&&n.text.length<=6000&&isDate(n.day)&&Number.isFinite(n.at)&&['','salah','quran','dhikr','fasting','learning'].includes(n.topic)))
 }
 check(!d.balance||d.balance.every(Number.isInteger));
 check(d.qaza.every(row=>isDate(row.day)&&when(row.forDay)));
 if(d.goal)check(Number.isSafeInteger(d.goal.target)&&d.goal.target>0&&isDate(d.goal.start)&&isDate(d.goal.end)&&d.goal.start<=d.goal.end);
 if(d.alerts)check(record(d.alerts)&&(!d.alerts.clock||time(d.alerts.clock))&&when(d.alerts.since));
 if(d.place)check(record(d.place)&&text(d.place.mode));
 if(d.prayerMargins)check(record(d.prayerMargins)&&['rise','noon','set'].every(k=>{
  const n=d.prayerMargins[k];return Number.isInteger(n)&&n>=1&&n<=90
 }));
 return d;
}
// Sunday is 0. Preserve the two original Sunday keys in existing backups.
function monthlyWeekRule(wd,n){
 return wd===0&&n===2?'second':wd===0&&n==='L'?'last':'m'+n+'w'+wd
}
function validRepeat(rule){
 return typeof rule==='string'&&/^(daily|wd[0-6]|second|last|day([1-9]|[12]\d|3[01])|monthEnd|m[1-4L]w[0-6])$/.test(rule)&&rule!=='m2w0'&&rule!=='mLw0'
}
function applies(t,s){
 if(!t.repeat.length)return t.date===s;
 if(!s||!t.date||s<t.date||(t.until&&s>t.until))return false;
 const d=date(s),day=d.getDate(),wd=d.getDay();
 const remaining=new Date(d.getFullYear(),d.getMonth()+1,0).getDate()-day;
 const ordinal=day<=28?monthlyWeekRule(wd,Math.ceil(day/7)):null;
 return t.repeat.some(r=>r==='daily'||r==='wd'+wd||r==='day'+day||r===ordinal||
  (remaining===0&&r==='monthEnd')||(remaining<7&&r===monthlyWeekRule(wd,'L')));
}
function repeatDates(t,from=t.date,limit=3){
 const result=[];
 if(!t.date||!from||!t.repeat.length)return result;
 // The longest interval is 61 days between consecutive months that have a 31st.
 for(let s=from<t.date?t.date:from,i=0;i<62*limit&&result.length<limit&&(!t.until||s<=t.until)&&s<='2199-12-31';s=plus(s,1),i++){
  if(applies(t,s))result.push(s)
 }
 return result;
}
function scope(db,filter){
 return db.items.filter(t=>filter==='all'||(t.project||'none')===filter);
}
function occurrence(t,original,when=original){return {t,original,when,state:t.states[original]||''}}
function rowSort(a,b){return (a.when||'zz').localeCompare(b.when||'zz')||(a.t.time||'00:00').localeCompare(b.t.time||'00:00')||a.t.name.localeCompare(b.t.name)}
function onDate(db,filter,s,pending=false){
 let results=[];
 for(let t of scope(db,filter)){
  const moved=t.moves.find(m=>m.to===s);
  if(moved)results.push(occurrence(t,moved.from,s));
  else if(applies(t,s)&&!t.moves.some(m=>m.from===s))results.push(occurrence(t,s));
 }
 return results.filter(o=>!pending||!o.state).sort(rowSort);
}
// A project shows one next open occurrence per series. Moved occurrences
// retain the status of their original date and may precede the next match.
function nextOpen(t,asOf){
 const moved=new Set(t.moves.map(m=>m.from));
 let next=null;
 for(const m of t.moves){
  if(m.to>=asOf&&!t.states[m.from]&&(!next||m.to<next.when))next=occurrence(t,m.from,m.to);
 }
 let cursor=asOf;
 while(!next||cursor<next.when){
  const day=repeatDates(t,cursor,1)[0];
  if(!day||next&&next.when<=day)break;
  if(!moved.has(day)&&!t.states[day])return occurrence(t,day);
  cursor=plus(day,1);
 }
 return next;
}
function backlog(db,filter,asOf,all=false){
 let results=[];
 for(let t of scope(db,filter)){
  if(t.repeat.length){
   if(all){const next=nextOpen(t,asOf);if(next)results.push(next)}
   continue;
  }
  if(t.states[t.date])continue;
  if(t.kind==='Seminar'&&t.date&&t.date<asOf)continue;
  if(all||!t.date||t.date<asOf)results.push(occurrence(t,t.date));
 }
 return results.sort(rowSort);
}
function newItem(name,kind,project,date,time='',repeat=[]){
 return {id:makeId(),name,kind,project,date,time,repeat,until:'',notes:'',states:{},moves:[]};
}
function example(day){
 const d=blank();
 d.projects=[{id:'paper',name:tr('Research paper'),due:plus(day,9),details:tr('Prepare the final draft'),color:0},{id:'spanish',name:tr('Spanish course'),due:plus(day,21),details:tr('Complete unit 4'),color:1}];
 d.items=[
 newItem(tr('Revise the abstract'),'Task','paper',day,'09:00'),
 newItem(tr('Listening practice'),'Activity','spanish',day,'13:30'),
 newItem(tr('Islamic seminar'),'Seminar','',day,'18:00'),
 newItem(tr('Check references'),'Task','paper',plus(day,-2),'16:00'),
 newItem(tr('Research seminar'),'Seminar','paper',monthStart(day),'11:00',['second','last']),
 newItem(tr('Review vocabulary'),'Activity','spanish',plus(day,1),'08:30'),
 newItem(tr('Send draft for review'),'Milestone','paper',plus(day,3),'10:00'),
 newItem(tr('Submit paper'),'Deadline','paper',plus(day,9),'17:00'),
 newItem(tr('Unit 4 quiz'),'Milestone','spanish',plus(day,5),'14:00'),
 newItem(tr('Read reviewer comments'),'Task','paper',''),
 newItem(tr('Plan the week'),'Task','',day,'20:00',['wd0']),
 newItem(tr('Finish unit 4'),'Deadline','spanish',plus(day,21),'17:00')];
 d.items[0].states[day]='done';d.projects[0].deadline=d.items[7].id;d.projects[1].deadline=d.items[11].id;
 return d;
}
if(typeof module!=='undefined')module.exports={isFriday,isJumuah,rakatsOf,prayerOn,qulsTimes,afterSalah,placeAndAdhkar,validateJamaat,countDhikr,saveDhikr,returnDhikr,dropDhikr,dhikrTotals,checkDhikr,historyCounts,validateArchive,dateId,reviewState,outstanding,verifyReviewBalance,recordDay,recordLater,makeUp,reverseMakeUp,validateReviews,dueChecks,reminderPlan,pace,prayerCounts,afterLogged,weekStart,month,monthStart,plus,diff,applies,monthlyWeekRule,validRepeat,repeatDates,estimate,units,sum,rakats,blank,example,newItem,backlog,onDate,validate};
