'use strict';
const solarLabels=['Sunrise','Zawal','Sunset'];
const leadChoices=[30,15,5];
const hasTiming=a=>!!(a?.suhoor?.length||a?.iftar?.length||a?.solar?.length);
let timedCacheKey='',timedCache=[];
function timeQueue(a,place,setting,margins,now,days=42){
 if(!hasTiming(a)||!place)return [];
 const local=zoneDate(place.zone,now);
 const cacheKey=JSON.stringify([local,place,setting,margins,a.suhoor,a.iftar,a.solar,days]);
 if(cacheKey!==timedCacheKey){
  const events=[];
  for(let n=-1;n<=days;n++){
   let day;
   try{day=prayerDay(setting,place,shiftPrayerDate(local,n))}catch{continue}
   for(const [code,name,boundary] of [[0,'suhoor',+day.values[0]],[1,'iftar',+day.values[4]]]){
    let expiry=boundary;
    for(const mins of [...(a[name]||[])].sort((x,y)=>x-y)){
     const at=boundary-mins*60000;
     events.push([at,code,boundary,expiry]);expiry=at
    }
   }
   dayWindows(day,margins).avoid.forEach(({from,to},i)=>{
    const code=2+i*2;
    if(a.solar?.includes(code))events.push([from,code,to,to]);
    if(a.solar?.includes(code+1))events.push([to,code+1,to,to+5*60000])
   })
  }
  timedCache=events.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
  timedCacheKey=cacheKey
 }
 return timedCache.filter(row=>row[0]>now)
}
function reminderPlace(){
 if(db.place?.mode==='auto'&&(!positionFix?.timestamp||Date.now()-positionFix.timestamp>900000))return null;
 return placeFor(db.place,positionFix)
}
function leadInputs(name,label,list=[]){
 const custom=list.find(v=>!leadChoices.includes(v));
 return `<fieldset class="lead-options"><legend>${label}</legend><div>
 ${leadChoices.map(n=>`<label><input type="checkbox" name="${name}" value="${n}" ${list.includes(n)?'checked':''}><span>${n} min</span></label>`).join('')}
 <label><input name="${name}Extra" type="number" min="1" max="180" step="1" inputmode="numeric" aria-label="${label}, custom minutes" placeholder="Custom" value="${custom||''}"></label>
 </div></fieldset>`
}
function readAlertForm(form){
 const fd=new FormData(form);
 const values=name=>fd.getAll(name).map(Number);
 const leads=name=>[...new Set([...values(name),...fd.get(name+'Extra')?[Number(fd.get(name+'Extra'))]:[]])].sort((x,y)=>y-x);
 const a={enabled:fd.has('enable'),calendar:fd.has('calendarAlerts'),clock:fd.get('reviewTime'),since:db.alerts?.since||today(),checks:fd.has('checks'),
  suhoor:leads('suhoor'),iftar:leads('iftar'),solar:values('solar')};
 validateAlerts(a);return a
}
function reminderForm(){
 const a=db.alerts||{},allowed=alerts?.enabled(),exact=alerts?.preciseEnabled?.();
 const box=(key,label,checked)=>`<label class="checkline"><input name="${key}" type="checkbox" ${checked?'checked':''}>${label}</label>`;
 const solarToggle=(i,edge)=>`<label><input type="checkbox" name="solar" value="${i}" aria-label="${solarLabels[Math.floor((i-2)/2)]} ${edge}" ${a.solar?.includes(i)?'checked':''}></label>`;
 modal('Reminders',`<div class="alert-master">${box('calendarAlerts','Calendar reminders',a.calendar)}
 <small>In Calendar, set the time and turn on “Remind me” for each item. ${db.items.filter(t=>t.remind).length} selected.</small>
 ${box('enable','Prayer & fasting reminders',a.enabled)}
 <small>${!alerts?'Browser preview only. Install the APK for phone notifications.':allowed?'Alerts are private on the lock screen.':'Allow notifications when prompted, or use Android settings.'}</small></div>
 <section class="alarm-setup"><h3>Fasting reminders</h3>
 <small>Choose any combination or enter 1–180 minutes. Leave a row empty to turn it off.</small>
 ${leadInputs('suhoor','Before Suhoor ends · Fajr',a.suhoor)}
 ${leadInputs('iftar','Before Iftar · Maghrib',a.iftar)}</section>
 <div class="solar-switches"><div><b>Forbidden times</b><small>Start</small><small>End</small></div>
 ${solarLabels.map((name,i)=>`<div><span>${name}</span>${solarToggle(2+i*2,'start')}${solarToggle(3+i*2,'end')}</div>`).join('')}
 <small>Uses the three estimated windows in your timetable. Adjust their margins in location settings.</small></div>
 <div class="alarm-preview" id="nextAlerts" aria-live="polite"></div>
 <div>${box('checks','Prayer reviews & Qaza follow-ups',a.checks!==false)}
 ${field('Daily follow-up','reviewTime',a.clock||'20:00','time','required')}
 <small>Review first. Only a confirmed miss adds to the outstanding balance.</small></div>
 ${alerts?`<small>${exact?'Precise alarm access is on.':'Android may group alerts without Alarms & reminders access.'} Battery saving may delay alerts. Open Daylight after travel and at least every 42 days to refresh times.</small>
 ${exact===false?btn('precise','Alarms & reminders access','soft'):''}
 ${allowed?btn('testAlert','Send a test notification','soft'):''}`:''}
 ${alertError?'<small class="error">Scheduling failed. Check notification permission and save again.</small>':''}`,'Save reminders',()=>{
   const choice=readAlertForm(form);
   if(choice.enabled&&!choice.checks&&!hasTiming(choice))throw Error('Choose a prayer or fasting reminder, or turn that section off.');
   commit(()=>db.alerts=choice,()=>{
    const any=choice.enabled||choice.calendar;
    if(any&&alerts&&!alerts.enabled())alerts.request();
    notify(any?(alerts?'Reminder settings saved.':'Reminder preview saved. Android sends phone alerts.'):'Phone reminders off.')
   })
 });
 const form=sheet.querySelector('form');
 function preview(){
  const el=$('#nextAlerts');
  try{
   const prefs=readAlertForm(form),place=reminderPlace();
   if(!hasTiming(prefs)){el.textContent='No fasting or forbidden time alerts selected.';return}
   if(!place){el.textContent='Choose a location on Today to schedule these alerts.';return}
   const rows=timeQueue(prefs,place,db.place,db.prayerMargins,Date.now(),2);
   const at=t=>new Date(t).toLocaleString('en-US',{timeZone:place.zone,weekday:'short',hour:'numeric',minute:'2-digit',hour12:true});
   const name=([t,k,end])=>k<2?(k?'Iftar':'Suhoor')+' · '+((end-t)/60000)+' min before':solarLabels[Math.floor((k-2)/2)]+(k%2?' ends':' starts');
   el.innerHTML='<b>'+(prefs.enabled?'Upcoming times':'Preview · reminders off')+'</b>'+
    (rows.length?rows.slice(0,4).map(row=>`<div class="between"><span>${name(row)}</span><strong>${at(row[0])}</strong></div>`).join(''):'<p>No valid times. Check the location and calculation method.</p>')
  }catch{el.textContent='Enter whole minutes from 1 to 180.'}
 }
 form.oninput=preview;preview()
}

const repeatDayNames=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function repeatPicker(rules){
 const order=[1,2,3,4,5,6,0],positions=[[1,'1st'],[2,'2nd'],[3,'3rd'],[4,'4th'],['L','Last']];
 const tile=(key,label,title)=>`<label><input name="rule" type="checkbox" value="${key}" aria-label="${title}" ${rules.includes(key)?'checked':''}><span>${label}</span></label>`;
 const row=wd=>`<div class="repeat-row"><b>${repeatDayNames[wd].slice(0,3)}</b>${positions.map(([n,title])=>tile(monthlyWeekRule(wd,n),title,title+' '+repeatDayNames[wd])).join('')}</div>`;
 const dates=rules.some(r=>/^day\d|^monthEnd/.test(r))&&!rules.some(r=>/^m[1-4L]|^second|^last/.test(r));
 return `<details class="repeat-picker" ${rules.length?'open':''}><summary>Repeat options</summary>
 <div class="repeat-body">
 <div class="between"><h3>Every month</h3><button type="button" class="text" data-clear-repeat>Clear all</button></div>
 <div class="tabs"><button type="button" data-month-tab="weeks" aria-pressed="${!dates}">By weekday</button><button type="button" data-month-tab="dates" aria-pressed="${dates}">By date</button></div>
 <div data-month-panel="weeks" ${dates?'hidden':''}><small>Pick one or more. For example, 2nd and last Sunday.</small>
 <div class="repeat-matrix">${order.map(row).join('')}</div></div>
 <div data-month-panel="dates" ${dates?'':'hidden'}><small>Pick any dates. Shorter months skip dates they don’t have.</small>
 <div class="repeat-dates">${Array.from({length:31},(_,i)=>tile('day'+(i+1),i+1,'Day '+(i+1)+' each month')).join('')}</div>
 ${check('monthEnd','Last day of the month',rules.includes('monthEnd'))}</div>
 <div class="alarm-preview" aria-live="polite" id="repeatPreview"></div>
 <details class="repeat-week" ${rules.some(r=>r==='daily'||r.startsWith('wd'))?'open':''}><summary>Daily or weekly</summary>
 ${check('daily','Every day',rules.includes('daily'))}
 <div class="repeat-dates">${order.map(wd=>tile('wd'+wd,repeatDayNames[wd].slice(0,3),'Every '+repeatDayNames[wd])).join('')}</div></details>
 ${dayInput('End date (optional)','until','')}
 </div></details>`
}
function setupRepeatPicker(t){
 const form=sheet.querySelector('form'),field=name=>form.elements.namedItem(name);
 const alarm=field('remind'),details=form.querySelector('.repeat-picker');
 alarm.onchange=()=>{
  if(alarm.checked&&!field('time').value)field('time').value='09:00';
  if(alarm.checked&&!field('date').value)field('date').value=page==='calendar'?selected:today();
  preview()
 };
 function preview(){
  if(!details)return;
  const rules=[...details.querySelectorAll('input[name=rule]:checked')].map(el=>el.value);
  const start=field('date').value,end=field('until').value;
  const weekdays=[],days=[];
  for(const wd of [1,2,3,4,5,6,0]){
   const positions=[1,2,3,4,'L'].filter(n=>rules.includes(monthlyWeekRule(wd,n))).map(n=>['','1st','2nd','3rd','4th'][n]||'last');
   if(positions.length)weekdays.push(positions.join(' & ')+' '+repeatDayNames[wd])
  }
  for(let d=1;d<=31;d++)if(rules.includes('day'+d))days.push(d);
  if(rules.includes('monthEnd'))days.push('last day');
  const weekly=rules.filter(r=>r.startsWith('wd')).map(r=>repeatDayNames[+r[2]].slice(0,3));
  const parts=[...weekdays,days.length?'Monthly dates · '+days.join(', '):'',weekly.length?'Weekly · '+weekly.join(', '):''].filter(Boolean);
  const summary=rules.includes('daily')?'Every day':parts.join(' · ')||'Does not repeat';
  const from=start&&start<today()&&(!end||today()<=end)?today():start;
  const matches=repeatDates({date:start,until:end,repeat:rules},from);
  const label=!rules.length?'Select dates, weekdays or both.':!start?'Set a start date.':!matches.length?'No dates in this range.':'Next dates · '+matches.map(s=>fmt(s,{day:'numeric',month:'short'})).join('  ·  ');
  $('#repeatPreview').innerHTML=`<b>${esc(summary)}</b><span>${esc(label)}</span>${rules.length>1?'<span>Overlapping rules count once per day.</span>':''}`;
 }
 if(!details)return;
 field('until').value=t.until||'';
 const tabs=details.querySelectorAll('[data-month-tab]');
 for(const tab of tabs)tab.onclick=()=>{
  for(const other of tabs)other.setAttribute('aria-pressed',String(tab===other));
  for(const panel of details.querySelectorAll('[data-month-panel]'))panel.hidden=panel.dataset.monthPanel!==tab.dataset.monthTab
 };
 details.querySelector('[data-clear-repeat]').onclick=()=>{
  for(const el of details.querySelectorAll('[name=rule]'))el.checked=false;
  field('until').value='';preview()
 };
 form.addEventListener('input',preview);preview()
}
