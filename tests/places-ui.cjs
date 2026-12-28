'use strict';
// The Masjid and Home graph in Progress: counts, percentages, the curve, gaps and narrow phones.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
const url=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true}),errors=[];
 try{
  const p=await b.newPage({viewport:{width:412,height:1400},reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.clock.setFixedTime(new Date('2026-12-26T21:00:00+06:00'));await p.goto(url);
  const show=(scope,day='2026-12-26')=>p.evaluate(([s,d])=>showHistory(s,d,0),[scope,day]),stats=async()=>(await p.innerText('.place-stats')).replace(/\s+/g,' ').trim(),read=async()=>(await p.innerText('.place-read')).replace(/\s+/g,' ').trim();
  await p.evaluate(()=>{db=blank();render();weekStats()});assert.match(await p.innerText('.place-card'),/your graph starts here/);assert.equal(await p.locator('.place-plot').count(),0);
  // Sun 20 to Sat 26 December. Nothing on the 23rd, a Jumu'ah on the 25th, one Fard without a place on the 26th.
  await p.evaluate(()=>{const d=blank(),day=(s,places,more={})=>{const log={at:{},checked:[],...more};[...places].forEach((c,i)=>{if(c!=='-')log[i]=true;if(c==='m')log.at[i]='masjid';if(c==='h')log.at[i]='home'});d.logs[s]=log};
   day('2026-12-20','mmhhm');day('2026-12-21','hhhhh');day('2026-12-22','mmmmm');day('2026-12-24','hhmh-');day('2026-12-25','hmmmm',{jumuah:true});day('2026-12-26','hx---');day('2026-11-10','mh---');day('2025-06-05','m----');d.logs['2026-12-26'][5]=true;db=validate(d);writeRecords();render();weekStats()});
  // 3+0+5+1+4+0 = 13 at the Masjid and 2+5+0+3+1+1 = 12 at home. Witr and the Fard without a place stay out.
  assert.equal(await stats(),'Masjid 52% 13 Salah Home 48% 12 Salah');assert.match(await p.innerText('.place-card'),/Jumu’ah on 1 Friday\. 1 Salah without a place is not counted/);
  assert.equal(await p.locator('.slot').count(),6);assert.equal(await p.locator('.share-dot').count(),6);assert.equal(await p.locator('.share-line').count(),2);assert.equal(await p.locator('.bridge').count(),1);
  assert.equal(await read(),'Sat, Dec 26 Masjid 0 · 0% Home 1 · 100%');await p.locator('.slot').nth(4).click();assert.equal(await read(),'Fri, Dec 25 Masjid 4 · 80% Home 1 · 20%');
  assert(await p.evaluate(()=>sheet.open&&document.querySelectorAll('.slot[aria-pressed=true]').length===1));if(out)await p.locator('.place-card').screenshot({path:path.join(out,'places.png')});
  await p.keyboard.press('Shift+Tab');assert.match(await read(),/^Thu, Dec 24 Masjid 1 · 25%/);
  await p.click('.place-card summary');assert.deepEqual(await p.locator('.place-card tbody tr').first().locator('th,td').allTextContents(),['Sun, Dec 20','3','2','60%']);assert.equal(await p.locator('.place-card tbody tr').count(),6);
  // The curve stays between its neighbors, and columns stand in proportion on the line.
  assert(await p.evaluate(()=>[...document.querySelectorAll('.share-line')].every(l=>{const n=l.getTotalLength();for(let i=0;i<=200;i++){const y=l.getPointAtLength(n*i/200).y;if(y<23.9||y>120.1)return false}return true})));
  assert(await p.evaluate(()=>{const flat=smoothPath([[0,50],[10,50],[20,10],[30,10]]),box=document.createElementNS('http://www.w3.org/2000/svg','path');box.setAttribute('d','M0 50'+flat);const n=box.getTotalLength();for(let i=0;i<=300;i++){const y=box.getPointAtLength(n*i/300).y;if(y<9.99||y>50.01)return false}return true}));
  assert(await p.evaluate(()=>{const h=(k,i)=>document.querySelectorAll('.place-plot>path.at-'+k+':not(.wash)')[i].getBBox().height;return Math.abs(h('masjid',0)/h('home',0)-1.5)<.02}));
  // Every tab, an empty period, and earlier periods.
  await show('month');assert.equal(await stats(),'Masjid 52% 13 Salah Home 48% 12 Salah');assert.equal(await p.locator('.slot').count(),2);
  await show('year');assert.equal(await stats(),'Masjid 52% 14 Salah Home 48% 13 Salah');assert.equal(await p.locator('.slot').count(),2);
  await show('life');assert.equal(await stats(),'Masjid 54% 15 Salah Home 46% 13 Salah');assert.equal(await p.locator('.slot').count(),2);
  await show('month','2026-10-05');assert.match(await p.innerText('.place-card'),/No Masjid or Home recorded for these dates/);
  // Changing a record changes the graph.
  await p.evaluate(()=>{sheet.close();commit(()=>db.logs['2026-12-26'].at[0]='masjid');weekStats()});assert.equal(await stats(),'Masjid 56% 14 Salah Home 44% 11 Salah');
  for(const width of [320,360,412,600])for(const scope of ['week','month','year','life']){
   await p.setViewportSize({width,height:900});await show(scope);
   assert(await p.evaluate(()=>{const box=document.querySelector('.place-card').getBoundingClientRect(),texts=[...document.querySelectorAll('.place-plot text')].map(t=>t.getBoundingClientRect());return sheet.scrollWidth<=sheet.clientWidth+1&&texts.every(t=>t.left>=box.left&&t.right<=box.right+1)&&texts.every((a,i)=>texts.every((c,j)=>i>=j||a.right<=c.left+.5||c.right<=a.left+.5||a.bottom<=c.top+3||c.bottom<=a.top+3))}),scope+' at '+width)
  }
  assert.deepEqual(errors,[]);console.log('Masjid and Home graph: counts, percentages, curve, gaps, taps, keyboard and narrow phones passed.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
