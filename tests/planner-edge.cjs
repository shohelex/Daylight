'use strict';
const {chromium}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  const p=await browser.newPage({viewport:{width:360,height:780},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.clock.setFixedTime(new Date('2027-02-14T00:00:00Z'));
  await p.addInitScript(()=>{
   window.DaylightAlerts={
    enabled:()=>true,preciseEnabled:()=>true,takeReview:()=>false,takeCalendar:()=>false,
    replace:s=>{window.alarm=JSON.parse(s);return true}
   };
  });
  const act=(a,v)=>p.locator('[data-act="'+a+'"]'+(v?'[data-value="'+v+'"]':'')).first().click();
  const save=()=>p.locator('dialog button[type=submit]').click();
  const fill=(name,value)=>p.fill('dialog [name="'+name+'"]',value);
  const jump=async d=>{await act('jump');await fill('date',d);await save()};
  const move=async d=>{await act('edit');await act('move');await fill('date',d);await save()};
  const editProject=()=>p.locator('[aria-label="Edit Study"]').click();
  await p.goto(target);

  // A project filter and the pending toggle should affect only the Calendar.
  await act('project');await fill('title','Study');await fill('date','2027-03-05');await save();
  await act('scope');
  assert.equal(await p.innerText('#scope option:checked'),'Study');
  await act('pending');await act('page','today');
  assert.equal(await p.locator('.empty [data-act=add]').count(),1,'Today should allow a personal item while the Calendar is filtered');

  // Insert, edit and complete a personal item from Today with that filter still active.
  await p.locator('.empty [data-act=add]').click();
  assert.equal(await p.inputValue('[name=project]'),'');
  await fill('title','Draft');await p.check('[name=remind]');await save();
  assert.equal(await p.evaluate(()=>alarm.calendar),true);
  await act('edit');await fill('title','Revised draft');await fill('time','12:15');await save();
  await act('mark');await p.reload();
  assert.match(await p.innerText('.done .rowcopy'),/Revised draft.*12:15 PM/s);
  await act('edit');await fill('date','2027-02-15');await save();
  assert.equal(await p.locator('.rowcopy').count(),0);
  await act('agenda');await act('step','1');
  assert.match(await p.innerText('.done .rowcopy'),/Revised draft/);
  await act('edit');await act('delete');await save();
  assert.equal(await p.evaluate(()=>alarm.calendar),false);

  // Clearing an unmodified generated deadline must not leave a phantom pending task.
  await act('page','notes');await act('notesView','projects');await editProject();await fill('date','');await save();
  assert.equal(await p.evaluate(()=>db.items.length),0);
  assert.match(await p.innerText('.project'),/0 pending/);
  assert.doesNotMatch(await p.innerText('.project'),/Due No date/);
  // Preserve notes if the deadline was edited from Today and later cleared.
  await editProject();await fill('date','2027-02-14');await save();
  await act('page','today');await act('edit');await fill('date','');await save();
  assert.match(await p.innerText('#error'),/Edit project/i);
  await fill('date','2027-02-14');await fill('title','Submit final');await fill('notes','Keep this note');
  await p.check('[name=remind]');await save();
  await act('page','notes');await act('notesView','projects');await editProject();await fill('notes','Updated project');await save();
  assert.match(await p.innerText('.project'),/Submit final/);
  await editProject();await fill('date','');await save();
  const saved=await p.evaluate(()=>db.items.filter(t=>t.notes==='Keep this note'));
  assert.equal(saved.length,1);
  assert.equal(saved[0].kind,'Task');
  assert.equal(saved[0].name,'Submit final');
  assert.equal(!!saved[0].remind,false);
  assert.equal(await p.evaluate(()=>alarm.calendar),false);

  // Feb 28 satisfies two weekday rules. Move it to a vacated day and try
  // returning the first occurrence to that day. Neither entry may disappear.
  await act('page','calendar');await p.selectOption('#scope','none');await act('now');
  await act('add');await fill('title','Seminar');await p.selectOption('[name=kind]','Seminar');
  await p.check('[name=remind]');await p.click('summary');
  for(const rule of ['second','last','m4w0'])await p.check('[value="'+rule+'"]');
  await fill('until','2027-02-28');await save();
  await act('page','today');await move('2027-02-15');
  await act('page','calendar');await jump('2027-02-28');await move('2027-02-14');
  await jump('2027-02-15');await move('2027-02-14');
  assert.match(await p.innerText('#error'),/already|conflict/i);
  await act('close');await p.reload();
  const dates=await p.evaluate(()=>range('2027-02-01',28).flatMap(s=>onDate(db,'none',s).map(o=>[o.when,o.original])));
  assert.deepEqual(dates,[['2027-02-14','2027-02-28'],['2027-02-15','2027-02-14']]);
  await act('mark');
  assert.equal(await p.evaluate(()=>onDate(db,'none','2027-02-14')[0].state),'done');
  assert.equal(await p.evaluate(()=>onDate(db,'none','2027-02-15')[0].state),'');

  // A series appears once in the project summary, even before its first meeting.
  await act('project');await fill('title','Research');await save();
  const research=p.locator('.project').filter({hasText:'Research'});
  await research.locator('.project-link').click();
  await act('add');await fill('title','Lab meeting');await p.selectOption('[name=kind]','Seminar');
  await fill('date','2027-03-01');await p.click('summary');
  await p.check('[value=m1w1]');await p.check('[value=m2w1]');await fill('until','2027-03-31');await save();
  const nextMeeting=async day=>{
   await act('page','today');
   assert.match(await research.innerText(),/1 pending/);
   assert.match(await research.innerText(),new RegExp('Lab meeting.*Mar '+day+'\\b'));
   await research.locator('.project-link').click();
   await jump('2027-03-'+String(day).padStart(2,'0'));
  };
  await nextMeeting(1);await move('2027-03-10');
  await nextMeeting(8);await act('edit');await act('skip');
  await nextMeeting(10);await act('mark');
  await act('page','today');assert.match(await research.innerText(),/0 pending/);

  // Trailing days in a calendar grid must respect the same limits as the date picker.
  await act('page','calendar');await act('mode','Month');await jump('2199-12-31');
  for(const mode of ['Month','Week','Day']){
   await act('mode',mode);
   await p.evaluate(()=>{
    document.querySelector('[data-act=step][data-value="1"]')?.click();
    document.querySelector('[data-act=cell][data-value="2200-01-01"]')?.click();
   });
   assert.equal(await p.evaluate(()=>selected),'2199-12-31');
  }
  await jump('1900-01-01');
  await p.evaluate(()=>document.querySelector('[data-act=step][data-value="-1"]')?.click());
  assert.equal(await p.evaluate(()=>selected),'1900-01-01');
  assert.deepEqual(errors,[]);
  console.log('Today edits, filters, deadlines, reminders, conflicting moves, upcoming meetings and calendar limits passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
