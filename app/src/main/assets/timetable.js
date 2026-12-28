'use strict';
// Only refresh the digits each second. Recompute boundaries on the minute,
// when the location changes and when the app returns to the foreground.
function prayerContext(data,now=Date.now()){
 const {place,local}=data;
 const fmtTime=new Intl.DateTimeFormat('en-US',{timeZone:place.zone,hour:'numeric',minute:'2-digit',hour12:true});
 const time=ms=>fmtTime.format(ms);
 const relative=ms=>{
  const day=zoneDate(place.zone,ms);
  if(day===local)return '';
  if(day===shiftPrayerDate(local,1))return 'Tomorrow';
  return day<local?'Yesterday':short(day)
 };
 const clockLabel=ms=>[relative(ms),time(ms)].filter(Boolean).join(' · ');
 const otherDay=n=>{
  if(!n)return data;
  try{return prayerDay(db.place,place,shiftPrayerDate(local,n))}catch{return null}
 };
 const margins=db.prayerMargins||defaultMargins;
 const live=livePrayerDay(data,otherDay(-1),otherDay(1),now,margins);
 return {data,now,time,clockLabel,relative,otherDay,margins,...live}
}
function timerText(at,now){
 return `<span class="digits" data-countdown="${+at}" role="timer" aria-live="off">${prayerCountdown(at,now)}</span>`
}
function fastCards(c){
 const {data,now,fajr,iftar,time,relative}=c;
 // Keep the cutoff message separate so both clocks always point forward.
 const justReached=at=>now>=+at&&now<+at+60000;
 const note=justReached(data.values[0])?'Suhoor ended · Fajr has begun':
  justReached(data.values[4])?'Iftar now · Maghrib has begun':'';
 const first=fajr&&(!iftar||fajr.at<iftar.at)?fajr:iftar;
 const tile=(label,prayer,event)=>{
  const at=event?.at,soon=!!event&&event===first;
  const day=event?relative(at)||'Today':'';
  return `<span class="fast-time${soon?' fast-next':''}">
   <span class="fast-name">${label}</span>
   <span class="fast-day">${day?day+' · ':''}${prayer}</span>
   <b class="fast-clock">${event?time(at):'Unavailable'}</b>
   <span class="fast-left">${event?(soon?'Next in ':'In ')+timerText(at,now):'Check locally'}</span>
  </span>`
 };
 return `<span class="fast-pair">${tile('Suhoor ends','Fajr',fajr)}${tile('Iftar','Maghrib',iftar)}</span>${note?'<span class="fast-notice" role="status">'+note+'</span>':''}`
}
function naflGuide(c){
 const {time,avoid,data}=c;
 return `<span class="nafl-guide"><b>Avoid general Nafl</b>
  <span>After praying Fajr <strong>until ${time(avoid[0].to)}</strong></span>
  <span>After praying Asr <strong>until ${time(data.sunset)}</strong></span></span>`
}
function forbiddenSummary(c){
 const ranges=c.avoid.map(w=>{
  const current=w.from<=c.now&&c.now<w.to;
  return `<span class="caution-line${current?' active-window':''}"><span>${w.label}${current?' · Now':''}</span>
   <b>${c.time(w.from)} – ${c.time(w.to)}</b></span>`
 }).join('');
 return btn('forbidden',`<span class="between"><b>Forbidden prayer times</b><small>Estimates ${icon('right')}</small></span>
  ${ranges}${naflGuide(c)}`,'caution-card full')
}
function solarPath(c){
 const {data,now}=c;
 const p=Math.max(0,Math.min(1,(now-data.sunrise)/(data.sunset-data.sunrise)));
 const x=9+102*p,y=42-132*p*(1-p);
 const daylight=now>=data.sunrise&&now<data.sunset;
 const mark=daylight?`<circle cx="${x}" cy="${y}" r="9" fill="#ffe8a9" opacity=".22"/><circle cx="${x}" cy="${y}" r="5" fill="#ffe8a9"/>`:
 '<path d="M62 2a9 9 0 1 0 9 12A10 10 0 0 1 62 2Z" fill="#ffeac0"/><path d="M83 6v6m-3-3h6M38 2v4m-2-2h4" stroke="#ffeac0"/>';
 return `<svg class="solar-arc" aria-hidden="true" viewBox="0 0 120 50"><path d="M1 42H119" stroke="#ffdda5" opacity=".45"/><path d="M9 42Q60 -24 111 42" fill="none" stroke="#ffeebf" stroke-width="1.4" stroke-dasharray="3 3" opacity=".6"/>${mark}</svg>`
}
const timeName=(name,day)=>name==='Dhuhr'&&isFriday(day)?'Jumu’ah':name;
function prayerHeadline(c){
 const {data,now,next,activeFajr,clockLabel}=c;
 const target=activeFajr?{name:'Fajr',at:+data.values[1]}:next;
 const label=activeFajr?'Time left':'Next Salah';
 const at=target?.at;
 return `<span class="prayer-lead${now<data.sunrise||now>=data.sunset?' after-dark':''}">
  <span class="lead-main"><span class="kicker">${label}</span><span class="lead-label">${target?timeName(target.name,target.day||data.local):'Check locally'}</span></span>
  ${solarPath(c)}
  <span class="lead-watch">${at?timerText(at,now)+'<small>'+(activeFajr?'Ends · ':'')+clockLabel(at)+'</small>':''}</span>${icon('right')}</span>`
}
// The prayer whose time has begun but whose jamaat has not.
function comingJamaat(c){
 const list=salahTimes(c.data,db.jamaat,db.jumuah),i=list.findIndex(x=>x.jamaat!==null&&x.from<=c.now&&c.now<x.jamaat);
 return i<0?null:{name:i===1&&isFriday(c.data.local)?'Jumu’ah':jamaatNames[i]+' jamaat',at:list[i].jamaat}
}
function prayerHint(c){
 const {caution,nextCaution,activeDuha,duha,inThird,night,now,time,clockLabel}=c;
 if(caution)return `<span class="caution-now">${caution.label} · Caution until ${time(caution.to)}</span>`;
 const jamaat=comingJamaat(c);
 if(jamaat)return `<span>${jamaat.name} ${time(jamaat.at)} · in ${timerText(jamaat.at,now)}</span>`;
 if(activeDuha)return `<span>Duha open · ${timerText(duha.to,now)} left</span>`;
 if(inThird)return `<span>Last third of the night · ${timerText(night.end,now)} left</span>`;
 if(nextCaution)return `<span>Next caution · ${nextCaution.label} · ${clockLabel(nextCaution.from)}</span>`;
 return '<span>Check local guidance for caution times</span>'
}
function timePanel(data=schedule()){
 if(!data||data.error)return btn('place',`<span class="grow">${data?.error?'Check location and time zone':db.place?missingLocation():'Set up prayer & fasting times'}</span>${icon('right')}`,'soft full left setup');
 const c=prayerContext(data),{time,duha}=c;
 const range=duha?time(duha.from)+' – '+time(duha.to):'Check locally';
 const solar=(label,at)=>`<span><small>${label}</small><b>${at}</b></span>`;
 return `<div class="prayer-face">
 ${btn('times',prayerHeadline(c)+fastCards(c),'watch full')}
 ${btn('sunGuide',`<span class="sun-times">${solar('Sunrise',time(data.sunrise))}${solar('Duha · est.',range)}${solar('Sunset',time(data.sunset))}</span>
 <span class="sun-link">${prayerHint(c)}${icon('right')}</span>`,'sun-summary full'+(c.caution?' during-caution':''))}
 </div>${forbiddenSummary(c)}`
}
function guideRow(name,when,hint='',cls=''){
 return `<div class="guide-row ${cls}"><span>${name}${hint?'<small>'+hint+'</small>':''}</span><b>${when}</b></div>`
}
function todayTimes(c){
 const {data,now,clockLabel,time,next,activeFajr}=c;
 const jamaats=salahTimes(data,db.jamaat,db.jumuah);
 const rows=data.values.map((date,i)=>{
  const at=+date,soon=activeFajr?i===0:next?.at===at;
  const label=i===1?'Sunrise · Fajr ends':timeName(timetableNames[i],data.local);
  let hint=at>now?'in '+timerText(at,now):now-at<60000?'Now':'';
  if(i===0&&activeFajr)hint='Until sunrise · '+timerText(data.values[1],now);
  if(i===2&&now>=at&&now<data.values[3])hint='Until Asr · '+timerText(data.values[3],now);
  if(i===3&&now>=at&&now<data.sunset)hint='Until sunset · '+timerText(data.sunset,now);
  if(i===4&&now>=at&&now<data.values[5])hint='Until Isha · '+timerText(data.values[5],now);
  if(i===1&&at!==+data.sunrise)hint='Method cutoff · Sun rises '+time(data.sunrise);
  if(i===4&&+data.sunset!==at)hint='Sunset '+time(data.sunset)+(hint?' · '+hint:'');
  const jamaat=i===1?null:jamaats[i?i-1:0].jamaat;
  if(jamaat)hint='Jamaat '+time(jamaat)+(hint?' · '+hint:'');
  return guideRow(label,clockLabel(date),hint,soon?'upcoming':'')
 }).join('');
 const tail=next&&next.day!==data.local?guideRow(next.name,clockLabel(next.at),'in '+timerText(next.at,now),'upcoming'):'';
 const minutes=Math.round((data.values[4]-data.values[0])/60000);
 return `<div class="fast-block">${fastCards(c)}</div><div>${rows}${tail}</div>
 <small>Witr follows Isha. Today’s Fajr to Maghrib interval is ${Math.floor(minutes/60)} h ${minutes%60} min. Countdown format is hours, minutes and seconds.</small>
 ${btn('jamaat',icon('bell')+(db.jamaat?' Jamaat times & alerts':' Set jamaat times & alerts'),'soft full')}
 ${btn('sunGuide','Duha, forbidden times & night '+icon('right'),'soft full')}`
}
function sunGuide(c){
 const {data,time,clockLabel,duha,night,now,avoid,margins}=c;
 const interval=w=>{
  if(!w)return 'Check locally';
  return time(w.from)+' – '+time(w.to)
 };
 const progress=w=>!w||now>=w.to?'':now<w.from?'Starts in '+timerText(w.from,now):timerText(w.to,now)+' left';
 const windows=avoid.map(w=>{
  const current=w.from<=now&&now<w.to;
  return guideRow(w.label+(current?' · Now':''),interval(w),progress(w),current?'avoid-now':'')
 }).join('');
 const bearing=adhan.Qibla(new adhan.Coordinates(data.place.lat,data.place.lon));
 const bearingText=Number.isFinite(bearing)?(Math.round(bearing)+360)%360+'° from true north':'Check locally';
 return `<div class="solar-band">${guideRow('Sunrise',time(data.sunrise))}${guideRow('Duha · Ishraq',interval(duha),progress(duha))}${guideRow('Sunset',time(data.sunset))}</div>
 <div class="avoid-band"><h3>Forbidden prayer times</h3><small>Estimated caution windows</small>${windows}
 ${naflGuide(c)}
 <p>After Fajr, the guidance includes sunrise until the sun has risen sufficiently. If today’s Asr is still due, do not skip it because of this warning.</p>
 <small>School and local guidance can differ, including for Qaza. These estimates never block logging.</small></div>
 <div><h3>${now<data.values[0]?'Before dawn':'Tonight'}</h3>
 ${night?guideRow('Middle of night',clockLabel(night.mid))+guideRow('Last third · Tahajjud',clockLabel(night.third),progress({from:night.third,to:night.end}))+guideRow('Fajr · Suhoor ends',clockLabel(night.end)):'<small>Check local night times.</small>'}
 <small>Night is measured from sunset to the following Fajr.</small></div>
 ${guideRow('Qibla',bearingText,'Bearing only')}
 <small>Duha starts ${margins.rise} min after sunrise and ends ${margins.noon} min before solar noon (${time(data.zenith)}). The last caution begins ${margins.set} min before sunset. Adjust these margins in settings.</small>`
}
function weekTimes(c){
 const {time,otherDay,margins}=c;
 const rows=Array.from({length:7},(_,i)=>{
  const day=otherDay(i),iso=shiftPrayerDate(c.data.local,i);
  const label=i?fmt(iso):'Today';
  if(!day)return `<p>${label} · Check locally</p>`;
  const {duha}=dayWindows(day,margins);
  const values=day.values.map(time);
  const row=(n,t)=>guideRow(n,t);
  return `<details><summary><b>${label}</b><span>${values[0]}</span><span>${values[4]}</span></summary>
   ${row('Sunrise',time(day.sunrise))}${row('Duha · est.',duha?time(duha.from)+' – '+time(duha.to):'Check locally')}
   ${row(timeName('Dhuhr',iso),values[2])}${row('Asr',values[3])}${row('Sunset',time(day.sunset))}${row('Isha',values[5]+(zoneDate(c.data.place.zone,day.values[5])>iso?' (+1)':''))}</details>`
 }).join('');
 return `<div class="fast-week"><div><span>Date</span><span>Fajr<br>Suhoor ends</span><span>Maghrib<br>Iftar</span></div>${rows}</div><small>Tap a day for the other times. A (+1) means the next day.</small>`
}
function showPrayerPane(pane){
 const box=$('#prayerPane');
 if(!box)return;
 const data=schedule();
 const oldDate=box.dataset.date;
 const opened=[...box.querySelectorAll('details')].map(d=>d.open);
 box.dataset.pane=pane;
 for(const tab of sheet.querySelectorAll('[data-act=prayerPane]'))tab.setAttribute('aria-pressed',String(tab.dataset.value===pane));
 if(!data||data.error){
  box.innerHTML='<p>Times unavailable. Check your location and time zone.</p>';return
 }
 const c=prayerContext(data);
 const location=esc(placeLabel(data.place)),source=db.place.mode==='auto'&&positionFix?.timestamp?' · Fix at '+c.time(positionFix.timestamp):'';
 box.dataset.date=data.local;
 box.innerHTML=`<div class="between guide-date"><b>${location}</b><small>${fmt(data.local)}</small></div>
 ${pane==='sun'?sunGuide(c):pane==='week'?weekTimes(c):todayTimes(c)}
 <small>${esc(data.place.zone)}${source} · ${esc(db.place.method)} · ${db.place.asr==='hanafi'?'Hanafi':'Standard'} Asr. Check estimates with your mosque, especially when travelling.</small>`;
 if(oldDate===data.local)box.querySelectorAll('details').forEach((d,i)=>d.open=!!opened[i]);
}
function timetable(pane='today'){
 const data=schedule();
 if(!data||data.error)return locationForm();
 const tabs=[['today','Today'],['sun','Sun & night'],['week','7 days']];
 modal('Prayer times',`<div class="time-tabs">${tabs.map(([v,t])=>btn('prayerPane',t,'',v)).join('')}</div>
 <div id="prayerPane" class="stack"></div>${btn('place','Location & calculation settings','soft')}`);
 showPrayerPane(pane)
}
function updateCountdowns(){
 if(document.hidden||!db)return;
 const now=Date.now();
 for(const counter of document.querySelectorAll('[data-countdown]')){
  const digits=prayerCountdown(+counter.dataset.countdown,now);
  if(counter.textContent!==digits)counter.textContent=digits
 }
}
function marginFields(){
 const m=db.prayerMargins||defaultMargins;
 const input=(label,key)=>field(label,key,m[key],'number','required min="1" max="90" step="1" inputmode="numeric"');
 return `<section class="margin-settings"><h3>Prayer caution windows</h3>
 <small>Estimates in minutes. Match your local guidance. These margins also set the Duha window.</small>
 ${input('After sunrise','rise')}${input('Before solar noon until Dhuhr','noon')}${input('Before sunset','set')}
 ${btn('resetMargins','Use default margins','text')}</section>`
}
function readMargins(form){
 const margins={};
 for(const key of Object.keys(defaultMargins)){
  const n=Number(form.elements.namedItem(key).value);
  if(!Number.isInteger(n)||n<1||n>90)throw Error('Enter a whole number from 1 to 90 for each margin.');
  margins[key]=n
 }
 return margins
}
