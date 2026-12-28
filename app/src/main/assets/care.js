'use strict';
const alerts=window.DaylightAlerts, cloud=window.DaylightBackup;
const stateLabel={unlogged:'Not logged',offered:'Offered on time',missed:'Missed · in Qaza',later:'Add later',madeUp:'Made up'};
let reviewCache='',reviewDates={},lastAlertPlan='',alertError=false;
function timeForClock(day,clock){
 return +new Date(day+'T'+clock+':00');
}
function checkWindows(){
 const place=placeFor(db.place,positionFix);
 if(!place || (db.place.mode==='auto'&&!knownFix(positionFix)))return {};
 const zone=deviceZone(),token=JSON.stringify([today(),zone,place,db.place]);
 if(reviewCache===token)return reviewDates;
 const result={},series={};
 for(const day of range(plus(today(),-1),17)){
  try{
   const noon=new Date(day+'T12:00:00');
   let data=timesFor(db.place,place,noon);
   if(data.local!==day)data=timesFor(db.place,place,new Date(+noon+diff(data.local,day)*86400000));
   if(data.local===day&&zoneDate(zone,data.values[2])===day)series[day]=data.values;
  }catch(e){ /* A daily review remains available if the timetable cannot be resolved. */ }
 }
 for(const [day,v] of Object.entries(series)){
  const tomorrow=series[plus(day,1)];
  if(!tomorrow)continue;
  result[day]=[v[1],v[3],v[4],v[5],tomorrow[0],tomorrow[0]].map(x=>+x+300000);
 }
 reviewCache=token;reviewDates=result;
 return result;
}
function dailyTimes(){
 return Object.fromEntries(range(today(),15).map(day=>[day,timeForClock(day,db.alerts?.clock||'20:00')]));
}
function syncReminders(force=false){
 if(!db||!alerts)return;
 try{
  const enabled=!!db.alerts?.enabled,clock=db.alerts?.clock||'20:00';
  const calendar=!!db.alerts?.calendar&&db.items.some(t=>t.remind);
  if(!enabled&&!calendar&&!force&&!lastAlertPlan)return;
  const checks=enabled&&db.alerts?.checks!==false;
  const times=enabled&&checks?reminderPlan(db,Date.now(),dailyTimes(),checkWindows()):[];
  const place=reminderPlace(),choices={...db.alerts,...salahChoices()},events=enabled?timeQueue(choices,place,db.place,db.prayerMargins,Date.now()):[];
  // Without a known location the phone keeps its last timed alerts, if these choices are unchanged.
  const auto=db.place?.mode==='auto',a=db.alerts||{};
  const basis=JSON.stringify([db.place?.method,db.place?.asr,db.prayerMargins||defaultMargins,a.suhoor,a.iftar,a.solar,choices.salah,choices.lead,choices.jamaat,choices.jumuah]);
  const plan=JSON.stringify({enabled:enabled||calendar,calendar,checks,clock,times,events,auto,awaiting:enabled&&auto&&!place,basis,zone:place?.zone||deviceZone(),moon:!moonFixed(place?.zone||deviceZone())});
  if(force||calendar||plan!==lastAlertPlan){
   alertError=!alerts.replace(plan);
   lastAlertPlan=alertError?'':plan;
  }
 }catch(e){alertError=true}
}
function needsReview(){
 const s=today(),dates=checkWindows(),now=Date.now(),list=[];
 for(const day of [plus(s,-1),s]){
  if(day!==s&&(!db.alerts?.since||db.alerts.since>day))continue;
  const ends=dates[day]||units.map(()=>timeForClock(day,db.alerts?.clock||'20:00'));
  for(const i of dueChecks(db,day,ends,now))if(reviewState(db,day,i)==='unlogged')list.push(dateId(day,i));
 }
 for(const [key,r] of Object.entries(db.reviews||{})){
  if(r.state==='missed'||(r.state==='later'&&r.remindAt<=now))list.push(key);
 }
 return [...new Set(list)];
}
function reviewStrip(){
 const due=needsReview(),later=Object.values(db.reviews||{}).filter(r=>r.state==='later'&&r.remindAt>Date.now()).length;
 const title=due.length?due.length+' to review':later?later+' saved for later':'Review prayers';
 return `<div class="between reviews">${btn('review',icon('calendar')+title,'text')}${btn('alerts',icon('bell')+(alertTrouble().length?' Reminders need attention':' Reminders'),'text')}</div>`;
}
function reviewForm(day=today(),note=''){
 const {sunnah,nafl}=extras(db.logs[day]);
 const status=prayers.map((_,i)=>{
  const key=dateId(day,i),state=reviewState(db,day,i),rec=db.reviews?.[key];
  const later=state==='later'?' · '+new Date(rec.remindAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'';
  const on=prayerOn(db,day,i);
  return btn('reviewOne',`<span class="grow">${on.name} · ${on.units} rakats</span><small>${prayerStatus(db,day,i)}${later}</small>${icon('right')}`,'full left prayer-review '+state,key)
 }).join('');
 const earlier=needsReview().filter(k=>!k.startsWith(day+'|')).sort().reverse();
 modal('Review prayers',`<label>Prayer date<input type="date" name="reviewDay" min="1900-01-01" max="${today()}" value="${day}"></label>
 <p class="small">If you prayed on time, choose the prayer and check Fard or Witr now. Logging later never creates Qaza.</p>
 ${note?`<p class="small" role="status">${esc(note)}</p>`:''}
 <div>${status}${btn('extra',`<span class="grow">Sunnah & Nawafil</span><small>${sunnah||nafl?sunnah+' Sunnah · '+nafl+' Nafl':'Not logged'}</small>${icon('right')}`,'full left prayer-review'+(sunnah||nafl?' offered':''),day)}</div>
 ${earlier.length?`<h3>Other dates to review</h3>${earlier.map(k=>reviewLink(k)).join('')}`:''}
 ${btn('alerts','Reminder settings','soft')}`);
 const field=$('[name=reviewDay]');
 field.onchange=()=>{if(field.value&&field.validity.valid)reviewForm(field.value)};
}
function reviewLink(k){
 const [s,i]=k.split('|');
 return btn('reviewOne',`<span class="grow">${prayerOn(db,s,+i).name} · ${fullDate(s)}</span><small>${stateLabel[reviewState(db,s,+i)]}</small>${icon('right')}`,'prayer-review left full',k);
}
function linkedMisses(){
 const missed=Object.keys(db.reviews||{}).filter(k=>db.reviews[k].state==='missed').sort();
 if(!missed.length)return '';
 return `<section class="panel"><h3>Confirmed misses · ${missed.length}</h3><p class="small">Included in the balance above. Tap a date to log a make-up or correct the entry.</p>
 ${missed.slice(0,3).map(reviewLink).join('')}${missed.length>3?btn('review','See all','text'):''}</section>`;
}
function refreshReview(){
 const box=$('#review-strip');if(db&&box)box.innerHTML=reviewStrip();
}
let deferredAlert=false;
window.refreshChecks=()=>{
 if(!db||!alerts)return;
 syncReminders(true);refreshReview();
 deferredAlert=sheet.open;
 if(!sheet.open&&alerts.takeCalendar?.()){filter='all';pending=false;selected=today();mode='Day';go('calendar')}
 else if(!sheet.open&&alerts.takeReview())reviewForm()
 else if(!sheet.open&&alerts.takeTimetable?.()){go('today');if(schedule()?.values)timetable()}
 else if(!sheet.open&&alerts.takeSalah){
  // A Salah notice opens its own prayer. Its buttons also choose where it was offered.
  const [,day,i,,place]=/^(\d{4}-\d\d-\d\d)\|([0-4])(\|(masjid|home))?$/.exec(alerts.takeSalah())||[];
  if(day&&day<=today()){go('today');prayerForm(day,+i,place)}
 }
};
const adhkarRows=[['kursi','Ayatul Kursi','1×'],['tasbih','SubhanAllah · Alhamdulillah · Allahu Akbar','33 · 33 · 34'],['ainni','Allahumma a’inni ‘ala dhikrika…','3×'],['quls','Al-Ikhlas · Al-Falaq · An-Nas','']];
const adhkarText=`<p class="arabic" lang="ar" dir="rtl" id="kursiText"></p>
 <p class="arabic" lang="ar" dir="rtl">سُبْحَانَ اللَّهِ · الْحَمْدُ لِلَّهِ · اللَّهُ أَكْبَرُ</p>
 <p class="arabic" lang="ar" dir="rtl">اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ</p>
 <p>Allahumma a’inni ‘ala dhikrika wa shukrika wa husni ‘ibadatik</p>
 <small>O Allah, help me in remembering You, in giving You thanks, and worshipping You well. · Sunan Abi Dawud 1522</small>
 <p class="arabic" lang="ar" dir="rtl" id="qulsText"></p>
 <small>Quran 112, 113 and 114 · after every prayer, Sunan Abi Dawud 1523 · three times morning and evening, 5082</small>`;
function prayerForm(s,index,chosen=''){
 const log=db.logs[s]||{},name=prayers[index],related=relatedRows[index],k=dateId(s,index);
 const prior=reviewState(db,s,index),rec=db.reviews?.[k],locked=prior==='madeUp';
 const mainLabel=index===5?'Witr':'Fard',info=log.timing?.[index];
 const doneDay=locked?db.qaza.find(x=>x.id===rec.id)?.day:null;
 const row=(id,label,n,checked)=>`<label class="checkline prayer-check"><input type="checkbox" name="part" value="${id}" ${checked?'checked':''} ${locked&&id==='main'?'disabled':''}><span class="grow">${label}</span><b>${n} rakats</b></label>`;
 // A Friday form holds the rows of Jumu’ah and of Dhuhr, and shows one set.
 const friday=index===1&&isFriday(s)&&!locked,was=isJumuah(log);
 const optional=before=>routine.filter(([id])=>related.includes(id)&&id.endsWith('Before')===before&&(friday||!id.startsWith('jumuah')))
  .map(([id,,n,kind])=>row(id,kind+(before?' before':' after'),n,log.checked?.includes(id))).join('');
 modal(name,`<div class="between"><small>${fullDate(s)}</small><strong id="partTotal" aria-live="polite"></strong></div>
 ${friday?`<fieldset class="offered-at"><legend>Friday prayer</legend><div class="pair">
 <label class="status-option"><input type="checkbox" name="friday" value="jumuah" ${was?'checked':''}>Jumu’ah · Masjid</label>
 <label class="status-option"><input type="checkbox" name="friday" value="dhuhr" ${!was&&(log[1]||info)?'checked':''}>Dhuhr instead</label></div>
 <small>Jumu’ah is 2 rakats in jamaat at the Masjid. If you miss it, pray Dhuhr, 4 rakats.</small></fieldset>`:''}
 ${index<5?`<fieldset class="offered-at" id="whereOffered"><legend>Where did you pray?</legend><div class="pair">
 <label class="status-option"><input type="checkbox" name="place" value="masjid" ${log.at?.[index]==='masjid'?'checked':''}>Masjid · jamaat</label>
 <label class="status-option"><input type="checkbox" name="place" value="home" ${log.at?.[index]==='home'?'checked':''}>Home</label></div>
 <small>A jamaat at a hospital, workplace or anywhere else counts as Masjid.</small></fieldset>`:''}
 <div class="parts">${optional(true)}${row('main',mainLabel+' · on time',units[index],!!log[index]&&!info)}${optional(false)}</div>
 ${locked?`<div class="panel">Made up as Qaza. ${btn('undo','Undo make-up','text',rec.id)}</div>`:`<div class="pair">
 <label class="status-option"><input type="checkbox" name="later" ${prior==='later'?'checked':''}>Add later</label>
 <label class="status-option"><input type="checkbox" name="missed" ${prior==='missed'?'checked':''}>${friday?'Missed both':'Missed'}</label></div>
 <label id="delayBox" hidden>Remind me in<select name="delay">${options([['5','5 minutes'],['15','15 minutes'],['30','30 minutes'],['60','1 hour'],['120','2 hours']],'30')}</select></label>`}
 <label class="checkline status-option"><input type="checkbox" name="prayedLater" ${info||locked?'checked':''} ${locked?'disabled':''}>${friday?'I prayed Dhuhr later':'I prayed later'} · ${units[index]} rakats</label>
 <fieldset class="stack" id="whenOffered" hidden disabled>
 <label>When did you pray?<select name="timingKind" required>${locked?'<option value="after">After the prayer window</option>':options([['','Choose timing'],['within','Later, still within time'],['after','After the window · made up']],info?.kind||'')}</select></label>
 <label>Offered on<input type="date" name="offeredDate" min="${s}" max="${today()}" required value="${doneDay||info?.date||s}"></label>
 ${field('Time offered (optional)','offeredTime',info?.time,'time')}
 <label>Reason (optional)<select name="reason">${options(Object.entries(timingReasons),info?.reason||'')}</select></label>
 </fieldset>
 ${index<5?`<fieldset id="afterSalah"><legend>After Salah</legend>${adhkarRows.map(([id,label,n])=>`<label class="checkline prayer-check"><input type="checkbox" name="adhkar" value="${id}" ${log.adhkar?.[index]?.includes(id)?'checked':''}><span class="grow">${label}</span><b>${id==='quls'?Array(3).fill(qulsTimes(index)).join(' · '):id==='tasbih'?tasbihText():n}</b></label>${id==='tasbih'?tasbihPanel():''}`).join('')}
 <details><summary>Show the words</summary>${adhkarText}</details></fieldset>`:''}
 <div class="qsummary" id="dayPreview"></div>
 <p class="small" id="statusHint" role="status"></p>
 ${prior==='missed'?btn('makeUp','I made up '+name+' · '+units[index]+' rakats','soft',''+k):''}`,'Save '+name,()=>{
   const {next,choice}=draft(),stats=dailyStats(next),old=dailyStats(log);
   const delay=Number(form.elements.delay?.value||30);
   const f=form.elements;
   const details={kind:f.timingKind.value,date:f.offeredDate.value,time:f.offeredTime.value,reason:f.reason.value};
   if(late.checked)checkTiming(s,details);
   commit(()=>late.checked?recordLater(db,s,index,next,details,Date.now()):recordDay(db,s,index,choice,next,Date.now(),delay),()=>{
     // An earlier day opens again so the rest of it can be filled in.
     const done=text=>s===today()?notify(text):reviewForm(s,text);
     if(late.checked)return done(name+' saved · '+(details.kind==='after'?'made up, no outstanding charge.':'within time.'));
    const delta=choice==='missed'&&prior!=='missed'?1:prior==='missed'&&choice!=='missed'?-1:0;
    if(delta)done(name+' Qaza · '+(delta>0?'+1':'−1')+' prayer · '+(delta>0?'+':'−')+units[index]+' rakats');
    else if(choice==='later')done(title()+' saved for later. No new Qaza.');
    else done(stats.total>old.total?'MashaAllah, '+title()+' saved · '+stats.total+' rakats for the day.':title()+' updated.');
   });
 });
 const form=sheet.querySelector('form'),mainCheck=form.querySelector('[value=main]'),later=form.elements.later,missed=form.elements.missed,late=form.elements.prayedLater;
 const fridays=[...form.querySelectorAll('[name=friday]')],picked=()=>fridays.find(box=>box.checked)?.value;
 const forJumuah=()=>friday&&picked()!=='dhuhr'&&!late.checked&&!missed?.checked;
 const title=()=>forJumuah()?'Jumu’ah':name;
 function showFriday(){
  const jumuah=forJumuah(),row=mainCheck.closest('label');
  for(const box of form.querySelectorAll('[name=part]')){
   const [,set,edge]=/^(jumuah|dhuhr)(\w+)$/.exec(box.value)||[],hide=set&&(set==='jumuah')!==jumuah;
   if(!set)continue;
   // A tick moves to the matching row of the other prayer.
   if(hide&&box.checked){form.querySelector('[value='+(jumuah?'jumuah':'dhuhr')+edge+']').checked=true;box.checked=false}
   box.disabled=box.closest('label').hidden=hide
  }
  row.querySelector('span').textContent=(jumuah?'Jumu’ah':'Fard')+' · on time';row.querySelector('b').textContent=(jumuah?2:4)+' rakats';
  $('#whereOffered').hidden=$('#whereOffered').disabled=picked()!=='dhuhr';
  $('#sheetTitle').textContent=title();form.querySelector('[type=submit]').textContent='Save '+title()
 }
 function draft(){
  const parts=new FormData(form).getAll('part');
  const choice=late.checked?(form.elements.timingKind.value==='within'?'offered':'madeUp'):mainCheck.checked?'offered':missed?.checked?'missed':later?.checked?'later':'unlogged';
  const offered=choice==='offered'||choice==='madeUp',data=new FormData(form),jumuah=choice==='offered'&&forJumuah();
  return {next:{...editPrayer(log,index,choice==='offered',parts),...friday?{jumuah:jumuah||undefined}:{},...index<5?placeAndAdhkar(log,index,offered&&(jumuah?'masjid':data.get('place')),offered?data.getAll('adhkar'):[]):{}},choice};
 }
 function preview(){
  if(friday)showFriday();
  const {next,choice}=draft(),stats=dailyStats(next);
  const n=((next[index]||late.checked)?rakatsOf(next,index):0)+sum(routine.filter(([id])=>related.includes(id)&&next.checked.includes(id)).map(row=>row[2]));
  $('#partTotal').textContent=n+' rakats selected';
  if(index<5)$('#afterSalah').hidden=!['offered','madeUp'].includes(choice);
  if(!locked)$('#delayBox').hidden=choice!=='later';
  $('#whenOffered').hidden=$('#whenOffered').disabled=!late.checked;
  const correct=prior==='missed'&&choice!=='missed';
  const settled=units.filter((_,i)=>i===index?late.checked&&form.elements.timingKind.value==='after':reviewState(db,s,i)==='madeUp');
  const completed=stats.prayed+settled.length;
  $('#dayPreview').innerHTML=`<small>${s===today()?'Today':short(s)} · prayers due this day, including make-ups</small><b>${stats.total+sum(settled)} rakats · ${completed}/6 main prayers</b><progress aria-label="Main prayers" value="${completed}" max="6"></progress>`;
  const hints={madeUp:'Undo the make-up first if you meant to record an on-time prayer.',missed:prior==='missed'?'This prayer is already included in Qaza.':'Saving adds 1 '+name+' and '+units[index]+' rakats to Qaza.'+(friday?' If its time has not ended, you can still pray Dhuhr now.':''),later:'Review later. No Qaza is added.'+(db.alerts?.enabled&&alerts?.enabled()?'':' Phone alerts are off. Check Today or enable Reminders.'),offered:'Offered on time, even if logged later. No new Qaza.',unlogged:'You can log this later. Unchecked prayers never add to Qaza.'};
  $('#statusHint').textContent=late.checked?(form.elements.timingKind.value==='after'?'Recorded as made up on the selected date. No outstanding Qaza for this prayer.':form.elements.timingKind.value==='within'?'Counted within time, shown separately in Progress.':'Select whether the prayer window had ended. If you only logged it late, use the on-time box above.'):(correct?'Saving removes 1 '+name+' and '+units[index]+' rakats from Qaza. ':'')+hints[choice];
  const make=form.querySelector('[data-act=makeUp]');if(make)make.hidden=choice!=='missed';
 }
 form.onchange=e=>{
  if(!locked&&[mainCheck,later,missed,late].includes(e.target)&&e.target.checked)
   for(const control of [mainCheck,later,missed,late])if(control!==e.target)control.checked=false;
  if(friday)pickFriday(e.target);
  if(e.target.name==='place')pickPlace(e.target);
  // Where it was offered means nothing once the prayer is no longer marked as offered.
  else if(!mainCheck.checked&&!late.checked)for(const box of places)box.checked=false;
  preview();
 };
 const places=[...form.querySelectorAll('[name=place]')];
 // Jumu’ah needs the Masjid, so its own box answers where it was prayed.
 function pickFriday(box){
  const set=value=>{for(const other of fridays)other.checked=other.value===value};
  if(box.name==='friday'){
   if(!box.checked){if(!picked())mainCheck.checked=late.checked=false;return}
   set(box.value);
   if(box.value==='jumuah')late.checked=false;
   if(!late.checked){mainCheck.checked=true;for(const other of [later,missed])if(other)other.checked=false}
  }else if(late.checked)set('dhuhr');
  else if(!mainCheck.checked)set('');
  else if(!picked())set('jumuah')
 }
 function pickPlace(box){
  if(!box.checked)return;
  for(const other of places)if(other!==box)other.checked=false;
  if(!mainCheck.checked&&!late.checked){mainCheck.checked=true;for(const other of [later,missed])if(other)other.checked=false}
 }
 const suggested=places.find(box=>box.value===chosen);
 if(friday&&chosen){const box=fridays.find(x=>x.value===(chosen==='home'?'dhuhr':'jumuah'));box.checked=true;pickFriday(box)}
 if(suggested&&!(friday&&chosen==='masjid')){suggested.checked=true;pickPlace(suggested)}
 if(index<5)startTasbih(form,preview);
 form.querySelector('#afterSalah details')?.addEventListener('toggle',async()=>{
  const box=$('#kursiText');
  if(box&&!box.textContent)try{box.textContent=(await unpack('q2'))[254][0]}catch{box.textContent='Quran 2:255'}
  const quls=$('#qulsText');
  if(quls&&!quls.textContent)try{quls.innerHTML=(await Promise.all(['q112','q113','q114'].map(unpack))).map(rows=>rows.map(row=>esc(row[0])).join(' ۝ ')).join('<br>')}catch{quls.textContent='Quran 112–114'}
 });
 form.querySelector('[data-act=makeUp]')?.addEventListener('click',e=>{
  e.stopPropagation();
  const {next,choice}=draft();
  if(choice==='missed')logQaza(index,s,next);
 });
 preview();
}
function logQaza(i,day=null,parts=null){
 if(day&&reviewState(db,day,i)!=='missed')return notify('This prayer was already updated.');
 if(!db.balance?.[i])return;
 commit(()=>{
  if(parts)recordDay(db,day,i,'missed',parts,Date.now());
  makeUp(db,i,today(),day);
 },()=>notify('MashaAllah, '+prayers[i]+' made up · −1 prayer · −'+units[i]+' rakats'));
}
function reviewAction(a,v){
 if(a==='review')reviewForm();
 else if(a==='reviewOne'){const [s,i]=v.split('|');prayerForm(s,+i)}

 else if(a==='alerts')reminderForm();
 else if(a==='jamaat'){reminderForm();$('#salahSetup').scrollIntoView({block:'start'})}
 else if(a==='precise')alerts?.requestPrecise?.();
 else if(a==='fixAlert')alerts?.settings?.(v);
 else if(a==='testAlert')notify(alerts?.test()?'A test reminder comes in 10 seconds. You can lock the phone now.':'Check your notification permissions.');
 else return false;
 return true;
}
function backupScreen(){
 let status={};
 if(cloud)try{status=JSON.parse(cloud.status())}catch(e){status.failed=true}
 const label=status.last?new Date(status.last).toLocaleString():'No verified copy yet';
 googleStatus();
 modal('Backup & restore',`${googlePanel()}<h3>Encrypted file</h3>
 <div class="qsummary"><small>${cloud?'Last verified file write':'Portable backup'}</small><b>${cloud?esc(label):'Password protected'}</b>${cloud?`<small>Daily update · ${status.daily?'On':'Off'}</small>`:''}</div>
 ${status.failed?'<p class="error">Could not refresh your file. Check access or save a new copy. Your local records are still here.</p>':''}
 ${status.daily?btn('refreshCopy','Update linked file now','soft full')+btn('stopCopy','Stop daily updates','text'):''}
 ${btn('export','Save a new backup','primary full')}
 ${btn('import','Restore from a file','soft full')}
 <small>Save a copy outside the phone before resetting it. Keep your backup password safe. Your Google login cannot recover a forgotten backup password. Confirm the file has synced in Drive.</small>`)
}
let restoreDraft=null,backupBusy=false;
function showRestore(raw,fromDrive=false){
 if(typeof raw!=='string'||raw.length>4000000)throw Error('Invalid file');
 const candidate=validateArchive(JSON.parse(raw));
 checkReading(candidate);restoreFromDrive=fromDrive;
 const previous=db;
 try{
  db=candidate;
  home();qaza();tasbeehPage();projects(false);noteRows();calendar();
 }finally{db=previous}
 restoreDraft=candidate;
 modal('Review backup',`<p>Restoring replaces the records on this device. Save your current data first if you want to keep it.</p>
 <div class="panel stack"><b>${candidate.projects.length} projects · ${candidate.items.length} planner items · ${candidate.notes?.length||0} notes</b>
 <b>${Object.keys(candidate.logs).length} prayer days</b><b>${candidate.qaza.length} Qaza entries</b>
 <small>${candidate.balance?qazaLabel(candidate.balance)+' remaining':'No Qaza balance configured'}</small></div>
 <small>${candidate.reading?.recent?.length||0} recent reading positions · ${nfmt(savedCounts(candidate))} tasbeeh counts</small>
 <p class="small">Phone alerts and linked file updates will need to be enabled again on this device.</p>
 ${fromDrive&&driveLatest?'<label class="checkline"><input type="checkbox" name="resume" checked>Back up changes to this account daily</label>':''}
 ${btn('cancelRestore','Cancel and keep my data','soft')}`,'Replace with this backup',f=>{
  if(!restoreDraft)throw Error('Reopen your backup.');
  if(drive){
   googleStatus();
   if(google.busy)throw Error('Wait for Google Drive to finish before restoring.');
   if(google.error==='storage')throw Error(driveErrors.storage);
  }
  commit(()=>{
   db=restoreDraft;
   db.alerts={...(db.alerts||{}),enabled:false,calendar:false};
  },()=>{
   welcoming=false;restoreDraft=null;cloud?.discard();cancelPosition();reviewCache='';
   stopReadingAudio();readingView=null;
   if(restoreFromDrive&&driveLatest&&f.resume)drive.run('resume','','',0);
   else {drive?.clear();if(drive&&JSON.parse(drive.status()).daily)drive.run('pause','','',0)}
   filter='all';page='today';selected=today();expanded='';pending=false;main.scrollTop=0;
   if(cloud&&JSON.parse(cloud.status()).daily)cloud.pause();
   syncReminders(true);requestPosition();notify('Backup restored. Review your reminder settings.');
  });
 });
}
async function webBackup(restore,pass,raw,file){
 if(!crypto.subtle)throw Error('Unavailable');
 const enc=new TextEncoder(),magic=enc.encode('DLB1');
 if(restore&&(!file||file.size>16001024||file.size<49))throw Error('Invalid file');
 const input=restore?new Uint8Array(await file.arrayBuffer()):null;
 if(restore&&!magic.every((v,i)=>v===input[i]))throw Error('Invalid format');
 const salt=restore?input.slice(4,20):crypto.getRandomValues(new Uint8Array(16));
 const iv=restore?input.slice(20,32):crypto.getRandomValues(new Uint8Array(12));
 const source=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},source,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const algorithm={name:'AES-GCM',iv,additionalData:new Uint8Array([...magic,...salt])};
 if(restore)return new TextDecoder().decode(await crypto.subtle.decrypt(algorithm,key,input.slice(32)));
 const box=await crypto.subtle.encrypt(algorithm,key,enc.encode(raw));
 const url=URL.createObjectURL(new Blob([magic,salt,iv,box],{type:'application/octet-stream'}));
 const link=document.createElement('a');link.href=url;link.download='Daylight-'+today()+'.daylight';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function backupForm(restore){
 const passField=(label,name)=>field(label,name,'','password','required maxlength="256" autocomplete="new-password"');
 modal(restore?'Restore a backup':'Save a backup',`<p class="small">${restore?'Choose a .daylight file and use the password you set when saving it. You can review the contents before replacing anything.':'This file includes your planner, notes, prayer history, Qaza balance, challenges, tasbeeh counts and saved settings. Use 12 or more characters for a separate backup password.'}</p>
 ${restore&&!cloud?'<label>Backup file<input type="file" name="archive" required></label>':''}
 ${passField('Backup password','pass')}
 ${restore?'':passField('Confirm backup password','repeatPass')}
 ${!restore&&cloud?'<label class="checkline"><input type="checkbox" name="autoCopy">Update the chosen file daily</label><small>Requires ongoing file access. Android chooses when to run while online. This device keeps an encrypted update key. A separate snapshot is recommended.</small>':''}
 <p class="small">${cloud?'Choose your Google Drive account in the file picker, or choose a local file.':'Keep a copy outside this browser.'}</p>`,restore?'Open and review':cloud?'Choose where to save':'Download encrypted file',async f=>{
   if(backupBusy)return;
   if(!restore&&(f.pass.length<12||f.pass!==f.repeatPass))return notify('Use at least 12 characters and make sure both passwords match.');
   const raw=restore?'':JSON.stringify(db);
   backupBusy=true;$('#error').textContent='Working…';
   try{
    if(cloud){if(cloud.pick(restore,f.pass,!!f.autoCopy,raw)===false){backupBusy=false;return notify('Another file update is still running. Wait for it to finish, then try again.')}sheet.querySelectorAll('[type=password]').forEach(el=>el.value='');return}
    const result=await webBackup(restore,f.pass,raw,f.archive);
    backupBusy=false;
    if(restore)showRestore(result);
    else {sheet.close();notify('Encrypted file prepared. Check your downloads.')}
   }catch(e){backupBusy=false;notify(restore?'Check the file and password. No records changed.':'Could not prepare this file. Your records are unchanged.')}
 });
}
window.backupResult=state=>{
 // An update of the linked file can finish while a save or restore form is still being filled in.
 const submitted=backupBusy;backupBusy=false;
 if(state==='review'){
  try{showRestore(cloud.candidate());cloud.discard();return}
  catch(e){cloud.discard();state='invalid'}
 }
 const messages={saved:'File saved and verified. Check Drive sync.',scheduled:'Verified. Daily updates are on.',oneOff:'File saved. This location did not allow daily updates.',invalid:'Check the file and password. No records changed.',canceled:'File selection canceled.',failed:'Could not update the linked file. Save a new copy.',paused:'Daily updates are off.',error:'Could not verify the file. Your records are still on the phone.'};
 const title=sheet.open?$('#sheetTitle')?.textContent:'',form=['Save a backup','Restore a backup'].includes(title);
 if(form&&!submitted&&state==='saved')return notify('The linked file was updated. This form has not been submitted yet.');
 if(title==='Backup & restore'||(form&&submitted))sheet.close();
 notify(messages[state]||messages.error);
};
function backupAction(a){
 if(a==='backup')backupScreen();
 else if(a==='export'||a==='import')backupForm(a==='import');
 else if(a==='cancelRestore'){restoreDraft=null;cloud?.discard();drive?.clear();sheet.close()}
 else if(a==='stopCopy')cloud.pause();
 else if(a==='refreshCopy'){cloud.refresh();notify('Updating the linked file…')}
 else return false;
 return true;
}
