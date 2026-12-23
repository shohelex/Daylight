const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url');
const file=path.resolve(__dirname,'../releases/Daylight-test.html');
const out=path.resolve(process.argv[2]||'test-results');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
 const p=await browser.newPage({viewport:{width:432,height:936},timezoneId:'America/New_York',reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,230))});
 p.setDefaultTimeout(6000);await p.goto(pathToFileURL(file).href);
 const go=val=>p.selectOption('#simTime',val);
 const next=()=>p.locator('main .fast-next .fast-name').textContent();
 const shot=label=>p.screenshot({path:path.join(out,label+'.png')});
 await go('fajr');await shot('clock-test');assert.equal(await next(),'Suhoor ends');
 await p.locator('main .fast-notice').waitFor({timeout:12000});assert.equal(await next(),'Iftar');
 for(const [scene,title] of [['sunrise','Sunrise'],['noon','Zawal'],['sunset','Sunset']]){
  await go(scene);assert((await p.locator('.active-window').innerText()).includes(title))
 }
 await go('morning');assert.match(await p.locator('.sun-link').innerText(),/Duha/);
 await go('night');assert.equal(await next(),'Suhoor ends');
 await go('iftar');await p.click('#replayClock');assert.equal(await next(),'Iftar');
 await p.locator('main .fast-notice').waitFor({timeout:12000});assert.equal(await next(),'Suhoor ends');
 await shot('clock-iftar');
 await go('live');await p.click('[data-act=alerts]');
 await p.check('[name=enable]');await p.check('[name=suhoor][value="15"]');await p.click('dialog button[type=submit]');
 await go('reminder');await p.getByText('Test reminder · Suhoor ends in 15 minutes',{exact:true}).waitFor({timeout:11000});await shot('demo-alert');
 assert.equal(await p.locator('main .fast-pair .digits').count(),2);
 await p.setViewportSize({width:320,height:700});
 await go('live');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&localStorage.length===0));
 await p.click('[data-act=profile]');await p.fill('input[name=first]','Sample');await p.click('dialog button[type=submit]');
 assert.match(await p.locator('.salute').innerText(),/Sample/);
 await p.reload();assert.doesNotMatch(await p.locator('.salute').innerText(),/Sample/);
 assert.deepEqual(errors,[]);console.log('Test mode ran both countdowns through zero, highlighted all three windows, replayed and reset without persistent data.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
