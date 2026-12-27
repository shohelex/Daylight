const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{pathToFileURL}=require('url');
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
const out=path.resolve(process.argv[2]||'test-results');
fs.mkdirSync(out,{recursive:true});
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
try{
 const p=await browser.newPage({viewport:{width:432,height:936},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
 p.setDefaultTimeout(2500);
 const errors=[];p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 const shot=name=>p.screenshot({path:path.join(out,name+'.png')});
 const click=async(a,v)=>(await p.locator('dialog[open]').count()?p.locator('dialog[open]'):p).locator('[data-act="'+a+'"]'+(v!==undefined?'[data-value="'+v+'"]':'')).first().click();
 const set=(name,value)=>p.locator('dialog [name="'+name+'"]').fill(value);
 const save=()=>p.locator('dialog button[type=submit]').click();
 const has=async text=>assert((await p.locator('main').innerText()).includes(text),'Missing '+text);
 await p.goto(target);
 await shot('start');
 await click('sample');await has('Research paper');await shot('today');
 await p.locator('main').evaluate(m=>m.scrollTop=m.scrollHeight);await shot('scroll');await p.locator('main').evaluate(m=>m.scrollTop=0);
 await click('page','calendar');await shot('calendar');
 await click('mode','Week');await shot('week');
 await click('mode','Day');await shot('day');
 await p.selectOption('#scope','paper');await has('Revise the abstract');
 assert(!((await p.locator('main').innerText()).includes('Islamic seminar')));
 await click('pending');assert(!((await p.locator('main').innerText()).includes('Revise the abstract')));
 await click('pending');await p.selectOption('#scope','none');await has('Islamic seminar');
 await click('page','notes');await click('notesView','projects');await click('project','');await set('title','PhD');await set('date','2030-03-20');await save();await has('PhD');
 await p.locator('button.project-link').last().click();assert.equal(await p.locator('#scope option:checked').innerText(),'PhD');
 await click('jump');await set('date','2030-03-20');await save();await has('PhD deadline');
 await click('add');await set('title','Lab seminar');await p.selectOption('dialog [name=kind]','Seminar');
 await set('date','2030-03-01');await p.click('summary');await p.check('[value=second]');await p.check('[value=last]');await save();
 await click('cell','2030-03-10');await has('Lab seminar');await p.locator('button.rowcopy').filter({hasText:'Lab seminar'}).click();await click('skip');await has('Skipped');
 await click('cell','2030-03-31');await has('Lab seminar');assert.equal(await p.locator('.skipped').count(),0);
 await p.locator('button.rowcopy').filter({hasText:'Lab seminar'}).click();await click('move');await set('date','2030-04-01');await save();await has('Lab seminar');
 await click('mark');assert.equal(await p.locator('.done').count(),1);
 await click('mode','Week');await has('Lab seminar');await click('mode','Day');await has('Attended');
 await click('add');await set('title','<b>Literal & private</b>');await set('date','');await save();await has('<b>Literal & private</b>');
 await click('page','today');await click('pray','0');
 await p.check('[value=fajrBefore]');await p.check('[value=main]');await shot('fajr-sheet');await save();
 await has('1/6 prayers · 2/20 rakats');await has('Sunnah · 2');await has('4 rakats today');await has('MashaAllah');
 await p.waitForTimeout(3250);await shot('fajr-home');await click('weekStats');await shot('seven-days');await click('close');
 await click('extra');assert(await p.isChecked('[value=fajrBefore]'));await click('close');
 await click('pray','0');await save();await has('4 rakats today');
 await click('pray','0');await p.uncheck('[value=main]');await save();await has('0/6 prayers');await has('2 rakats today');
 await click('pray','0');await p.uncheck('[value=fajrBefore]');await save();await has('0 rakats today');
 await click('pray','1');await p.check('[value=main]');await save();await has('1/6 prayers · 4/20 rakats');await click('extra');await p.check('[value=dhuhrBefore]');await p.check('[value=duha]');await click('plusNafl','2');await shot('extras');await save();
 await has('Sunnah · 4');await has('Nawafil · 4');await has('1/6 prayers');
 await click('extra');await click('removeNafl');await save();await has('Nawafil · 2');
 await click('place');await p.selectOption('[name=place]','Dhaka');await save();await has('Suhoor ends');await has('Iftar');
 await click('times');await shot('times');await click('place');await p.selectOption('[name=place]','London');await save();await has('London');
 await click('times');await click('place');await p.selectOption('[name=place]','custom');await set('lat','1');await set('lon','2');await set('zone','Unknown/Invalid');await save();
 assert.match(await p.locator('#error').innerText(),/time zone/);await click('close');await has('London');
 await click('page','qaza');await click('estimate');
 await set('birth','1992-08-12');await set('age','10');await set('years','7');await shot('history-input');
 await click('calculate');assert.match(await p.locator('#calculation').innerText(),/August 12, 2002/);
 assert(await p.isVisible('#qCounts'));await shot('history-review');
 await set('age','11');assert(!await p.isVisible('#qCounts'));
 await p.selectOption('[name=credit]','periods');await set('from0','2019-01-01');await set('through0','2019-12-31');
 await click('addSpan');await set('from1','2019-12-01');await set('through1','2020-12-31');await click('calculate');
 assert.match(await p.locator('#calculation').innerText(),/731 credited/);
 await click('entryMode','manual');assert(!await p.isVisible('[name=birth]'));
 const manual=[2000,1589,1800,1000,1700,1700];
 for(const [i,val] of manual.entries())await set('p'+i,String(val));
 assert.match(await p.innerText('#totals'),/9,789 prayers · 32,456 rakats/);await shot('manual');
 await save();await shot('confirm');await click('revise');await save();await save();await has('32,456 rakats');await has('9,789 prayers');await shot('qaza-manual');
 await click('log','1');await has('32,452 rakats');await has('9,788 prayers');
 await p.reload();await click('page','qaza');await has('32,452 rakats');
 await click('estimate');assert.equal(await p.inputValue('[name=p1]'),'1588');await save();await save();
 await has('32,452 rakats');await click('undo');await has('32,456 rakats');
 await click('estimate');await click('entryMode','history');await set('birth','2000-01-01');await set('age','7');
 await p.selectOption('[name=credit]','since');await set('regular','2007-07-20');await click('calculate');
 assert.match(await p.locator('#totals').innerText(),/1,200 prayers · 4,000 rakats/);await save();await save();await click('log','1');await has('3,996 rakats');await click('undo');await has('4,000 rakats');await click('goal');await save();await has('40 rakats per day');await click('log','1');await has('4 / 200 rakats');await click('undo');await has('0 / 200 rakats');await shot('qaza');
 await p.reload();await has('PhD');await has('London');await has('Nawafil · 2');await has('1/6 prayers');await has('4,000 rakats');await has('Sunnah · 4');
 for(const [width,height] of [[432,936],[412,839],[360,780],[320,640],[780,360]]){
  await p.setViewportSize({width,height});
  for(const tab of ['today','qaza','notes','calendar']){
   await click('page',tab);
   for(const mode of tab==='calendar'?['Day','Week','Month']:['']){
    if(mode)await click('mode',mode);
    const check=await p.evaluate(()=>{
     const m=document.querySelector('main'),n=document.querySelector('nav');
     const before=n.getBoundingClientRect().top;
     m.scrollTop=m.scrollHeight;
     return {fits:m.scrollWidth<=m.clientWidth+1&&document.body.scrollWidth<=innerWidth+1,
       fixed:before===n.getBoundingClientRect().top&&n.getBoundingClientRect().bottom<=innerHeight+1,
       clear:m.firstElementChild.getBoundingClientRect().bottom<=before+1,scroll:m.scrollTop};
    });
    assert(check.fits&&check.fixed&&check.clear,JSON.stringify({width,tab,mode,check}));
    if(tab==='today'&&width===432){assert(check.scroll>0);await shot('today-bottom');console.log('432x936 home scroll distance '+check.scroll+' CSS px')}
   }
  }
 }
 await p.setViewportSize({width:432,height:936});
 await click('page','notes');await click('notesView','projects');await click('clear');await save();await has('PhD');
 assert(!((await p.locator('main').innerText()).includes('Research paper')));
 await click('page','calendar');await p.selectOption('#scope',{label:'PhD'});await click('jump');await set('date','2030-04-01');await save();await has('Lab seminar');await has('Attended');
 await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('no storage')}});
 await click('add');await set('title','Preserve this form');await save();
 assert.match(await p.locator('#error').innerText(),/Could not save/);
 assert.equal(await p.inputValue('[name=title]'),'Preserve this form');
 await click('close');await p.reload();assert(!(await p.locator('main').innerText()).includes('Preserve this form'));
 // Seed previous days only in this isolated test page to exercise a populated chart.
 await p.evaluate(()=>{
  const d=JSON.parse(localStorage.getItem('daylight-local-v1'));
  [3,4,4,6,5,6].forEach((v,i)=>{
    const day=plus(today(),i-6);d.logs[day]={};
    for(let j=0;j<v;j++)d.logs[day][j]=true;
  });
  localStorage.setItem('daylight-local-v1',JSON.stringify(d));
 });
 await p.reload();await click('weekStats');
 assert.deepEqual(await p.locator('.daycol b').allTextContents(),['3','4','4','6','5','6','1']);
 assert.match(await p.innerText('dialog'),/29 main prayers/);await shot('weekly-history');await click('close');
 await p.setViewportSize({width:320,height:640});
 await click('pray','0');assert(await p.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));await click('close');
 await click('page','qaza');await click('estimate');
 assert(await p.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await click('entryMode','history');await p.selectOption('[name=basis]','date');await set('start','2002-08-12');await set('years','7');
 await click('calculate');assert(await p.isVisible('#qCounts'));
 assert(await p.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));await click('close');
 assert.deepEqual(errors,[]);
 console.log('Calendar, projects, occurrence edits, prayer logs, storage failure, restart and five viewport sizes passed.');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
