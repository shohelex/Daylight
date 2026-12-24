'use strict';
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url');
const out=path.resolve(process.argv[2]||'test-results');fs.mkdirSync(out,{recursive:true});
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
 const p=await b.newPage({viewport:{width:412,height:892},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
 const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});p.setDefaultTimeout(8000);
 await p.clock.install({time:new Date('2026-12-24T15:30:00Z')});
 await p.addInitScript(()=>{window.buzz=[];window.DaylightTouch={tap:goal=>window.buzz.push(goal)}});
 await p.goto(target);
 const act=async(a,v)=>(await p.locator('dialog[open]').count()?p.locator('dialog[open]'):p).locator('[data-act="'+a+'"]'+(v!==undefined?'[data-value="'+v+'"]':'')).first().click();
 const save=()=>p.locator('dialog button[type=submit]').click();
 const shot=name=>p.screenshot({path:path.join(out,name+'.png')});
 const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('daylight-local-v1')||'{}').dhikr);
 const tap=async n=>{for(let i=0;i<n;i++)await p.tap('#bead')};
 const count=async text=>assert.equal(await p.innerText('#beadCount'),text);
 const says=async(sel,re)=>assert.match((await p.innerText(sel)).replace(/\s+/g,' '),re);
 const fits=async()=>assert(await p.evaluate(()=>[main,document.querySelector('nav'),...document.querySelectorAll('nav button,.bead-actions button,dialog[open]')].every(el=>el.scrollWidth<=el.clientWidth+1)));
 await act('page','tasbeeh');await count('0');await says('#beadRound',/Target 100/);await shot('tasbeeh-start');
 // 100 durood, then reset: the total gains 100 and the counter returns to 0.
 await tap(99);assert.equal(await p.evaluate(()=>buzz.filter(Boolean).length),0);
 await tap(1);await count('100');await says('#beadRound',/Target reached/);
 assert.deepEqual(await p.evaluate(()=>[buzz.length,buzz.filter(Boolean).length]),[100,1]);await shot('tasbeeh-100');
 await act('dhikrSave');await count('0');await says('#beadTotals',/\+100 added to Durood\. Total 100/);
 let d=await data();assert.deepEqual(d.log.durood,[['2026-12-24T21:30',100]]);assert.deepEqual(d.now,{});
 // A mistaken reset can be undone, then saved again.
 await act('dhikrReturn');await count('100');assert.deepEqual((await data()).log,{});
 await act('dhikrSave');await tap(20);await act('dhikrLess');await count('19');
 // Counts not reset yet survive switching, leaving the screen and closing the app.
 await act('dhikrPick','subhanallah');await count('0');await tap(34);await says('#beadRound',/1 of 33 · Round 2/);
 await p.evaluate(()=>window.daylightPause());d=await data();assert.equal(d.now.subhanallah[1],34);assert.equal(d.now.durood[1],19);
 await p.reload();await act('page','tasbeeh');await count('34');
 await act('dhikrPick','durood');await count('19');await tap(3);await p.clock.runFor(1100);assert.equal((await data()).now.durood[1],22);
 await act('dhikrSave');await says('#beadTotals',/Total 122/);
 // 100 counted by hand, away from the phone, goes into the same total. The counter is untouched.
 await tap(2);await act('dhikrAdd');assert.equal(await p.inputValue('[name=item]'),'durood');assert.equal(await p.locator('[name=item] option').count(),13);assert(await p.locator('[name=fresh]').isHidden());await p.fill('[name=count]','0');await save();assert(await p.locator('dialog[open]').count());
 await p.fill('[name=count]','100');await save();await says('dialog',/All time 222/i);await act('close');await count('2');await says('#beadTotals',/Total 222/);
 assert.deepEqual((await data()).log.durood.at(-1),['2026-12-24T21:30',100]);
 await act('dhikrLog','durood');await act('dhikrDrop');await save();await says('dialog',/All time 122/i);await act('close');await act('dhikrLess');await act('dhikrLess');await count('0');
 // Another tasbeeh can be chosen in the form, also from the full history. Only that one changes.
 for(const open of [()=>act('dhikrAdd'),async()=>{await act('dhikrLog','');await act('dhikrAdd')}]){
  await open();await p.selectOption('[name=item]','istighfar');await p.fill('[name=count]','70');await p.fill('[name=day]','2026-12-23');await fits();await shot('tasbeeh-add');await save();
  assert.equal(await p.innerText('#sheetTitle'),'Istighfar');await act('close')
 }
 d=await data();assert.deepEqual(d.log.istighfar,[['2026-12-23',70],['2026-12-23',70]]);assert.equal(d.log.durood.length,2);await says('.bead-card h2',/^Durood$/);
 await p.evaluate(()=>commit(()=>{delete db.dhikr.log.istighfar}));
 // A dhikr that is not in the list can be created in the same form.
 await act('dhikrAdd');await p.selectOption('[name=item]','+');await p.fill('[name=count]','300');await save();await says('#error',/Enter a name/);
 await p.fill('[name=fresh]',' istighfar ');await save();await says('#error',/already have/);assert.equal((await data()).own.length,0);
 await p.fill('[name=fresh]','Ya Salam');await fits();await shot('tasbeeh-add-new');await save();assert.equal(await p.innerText('#sheetTitle'),'Ya Salam');await says('dialog',/All time 300/i);await act('close');
 d=await data();assert.equal(d.own[0].name,'Ya Salam');assert.deepEqual(d.log[d.own[0].id],[['2026-12-24T21:30',300]]);assert.equal(d.log.durood.length,2);
 await p.evaluate(()=>commit(()=>{delete db.dhikr.log[db.dhikr.own[0].id];db.dhikr.own=[]}));
 // A resting or slightly sliding thumb and two thumbs together count. A swipe scrolls and does not.
 {
  const cdp=await p.context().newCDPSession(p),send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
  let x,y;const read=async()=>Number(await p.innerText('#beadCount')),was=await read();
  const aim=async()=>{await p.locator('#bead').scrollIntoViewIfNeeded();await p.waitForTimeout(250);const r=await p.locator('#bead').boundingBox();x=r.x+r.width/2;y=r.y+r.height/2};
  const press=async(ms,dx=0,dy=0)=>{await aim();await send('touchStart',[[x,y]]);if(ms)await p.waitForTimeout(ms);for(let i=1;i<=4&&(dx||dy);i++)await send('touchMove',[[x+dx*i/4,y+dy*i/4]]);await send('touchEnd',[]);await p.waitForTimeout(60)};
  await press(0);assert.equal(await read(),was+1,'tap');await press(800);assert.equal(await read(),was+2,'held');
  await press(0,14);assert.equal(await read(),was+3,'slid across');await press(0,0,14);assert.equal(await read(),was+4,'slid down');
  await press(0,0,-120);assert.equal(await read(),was+4,'swipe');await aim();
  await send('touchStart',[[x-30,y],[x+30,y]]);await send('touchEnd',[]);await p.waitForTimeout(60);assert.equal(await read(),was+6,'two thumbs');
  await p.focus('#bead');await p.keyboard.press('Enter');assert.equal(await read(),was+7,'keyboard');await p.click('#bead');assert.equal(await read(),was+8,'mouse');
  for(let i=0;i<8;i++)await act('dhikrLess');assert.equal(await read(),was);await p.clock.runFor(1100)
 }
 // The person's own tasbeeh.
 await act('dhikrNew');await save();assert(await p.locator('dialog[open]').count(),'a name is required');
 await p.fill('[name=title]','durood');await save();await says('#error',/already have/);
 await p.fill('[name=title]','Ya Lateef <b>');await p.fill('[name=ar]','يا لطيف');await p.fill('[name=goal]','129');await shot('tasbeeh-new');await save();
 await says('.bead-card h2',/Ya Lateef <b>/);await says('#beadRound',/Target 129/);await tap(7);await act('dhikrSave');
 const mine=(await data()).own[0].id;
 // Counts from beads are added by hand with their own date.
 await act('dhikrLog',mine);await act('dhikrAdd');await p.fill('[name=count]','500');await p.fill('[name=day]','2026-12-20');await save();
 await says('dialog',/Today 7 7 days 507 This month 507 All time 507/i);await fits();await shot('tasbeeh-history');
 // Deleting asks first. Backing out keeps everything.
 await act('dhikrDrop');await says('dialog',/cannot be undone/);await act('dhikrLog');await says('dialog',/All time 507/i);
 await act('dhikrDrop');await save();await says('dialog',/All time 500/i);await act('close');
 // Hiding keeps the history. Deleting a tasbeeh says what goes with it.
 await act('dhikrEdit',mine);await p.check('[name=hide]');await save();assert.equal((await data()).log[mine][0][1],500);
 await p.click('.dhikr-hidden summary');await shot('tasbeeh-list');await act('dhikrEdit',mine);await act('dhikrRemove');await says('dialog',/history of 500 counts/);
 await act('dhikrEdit');await act('dhikrRemove');await save();d=await data();
 assert.deepEqual([d.own,d.log[mine],d.goals[mine],d.hidden],[[],undefined,undefined,[]]);assert.equal(d.log.durood.length,2);
 // Built-in targets can change, but their text and history stay.
 await act('dhikrEdit','durood');assert.equal(await p.locator('[name=title]').count(),0);await p.fill('[name=goal]','');await save();await says('#beadRound',/No target/);
 // Vibration can be turned off.
 await act('dhikrStill');await p.evaluate(()=>buzz.length=0);await tap(2);assert.equal(await p.evaluate(()=>buzz.length),0);
 // A failed save keeps the number and says so. The next tap retries.
 await p.evaluate(()=>{window.realSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('full')}});
 await tap(1);await p.clock.runFor(1100);await says('#status',/Could not save your count/);await count('3');
 await p.evaluate(()=>{Storage.prototype.setItem=window.realSet});await tap(1);await p.clock.runFor(1100);assert.equal((await data()).now.durood[1],4);
 // The day changes: today starts again, the total does not.
 await p.clock.setSystemTime(new Date('2026-12-25T03:00:00Z'));await p.clock.runFor(31000);await says('#beadTotals',/Saved today 0 · Total 122/);
 await act('dhikrSave');d=await data();assert.equal(d.log.durood[2][0],'2026-12-24T21:30'.slice(0,11)+d.log.durood[2][0].slice(11),'kept on the day it was counted');
 // Undo never touches an entry other than the one just saved.
 await says('#beadTotals',/\+4 added/);await p.evaluate(()=>commit(()=>dhikrOf(db).log.durood.push([today(),9])));await says('#beadTotals',/Total 135/);
 await p.evaluate(()=>dhikrAction('dhikrReturn','durood'));assert.equal((await data()).log.durood.length,4);
 // Long histories open in parts and the source link opens the narration.
 await p.evaluate(()=>commit(()=>{for(let i=0;i<60;i++)dhikrOf(db).log.durood.push([plus(today(),-i),100])}));
 await act('dhikrLog','');assert.equal(await p.locator('.dhikr-log .row').count(),30);await act('dhikrMore');assert.equal(await p.locator('.dhikr-log .row').count(),64);await act('close');
 for(const width of [320,360,412,620]){await p.setViewportSize({width,height:760});await fits();await p.evaluate(()=>main.scrollTop=0);await shot('tasbeeh-'+width)}
 await p.setViewportSize({width:412,height:892});await p.emulateMedia({colorScheme:'dark'});await shot('tasbeeh-dark');await p.emulateMedia({colorScheme:'light'});
 await act('read','e1|812');await p.waitForSelector('.reader');await says('.reader',/blesses me once, Allah would bless him ten times/);
 // Backups carry the counts. Records without any tasbeeh still open.
 await p.evaluate(()=>showRestore(JSON.stringify(db)));await says('dialog',/6,135 tasbeeh counts/);await act('cancelRestore');
 await p.evaluate(()=>{const old=blank();localStorage.setItem('daylight-local-v1',JSON.stringify(old))});await p.reload();await act('page','tasbeeh');await count('0');
 assert.equal(await p.evaluate(()=>window.daylightBack()),true);assert.equal(await p.evaluate(()=>page),'today');
 assert.deepEqual(errors,[]);
 console.log('Tasbeeh screens passed: count, reset, undo, switch, own entries, history, delete, hide, save failure, day change, sizes, source and backup.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
