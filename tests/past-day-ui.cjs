'use strict';
// Entering an earlier day: every prayer, Sunnah and Nawafil, without touching today.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{pathToFileURL}=require('url');
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
const out=path.resolve(process.argv[2]||'test-results');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
 const p=await b.newPage({viewport:{width:432,height:936},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
 p.setDefaultTimeout(4000);
 await p.clock.setFixedTime(new Date('2026-12-24T21:30:00+06:00'));
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const day='2026-12-23',box=p.locator('dialog[open]');
 const act=(a,v)=>box.locator('[data-act="'+a+'"]'+(v!==undefined?'[data-value="'+v+'"]':'')).first().click();
 const home=a=>p.locator('main [data-act="'+a+'"]').first().click();
 const save=()=>box.locator('button[type=submit]').click();
 const title=()=>p.innerText('#sheetTitle');
 const row=()=>box.locator('.prayer-review[data-act=extra]').innerText();
 const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('daylight-local-v1')||'null'));
 const pick=async s=>{await home('review');await box.locator('[name=reviewDay]').fill(s);await box.locator('[name=reviewDay]').dispatchEvent('change')};
 await p.goto(target);

 // Nawafil for yesterday, from the day list.
 await pick(day);assert.match(await row(),/Sunnah & Nawafil\s+Not logged/);
 await act('extra');assert.match(await box.innerText(),/Dec 23|23 Dec/);assert.match(await box.locator('button[type=submit]').innerText(),/Save for Dec 23/);
 await p.check('[value=duha]');await p.check('[value=night]');await p.check('[value=dhuhrBefore]');
 await act('plusNafl','2');await act('plusNafl','4');assert.match(await p.innerText('#extraTotal'),/4 Sunnah · 10 Nafl/);
 await p.screenshot({path:path.join(out,'past-nafl.png')});await save();
 assert.equal(await title(),'Review prayers');assert.equal(await p.inputValue('[name=reviewDay]'),day);
 assert.match(await row(),/4 Sunnah · 10 Nafl/);assert.match(await box.innerText(),/Nawafil saved/);
 let d=await data();assert.deepEqual(Object.keys(d.logs),[day]);assert.deepEqual(d.logs[day].additional,[2,4]);assert.equal(d.balance,null);
 assert.match(await p.locator('main').innerText(),/Nawafil · 0/);

 // Then a prayer of the same day. The Nawafil stay, and the list opens again.
 await act('reviewOne',day+'|0');await p.check('[value=main]');await p.check('[value=fajrBefore]');await save();
 assert.equal(await p.inputValue('[name=reviewDay]'),day);assert.match(await row(),/6 Sunnah · 10 Nafl/);assert.match(await box.innerText(),/Fajr saved · 18 rakats/);
 await p.screenshot({path:path.join(out,'past-day.png')});
 await act('reviewOne',day+'|2');await p.check('[name=missed]');await save();
 assert.match(await box.innerText(),/Asr Qaza · \+1 prayer/);assert.deepEqual((await data()).balance,[0,0,1,0,0,0]);

 // Correct it. One extra is removed, nothing else changes.
 await act('extra');assert(await p.isChecked('[value=duha]'));await act('removeNafl','1');await p.uncheck('[value=night]');await save();
 assert.match(await row(),/6 Sunnah · 4 Nafl/);d=await data();assert.equal(d.logs[day][0],true);assert.deepEqual(d.balance,[0,0,1,0,0,0]);
 await act('close');await p.reload();await pick(day);assert.match(await row(),/6 Sunnah · 4 Nafl/);

 // An empty form leaves an untouched date without a record.
 await box.locator('[name=reviewDay]').fill('2026-12-01');await box.locator('[name=reviewDay]').dispatchEvent('change');
 await act('extra');await save();assert.match(await row(),/Not logged/);assert.deepEqual(Object.keys((await data()).logs),[day]);await act('close');

 // The weekly graph leads to the same list, and counts the rakats on that day.
 await home('weekStats');await act('historyMode','1');assert.match(await box.innerText(),/Nawafil 4/);
 await box.locator('[data-act=historyBar][data-value^="'+day+'"]').click();assert.match(await row(),/6 Sunnah · 4 Nafl/);

 // A failed write keeps the form open and the old record.
 await act('extra');await act('plusNafl','4');
 await p.evaluate(()=>{window.oldSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('full')}});
 await save();assert.equal(await title(),'Sunnah & Nawafil');assert.match(await p.innerText('#error'),/Could not save/);
 await p.evaluate(()=>{Storage.prototype.setItem=window.oldSet});assert.deepEqual((await data()).logs[day].additional,[2]);
 await save();assert.match(await row(),/6 Sunnah · 8 Nafl/);

 for(const width of [320,360,432,620]){
  await p.setViewportSize({width,height:890});
  assert(await p.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'list '+width);
  await act('extra');assert(await p.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'form '+width);await save();
 }
 await act('close');

 // Today still works as before and returns to Today.
 await home('extra');assert.match(await box.locator('button[type=submit]').innerText(),/Save today/);await p.check('[value=duha]');await save();
 assert.equal(await box.count(),0);assert.match(await p.locator('main').innerText(),/Nawafil · 2/);assert.deepEqual((await data()).logs[day].additional,[2,4]);
 assert.deepEqual(errors,[]);
 console.log('Earlier day passed: Nawafil, prayers, correction, empty form, graph, failed save, sizes and today.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
