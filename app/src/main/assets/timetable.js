'use strict';
// Only refresh the digits each second. Recompute boundaries on the minute,
// when the location changes and when the app returns to the foreground.
function prayerContext(data,now=Date.now()){
 const {place,local}=data;
 const fmtTime=new Intl.DateTimeFormat(locale,{timeZone:place.zone,hour:'numeric',minute:'2-digit',hour12:true});
 const time=ms=>inOrder(fmtTime.format(ms));
 const relative=ms=>{
  const day=zoneDate(place.zone,ms);
  if(day===local)return '';
  if(day===shiftPrayerDate(local,1))return tr('Tomorrow');
  return day<local?tr('Yesterday'):short(day)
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
const lunarText=l=>num(l.day)+' '+hijriMonths[l.month-1]+' '+num(l.year);
// The fast that comes next: today's until Maghrib, then tomorrow's.
const fastDay=c=>c.iftar?.day||c.data.local;
function fastBan(c){
 const day=fastDay(c),zone=c.data.place.zone,ban=noFast(day,zone);
 if(!ban||ban.ask)return '';
 let again=plus(day,1);while(isBanned(again,zone))again=plus(again,1);
 return `<span class="no-fast">${noSign}<span><b>${day===c.data.local?tr('Fasting is forbidden today'):tr('Fasting is forbidden tomorrow')}</b>
  <span>${ban.name} · ${lunarText(ban)}</span><small>${tr('You can fast again from {0}',fmt(again))}</small></span></span>`
}
function eidQuestion(c){
 const day=fastDay(c),ban=noFast(day,c.data.place.zone);
 // An answer stays on the card with its undo until the day it was given for is over.
 const own=ownMoon();
 if(own?.date===day)return `<div class="eid-check"><small>${tr('You answered: {0} is {1}.',fmt(day),ban?.name||lunarText(own))}</small>${btn('eidUndo',tr('Undo'),'soft')}</div>`;
 const when=day===c.data.local;
 if(ban?.no&&!ban.ask&&ban.source==='announced')return announcedLine(when,ban.name);
 // Settled by the checks. Clouds can still change it, so the announcement can be confirmed or corrected by hand.
 if(ban?.no&&!ban.ask&&ban.source!=='own')return `<div class="eid-check two"><small>${tr('The checks agree. The announcement decides.')}</small>${btn('eid',tr('Confirm'),'soft',day+'|yes')}${btn('eid',tr('Not Eid'),'soft',day+'|no')}</div>`;
 if(!ban?.ask)return ban?'':monthQuestion(day,when,c.data.place.zone);
 const adha=ban.month===12;
 return `<div class="eid-question">${noSign}<div><b>${when?tr('Is today {0}?',ban.name):tr('Is tomorrow {0}?',ban.name)}</b><small>${tr('The checks do not agree yet. Answer when it is announced. The times stay until then.')}</small>
  <div>${btn('eid',tr('Yes, it is Eid'),'primary',day+'|yes')}${btn('eid',tr('No, {0}',adha?num(9)+' '+hijriMonths[11]:num(ban.no)+' '+hijriMonths[ban.no===2?9:8]),'soft',day+'|no')}</div></div></div>`
}
const announcedLine=(when,name)=>`<div class="eid-check"><small>${when?tr('Announced: today is {0}.',name):tr('Announced: tomorrow is {0}.',name)}</small>${btn('profile',tr('Change'),'soft')}</div>`;
// Every other month in one line: the evening after the 29th is confirmed or corrected the same way.
function monthQuestion(day,when,zone){
 const end=monthEnd(day,zone);if(!end||end.by==='own'||(end.ask&&hijriOffset(zone)))return '';
 const name=l=>l.month===10&&l.day===1?tr('Eid al-Fitr'):num(l.day)+' '+hijriMonths[l.month-1],pick=(l,label)=>btn('moon',label,'soft',[day,l.day,l.month,l.year].join('|'));
 const [shown,other]=end.first?[end.next,end.last]:[end.last,end.next];
 if(end.by==='announced')return announcedLine(when,name(shown));
 return end.ask?`<div class="eid-check two"><small>${when?tr('Is today {0}?',name(end.next)):tr('Is tomorrow {0}?',name(end.next))} ${tr('The checks do not agree yet. Answer when it is announced.')}</small>${pick(end.next,tr('Yes'))}${pick(end.last,tr('No, {0}',name(end.last)))}</div>`:
  `<div class="eid-check two"><small>${when?tr('Today is {0}.',name(shown)):tr('Tomorrow is {0}.',name(shown))} ${tr('The checks agree. The announcement decides.')}</small>${pick(shown,tr('Confirm'))}${pick(other,tr('No, {0}',name(other)))}</div>`
}
function fastCards(c){
 const ban=fastBan(c);if(ban)return ban;
 const {data,now,fajr,iftar,time,relative}=c;
 // Keep the cutoff message separate so both clocks always point forward.
 const justReached=at=>now>=+at&&now<+at+60000;
 const note=justReached(data.values[0])?`${tr('Suhoor ended')} · ${tr('Fajr has begun')}`:
  justReached(data.values[4])?`${tr('Iftar now')} · ${tr('Maghrib has begun')}`:'';
 const first=fajr&&(!iftar||fajr.at<iftar.at)?fajr:iftar;
 const tile=(label,prayer,event)=>{
  const at=event?.at,soon=!!event&&event===first;
  // On 9 Dhu al-Hijjah the fast of today goes on while tomorrow has none.
  const off=event&&event.day!==fastDay(c)&&noFast(event.day,data.place.zone);
  if(off&&!off.ask)return `<span class="fast-time fast-off"><span class="fast-name">${tr('No fasting')}</span><span class="fast-day">${relative(at)}</span><span class="fast-clock">${noSign}</span><span class="fast-left">${off.name}</span></span>`;
  const day=event?relative(at)||tr('Today'):'';
  return `<span class="fast-time${soon?' fast-next':''}">
   <span class="fast-name">${label}</span>
   <span class="fast-day">${day?day+' · ':''}${prayer}</span>
   <b class="fast-clock">${event?time(at):tr('Unavailable')}</b>
   <span class="fast-left">${event?(soon?tr('Next in {0}',timerText(at,now)):tr('In {0}',timerText(at,now))):tr('Check locally')}</span>
  </span>`
 };
 return `<span class="fast-pair">${tile(tr('Suhoor ends'),tr('Fajr'),fajr)}${tile(tr('Iftar'),tr('Maghrib'),iftar)}</span>${note?'<span class="fast-notice" role="status">'+note+'</span>':''}`
}
function naflGuide(c){
 const {time,avoid,data}=c;
 return `<span class="nafl-guide"><b>${tr('Avoid general Nafl')}</b>
  <span>${tr('After praying Fajr')} <strong>${tr('until {0}',time(avoid[0].to))}</strong></span>
  <span>${tr('After praying Asr')} <strong>${tr('until {0}',time(data.sunset))}</strong></span></span>`
}
function forbiddenSummary(c){
 const ranges=c.avoid.map(w=>{
  const current=w.from<=c.now&&c.now<w.to;
  return `<span class="caution-line${current?' active-window':''}"><span>${w.label}${current?` · ${tr('Now')}`:''}</span>
   <b>${c.time(w.from)} – ${c.time(w.to)}</b></span>`
 }).join('');
 return btn('forbidden',`<span class="between"><b>${tr('Forbidden prayer times')}</b><small>${tr('Estimates')} ${icon('right')}</small></span>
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
const timeName=(name,day)=>name==='Dhuhr'&&isFriday(day)?tr('Jumu’ah'):tr(name);
// The Salah whose time it is now. Fajr ends at sunrise and Duha is Nafl. In the caution times there is none.
function currentSalah(c){
 const {data,active,next,activeFajr,activeDuha,duha,caution}=c;
 if(active&&(active.name!=='Fajr'||activeFajr))return {name:timeName(active.name,active.day),until:activeFajr?+data.values[1]:next?.at};
 if(activeDuha)return {name:tr('Duha'),note:true,until:duha.to};
 return {name:tr('None'),until:caution?.to}
}
function prayerHeadline(c){
 const {data,now,next,clockLabel,time}=c,current=currentSalah(c),{until}=current;
 // A second countdown only where the current time ends before the next Salah begins.
 const early=until&&until!==next?.at;
 return `<span class="prayer-lead${now<data.sunrise||now>=data.sunset?' after-dark':''}">
  <span class="lead-main"><span class="kicker">${tr('Current Salah')}</span><span class="lead-label">${current.name}</span>${until?`<small>${current.note?tr('Nafl')+' · '+tr('until {0}',time(until)):tr('Until {0}',time(until))}</small>${early?`<small>${tr('{0} left',timerText(until,now))}</small>`:''}`:''}</span>
  ${solarPath(c)}
  <span class="lead-watch"><span class="kicker">${tr('Next Salah')}</span><span class="lead-label">${next?timeName(next.name,next.day):tr('Check locally')}</span>${next?timerText(next.at,now)+'<small>'+clockLabel(next.at)+'</small>':''}</span>${icon('right')}</span>`
}
// The prayer whose time has begun but whose jamaat has not.
function comingJamaat(c){
 const list=salahTimes(c.data,db.jamaat,db.jumuah),i=list.findIndex(x=>x.jamaat!==null&&x.from<=c.now&&c.now<x.jamaat);
 return i<0?null:{name:i===1&&isFriday(c.data.local)?tr('Jumu’ah'):tr('{0} jamaat',jamaatNames[i]),at:list[i].jamaat}
}
function prayerHint(c){
 const {caution,nextCaution,activeDuha,duha,inThird,night,now,time,clockLabel}=c;
 if(caution)return `<span class="caution-now">${caution.label} · ${tr('Caution until {0}',time(caution.to))}</span>`;
 const jamaat=comingJamaat(c);
 if(jamaat)return `<span>${jamaat.name} ${time(jamaat.at)} · ${tr('in {0}',timerText(jamaat.at,now))}</span>`;
 if(activeDuha)return `<span>${tr('Duha open')} · ${tr('{0} left',timerText(duha.to,now))}</span>`;
 if(inThird)return `<span>${tr('Last third of the night')} · ${tr('{0} left',timerText(night.end,now))}</span>`;
 if(nextCaution)return `<span>${tr('Next caution')} · ${nextCaution.label} · ${clockLabel(nextCaution.from)}</span>`;
 return `<span>${tr('Check local guidance for caution times')}</span>`
}
function timePanel(data=schedule()){
 if(!data||data.error)return btn('place',`<span class="grow">${data?.error?tr('Check location and time zone'):db.place?missingLocation():tr('Set up prayer & fasting times')}</span>${icon('right')}`,'soft full left setup');
 const c=prayerContext(data),{time,duha}=c;
 const range=duha?time(duha.from)+' – '+time(duha.to):tr('Check locally');
 const solar=(label,at)=>`<span><small>${label}</small><b>${at}</b></span>`;
 return `<div class="prayer-face">
 ${btn('times',prayerHeadline(c)+fastCards(c),'watch full')}${eidQuestion(c)}
 ${btn('sunGuide',`<span class="sun-times">${solar(tr('Sunrise'),time(data.sunrise))}${solar(`${tr('Duha')} · ${tr('est.')}`,range)}${solar(tr('Sunset'),time(data.sunset))}</span>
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
  const label=(i===1?`${tr('Sunrise')} · ${tr('Fajr ends')}`:timeName(timetableNames[i],data.local))+(current?` · ${tr('Now')}`:soon?` · ${tr('Next')}`:'');
  let hint=at>now?tr('in {0}',timerText(at,now)):now-at<60000?tr('Now'):'';
  if(i===0&&activeFajr)hint=`${tr('Until sunrise')} · ${timerText(data.values[1],now)}`;
  if(i===2&&now>=at&&now<data.values[3])hint=`${tr('Until Asr')} · ${timerText(data.values[3],now)}`;
  if(i===3&&now>=at&&now<data.sunset)hint=`${tr('Until sunset')} · ${timerText(data.sunset,now)}`;
  if(i===4&&now>=at&&now<data.values[5])hint=`${tr('Until Isha')} · ${timerText(data.values[5],now)}`;
  if(i===5&&current&&next)hint=`${tr('Until Fajr')} · ${timerText(next.at,now)}`;
  if(i===1&&at!==+data.sunrise)hint=`${tr('Method cutoff')} · ${tr('Sun rises {0}',time(data.sunrise))}`;
  if(i===4&&+data.sunset!==at)hint=tr('Sunset {0}',time(data.sunset))+(hint?' · '+hint:'');
  const jamaat=i===1?null:jamaats[i?i-1:0].jamaat;
  if(jamaat)hint=tr('Jamaat {0}',time(jamaat))+(hint?' · '+hint:'');
  return guideRow(label,clockLabel(date),hint,current?'current':soon?'upcoming':'')
 }).join('');
 const tail=next&&next.day!==data.local?guideRow(`${timeName(next.name,next.day)} · ${tr('Next')}`,clockLabel(next.at),tr('in {0}',timerText(next.at,now)),'upcoming'):'';
 const minutes=Math.round((data.values[4]-data.values[0])/60000);
 const ban=noFast(fastDay(c),data.place.zone),question=eidQuestion(c);
 // Bukhari 1991 and Muslim 2674 for the two Eids. Muslim 2677 and Abu Dawud 2419 for the days of Tashriq.
 const sources=ban?.name===tr('Day of Tashriq')?['e1|2562','e2|2418']:['e0|1999','e1|2559'];
 const why=ban&&!ban.ask?`<div class="no-fast-why">${sources.map(ref=>{const [k,n]=ref.split('|');return btn('read',icon('library')+' '+esc(refText(k,+n)),'text',ref)}).join('')}
 ${ban.source==='own'?'':btn('profile',tr('Wrong Hijri date? Correct it'),'text')}</div>`:'';
 return `<div class="fast-block">${fastCards(c)}${question}</div>${why}${ban||question?checkList(fastDay(c),data.place.zone,!question):''}<div>${rows}${tail}</div>
 <small>${tr('Witr follows Isha. Today’s Fajr to Maghrib interval is {0} h {1} min. Countdown format is hours, minutes and seconds.',Math.floor(minutes/60),minutes%60)}</small>
 ${btn('jamaat',icon('bell')+(db.jamaat?` ${tr('Jamaat times & alerts')}`:` ${tr('Set jamaat times & alerts')}`),'soft full')}
 ${btn('sunGuide',`${tr('Duha, forbidden times & night')} ${icon('right')}`,'soft full')}`
}
function sunGuide(c){
 const {data,time,clockLabel,duha,night,now,avoid,margins}=c;
 const interval=w=>{
  if(!w)return tr('Check locally');
  return time(w.from)+' – '+time(w.to)
 };
 const progress=w=>!w||now>=w.to?'':now<w.from?tr('Starts in {0}',timerText(w.from,now)):tr('{0} left',timerText(w.to,now));
 const windows=avoid.map(w=>{
  const current=w.from<=now&&now<w.to;
  return guideRow(w.label+(current?` · ${tr('Now')}`:''),interval(w),progress(w),current?'avoid-now':'')
 }).join('');
 const bearing=adhan.Qibla(new adhan.Coordinates(data.place.lat,data.place.lon));
 const bearingText=Number.isFinite(bearing)?tr('{0}° from true north',(Math.round(bearing)+360)%360):tr('Check locally');
 return `<div class="solar-band">${guideRow(tr('Sunrise'),time(data.sunrise))}${guideRow(`${tr('Duha')} · ${tr('Ishraq')}`,interval(duha),progress(duha))}${guideRow(tr('Sunset'),time(data.sunset))}</div>
 <div class="avoid-band"><h3>${tr('Forbidden prayer times')}</h3><small>${tr('Estimated caution windows')}</small>${windows}
 ${naflGuide(c)}
 <p>${tr('After Fajr, the guidance includes sunrise until the sun has risen sufficiently. If today’s Asr is still due, do not skip it because of this warning.')}</p>
 <small>${tr('School and local guidance can differ, including for Qaza. These estimates never block logging.')}</small></div>
 <div><h3>${now<data.values[0]?tr('Before dawn'):tr('Tonight')}</h3>
 ${night?guideRow(tr('Middle of night'),clockLabel(night.mid))+guideRow(`${tr('Last third')} · ${tr('Tahajjud')}`,clockLabel(night.third),progress({from:night.third,to:night.end}))+guideRow(isBanned(zoneDate(data.place.zone,night.end),data.place.zone)?tr('Fajr'):`${tr('Fajr')} · ${tr('Suhoor ends')}`,clockLabel(night.end)):`<small>${tr('Check local night times.')}</small>`}
 <small>${tr('Night is measured from sunset to the following Fajr.')}</small></div>
 ${guideRow(tr('Qibla'),bearingText,tr('Bearing only'))}
 <small>${tr('Duha starts {0} min after sunrise and ends {1} min before solar noon ({2}). The last caution begins {3} min before sunset. Adjust these margins in settings.',margins.rise,margins.noon,time(data.zenith),margins.set)}</small>`
}
function weekTimes(c){
 const {time,otherDay,margins}=c;
 const rows=Array.from({length:7},(_,i)=>{
  const day=otherDay(i),iso=shiftPrayerDate(c.data.local,i);
  const ban=noFast(iso,c.data.place.zone);
  const label=(i?fmt(iso):tr('Today'))+(ban?`<small class="no-fast-day">${noSign}${ban.ask?tr('Eid, if announced'):ban.name}</small>`:'');
  if(!day)return `<p>${label} · ${tr('Check locally')}</p>`;
  const {duha}=dayWindows(day,margins);
  const values=day.values.map(time);
  const row=(n,t)=>guideRow(n,t);
  return `<details><summary><b>${label}</b><span>${values[0]}</span><span>${values[4]}</span></summary>
   ${row(tr('Sunrise'),time(day.sunrise))}${row(`${tr('Duha')} · ${tr('est.')}`,duha?time(duha.from)+' – '+time(duha.to):tr('Check locally'))}
   ${row(timeName('Dhuhr',iso),values[2])}${row(tr('Asr'),values[3])}${row(tr('Sunset'),time(day.sunset))}${row(tr('Isha'),values[5]+(zoneDate(c.data.place.zone,day.values[5])>iso?' ('+num('+1')+')':''))}</details>`
 }).join('');
 return `<div class="fast-week"><div><span>${tr('Date')}</span><span>${tr('Fajr')}<br>${tr('Suhoor ends')}</span><span>${tr('Maghrib')}<br>${tr('Iftar')}</span></div>${rows}</div><small>${tr('Tap a day for the other times. A ({0}) means the next day. The forbidden sign marks days without a fast.',num('+1'))}</small>`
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
  box.innerHTML=`<p>${tr('Times unavailable. Check your location and time zone.')}</p>`;return
 }
 const c=prayerContext(data);
 const location=esc(placeLabel(data.place)),source=db.place.mode==='auto'&&positionFix?.timestamp?` · ${tr('Fix at {0}',c.time(positionFix.timestamp))}`:'';
 box.dataset.date=data.local;
 box.innerHTML=`<div class="between guide-date"><b>${location}</b><small>${fmt(data.local)}</small></div>
 ${pane==='sun'?sunGuide(c):pane==='week'?weekTimes(c):todayTimes(c)}
 <small>${esc(data.place.zone)}${source} · ${esc(methods.find(m=>m[0]===db.place.method)?.[1]||db.place.method)} · ${tr('{0} Asr. Check estimates with your mosque, especially when travelling.',db.place.asr==='hanafi'?tr('Hanafi'):tr('Standard'))}</small>`;
 if(oldDate===data.local)box.querySelectorAll('details').forEach((d,i)=>d.open=!!opened[i]);
}
function timetable(pane='today'){
 const data=schedule();
 if(!data||data.error)return locationForm();
 const tabs=[['today',tr('Today')],['sun',tr('Sun & night')],['week',tr('7 days')]];
 modal(tr('Prayer times'),`<div class="time-tabs">${tabs.map(([v,t])=>btn('prayerPane',t,'',v)).join('')}</div>
 <div id="prayerPane" class="stack"></div>${btn('place',tr('Location & calculation settings'),'soft')}`);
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
 return `<section class="margin-settings"><h3>${tr('Prayer caution windows')}</h3>
 <small>${tr('Estimates in minutes. Match your local guidance. These margins also set the Duha window.')}</small>
 ${input(tr('After sunrise'),'rise')}${input(tr('Before solar noon until Dhuhr'),'noon')}${input(tr('Before sunset'),'set')}
 ${btn('resetMargins',tr('Use default margins'),'text')}</section>`
}
function readMargins(form){
 const margins={};
 for(const key of Object.keys(defaultMargins)){
  const n=Number(form.elements.namedItem(key).value);
  if(!Number.isInteger(n)||n<1||n>90)throw Error(tr('Enter a whole number from 1 to 90 for each margin.'));
  margins[key]=n
 }
 return margins
}
