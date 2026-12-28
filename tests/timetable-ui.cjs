const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url');
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
const out=path.resolve(process.argv[2]||'test-results');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
 const p=await b.newPage({viewport:{width:432,height:936},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
 const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});p.setDefaultTimeout(5000);
 const shot=n=>p.screenshot({path:path.join(out,n+'.png')});
 const act=(a,v)=>p.locator('button[data-act="'+a+'"]'+(v?'[data-value="'+v+'"]':'')+':visible').last().click();
 const save=()=>p.locator('dialog button[type=submit]').click();
 const text=sel=>p.locator(sel+':visible').innerText();
 const local=t=>new Date('2026-12-19T'+t+'+06:00');
 const set=async t=>{await p.clock.setFixedTime(local(t));await p.evaluate(()=>timePulse())};
 const fits=()=>p.evaluate(()=>['main','dialog[open]','#prayerPane','.prayer-face','dialog[open] form'].map(s=>document.querySelector(s)).filter(Boolean).every(n=>n.scrollWidth<=n.clientWidth+1));
 const fastState=async(days,clocks,timers,first,root='main')=>{
  const panel=p.locator(root+' .fast-pair');
  assert.deepEqual(await panel.locator('.fast-day').allTextContents(),days);
  assert.deepEqual(await panel.locator('.fast-clock').allTextContents(),clocks);
  assert.deepEqual(await panel.locator('.digits').allTextContents(),timers);
  assert.equal(await panel.locator('.fast-next .fast-name').innerText(),first);
 };
 const bothToday=['Today · Fajr','Today · Maghrib'],mixed=['Tomorrow · Fajr','Today · Maghrib'],bothNext=['Tomorrow · Fajr','Tomorrow · Maghrib'];
 const alignment=async root=>{
  const result=await p.locator(root+' .fast-pair').evaluate(pair=>{
   const rows=[...pair.querySelectorAll('.fast-time')].map(card=>[...card.children].map(node=>{
    const r=node.getBoundingClientRect();return [r.top,r.bottom,node.clientWidth>=node.scrollWidth-1]
   }));
   return rows[0].every(([top,bottom,fits],i)=>fits&&rows[1][i][2]&&Math.abs(top-rows[1][i][0])<1&&Math.abs(bottom-rows[1][i][1])<1)
  });
  assert(result,root+' fasting labels, times and counters must line up');
 };
 await p.clock.setFixedTime(local('04:06:07'));await p.goto(target);
 await act('profile');await p.fill('[name=first]','Shohel');await save();
 await act('place');await p.selectOption('[name=place]','Dhaka');await save();
 await shot('predawn');
 assert.equal(await p.locator('.hero.moonlit').count(),1);
 assert.match(await text('.lead-watch'),/01:07:53/);
 await set('04:06:08');assert.match(await text('.lead-watch'),/01:07:52/);
 await set('05:13:59');await fastState(bothToday,['5:14 AM','5:15 PM'],['00:00:01','12:01:01'],'Suhoor ends');
 await set('05:14:00');assert.match(await text('.lead-main'),/Fajr[\s\S]*01:21:00 left/);
 await fastState(mixed,['5:15 AM','5:15 PM'],['24:01:00','12:01:00'],'Iftar');
 assert.match(await text('.fast-notice'),/Suhoor ended/);await shot('fajr');
 await set('05:15:00');assert.equal(await p.locator('main .fast-notice').count(),0);
 assert.equal(await p.locator('main .caution-line').count(),3);
 assert.match(await text('.nafl-guide'),/After praying Fajr.*6:55 AM.*After praying Asr.*5:15 PM/s);
 await set('06:35:00');assert.match(await text('.sun-link'),/Sunrise.*Caution/);
 assert.equal(await p.locator('.hero.golden').count(),1);
 assert.match(await text('.active-window'),/Sunrise.*Now/);
 await act('forbidden');assert.match(await text('.avoid-now'),/Sunrise.*Now/);await shot('forbidden');
 await set('06:55:00');assert.equal(await p.locator('.avoid-now').count(),0);
 assert.match(await text('#prayerPane'),/Duha/);await act('close');
 await set('09:16:46');assert.match(await text('.sun-link'),/Duha open/);await shot('morning');
 for(const width of [320,360,390,412,432]){
  await p.setViewportSize({width,height:936});
  for(const size of [15,19]){
   await p.evaluate(size=>document.documentElement.style.fontSize=size+'px',size);
   await alignment('main');
   if(width===320&&size===19)await shot('fast-large');
   await act('times');await alignment('dialog');await act('close');
  }
 }
 await p.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
 await act('times');await shot('today-times');await act('prayerPane','sun');await shot('sun');
 await act('prayerPane','week');assert.equal(await p.locator('.fast-week details').count(),7);
 await p.locator('.fast-week summary').nth(1).click();await set('09:17:00');
 assert.equal(await p.locator('.fast-week details[open]').count(),1);await shot('week');
 await act('place');await p.fill('[name=rise]','25');await p.fill('[name=noon]','15');await p.fill('[name=set]','18');
 await save();await p.reload();assert.match(await text('.sun-times'),/7:00 AM.*11:40 AM/s);
 await set('11:40:00');assert.match(await text('.sun-link'),/Zawal/);
 assert.match(await text('.active-window'),/Zawal.*Now/);
 await set('16:57:00');assert.match(await text('.sun-link'),/Sunset/);await shot('sunset');
 await act('times');assert.match(await text('#prayerPane'),/Until sunset/);await act('close');
 await act('times');
 await set('17:14:59');await fastState(mixed,['5:15 AM','5:15 PM'],['12:00:01','00:00:01'],'Iftar','dialog');
 await set('17:15:00');
 await fastState(bothNext,['5:15 AM','5:16 PM'],['12:00:00','24:01:00'],'Suhoor ends','dialog');
 await act('close');assert.match(await text('.fast-notice'),/Iftar now/);
 await fastState(bothNext,['5:15 AM','5:16 PM'],['12:00:00','24:01:00'],'Suhoor ends');await shot('iftar');
 await set('17:16:00');assert.equal(await p.locator('main .fast-notice').count(),0);
 await fastState(bothNext,['5:15 AM','5:16 PM'],['11:59:00','24:00:00'],'Suhoor ends');
 await set('19:16:00');assert.match(await text('.lead-watch'),/Tomorrow/);await shot('night');
 await p.clock.setFixedTime(new Date('2026-12-20T00:00:00+06:00'));await p.evaluate(()=>timePulse());
 assert.doesNotMatch(await text('.fast-pair'),/Tomorrow/);assert.match(await text('.lead-watch'),/05:15:00/);
 await fastState(bothToday,['5:15 AM','5:16 PM'],['05:15:00','17:16:00'],'Suhoor ends');
 for(const [width,height] of [[320,640],[360,780],[412,839],[432,936],[760,380]]){
  await p.setViewportSize({width,height});assert(await fits(),'Home width '+width);
  await act('times');
  for(const view of ['today','sun','week']){
   await act('prayerPane',view);assert(await fits(),view+' width '+width)
  }
  await act('close')
 }
 await act('place');await act('resetMargins');await p.selectOption('[name=place]','London');await save();
 assert.deepEqual(await p.evaluate(()=>db.prayerMargins),{rise:20,noon:10,set:20});
 assert.match(await text('.city'),/London/);assert.deepEqual(errors,[]);
 console.log('Fasting rollover at Fajr, Maghrib and midnight, shared row alignment, caution highlights, margins, next day, travel, weekly details and five viewport widths passed.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
