const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url');
const out=path.resolve(process.argv[2]||'test-results');fs.mkdirSync(out,{recursive:true});
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
 const p=await b.newPage({viewport:{width:432,height:936},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
 const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});p.setDefaultTimeout(9000);
 await p.clock.setFixedTime(new Date('2026-12-21T13:25:36Z'));
 await p.goto(target);
 const act=(a,v)=>p.locator('[data-act="'+a+'"]'+(v?'[data-value="'+v+'"]':'')).first().click();
 const save=()=>p.locator('dialog button[type=submit]').click();
 const shot=name=>p.screenshot({path:path.join(out,name+'.png')});
 const has=async t=>{await p.getByText(t,{exact:false}).first().waitFor({state:'visible'})};
 const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('daylight-local-v1')));
 assert.deepEqual(await p.evaluate(()=>['2026-04-14','2024-03-14','2025-02-21','2026-12-16'].map(banglaDate)),['১ বৈশাখ ১৪৩৩','৩০ ফাল্গুন ১৪৩০','৮ ফাল্গুন ১৪৩১','১ পৌষ ১৪৩৩']);
 await act('profile');await p.fill('[name=first]','Shohel');await save();await has('Good evening, Shohel!');
 const fixed=new Date('2026-12-21T13:25:36Z');
 const greetings=async(day,times)=>{
  const said=[];
  for(const time of times){
   await p.clock.setFixedTime(new Date(day+'T'+time+':00+06:00'));
   said.push(time+' '+await p.evaluate(()=>{updatePanel();return document.querySelector('.salute h1').textContent.match(/^Good (\w+), Shohel!$/)[1]}))
  }
  await p.clock.setFixedTime(fixed);await p.evaluate(()=>updatePanel());return said
 };
 // Without a location the night ends at 5 AM.
 assert.deepEqual(await greetings('2026-12-21',['00:00','02:00','04:59','05:00','11:59','12:00','16:59','17:00','21:00','23:59']),
  ['00:00 evening','02:00 evening','04:59 evening','05:00 morning','11:59 morning','12:00 afternoon','16:59 afternoon','17:00 evening','21:00 evening','23:59 evening']);
 await act('place');await p.selectOption('[name=place]','Dhaka');await shot('dhaka-map');await save();await has('Dhaka');await shot('shohel');
 // With a timetable it ends at Fajr, in winter and in summer.
 for(const day of ['2026-12-21','2026-06-21']){
  const fajr=await p.evaluate(day=>+timesFor(db.place,schedule().place,new Date(day+'T12:00:00+06:00')).values[0],day);
  const clock=at=>new Date(at+21600000).toISOString().slice(11,16);
  const before=clock(fajr-60000),after=clock(fajr+60000);
  assert(before>'03:30'&&after<'05:30',before);
  assert.deepEqual(await greetings(day,['00:00','03:00',before,after,'11:59','12:00','17:00','23:59']),
   ['00:00 evening','03:00 evening',before+' evening',after+' morning','11:59 morning','12:00 afternoon','17:00 evening','23:59 evening']);
 }
 // An early northern Fajr does not turn the middle of the night into morning.
 const north=[];
 for(const time of ['02:00','03:00']){
  await p.clock.setFixedTime(new Date('2026-12-21T'+time+':00+06:00'));
  north.push(await p.evaluate(()=>{
   const at=text=>new Date('2026-12-21T'+text+':00+06:00');
   return localHeader({place:{zone:'Asia/Dhaka'},values:[at('01:30')],sunrise:at('04:00'),sunset:at('22:00')}).match(/Good (\w+)/)[1]
  }))
 }
 assert.deepEqual(north,['evening','morning']);await p.clock.setFixedTime(fixed);
 assert.match(await p.locator('.clocks').innerText(),/Rajab.*1448 AH/);
 const checks=await p.evaluate(()=>moonTimes(schedule().place,db.place,new Date()).map(x=>x[0]));
 assert(checks.some((v,i)=>checks[i+1]-v===3600000&&checks[i+2]-v===10800000),'7, 8 and 10 pm at the end of a month');
 assert(checks.some(v=>checks.includes(v+1200000)&&checks.includes(v+2400000)),'20 and 40 minutes after sunset');
 const boundaries=await p.evaluate(()=>{
   const d=schedule(),zone=d.place.zone;
   return [new Date('2026-12-21T00:00:00+06:00'),d.sunrise,d.sunset].map(value=>
    [-60000,0,60000].map(delta=>{
     const now=new Date(+value+delta);
     const params=timesFor(db.place,d.place,now);
     const {civil,bangla,hijri,solar}=calendarDays(now,zone,params);
     return [civil.slice(-2),bangla.slice(-2),hijri.slice(-2),solar];
    }));
 });
 const dates=(a,b,c)=>[a,b,c,true];
 assert.deepEqual(boundaries,[
  [dates('20','20','21'),dates('21','20','21'),dates('21','20','21')],
  [dates('21','20','21'),dates('21','21','21'),dates('21','21','21')],
  [dates('21','21','21'),dates('21','21','22'),dates('21','21','22')]
 ]);
 await act('profile');await p.selectOption('[name=lang]','ar');await save();assert.match(await p.locator('.clocks').innerText(),/رجب/);
 await act('profile');await p.selectOption('[name=lang]','en');await save();
 await act('place');await p.locator('#cityMap').click({position:{x:200,y:95}});
 assert.equal(await p.inputValue('[name=place]'),'custom');await save();
 await act('page','library');await shot('shelf');
 await p.fill('#surahSearch','114');await act('read','q114|1');await has('An-Naas');
 await act('next');await has('Ayah 2 /');await act('readDone');await act('bookmark');
 await act('bangla');await p.locator('article [lang=bn]').first().waitFor();await act('bangla');
 await act('listen');assert.equal(await p.locator('[name=voice] option').count(),6);await p.selectOption('[name=voice]','2');await shot('qari');await save();
 assert.equal((await data()).reading.voice,2);
 await act('language');await p.selectOption('[name=translation]','both');await save();
 await shot('verse');await p.reload();await has('Continue reading');
 await act('read','q114|2');await has('Ayah 2 /');await has('✓ Read');
 await act('shelf');
 for(let i=0;i<6;i++){
  await act('book',String(i));await p.locator('#findReport').waitFor();
  if(!i){
   await shot('hadith-list');await p.fill('#findReport','Revelation');await p.locator('#reportRows .book-row').first().waitFor();
   await act('read','e0|1');await p.locator('.study-note').waitFor();await shot('english-report');
   await act('toList');await p.fill('#findReport','');await act('bookNext');await p.locator('#reportRows [data-value="e0|21"]').waitFor();await act('bookPrev');
  }
  const first=await p.locator('#reportRows .book-row').first().textContent();assert(/[a-z]/i.test(first));
  await act('read','e'+i+'|1');await p.locator('.study-note').waitFor();assert((await p.locator('article [lang=en]').innerText()).length>10);
  await act('toList');await p.locator('#findReport').waitFor();
  await act('read','h'+i+'|1');await has('Hadith 1 /');await act('jump');
  const max=await p.locator('[name=target]').getAttribute('max');
  await p.fill('[name=target]',max);await save();await has('Hadith '+max+' /');
  assert((await p.locator('.arabic').innerText()).length>10);if(!i)await shot('hadith');await act('toList');await act('shelf')
 }
 const r=(await data()).reading;
 assert.equal(r.stars.length,1);assert.equal(r.positions.q114,2);assert.equal(r.positions.h5,4332);assert.equal(r.recent.length,20);
 await act('page','today');await act('backup');await act('export');
 await p.fill('[name=pass]','reader test fixture');await p.fill('[name=repeatPass]','reader test fixture');
 const downloading=p.waitForEvent('download');await save();const download=await downloading;
 const bookPath=path.join(out,'reading-fixture.daylight');await download.saveAs(bookPath);
 await p.evaluate(()=>localStorage.clear());await p.reload();
 await act('backup');await act('import');await p.fill('[name=pass]','reader test fixture');
 await p.setInputFiles('[name=archive]',bookPath);await save();await has('Review backup');await save();
 assert.deepEqual((await data()).reading,r);
 await act('page','library');
 await act('history');await shot('reading-history');await act('close');await act('stars');await p.locator('dialog[open] [data-act=read]').first().click();await has('Ayah 2 /');
 assert.deepEqual(errors,[]);
 await p.addInitScript(()=>{
  window.TravelLocation={locate:()=>setTimeout(()=>window.daylightPosition({status:'ok',lat:23.8103,lon:90.4125,timestamp:Date.now()}),20)};
  const user={email:'',name:'',versions:[],daily:false};
  window.DaylightDrive={status:()=>JSON.stringify(user),clear:()=>{},connect:()=>{
    Object.assign(user,{email:'sample@example.org',name:'Sample',versions:[{time:Date.now(),size:4096}]});setTimeout(()=>window.driveResult('found'),60)},
    run:(action)=>{if(action==='open')setTimeout(()=>window.driveResult('review'),60);if(action==='resume')user.daily=true},
    candidate:()=>JSON.stringify({v:1,projects:[],items:[],balance:[1,2,3,4,5,6],qaza:[],logs:{}})}
 });
 await p.reload();await act('place');await act('here');await p.waitForTimeout(320);assert.equal((await data()).place.mode,'auto');await shot('current-location');await act('close');await has('Dhaka');await act('backup');await act('gConnect');await has('Backup found');await shot('discovery-simulation');await act('close');
 assert.equal((await data()).reading.positions.h5,4332);
 await act('backup');await p.evaluate(()=>window.driveResult('found'));
 await p.fill('[name=pw]','test fixture');await save();await has('Review backup');await save();
 assert.deepEqual((await data()).balance,[1,2,3,4,5,6]);assert.equal(await p.evaluate(()=>JSON.parse(window.DaylightDrive.status()).daily),true);
 assert.deepEqual(errors,[]);console.log('Calendar fixtures, name, map, Quran, six hadith endings, resume, read state, history, bookmark, simulated Drive discovery, cancel and restore passed.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
