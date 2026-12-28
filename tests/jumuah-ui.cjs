'use strict';
// The Friday form, Jumu’ah times and alerts, and the tasbih counter after a Salah.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const out=path.resolve(process.argv[2]||'test-results');fs.mkdirSync(out,{recursive:true});
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
const fri='2026-12-25',J='Jumu’ah';
async function open(b,part,time='13:40:00',day=fri,db){
 const p=await b.newPage({viewport:{width:412,height:915},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
 p.setDefaultTimeout(8000);const errors=[];p.on('pageerror',e=>{console.error(part,e);errors.push(e.message)});
 await p.clock.setFixedTime(new Date(day+'T'+time+'+06:00'));
 await p.addInitScript(db=>{
  if(!localStorage.getItem('daylight-local-v1'))localStorage.setItem('daylight-local-v1',JSON.stringify({v:1,projects:[],items:[],logs:{},balance:null,qaza:[],place:{mode:'Dhaka',method:'Karachi',asr:'hanafi'},...db}));
  window.salah='';window.DaylightAlerts={enabled:()=>true,preciseEnabled:()=>true,request(){},takeReview:()=>false,takeCalendar:()=>false,takeTimetable:()=>false,
   takeSalah:()=>{const s=window.salah;window.salah='';return s},trouble:()=>'[]',settings(){},test:()=>true,replace:raw=>{window.plan=JSON.parse(raw);return true}}
 },db);
 await p.goto(target);
 const dlg=p.locator('dialog[open]');
 return {p,errors,dlg,pray:i=>p.locator('.prayers button').nth(i).tap(),
  save:async()=>{await dlg.locator('button[type=submit]').tap();assert.equal(await dlg.count(),0,await p.locator('#error').textContent().catch(()=>''))},
  shot:n=>p.screenshot({path:path.join(out,n+'.png')}),data:()=>p.evaluate(()=>JSON.parse(localStorage.getItem('daylight-local-v1'))),
  shown:s=>dlg.locator(s).isVisible(),box:(name,v)=>dlg.locator(`[name=${name}][value=${v}]`),
  fits:async()=>{for(const width of [320,360,412]){await p.setViewportSize({width,height:915});assert(await p.evaluate(()=>[...document.querySelectorAll('main,nav,dialog[open],dialog[open] fieldset,.jamaat-rows label,.tasbih-tap')].every(el=>el.scrollWidth<=el.clientWidth+1)),'width '+width)}}}
}
async function fridayPart(b){
 const {p,dlg,pray,save,shot,data,shown,box,fits,errors}=await open(b,'friday');
 assert.equal((await p.locator('.prayers button').nth(1).innerText()).replace(/\s+/g,' '),'2 '+J);assert.match(await p.innerText('.daily-meters'),/0\/6 prayers · 0\/18 rakats/);assert.match(await p.innerText('.daily-meters'),/0\/14 Sunnah/);
 await pray(1);assert.equal(await p.textContent('#sheetTitle'),J);assert.equal(await shown('#whereOffered'),false);assert.equal(await shown('#afterSalah'),false);
 // Choosing Jumu’ah ticks the Fard with 2 rakats and its own Sunnah rows.
 await box('friday','jumuah').check();assert(await box('part','main').isChecked());assert.equal(await p.textContent('#partTotal'),'2 rakats selected');assert(await shown('#afterSalah'));
 assert.equal(await box('part','dhuhrAfter').isVisible(),false);await box('part','jumuahAfter').check();assert.equal(await p.textContent('#partTotal'),'6 rakats selected');await shot('friday-jumuah');await fits();
 // Missed it: Dhuhr has 4 rakats, the Sunnah tick follows, and the place is asked.
 await box('friday','dhuhr').check();assert.equal(await p.textContent('#sheetTitle'),'Dhuhr');assert.equal(await p.textContent('#partTotal'),'6 rakats selected');assert(await box('part','dhuhrAfter').isChecked());
 assert(await shown('#whereOffered'));await box('place','home').check();await shot('friday-dhuhr');await save();
 let log=(await data()).logs[fri];assert.equal(log[1],true);assert.equal('jumuah' in log,false);assert.deepEqual(log.at,{1:'home'});assert.deepEqual(log.checked,['dhuhrAfter']);assert.match(await p.innerText('.daily-meters'),/1\/6 prayers · 4\/20 rakats/);
 // Correct it to Jumu’ah.
 await pray(1);assert(await box('friday','dhuhr').isChecked());await box('friday','jumuah').check();assert.equal(await dlg.locator('button[type=submit]').textContent(),'Save '+J);await save();
 log=(await data()).logs[fri];assert.equal(log.jumuah,true);assert.deepEqual(log.at,{1:'masjid'});assert.deepEqual(log.checked,['jumuahAfter']);assert.match(await p.innerText('.daily-meters'),/2\/18 rakats[\s\S]*1 at the Masjid[\s\S]*4\/14 Sunnah/);
 // Missing both adds one Dhuhr to Qaza.
 await pray(1);await box('friday','jumuah').uncheck();assert.equal(await box('part','main').isChecked(),false);await dlg.locator('[name=missed]').check();assert.match(await p.textContent('#statusHint'),/adds 1 Dhuhr and 4 rakats/);await shot('friday-missed');await save();
 let d=await data();assert.deepEqual(d.balance,[0,1,0,0,0,0]);assert.equal('jumuah' in d.logs[fri],false);assert.equal(d.logs[fri].at?.[1],undefined);
 // Prayed Dhuhr later, within its time.
 await pray(1);await dlg.locator('[name=prayedLater]').check();assert(await box('friday','dhuhr').isChecked());await dlg.locator('[name=timingKind]').selectOption('within');await save();
 d=await data();assert.deepEqual(d.balance,[0,0,0,0,0,0]);assert.equal(d.logs[fri].timing[1].kind,'within');assert.equal('jumuah' in d.logs[fri],false);
 // Ticking the Fard alone on a Friday means Jumu’ah. An alert can choose for the user.
 await p.evaluate(()=>{db.logs={};render();window.salah='2026-12-25|1|masjid';window.refreshChecks()});assert(await box('friday','jumuah').isChecked());await save();assert.equal((await data()).logs[fri].jumuah,true);
 await p.evaluate(()=>{db.logs={};render();window.salah='2026-12-25|1|home';window.refreshChecks()});assert(await box('friday','dhuhr').isChecked());assert(await box('place','home').isChecked());await p.locator('dialog .bar [data-act=close]').tap();
 await pray(1);await box('part','main').check();assert(await box('friday','jumuah').isChecked());await save();
 await p.evaluate(()=>act('weekStats',''));assert.match(await p.innerText('dialog'),/1 Friday/);assert.match(await p.innerText('dialog'),/Fard \+ Witr 2/);await p.locator('dialog .bar [data-act=close]').tap();
 // Other days have no Friday choice.
 await p.evaluate(()=>prayerForm('2026-12-24',1));assert.equal(await dlg.locator('[name=friday]').count(),0);assert.equal(await dlg.locator('[value^=jumuah]').count(),0);assert.equal(await p.textContent('#sheetTitle'),'Dhuhr');
 assert.deepEqual(errors,[]);await p.close()
}
async function timesPart(b){
 const {p,save,shot,data,fits,errors}=await open(b,'times','11:00:00',fri,{alerts:{enabled:true},jamaat:[null,60,null,null,null]});
 assert.match(await p.innerText('.prayer-lead'),/Jumu’ah/);
 const queue=()=>p.evaluate(()=>{syncReminders(true);return window.plan.events.filter(e=>[9,14].includes(e[1])).map(e=>[e[4],e[1],Math.round((e[2]-e[0])/60000)])});
 // Without its own time, Friday follows the Dhuhr jamaat.
 let q=await queue();assert.deepEqual(q.slice(0,4),[[fri,9,60],[fri,14,15],['2026-12-26',9,60],['2026-12-26',14,15]]);
 await p.evaluate(()=>act('jamaat',''));assert.equal(await p.getAttribute('[name=jumuah]','placeholder'),'60');const same=await p.textContent('#jumuahAt');await p.fill('[name=jumuah]','75');assert.notEqual(await p.textContent('#jumuahAt'),same);
 await p.locator('.friday').scrollIntoViewIfNeeded();await shot('jumuah-time');await fits();await p.fill('[name=jumuah]','200');await p.locator('dialog button[type=submit]').tap();assert(await p.locator('dialog[open]').count());await p.fill('[name=jumuah]','75');await save();
 assert.equal((await data()).jumuah,75);q=await queue();assert.deepEqual(q.slice(0,4).map(x=>x[2]),[75,15,60,15]);assert.equal(q.find(x=>x[0]==='2027-01-01')[2],75);
 await p.clock.setFixedTime(new Date(fri+'T12:20:00+06:00'));await p.evaluate(()=>updatePanel());assert.match(await p.innerText('.sun-link'),/^Jumu’ah 1:/);
 await p.evaluate(()=>timetable());const list=await p.innerText('#prayerPane');assert.match(list,/Jumu’ah/);assert.doesNotMatch(list,/Dhuhr/);await shot('friday-times');
 assert.deepEqual(errors,[]);await p.close()
}
async function tasbihPart(b){
 const {p,dlg,pray,save,shot,data,shown,box,fits,errors}=await open(b,'tasbih','19:00:00','2026-12-28',{dhikr:{own:[],goals:{},hidden:[],now:{},log:{}}});
 const tap=async n=>{for(let i=0;i<n;i++)await p.evaluate(()=>tapTasbih(1))},total=async()=>{const {log}=(await data()).dhikr;return ['subhanallah','alhamdulillah','allahuakbar'].map(id=>(log[id]||[]).reduce((n,e)=>n+e[1],0))};
 await pray(3);await box('place','masjid').check();assert(await shown('#tasbih'));const rows=await p.innerText('#afterSalah');assert.match(rows,/33 · 33 · 34/);assert.match(rows,/3 · 3 · 3/);
 await p.locator('#tasbihTap').tap();assert.equal(await p.textContent('#tasbihCount'),'1');await p.locator('#tasbihLess').tap();assert.equal(await p.textContent('#tasbihCount'),'0');
 await tap(12);await shot('tasbih');await fits();await tap(21);assert.equal(await p.textContent('#tasbihName'),'Alhamdulillah');assert.deepEqual(await total(),[33,0,0]);
 await tap(33);await tap(34);assert(await box('adhkar','tasbih').isChecked());assert.equal(await shown('#tasbih'),false);assert.deepEqual(await total(),[33,33,34]);
 for(const id of ['kursi','ainni','quls'])await box('adhkar',id).check();await save();assert.match(await p.innerText('.beside'),/all adhkar after 1/);assert.deepEqual((await data()).logs['2026-12-28'].adhkar,{3:['kursi','tasbih','ainni','quls']});
 // Changed targets, then a count left unfinished is still kept.
 await pray(4);await box('place','home').check();assert.match(await p.innerText('#afterSalah'),/1 · 1 · 1/);await p.locator('#tasbihSet').tap();for(const [i,n] of [[0,10],[1,10],[2,10]])await p.fill('[name=tasbihGoal'+i+']',String(n));await p.locator('#tasbihSet').tap();
 assert.equal(await p.textContent('#tasbihText'),'10 · 10 · 10');await tap(14);await dlg.locator('.bar [data-act=close]').tap();await p.waitForTimeout(80);assert.deepEqual(await total(),[43,37,34]);assert.deepEqual((await data()).dhikr.goals,{subhanallah:10,alhamdulillah:10,allahuakbar:10});
 assert.equal((await data()).logs['2026-12-28'][4]??false,false);
 // The words load from the bundled Quran.
 await pray(0);await box('place','home').check();assert.match(await p.innerText('#afterSalah'),/3 · 3 · 3/);await dlg.locator('#afterSalah summary').tap();await p.waitForFunction(()=>document.querySelector('#qulsText').textContent.length>100);assert.equal(await p.locator('#qulsText br').count(),2);
 assert.deepEqual(errors,[]);await p.close()
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{await Promise.all([fridayPart(b),timesPart(b),tasbihPart(b)]);console.log('Friday form, Jumu’ah times and alerts, and the tasbih counter passed.')}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
