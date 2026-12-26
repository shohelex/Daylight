'use strict';
// How often the phone is asked for its location, and whether the prayer times stay on screen meanwhile.
const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),{pathToFileURL}=require('url');
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
const setup=()=>{
 // A clock that runs every due timer in order, so hours pass in seconds.
 const RealDate=Date,realInterval=window.setInterval.bind(window),queue=new Map();
 let now=+new RealDate('2026-12-26T10:00:00+06:00'),next=1,job=0,live=true;
 window.Date=class extends RealDate{constructor(...a){if(a.length)super(...a);else super(now)}static now(){return now}};
 window.setTimeout=(run,ms=0,...args)=>{queue.set(next,{at:now+Math.max(0,+ms||0),run,args});return next++};
 window.setInterval=(run,ms=0,...args)=>{queue.set(next,{at:now+ms,every:Math.max(1,ms),run,args});return next++};
 window.clearTimeout=window.clearInterval=id=>{queue.delete(id)};
 const advance=ms=>{
  const end=now+ms;
  for(;;){
   let id=0,task=null;
   for(const [key,t] of queue)if(t.at<=end&&(!task||t.at<task.at)){id=key;task=t}
   if(!task)break;
   now=Math.max(now,task.at);
   if(task.every)task.at=now+task.every;else queue.delete(id);
   task.run(...task.args)
  }
  now=end
 };
 realInterval(()=>{if(live)advance(20)},20);
 window.DaylightDrive={status:()=>'{}',clear(){},connect(){}};
 window.DaylightStore={read:()=>localStorage.getItem('m')||'',save:raw=>{localStorage.setItem('m',raw);return true}};
 // The phone answers like TravelLocation.kt. A new search cancels the previous one.
 const phone=window.phone={signal:true,switch:true,last:null,searches:0,calls:0,dhaka:[23.81,90.41]};
 const reply=(id,o)=>window.daylightPosition({request:id,...o});
 const fix=(p,extra)=>({status:'ok',lat:p.at[0],lon:p.at[1],timestamp:p.time,...extra});
 window.TravelLocation={openSettings(){},stop(){window.clearTimeout(job)},locate:(ask,id)=>{
  window.clearTimeout(job);phone.calls++;
  if(!phone.switch){job=window.setTimeout(()=>reply(id,{status:'disabled'}),5);return}
  const last=phone.last&&now-phone.last.time<=86400000?phone.last:null,fresh=last&&now-last.time<=900000;
  if(!ask&&fresh){job=window.setTimeout(()=>reply(id,fix(last,{cached:true})),5);return}
  if(last)window.setTimeout(()=>reply(id,fix(last,{cached:true,provisional:true})),5);
  phone.searches++;
  job=phone.signal?window.setTimeout(()=>{phone.last={at:phone.dhaka,time:now};reply(id,fix(phone.last))},3000):
   window.setTimeout(()=>reply(id,fresh?fix(last,{cached:true}):{status:'timeout'}),fresh?4000:12000)
 }};
 window.advance=advance;window.freeze=()=>{live=false};
 // Time passes while the app is closed or behind another app.
 window.away=ms=>{now+=ms};
 window.watch=run=>{
  Object.assign(phone,{searches:0,calls:0});let blank=0;
  const id=window.setInterval(()=>{if(!schedule())blank++},1000);run();window.clearInterval(id);
  return {searches:phone.searches,calls:phone.calls,blank}
 };
};
// Each part has its own browser, so the parts can run side by side.
const part=async body=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
 const c=await b.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Dhaka',reducedMotion:'reduce'}),p=await c.newPage();
 p.setDefaultTimeout(7000);const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 await p.addInitScript(setup);
 // A phone that already knows where it is, before the app is opened.
 const begin=async(last={at:[23.81,90.41],age:60000})=>{
  await p.goto(target);await p.evaluate(()=>localStorage.clear());await p.reload();
  await p.locator('[data-act=offline]').click();await p.locator('dialog button[type=submit]').click();
  await p.evaluate(last=>{freeze();if(last)phone.last={at:last.at,time:Date.now()-last.age};
   commit(()=>db.place={mode:'auto',method:'Karachi',asr:'hanafi'})},last)
 };
 const first=async last=>{await begin(last);return p.evaluate(()=>watch(()=>{requestPosition();advance(10)}))};
 await body(p,first);assert.deepEqual(errors,[])
 }finally{await b.close()}
};
const hour=3600000;
const opening=async(p,first)=>{
 // Opening the app shows the times at once if Android has a location from the last day.
 assert.deepEqual(await first(),{searches:0,calls:1,blank:0});
 assert.equal(await p.evaluate(()=>schedule().place.lat),23.81);
 assert.deepEqual(await first({at:[23.81,90.41],age:5*hour}),{searches:1,calls:1,blank:0});
 assert.equal(await p.evaluate(()=>[schedule()?.place.lat,fixState].join()),'23.81,waiting','An older place shows while the search runs');
 await p.evaluate(()=>{phone.dhaka=[24.9,91.87];advance(4000)});
 assert.equal(await p.evaluate(()=>[schedule().place.lat,fixState].join()),'24.9,ok','The new place replaces it');
 await first({at:[23.81,90.41],age:25*hour});assert.equal(await p.evaluate(()=>schedule()),null,'A place from over a day ago is not used');
 await first({at:[51.5,-.12],age:5*hour});assert.equal(await p.evaluate(()=>schedule()),null,'A place in another time zone is not used');
 await p.evaluate(()=>advance(4000));assert.equal(await p.evaluate(()=>schedule().place.lat),23.81);
};
const staying=async(p,first)=>{
 // Leaving the app open.
 await first();let r=await p.evaluate(()=>watch(()=>advance(7200000)));
 assert.equal(r.blank,0);assert(r.searches<=8,'searches in 2 hours: '+r.searches);
 await first();r=await p.evaluate(()=>{phone.signal=false;return watch(()=>advance(3600000))});
 assert.equal(r.blank,0,'Prayer times stay without a signal');assert(r.searches<=7,'searches in 1 hour without a signal: '+r.searches);
 assert.equal(await p.evaluate(()=>{phone.signal=true;advance(1000000);return recentFix(positionFix)}),true,'It recovers when the signal returns');
 // Android only has a place that is almost 15 minutes old, again and again.
 await first();r=await p.evaluate(()=>{phone.signal=false;return watch(()=>{for(let i=0;i<120;i++){phone.last={at:[23.81,90.41],time:Date.now()-840000};advance(30000)}})});
 assert.equal(r.blank,0);assert(r.calls<=12,'checks in 1 hour with an old place: '+r.calls);
};
const returning=async(p,first)=>{
 // Short visits, and coming back after hours.
 await first();let r=await p.evaluate(()=>watch(()=>{for(let i=0;i<10;i++){away(60000);daylightResume();advance(5000)}}));
 assert.deepEqual(r,{searches:0,calls:0,blank:0},'Short visits do not search again');
 await first();r=await p.evaluate(()=>watch(()=>{away(10800000);daylightResume();advance(20000)}));
 assert.deepEqual(r,{searches:1,calls:1,blank:0});assert.equal(await p.evaluate(()=>recentFix(positionFix)),true);
 await first();r=await p.evaluate(()=>{phone.signal=false;return watch(()=>{away(10800000);daylightResume();advance(300000)})});
 assert.equal(r.blank,0);assert(r.searches<=4);
 // A search stopped by leaving the app starts again on return.
 await first({at:[23.81,90.41],age:5*hour});
 assert.deepEqual(await p.evaluate(()=>{TravelLocation.stop();return watch(()=>{away(20000);daylightResume();advance(4000)})}),{searches:1,calls:1,blank:0});
 assert.equal(await p.evaluate(()=>fixState),'ok');

 // Alarms and prayer reviews keep using the same place while a search runs or fails.
 await first();assert.equal(await p.evaluate(()=>{phone.signal=false;away(7200000);daylightResume();advance(15000);return [fixState,reminderPlace()?.lat,Object.keys(checkWindows()).length>0].join()}),'timeout,23.81,true');
 await p.locator('[data-act=place]').first().click();
 assert.match(await p.innerText('#fixStatus'),/No location after 12 seconds.*Last phone location · Dhaka · /s);
 // Turning off the phone's location still says so, and turning it on is noticed within about a minute.
 await first();r=await p.evaluate(()=>{phone.switch=false;away(1000000);daylightResume();advance(1000);return [fixState,schedule()].join()});
 assert.equal(r,'disabled,');assert.match(await p.innerText('#timetable'),/Phone location is off/);
 assert.equal(await p.evaluate(()=>{phone.switch=true;advance(95000);return fixState}),'ok');
 // Coordinates stay in memory.
 assert(!/23\.81|90\.41/.test(await p.evaluate(()=>JSON.stringify(localStorage))));

 // Landing in another time zone never shows the old place on the new clock.
 await first();
 r=await p.evaluate(()=>{const read=Intl.DateTimeFormat.prototype.resolvedOptions;
  Intl.DateTimeFormat.prototype.resolvedOptions=function(){return {...read.call(this),timeZone:'Asia/Riyadh'}};
  phone.dhaka=[21.42,39.83];phone.last=null;const zone=deviceZone();away(60000);daylightResume();const then=schedule();advance(4000);return [zone,then,schedule().place.lat].join()});
 assert.equal(r,'Asia/Riyadh,,21.42');
};
Promise.all([opening,staying,returning].map(part)).then(()=>console.log('Location: immediate last place, quiet refresh, weak signal, short visits, return after hours, time zones, alarms and privacy passed.')).catch(e=>{console.error(e);process.exitCode=1});
