'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path');
const {pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())});
  for(const file of ['index','privacy','terms']){
   await page.goto(pathToFileURL(path.resolve(__dirname,'../site/'+file+'.html')).href);
   assert.equal(await page.locator('h1').count(),1);
   for(const href of ['privacy.html','terms.html','mailto:shohel.expo@gmail.com'])assert.ok(await page.locator('a[href="'+href+'"]').count());
   assert.equal(await page.locator('script,iframe,form').count(),0);
   assert.ok(await page.evaluate(()=>Array.from(document.images).every(x=>x.naturalWidth>0)));
   for(const width of [320,390,640,768,930,1100,1440]){
    await page.setViewportSize({width,height:890});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,file+width);
    if(file==='index'&&[390,768,1440].includes(width))await page.screenshot({path:path.join(process.argv[2]||'.','site-'+width+'.png')});
   }
  }
  assert.deepEqual(errors,[]);console.log('Home, privacy and terms passed at seven widths with no third-party requests.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
