'use strict';
const timingReasons={'':'Prefer not to say',travel:'Travel',sleep:'Woke up late',busy:'Busy',other:'Other'};
const placeNames={masjid:'Masjid',home:'Home'};
function prayerStatus(data,day,i){
 const log=data.logs[day],info=log?.timing?.[i],state=reviewState(data,day,i);
 const label=info?.kind==='within'?'Later within time':stateLabel[state];
 const place=['offered','madeUp'].includes(state)?placeNames[log?.at?.[i]]:'';
 return [label,place,info&&info.date!==day?short(info.date):'',info?.time?clock(info.time):'',info?.reason?timingReasons[info.reason]:''].filter(Boolean).join(' · ');
}
// Fard prayers offered at a Masjid or at home, and those followed by all three adhkar.
function besideCounts(data,start,end){
 const n={masjid:0,home:0,adhkar:0};
 for(const [day,log] of Object.entries(data.logs)){
  if(day<start||day>end)continue;
  for(let i=0;i<5;i++){
   if(!['offered','madeUp'].includes(reviewState(data,day,i)))continue;
   if(log.at?.[i])n[log.at[i]]++;
   if(log.adhkar?.[i]?.length===afterSalah.length)n.adhkar++
  }
 }
 return n
}
const historyKeys=['week','month','year','life'];
const historyTabs=['Weekly','Monthly','Yearly','Lifetime'];
const historyLabels=[['On time','Later within time','Made up','Still outstanding','Add later'],['Fard + Witr','Sunnah','Nawafil','Qaza']];
const historyColors=['var(--green)','#bd7729','#9861ab','var(--rose)','#978d91'];
// Prayer status belongs to the due day. Rakats belong to the day offered.
// A linked make-up appears only in the Qaza ledger for the second measure.
function historyData(data){
 const records=new Map(),details=[];
 function row(day){
  if(!records.has(day))records.set(day,[[0,0,0,0,0],[0,0,0,0],0]);
  return records.get(day)
 }
 for(const [day,log] of Object.entries(data.logs)){
  const stats=dailyStats(log),r=row(day);
  r[1][1]+=stats.sunnah;r[1][2]+=stats.nafl;
  for(let i=0;i<6;i++){
   if(!log[i])continue;
   const info=log.timing?.[i];
   r[0][info?1:0]++;
   row(info?.date||day)[1][0]+=units[i];
   if(info)details.push({day,i,actual:info.date})
  }
 }
 for(const [id,rec] of Object.entries(data.reviews||{})){
  const [day,index]=id.split('|'),i=Number(index);
  row(day)[0][{madeUp:2,missed:3,later:4}[rec.state]]++;
  if(rec.state!=='madeUp')details.push({day,i})
 }
 for(const entry of data.qaza){
  const r=row(entry.day);
  r[1][3]+=units[entry.index];r[2]++;
  details.push({day:entry.forDay||entry.day,i:entry.index,actual:entry.day,manual:!entry.forDay})
 }
 return {records,details}
}
function historyPeriod(scope,anchor,first){
 let start,end,step,labels,title,prev,next;
 if(scope==='week'){
  start=plus(anchor,-6);end=anchor;
  title=short(start)+' – '+fmt(end,{day:'numeric',month:'short',year:'numeric'});
  step=s=>plus(s,1);labels=s=>fmt(s,{weekday:'short'});
  prev=plus(anchor,-7);next=plus(anchor,7)
 }else if(scope==='month'){
  start=monthStart(anchor);end=plus(month(start,1),-1);
  title=fmt(start,{month:'long',year:'numeric'});
  step=s=>plus(s,7);labels=(s,e)=>Number(s.slice(-2))+(s===e?'':'–'+Number(e.slice(-2)));
  prev=month(start,-1);next=month(start,1)
 }else{
  start=(scope==='life'?first:anchor).slice(0,4)+'-01-01';
  end=anchor.slice(0,4)+'-12-31';
  title=scope==='life'?'Since '+fullDate(first):start.slice(0,4);
  step=s=>month(s,scope==='life'?12:1);
  labels=s=>scope==='life'?s.slice(0,4):fmt(s,{month:'short'});
  prev=month(start,-12);next=month(start,12)
 }
 const bars=[];
 for(let s=start;s<=end;s=step(s)){
  const upper=plus(step(s),-1),e=upper>end?end:upper;
  bars.push({s,e,label:labels(s,e)})
 }
 return {start,end,bars,title,prev,next}
}
function weekStats(){showHistory('week',today(),0)}
function showHistory(scope,anchor,mode){
 const now=today(),{records,details}=historyData(db);
 const first=[now,...records.keys()].sort()[0];
 const {start,end,bars,title,prev,next}=historyPeriod(scope,anchor,first);
 const total=[[0,0,0,0,0],[0,0,0,0],0];
 for(const bar of bars)bar.values=historyLabels[mode].map(()=>0);
 let completeDays=0;
 for(const [day,r] of records){
  if(day<start||day>end||day>now)continue;
  const bar=bars.find(b=>b.s<=day&&day<=b.e);
  r[mode].forEach((v,i)=>bar.values[i]+=v);
  for(const m of [0,1])r[m].forEach((v,i)=>total[m][i]+=v);
  if(r[0][0]+r[0][1]===6)completeDays++;
  total[2]+=r[2]
 }
 const scale=Math.max(mode===0&&scope==='week'?6:1,...bars.map(b=>sum(b.values)));
 const mainCount=sum(total[0].slice(0,3)),count=mode?sum(total[1]):mainCount;
 const keyNames=historyLabels[mode];
 const plot=bars.map(({s,e,label,values})=>{
  let y=90;
  const segments=values.map((v,i)=>{
   const h=90*v/scale;y-=h;
   return `<rect y="${y}" width="24" height="${h}" fill="${historyColors[i]}"/>`
  }).join('');
  const num=mode?sum(values):sum(values.slice(0,3));
  const hint=label+', '+values.map((v,i)=>keyNames[i]+' '+v).join(', ');
  return btn('historyBar',`<b>${s>now?'–':nfmt(num)}</b><svg aria-hidden="true" viewBox="0 0 24 90"><rect width="24" height="90" fill="var(--line)"/>${segments}</svg><small>${label}</small>`,'daycol',s+'|'+e,`aria-label="${esc(hint)}" ${s>now?'disabled':''}`)
 }).join('');
 const selector=(labels,selected,act)=>`<div class="progress-tabs">${labels.map((name,i)=>btn(act,name,'',i,`aria-pressed="${i===selected}"`)).join('')}</div>`;
 const legend=keyNames.map((name,i)=>`<div class="between"><span><svg aria-hidden="true" width="11" height="11"><rect width="11" height="11" rx="4" fill="${historyColors[i]}"/></svg>${name}</span><b>${nfmt(total[mode][i])}</b></div>`).join('');
 const beside=besideCounts(db,start,end>now?now:end);
 const list=details.filter(d=>{
  const date=mode?d.actual:d.day;
  return date&&date>=start&&date<=end&&date<=now
 }).sort((a,b)=>(mode?b.actual:b.day).localeCompare(mode?a.actual:a.day));
 const recordsHtml=list.slice(0,14).map(({day,i,actual,manual})=>{
  const info=db.logs[day]?.timing?.[i];
  const label=manual?'Qaza · '+units[i]+' rakats':prayerStatus(db,day,i)+(actual&&actual!==day&&!info?' · '+short(actual):'');
  const item=`<span><b>${prayers[i]} · ${fmt(day,{month:'short',day:'numeric',year:'numeric'})}</b><small>${esc(label)}</small></span>`;
  return manual?`<div class="time-row">${item}</div>`:btn('reviewOne',item+icon('right'),'between full left time-row',dateId(day,i))
 }).join('');
 const arrows=scope!=='life',later=next>now?now:next;
 modal('Salah progress',`${selector(historyTabs,historyKeys.indexOf(scope),'historyScope')}
 <div class="between period-title">${arrows?btn('historyMove',icon('left'),'icon',prev,'aria-label="Previous period" '+(start<=first?'disabled':'')):''}<b>${title}</b>${arrows?btn('historyMove',icon('right'),'icon',later,'aria-label="Next period" '+(end>=now?'disabled':'')):''}</div>
 <section class="history-card">
 ${selector(['Prayers','Rakats'],mode,'historyMode')}
 <h3>${nfmt(count)} ${mode?'rakats offered':'main '+(count===1?'prayer':'prayers')+' completed'}</h3>
 <small>${mode?'By day offered, including Qaza.':'By day due. Totals include make-ups for these dates.'}</small>
 <div class="week-chart cols-${bars.length>7?6:bars.length}">${plot}</div>
 <div class="chart-legend">${legend}</div>
 <small>${scope==='week'?'Tap a day to review your prayers.':'Tap a bar for a closer look.'} Empty days never add to Qaza.</small>
 </section>
 <div class="panel stack"><b>${nfmt(sum(total[1]))} rakats offered</b>
 <small>Fard + Witr ${nfmt(total[1][0])} · Sunnah ${nfmt(total[1][1])} · Nawafil ${nfmt(total[1][2])}</small>
 <small>Qaza completed · ${nfmt(total[2])} ${total[2]===1?'prayer':'prayers'} · ${nfmt(total[1][3])} rakats</small></div>
 ${beside.masjid||beside.home||beside.adhkar?`<div class="panel stack"><b>Fard at the Masjid ${nfmt(beside.masjid)} · at home ${nfmt(beside.home)}</b><small>All adhkar after Salah · ${nfmt(beside.adhkar)} ${beside.adhkar===1?'time':'times'}</small></div>`:''}
 ${completeDays?`<small>MashaAllah, all six prayers were offered within time on ${nfmt(completeDays)} ${completeDays===1?'day':'days'}.</small>`:''}
 ${list.length?`<section class="timing-list"><h3>${list.length>14?'Latest 14 entries':'Timing & follow-ups'}</h3>${recordsHtml}</section>`:''}
 ${btn('close','Done','primary')}`);
 for(const button of sheet.querySelectorAll('[data-act^=history]'))button.onclick=e=>{
  e.stopPropagation();
  const {act,value}=button.dataset;
  if(act==='historyScope')return showHistory(historyKeys[+value],now,mode);
  if(act==='historyMode')return showHistory(scope,anchor,+value);
  if(act==='historyMove')return showHistory(scope,value,mode);
  const [s,eDay]=value.split('|');
  if(scope==='week')return reviewForm(s);
  showHistory(historyKeys[historyKeys.indexOf(scope)-1],eDay>now?now:eDay,mode)
 }
}
