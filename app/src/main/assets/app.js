'use strict';
const $=s=>document.querySelector(s), main=$('#main'), sheet=$('#sheet'), nav=$('nav');
const native=window.DaylightStore, storeKey='daylight-local-v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const paths={
 library:'M12 5Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 1v15',
 look:'M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-2 0-1.4-1-1.6-1-2.6s.9-1.4 2-1.4h2.2A3.8 3.8 0 0 0 21 11.2C21 6.5 17 3 12 3zM7.5 12h.01M9.5 7.8h.01M14.5 7.8h.01',
 bell:'M5 16h14l-1-3V9a6 6 0 0 0-12 0v4zM10 19q2 3 4 0M12 2v1',
 cloud:'M6 18h12a4 4 0 0 0 1-8 7 7 0 0 0-13-1 4.5 4.5 0 0 0 0 9M12 16V9m-3 3 3-3 3 3',
 pin:'M19 10c0 5-7 12-7 12s-7-7-7-12a7 7 0 1 1 14 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 today:'M3 11 12 3l9 8v10h-6v-7H9v7H3Z',
 globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3.5 9h17M3.5 15h17M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18',
 tasbeeh:'M10.7 15.3a1.55 1.55 0 1 1-3.1 0 1.55 1.55 0 1 1 3.1 0M7.1 10.9a1.55 1.55 0 1 1-3.1 0 1.55 1.55 0 1 1 3.1 0M8.4 5.3a1.55 1.55 0 1 1-3.1 0 1.55 1.55 0 1 1 3.1 0M13.5 2.8a1.55 1.55 0 1 1-3.1 0 1.55 1.55 0 1 1 3.1 0M18.7 5.3a1.55 1.55 0 1 1-3.1 0 1.55 1.55 0 1 1 3.1 0M20.0 10.9a1.55 1.55 0 1 1-3.1 0 1.55 1.55 0 1 1 3.1 0M16.4 15.3a1.55 1.55 0 1 1-3.1 0 1.55 1.55 0 1 1 3.1 0M12 16.4v5m-2-2.4 2-2.6 2 2.6',
 calendar:'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16m-12 5 3 3 5-5',
 notes:'M6 3h9l4 4v14H6zM15 3v4h4M9 11h7m-7 3.5h7M9 18h4',
 qaza:'M4 10a8.5 8.5 0 1 1 2 8 M4 4v6h6 M12 7v5l3 2',
 add:'M5 12h14m-7-7v14',close:'M6 6l12 12M6 18 18 6',check:'M5 12l5 5 9-10',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',filter:'M3 6h18M6 12h12m-9 6h6',
 repeat:'M5 10V6h14l-3-3m3 3-3 3m3 5v4H5l3-3m-3 3 3 3',
 edit:'M4 16 16 4l4 4L8 20H4z M13 7l4 4',minus:'M5 12h14',down:'M5 9l7 7 7-7',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.2'
};
const icon=id=>`<svg class="ico${id==='left'||id==='right'?' turn':''}" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`;
const btn=(a,html,c='',v='',attrs='')=>`<button type="button" class="${c}" data-act="${a}" data-value="${esc(v)}" ${attrs}>${html}</button>`;
const ib=(a,id,title,v='')=>btn(a,icon(id),'icon',v,`aria-label="${esc(title)}"`);
const fmt=(s,opts={weekday:'short',month:'short',day:'numeric'})=>date(s).toLocaleDateString(locale,opts);
const short=s=>s?fmt(s,{month:'short',day:'numeric'}):tr('No date');
const clock=t=>!t?tr('All day'):inOrder(new Date(2000,0,1,+t.slice(0,2),+t.slice(3,5)).toLocaleTimeString(locale,{hour:'numeric',minute:'2-digit',hour12:true})).replace(' ',' ');
const bar=(title,action='')=>`<div class="bar"><h2>${title}</h2>${action}</div>`;
const addButton=()=>btn('add',`${icon('add')} ${tr('Add')}`,'primary');
const heading=(title,kicker,action)=>`<div class="almanac"><div class="between"><div><div class="kicker">${kicker}</div><h1>${title}</h1></div>${action}</div></div>`;
let db,page='today',mode='Month',selected=today(),filter='all',pending=false,expanded='',messageTimer,viewDay=today(),currentAction;
const project=id=>db.projects.find(p=>p.id===id);
const item=id=>db.items.find(t=>t.id===id);
const nameOf=id=>project(id)?.name||tr('No project');
const dot=id=>`<i class="dot c${project(id)?.color??2}"></i>`;
const encoded=o=>o.t.id+'|'+o.original;
function decode(value){const [id,original]=value.split('|');return occurrence(item(id),original)}
function notify(text){if(sheet.open){$('#error').textContent=text;return}$('#status').textContent=text;clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('#status').textContent='',3200)}
function writeRecords(){
 const raw=JSON.stringify(db);
 if(native){if(!native.save(raw))throw Error('Save failed')}else localStorage.setItem(storeKey,raw)
}
function commit(change,after){
 const before=JSON.stringify(db);
 try{
  change();validate(db);writeRecords();
 }catch(e){db=JSON.parse(before);notify(tr('Could not save. Check your storage and try again. Your previous records are intact.'));return}
 if(sheet.open)sheet.close();
 if(after)after();
 render(true);syncReminders();syncMoon();
}
function load(){
 applyLook();
 try{
  const raw=native?native.read():localStorage.getItem(storeKey);
  if(native&&raw===null)throw Error('Read failed');
  db=raw?validate(JSON.parse(raw)):blank();
  welcoming=!!(native&&drive&&!raw);
  render();
 }catch(e){db=null;nav.hidden=true;main.innerHTML=`<div class="body">${bar(tr('Unable to open your planner'))}<p>${tr('Your data was left in place. Unlock the device and try again.')}</p>${btn('retry',tr('Try again'),'primary')}</div>`}
}
function options(values,chosen){return values.map(([v,label])=>`<option value="${esc(v)}" ${v===chosen?'selected':''}>${esc(label)}</option>`).join('')}
function ownerOptions(value,all=false){return options([...(all?[['all',tr('All projects')]]:[]),[all?'none':'',tr('No project')],...db.projects.map(p=>[p.id,p.name])],value)}
function rows(list,showDate=false){
 return list.map(o=>{
  const {t,state,when}=o;
  const done=state==='done',skip=state==='skipped';
  const mark=state?tr('Reopen'):t.kind==='Seminar'?tr('Mark attended'):tr('Complete');
  return `<div class="row ${esc(state)}">${btn('mark','<span>'+(done?icon('check'):skip?icon('minus'):'')+'</span>','mark',encoded(o),'aria-label="'+mark+' '+esc(t.name)+'"')}${btn('edit',`<b>${esc(t.name)}</b><span class="meta">${showDate?short(when)+(when?' · ':''):''}${when?esc(clock(t.time)):''} ${dot(t.project)} ${esc(t.project?nameOf(t.project):tr('Personal'))} ${t.repeat.length?icon('repeat'):''}${t.remind&&db.alerts?.calendar&&!state?icon('bell'):''}${skip?` · ${tr('Skipped')}`:done&&t.kind==='Seminar'?` · ${tr('Attended')}`:''}</span>`,'rowcopy',encoded(o))}<span class="tag ${esc(t.kind)}">${esc(tr(t.kind))}</span></div>`
 }).join('');
}
function empty(){
 const filtered=page==='calendar'&&filter!=='all';
 return `<div class="empty"><h3>${page==='calendar'&&pending?tr('Nothing pending'):tr('Your day is open')}</h3><p>${filtered?tr('Try another project or add something here.'):tr('Add a task, activity or seminar.')}</p>${filtered?btn('reset',tr('Show all projects'),'soft'):btn('add',tr('Add an item'),'soft')}</div>`
}
function sample(){return !db.projects.length&&!db.items.length?`<div class="panel"><h3>${tr('Explore a sample week')}</h3><p>${tr('Try two projects, a seminar and deadlines with fictional data. You can clear the examples in Notes, under Projects.')}</p>${btn('sample',tr('Load sample plan'),'primary')}</div>`:''}
const itemCount=n=>n===1?tr('{0} item',n):tr('{0} items',n);
function calendar(){
 const day=today(),week=weekStart(selected),start=monthStart(selected);
 const len=diff(start,month(start,1)),first=weekStart(start);
 const dates=mode==='Day'?[selected]:mode==='Week'?range(week,7):range(first,7*Math.ceil((diff(first,start)+len)/7));
 const visible=mode==='Month'?range(start,len):dates;
 const lookup=Object.fromEntries(dates.map(s=>[s,onDate(db,filter,s,pending)]));
 const total=sum(visible.map(s=>lookup[s].length));
 let head=mode==='Day'?fmt(selected,{day:'numeric',month:'long',year:'numeric'}):mode==='Month'?fmt(selected,{month:'long',year:'numeric'}):short(week)+' – '+short(dates[6])+', '+num(dates[6].slice(0,4));
 const grid=mode==='Day'?'':`<div class="grid">${range('2024-01-01',7).map(s=>'<div class="wd">'+fmt(s,{weekday:'short'})+'</div>').join('')}${dates.map(s=>{
 const list=lookup[s];
 if(s<'1900-01-01'||s>'2199-12-31')return '<span class="outside" aria-hidden="true"></span>';
 return btn('cell',num(Number(s.slice(-2)))+`<span class="dots">${list.slice(0,3).map(o=>dot(o.t.project)).join('')}</span>`,(s===day?'now ':'')+(mode==='Month'&&!s.startsWith(start.slice(0,7))?'outside':''),s,`aria-pressed="${s===selected}" aria-label="${tr('{0}, {1} items',fmt(s,{dateStyle:'full'}),list.length)}"`)
 }).join('')}</div>`;
 const listMode=mode==='Week'||(mode==='Month'&&pending);
 const agenda=listMode?visible.filter(s=>lookup[s].length).map(s=>`<div class="rule">${bar(fmt(s),btn('day',`${tr('Day')} ${icon('right')}`,'text',s))}${rows(lookup[s])}</div>`).join(''):
 `${bar(fmt(selected,{weekday:'long',day:'numeric',month:'short'}),`<small>${itemCount(lookup[selected].length)}</small>`)}${rows(lookup[selected])}`;
 const backlogItems=backlog(db,filter,day).filter(o=>!(listMode?visible:[selected]).includes(o.when));
 return `<div class="almanac"><div class="bar"><div><div class="kicker">${tr('Central planner')}</div><h1>${tr('Calendar')}</h1></div>${addButton()}</div><div class="tabs">${['Day','Week','Month'].map(m=>btn('mode',tr(m),'',m,`aria-pressed="${mode===m}"`)).join('')}</div></div>
 <div class="chips"><select id="scope" aria-label="${tr('Filter by project')}">${ownerOptions(filter,true)}</select>${btn('pending',`${icon('filter')}${tr('Pending')}`,'chip'+(pending?' active':''),'',`aria-pressed="${pending}"`)}</div>
 <div class="rail">${ib('step','left',tr(`Previous ${mode}`),-1)}${btn('jump',head,'jump')}${ib('step','right',tr(`Next ${mode}`),1)}</div>
 ${grid}<div class="between"><span class="small">${tr(`{0} ${pending?'pending':total===1?'item':'items'} this ${mode.toLowerCase()}`,total)}</span>${btn('now',tr('Go to today'),'text')}</div>
 <div class="agenda">${agenda}${!(listMode?total:lookup[selected].length)?empty():''}</div>
 ${backlogItems.length?`<div class="rule">${bar(tr('Overdue & undated'),`<small>${tr('{0} open',backlogItems.length)}</small>`)}${rows(backlogItems,true)}</div>`:''}${sample()}`
}
function projects(home){
 let html=db.projects.map(p=>{
 const list=backlog(db,p.id,today(),true),all=scope(db,p.id).filter(x=>!x.repeat.length),done=all.filter(x=>x.states[x.date]==='done').length;
 const next=list[0],deadline=item(p.deadline);
 return `<div class="project">
 ${btn('scope',`<b>${dot(p.id)} ${esc(p.name)}</b><small>${next?esc(next.t.name)+' · '+short(next.when):tr('No pending work')}${!home&&deadline?`<br>${tr('Due {0}',short(deadline.date))}`:''}</small>${all.length?`<progress value="${done}" max="${all.length}" aria-label="${tr('{0} of {1} complete',done,all.length)}"></progress>`:''}`,'project-link',p.id)}
 ${btn('expand',`${tr('{0} pending',list.length)} ${icon('down')}`,'soft',p.id,`aria-expanded="${expanded===p.id}"`)}
 ${!home?ib('project','edit',tr('Edit {0}',p.name),p.id):''}</div>
 ${expanded===p.id?`<div class="panel">${p.details?'<p>'+esc(p.details)+'</p>':''}${rows(list,true)}<div class="between">${btn('scope',tr('Calendar'),'text',p.id)}${btn('add',`${icon('add')} ${tr('Add item')}`,'text',p.id)}</div></div>`:''}`
 }).join('');
 return (home?bar(tr('My projects'),btn('project',`${icon('add')} ${tr('New project')}`,'soft')):'')+html+(!html?`<div class="empty"><h3>${tr('Start with a project')}</h3><p>${tr('Set a deadline and track the work left to do.')}</p>${btn('project',tr('Create project'),'soft')}</div>`:'')+(!home?sample()+(db.demo?btn('clear',tr('Clear sample plan'),'text full'):''):'');
}
const art=`<svg class="sky" viewBox="0 0 420 178" preserveAspectRatio="none" aria-hidden="true">
<circle cx="330" cy="74" r="35" fill="#fff5c7"/>
<path d="M224 77q4-6 10-2-5-1-6 4-3-3-9-1zm20-12q3-5 8-3-5 0-6 5-4-3-9-1z" fill="#886175"/>
<path d="M0 145Q85 167 190 140T306 115Q360 100 420 66V178H0" fill="#e79275"/>
<path d="M0 136Q102 159 170 145T264 137Q341 130 420 94V178H0" fill="#b3737e"/>
<path d="M0 143Q67 164 157 149T277 154L420 107V178H0" fill="#71536f"/>
<path d="M331 139v-21h4v-5q0-6 10-11 10 5 10 11v5h4v14zm34-4V90h-1v-4h2v-5l1-7 2 7v5h1v4h-1v44zm13-6v-23h4q0-8 12-14 12 6 12 14h5v17z" fill="#513f60"/>
<path d="M0 149Q69 168 169 155T280 151Q359 146 420 113V178H0" fill="#402f54"/>
<path d="M0 160Q104 174 197 161T305 153" fill="none" stroke="#ffdeba" stroke-opacity=".48"/></svg>`;
let positionFix=null,nextRequest=0,missedFixes=0,shownHour=new Date().getHours();
function schedule(){
 try{
  if(db.place?.mode==='auto'&&!knownFix(positionFix))return null;
  const place=placeFor(db.place,positionFix);
  if(!place)return null;
  return {...timesFor(db.place,place),place};
 }catch(e){return {error:true}}
}
function locationForm(){
 const old=db.place||{};
 modal(tr('Prayer & fasting times'),`<p class="small">${tr('Use approximate location while the app is open, or choose a city. Calculations run here. Automatic mode follows the phone’s time zone. Keep automatic time zone enabled when travelling.')}</p>
  ${window.TravelLocation?btn('here',`${icon('pin')} ${tr('Current location')}`,'soft full')+'<div class="fix-status small" role="status" id="fixStatus" hidden></div>':''}
 <label>${tr('Location')}<select name="place" required>${options([['',tr('Select a location')],...(window.TravelLocation?[['auto',`${tr('Automatic')} · ${tr('phone location')}`]]:[]),...cities.map(([name])=>[name,tr(name)]),['custom',tr('Coordinates & time zone')]],old.mode||'')}</select></label>
 ${window.TravelLocation?'':`<small>${tr('Automatic travel mode is available in the Android app.')}</small>`}
  ${mapControls()}
 <div id="coordinates" class="stack" hidden><div class="pair">${field(tr('Latitude'),'lat',old.lat??'','number','min="-90" max="90" step="any"')}${field(tr('Longitude'),'lon',old.lon??'','number','min="-180" max="180" step="any"')}</div>${field(tr('Time zone'),'zone',old.zone||deviceZone(),'text','maxlength="72" placeholder="Asia/Dhaka"')}</div>
 <label>${tr('Calculation method')}<select name="method">${options(methods,old.method||'Karachi')}</select></label>
 <label>${tr('Asr method')}<select name="asr">${options([['hanafi',tr('Hanafi')],['standard',tr('Standard')]],old.asr||'hanafi')}</select></label>
 ${marginFields()}
 <p class="small">${tr('Check the settings against your local timetable. Suhoor ends at Fajr. Iftar is shown at Maghrib. These are estimates.')}</p>
 ${old.mode?btn('disableTimes',tr('Turn off prayer times'),'text'):''}`,tr('Save settings'),f=>{
  const setting={mode:f.place,method:f.method,asr:f.asr};
  if(f.place==='custom'){
   if(!f.lat||!f.lon||!f.zone.trim())throw Error(tr('Enter both coordinates and a time zone.'));
   Object.assign(setting,{lat:+f.lat,lon:+f.lon,zone:f.zone.trim()});
  }
  if(f.place!=='auto'){
   try{timesFor(setting,placeFor(setting))}catch(e){throw Error(tr('Check the location and time zone. If a local calculation is unavailable, consult a local timetable.'))}
  }
  const margins=readMargins(sheet.querySelector('form'));
  if(f.place==='auto'&&!recentFix(positionFix))return requestPosition(true,{place:setting,margins,close:true});
  if(f.place!=='auto')cancelPosition();
  commit(()=>{db.place=setting;db.prayerMargins=margins})
 });
 const picker=$('[name=place]');
 function showCoords(){$('#coordinates').hidden=picker.value!=='custom';$('#coordinates').querySelectorAll('input').forEach(input=>input.disabled=picker.value!=='custom')}
 picker.onchange=()=>{
  if(fixDraft&&picker.value!=='auto')cancelPosition(true);
  showCoords();locationStatus()
 };showCoords();attachMap(picker,showCoords);locationStatus();
}
function skyAt(data){
 const now=Date.now(),hour=new Date(now).getHours();
 if(!data||data.error)return hour<6||hour>=18?'dusk':'';
 if(now<data.sunrise||now>=data.sunset)return 'dusk moonlit';
 if(now-data.sunrise<3600000||data.sunset-now<3600000)return 'golden';
 return ''
}
function updatePanel(){
 if(page==='today'&&db&&$('#timetable')){
  const focused=document.activeElement?.closest('#timetable button')?.dataset.act;
  const data=schedule();
  $('#timetable').innerHTML=timePanel(data);
  if(focused)$('#timetable [data-act="'+focused+'"]')?.focus({preventScroll:true});
  const banner=$('#localHeader');
  if(banner){banner.parentElement.className='hero '+skyAt(data);banner.innerHTML=localHeader(data);paintBars()}
 }
 if(sheet.open&&$('#prayerPane'))showPrayerPane($('#prayerPane').dataset.pane);
 $('#cityMap')?.repaint?.();
}
// Manual settings stay in effect until the phone returns a usable fix.
let fixState='',fixTimer=0,fixId=0,fixDraft=null,fixPending=false;
const fixMessages={
 waiting:tr('Finding your location…'),denied:tr('Allow approximate location while using Daylight in App permissions.'),
 disabled:tr('Turn on Location in your phone settings.'),unavailable:tr('No recent location. Check Wi-Fi or mobile service and try again.'),
 timeout:tr('No location after 12 seconds. Retry or choose a city below.'),stale:tr('The last location expired. Tap Current location to retry.')
};
// A location is fresh for 15 minutes. After that it stays in use for up to a day while the
// phone looks for a new one, unless the phone has moved to another time zone.
const freshFor=900000,keptFor=86400000;
function recentFix(fix,limit=freshFor){
 const age=Date.now()-fix?.timestamp;
 return fix?.status==='ok'&&Number.isFinite(fix.lat)&&Math.abs(fix.lat)<=90&&Number.isFinite(fix.lon)&&Math.abs(fix.lon)<=180&&age>=-5000&&age<=limit;
}
const knownFix=fix=>recentFix(fix,keptFor)&&fix.zone===deviceZone();
// Android's last location carries no time zone, so compare the clock of its nearest town.
function fitsZone(fix){
 const now=new Date(),clock=zone=>now.toLocaleString('en-GB',{timeZone:zone});
 return clock(nearest(fix.lat,fix.lon).town[3])===clock(deviceZone())
}
function missingLocation(){
 return ({denied:tr('Location permission needed'),disabled:tr('Phone location is off'),waiting:tr('Finding your location…'),unavailable:`${tr('Location unavailable')} · ${tr('Retry')}`,timeout:`${tr('Location timed out')} · ${tr('Retry')}`})[fixState]||tr('Refresh location or choose a city')
}
function locationStatus(){
 const status=$('#fixStatus'),retry=$('[data-act=here]');
 if(!status||!retry)return;
 const valid=knownFix(positionFix),state=valid&&fixState==='ok'?'ok':fixState==='ok'?'stale':fixState;
 retry.disabled=fixPending;
 retry.innerHTML=icon('pin')+(fixPending?` ${tr('Finding your location…')}`:state&&state!=='ok'?` ${tr('Retry current location')}`:` ${tr('Current location')}`);
 status.hidden=!state;
 if(!state){status.innerHTML='';return}
 const place=valid?placeFor({mode:'auto'},positionFix):null;
 const source=valid?(!recentFix(positionFix)?tr('Last phone location'):positionFix.cached?tr('Recent phone location'):tr('Phone location'))+' · '+placeLabel(place)+' · '+inOrder(new Date(positionFix.timestamp).toLocaleTimeString(phoneLocale,{hour:'numeric',minute:'2-digit'})):'';
 const help=fixMessages[state]||'';
 const retained=db.place&&db.place.mode!=='auto'?tr('Your saved location stays active until a fix is found.'):'';
 const settings=['disabled','denied'].includes(state)&&window.TravelLocation?.openSettings;
 status.innerHTML=`<span>${esc([help,source,retained].filter(Boolean).join(' '))}</span>${settings?btn('fixSettings',state==='disabled'?tr('Open location settings'):tr('Open app settings'),'soft full'):''}`;
}
const afterFix=()=>Math.max(positionFix.timestamp+freshFor,Date.now()+300000);
function cancelPosition(keepFix=false){
 clearTimeout(fixTimer);fixId++;fixPending=false;fixDraft=null;
 if(!keepFix||!knownFix(positionFix))positionFix=null;
 fixState=positionFix?'ok':'';
 missedFixes=0;nextRequest=positionFix?afterFix():Date.now()+60000;
 window.TravelLocation?.stop?.()
}
sheet.addEventListener('close',()=>{
 if(!sheet.open){keepTasbih();tasbihRun=null}
 if(!sheet.open&&fixDraft){cancelPosition(true);updatePanel()}
});
function requestPosition(ask=false,draft=null){
 if(!window.TravelLocation||(!draft&&db?.place?.mode!=='auto'))return;
 if(fixPending&&!ask)return;
 clearTimeout(fixTimer);
 if(draft)draft.form=sheet.querySelector('form');
 fixDraft=draft;fixState='waiting';fixPending=true;
 if(!knownFix(positionFix))positionFix=null;
 const id=++fixId;
 fixTimer=setTimeout(()=>window.daylightPosition({status:'timeout',request:id}),16000);
 updatePanel();locationStatus();
 try{window.TravelLocation.locate(ask,id)}catch{window.daylightPosition({status:'unavailable',request:id})}
}
window.daylightPosition=position=>{
 if(!fixPending||(position?.request!=null&&position.request!==fixId))return;
 if(position?.provisional){
  // Show the times for the phone's last location now. The search goes on.
  if(recentFix(position,keptFor)&&(!positionFix||position.timestamp>positionFix.timestamp)&&fitsZone(position)){
   positionFix={...position,zone:deviceZone()};
   updatePanel();locationStatus();refreshReview()
  }
  return
 }
 clearTimeout(fixTimer);fixPending=false;
 const draft=fixDraft;fixDraft=null;
 if(draft&&(!sheet.open||!draft.form?.isConnected)){cancelPosition(true);updatePanel();locationStatus();return}
 const ok=recentFix(position);
 fixState=ok?'ok':fixMessages[position?.status]&&position.status!=='waiting'?position.status:'unavailable';
 if(ok){
  positionFix={...position,zone:deviceZone()};
  missedFixes=0;nextRequest=afterFix();
  if(draft){
   commit(()=>{db.place=draft.place;db.prayerMargins=draft.margins},()=>{if(!draft.close)locationForm()});
  }
 }else{
  const off=['denied','disabled'].includes(fixState);
  if(!knownFix(positionFix)||off)positionFix=null;
  // Wait longer after each miss. Permission and the location switch are quick to check.
  nextRequest=Date.now()+(off?1:[1,2,5,15][Math.min(missedFixes++,3)])*60000;
 }
 updatePanel();locationStatus();refreshReview();syncReminders();syncMoon()
};
window.daylightResume=()=>{
 const pending=fixDraft;
 if(sheet.open&&$('#prayerPane'))updatePanel();
 if(!fixPending&&['denied','disabled'].includes(fixState)&&sheet.open&&$('#cityMap')&&db?.place?.mode!=='auto'){
  const form=sheet.querySelector('form');
  requestPosition(false,{place:{mode:'auto',method:form.elements.namedItem('method').value,asr:form.elements.namedItem('asr').value},margins:readMargins(form)})
 }else if(fixPending||(db?.place?.mode==='auto'&&(fixState!=='ok'||!recentFix(positionFix)||!knownFix(positionFix)))){
  fixPending=false;requestPosition(false,pending)
 }
 tick();window.refreshChecks();syncMoon();window.moonUpdated();
};
// The rows already ticked decide which set a Friday shows, so an earlier entry is never hidden.
function sunnahOn(day){
 const done=db.logs[day]?.checked||[],has=name=>done.some(id=>id.startsWith(name));
 return sunnahRows(has('jumuah')||!has('dhuhr')&&prayerOn(db,day,1).jumuah)
}
function extraForm(s){
 const a=db.logs[s]||{},chosen=a.checked||[],added=[...(a.additional||[])];
 const daily=sunnahOn(s);
 const group=(list,title)=>`<fieldset><legend>${title}</legend>${list.map(([id,label,n])=>`<label class="checkline"><input type="checkbox" name="prayer" value="${id}" ${chosen.includes(id)?'checked':''}><span class="grow">${label}</span>${tr('{0} rakats',n)}</label>`).join('')}</fieldset>`;
 modal(tr('Sunnah & Nawafil'),`<div class="between"><small>${fmt(s)}</small><b id="extraTotal"></b></div>
 ${group(daily,`${tr('Daily Sunnah')} · ${tr('{0} rakats',sum(daily.map(r=>r[2])))}`)}
 ${group(routine.filter(r=>r[3]==='Nafl'),`${tr('Optional Nafl')} · ${tr('choose any')}`)}
 <div class="between"><b>${tr('Extra Nawafil')}</b>${btn('plusNafl',tr('+ 2 rakats'),'soft','2')}${btn('plusNafl','+ 4','soft','4')}</div>
 <div id="moreNafl"></div>
 ${a.sunnah||a.nawafil?`<small>${tr('Earlier manual entries')}</small><div class="pair">${amount(tr('Sunnah'),'sunnah',a.sunnah||0)}${amount(tr('Nawafil'),'nawafil',a.nawafil||0)}</div>`:''}
 <small>${tr('These checks never affect Qaza. Only add extra prayers you haven’t checked above.')}</small>`,s===today()?tr('Save today'):tr('Save for {0}',short(s)),(f,data)=>{
  const next={checked:data.getAll('prayer'),additional:added,sunnah:Number(f.sunnah||0),nawafil:Number(f.nawafil||0)},x=extras(next);
  // Saving an empty form must not create a record for that date.
  commit(()=>{if(db.logs[s]||x.sunnah||x.nafl)Object.assign(db.logs[s]??={},next)},()=>{if(s!==today())reviewForm(s,tr('Sunnah & Nawafil saved.'))});
 });
 function refresh(){
  const data=new FormData($('form'));
  const x=extras({sunnah:Number(data.get('sunnah')||0),nawafil:Number(data.get('nawafil')||0),checked:data.getAll('prayer'),additional:added});
  $('#extraTotal').textContent=`${tr('{0} Sunnah',x.sunnah)} · ${tr('{0} Nafl',x.nafl)}`;
  $('#moreNafl').innerHTML=added.map((n,i)=>`<div class="between"><span>${tr('Extra Nafl')} · ${tr('{0} rakats',n)}</span>${btn('removeNafl',tr('Undo'),'text',i)}</div>`).join('');
 }
 $('form').oninput=refresh;
 $('form').onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.act==='plusNafl'){added.push(+b.dataset.value);refresh()}
  if(b.dataset.act==='removeNafl'){added.splice(+b.dataset.value,1);refresh()}
 };
 refresh()
}
function prayerMessage(stats,log){
 if(stats.prayed===6)return tr('MashaAllah, all six prayers are logged for today.');
 if(stats.prayed>=4)return tr('MashaAllah, you’re keeping a steady rhythm.');
 if(stats.prayed===3)return tr('Halfway through today’s six prayers. Keep going.');
 if(stats.prayed===2)return tr('Two prayers logged. May Allah accept your efforts.');
 if(stats.prayed===1)return tr('MashaAllah, {0} logged. Keep it up.',prayerOn(db,today(),prayers.findIndex((_,i)=>log[i])).name);
 if(stats.total)return tr('A good start. Your extra prayers are recorded.');
 return tr('Tap a prayer to record what you offered.');
}
// The date-specific prayer editor is shared with Review in care.js.
function dailyProgress(a,stats){
 const {sunnah,nafl,preset}=stats,day=today();
 const settled=prayers.map((_,i)=>reviewState(db,day,i)==='madeUp');
 const due=prayers.map((_,i)=>prayerOn(db,day,i)),checklist=sum(sunnahOn(day).map(r=>r[2]));
 const prayed=stats.prayed+settled.filter(Boolean).length;
 const main=stats.main+sum(units.filter((_,i)=>settled[i]));
 const total=stats.total+sum(db.qaza.filter(e=>e.day===day).map(e=>units[e.index]));
 const beside=besideCounts(db,day,day),besideText=[beside.masjid?tr('{0} at the Masjid',beside.masjid):'',beside.home?tr('{0} at home',beside.home):'',beside.adhkar?tr('all adhkar after {0}',beside.adhkar):''].filter(Boolean).join(' · ');
 const later=Object.values(a.timing||{}).filter(t=>t.kind==='within').length;
 return `<div class="between"><h2>${tr('Daily Salah')}</h2>${btn('weekStats',`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V9M10 19V4M16 19v-6m5 6V7"/></svg>${tr('Progress')}`,'text')}</div>
 <div class="prayers">${due.map(({name:p,units:n},i)=>{const status=reviewState(db,today(),i);return btn('pray',`<span>${a[i]?icon('check'):status==='missed'?'!':status==='later'?icon('bell'):status==='madeUp'?icon('qaza'):num(n)}</span>${p}`,status,i,`aria-pressed="${!!a[i]}" aria-haspopup="dialog" aria-label="${p} · ${esc(prayerStatus(db,today(),i))}"`)}).join('')}</div>
 <div class="daily-meters"><div class="between"><b>${tr('Fard + Witr')}</b><span>${tr('{0}/6 prayers',prayed)} · ${tr('{0}/{1} rakats',main,sum(due.map(p=>p.units)))}</span></div>
 <progress value="${prayed}" max="6" aria-label="${tr('Fard and Witr prayers')}"></progress>
 ${later||prayed>stats.prayed?`<small>${tr('{0} on time',stats.prayed-later)} · ${tr('{0} later within time',later)} · ${tr('{0} made up',prayed-stats.prayed)}</small>`:''}${besideText?`<small class="beside">${besideText}</small>`:''}
 <button type="button" class="optional-link" data-act="extra"><span class="between"><b>${tr('Sunnah')} · ${num(sunnah)}</b><span>${tr('Nawafil')} · ${num(nafl)} ${icon('add')}</span></span><progress aria-label="${tr('Daily Sunnah checklist in rakats')}" value="${preset}" max="${checklist}"></progress><small>${tr('{0}/{1} Sunnah rakats on the checklist',preset,checklist)}</small></button>
 <div class="daily-message" role="status"><strong>${tr('{0} rakats today',total)}</strong><span>${prayed>stats.prayed?tr('MashaAllah, your make-up is recorded.'):prayerMessage(stats,a)}</span></div></div>`;
}
function balanceProgress(){
 const left=sum(db.balance),logged=db.qaza.length,total=left+logged;
 if(!total)return `<p class="small">${tr('No outstanding prayers in this balance.')}</p>`;
 return `<div class="balance-meter"><div class="between"><b>${tr('{0} made up',logged)}</b><span>${tr('{0} tracked',total)}</span></div>
 <progress aria-label="${tr('Qaza prayers completed')}" value="${logged}" max="${total}"></progress>
 <small>${!left?tr('MashaAllah, your current balance is complete.'):logged?tr('Well done. Every prayer you make up counts.'):tr('Log a prayer below to see your progress.')}</small></div>`;
}
function home(){
 const s=today(),data=schedule(),list=onDate(db,'all',s),over=backlog(db,'all',s),n=list.filter(o=>o.state==='done').length;
 const a=db.logs[s]||{},stats=dailyStats(a);
 const q=db.qaza.filter(l=>l.day===s);
 return `<header class="hero ${skyAt(data)}">${heroArt()}<div id="localHeader">${localHeader(data)}</div></header>${firstSignIn()}
 <div id="timetable">${timePanel(data)}</div>${dailyProgress(a,stats)}
 <div id="review-strip">${reviewStrip()}</div>
 <div class="night panel"><div class="between"><div><h2>${tr('Qaza today')}</h2><div class="small">${prayerCount(q.length)} · ${tr('{0} rakats',sum(q.map(l=>units[l.index])))}</div></div>${btn('page',db.balance?tr('Log Qaza'):tr('Set up'),'soft','qaza')}</div>${db.balance?`<p>${tr('Remaining')} · ${qazaLabel(db.balance)}</p>`:''}</div>
 ${goalCard()}${readingProgress()}${bar(tr('Today\'s plan'),addButton())}
 <div class="between"><small>${tr('{0} of {1} done',n,list.length)}</small>${btn('agenda',`${tr('Calendar')} ${icon('right')}`,'text')}</div>
 ${rows(list)||empty()}${over.length?btn('over',`${tr('{0} overdue or undated',over.length)} ${icon('right')}`,'soft full'):''}
 ${projects(true)}${sample()}<footer class="credits">${btn('look',tr('Appearance'),'text')}${btn('words',icon('globe')+languageLabel(),'text')}${btn('info',tr('About Daylight'),'text')}${btn('developer',tr('Developed by'),'text')}</footer>`
}
function goalCard(){
 if(!db.goal)return '';
 const g=db.goal,p=pace(db.qaza,g,today());
 const progress=p.remaining===0?tr('Goal reached'):!p.days?`${tr('Ended')} · ${tr('{0} rakats left',p.remaining)}`:`${tr('{0} rakats per day',p.daily)} · ${tr('{0} days left',p.days)}`;
 return `<div class="panel"><div class="between"><strong>${tr('Qaza challenge')}</strong>${ib('goal','edit',tr('Edit challenge'))}</div><div class="between"><b>${tr('{0} / {1} rakats',p.amount,g.target)}</b><small>${tr('By {0}',short(g.end))}</small></div><progress value="${Math.min(p.amount,g.target)}" max="${g.target}" aria-label="${tr('Qaza challenge')}"></progress><p>${progress}</p></div>`
}
function goalForm(){
 const g=db.goal;
 modal(tr('Qaza challenge'),`<p class="small">${tr('Set a target in rakats. Each Qaza entry made on or after {0} counts once through the deadline. Only whole prayers can be logged.',fmt(g?.start||today()))}</p>${field(tr('Target rakats'),'target',g?.target||200,'number','required min="1" max="999999"')}${dayInput(tr('Finish by (inclusive)'),'end',g?.end||plus(today(),4),'required')}${g?btn('endGoal',tr('Remove challenge'),'text'):''}`,tr('Save challenge'),f=>{
  if(f.end<today())throw Error(tr('Choose today or a future date.'));
  const start=g?.start||today(),count=pace(db.qaza,{start,end:f.end,target:+f.target},today());
  if(count.remaining>rakats(db.balance))throw Error(tr('Choose a target within your current Qaza balance.'));
  commit(()=>db.goal={start,end:f.end,target:+f.target});
 });
}
function qaza(){
 const b=db.balance;
 return heading(tr('Qaza'),tr('Prayer balance'),btn('estimate',b?tr('Adjust'):tr('Estimate'),'soft'))+
 (b?`<div class="night panel"><div class="kicker">${tr('Remaining')}</div><h2>${prayerLabel(b)}</h2><p>${tr('{0} rakats',rakats(b))}</p>${balanceProgress()}</div>
 ${linkedMisses()}${db.goal?goalCard():btn('goal',`${icon('add')} ${tr('Set a Qaza challenge')}`,'soft full')}${bar(tr('Log a prayer'))}${prayers.map((p,i)=>`<div class="row"><div class="grow"><b>${p}</b><p class="small">${tr('{0} prayers',b[i])} · ${tr('{0} rakats left',b[i]*units[i])}</p></div>${btn('log',tr('+ {0} rakats',units[i]),'soft',i,b[i]?'':'disabled')}</div>`).join('')}
 ${bar(tr('Recent entries'))}${db.qaza.slice(-12).reverse().map(l=>`<div class="row"><div class="grow">${prayers[l.index]} · ${short(l.day)}${l.forDay?` ${tr('for {0}',short(l.forDay))}`:''}<p class="small">${tr('{0} rakats',units[l.index])}</p></div>${btn('undo',tr('Undo'),'text',l.id)}</div>`).join('')||`<p class="small">${tr('No Qaza recorded yet.')}</p>`}`:
 `<div class="empty"><h3>${tr('Choose your starting balance')}</h3><p>${tr('Estimate from your prayer history, or enter the number still owed for each prayer.')}</p>${btn('estimate',tr('Get started'),'primary')}</div>`)
}
function render(keep=false){
 applyLook(db);
 if(askLanguage){languageScreen();return}
 if(welcoming){welcomeScreen();paintBars();return}
 const pos=main.scrollTop;
 nav.hidden=false;
 nav.innerHTML=['today','qaza','tasbeeh','library','calendar','notes'].map(p=>btn('page','<span>'+icon(p)+'</span>'+tr(p[0].toUpperCase()+p.slice(1)),'',p,p===page?'aria-current="page"':'')).join('');
 main.innerHTML='<div class="body">'+({today:home,library:libraryPage,calendar,qaza,tasbeeh:tasbeehPage,notes:notesPage})[page]()+'</div>';
 if(page==='library'&&!readingView&&bookList)showNarrations();
 if(page==='tasbeeh')showCount();
 main.scrollTop=keep?pos:0;paintBars();
}
function go(p){readRequest++;stopReadingAudio();readingView=null;bookList=null;page=p;render()}
function modal(title,html,save,handler){
 if(fixDraft)cancelPosition(true);
 currentAction=handler;
 sheet.innerHTML=`<div class="bar"><h2 id="sheetTitle">${title}</h2>${ib('close','close',tr('Close'))}</div><form class="stack">${html}<p class="error" id="error" role="alert"></p>${save?`<button class="primary" type="submit">${save}</button>`:''}</form>`;
 if(!sheet.open)sheet.showModal();sheet.scrollTop=0;paintBars();
}
sheet.addEventListener('submit',e=>{
 e.preventDefault();const f=new FormData(e.target),data=Object.fromEntries(f);
 try{currentAction?.(data,f)}catch(error){notify(error.message)}
});
const field=(title,name,value='',type='text',attrs='')=>`<label>${title}<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}></label>`;
const dayInput=(title,name,value,attrs='')=>field(title,name,value,'date','min="1900-01-01" max="2199-12-31" '+attrs);
const amount=(title,name,value)=>field(title,name,value,'number','required min="0" max="999999" step="1"');
const notes=value=>`<label>${tr('Notes')}<textarea name="notes" rows="2" maxlength="2400">${esc(value||'')}</textarea></label>`;
const check=(value,title,checked)=>`<label class="checkline"><input type="checkbox" name="rule" value="${value}" ${checked?'checked':''}>${title}</label>`;
function projectForm(id){
 let p=project(id),deadline=p&&item(p.deadline);
 modal(p?tr('Edit project'):tr('New project'),field(tr('Name'),'title',p?.name,'text','required maxlength="72"')+dayInput(tr('Project deadline (optional)'),'date',deadline?.date)+notes(p?.details),p?tr('Save project'):tr('Create project'),f=>{
  if(!f.title.trim())throw Error(tr('Enter a project name.'));
  if(db.projects.some(other=>other!==p&&other.name.toLowerCase()===f.title.trim().toLowerCase()))throw Error(tr('Choose a distinct name for this project.'));
  commit(()=>{
   p=project(id);deadline=p&&item(p.deadline);
   if(!p){p={id:makeId(),color:db.projects.length%5};db.projects.push(p)}
   const generated=!!deadline&&[tr('{0} deadline',p.name),tr('{0} deadline',p.name)].includes(deadline.name);
   p.name=f.title.trim();p.details=f.notes;p.due=f.date;
   if(deadline&&!f.date){
    delete p.deadline;
    if(generated&&!deadline.notes&&!Object.keys(deadline.states).length){
     db.items=db.items.filter(t=>t!==deadline);
    }else{
     // Preserve custom content and completion history as an ordinary project task.
     deadline.kind='Task';deadline.remind=false;
     if(!deadline.states[deadline.date]){deadline.date='';deadline.time=''}
    }
   }
   else if(deadline){
    if(deadline.states[deadline.date])deadline.states={[f.date]:deadline.states[deadline.date]};
    deadline.date=f.date;
    if(generated)deadline.name=tr('{0} deadline',p.name);
   }
   else if(f.date){deadline=newItem(tr('{0} deadline',p.name),'Deadline',p.id,f.date);db.items.push(deadline);p.deadline=deadline.id}
  },()=>{expanded=p.id;main.scrollTop=0})
 });
}
function taskForm(o,owner){
 let t=o?.t||newItem('','Task',owner||'',page==='calendar'?selected:today());
 const recurrence=t.repeat,hasSeries=recurrence.length>0;
 const deadline=project(t.project)?.deadline===t.id;
 const single=hasSeries&&o?`<div class="panel"><strong>${fmt(o.original)} · ${tr('This occurrence')}</strong><div class="flex">${btn('skip',o.state==='skipped'?tr('Restore date'):tr('Skip date'),'text',encoded(o))}${btn('move',tr('Move date'),'text',encoded(o))}</div><small>${tr('Changes below apply to the whole series.')}</small></div>`:'';
 modal(o?(hasSeries?tr('Edit series'):tr('Edit item')):tr('New item'),`${single+
 field(tr('Title'),'title',t.name,'text','required maxlength="100"')}<label>${tr('Project')}<select name="project" ${deadline?'disabled':''}>${ownerOptions(t.project)}</select></label>
 <label>${tr('Type')}<select name="kind" ${deadline?'disabled':''}>${options(['Task','Seminar','Deadline','Milestone','Activity'].map(x=>[x,tr(x)]),t.kind)}</select></label>
 <div class="pair">${dayInput(tr('Date'),'date',t.date)}${field(tr('Time'),'time',t.time,'time')}</div>
 <div class="item-reminder"><label class="checkline"><input type="checkbox" name="remind" ${t.remind?'checked':''}>${tr('Remind me at this time')}</label>
 <small>${!alerts?tr('Preview only. Android sends reminders.'):db.alerts?.calendar===false&&t.remind?tr('Calendar reminders are paused. Enable them in Today → Reminders.'):db.alerts?.calendar===false?tr('Selecting this turns on Calendar reminders for all selected items.'):tr('Once per matching day in your phone’s time zone.')}</small></div>
 ${deadline?'':repeatPicker(recurrence)}
 ${notes(t.notes)}${o&&!deadline?btn('delete',hasSeries?tr('Delete series'):tr('Delete item'),'text',t.id):''}`,tr('Save item'),(f,data)=>{
  if(o)t=item(o.t.id);
  const rules=data.getAll('rule');
  const remind=data.has('remind'),enable=remind&&!t.remind;
  if(!f.title.trim())throw Error(tr('Enter a title.'));
  if(deadline&&!f.date)throw Error(tr('Clear the deadline in Edit project to remove it from this project.'));
  if(remind&&(!f.date||!f.time))throw Error(tr('Choose a date and time for this reminder.'));
  if(!f.date&&(rules.length||f.time))throw Error(tr('Set a date or remove time and repeat options.'));
  if(rules.length&&f.until&&f.until<f.date)throw Error(tr('The end date must follow the start date.'));
  if((rules.length===0)!==(!hasSeries)&&o&&(t.moves.length||Object.keys(t.states).length))throw Error(tr('This item has history. Make a new item to change between repeating and one-time.'));
  const first=rules.length?repeatDates({date:f.date,until:f.until,repeat:rules},f.date,1)[0]:f.date;
  if(rules.length&&!first)throw Error(tr('No matching dates in this range.'));
  commit(()=>{
   if(!hasSeries&&t.date!==f.date&&t.states[t.date])t.states={[f.date]:t.states[t.date]};
   Object.assign(t,{name:f.title.trim(),project:f.project??t.project,kind:f.kind??t.kind,date:f.date,time:f.time,notes:f.notes,repeat:rules,until:rules.length?f.until:'',remind});
   if(enable)(db.alerts??={}).calendar=true;
   if(deadline)project(t.project).due=f.date;
   if(!o)db.items.push(t);
  },()=>{
   if(page==='calendar'){
    if(first&&(!hasSeries||!applies(t,selected)&&!t.moves.some(m=>m.to===selected)))selected=first;
    if(filter!=='all')filter=t.project||'none'
   }
   if(remind&&db.alerts?.calendar&&alerts&&!alerts.enabled())alerts.request();
   else if(remind&&db.alerts?.calendar&&alerts&&!alerts.preciseEnabled?.())notify(tr('Reminder saved. Android may delay it without precise alarm access.'))
  });
 });
 setupRepeatPicker(t)
}
const nfmt=n=>n.toLocaleString(locale);
const fullDate=s=>fmt(s,{day:'numeric',month:'long',year:'numeric'});
const prayerCount=n=>n===1?tr('{0} prayer',n):tr('{0} prayers',n);
const prayerLabel=counts=>prayerCount(sum(counts));
const qazaLabel=counts=>`${prayerLabel(counts)} · ${tr('{0} rakats',rakats(counts))}`;
function estimateForm(){
 const initial=db.balance?'manual':'history',asOf=today();
 let method=initial,reviewing=false,ready=false,sequence=0,computed=null;
 const segment=(value,title)=>btn('entryMode',title,'',value,`aria-pressed="${initial===value}"`);
 const dateField=(label,name,value='')=>field(label,name,value,'date',`min="1900-01-01" max="${asOf}" required`);
 const old=db.balance?db.balance.slice():null;
 const drafts={manual:old||prayers.map(()=>''),history:[]};
 const inputs=prayers.map((name,i)=>`<div class="count-row"><label for="qp${i}">${name}<small>${tr('{0} rakats each',units[i])}</small></label><input aria-label="${name}" type="number" min="0" max="999999" step="1" required inputmode="numeric" id="qp${i}" name="p${i}" placeholder="0"><output id="sub${i}"></output></div>`).join('');
 modal(tr('Qaza balance'),`<div id="qEdit" class="stack">
 <div class="tabs qtabs">${segment('history',tr('By history'))}${segment('manual',tr('Manual counts'))}</div>
 <div id="qManual" class="stack"><p class="small">${tr('Enter what remains for each prayer. Use 0 for none. No dates needed. Past Qaza logs will stay in your history and won’t be subtracted again.')}</p></div>
 <div id="qHistory" class="stack">
 <label>${tr('When did Salah become Fard for you?')}<select name="basis">${options([['age',tr('Birthday and starting age')],['date',tr('Exact start date')]],'age')}</select></label>
 <div id="byAge" class="pair">${dateField(tr('Date of birth'),'birth')}${field(tr('Fard from age'),'age','','number','min="0" max="150" step="1" inputmode="numeric" required placeholder="e.g. 10"')}</div>
 <small id="ageHint" hidden></small>
 <div id="byDate">${dateField(tr('Count from this date'),'start')}</div>
 <label>${tr('Regular prayer')}<select name="credit">${options([['years',tr('Most recent full years')],['since',tr('Since a specific date')],['periods',tr('One or more date ranges')],['none',tr('No full days to subtract')]],'years')}</select></label>
 <div id="byYears" class="stack">${field(tr('Years prayed regularly'),'years','','number','min="0" max="150" step="1" required inputmode="numeric" placeholder="e.g. 7"')}<small>${tr('Counts back from today, including leap days. For earlier years or gaps, choose date ranges.')}</small></div>
 <div id="bySince">${dateField(tr('Regular from this date'),'regular')}</div>
 <div id="byPeriods" class="stack"><small>${tr('Both dates count. Overlapping dates count only once.')}</small><div id="spans" class="stack"></div>${btn('addSpan',tr('+ Another period'),'soft')}</div>
 <small>${tr('Your dates stay in this form. Only completed days through yesterday can be estimated as missed.')}</small>
 ${db.qaza.length?`<label class="checkline"><input type="checkbox" name="deduct" checked>${tr('Subtract {0} logged Qaza prayers by name',db.qaza.length)}</label>`:''}
 ${btn('calculate',tr('Calculate and review'),'primary')}
 <div id="calculation" hidden></div></div>
 <div id="qCounts" class="stack"><small id="qHint">${tr('Adjust any counts for individual prayers or excluded days.')}</small>
 <div class="qrows">${inputs}</div><div class="qsummary"><small>${tr('Remaining balance')}</small><b id="totals" aria-live="polite"></b></div></div></div>
 <div id="qConfirm" class="stack" hidden></div>`,tr('Review balance'),()=>{
  if(today()!==asOf)throw Error(tr('The date changed. Reopen the estimate to use today’s date.'));
  if(!reviewing&&!ready&&method==='history'){calculate();return}
  const values=prayerCounts(read());verifyReviewBalance(db,values);
  if(reviewing){
   commit(()=>{db.balance=values},()=>main.scrollTop=0);return
  }
  review(values)
 });
 const form=sheet.querySelector('form'),submit=form.querySelector('button[type=submit]');
 const control=name=>form.elements.namedItem(name);
 const read=()=>prayers.map((p,i)=>control('p'+i).value);
 const put=values=>prayers.forEach((p,i)=>control('p'+i).value=values[i]??'');
 function show(id,visible){
  const box=$('#'+id);box.hidden=!visible;
  box.querySelectorAll('input,select').forEach(x=>x.disabled=!visible);
 }
 function totals(){
  const values=read();
  values.forEach((v,i)=>$('#sub'+i).textContent=/^\d+$/.test(v)&&+v<=999999?tr('{0} rakats',+v*units[i]):'—');
  try{$('#totals').textContent=qazaLabel(prayerCounts(values))}
  catch(e){$('#totals').textContent=tr('Fill all six counts to see your total.')}
 }
 function redraw(){
  const hist=method==='history',basis=control('basis').value,kind=control('credit').value;
  form.querySelectorAll('[data-act=entryMode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===method)));
  show('qManual',!hist);show('qHistory',hist);
  show('byAge',hist&&basis==='age');show('byDate',hist&&basis==='date');
  const hint=$('#ageHint'),birth=control('birth').value,age=control('age').value;
  hint.hidden=!hist||basis!=='age'||!birth||!age||!control('age').validity.valid;
  if(!hint.hidden)hint.textContent=`${tr('Born {0}',fullDate(birth))} · ${tr('Count from {0}',fullDate(month(birth,+age*12)))}`;
  show('byYears',hist&&kind==='years');show('bySince',hist&&kind==='since');show('byPeriods',hist&&kind==='periods');
  show('qCounts',!hist||ready);$('#qHint').hidden=!hist;
  $('#calculation').hidden=!ready;submit.hidden=hist&&!ready;
  submit.textContent=tr('Review balance');$('#error').textContent='';totals();
 }
 function appendPeriod(){
  const i=sequence++;
  $('#spans').insertAdjacentHTML('beforeend',`<div class="qperiod"><div class="pair">${dateField(tr('From'),'from'+i)}${dateField(tr('Through'),'through'+i)}</div>${i?btn('removeSpan',tr('Remove period'),'text'):''}</div>`);
 }
 function calculate(){
  if(!form.reportValidity())return;
  const f=Object.fromEntries(new FormData(form));
  let input=f.basis==='age'?{birth:f.birth,age:f.age}:{start:f.start};
  if(f.credit==='periods')input.periods=Array.from(form.querySelectorAll('.qperiod'),row=>Array.from(row.querySelectorAll('input'),x=>x.value));
  else if(f.credit==='since')input.regular=f.regular;
  else input.years=f.credit==='none'?0:f.years;
  const result=estimate(input,asOf);
  const values=historyCounts(db,result,asOf,!!f.deduct);
  computed=result;ready=true;
  const creditStart=result.credited&&f.credit==='years'?fullDate(result.from):'';
  $('#calculation').innerHTML=`<div class="panel"><strong>${tr('{0} estimated missed days',result.days)}</strong>
  <p>${result.elapsed?tr('{0} to {1}',fullDate(result.start),fullDate(plus(asOf,-1))):tr('Starting today')} · ${creditStart?tr('{0} full days, with {1} credited from {2}.',result.elapsed,result.credited,creditStart):tr('{0} full days, with {1} credited.',result.elapsed,result.credited)}</p>
  <small>${tr('Each uncovered day starts with six prayers and 20 rakats. On-time prayers are excluded and confirmed misses counted once. {0}',f.deduct?tr('Applicable Qaza entries have been subtracted below.'):'')}</small></div>`;
  put(values);redraw();$('#calculation').scrollIntoView({block:'start'});
 }
 function review(values){
  reviewing=true;$('#qEdit').hidden=true;$('#qConfirm').hidden=false;$('#error').textContent='';
  $('#qConfirm').innerHTML=`<div class="qsummary"><small>${tr('New remaining balance')}</small><b>${qazaLabel(values)}</b></div>
   ${method==='history'&&computed?`<p class="small">${tr('From {0}',fullDate(computed.start))} · ${tr('{0} days credited',computed.credited)} · ${tr('{0} uncovered days before corrections',computed.days)}</p>`:''}
   <div>${prayers.map((p,i)=>`<div class="between time-row"><b>${p}</b><span>${tr('{0} × {1} = {2} rakats',values[i],units[i],values[i]*units[i])}</span></div>`).join('')}</div>
   ${old?`<p class="small">${tr('This replaces your previous {0}. Saved entries and challenge progress stay unchanged.',qazaLabel(old))}</p>`:''}
   ${btn('revise',tr('Edit counts'),'soft')}`;
  submit.textContent=old?tr('Replace remaining balance'):tr('Save remaining balance');sheet.scrollTop=0;
 }
 function invalidate(){ready=false;computed=null;redraw()}
 form.oninput=e=>{
  if(e.target.closest('#qCounts'))totals();
  else if(e.target.closest('#qHistory'))invalidate();
 };
 form.onchange=e=>{if(e.target.tagName==='SELECT')invalidate()};
 form.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const a=b.dataset.act;
  try{
   if(a==='entryMode'&&method!==b.dataset.value){
    drafts[method]=read();method=b.dataset.value;put(drafts[method]);redraw()
   }
   if(a==='addSpan'){appendPeriod();invalidate()}
   if(a==='removeSpan'){b.closest('.qperiod').remove();invalidate()}
   if(a==='calculate')calculate();
   if(a==='revise'){reviewing=false;$('#qConfirm').hidden=true;$('#qEdit').hidden=false;redraw();$('#qCounts').scrollIntoView({block:'start'})}
  }catch(err){notify(err.message);$('#error').scrollIntoView({block:'nearest'})}
 };
 appendPeriod();put(drafts[method]);redraw();
}
document.addEventListener('change',e=>{if(e.target.id==='scope'){filter=e.target.value;render()}});
function act(a,v){
 const s=today();
 if(a==='profile')return profileForm();
 if(a==='eid'){const [day,answer]=v.split('|');return answerEid(day,answer==='yes')}
 if(a==='moon')return answerMoon(v);
 if(a==='eidUndo')return undoMoon();
 if(a==='look')return lookForm();
 if(a==='words')return languageForm();
 if(a==='speak')return saveLanguage(v);
 if(googleAction(a)||dhikrAction(a,v)||noteAction(a,v)||libraryAction(a,v)||reviewAction(a,v)||backupAction(a))return;
 if(a==='retry')return load();
 if(a==='page'){if(v==='today'&&page==='today')main.scrollTop=0;return go(v)}
 if(a==='developer'){
  const link=native?'':'target="_blank"';
  return modal(tr('Developed by'),`<div class="developer-card">${art}<div class="kicker">${'Daylight'}</div><h3>${'Md Shohel Khan'}</h3></div>
   <a class="contact" href="mailto:shohel.expo@gmail.com" rel="noreferrer"><span><small>${tr('Email')}</small>${'shohel.expo@gmail.com'}</span>${icon('right')}</a>
   <a class="contact" href="https://github.com/shohelex" rel="noopener noreferrer" ${link}><span><small>${'GitHub'}</small>${'github.com/shohelex'}</span>${icon('right')}</a>`);
 }
 if(a==='info')return modal(`${'Daylight'} · ${tr('Preview')}`,`<p>${tr('Today, Qaza, Tasbeeh, Library texts, Calendar, Notes and Projects work offline. {0}',native?tr('Records are stored in this installation.'):tr('This browser preview uses local storage. Use fictional data only.'))}</p><p>${tr('Back up your data before removing this app. Android reminders are optional. To get a calendar reminder, edit an item and choose Remind me.')}</p>${btn('developer',`${tr('Developed by Md Shohel Khan')} ${icon('right')}`,'soft full')}${btn('close',tr('Got it'),'primary')}`);
 if(a==='close'){restoreDraft=null;drive?.clear();return sheet.close()}
 if(a==='add')return taskForm(null,v||(page==='calendar'&&project(filter)?filter:''));
 if(a==='edit')return taskForm(decode(v));
 if(a==='project')return projectForm(v);
 if(a==='scope'){filter=v;pending=false;selected=s;mode='Month';return go('calendar')}
 if(a==='agenda'||a==='over'){filter='all';selected=s;mode='Day';pending=a==='over';return go('calendar')}
 if(a==='expand'){expanded=expanded===v?'':v;return render(true)}
 if(a==='sample')return commit(()=>{const demo=example(s);db.items=demo.items;db.projects=demo.projects;db.projects.forEach(p=>p.example=true);db.items.forEach(t=>t.example=true);db.demo=true},()=>{selected=s;filter='all';pending=false;main.scrollTop=0});
 if(a==='clear')return modal(tr('Clear sample plan?'),`<p>${tr('This removes the two example projects and all sample items, including edits. Your own items will be kept. Any you put in a sample project will move to No project.')}</p>`,tr('Clear examples'),()=>commit(()=>{db.items=db.items.filter(t=>!t.example);db.projects=db.projects.filter(p=>!p.example);db.items.forEach(t=>{if(!project(t.project))t.project=''});db.demo=false},()=>filter='all'));
 if(a==='pending')pending=!pending;
 if(a==='reset'){pending=false;filter='all'}
 if(a==='mode')mode=v;
 if(a==='now')selected=s;
 if(a==='day'){selected=v;mode='Day'}
 if(a==='cell'){if(v<'1900-01-01'||v>'2199-12-31')return;selected=v;if(mode==='Week')mode='Day'}
 if(a==='step'){let next=mode==='Month'?month(selected,+v):plus(selected,(mode==='Week'?7:1)*v);if(next>='1900-01-01'&&next<='2199-12-31')selected=next}
 if(a==='jump')return modal(tr('Go to date'),dayInput(tr('Select date'),'date',selected,'required'),tr('Go'),f=>{selected=f.date;sheet.close();render()});
 if(a==='delete')return modal((item(v).repeat.length?tr('Delete series?'):tr('Delete item?')),`<p>${tr('Remove “{0}” and all its dates? This cannot be undone.',esc(item(v).name))}</p>`,tr('Delete'),()=>commit(()=>db.items=db.items.filter(t=>t.id!==v)));
 if(a==='mark'||a==='skip'){
  const {t,original,state}=decode(v);
  return commit(()=>{if((a==='mark'&&state)||(a==='skip'&&state==='skipped'))delete t.states[original];else t.states[original]=a==='skip'?'skipped':'done'});
 }
 if(a==='move'){
  const {t,original}=decode(v);
  return modal(tr('Move this date'),dayInput(tr('New date'),'date',t.moves.find(m=>m.from===original)?.to||original,'required'),tr('Move'),f=>{
   if(onDate(db,'all',f.date).some(o=>o.t===t&&o.original!==original))throw Error(tr('This series already has an entry that day.'));
   commit(()=>{const live=item(t.id);live.moves=live.moves.filter(m=>m.from!==original);if(f.date!==original)live.moves.push({from:original,to:f.date})},()=>selected=f.date)
  });
 }
 if(a==='pray')return prayerForm(s,+v);
 if(a==='weekStats')return weekStats();
 if(a==='extra')return extraForm(v||s);
 if(a==='plusNafl'||a==='removeNafl')return;
 if(a==='times')return timetable();
 if(a==='sunGuide')return timetable('sun');
 if(a==='forbidden'){
  timetable('sun');
  sheet.querySelector('.avoid-band')?.scrollIntoView({block:'nearest'});
  return
 }
 if(a==='prayerPane'){showPrayerPane(v);sheet.scrollTop=0;return}
 if(a==='resetMargins'){
  const form=sheet.querySelector('form');
  for(const [key,n] of Object.entries(defaultMargins))form.elements.namedItem(key).value=n;
  return
 }
 if(a==='place')return locationForm();
 if(a==='fixSettings')return window.TravelLocation?.openSettings?.(fixState==='disabled');
 if(a==='here'&&window.TravelLocation){
  const form=sheet.querySelector('form'),method=form.elements.namedItem('method').value,asr=form.elements.namedItem('asr').value;
  const margins=readMargins(form);
  return requestPosition(true,{place:{mode:'auto',method,asr},margins})
 }
 if(a==='disableTimes')return commit(()=>db.place=null,cancelPosition);
 if(a==='goal')return goalForm();
 if(a==='endGoal')return modal(tr('Remove challenge?'), `<p>${tr('Your Qaza records and outstanding balance will stay unchanged.')}</p>`,tr('Remove challenge'),()=>commit(()=>db.goal=null));
 if(a==='estimate')return estimateForm();
 if(['entryMode','revise','calculate','addSpan','removeSpan'].includes(a))return;
 if(a==='log')return logQaza(+v);
 if(a==='undo')return commit(()=>reverseMakeUp(db,v,Date.now()));
 render();
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(!b)return;try{act(b.dataset.act,b.dataset.value)}catch(e){notify(e.message)}});
window.daylightBack=()=>{if(sheet.open){drive?.clear();restoreDraft=null;sheet.close();return true}if(page==='library'&&readingView&&readingView.k[0]!=='q'){backToList();return true}if(page==='library'&&(readingView||bookList)){go('library');return true}if(page!=='today')go('today');else return false;return true};
function tick(){
 if(db&&!document.hidden&&!fixPending&&(Date.now()>=nextRequest||(positionFix&&!knownFix(positionFix)))&&db.place?.mode==='auto')requestPosition();
 if(db&&!sheet.open){
  const hour=new Date().getHours();
  if(page==='today'&&hour!==shownHour){shownHour=hour;render(true)}
  updatePanel();refreshReview();
 }
 const now=today();if(db&&viewDay!==now&&!sheet.open){if(selected===viewDay)selected=now;viewDay=now;render(true)}}
let lastMinute=-1;
function timePulse(){
 if(document.hidden||!db)return;
 const minute=Math.floor(Date.now()/60000);
 if(lastMinute!==minute){
  lastMinute=minute;syncMoon();window.moonUpdated();
  if(page==='today'||(sheet.open&&$('#prayerPane')))updatePanel()
 }
 updateCountdowns()
}
document.addEventListener('visibilitychange',()=>{tick();timePulse()});
setInterval(tick,30000);setInterval(timePulse,1000);
load();requestPosition();window.refreshChecks();syncMoon();
sheet.addEventListener('cancel',()=>{drive?.clear();restoreDraft=null});
sheet.addEventListener('close',paintBars);
sheet.addEventListener('close',()=>{if(deferredAlert&&!sheet.open)window.refreshChecks()});
