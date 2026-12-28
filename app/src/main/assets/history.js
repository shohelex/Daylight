'use strict';
const timingReasons={'':'Prefer not to say',travel:'Travel',sleep:'Woke up late',busy:'Busy',other:'Other'};
const placeNames={masjid:'Masjid',home:'Home'};
function prayerStatus(data,day,i){
 const log=data.logs[day],info=log?.timing?.[i],state=reviewState(data,day,i);
 const label=info?.kind==='within'?'Later within time':stateLabel[state];
 const place=['offered','madeUp'].includes(state)?placeNames[log?.at?.[i]]:'';
 return [label,place,info&&info.date!==day?short(info.date):'',info?.time?clock(info.time):'',info?.reason?timingReasons[info.reason]:''].filter(Boolean).join(' · ');
}
// Fard prayers offered at a Masjid or at home, and those followed by all the adhkar.
function besideCounts(data,start,end){
 const n={masjid:0,home:0,none:0,adhkar:0,jumuah:0};
 for(const [day,log] of Object.entries(data.logs)){
  if(day<start||day>end)continue;
  for(let i=0;i<5;i++){
   if(!['offered','madeUp'].includes(reviewState(data,day,i)))continue;
   n[log.at?.[i]||'none']++;
   if(isJumuah(log,i))n.jumuah++;
   if(log.adhkar?.[i]?.length===afterSalah.length)n.adhkar++
  }
 }
 return n
}
// A smooth line through the points that never rises above or drops below its neighbors.
function smoothPath(points){
 const slopes=points.slice(1).map((p,i)=>(p[1]-points[i][1])/(p[0]-points[i][0]));
 const lean=points.map((_,i)=>{const a=slopes[i-1]??slopes[i],b=slopes[i]??a;return a*b<=0?0:2*a*b/(a+b)});
 return points.slice(1).map((p,i)=>{const q=points[i],h=(p[0]-q[0])/3;return `C${[q[0]+h,q[1]+lean[i]*h,p[0]-h,p[1]-lean[i+1]*h,...p].map(n=>+n.toFixed(2)).join(' ')}`}).join('')
}
const sharePercent=n=>Math.round(100*n.masjid/(n.masjid+n.home));
// Where the five daily Fard were offered: the share at a Masjid as a curve, the counts as columns.
function placeCard(total,bars,now){
 const title='<h3>Masjid &amp; Home</h3>';
 if(!total.masjid&&!total.home){
  const any=Object.values(db.logs).some(log=>Object.keys(log.at||{}).length);
  return `<section class="place-card">${title}<small>${any?'No Masjid or Home recorded for these dates.':'Choose Masjid or Home when you record a Salah, and your graph starts here.'}</small></section>`
 }
 const slots=bars.map(b=>({...b,...besideCounts(db,b.s,b.e>now?now:b.e)})),filled=slots.filter(b=>b.masjid+b.home);
 const W=Math.max(230,Math.min(innerWidth,620)-72),left=36,step=(W-left)/slots.length,x=i=>left+step*(i+.5),top=24,high=96,y=p=>top+high*(1-p/100);
 const base=212,tall=46,most=Math.max(...filled.map(b=>b.masjid+b.home)),wide=Math.min(22,step*.62);
 const runs=[];slots.forEach((b,i)=>{if(!(b.masjid+b.home))return;const run=runs.at(-1),p=[x(i),y(100*b.masjid/(b.masjid+b.home)),i];if(run&&run.at(-1)[2]===i-1)run.push(p);else runs.push([p])});
 const curve=runs.filter(r=>r.length>1).map(r=>{const line=smoothPath(r.map(p=>p.slice(0,2))),a=r[0],z=r.at(-1);
  return `<path class="at-home wash" d="M${a[0]} ${a[1]}${line}V${top}H${a[0]}z"/><path class="at-masjid wash" d="M${a[0]} ${a[1]}${line}V${top+high}H${a[0]}z"/><path class="share-line" d="M${a[0]} ${a[1]}${line}"/>`}).join('');
 // Days without a place are bridged by a dotted line, so a gap does not look like a result.
 const bridges=runs.slice(1).map((r,i)=>`<path class="bridge" d="M${runs[i].at(-1).slice(0,2).join(' ')}L${r[0].slice(0,2).join(' ')}"/>`).join('');
 const column=(b,i)=>{const n=b.masjid+b.home;if(!n)return '';const gap=b.masjid&&b.home?2:0,unit=(tall-gap)/most,m=b.masjid*unit,h=b.home*unit,l=x(i)-wide/2,cap=(yy,hh)=>{const r=Math.min(4,hh);return `M${l} ${yy+hh}v${r-hh}q0-${r} ${r}-${r}h${wide-2*r}q${r} 0 ${r} ${r}v${hh-r}z`};
  return `${m?`<path class="at-masjid" d="${h?`M${l} ${base-m}h${wide}v${m}h${-wide}z`:cap(base-m,m)}"/>`:''}${h?`<path class="at-home" d="${cap(base-m-gap-h,h)}"/>`:''}<text x="${x(i)}" y="${base-m-gap-h-5}" text-anchor="middle">${nfmt(n)}</text>`};
 const words=b=>`${b.s===b.e?fmt(b.s,{weekday:'short',day:'numeric',month:'short'}):b.label}: Masjid ${b.masjid}, ${sharePercent(b)}%. Home ${b.home}, ${100-sharePercent(b)}%.`;
 const share=sharePercent(total),stat=(kind,name,percent,n)=>`<div><span><i class="key at-${kind}"></i>${name}</span><strong>${percent}%</strong><small>${nfmt(n)} Salah</small></div>`;
 return `<section class="place-card">${title}<div class="place-stats">${stat('masjid','Masjid',share,total.masjid)}${stat('home','Home',100-share,total.home)}</div>
 <svg class="place-plot" viewBox="0 0 ${W} 234" role="group" aria-label="Percentage at the Masjid and number of Salah">
 <text x="0" y="11" class="plot-title">Percentage at the Masjid</text>${[100,50,0].map(p=>`<path class="grid-line" d="M${left} ${y(p)}H${W}"/><text x="${left-7}" y="${y(p)+3.5}" text-anchor="end">${p}%</text>`).join('')}
 ${curve}${bridges}<path class="cross" d="M0 ${top}V${top+high}"/>${runs.flat().map(p=>`<circle class="share-dot" cx="${p[0]}" cy="${p[1]}" r="4"/>`).join('')}
 <text x="0" y="143" class="plot-title">Number of Salah</text><path class="grid-line" d="M${left} ${base}H${W}"/>${slots.map(column).join('')}
 ${slots.map((b,i)=>`<text x="${x(i)}" y="229" text-anchor="middle">${slots.length>7?b.label.slice(0,1):b.label}</text>`).join('')}
 ${slots.map((b,i)=>b.masjid+b.home?`<rect class="slot" data-slot="${i}" x="${x(i)-step/2}" y="${top-6}" width="${step}" height="${base-top+24}" rx="8" tabindex="0" role="button" aria-label="${esc(words(b))}"/>`:'').join('')}</svg>
 <div class="place-read" role="status"></div>
 <details><summary>All numbers</summary><table><thead><tr><th scope="col">Date</th><th scope="col">Masjid</th><th scope="col">Home</th><th scope="col">Masjid %</th></tr></thead><tbody>${filled.map(b=>`<tr><th scope="row">${b.s===b.e?fmt(b.s,{weekday:'short',day:'numeric',month:'short'}):b.label}</th><td>${nfmt(b.masjid)}</td><td>${nfmt(b.home)}</td><td>${sharePercent(b)}%</td></tr>`).join('')}</tbody></table></details>
 <small>The five daily Fard, by day due.${total.jumuah?` Includes Jumu’ah on ${nfmt(total.jumuah)} ${total.jumuah===1?'Friday':'Fridays'}.`:''}${total.none?` ${nfmt(total.none)} Salah without a place ${total.none===1?'is':'are'} not counted here.`:''}</small></section>`;
}
function readPlaces(){
 const plot=sheet.querySelector('.place-plot');if(!plot)return;
 const slots=[...plot.querySelectorAll('.slot')],dots=plot.querySelectorAll('.share-dot'),read=sheet.querySelector('.place-read');
 const pick=slot=>{
  const at=slots.indexOf(slot),middle=+slot.getAttribute('x')+slot.getAttribute('width')/2;
  slots.forEach(s=>s.setAttribute('aria-pressed',s===slot));dots.forEach((d,i)=>d.setAttribute('r',i===at?6:4));
  plot.querySelector('.cross').setAttribute('d',`M${middle} 24V120`);
  const [when,rest]=slot.getAttribute('aria-label').split(': '),[masjid,home]=rest.split('. ');
  read.innerHTML=`<b>${esc(when)}</b>${[['masjid',masjid],['home',home]].map(([kind,text])=>{const [n,percent]=text.replace(/^\w+ /,'').split(', ');return `<span><i class="key at-${kind}"></i>${placeNames[kind]} <b>${esc(n)}</b> · ${esc(percent.replace('.',''))}</span>`}).join('')}`
 };
 for(const s of slots){s.addEventListener('click',()=>pick(s));s.addEventListener('focus',()=>pick(s));s.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')pick(s)})}
 pick(slots.at(-1))
}
const historyKeys=['week','month','year','life'];
const historyTabs=['Weekly','Monthly','Yearly','Lifetime'];
const historyLabels=[['On time','Later within time','Made up','Still outstanding','Add later'],['Fard + Witr','Sunnah','Nawafil','Qaza']];
const historyColors=['var(--ontime)','#bd7729','#9861ab','var(--due)','#978d91'];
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
   row(info?.date||day)[1][0]+=rakatsOf(log,i);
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
  const item=`<span><b>${manual?prayers[i]:prayerOn(db,day,i).name} · ${fmt(day,{month:'short',day:'numeric',year:'numeric'})}</b><small>${esc(label)}</small></span>`;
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
 ${placeCard(beside,bars,now)}
 <div class="panel stack"><b>${nfmt(sum(total[1]))} rakats offered</b>
 <small>Fard + Witr ${nfmt(total[1][0])} · Sunnah ${nfmt(total[1][1])} · Nawafil ${nfmt(total[1][2])}</small>
 <small>Qaza completed · ${nfmt(total[2])} ${total[2]===1?'prayer':'prayers'} · ${nfmt(total[1][3])} rakats</small></div>
 ${beside.adhkar?`<div class="panel stack"><small>All adhkar after Salah · ${nfmt(beside.adhkar)} ${beside.adhkar===1?'time':'times'}</small></div>`:''}
 ${completeDays?`<small>MashaAllah, all six prayers were offered within time on ${nfmt(completeDays)} ${completeDays===1?'day':'days'}.</small>`:''}
 ${list.length?`<section class="timing-list"><h3>${list.length>14?'Latest 14 entries':'Timing & follow-ups'}</h3>${recordsHtml}</section>`:''}
 ${btn('close','Done','primary')}`);
 readPlaces();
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
