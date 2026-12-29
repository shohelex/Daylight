'use strict';
const solarLabels=[tr('Sunrise'),tr('Zawal'),tr('Sunset')];
const leadChoices=[30,15,5],jamaatLeads=[10,15,30];
const jamaatNames=prayers.slice(0,5);
// Salah notices are part of the prayer reminders unless they are switched off.
const salahChoices=(a=db.alerts||{},jamaat=db.jamaat)=>({salah:a.salah!==false,lead:a.lead===undefined?15:a.lead,jamaat:jamaat||[],jumuah:db.jumuah});
const hasTiming=a=>!!(a?.suhoor?.length||a?.iftar?.length||a?.solar?.length||a?.salah||(a?.lead!=null&&[...(a?.jamaat||[]),a?.jumuah].some(n=>n!=null)));
// The start, end and jamaat of the five prayers on one day of the timetable.
// On Friday, Jumu’ah has its own time. Without one, the Dhuhr jamaat is used.
function salahTimes(day,jamaat=[],jumuah=null){
 if(jumuah!=null&&isFriday(day.local))jamaat=Object.assign([...jamaat],{1:jumuah});
 const v=day.values.map(Number),starts=[v[0],v[2],v[3],v[4],v[5]],ends=[v[1],v[3],v[4],v[5],v[5]+4*3600000];
 return starts.map((from,i)=>{
  const at=jamaat[i]==null?null:from+jamaat[i]*60000;
  return {from,to:ends[i],jamaat:at!==null&&at<ends[i]?at:null}
 })
}
let timedCacheKey='',timedCache=[];
// True when no announcement can change the days without a fast: outside Bangladesh, offline, or with the user's own date for this Eid.
const eidMonth=m=>[10,12].includes(m.day===30?m.month%12+1:m.month);
const moonFixed=zone=>!isDhaka(zone)||!moonBridge||!!db.profile?.moonOff||!!hijriOffset(zone)||ownMoons().some(m=>eidMonth(m)&&Math.abs(diff(m.date,today()))<45);
function timeQueue(a,place,setting,margins,now,days=42){
 if(!hasTiming(a)||!place)return [];
 const local=zoneDate(place.zone,now);
 const cacheKey=JSON.stringify([local,place,setting,margins,a.suhoor,a.iftar,a.solar,a.salah,a.lead,a.jamaat,a.jumuah,days,moonState()]);
 if(cacheKey!==timedCacheKey){
  const events=[];
  for(let n=-1;n<=days;n++){
   let day;
   try{day=prayerDay(setting,place,shiftPrayerDate(local,n))}catch{continue}
   // A day without a fast is still sent to the phone in Bangladesh, marked "if". It stays silent unless a later announcement moves Eid.
   const off=isBanned(day.local,place.zone),fasting=off&&moonFixed(place.zone)?[]:[[0,'suhoor',+day.values[0]],[1,'iftar',+day.values[4]]];
   for(const [code,name,boundary] of fasting){
    let expiry=boundary;
    for(const mins of [...(a[name]||[])].sort((x,y)=>x-y)){
     const at=boundary-mins*60000;
     events.push(off?[at,code,boundary,expiry,'if']:[at,code,boundary,expiry]);expiry=at
    }
   }
   salahTimes(day,a.jamaat,a.jumuah).forEach(({from,to,jamaat},i)=>{
    // The day tells the phone which prayer to open. A jamaat soon after the time begins is
    // announced before it, so the full notice is always kept.
    if(a.salah)events.push([from,8+i,jamaat??from,to,day.local]);
    if(jamaat!==null&&a.lead!=null)events.push([jamaat-a.lead*60000,13+i,jamaat,to,day.local])
   });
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
 if(db.place?.mode==='auto'&&!knownFix(positionFix))return null;
 return placeFor(db.place,positionFix)
}
function leadInputs(name,label,list=[]){
 const custom=list.find(v=>!leadChoices.includes(v));
 return `<fieldset class="lead-options"><legend>${label}</legend><div>
 ${leadChoices.map(n=>`<label><input type="checkbox" name="${name}" value="${n}" ${list.includes(n)?'checked':''}><span>${tr('{0} min',n)}</span></label>`).join('')}
 <label><input name="${name}Extra" type="number" min="1" max="180" step="1" inputmode="numeric" aria-label="${tr('{0}, custom minutes',label)}" placeholder="${tr('Custom')}" value="${custom||''}"></label>
 </div></fieldset>`
}
function readAlertForm(form){
 const fd=new FormData(form);
 const values=name=>fd.getAll(name).map(Number);
 const leads=name=>[...new Set([...values(name),...fd.get(name+'Extra')?[Number(fd.get(name+'Extra'))]:[]])].sort((x,y)=>y-x);
 const a={enabled:fd.has('enable'),calendar:fd.has('calendarAlerts'),clock:fd.get('reviewTime'),since:db.alerts?.since||today(),checks:fd.has('checks'),
  suhoor:leads('suhoor'),iftar:leads('iftar'),solar:values('solar'),salah:fd.has('salah'),lead:Number(fd.get('leadExtra')||fd.get('lead'))||null};
 validateAlerts(a);return a
}
function readJamaat(form){
 const list=jamaatNames.map((_,i)=>{const s=form.elements['jamaat'+i].value;return s===''?null:Number(s)});
 validateJamaat(list);
 return list.some(n=>n!==null)?list:undefined
}
function readJumuah(form){
 const s=form.elements.jumuah.value,n=s===''?undefined:Number(s);
 validateJumuah(n);return n
}
// Everything Android reports that can delay or silence a reminder, with a button to its setting.
const troubles={
 off:[tr('Notifications are off for Daylight.'),tr('Open notification settings')],
 late:[tr('Android may deliver reminders late.'),tr('Allow exact alarms')],
 restricted:[tr('Android restricts Daylight in the background, so reminders can be missed.'),tr('Open app settings')],
 items:[tr('Pop-ups are off for calendar reminders.'),tr('Fix calendar reminders')],
 salah:[tr('Pop-ups are off for Salah times.'),tr('Fix Salah alerts')],
 fasting:[tr('Pop-ups are off for fasting and forbidden times.'),tr('Fix fasting alerts')],
 quiet:[tr('The alarm volume is at zero, so calendar reminders make no sound.'),tr('Open sound settings')]
};
function alertTrouble(){
 if(!alerts?.trouble||!(db.alerts?.enabled||db.alerts?.calendar))return [];
 try{return JSON.parse(alerts.trouble()).filter(id=>troubles[id])}catch{return []}
}
function troublePanel(){
 const list=alertTrouble();
 return list.length?`<div class="panel alert-trouble" role="status"><b>${tr('Check these settings on your phone')}</b>${list.map(id=>`<p>${troubles[id][0]}</p>${btn('fixAlert',troubles[id][1],'soft full',id)}`).join('')}</div>`:''
}
function reminderForm(){
 const a=db.alerts||{},allowed=alerts?.enabled(),exact=alerts?.preciseEnabled?.();
 const box=(key,label,checked)=>`<label class="checkline"><input name="${key}" type="checkbox" ${checked?'checked':''}>${label}</label>`;
 const solarToggle=(i,edge)=>`<label><input type="checkbox" name="solar" value="${i}" aria-label="${solarLabels[Math.floor((i-2)/2)]} ${edge}" ${a.solar?.includes(i)?'checked':''}></label>`;
 const salah=salahChoices(a);
 modal(tr('Reminders'),`${troublePanel()}<div class="alert-master">${box('calendarAlerts',tr('Calendar reminders'),a.calendar)}
 <small>${tr('In Calendar, set the time and turn on “Remind me” for each item. {0} selected.',db.items.filter(t=>t.remind).length)}</small>
 ${box('enable',tr('Prayer & fasting reminders'),a.enabled)}
 <small>${!alerts?tr('Browser preview only. Install the APK for phone notifications.'):allowed?tr('Alerts are private on the lock screen.'):tr('Allow notifications when prompted, or use Android settings.')}</small></div>
 <section class="alarm-setup" id="salahSetup"><h3>${tr('Salah & jamaat')}</h3>
 ${box('salah',tr('Tell me when each Salah time starts'),salah.salah)}
 <fieldset class="lead-options"><legend>${tr('Remind me before the jamaat')}</legend><div>
 ${jamaatLeads.map(n=>`<label><input type="checkbox" name="lead" value="${n}" ${salah.lead===n?'checked':''}><span>${tr('{0} min',n)}</span></label>`).join('')}
 <label><input name="leadExtra" type="number" min="1" max="120" step="1" inputmode="numeric" aria-label="${tr('Before the jamaat, custom minutes')}" placeholder="${tr('Custom')}" value="${salah.lead==null||jamaatLeads.includes(salah.lead)?'':salah.lead}"></label>
 </div></fieldset>
 <small>${tr('Choose one, or enter 1–120 minutes. Leave it empty to turn this off. Salah and jamaat alerts pop up and vibrate without a sound.')}</small>
 <h3>${tr('Jamaat times')}</h3><small>${tr('How many minutes after the Salah time begins does your jamaat start? Leave a prayer empty if you don’t need it.')}</small>
 <div class="jamaat-rows">${jamaatNames.map((p,i)=>`<label><b>${p}</b><input type="number" name="jamaat${i}" min="0" max="180" step="1" inputmode="numeric" placeholder="–" value="${salah.jamaat[i]??''}" aria-label="${tr('{0} jamaat, minutes after the time begins',p)}"><span>${tr('min after')}</span><output id="jamaatAt${i}"></output></label>${i===1?`<label class="friday"><b>${tr('Jumu’ah')}</b><input type="number" name="jumuah" min="0" max="180" step="1" inputmode="numeric" placeholder="–" value="${db.jumuah??''}" aria-label="${tr('Jumu’ah on Friday, minutes after the Dhuhr time begins')}"><span>${tr('min after')}</span><output id="jumuahAt"></output></label>`:''}`).join('')}</div>
 <small>${tr('Jumu’ah is used on Fridays. Left empty, it follows your Dhuhr jamaat.')}</small></section>
 <section class="alarm-setup"><h3>${tr('Fasting reminders')}</h3>
 <small>${tr('Choose any combination or enter 1–180 minutes. Leave a row empty to turn it off.')}</small>
 ${leadInputs('suhoor',`${tr('Before Suhoor ends')} · ${tr('Fajr')}`,a.suhoor)}
 ${leadInputs('iftar',`${tr('Before Iftar')} · ${tr('Maghrib')}`,a.iftar)}</section>
 <div class="solar-switches"><div><b>${tr('Forbidden times')}</b><small>${tr('Start')}</small><small>${tr('End')}</small></div>
 ${solarLabels.map((name,i)=>`<div><span>${name}</span>${solarToggle(2+i*2,'start')}${solarToggle(3+i*2,'end')}</div>`).join('')}
 <small>${tr('Uses the three estimated windows in your timetable. Adjust their margins in location settings.')}</small></div>
 <div class="alarm-preview" id="nextAlerts" aria-live="polite"></div>
 <div>${box('checks',tr('Prayer reviews & Qaza follow-ups'),a.checks!==false)}
 ${field(tr('Daily follow-up'),'reviewTime',a.clock||'20:00','time','required')}
 <small>${tr('Review first. Only a confirmed miss adds to the outstanding balance.')}</small></div>
 ${alerts?`<small>${tr('{0} Battery saving may delay alerts. Open Daylight after travel and at least every 42 days to refresh times.',exact?tr('Precise alarm access is on.'):tr('Android may group alerts without Alarms & reminders access.'))}</small>
 ${exact===false&&!alerts.trouble?btn('precise',tr('Alarms & reminders access'),'soft'):''}
 ${allowed?btn('testAlert',tr('Try a reminder in 10 seconds'),'soft'):''}
 ${alerts.settings?`<div class="pair">${btn('fixAlert',tr('Calendar sound'),'soft','items')}${btn('fixAlert',tr('Salah vibration'),'soft','salah')}</div>`:''}`:''}
 ${alertError?`<small class="error">${tr('Scheduling failed. Check notification permission and save again.')}</small>`:''}`,tr('Save reminders'),()=>{
   const choice=readAlertForm(form),jamaat=readJamaat(form),jumuah=readJumuah(form);
   if(choice.enabled&&!choice.checks&&!hasTiming({...choice,jamaat,jumuah}))throw Error(tr('Choose a prayer or fasting reminder, or turn that section off.'));
   commit(()=>{db.alerts=choice;if(jamaat)db.jamaat=jamaat;else delete db.jamaat;if(jumuah===undefined)delete db.jumuah;else db.jumuah=jumuah},()=>{
    const any=choice.enabled||choice.calendar;
    if(any&&alerts&&!alerts.enabled())alerts.request();
    notify(any?(alerts?tr('Reminder settings saved.'):tr('Reminder preview saved. Android sends phone alerts.')):tr('Phone reminders off.'))
   })
 });
 const form=sheet.querySelector('form');
 function preview(){
  const el=$('#nextAlerts'),day=schedule();
  form.elements.jumuah.placeholder=form.elements.jamaat1.value||'–';
  [...jamaatNames.keys(),'jumuah'].forEach(row=>{
   const i=row==='jumuah'?1:row,own=form.elements[row==='jumuah'?row:'jamaat'+row].value;
   const s=row==='jumuah'?own||form.elements.jamaat1.value:own,n=Number(s),out=$(row==='jumuah'?'#jumuahAt':'#jamaatAt'+i);
   if(s===''||!day?.values||!Number.isInteger(n)||n<0||n>180){out.textContent='';return}
   const at=salahTimes(day,jamaatNames.map(()=>n))[i].jamaat;
   out.textContent=at===null?tr('After its time'):inOrder(new Date(at).toLocaleTimeString(locale,{timeZone:day.place.zone,hour:'numeric',minute:'2-digit'}))
  });
  try{
   const prefs={...readAlertForm(form),jamaat:readJamaat(form)||[],jumuah:readJumuah(form)},place=reminderPlace();
   if(!hasTiming(prefs)){el.textContent=tr('No Salah, fasting or forbidden time alerts selected.');return}
   if(!place){el.textContent=tr('Choose a location on Today to schedule these alerts.');return}
   const rows=timeQueue(prefs,place,db.place,db.prayerMargins,Date.now(),2).filter(e=>e[4]!=='if');
   const at=t=>inOrder(new Date(t).toLocaleString(locale,{timeZone:place.zone,weekday:'short',hour:'numeric',minute:'2-digit',hour12:true}));
   const name=([t,k,end,,day])=>k>12?(k===14&&isFriday(day)?tr('Jumu’ah'):tr('{0} jamaat',jamaatNames[k-13]))+(end>t?' · '+tr('{0} min before',Math.round((end-t)/60000)):''):k>7?(k===9&&isFriday(day)?tr('Jumu’ah time starts'):tr('{0} starts',jamaatNames[k-8])):k<2?(k?tr('Iftar'):tr('Suhoor'))+' · '+tr('{0} min before',(end-t)/60000):tr(k%2?'{0} ends':'{0} starts',solarLabels[Math.floor((k-2)/2)]);
   el.innerHTML='<b>'+(prefs.enabled?tr('Upcoming times'):`${tr('Preview')} · ${tr('reminders off')}`)+'</b>'+
    (rows.length?rows.slice(0,4).map(row=>`<div class="between"><span>${name(row)}</span><strong>${at(row[0])}</strong></div>`).join(''):`<p>${tr('No valid times. Check the location and calculation method.')}</p>`)
  }catch{el.textContent=tr('Enter whole minutes, up to 180.')}
 }
 form.oninput=e=>{
  // One reminder per jamaat, so a new choice replaces the last one.
  const leads=form.querySelectorAll('[name=lead]'),own=form.elements.leadExtra;
  if(e.target===own){if(own.value)leads.forEach(box=>box.checked=false)}
  else if(e.target.name==='lead'&&e.target.checked){own.value='';leads.forEach(box=>{if(box!==e.target)box.checked=false})}
  preview()
 };
 preview()
}

const repeatDayNames=[tr('Sunday'),tr('Monday'),tr('Tuesday'),tr('Wednesday'),tr('Thursday'),tr('Friday'),tr('Saturday')];
const shortDay=wd=>fmt(plus('2023-12-31',wd),{weekday:'short'});
function repeatPicker(rules){
 const order=[1,2,3,4,5,6,0],positions=[[1,tr('1st')],[2,tr('2nd')],[3,tr('3rd')],[4,tr('4th')],['L',tr('Last')]];
 const tile=(key,label,title)=>`<label><input name="rule" type="checkbox" value="${key}" aria-label="${title}" ${rules.includes(key)?'checked':''}><span>${label}</span></label>`;
 const row=wd=>`<div class="repeat-row"><b>${shortDay(wd)}</b>${positions.map(([n,title])=>tile(monthlyWeekRule(wd,n),title,title+' '+repeatDayNames[wd])).join('')}</div>`;
 const dates=rules.some(r=>/^day\d|^monthEnd/.test(r))&&!rules.some(r=>/^m[1-4L]|^second|^last/.test(r));
 return `<details class="repeat-picker" ${rules.length?'open':''}><summary>${tr('Repeat options')}</summary>
 <div class="repeat-body">
 <div class="between"><h3>${tr('Every month')}</h3><button type="button" class="text" data-clear-repeat>${tr('Clear all')}</button></div>
 <div class="tabs"><button type="button" data-month-tab="weeks" aria-pressed="${!dates}">${tr('By weekday')}</button><button type="button" data-month-tab="dates" aria-pressed="${dates}">${tr('By date')}</button></div>
 <div data-month-panel="weeks" ${dates?'hidden':''}><small>${tr('Pick one or more. For example, 2nd and last Sunday.')}</small>
 <div class="repeat-matrix">${order.map(row).join('')}</div></div>
 <div data-month-panel="dates" ${dates?'':'hidden'}><small>${tr('Pick any dates. Shorter months skip dates they don’t have.')}</small>
 <div class="repeat-dates">${Array.from({length:31},(_,i)=>tile('day'+(i+1),num(i+1),tr('Day {0} each month',i+1))).join('')}</div>
 ${check('monthEnd',tr('Last day of the month'),rules.includes('monthEnd'))}</div>
 <div class="alarm-preview" aria-live="polite" id="repeatPreview"></div>
 <details class="repeat-week" ${rules.some(r=>r==='daily'||r.startsWith('wd'))?'open':''}><summary>${tr('Daily or weekly')}</summary>
 ${check('daily',tr('Every day'),rules.includes('daily'))}
 <div class="repeat-dates">${order.map(wd=>tile('wd'+wd,shortDay(wd),tr('Every {0}',repeatDayNames[wd]))).join('')}</div></details>
 ${dayInput(tr('End date (optional)'),'until','')}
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
   const positions=[1,2,3,4,'L'].filter(n=>rules.includes(monthlyWeekRule(wd,n))).map(n=>['',tr('1st'),tr('2nd'),tr('3rd'),tr('4th')][n]||tr('last'));
   if(positions.length)weekdays.push(positions.join(' & ')+' '+repeatDayNames[wd])
  }
  for(let d=1;d<=31;d++)if(rules.includes('day'+d))days.push(num(d));
  if(rules.includes('monthEnd'))days.push(tr('last day'));
  const weekly=rules.filter(r=>r.startsWith('wd')).map(r=>shortDay(+r[2]));
  const parts=[...weekdays,days.length?`${tr('Monthly dates')} · ${days.join(', ')}`:'',weekly.length?`${tr('Weekly')} · ${weekly.join(', ')}`:''].filter(Boolean);
  const summary=rules.includes('daily')?tr('Every day'):parts.join(' · ')||tr('Does not repeat');
  const from=start&&start<today()&&(!end||today()<=end)?today():start;
  const matches=repeatDates({date:start,until:end,repeat:rules},from);
  const label=!rules.length?tr('Select dates, weekdays or both.'):!start?tr('Set a start date.'):!matches.length?tr('No dates in this range.'):`${tr('Next dates')} · ${matches.map(s=>fmt(s,{day:'numeric',month:'short'})).join('  ·  ')}`;
  $('#repeatPreview').innerHTML=`<b>${esc(summary)}</b><span>${esc(label)}</span>${rules.length>1?`<span>${tr('Overlapping rules count once per day.')}</span>`:''}`;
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
