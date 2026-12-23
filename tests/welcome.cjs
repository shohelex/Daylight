const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url');
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
 for(const mode of ['offline','empty','found','cancel']){
 const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
 p.setDefaultTimeout(7000);
 const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 await p.addInitScript(mode=>{
  const user={email:'',name:'',versions:[],daily:false};window.calls=[];
  window.DaylightStore={read:()=>localStorage.getItem('test')||'',save:raw=>{localStorage.setItem('test',raw);return true}};
  window.DaylightDrive={status:()=>JSON.stringify(user),clear:()=>{},connect:()=>{
   if(mode!=='cancel')Object.assign(user,{email:'guest@example.org',name:'Guest',versions:mode==='found'?[{time:Date.now(),size:4096}]:[]});
   setTimeout(()=>window.driveResult(mode),10)
  },run:(a)=>{window.calls.push(a);setTimeout(()=>window.driveResult('saved'),10)}};
 },mode);
 const click=a=>p.locator('button[data-act="'+a+'"]:visible').first().click();
 await p.goto(target);await p.locator('.onboard').waitFor();
 assert.equal(await p.evaluate(()=>localStorage.getItem('test')),null);
 if(mode==='offline'){
  const verifyCredit=async()=>{
   assert.equal(await p.locator('#sheetTitle').innerText(),'Developed by');
   assert.equal(await p.locator('.developer-card h3').innerText(),'Md Shohel Khan');
   assert.deepEqual(await p.locator('dialog a').evaluateAll(rows=>rows.map(a=>a.getAttribute('href'))),['mailto:shohel.expo@gmail.com','https://github.com/shohelex']);
   assert.equal(await p.locator('dialog').evaluate(d=>d.scrollWidth>d.clientWidth),false);
  };
  await click('developer');await verifyCredit();
  await p.screenshot({path:path.join(process.argv[2]||'.','developer.png')});
  await click('close');assert.equal(await p.evaluate(()=>localStorage.getItem('test')),null);
  await click('offline');await p.fill('[name=first]','Guest');await p.locator('dialog button[type=submit]').click();
  await p.locator('.salute').waitFor();await p.reload();await p.locator('.salute').waitFor();assert.match(await p.locator('.salute').innerText(),/Guest/)
  await p.setViewportSize({width:320,height:650});
  await click('developer');await verifyCredit();await click('close');
  await click('info');await p.locator('dialog [data-act=developer]').click();await verifyCredit();
  await click('close');assert.deepEqual(await p.evaluate(()=>window.calls),[]);
 }else{
  await click('gConnect');
  await p.getByText(({empty:'Set up Drive backup',found:'Backup found',cancel:'Google sign-in did not finish. Your records are unchanged.'})[mode],{exact:true}).waitFor();
  assert.deepEqual(await p.evaluate(()=>window.calls),[]);
  if(mode==='cancel'){await click('close');await p.locator('.onboard').waitFor()}
  if(mode==='found'){await click('close');await p.locator('.salute').waitFor();await p.reload();assert.equal(await p.locator('.onboard').count(),0)}
  if(mode==='empty'){
   for(const name of ['pw','again'])await p.fill('[name='+name+']','only a test phrase');
   await p.locator('dialog button[type=submit]').click();assert.deepEqual(await p.evaluate(()=>window.calls),['enable'])
  }
 }
 assert.deepEqual(errors,[]);await p.close();
 }
 console.log('Developer contact destinations, first launch, name, offline restart, canceled sign-in, existing snapshot, opt-in and no premature uploads verified.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
