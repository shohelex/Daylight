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
const noSign='<svg class="no-sign" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19"/><path d="M10.6 10.6L37.4 37.4"/></svg>';
const lunarText=l=>l.day+' '+hijriMonths[l.month-1]+' '+l.year;
// The fast that comes next: today's until Maghrib, then tomorrow's.
const fastDay=c=>c.iftar?.day||c.data.local;
function fastBan(c){
 const day=fastDay(c),zone=c.data.place.zone,ban=noFast(day,zone);
 if(!ban||ban.ask)return '';
 let again=plus(day,1);while(isBanned(again,zone))again=plus(again,1);
 return `<span class="no-fast">${noSign}<span><b>Fasting is forbidden ${day===c.data.local?'today':'tomorrow'}</b>
  <span>${ban.name} · ${lunarText(ban)}</span><small>You can fast again from ${fmt(again)}</small></span></span>`
}
function eidQuestion(c){
 const day=fastDay(c),ban=noFast(day,c.data.place.zone);
 // An answer stays on the card with its undo until the day it was given for is over.
 const own=ownMoon();
 if(own?.date===day)return `<div class="eid-check"><small>You answered: ${fmt(day)} is ${ban?.name||lunarText(own)}.</small>${btn('eidUndo','Undo','soft')}</div>`;
 const when=day===c.data.local?'today':'tomorrow';
 if(ban?.no&&!ban.ask&&ban.source==='announced')return announcedLine(when,ban.name);
 // Settled by the checks. Clouds can still change it, so the announcement can be confirmed or corrected by hand.
 if(ban?.no&&!ban.ask&&ban.source!=='own')return `<div class="eid-check two"><small>The checks agree. The announcement decides.</small>${btn('eid','Confirm','soft',day+'|yes')}${btn('eid','Not Eid','soft',day+'|no')}</div>`;
 if(!ban?.ask)return ban?'':monthQuestion(day,when,c.data.place.zone);
 const adha=ban.month===12;
 return `<div class="eid-question">${noSign}<div><b>Is ${when} ${ban.name}?</b><small>The checks do not agree yet. Answer when it is announced. The times stay until then.</small>
  <div>${btn('eid','Yes, it is Eid','primary',day+'|yes')}${btn('eid',adha?'No, 9 Dhu al-Hijjah':'No, '+ban.no+(ban.no===2?' Shawwal':' Ramadan'),'soft',day+'|no')}</div></div></div>`
}
const announcedLine=(when,name)=>`<div class="eid-check"><small>Announced: ${when} is ${name}.</small>${btn('profile','Change','soft')}</div>`;
// Every other month in one line: the evening after the 29th is confirmed or corrected the same way.
function monthQuestion(day,when,zone){
 const end=monthEnd(day,zone);if(!end||end.by==='own'||(end.ask&&hijriOffset(zone)))return '';
 const name=l=>l.month===10&&l.day===1?'Eid al-Fitr':l.day+' '+hijriMonths[l.month-1],pick=(l,label)=>btn('moon',label,'soft',[day,l.day,l.month,l.year].join('|'));
 const [shown,other]=end.first?[end.next,end.last]:[end.last,end.next];
 if(end.by==='announced')return announcedLine(when,name(shown));
 return end.ask?`<div class="eid-check two"><small>Is ${when} ${name(end.next)}? The checks do not agree yet. Answer when it is announced.</small>${pick(end.next,'Yes')}${pick(end.last,'No, '+name(end.last))}</div>`:
  `<div class="eid-check two"><small>${when==='today'?'Today':'Tomorrow'} is ${name(shown)}. The checks agree. The announcement decides.</small>${pick(shown,'Confirm')}${pick(other,'No, '+name(other))}</div>`
}
function fastCards(c){
 const ban=fastBan(c);if(ban)return ban;
 const {data,now,fajr,iftar,time,relative}=c;
 // Keep the cutoff message separate so both clocks always point forward.
 const justReached=at=>now>=+at&&now<+at+60000;
 const note=justReached(data.values[0])?'Suhoor ended · Fajr has begun':
  justReached(data.values[4])?'Iftar now · Maghrib has begun':'';
 const first=fajr&&(!iftar||fajr.at<iftar.at)?fajr:iftar;
 const tile=(label,prayer,event)=>{
  const at=event?.at,soon=!!event&&event===first;
  // On 9 Dhu al-Hijjah the fast of today goes on while tomorrow has none.
  const off=event&&event.day!==fastDay(c)&&noFast(event.day,data.place.zone);
  if(off&&!off.ask)return `<span class="fast-time fast-off"><span class="fast-name">No fasting</span><span class="fast-day">${relative(at)}</span><span class="fast-clock">${noSign}</span><span class="fast-left">${off.name}</span></span>`;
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
// The Salah whose time it is now. Fajr ends at sunrise and Duha is Nafl. In the caution times there is none.
function currentSalah(c){
 const {data,active,next,activeFajr,activeDuha,duha,caution}=c;
 if(active&&(active.name!=='Fajr'||activeFajr))return {name:timeName(active.name,active.day),until:activeFajr?+data.values[1]:next?.at};
 if(activeDuha)return {name:'Duha',note:'Nafl · ',until:duha.to};
 return {name:'None',until:caution?.to}
}
function prayerHeadline(c){
 const {data,now,next,clockLabel,time}=c,current=currentSalah(c),{until}=current;
 // A second countdown only where the current time ends before the next Salah begins.
 const early=until&&until!==next?.at;
 return `<span class="prayer-lead${now<data.sunrise||now>=data.sunset?' after-dark':''}">
  <span class="lead-main"><span class="kicker">Current Salah</span><span class="lead-label">${current.name}</span>${until?`<small>${current.note||''}${current.note?'until':'Until'} ${time(until)}</small>${early?'<small>'+timerText(until,now)+' left</small>':''}`:''}</span>
  ${solarPath(c)}
  <span class="lead-watch"><span class="kicker">Next Salah</span><span class="lead-label">${next?timeName(next.name,next.day):'Check locally'}</span>${next?timerText(next.at,now)+'<small>'+clockLabel(next.at)+'</small>':''}</span>${icon('right')}</span>`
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
 ${btn('times',prayerHeadline(c)+fastCards(c),'watch full')}${eidQuestion(c)}
 ${btn('sunGuide',`<span class="sun-times">${solar('Sunrise',time(data.sunrise))}${solar('Duha · est.',range)}${solar('Sunset',time(data.sunset))}</span>
 <span class="sun-link">${prayerHint(c)}${icon('right')}</span>`,'sun-summary full'+(c.caution?' during-caution':''))}
 </div>${forbiddenSummary(c)}`
}
function guideRow(name,when,hint='',cls=''){
 return `<div class="guide-row ${cls}"><span>${name}${hint?'<small>'+hint+'</small>':''}</span><b>${when}</b></div>`
}
function todayTimes(c){
 const {data,now,clockLabel,time,next,active,activeFajr}=c;
 const jamaats=salahTimes(data,db.jamaat,db.jumuah);
 const rows=data.values.map((date,i)=>{
  const at=+date,soon=next?.at===at,current=active?.at===at&&(i!==0||activeFajr);
  const label=(i===1?'Sunrise · Fajr ends':timeName(timetableNames[i],data.local))+(current?' · Now':soon?' · Next':'');
  let hint=at>now?'in '+timerText(at,now):now-at<60000?'Now':'';
  if(i===0&&activeFajr)hint='Until sunrise · '+timerText(data.values[1],now);
  if(i===2&&now>=at&&now<data.values[3])hint='Until Asr · '+timerText(data.values[3],now);
  if(i===3&&now>=at&&now<data.sunset)hint='Until sunset · '+timerText(data.sunset,now);
  if(i===4&&now>=at&&now<data.values[5])hint='Until Isha · '+timerText(data.values[5],now);
  if(i===5&&current&&next)hint='Until Fajr · '+timerText(next.at,now);
  if(i===1&&at!==+data.sunrise)hint='Method cutoff · Sun rises '+time(data.sunrise);
  if(i===4&&+data.sunset!==at)hint='Sunset '+time(data.sunset)+(hint?' · '+hint:'');
  const jamaat=i===1?null:jamaats[i?i-1:0].jamaat;
  if(jamaat)hint='Jamaat '+time(jamaat)+(hint?' · '+hint:'');
  return guideRow(label,clockLabel(date),hint,current?'current':soon?'upcoming':'')
 }).join('');
 const tail=next&&next.day!==data.local?guideRow(timeName(next.name,next.day)+' · Next',clockLabel(next.at),'in '+timerText(next.at,now),'upcoming'):'';
 const minutes=Math.round((data.values[4]-data.values[0])/60000);
 const ban=noFast(fastDay(c),data.place.zone),question=eidQuestion(c);
 // Bukhari 1991 and Muslim 2674 for the two Eids. Muslim 2677 and Abu Dawud 2419 for the days of Tashriq.
 const sources=ban?.name==='Day of Tashriq'?['e1|2562','e2|2418']:['e0|1999','e1|2559'];
 const why=ban&&!ban.ask?`<div class="no-fast-why">${sources.map(ref=>{const [k,n]=ref.split('|');return btn('read',icon('library')+' '+esc(refText(k,+n)),'text',ref)}).join('')}
 ${ban.source==='own'?'':btn('profile','Wrong Hijri date? Correct it','text')}</div>`:'';
 return `<div class="fast-block">${fastCards(c)}${question}</div>${why}${ban||question?checkList(fastDay(c),data.place.zone,!question):''}<div>${rows}${tail}</div>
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
 ${night?guideRow('Middle of night',clockLabel(night.mid))+guideRow('Last third · Tahajjud',clockLabel(night.third),progress({from:night.third,to:night.end}))+guideRow(isBanned(zoneDate(data.place.zone,night.end),data.place.zone)?'Fajr':'Fajr · Suhoor ends',clockLabel(night.end)):'<small>Check local night times.</small>'}
 <small>Night is measured from sunset to the following Fajr.</small></div>
 ${guideRow('Qibla',bearingText,'Bearing only')}
 <small>Duha starts ${margins.rise} min after sunrise and ends ${margins.noon} min before solar noon (${time(data.zenith)}). The last caution begins ${margins.set} min before sunset. Adjust these margins in settings.</small>`
}
function weekTimes(c){
 const {time,otherDay,margins}=c;
 const rows=Array.from({length:7},(_,i)=>{
  const day=otherDay(i),iso=shiftPrayerDate(c.data.local,i);
  const ban=noFast(iso,c.data.place.zone);
  const label=(i?fmt(iso):'Today')+(ban?`<small class="no-fast-day">${noSign}${ban.ask?'Eid, if announced':ban.name}</small>`:'');
  if(!day)return `<p>${label} · Check locally</p>`;
  const {duha}=dayWindows(day,margins);
  const values=day.values.map(time);
  const row=(n,t)=>guideRow(n,t);
  return `<details><summary><b>${label}</b><span>${values[0]}</span><span>${values[4]}</span></summary>
   ${row('Sunrise',time(day.sunrise))}${row('Duha · est.',duha?time(duha.from)+' – '+time(duha.to):'Check locally')}
   ${row(timeName('Dhuhr',iso),values[2])}${row('Asr',values[3])}${row('Sunset',time(day.sunset))}${row('Isha',values[5]+(zoneDate(c.data.place.zone,day.values[5])>iso?' (+1)':''))}</details>`
 }).join('');
 return `<div class="fast-week"><div><span>Date</span><span>Fajr<br>Suhoor ends</span><span>Maghrib<br>Iftar</span></div>${rows}</div><small>Tap a day for the other times. A (+1) means the next day. The forbidden sign marks days without a fast.</small>`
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
