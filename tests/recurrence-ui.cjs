'use strict';
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  const p=await b.newPage({viewport:{width:412,height:885},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
  p.setDefaultTimeout(8000);
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  const out=process.argv[2]||'test-results';fs.mkdirSync(out,{recursive:true});
  const shot=n=>p.screenshot({path:path.join(out,n+'.png')});
  const act=(a,v)=>p.locator('[data-act="'+a+'"]'+(v?'[data-value="'+v+'"]':'')).first().click();
  const save=()=>p.locator('dialog button[type=submit]').click();
  await p.clock.setFixedTime(new Date('2027-01-02T03:00:00Z'));
  await p.addInitScript(()=>{window.requests=0;window.DaylightAlerts={enabled:()=>false,request:()=>window.requests++,replace:s=>{window.alarm=JSON.parse(s);return true},takeCalendar:()=>false,takeReview:()=>false}});
  await p.goto(target);await act('page','calendar');await act('add');
  await p.fill('dialog [name=title]','Monthly seminar');
  await p.selectOption('[name=kind]','Seminar');
  await p.fill('[name=date]','2027-02-01');await p.check('[name=remind]');
  assert.equal(await p.inputValue('[name=time]'),'09:00');
  await p.click('summary');
  assert.equal(await p.locator('.repeat-row input').count(),35);
  for(const r of ['m1w6','second','m4w0','last'])await p.check('[value="'+r+'"]');
  const align=()=>p.locator('.repeat-picker').evaluate(d=>{const s=d.closest('dialog');s.scrollTop+=d.getBoundingClientRect().top-s.getBoundingClientRect().top-55});
  await align();await shot('month-weekdays');
  assert.match(await p.innerText('#repeatPreview'),/1st Saturday/);
  assert.match(await p.innerText('#repeatPreview'),/2nd & 4th & last Sunday/);
  for(const width of [320,360,390,412,432]){
   await p.setViewportSize({width,height:885});
   for(const tab of ['weeks','dates']){
    await p.click('[data-month-tab='+tab+']');
    assert(await p.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
   }
  }
  assert.equal(await p.locator('[data-month-panel=dates] input').count(),32);
  for(const r of ['day7','day20','day28','day31','monthEnd'])await p.check('[value="'+r+'"]');
  await align();await shot('month-dates');
  await save();assert.equal(await p.locator('dialog[open]').count(),0);
  assert.equal(await p.evaluate(()=>requests),1);
  assert.equal(await p.evaluate(()=>alarm.calendar&&!alarm.checks&&!alarm.times.length&&!alarm.events.length),true);
  assert(!JSON.stringify(await p.evaluate(()=>alarm)).includes('seminar'));
  await p.reload();await act('page','calendar');
  assert.equal(await p.evaluate(()=>db.items[0].repeat.length),9);
  assert.deepEqual(await p.evaluate(()=>range('2027-02-01',28).filter(s=>onDate(db,'all',s).length)),['2027-02-06','2027-02-07','2027-02-14','2027-02-20','2027-02-28']);
  await act('jump');await p.fill('dialog [name=date]','2027-02-28');await save();
  assert.equal(await p.locator('.rowcopy').count(),1);
  await p.click('.rowcopy');assert.equal(await p.locator('input[name=rule]:checked').count(),9);
  await p.click('[data-clear-repeat]');await p.click('[data-month-tab=dates]');await p.check('[value=day31]');
  await p.fill('[name=until]','2027-03-30');await save();
  assert.match(await p.innerText('#error'),/No matching dates/);
  await p.fill('[name=until]','2027-03-31');await save();
  assert.equal(await p.evaluate(()=>selected),'2027-03-31');
  await act('page','today');await act('alerts');await p.uncheck('[name=calendarAlerts]');await save();
  assert.equal(await p.evaluate(()=>alarm.enabled),false);
  await p.evaluate(()=>{DaylightAlerts.takeCalendar=()=>true;window.refreshChecks()});
  assert.equal(await p.evaluate(()=>page+' '+mode+' '+selected),'calendar Day 2027-01-02');
  assert.deepEqual(errors,[]);
  console.log('Monthly date and weekday selection, narrow screens, consent, persistence, short months and notification destination passed.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
