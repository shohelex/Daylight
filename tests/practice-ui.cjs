'use strict';
// Salah and jamaat alerts, where a prayer was offered, the adhkar after it, and notes.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const out=path.resolve(process.argv[2]||'test-results');fs.mkdirSync(out,{recursive:true});
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
const day='2026-12-28',at=s=>new Date(day+'T'+s+'+06:00');
async function open(b,part){
 const p=await b.newPage({viewport:{width:412,height:900},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
 p.setDefaultTimeout(8000);
 const errors=[];p.on('pageerror',e=>{console.error(part,e);errors.push(e.message)});
 await p.clock.setFixedTime(at('12:10:00'));
 await p.addInitScript(()=>{
  window.trouble=[];window.opened=[];window.salah='';
  window.DaylightAlerts={enabled:()=>true,preciseEnabled:()=>true,request(){},takeReview:()=>false,takeCalendar:()=>false,takeTimetable:()=>false,
   takeSalah:()=>{const s=window.salah;window.salah='';return s},trouble:()=>JSON.stringify(window.trouble),settings:x=>window.opened.push(x),test:()=>true,
   replace:raw=>{window.plan=JSON.parse(raw);return true}}
 });
 await p.goto(target);
 const t={p,errors,
  act:async(a,v)=>(await p.locator('dialog[open]').count()?p.locator('dialog[open]'):p).locator('[data-act="'+a+'"]'+(v!==undefined?'[data-value="'+v+'"]':'')).first().click(),
  save:async()=>{await p.locator('dialog button[type=submit]').click();assert.equal(await p.locator('dialog[open]').count(),0,await p.locator('#error').textContent().catch(()=>''))},
  shot:n=>p.screenshot({path:path.join(out,n+'.png')}),
  data:()=>p.evaluate(()=>JSON.parse(localStorage.getItem('daylight-local-v1'))),
  fits:async()=>{for(const width of [320,360,412]){await p.setViewportSize({width,height:900});assert(await p.evaluate(()=>[main,document.querySelector('nav'),...document.querySelectorAll('nav button,dialog[open],.jamaat-rows label')].every(el=>el.scrollWidth<=el.clientWidth+1)),'width '+width)}},
  close:()=>p.locator('dialog .bar [data-act=close]').click()};
 return t
}
async function alertsPart(b){
 const {p,act,save,shot,data,fits,close,errors}=await open(b,'alerts');
 await act('place');await p.selectOption('[name=place]','Dhaka');await save();
 await act('alerts');await p.check('[name=enable]');await p.uncheck('[name=checks]');
 assert(await p.isChecked('[name=salah]'),'Salah alerts are on by default');
 const lead=()=>p.evaluate(()=>[...document.querySelectorAll('[name=lead]:checked')].map(x=>+x.value).concat(document.querySelector('[name=leadExtra]').value));
 assert.deepEqual(await lead(),[15,''],'15 minutes to begin with');
 await p.check('[name=lead][value="10"]');assert.deepEqual(await lead(),[10,'']);
 await p.fill('[name=leadExtra]','25');assert.deepEqual(await lead(),['25']);
 await p.check('[name=lead][value="15"]');assert.deepEqual(await lead(),[15,'']);
 for(const [i,n] of [[0,'25'],[1,'60'],[3,'5']])await p.fill('[name=jamaat'+i+']',n);
 const values=(await p.evaluate(()=>schedule().values.map(Number)));
 const time=ms=>new Date(ms).toLocaleTimeString('en-US',{timeZone:'Asia/Dhaka',hour:'numeric',minute:'2-digit'});
 assert.equal(await p.textContent('#jamaatAt1'),time(values[2]+3600000));
 await p.fill('[name=jamaat0]','170');assert.equal(await p.textContent('#jamaatAt0'),'After its time');await p.fill('[name=jamaat0]','25');
 await p.fill('[name=jamaat2]','181');await p.locator('dialog button[type=submit]').click();assert.equal(await p.locator('dialog[open]').count(),1,'181 minutes is refused');
 await p.fill('[name=jamaat2]','');await fits();await p.evaluate(()=>document.querySelector('#salahSetup').scrollIntoView());await shot('jamaat');await save();
 assert.deepEqual((await data()).jamaat,[25,60,null,5,null]);
 // Dhuhr has a jamaat an hour after it starts. Maghrib's comes after 5 minutes, so its reminder is 10 minutes before Maghrib.
 const rows=(await p.evaluate(()=>plan.events)).filter(r=>r[4]==='2026-12-28');
 assert.deepEqual(rows.map(r=>r[1]),[14,10,16,11,12],'at 12:10 only the Dhuhr jamaat and later times are left');
 assert.deepEqual(rows[0],[values[2]+45*60000,14,values[2]+3600000,values[3],day]);
 assert.deepEqual(rows[2],[values[4]-600000,16,values[4]+300000,values[5],day]);
 assert.deepEqual(rows[3],[values[4],11,values[4]+300000,values[5],day]);
 const next=(await p.evaluate(()=>plan.events)).filter(r=>r[4]==='2026-12-29').map(r=>r[1]);
 assert.deepEqual(next,[8,13,9,14,10,16,11,12]);
 assert(await p.evaluate(()=>plan.events.length<2048&&JSON.stringify(plan).length<200000),'the phone accepts the whole queue');
 // The largest choice possible still fits the phone's limits.
 assert(await p.evaluate(()=>{const a={suhoor:[30,15,5,60],iftar:[30,15,5,60],solar:[2,3,4,5,6,7],salah:true,lead:15,jamaat:[20,20,20,20,20]};
  const rows=timeQueue(a,placeFor(db.place),db.place,undefined,Date.now());return rows.length<=2048&&JSON.stringify(rows).length<150000}));
 assert.match(await p.innerText('#timetable'),/Dhuhr jamaat .*in 00:/s);
 await act('times');assert.match(await p.innerText('#prayerPane'),new RegExp('Jamaat '+time(values[2]+3600000)));await shot('jamaat-times');
 await act('jamaat');assert.equal(await p.inputValue('[name=jamaat1]'),'60');
 await p.uncheck('[name=lead][value="15"]');await p.uncheck('[name=salah]');await p.locator('dialog button[type=submit]').click();
 assert.match(await p.textContent('#error'),/Choose a prayer or fasting reminder/);
 for(const bad of ['0','121','7.5']){await p.fill('[name=leadExtra]',bad);await p.locator('dialog button[type=submit]').click();assert.equal(await p.locator('dialog[open]').count(),1,bad)}
 await p.fill('[name=leadExtra]','12');await save();
 assert.deepEqual((await p.evaluate(()=>plan.events)).filter(r=>r[4]===day).map(r=>[r[1],(r[2]-r[0])/60000]),[[14,12],[16,12]]);
 await act('alerts');assert.deepEqual(await lead(),['12']);await close();
 // A forbidden time is always shown before a coming jamaat.
 await p.clock.setFixedTime(at('16:55:00'));await p.evaluate(()=>{db.jamaat=[null,null,80,null,null];updatePanel()});assert.match(await p.innerText('.sun-link'),/Asr jamaat/);
 await p.clock.setFixedTime(at('17:02:00'));await p.evaluate(()=>updatePanel());assert.match(await p.innerText('.sun-link'),/Sunset · Caution until/);
 // Problems on the phone are named and lead to the right setting.
 await p.evaluate(()=>{trouble=['late','quiet','unknown'];refreshReview()});
 assert.match(await p.innerText('#review-strip'),/Reminders need attention/);
 await act('alerts');assert.equal(await p.locator('.alert-trouble p').count(),2);await shot('trouble');
 await act('fixAlert','late');assert.deepEqual(await p.evaluate(()=>opened),['late']);
 await act('testAlert');assert.match(await p.textContent('#error'),/10 seconds/);await close();
 assert.deepEqual(errors,[]);await p.close()
}
async function prayerPart(b){
 const {p,act,save,shot,data,fits,close,errors}=await open(b,'prayer');
 // Choosing a place marks the prayer as offered. Only one place can be chosen.
 await act('pray','0');await p.check('[value=home]');await p.check('[value=masjid]');
 assert(!await p.isChecked('[value=home]')&&await p.isChecked('[value=main]'));
 assert(await p.isVisible('#afterSalah'));
 for(const id of ['kursi','tasbih','ainni','quls'])await p.check('[value='+id+']');
 await p.click('#afterSalah summary');await p.waitForFunction(()=>document.querySelector('#kursiText').textContent.length>150,null,{timeout:20000});
 assert.match((await p.textContent('#kursiText')).normalize('NFD').replace(/\p{M}/gu,''),/لحى ٱلقيوم/);
 await fits();await p.evaluate(()=>sheet.scrollTop=0);await shot('prayer');await p.evaluate(()=>document.querySelector('#afterSalah').scrollIntoView());await shot('adhkar');await save();
 let log=(await data()).logs[day];
 assert.deepEqual([log[0],log.at,log.adhkar],[true,{0:'masjid'},{0:['kursi','tasbih','ainni','quls']}]);
 assert.match(await p.innerText('.daily-meters'),/1 at the Masjid · all adhkar after 1/);await shot('today');
 // A Salah notice opens its own prayer with the place filled in. Nothing is saved until Save is pressed.
 await p.evaluate(()=>{salah='2026-12-28|1|home';refreshChecks()});
 assert.equal(await p.textContent('#sheetTitle'),'Dhuhr');assert(await p.isChecked('[value=home]')&&await p.isChecked('[value=main]'));
 assert.equal((await data()).logs[day][1],undefined);await p.check('[value=kursi]');await save();
 log=(await data()).logs[day];assert.deepEqual([log.at,log.adhkar[1]],[{0:'masjid',1:'home'},['kursi']]);
 for(const bad of ['2026-12-28|5','2027-01-01|1','x|1|masjid','2026-12-28|1|office','']){await p.evaluate(s=>{salah=s;refreshChecks()},bad);assert.equal(await p.locator('dialog[open]').count(),0,bad)}
 // Unchecking the prayer, or calling it missed, clears both. The other prayer keeps its own.
 await act('pray','1');await p.uncheck('[value=main]');assert(!await p.isChecked('[value=home]')&&!await p.isVisible('#afterSalah'));await p.check('[name=missed]');await save();
 log=(await data()).logs[day];assert.deepEqual([log.at,log.adhkar],[{0:'masjid'},{0:['kursi','tasbih','ainni','quls']}]);
 // A later prayer within its time keeps its place, and so does a make-up.
 await act('pray','0');await p.check('[name=prayedLater]');await p.selectOption('[name=timingKind]','within');assert(await p.isChecked('[value=masjid]'));await save();
 assert.match(await p.locator('.prayers [data-value="0"]').getAttribute('aria-label'),/Later within time · Masjid/);
 await act('pray','1');await p.check('[name=prayedLater]');await p.check('[value=home]');await p.selectOption('[name=timingKind]','after');await save();
 assert.equal((await data()).logs[day].at[1],'home');assert.deepEqual((await data()).balance,[0,0,0,0,0,0]);
 // Witr has neither. An earlier day can be filled in the same way.
 await act('pray','5');assert.equal(await p.locator('#afterSalah,.offered-at').count(),0);await close();
 await act('review');await p.fill('[name=reviewDay]','2026-12-27');await act('reviewOne','2026-12-27|3');await p.check('[value=masjid]');await p.locator('dialog button[type=submit]').click();
 assert.match(await p.innerText('dialog'),/Offered on time · Masjid/);await close();
 await act('weekStats');assert.match((await p.innerText('.place-stats')).replace(/\s+/g,' '),/Masjid 67% 2 Salah Home 33% 1 Salah/);assert.match(await p.innerText('dialog'),/All adhkar after Salah · 1 time/);await shot('progress');await close();
 // A backup with these records is accepted. One with an unknown value is refused.
 const local=await data(),valid=f=>{const d=JSON.parse(JSON.stringify(local));f(d);return p.evaluate(d=>{try{validateArchive(d);return true}catch{return false}},d)};
 assert(await valid(()=>{}));
 for(const f of [d=>d.logs[day].at[0]='moon',d=>d.logs[day].at[5]='home',d=>d.logs[day].adhkar[0]=['x'],d=>d.logs[day].adhkar[0]=[],d=>d.jamaat=[1,2],d=>d.jamaat=[1,2,3,4,999],d=>d.alerts={lead:0},d=>d.alerts={lead:121}])assert(!await valid(f),String(f));
 assert.deepEqual(errors,[]);await p.close()
}
async function notesPart(b){
 const {p,act,save,shot,data,fits,close,errors}=await open(b,'notes');
 await act('page','notes');assert.equal(await p.innerText('nav [aria-current]'),'Notes');assert.match(await p.innerText('main'),/Write your first note/);
 await act('note');await p.fill('[name=text]','   ');await p.locator('dialog button[type=submit]').click();assert.match(await p.textContent('#error'),/Write something/);
 // Text typed before closing the sheet by mistake comes back.
 await p.fill('[name=text]','Khushu improved after reading the meaning\nof <b>Al-Fatihah</b> slowly.');await p.selectOption('[name=topic]','salah');await close();
 await act('note');assert.match(await p.inputValue('[name=text]'),/Khushu improved/);assert.equal(await p.inputValue('[name=topic]'),'salah');await save();
 assert.equal(await p.locator('.note-card').count(),1);assert.equal(await p.locator('.note-card b b').count(),0,'text is not read as HTML');
 await act('note');assert.equal(await p.inputValue('[name=text]'),'','the saved text does not return');await p.fill('[name=title]','Fast of Monday');await p.fill('[name=text]','Felt easy today.');await p.fill('[name=day]','2026-12-21');await p.selectOption('[name=topic]','fasting');await save();
 assert.deepEqual(await p.locator('.note-card b').allInnerTexts(),['Khushu improved after reading the meaning','Fast of Monday']);
 for(let i=0;i<5;i++){await act('note');await p.fill('[name=text]','Lesson '+i);await save()}
 await p.fill('#noteSearch','fasting');assert.equal(await p.locator('.note-card').count(),1);await p.fill('#noteSearch','');
 await p.evaluate(()=>notify(''));await fits();await shot('notes');
 await p.locator('.note-card',{hasText:'Fast of Monday'}).click();await p.fill('[name=text]','Felt easy, alhamdulillah.');await save();
 assert.equal((await data()).notes.length,7);assert.equal((await data()).notes[1].text,'Felt easy, alhamdulillah.');
 await p.locator('.note-card',{hasText:'Lesson 4'}).click();await act('deleteNote');await save();assert.equal((await data()).notes.length,6);
 // Projects keep everything they had, one tap away.
 await act('notesView','projects');await act('project','');await p.fill('[name=title]','Memorise Al-Mulk');await p.fill('[name=date]','2027-02-01');await save();
 assert.match(await p.innerText('main'),/Memorise Al-Mulk/);await fits();await shot('projects');
 await p.reload();await act('page','notes');assert.equal(await p.locator('.note-card').count(),6);
 const local=await data(),valid=f=>{const d=JSON.parse(JSON.stringify(local));f(d);return p.evaluate(d=>{try{validateArchive(d);return true}catch{return false}},d)};
 assert(await valid(()=>{}));
 for(const f of [d=>d.notes={},d=>d.notes[0].text='',d=>d.notes[0].day='soon',d=>d.notes[0].topic='x',d=>d.notes[1].id=d.notes[0].id,d=>d.notes[0].text='x'.repeat(6001)])assert(!await valid(f),String(f));
 await p.evaluate(d=>showRestore(JSON.stringify(d)),local);assert.match(await p.innerText('dialog'),/6 notes/);await save();assert.equal((await data()).notes.length,6);
 assert.deepEqual(errors,[]);await p.close()
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  const failed=(await Promise.allSettled([alertsPart(b),prayerPart(b),notesPart(b)])).filter(r=>r.status==='rejected');
  failed.forEach(r=>console.error(r.reason));assert.equal(failed.length,0);
  console.log('Salah and jamaat alerts, phone settings, Masjid and home, adhkar after Salah, notes and projects passed.')}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
