'use strict';
// The ten languages: the question on a new install, the word lists, reading direction, digits and names people typed.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),assets=path.join(root,'app/src/main/assets'),url=pathToFileURL(path.join(assets,'index.html')).href,out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});
const native=fs.readFileSync(path.join(root,'app/src/main/kotlin/app/daylight/planner/MainActivity.kt'),'utf8'),{languages}=require(path.join(assets,'words.js')),codes=languages.map(l=>l[0]).slice(1),rtl=['ar','ur','fa'];
assert(/isForMainFrame[^\n]*ORIGIN \+ "index\.html"\) return false/.test(native),'Android blocks the reload after a choice');
// Word lists: same keys, the same places for values, nothing that could act as markup.
const lists=Object.fromEntries(codes.map(c=>{
 assert(native.includes(`"words-${c}.js" to `),c+' is not served on Android');
 const s=fs.readFileSync(path.join(assets,'words-'+c+'.js'),'utf8');assert(s.startsWith(`addWords('${c}',{`));
 return [c,JSON.parse(s.slice(s.indexOf('{'),s.lastIndexOf('}')+1))]}));
const holes=s=>[...s.matchAll(/\{\d\}/g)].map(m=>m[0]).sort().join();
for(const c of codes)for(const [key,value] of Object.entries(lists[c]))for(const [form,text] of typeof value==='string'?[['other',value]]:Object.entries(value)){
 assert(text&&!/[<>"`]/.test(text),c+': '+key);
 if(!['one','two'].includes(form))assert.equal(holes(text),holes(key),c+': '+key)
}
const common=Object.keys(lists.ar);for(const c of codes){const missing=common.filter(k=>!(k in lists[c]));assert.deepEqual(missing,[],c)}
// Every written text of the page has a translation.
const used=new Set();for(const f of fs.readdirSync(assets).filter(f=>/\.js$/.test(f)&&!/^(adhan|catalog|volumes|words-)/.test(f)))
 for(const m of fs.readFileSync(path.join(assets,f),'utf8').matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g))used.add(m[1].replace(/\\'/g,"'"));
assert(used.size>1000);assert.deepEqual([...used].filter(k=>!(k in lists.ar)),[]);
const typed={task:'Buy <b>milk</b> & bread',project:'Paper Two',tasbeeh:'My Dhikr',note:'A note I typed'};
// Runs in the page: Latin words and digits that a reader of another script would see.
function foreign(names){
 const ok=new RegExp([...names,'Tanzil Quran Text','Marmaduke Pickthall','Daylight','Shohel','Google Drive','Google','Drive','GitHub','github\\.com/shohelex','Android','AlAdhan','BD Hijri Dates','The Islamic Information','EveryAyah\\.com','MP3Quran\\.net','QuranEnc\\.com','QuranEnc 1\\.1\\.1','QuranEnc','Tanzil','GeoNames','Natural Earth','Hadith API','Asia/\\w+','Open-Hadith-Data','Language','English','CC BY[-\\w .]*','MIT','KB','APK','Md Shohel Khan','\\b[AaPp][Mm]\\b'].join('|'),'g'),found=[],said=new Set(Object.values(words).flatMap(v=>typeof v==='string'?v:Object.values(v)));
 const walk=document.createTreeWalker(document.querySelector('dialog[open]')||document.body,NodeFilter.SHOW_TEXT);
 while(walk.nextNode()){const e=walk.currentNode.parentElement,text=walk.currentNode.textContent.trim();
  // A language in Latin letters: an English text that has a translation, or common English words.
  if(latin&&text&&!e.closest('[lang=en]:not(html),.latin,.language-list,a[href],script,style')&&e.checkVisibility()){
   if(text in words&&!said.has(text)||/\b(the|your|you|with|from|this|that|are|is|of|for|when|each)\b/i.test(text.replace(ok,'')))found.push(text.slice(0,90));continue}
  if(!text||['SCRIPT','STYLE'].includes(e.tagName)||e.closest('[lang=en]:not(html),.latin,.language-list,a[href]')||!e.checkVisibility())continue;
  const left=text.replace(ok,'');if(/[A-Za-z]{2}/.test(left)||numerals&&!e.closest('[lang]:not(html)')&&/\d/.test(left))found.push(text.slice(0,90))}
 return [...new Set(found)]
}
const seed=typed=>{const d=example(today());d.profile={name:'Shohel'};d.place={mode:'Dhaka',method:'Karachi',asr:'hanafi'};d.balance=[1200,1,1,1,1,1];d.jamaat=[30,60,20,5,30];d.jumuah=75;
 d.logs[today()]={0:true,at:{0:'home'}};for(let i=1;i<9;i++)d.logs[plus(today(),-i)]={0:true,1:true,2:i%2>0,3:true,at:{0:'masjid',1:'home',3:'masjid'}};
 d.items.push(newItem(typed.task,'Task','',today(),'17:30'));d.projects[0].name=typed.project;
 dhikrOf(d).own.push({id:'own1',name:typed.tasbeeh,ar:'',note:''});d.dhikr.log.durood=[[plus(today(),-1)+'T21:30',100],[today()+'T06:10',33]];
 localStorage.setItem(storeKey,JSON.stringify(d))};
const sheets={week:'weekStats()',look:'lookForm()',profile:'profileForm()',language:'languageForm()',task:"taskForm(null,'')",...Object.fromEntries('alerts times sunGuide forbidden jamaat estimate info sources developer backup place project goal note review offline dhikrMore dhikrNew history pray'.split(' ').map(a=>[a,`act('${a}','')`])),log:"act('dhikrLog','durood')",read:"act('read','q1|1')"};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true}),errors=[];
 const open=async(code,width,init)=>{const p=await b.newPage({viewport:{width,height:844},reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(code+': '+e.message));
  await p.clock.install({time:new Date('2026-12-29T09:20:00+06:00')});if(init)await p.addInitScript(init);await p.goto(url);if(code){await p.evaluate(c=>localStorage.setItem('daylight-language',c),code);await p.reload();await p.evaluate(seed,typed);await p.reload()}return p};
 // A new install: the question comes first, then the welcome in that language, and it is not asked again.
 const start=async()=>{
  const p=await open('',390,()=>{const s=sessionStorage;window.DaylightLook={bars(){},dark:()=>false,last:()=>'',language:()=>s.getItem('l')||'',setLanguage:c=>s.setItem('l',c)}});
  assert.equal(await p.locator('.language-list button').count(),languages.length);assert(await p.locator('nav').isHidden());if(out)await p.screenshot({path:path.join(out,'first.png')});
  await p.evaluate(()=>render());assert.equal(await p.locator('.language-list button').count(),languages.length);
  await p.locator('.language-list [data-value=bn]').click();await p.waitForFunction(()=>document.documentElement.lang==='bn'&&!document.querySelector('.language-list'));
  await p.reload();assert.equal(await p.locator('.language-list').count(),0);
  // Changed later in Today. The word Language can always be found.
  await p.evaluate(()=>act('page','today'));await p.locator('.credits [data-act=words]').click();assert.match(await p.innerText('dialog h2'),/Language/);
  await p.locator('dialog [data-value=en]').click();await p.waitForFunction(()=>document.documentElement.lang==='en');assert.equal(await p.locator('.language-list').count(),0);await p.close()
 };
 const language=async(code,width)=>{
  const p=await open(code,width),before=await p.evaluate(()=>JSON.parse(localStorage.getItem(storeKey))),left={},wide=[];
  assert.deepEqual(await p.evaluate(()=>[document.documentElement.lang,document.documentElement.dir]),[code,rtl.includes(code)?'rtl':'ltr']);
  // The time as people write it there.
  assert.equal(await p.evaluate(()=>plainDigits(clock('17:20')).replace(/[^\d:.]/g,'')),{id:'17.20',tr:'17:20',fr:'17:20',fa:'17:20'}[code]||'5:20',code);
  const look=async name=>{const f=name==='sources'?[]:await p.evaluate(foreign,Object.values(typed));if(f.length)left[name]=f; // Sources and licences keep their own names.
  
   const w=await p.evaluate(()=>[main,document.querySelector('nav'),...document.querySelectorAll('nav button,dialog[open],dialog[open] button')].filter(e=>e.checkVisibility()&&e.scrollWidth>e.clientWidth+2).map(e=>(e.className||e.tagName)+' '+e.innerText.slice(0,30)+' '+e.scrollWidth+'>'+e.clientWidth));if(w.length)wide.push(name+': '+w.join(' | '));
   if(out)await p.screenshot({path:path.join(out,`${code}-${width}-${name}.png`)})};
  for(const g of ['today','qaza','tasbeeh','library','calendar','notes']){await p.click(`nav [data-value=${g}]`);await p.evaluate(()=>document.querySelectorAll('main details').forEach(d=>d.open=true));await look(g)}
  for(const [name,js] of Object.entries(sheets)){await p.evaluate(()=>{if(sheet.open)sheet.close();page='today';render()});await p.evaluate(js);await p.evaluate(()=>document.querySelectorAll('dialog details').forEach(d=>d.open=true));await look(name)}
  // A surah is found by its name in this language, its Latin spelling, or its number in either digits.
  const found=async q=>{await p.fill('#surahSearch',q);return p.evaluate(()=>[...document.querySelectorAll('#surahs>:not([hidden])')].map(r=>r.dataset.value).join())};
  await p.evaluate(()=>{if(sheet.open)sheet.close();page='library';readingView=bookList=null;render()});const second=await p.evaluate(()=>surahName(catalog.chapters[1]));
  for(const q of [second,second.normalize('NFD'),second.normalize('NFD').replace(/[\u0300-\u036f]/g,''),'baqara'])assert.match(await found(q),/^q2\b/,q);assert.equal(await found('36'),'q36|1');assert.equal(await found({bn:'৩৬',ar:'٣٦',ur:'۳۶',hi:'३६',fa:'۳۶'}[code]||'36'),'q36|1');
  // Names stay as they were typed, and changing the language changes no record.
  await p.evaluate(()=>{if(sheet.open)sheet.close();page='calendar';render()});if(!(await p.innerText('main')).includes(typed.task))left.names=[await p.innerText('main')];
  const after=await p.evaluate(()=>JSON.parse(localStorage.getItem(storeKey)));delete before.reading;delete after.reading;assert.deepEqual(after,before);await p.close();return {code,width,left,wide}
 };
 const only=process.env.LANGS?.split(' ')||codes,jobs=[start,...only.flatMap(c=>[()=>language(c,390),()=>language(c,320)])],results=[];
 await Promise.all([0,1,2].map(async()=>{for(let j;j=jobs.shift();){const r=await j();if(r)results.push(r)}}));
 await b.close();
 const wrong=results.filter(r=>Object.keys(r.left).length||r.wide.length);for(const r of wrong)console.log(r.code,r.width,JSON.stringify(r.left,null,1),r.wide.join('\n'));
 assert.deepEqual(errors,[]);assert.equal(wrong.length,0);console.log('language checks passed')
})().catch(e=>{console.error(e);process.exit(1)});
