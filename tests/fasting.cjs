'use strict';
// The five days without a fast, against announced Eid dates, and the alerts and answers that depend on them.
const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),{pathToFileURL}=require('url');
const url=pathToFileURL(path.resolve(__dirname,'../app/src/main/assets/index.html')).href;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});let n=0;
 try{
  const p=await b.newPage({viewport:{width:390,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);p.setDefaultNavigationTimeout(30000);
  await p.addInitScript(()=>{window.moon={enabled:true};window.DaylightMoon={status:()=>JSON.stringify(window.moon),plan(){}}});
  const at=t=>p.clock.setFixedTime(new Date(t+':00+06:00'));
  const plusDay=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
  const eq=(a,e,why)=>{assert.deepEqual(a,e,why);n++};
  await at('2027-03-09T12:00');await p.goto(url);
  await p.evaluate(()=>{const d=blank();d.place={mode:'Dhaka',method:'Karachi',asr:'hanafi'};d.alerts={enabled:true,calendar:false,clock:'20:00',since:'2026-12-01',checks:false,suhoor:[30],iftar:[15],solar:[],salah:false,lead:null};db=validate(d);writeRecords();render()});
  const days=(from,count,zone)=>p.evaluate(([from,count,zone])=>range(from,count).map(d=>noFast(d,zone)).filter(Boolean).map(x=>[x.date,x.name,x.ask]),[from,count,zone]);
  // Bangladesh, as the National Moon Sighting Committee announced them.
  for(const [day,name] of [['2023-06-29','Eid al-Adha'],['2024-06-17','Eid al-Adha'],['2025-03-31','Eid al-Fitr'],['2025-06-07','Eid al-Adha'],['2026-03-21','Eid al-Fitr'],['2026-05-28','Eid al-Adha']]){
   const [found]=await days(day,1,'Asia/Dhaka');eq(found?.[1],name,'Bangladesh '+day);
   eq((await p.evaluate(d=>lunarOn(d,'Asia/Dhaka').day,day)),name==='Eid al-Adha'?10:1);
  }
  // Saudi Arabia, a day earlier.
  for(const day of ['2024-06-16','2025-03-30','2025-06-06','2026-03-20','2026-05-27'])eq((await days(day,1,'Asia/Riyadh')).length,1,'Riyadh '+day);
  // First days of months announced in Bangladesh. Whatever the checks settle has to be right. The rest stays open.
  const announced={'2016-09-04':12,'2017-06-26':10,'2017-08-24':12,'2018-08-13':12,'2019-06-05':10,'2019-08-03':12,'2020-05-25':10,'2020-07-23':12,'2021-05-14':10,'2021-07-12':12,'2022-05-03':10,'2022-07-01':12,'2023-04-22':10,'2023-06-20':12,'2024-04-11':10,'2024-06-08':12,
   '2025-02-01':8,'2025-03-02':9,'2025-03-31':10,'2025-04-30':11,'2025-05-29':12,'2025-06-27':1,'2025-07-27':2,'2025-08-26':3,'2025-09-24':4,'2025-10-24':5,'2025-11-23':6,'2025-12-22':7,'2026-03-21':10,'2026-05-19':12,'2026-12-11':7};
  const read=await p.evaluate(list=>list.map(d=>{const l=lunarOn(d,'Asia/Dhaka');return [d,l.day,l.month,l.sure]}),Object.keys(announced));
  for(const [d,day,month,sure] of read)if(sure)eq([day,month],[1,announced[d]],d);
  eq(read.filter(x=>!x[3]).map(x=>x[0]),['2016-09-04','2025-02-01','2025-08-26']);
  // The calendar never jumps, and every month has 29 or 30 days.
  eq(await p.evaluate(()=>{let before=null;return range('2026-01-01',3700).filter(d=>{const l=lunarOn(d,'Asia/Dhaka'),bad=before&&!(l.day===before.day+1&&l.month===before.month)&&!(l.day===1&&before.day>=29);before=l;return bad||l.day>30})}),[]);

  // Exactly five days in a Hijri year. Bangladesh needs no question in 2027.
  const five=['Eid al-Fitr','Eid al-Adha','Day of Tashriq','Day of Tashriq','Day of Tashriq'];
  eq((await days('2027-01-01',354,'Asia/Dhaka')).map(x=>x.slice(1)),five.map(x=>[x,false]));
  // Without a place for the crescent, both Eids are asked, Eid al-Fitr on each day it can be, and the days of Tashriq are still kept.
  for(const zone of ['Asia/Riyadh','Europe/London'])eq((await days('2027-01-01',354,zone)).map(x=>x.slice(1)),['Eid al-Fitr',...five].map(x=>[x,x.startsWith('Eid')]),zone);
  // Twenty years ahead: one Eid al-Fitr each lunar year, with few questions.
  const ahead=await days('2027-01-01',7300,'Asia/Dhaka'),open=ahead.filter(x=>x[2]);
  assert(open.length<=11,'questions '+open.length);assert.equal(ahead.filter(x=>x[1]==='Day of Tashriq').length%3,0);

  // One wrong source does not win. BD Hijri gave 30 Jumada al-Thani for 22 December 2025, but the moon of Rajab had been seen.
  await p.evaluate(()=>{moonCache={bd:true,result:{date:'2025-12-22',day:30,month:6,year:1447,source:'bd'}}});
  eq(await p.evaluate(()=>{const {day,month,sure}=lunarOn('2025-12-22','Asia/Dhaka');return [day,month,sure]}),[1,7,false]);
  // A date online that differs from the other checks turns Eid into a question.
  await p.evaluate(()=>{moonCache={bd:true,result:{date:'2027-03-10',day:30,month:9,year:1448,source:'regional'}}});
  eq((await days('2027-03-10',1,'Asia/Dhaka'))[0].slice(1),['Eid al-Fitr',true]);
  // In 2016 the calendar was a day early. The announced Saudi month puts Bangladesh on 13 September.
  await p.evaluate(()=>{moonCache={}});eq((await days('2016-09-12',1,'Asia/Dhaka'))[0][2],true);
  await p.evaluate(()=>{moonCache={bd:true,saudi:{date:'2016-09-10',day:8,month:12,year:1437}}});
  eq(await days('2016-09-11',7,'Asia/Dhaka'),[['2016-09-13','Eid al-Adha',false],['2016-09-14','Day of Tashriq',false],['2016-09-15','Day of Tashriq',false],['2016-09-16','Day of Tashriq',false]]);
  await p.evaluate(()=>{moonCache={}});

  // An older −1 for Bangladesh is the same as Automatic now, and saving the greeting keeps the answer.
  eq(await p.evaluate(()=>{db.profile={hijri:-1};moonCache={bd:true,announced:{'1448-08':'2027-01-09'}};const l=lunarOn('2027-01-09','Asia/Dhaka');db.profile={};return [l.day,l.month,l.source]}),[1,8,'announced']);
  // The announced first day comes before every check and after the user's own answer. A date that cannot be right is ignored.
  const said=(list,day,profile={})=>p.evaluate(([list,day,profile])=>{db.profile=profile;moonCache={bd:true,announced:list};const l=lunarOn(day,'Asia/Dhaka');db.profile={};moonCache={};return [l.day,l.month,l.source]},[list,day,profile]);
  eq(await said({'1448-08':'2027-01-09'},'2027-01-09'),[1,8,'announced']);eq(await said({'1448-08':'2027-01-10'},'2027-01-09'),[30,7,'checked']);
  eq(await said({'1448-08':'2027-01-09'},'2027-01-09',{moon:{date:'2027-01-09',day:30,month:7,year:1448}}),[30,7,'own']);
  for(const wrong of ['2027-01-12','2027-02-10','2026-01-09','?','2027-1-9'])eq((await said({'1448-08':wrong},'2027-01-10')),[1,8,'checked'],wrong);
  eq(await said({'1448-07':'2026-12-12','1448-08':'2027-01-09'},'2027-01-09'),[29,7,'announced'],'a month of 28 days');
  eq((await said({'1448-08':'2027-01-09'},'2027-01-09',{moonOff:true}))[0],30);
  // Every announced month from 2016 to 2026 gives the right first day, also the three that the checks leave open.
  eq(await p.evaluate(list=>{moonCache={bd:true,announced:Object.fromEntries(Object.entries(list).map(([d,m])=>[calendarDay(plus(d,3),'Asia/Dhaka').year+'-'+String(m).padStart(2,'0'),d]))};
   const bad=Object.keys(list).filter(d=>{const l=lunarOn(d,'Asia/Dhaka');return l.day!==1||l.month!==list[d]||!l.sure||l.source!=='announced'});moonCache={};return bad},announced),[]);

  // The alerts leave these days out, and only these.
  const alertDays=(from,count)=>p.evaluate(([from,count])=>{const place=placeFor(db.place,null);return [...new Set(timeQueue({...db.alerts},place,db.place,db.prayerMargins,Date.parse(from+'T00:00:00+06:00'),count).filter(e=>e[1]<2&&e[4]!=='if').map(e=>zoneDate(place.zone,e[2])))]},[from,count]);
  eq(await alertDays('2027-05-15',8),['2027-05-15','2027-05-16','2027-05-21','2027-05-22','2027-05-23']);
  eq(await alertDays('2027-03-08',5),['2027-03-08','2027-03-09','2027-03-11','2027-03-12','2027-03-13']);
  eq(await alertDays('2028-02-25',3),['2028-02-25','2028-02-26','2028-02-27','2028-02-28'],'an open question keeps the alerts');

  // Settled by the checks: the sign comes without a question, and the announcement keeps one tap.
  const show=async t=>{await at(t);await p.evaluate(()=>{render();timePulse()})},card=()=>p.locator('.prayer-face').innerText();
  await show('2027-03-08T21:00');assert.match(await card(),/Suhoor ends[\s\S]*Iftar/);
  await show('2027-03-09T12:00');assert.match(await card(),/No fasting[\s\S]*Tomorrow[\s\S]*Iftar/);
  await show('2027-03-09T19:10');assert.match(await card(),/Fasting is forbidden tomorrow[\s\S]*Eid al-Fitr · 1 Shawwal 1448[\s\S]*from Thu, Mar 11[\s\S]*The announcement decides/);assert.doesNotMatch(await card(),/Suhoor|Iftar/);
  assert.equal(await p.getByRole('button',{name:/Fasting is forbidden tomorrow.*Eid al-Fitr/}).count(),1,'read aloud');
  await p.click('[data-act=times]');const list=await p.locator('.moon-checks').innerText();
  assert.match(list,/The checks agree[\s\S]*Calendar[\s\S]*Umm al-Qura \+ 1 day[\s\S]*New moon[\s\S]*Easy to see on Tue, Mar 9, sets 54 min after the sun[\s\S]*Month before[\s\S]*Ramadan has 29 days/);
  assert.equal(await p.locator('.no-fast-why [data-act=read]').count(),2);await p.click('[data-act=close]');
  // Nobody answers: the times stay, and the next evening asks again, because Eid can still be the day after.
  await p.evaluate(()=>{db.profile={}});await show('2028-02-27T12:00');assert.match(await card(),/Suhoor|Iftar/);assert.match(await card(),/Is today Eid al-Fitr\?/);
  await show('2028-02-27T19:05');assert.match(await card(),/Suhoor ends[\s\S]*Is tomorrow Eid al-Fitr\?[\s\S]*No, 2 Shawwal/);
  await p.click('[data-act=eid][data-value$=yes]');assert.match(await card(),/Fasting is forbidden tomorrow[\s\S]*from Tue, Feb 29/);await p.click('.prayer-face [data-act=eidUndo]');
  await p.click('[data-act=eid][data-value$=no]');assert.match(await p.locator('.clocks').innerText(),/2 Shawwal 1449/);assert.match(await card(),/Mon, Feb 28 is 2 Shawwal 1449/);assert.doesNotMatch(await card(),/forbidden tomorrow/);
  await p.evaluate(()=>{db.profile={}});await show('2028-02-28T19:05');assert.doesNotMatch(await card(),/Is tomorrow/);
  // Clouds: the user keeps the 30th fast, and the day after is Eid because no month is longer.
  await p.evaluate(()=>{db.profile={}});await show('2028-02-26T19:05');assert.match(await card(),/Suhoor ends[\s\S]*Is tomorrow Eid al-Fitr\?/);assert.doesNotMatch(await card(),/Fasting is forbidden tomorrow/);
  await p.click('[data-act=eid][data-value$=no]');assert.match(await p.locator('.clocks').innerText(),/30 Ramadan 1449/);assert.match(await p.locator('.prayer-face .eid-check').innerText(),/You answered: Sun, Feb 27 is 30 Ramadan 1449[\s\S]*Undo/);
  // Undo right away brings the question back. In the greeting settings the same undo is under the checks.
  await p.click('.prayer-face .eid-check [data-act=eidUndo]');assert.match(await card(),/Is tomorrow Eid al-Fitr/);await p.click('[data-act=eid][data-value$=no]');
  await p.click('[data-act=profile]');assert.match(await p.locator('.moon-checks').innerText(),/You set this date/);await p.click('.moon-checks [data-act=eidUndo]');assert.match(await card(),/Is tomorrow Eid al-Fitr/);await p.click('[data-act=eid][data-value$=no]');
  assert.match(await card(),/Suhoor ends[\s\S]*Iftar/);assert.doesNotMatch(await card(),/Is tomorrow/);
  await show('2028-02-27T19:05');assert.match(await card(),/Fasting is forbidden tomorrow[\s\S]*Eid al-Fitr · 1 Shawwal 1449/);assert.doesNotMatch(await card(),/The announcement decides/);
  await p.click('[data-act=times]');await p.click('[data-act=eidUndo]');assert(await p.evaluate(()=>!db.profile.moon));
  await show('2028-02-26T19:05');await p.click('[data-act=eid][data-value$=yes]');assert.match(await card(),/Fasting is forbidden tomorrow[\s\S]*from Mon, Feb 28/);
  await show('2028-02-27T12:00');assert.match(await card(),/Fasting is forbidden today/);assert.match(await p.locator('.clocks').innerText(),/^(?![\s\S]*≈)[\s\S]*1 Shawwal 1449 AH[\s\S]*set by you/);
  await show('2028-02-27T19:10');assert.match(await card(),/Suhoor ends[\s\S]*Iftar/);
  await p.evaluate(()=>{db.profile={}});await show('2027-03-09T19:10');
  // Confirm by hand, undo, then correct it.
  await p.click('.prayer-face .eid-check [data-value$=yes]');assert.match(await card(),/Fasting is forbidden tomorrow[\s\S]*You answered: Wed, Mar 10 is Eid al-Fitr/);await p.click('.prayer-face .eid-check [data-act=eidUndo]');assert.match(await card(),/The announcement decides/);
  await p.click('.prayer-face .eid-check [data-value$=no]');assert.match(await card(),/Suhoor ends[\s\S]*Iftar/);
  assert.equal(await p.evaluate(()=>validateArchive(JSON.parse(JSON.stringify(db))).profile.moon.day),30);
  // Saving the greeting keeps the answer. Choosing another adjustment replaces it.
  await p.click('[data-act=profile]');assert.match(await p.locator('.moon-checks').innerText(),/Your answer/);await p.fill('[name=first]','A');await p.click('dialog [type=submit]');assert(await p.evaluate(()=>!!db.profile.moon));
  await p.click('[data-act=profile]');await p.selectOption('[name=adjust]','-2');await p.click('dialog [type=submit]');assert(await p.evaluate(()=>!db.profile.moon));
  await p.evaluate(()=>{db.profile={moon:{date:'x',day:99,month:1,year:1}};render()});assert.match(await p.locator('.clocks').innerText(),/Shawwal|Ramadan/);
  // Eid al-Adha the same way: a correction moves it one day on, and the undo brings it back.
  await p.evaluate(()=>{db.profile={}});await show('2027-05-16T19:10');await p.click('.prayer-face .eid-check [data-value$=no]');assert.match(await card(),/Mon, May 17 is 9 Dhu al-Hijjah/);
  eq((await days('2027-05-15',8,'Asia/Dhaka')).map(x=>x[0]),['2027-05-18','2027-05-19','2027-05-20','2027-05-21']);await p.click('.prayer-face .eid-check [data-act=eidUndo]');
  eq((await days('2027-05-15',8,'Asia/Dhaka')).map(x=>x[0]),['2027-05-17','2027-05-18','2027-05-19','2027-05-20']);

  // Eid from the announcement: the sign without a question, and a way to change it.
  await p.evaluate(()=>{db.profile={}});await show('2028-02-26T19:05');assert.match(await card(),/Is tomorrow Eid al-Fitr\?/);
  await p.evaluate(()=>{window.moon={enabled:true,bd:true,last:Date.now(),announced:{'1449-10':'2028-02-27'}};moonUpdated()});
  assert.match(await card(),/Fasting is forbidden tomorrow[\s\S]*Eid al-Fitr[\s\S]*Announced: tomorrow is Eid al-Fitr/);assert.equal(await p.locator('.prayer-face [data-act=eid]').count(),0);
  assert.match(await p.locator('.clocks').innerText(),/Announced in Bangladesh/);
  await p.click('.prayer-face [data-act=profile]');assert.match(await p.locator('.moon-checks').innerText(),/Announced in Bangladesh\.[\s\S]*Announcement[\s\S]*Sun, Feb 27/);await p.click('[data-act=close]');
  await p.evaluate(()=>{window.moon.announced={'1449-10':'2028-02-28'};moonUpdated()});assert.match(await card(),/Suhoor ends[\s\S]*Announced: tomorrow is 30 Ramadan/);
  await p.evaluate(()=>{window.moon.announced={'1449-12':'2028-04-26'};moonUpdated()});await show('2028-05-04T19:10');assert.match(await card(),/Fasting is forbidden tomorrow[\s\S]*Announced: tomorrow is Eid al-Adha/);
  await p.evaluate(()=>{window.moon.announced={'1448-08':'2027-01-09'};moonUpdated()});await show('2027-01-08T19:10');assert.match(await card(),/Announced: tomorrow is 1 Sha’ban/);
  // The alerts of a day without a fast wait for a later announcement in Bangladesh, but not with the user's own date.
  const marked=()=>p.evaluate(()=>timeQueue({...db.alerts},placeFor(db.place,null),db.place,db.prayerMargins,Date.parse('2027-03-08T00:00:00+06:00'),4).filter(e=>e[1]<2&&e[4]==='if').map(e=>zoneDate('Asia/Dhaka',e[2])));
  await at('2027-03-08T12:00');await p.evaluate(()=>{window.moon={enabled:true,bd:true};moonUpdated()});eq(await marked(),['2027-03-10','2027-03-10']);
  // The list of upcoming times goes from Tuesday to Thursday.
  await at('2027-03-09T19:10');await p.evaluate(()=>{render();document.querySelector('[data-act=alerts]').click()});await p.waitForFunction(()=>/Upcoming times/.test(sheet.innerText));
  assert.doesNotMatch(await p.evaluate(()=>[...sheet.querySelectorAll('*')].filter(e=>/^Upcoming times/.test(e.innerText||'')).map(e=>e.innerText).join()),/Wed/);await p.click('[data-act=close]');await at('2027-03-08T12:00');
  eq(await p.evaluate(()=>{db.profile={moon:{date:'2027-03-10',day:1,month:10,year:1448}};return moonFixed('Asia/Dhaka')}),true);
  // An answer for the start of Ramadan leaves Eid to the announcement. An answer for its 30th day decides Eid.
  const fixed=moon=>p.evaluate(moon=>{const old=db.profile;db.profile={moon};const r=moonFixed('Asia/Dhaka');db.profile=old;return r},moon);
  eq([await fixed({date:'2027-02-08',day:1,month:9,year:1448}),await fixed({date:'2027-03-10',day:30,month:9,year:1448}),await fixed({date:'2027-02-08',day:30,month:8,year:1448})],[false,true,false]);
  eq(await marked(),[]);await p.evaluate(()=>{db.profile={}});
  // Around the end of a month an opened app asks again after a quarter of an hour, until the announcement is there.
  const asks=(minutes,announced)=>p.evaluate(([minutes,announced])=>{const now=new Date('2027-01-08T20:40:00+06:00'),place=placeFor(db.place,null);moonCache={bd:true,last:+now-minutes*6e4,announced,result:{date:'2027-01-09',day:29,month:7,year:1448,source:'regional'}};const n=moonTimes(place,db.place,now).some(([at])=>at===+now);moonCache={};return n},[minutes,announced]);
  eq([await asks(20,{}),await asks(5,{}),await asks(20,{'1448-08':'2027-01-10'})],[true,false,false]);
  await p.evaluate(()=>{window.moon={enabled:true};moonUpdated()});
  // Every other month in the same way. Rajab 1448 ends with 30 days, so 1 Sha'ban is Sunday 10 January.
  const strip=()=>p.locator('.prayer-face .eid-check'),clock=()=>p.locator('.clocks').innerText(),own=()=>p.evaluate(()=>db.profile?.moon||null);
  await p.evaluate(()=>{moonCache={};db.profile={}});
  await show('2027-01-07T19:10');assert.equal(await strip().count(),0,'only after the 29th');
  await show('2027-01-08T12:00');assert.match(await clock(),/29 Rajab/);assert.equal(await strip().count(),0);
  await show('2027-01-08T19:10');assert.match(await strip().innerText(),/Tomorrow is 30 Rajab\. The checks agree[\s\S]*Confirm[\s\S]*No, 1 Sha’ban/);assert.match(await card(),/Suhoor ends[\s\S]*Iftar/);
  await p.click('.prayer-face .eid-check [data-value$="|30|7|1448"]');assert.match(await strip().innerText(),/You answered: Sat, Jan 9 is 30 Rajab 1448/);assert.match(await clock(),/30 Rajab 1448 AH[\s\S]*set by you/);
  await p.click('.prayer-face [data-act=eidUndo]');eq(await own(),null);
  // Announced a day earlier than the checks: the date changes at once, stays right all month, and the undo brings the old one back.
  await p.click('.prayer-face .eid-check [data-value$="|1|8|1448"]');assert.match(await clock(),/(^|\s)1 Sha’ban 1448/m);assert.match(await strip().innerText(),/Sat, Jan 9 is 1 Sha’ban 1448/);
  await show('2027-01-22T19:10');assert.match(await clock(),/15 Sha’ban/);await show('2027-01-08T19:10');
  await p.click('.prayer-face [data-act=eidUndo]');assert.match(await clock(),/30 Rajab/);
  await show('2027-01-09T19:10');assert.match(await clock(),/(^|\s)1 Sha’ban 1448/m);assert.equal(await strip().count(),0);
  // Later in the month the first day can still be chosen under the checks, and only 29 or 30 days are offered.
  await show('2027-01-15T12:00');await p.click('[data-act=profile]');
  eq(await p.locator('.moon-days button').allInnerTexts(),['Sat, Jan 9','Sun, Jan 10']);eq(await p.locator('.moon-days [aria-pressed=true]').innerText(),'Sun, Jan 10');assert.equal(await p.locator('.moon-checks [data-act=eidUndo]').count(),0);
  await p.click('.moon-days button >> nth=0');assert.match(await clock(),/7 Sha’ban/);
  // The answer counts for Ramadan too: its month before now ends on 7 February. An answer for Ramadan keeps the one for Sha'ban.
  await show('2027-02-06T19:10');assert.match(await strip().innerText(),/30 Sha’ban/);assert.match(await strip().innerText(),/1 Ramadan/);
  await p.click('.prayer-face .eid-check [data-value$="|1|9|1448"]');eq(await own(),{date:'2027-02-07',day:1,month:9,year:1448,was:{date:'2027-01-09',day:1,month:8,year:1448}});assert.match(await clock(),/(^|\s)1 Ramadan 1448/m);
  eq(await p.evaluate(()=>validateArchive(JSON.parse(JSON.stringify(db))).profile.moon.was.day),1);
  await p.click('.prayer-face [data-act=eidUndo]');eq((await own()).month,8);
  // A second answer to the same question replaces the first, so one undo is enough.
  await p.evaluate(()=>{db.profile={}});await show('2027-01-08T19:10');await p.click('.prayer-face .eid-check [data-value$="|1|8|1448"]');
  await p.click('[data-act=profile]');await p.click('.moon-days button >> nth=1');eq(await own(),{date:'2027-01-10',day:1,month:8,year:1448});
  await p.click('[data-act=profile]');await p.click('.moon-checks [data-act=eidUndo]');eq(await own(),null);
  // The adjustment list shows the date each choice gives. Automatic already has the day for Bangladesh.
  await show('2026-12-28T12:00');await p.click('[data-act=profile]');
  eq(await p.locator('[name=adjust] option').allInnerTexts(),['−1 day · 17 Rajab','Automatic · 18 Rajab','+1 day · 19 Rajab','+2 days · 20 Rajab']);
  for(const [value,want] of [['-2',/17 Rajab/],['3',/19 Rajab/],['1',/20 Rajab/],['0',/18 Rajab/]]){if(!await p.locator('[name=adjust]').isVisible())await p.click('[data-act=profile]');await p.selectOption('[name=adjust]',value);await p.click('dialog [type=submit]');assert.match(await clock(),want)}
  await p.evaluate(()=>{db.profile={}});
  // Eid al-Adha confirmed and undone: the first day of Dhu al-Hijjah that was chosen before stays.
  await show('2027-05-10T12:00');await p.click('[data-act=profile]');const adhaFirst=await p.locator('.moon-days button').allInnerTexts();assert(adhaFirst.includes('Sat, May 8'),adhaFirst.join());
  await p.click('.moon-days [aria-pressed=true]');await show('2027-05-16T19:10');await p.evaluate(()=>answerEid('2027-05-17',true));eq([(await own()).day,(await own()).was.day],[10,1]);
  await p.evaluate(()=>undoMoon());eq((await own()).day,1);await p.evaluate(()=>{db.profile={}});
  // Ramadan settled at 30 days still leaves room for an announced Eid.
  const full=await p.evaluate(()=>range('2027-01-01',9000).find(d=>{const e=monthEnd(d,'Asia/Dhaka');return e&&e.next.month===10&&!e.first&&!e.ask}));
  await show(plusDay(full,-1)+'T21:00');assert.match(await strip().innerText(),/Tomorrow is 30 Ramadan[\s\S]*No, Eid al-Fitr/);await p.click('.prayer-face .eid-check [data-value*="|1|10|"]');assert.match(await card(),/Fasting is forbidden tomorrow/);assert.match(await strip().innerText(),/is Eid al-Fitr/);
  await p.evaluate(()=>{db.profile={}});
  // Each month of twenty years has exactly one such day, and answering either way gives 29 or 30 days and the right next day.
  const every=await p.evaluate(()=>{const z='Asia/Dhaka',bad=[];let ends=0,first=0;
   for(const d of range('2027-01-01',7300)){const l=lunarOn(d,z);if(l.day===1)first++;const e=monthEnd(d,z);if(!e)continue;ends++;
    if(l.day!==(e.first?1:30)||l.month!==(e.first?e.next:e.last).month)bad.push([d,'shown']);
    if(ends%6)continue;
    for(const answer of [e.next,e.last]){db.profile={moon:{date:d,...answer}};const a=lunarOn(d,z),b=lunarOn(plus(d,1),z),want=answer.day===1?[1,answer.month,2,answer.month]:[30,answer.month,1,e.next.month];if(JSON.stringify([a.day,a.month,b.day,b.month])!==JSON.stringify(want))bad.push([d,answer.day,a,b])}
    db.profile={}}
   return {bad,ends,first}});
  eq(every.bad,[]);assert(Math.abs(every.ends-every.first)<=1,JSON.stringify([every.ends,every.first]));
  await p.evaluate(()=>{db.profile={}});

  // 9 Dhu al-Hijjah: today's Iftar stays beside the sign for tomorrow.
  await p.evaluate(()=>{window.moon={bd:true,result:{date:'2027-05-16',day:9,month:12,year:1448,source:'regional'}};moonUpdated()});
  await show('2027-05-16T10:00');assert.match(await card(),/No fasting[\s\S]*Tomorrow[\s\S]*Eid al-Adha[\s\S]*Iftar[\s\S]*6:34 PM/);
  await show('2027-05-16T19:10');assert.match(await card(),/Fasting is forbidden tomorrow/);
  await show('2027-05-17T03:00');assert.match(await card(),/Fasting is forbidden today[\s\S]*Fri, May 21/);
  await show('2027-05-20T18:30');assert.match(await card(),/Day of Tashriq · 13 Dhu al-Hijjah/);
  await show('2027-05-20T18:40');assert.match(await card(),/Suhoor ends[\s\S]*Iftar/);
  await show('2027-05-17T10:00');await p.click('[data-act=times]');await p.click('[data-act=prayerPane][data-value=week]');
  assert.equal(await p.locator('.fast-week .no-fast-day').count(),4);await p.click('[data-act=close]');

  // Online checks: every day after sunrise and at sunset, and at the end of a month also 20 and 40 minutes later, at 7, 8 and 10 pm and 8 am.
  const plans=await p.evaluate(()=>{const place=placeFor(db.place,null),zone=place.zone;moonCache={};
   return moonTimes(place,db.place,new Date('2027-03-01T12:00:00+06:00')).map(([at,day])=>[wallClock(at,zone).slice(0,16),day])});
  eq(plans.filter(x=>x[0].startsWith('2027-03-05')).map(x=>x[0].slice(11)),['06:22','18:03']);
  eq(plans.filter(x=>x[0].startsWith('2027-03-09')),[['2027-03-09T06:19','2027-03-09'],['2027-03-09T08:00','2027-03-09'],['2027-03-09T18:05','2027-03-10'],['2027-03-09T18:25','2027-03-10'],['2027-03-09T18:45','2027-03-10'],['2027-03-09T19:00','2027-03-10'],['2027-03-09T20:00','2027-03-10'],['2027-03-09T22:00','2027-03-10']]);
  assert(plans.length<=230);
  // Other clocks, summer time included, and no evening check before a late sunset.
  eq(await p.evaluate(()=>[['2027-06-06','Europe/London'],['2027-03-28','Europe/London'],['2027-03-14','America/New_York'],['2027-06-06','Asia/Kolkata']].map(([d,z])=>wallClock(hourAt(d,19,z),z))),['2027-06-06T19:00:00','2027-03-28T19:00:00','2027-03-14T19:00:00','2027-06-06T19:00:00']);
  // An open app asks again after each of these hours, and only then.
  eq(await p.evaluate(async()=>{let n=0;const real=moonBridge.plan;moonBridge.plan=()=>n++;moonKey='';syncMoon();syncMoon();const once=n;moonBridge.plan=real;return once}),1);

  // The Salah of now and the next one, at each boundary.
  const lead=async t=>{await show(t);return (await p.locator('.prayer-lead').innerText()).replace(/\s+/g,' ').toLowerCase()};
  for(const [t,want] of [['04:00',/salah isha until 5:17 am.*next salah fajr/],['05:17',/salah fajr until 6:38 am 01:21:00 left.*next salah jumu’ah/],['06:38',/salah none until 6:58 am/],['06:58',/salah duha nafl · until 11:48 am/],['11:48',/salah none until 11:59 am/],
   ['11:59',/salah jumu’ah until 3:43 pm.*next salah asr 03:44:00/],['15:43',/salah asr until 5:18 pm.*next salah maghrib/],['17:18',/salah maghrib until 6:39 pm.*next salah isha/],['18:39',/salah isha until 5:18 am.*next salah fajr.*tomorrow/]]){assert.match(await lead('2026-12-25T'+t),want,t);n++}
  assert.match(await lead('2026-12-26T12:30'),/salah dhuhr/);
  await p.click('[data-act=times]');assert.match(await p.locator('.guide-row.current').innerText(),/Dhuhr · Now[\s\S]*Until Asr/);assert.match(await p.locator('.guide-row.upcoming').innerText(),/Asr · Next/);await p.click('[data-act=close]');
  for(const width of [320,360,432])for(const size of [15,19]){
   await p.setViewportSize({width,height:800});await p.evaluate(s=>document.documentElement.style.fontSize=s+'px',size);
   for(const t of ['2026-12-25T10:00','2027-03-09T19:10','2028-02-26T19:05','2027-05-20T10:00','2027-05-16T19:10','2027-11-29T19:10','2027-10-30T19:10']){await show(t);
    assert(await p.evaluate(()=>{const lead=document.querySelector('.prayer-lead'),box=lead.getBoundingClientRect(),[a,b]=['.lead-main','.lead-watch'].map(s=>lead.querySelector(s).getBoundingClientRect());return a.right<=b.left&&b.right<=box.right&&document.querySelector('.prayer-face').scrollWidth<=document.querySelector('.prayer-face').clientWidth}),width+' '+size+' '+t);n++}
  }
  assert.deepEqual(errors,[]);console.log('fasting days and current Salah ok',n)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
