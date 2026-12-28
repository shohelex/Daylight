'use strict';
// The four looks: the setting, dark mode, the phone's own bars, and readable text everywhere.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),assets=path.join(root,'app/src/main/assets'),url=pathToFileURL(path.join(assets,'index.html')).href,out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});
// Android serves only the files it knows by name.
const html=fs.readFileSync(path.join(assets,'index.html'),'utf8'),native=fs.readFileSync(path.join(root,'app/src/main/kotlin/app/daylight/planner/MainActivity.kt'),'utf8');
for(const [,file] of html.matchAll(/(?:src|href)="([^"]+)"/g))assert(native.includes('"'+file+'" to '),file+' is not served on Android');
const looks=['mihrab','sunset','layl','sahar','kiswah','iznik','zaytun','ward'];
// Runs in the page: every visible text whose contrast with its background is too low.
function faint(){
 const rgb=s=>{const m=s.match(/[\d.]+/g).map(Number);return [m[0],m[1],m[2],m[3]??1]},light=c=>{const f=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])},over=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1),ratio=(a,b)=>{const [x,y]=[light(a),light(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
 const walk=document.createTreeWalker(document.querySelector('dialog[open]')||document.body,NodeFilter.SHOW_TEXT),found=[];let count=0;
 while(walk.nextNode()){
  const e=walk.currentNode.parentElement,text=walk.currentNode.textContent.trim();
  if(!text||['SCRIPT','STYLE'].includes(e.tagName)||e.closest('button:disabled,select,.hero')||!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
  const layers=[];let opacity=1;
  for(let q=e;q;q=q.parentElement){const s=getComputedStyle(q);opacity*=+s.opacity;if(s.backgroundImage.includes('gradient')){layers.push(s.backgroundImage.match(/rgba?\([^)]+\)/g).map(rgb));break}const c=rgb(s.backgroundColor);if(c[3])layers.push([c]);if(c[3]===1)break}
  const s=getComputedStyle(e);let worst=99;
  for(const base of layers.pop()||[[255,255,255,1]]){const back=layers.reduceRight((b,l)=>over(l[0],b),base),c=rgb(e.tagName==='text'?s.fill:s.color);c[3]*=opacity;worst=Math.min(worst,ratio(over(c,back),back))}
  const size=parseFloat(s.fontSize),big=size>=24||size>=18.66&&+s.fontWeight>=700;count++;
  if(worst<(big?3:4.5))found.push(worst.toFixed(2)+' '+(e.className||e.tagName)+': '+text.slice(0,30))
 }
 return {count,found}
}
const fill=look=>{const d=example(today());d.profile={name:'Shohel'};d.place={mode:'Dhaka',method:'Karachi',asr:'hanafi'};d.balance=[1,1,1,1,1,1];d.jamaat=[30,60,20,5,30];d.jumuah=75;d.logs[today()]={0:true,at:{0:'home'}};d.logs[plus(today(),-1)]={0:true,1:true,2:true,at:{0:'masjid',1:'masjid',2:'home'}};if(look)d.look=look;db=validate(d);writeRecords();render()};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true}),errors=[];
 const open=async(options={},init)=>{const p=await b.newPage({viewport:{width:412,height:892},reducedMotion:'reduce',timezoneId:'Asia/Dhaka',...options});p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});if(init)await p.addInitScript(init);await p.clock.setFixedTime(new Date('2026-12-25T12:20:00+06:00'));await p.goto(url);return p};
 const shown=p=>p.evaluate(()=>document.documentElement.dataset.theme||'sunset'),saved=p=>p.evaluate(()=>JSON.parse(localStorage.getItem(storeKey)).look);
 const setting=async()=>{
  const p=await open();await p.evaluate(fill);
  assert.equal(await shown(p),'mihrab');await p.emulateMedia({colorScheme:'dark'});await p.waitForFunction(()=>document.documentElement.dataset.theme==='night');await p.emulateMedia({colorScheme:'light'});await p.waitForFunction(()=>document.documentElement.dataset.theme==='mihrab');
  await p.click('.hero [data-act=look]');
  for(const id of ['sunset','layl','sahar']){await p.locator('.look-card:has([value='+id+'])').click();assert.equal(await shown(p),id);assert(await p.evaluate(()=>sheet.open));assert.deepEqual(await saved(p),{id,dark:true})}
  if(out)await p.screenshot({path:path.join(out,'appearance.png')});
  await p.keyboard.press('ArrowDown');assert.equal(await shown(p),'kiswah');await p.locator('.look-card:has([value=sahar])').click();
  // The setting explains itself while dark mode overrides the choice.
  await p.emulateMedia({colorScheme:'dark'});await p.waitForFunction(()=>document.documentElement.dataset.theme==='night');assert.match(await p.innerText('#lookNote'),/Layl is showing/);
  assert.deepEqual(await p.evaluate(()=>[...['layl','kiswah'].map(id=>shownLook({look:{id,dark:true}})),...looks.map(l=>l[0])]),['night','night',...looks]);
  await p.uncheck('[name=dark]');assert.equal(await shown(p),'sahar');assert.equal(await p.innerText('#lookNote'),'');
  await p.click('dialog [data-act=close]');await p.reload();assert.equal(await shown(p),'sahar');assert.deepEqual(await saved(p),{id:'sahar',dark:false});
  assert.equal(await p.locator('.hero .sky').innerHTML(),await p.evaluate(()=>{const s=document.createElement('div');s.innerHTML=skies.sahar();return s.firstChild.innerHTML}));
  // Saving other records keeps the look. Old and unknown values still open.
  await p.evaluate(()=>commit(()=>db.profile.name='Test'));assert.equal((await saved(p)).id,'sahar');
  for(const bad of [{id:'neon'},'x',null,7,{id:{}}])assert.deepEqual(await p.evaluate(v=>{const d=blank();d.look=v;return lookOf(validate(d))},bad),{id:'mihrab',dark:true});
  // A failed save changes nothing.
  assert.equal(await p.evaluate(()=>{lookForm();const real=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error()};document.querySelector('[value=layl]').click();Storage.prototype.setItem=real;return db.look.id+(document.documentElement.dataset.theme)}),'saharsahar');
  assert.match(await p.innerText('#error'),/Could not save/);await p.close()
 };
 const phone=async()=>{
  const p=await open({},()=>{window.paints=[];window.isDark=false;window.DaylightLook={dark:()=>window.isDark,bars:(...all)=>window.paints.push(all)}});await p.evaluate(fill);const last=()=>p.evaluate(()=>window.paints.at(-1));
  assert.deepEqual(await last(),['#17705d','#fbf8ef','mihrab']);await p.evaluate(()=>lookForm());assert.deepEqual(await last(),['#0f473b','#fbf8ef','mihrab']);await p.evaluate(()=>sheet.close());await p.waitForFunction(()=>window.paints.at(-1)[0]==='#17705d');
  await p.evaluate(()=>go('qaza'));assert.deepEqual(await last(),['#0e473c','#fbf8ef','mihrab']);
  await p.evaluate(()=>{window.isDark=true;window.lookChanged()});assert.deepEqual(await last(),['#0f1833','#0d0d0e','night']);assert.equal(await shown(p),'night');
  await p.evaluate(()=>{db.look={id:'sunset',dark:false};render()});assert.deepEqual(await last(),['#3a2a48','#3a2a48','sunset']);
  assert(await p.evaluate(()=>window.paints.every(([a,c,id])=>/^#[0-9a-f]{6}$/.test(a)&&/^#[0-9a-f]{6}$/.test(c)&&!!id)));await p.close();
  // The last look is on the page before any record is read.
  for(const [last,expected] of [['layl','layl'],['night','night'],['sunset',''],['neon','mihrab'],['','mihrab']]){const q=await open({},'window.DaylightLook={dark:()=>false,last:()=>"'+last+'",bars(){}};document.addEventListener("readystatechange",()=>{window.early??=document.documentElement.dataset.theme||""});new MutationObserver((_,o)=>{if(document.body){window.early??=document.documentElement.dataset.theme||"";o.disconnect()}}).observe(document,{childList:true,subtree:true})');assert.equal(await q.evaluate(()=>window.early),expected);await q.close()}
 };
 const readable=async(id,dark)=>{
  const p=await open({viewport:{width:412,height:2600},colorScheme:dark?'dark':'light'});await p.evaluate(fill,{id:id==='night'?'layl':id,dark:id==='night'});assert.equal(await shown(p),id);
  const seen=new Set();let count=0;const scan=async name=>{const r=await p.evaluate(faint);count+=r.count;for(const x of r.found)seen.add(id+(dark?' dark':'')+' '+name+' '+x)};
  for(const g of ['today','qaza','tasbeeh','library','calendar','notes']){await p.evaluate(g=>go(g),g);await scan(g)}
  for(const [name,run] of [['jumuah',()=>prayerForm(today(),1,'masjid')],['reminders',()=>reminderForm()],['times',()=>timetable()],['progress',()=>{act('weekStats','');document.querySelector('.place-card details').open=true}],['appearance',()=>lookForm()],['new item',()=>act('add','')],['review',()=>act('review','')]]){await p.evaluate(()=>{if(sheet.open)sheet.close();go('today')});await p.evaluate(run);await scan(name)}
  await p.evaluate(()=>sheet.close());await p.clock.setFixedTime(new Date('2026-12-25T20:10:00+06:00'));await p.evaluate(()=>go('today'));await scan('night');
  assert(count>700,'Only '+count+' texts were checked');
  for(const width of [320,360,412]){await p.setViewportSize({width,height:800});for(const g of ['today','qaza','tasbeeh','library','calendar','notes']){await p.evaluate(g=>go(g),g);assert(await p.evaluate(()=>main.scrollWidth<=main.clientWidth+1),id+' '+width+' '+g)}
   assert(await p.evaluate(()=>{go('today');const r=[...document.querySelectorAll('.hero .jewel')].map(e=>e.getBoundingClientRect());return r.every(x=>x.left>=0&&x.right<=innerWidth)&&r.every((x,i)=>!i||x.left>=r[i-1].right)}),id+' header '+width);
   assert(await p.evaluate(()=>{lookForm();const ok=sheet.scrollWidth<=sheet.clientWidth+1;sheet.close();return ok}),id+' sheet '+width)}
  await p.close();return [...seen]
 };
 const results=await Promise.all([setting(),phone(),...looks.map(id=>readable(id,false)),readable('sunset',true),readable('night',true)]);
 const weak=results.flat().filter(Boolean);assert.deepEqual(weak,[]);assert.deepEqual(errors,[]);await b.close();
 console.log('Appearance setting, dark mode, phone bars, readable text in every look and narrow phones passed.')
})().catch(e=>{console.error(e);process.exit(1)});
