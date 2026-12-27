'use strict';
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url');
const out=path.resolve(process.argv[2]||'test-results');fs.mkdirSync(out,{recursive:true});
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
 const p=await b.newPage({viewport:{width:432,height:936},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
 const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});p.setDefaultTimeout(8000);
 await p.clock.setFixedTime(new Date('2026-12-21T13:25:36Z'));
 await p.addInitScript(()=>{window.DaylightAlerts={enabled:()=>true,preciseEnabled:()=>true,takeReview:()=>false,
  replace:raw=>{window.plan=JSON.parse(raw);return true}}});
 await p.goto(target);
 const act=async(a,v)=>(await p.locator('dialog[open]').count()?p.locator('dialog[open]'):p).locator('[data-act="'+a+'"]'+(v!==undefined?'[data-value="'+v+'"]':'')).first().click();
 const save=()=>p.locator('dialog button[type=submit]').click();
 const shot=name=>p.screenshot({path:path.join(out,name+'.png')});
 const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('daylight-local-v1')));
 const fits=async()=>assert(await p.evaluate(()=>[main,...document.querySelectorAll('dialog[open]')].every(el=>el.scrollWidth<=el.clientWidth+1&&getComputedStyle(el).scrollbarWidth==='none')));
 await act('place');await p.selectOption('[name=place]','Dhaka');await save();
 await act('alerts');await p.check('[name=enable]');await p.uncheck('[name=checks]');
 for(const n of [5,15,30])await p.check('[name=suhoor][value="'+n+'"]');
 await p.check('[name=iftar][value="15"]');await p.fill('[name=iftarExtra]','12');
 for(const n of [2,3,4,5,6,7])await p.check('[name=solar][value="'+n+'"]');
 await p.evaluate(()=>sheet.scrollTop=0);await fits();await shot('reminder-choices');
 for(const width of [320,360,432]){
  await p.setViewportSize({width,height:760});await fits();
 }
 await p.setViewportSize({width:432,height:936});
 assert(await p.evaluate(()=>{sheet.scrollTop=800;return sheet.scrollTop>0}));
 await save();
 const plan=await p.evaluate(()=>window.plan);
 assert.equal(plan.enabled,true);assert.deepEqual(plan.times,[]);assert.equal(plan.zone,'Asia/Dhaka');
 // Salah times are part of prayer reminders. No jamaat is set here.
 assert.deepEqual([...new Set(plan.events.map(e=>e[1]))].sort((a,b)=>a-b),[0,1,2,3,4,5,6,7,8,9,10,11,12]);
 assert(plan.events.length>=42*11);
 assert(plan.events.every(([t,k,b,exp],i)=>exp>t&&b>=t&&(!i||t>=plan.events[i-1][0])));
 for(const [k,values] of [[0,[30,15,5]],[1,[15,12]]])assert.deepEqual(plan.events.filter(e=>e[1]===k).slice(0,values.length).map(e=>(e[2]-e[0])/60000),values);
 const waiting=await p.evaluate(()=>{db.place.mode='auto';syncReminders(true);return window.plan});
 assert.equal(plan.awaiting,false);assert.equal(waiting.awaiting,true);assert.equal(waiting.events.length,0);assert.equal(waiting.basis,plan.basis);
 await p.reload();await act('alerts');assert.equal(await p.inputValue('[name=iftarExtra]'),'12');
 await p.uncheck('[name=enable]');await save();assert.equal((await p.evaluate(()=>window.plan)).events.length,0);
 const late=async(i,kind,reason,time)=>{
  await act('pray',String(i));await p.check('[name=prayedLater]');
  await p.selectOption('[name=timingKind]',kind);await p.selectOption('[name=reason]',reason);
  await p.fill('[name=offeredTime]',time);if(!i)await shot('woke-late');await save()
 };
 await late(0,'after','sleep','08:45');await late(1,'within','travel','13:58');
 await act('pray','2');await p.check('[value=main]');await save();
 await act('pray','3');await p.check('[name=missed]');await save();
 await act('pray','4');await p.check('[name=later]');await save();
 let d=await data();assert.equal(d.qaza.length,1);assert.deepEqual(d.balance,[0,0,0,1,0,0]);
 await p.reload();await act('weekStats');await fits();
 assert.deepEqual(await p.locator('.chart-legend b').allTextContents(),['1','1','1','1','1']);
 assert.match(await p.innerText('dialog'),/Woke up late/);assert.match(await p.innerText('dialog'),/Travel/);
 await act('historyMode',1);assert.deepEqual(await p.locator('.chart-legend b').allTextContents(),['8','0','0','2']);
 await act('close');
 await p.evaluate(()=>commit(()=>{
  for(let j=1;j<=6;j++)for(let i=0;i<6-j%4;i++)recordDay(db,plus(today(),-j),i,'offered',{},Date.now());
  recordLater(db,'2025-12-31',0,{}, {kind:'after',date:'2026-01-01',reason:'sleep',time:'07:15'},Date.now());
 }));
 await act('weekStats');await shot('salah-graph');
 assert.equal(await p.locator('.daycol').evaluateAll(cols=>new Set(cols.map(c=>c.offsetTop)).size),1);
 assert.equal(await p.locator('.chart-legend svg').count(),5);
 for(const [scope,count] of [[1,5],[2,12],[3,2]]){
  await act('historyScope',scope);assert.equal(await p.locator('.daycol').count(),count);await fits();
 }
 await act('historyBar','2025-01-01|2025-12-31');assert.match(await p.innerText('.history-card h3'),/1 main prayer/);
 await act('historyMode',1);assert.match(await p.innerText('.history-card h3'),/0 rakats/);
 await act('historyMove','2026-01-01');await act('close');
 await act('weekStats');await act('historyScope',2);await act('historyMode',1);
 assert.equal((await p.locator('.chart-legend b').allTextContents())[3],'4');await act('close');
 await act('page','library');await act('book','0');await act('read','e0|1');
 await act('readDone');await act('readDone');await act('bookmark');
 assert.deepEqual((await data()).reading.finished.e0,[1]);assert.match(await p.innerText('.read-count'),/Read 2 times/);
 await p.reload();await act('page','library');await act('read','q114|1');
 for(let n=1;n<=6;n++){await act('readDone');if(n<6)await act('next')}
 await act('repeatSurah');await p.getByText('Ayah 1 / 6',{exact:true}).waitFor();await act('readDone');
 let r=(await data()).reading;
 assert.equal(r.finished.q114.length,6);assert.deepEqual(r.repeats.q114,[1]);
 await p.reload();await act('read','q114|1');await p.locator('.reread').waitFor();await shot('surah-again');
 for(let n=2;n<=6;n++){await act('next');await act('readDone')}
 assert.equal((await data()).reading.surahReads.q114,1);
 await p.evaluate(()=>commit(()=>{
  for(const c of catalog.chapters)db.reading.finished['q'+c.id]=Array.from({length:c.total_verses},(_,i)=>i+1);
  db.reading.finished.q114.pop();
 }));
 await act('readDone');await act('shelf');await shot('quran-complete');
 await act('newRound');await save();await p.getByText('Ayah 1 / 7',{exact:true}).waitFor();
 await act('readDone');await p.reload();
 r=(await data()).reading;assert.equal(r.roundDates.length,1);assert.deepEqual(r.finished.q1,[1]);
 assert.equal(r.finished.q114,undefined);assert.deepEqual(r.finished.e0,[1]);assert.equal(r.stars.length,1);
 assert.equal(r.extraReads['e0|1'].count,1);
 assert.equal(await p.evaluate(()=>{checkReading(db);validateArchive(db);return totalAyahs()}),6236);
 assert(await p.evaluate(()=>{const bad=structuredClone(db);bad.reading.finished.q1=[1,1];try{checkReading(bad)}catch{return true}return false}));
 await act('page','library');await shot('second-reading');await fits();
 assert.deepEqual(errors,[]);
 console.log('Alert schedule, saved preferences, hidden scrollbars, late prayers, four graph ranges, year boundaries, rereading, next Quran round and restore validation passed.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
