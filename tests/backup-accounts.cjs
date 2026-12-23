'use strict';
// Exercise the WebView with a synthetic native bridge. No network calls or real accounts.
const {chromium}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const target=pathToFileURL(path.resolve(__dirname,process.env.STANDALONE?'../releases/Daylight-preview.html':'../app/src/main/assets/index.html')).href;
const pass='test phrase for this fixture';
const outdated=/test(?:er| list| account| build)|private preview|preview is private/i;

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Dhaka'});
  p.setDefaultTimeout(5000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/^https?:/,route=>route.abort());
  await p.addInitScript(pass=>{
   const state={email:'',versions:[],daily:false};
   let candidate=null;
   window.testDrive={calls:[],state,next:'found',failSave:false};
   const fixture=window.testDrive;
   const reply=value=>setTimeout(()=>window.driveResult(value),5);
   window.DaylightStore={
    read:()=>localStorage.getItem('records')||'',
    save:raw=>{
     if(fixture.failSave)return false;
     localStorage.setItem('records',raw);
     return true;
    }
   };
   window.DaylightBackup={
    status:()=>'{}',discard(){},
    candidate:()=>JSON.stringify({...blank(),balance:[9,0,0,0,0,0]}),
    pick:()=>setTimeout(()=>window.backupResult('review'),5)
   };
   window.DaylightDrive={
    status:()=>JSON.stringify(fixture.storageFailed?{error:'storage'}:state),
    connect(){
     const outcome=fixture.next;
     if(outcome==='found')Object.assign(state,{email:'one@example.org',versions:[{time:1700000000000,size:4096},{time:1600000000000,size:2048}]});
     if(outcome==='empty')Object.assign(state,{email:'two@example.org',versions:[]});
     reply(outcome);
    },
    clear(){candidate=null},
    candidate:()=>candidate,
    run(action,password,raw,index){
     if(state.busy)return;
     fixture.calls.push({action,index,email:state.email,raw});
     switch(action){
      case 'find':
       if(fixture.slow){state.busy=true;return}
       return reply(state.versions.length?'found':'empty');
      case 'open':
       if(password!==pass)return reply('invalid');
       candidate=fixture.invalid?'{"v":99}':JSON.stringify({...blank(),balance:[index+1,0,0,0,0,0],alerts:{enabled:true,calendar:true}});
       return reply('review');
      case 'resume':state.daily=true;return reply('resumed');
      case 'pause':state.daily=false;state.canResume=true;return reply('paused');
      case 'continue':
       if(password!==pass)return reply('invalid');
       if(fixture.changed)return reply('changed');
       state.daily=true;state.canResume=false;return reply('saved');
      case 'enable':state.daily=true;return reply('saved');
      case 'keep':
       if(fixture.changed)return reply('changed');
       state.versions=[{time:1800000000000,size:4096},...state.versions];
       state.daily=true;return reply('saved');
      case 'logout':Object.assign(state,{email:'',versions:[],daily:false,canResume:false});return reply('out');
      default:throw Error('Unexpected Drive action '+action);
     }
    }
   };
  },pass);
  const click=async act=>{
   const scope=await p.locator('dialog[open]').count()?p.locator('dialog[open]'):p;
   await scope.locator('[data-act="'+act+'"]:visible').first().click();
  };
  const submit=()=>p.locator('dialog button[type=submit]').click();
  const title=text=>p.locator('#sheetTitle').filter({hasText:text}).waitFor();
  const records=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('records')));
  const actions=()=>p.evaluate(()=>testDrive.calls.map(c=>c.action));
  const choose=async index=>{
   await p.selectOption('[name=version]',String(index));
   await p.fill('[name=pw]',pass);await submit();
  };
  await p.goto(target);
  assert.doesNotMatch(await p.innerText('.onboard'),outdated);
  for(const outcome of ['signIn','incomplete','authorize','access','network','services','setup']){
   await p.evaluate(s=>testDrive.next=s,outcome);
   await click('gConnect');
   await p.locator('dialog .drive-error').waitFor();
   assert.doesNotMatch(await p.innerText('dialog'),outdated);
   assert.equal(await records(),null);
  }
  await p.evaluate(()=>{testDrive.next='found';testDrive.storageFailed=true});
  await click('gConnect');await p.locator('dialog .drive-error').waitFor();
  assert.match(await p.innerText('dialog'),/account settings/);
  assert.equal(await records(),null);
  await click('close');await p.evaluate(()=>testDrive.storageFailed=false);await click('gConnect');
  await p.locator('[name=version]').waitFor();
  assert.equal(await p.innerText('.account-email'),'one@example.org');
  assert.deepEqual(await actions(),[]);
  const original=await records();
  assert.match(await p.innerText('#snapshotDetails'),/4 KB/);
  await p.selectOption('[name=version]','1');
  const olderDetails=await p.innerText('#snapshotDetails');
  assert.match(olderDetails,/2 KB/);
  await p.fill('[name=pw]','wrong');await submit();await click('gRestore');
  assert.equal(await p.inputValue('[name=version]'),'1');
  assert.equal(await p.innerText('#snapshotDetails'),olderDetails);
  await p.evaluate(()=>testDrive.invalid=true);
  await choose(0);await click('gRestore');
  assert.deepEqual(await records(),original);
  await p.evaluate(()=>testDrive.invalid=false);
  await choose(1);await title('Review backup');
  assert.equal(await p.locator('dialog [name=resume]').count(),0);
  assert.equal(await p.evaluate(()=>testDrive.calls.at(-1).index),1);
  await click('cancelRestore');
  assert.equal(await p.evaluate(()=>DaylightDrive.candidate()),null);
  assert.deepEqual(await records(),original);
  await click('backup');await click('gFind');await choose(0);
  await p.locator('[name=resume]').check();
  await p.evaluate(()=>testDrive.failSave=true);await submit();
  assert.match(await p.innerText('#error'),/Could not save/);
  assert.deepEqual(await records(),original);
  assert.deepEqual(await actions(),['open','open','open','find','open']);
  await p.evaluate(()=>testDrive.failSave=false);await submit();
  await p.locator('dialog[open]').waitFor({state:'hidden'});
  assert.deepEqual((await records()).balance,[1,0,0,0,0,0]);
  assert.deepEqual((await records()).alerts,{enabled:false,calendar:false});
  assert.equal((await actions()).at(-1),'resume');
  await click('backup');await click('gFind');await choose(1);await title('Review backup');await submit();
  await p.waitForFunction(()=>!testDrive.state.daily);
  assert.equal((await actions()).at(-1),'pause');
  const kept=await records();
  assert.deepEqual(kept.balance,[2,0,0,0,0,0]);
  await click('backup');await click('gOut');await submit();
  await p.locator('dialog[open]').waitFor({state:'hidden'});
  await p.evaluate(()=>testDrive.next='empty');await click('backup');await click('gConnect');
  await p.locator('[name=again]').waitFor();
  assert.equal(await p.innerText('.account-email'),'two@example.org');
  assert.deepEqual(await records(),kept);
  await p.fill('[name=pw]',pass);await p.fill('[name=again]','mismatched password');await submit();
  assert.equal((await actions()).at(-1),'logout');
  assert.deepEqual(await p.evaluate(()=>testDrive.calls.filter(c=>c.raw)),[]);
  await p.fill('[name=again]',pass);await submit();
  await p.locator('dialog[open]').waitFor({state:'hidden'});
  const writes=await p.evaluate(()=>testDrive.calls.filter(c=>c.raw));
  assert.equal(writes.length,1);
  assert.equal(writes[0].action,'enable');assert.equal(writes[0].email,'two@example.org');
  assert.deepEqual(JSON.parse(writes[0].raw),kept);
  assert(!writes[0].raw.includes(pass)&&!writes[0].raw.includes('@example.org'));
  await click('backup');
  assert.equal(await p.locator('[data-act=gResume]').count(),0);
  await click('gStop');await p.locator('dialog[open]').waitFor({state:'hidden'});
  await click('profile');await p.fill('[name=first]','Updated');await submit();
  const edited=await records();
  assert.equal(edited.profile.name,'Updated');
  await click('backup');await click('gResume');await click('close');
  assert.equal((await actions()).at(-1),'pause');
  for(const attempt of ['wrong','changed','success']){
   await p.evaluate(changed=>testDrive.changed=changed,attempt==='changed');
   await click('backup');await click('gResume');
   await p.fill('[name=pw]',attempt==='wrong'?'an incorrect phrase':pass);await submit();
   if(attempt!=='success'){
    await p.locator('.drive-error').waitFor();
    assert.equal(await p.evaluate(()=>testDrive.state.daily),false);
    await click('close');
   }else{
    await p.locator('dialog[open]').waitFor({state:'hidden'});
    assert.equal(await p.evaluate(()=>testDrive.state.daily),true);
   }
   const last=await p.evaluate(()=>testDrive.calls.at(-1));
   assert.equal(last.email,'two@example.org');assert.equal(last.action,'continue');
   assert.deepEqual(JSON.parse(last.raw),edited);
   assert.deepEqual(await records(),edited);
  }
  // Dismissing the loading sheet does not end the native request. An imported
  // file must never replace local data while the old Drive link cannot pause.
  await p.evaluate(()=>testDrive.slow=true);
  await click('backup');await click('gFind');await click('close');
  await click('backup');await click('import');await p.fill('[name=pass]',pass);await submit();
  await title('Review backup');await submit();
  assert.match(await p.innerText('#error'),/Wait for Google Drive/);
  assert.deepEqual(await records(),edited);
  assert.equal((await actions()).at(-1),'find');
  // Late replies leave an unrelated form open, and a declined file request is not reported as saved.
  await click('close');await click('add');await p.fill('dialog [name=title]','Keep this draft');
  for(const reply of ['saved','network','found','empty','review']){
   await p.evaluate(reply=>window.driveResult(reply),reply);
   assert.equal(await p.inputValue('dialog [name=title]'),'Keep this draft');
  }
  await click('close');await p.evaluate(()=>DaylightBackup.pick=()=>false);
  await click('backup');await click('import');await p.fill('[name=pass]',pass);await submit();
  assert.match(await p.innerText('#error'),/still running/);
  assert.equal(await p.evaluate(()=>backupBusy),false);
  // The earlier update finishing must not close this form or claim that it was saved.
  await p.evaluate(()=>window.backupResult('saved'));
  assert.equal(await p.innerText('#sheetTitle'),'Restore a backup');
  assert.match(await p.innerText('#error'),/not been submitted/);
  await p.evaluate(()=>DaylightBackup.pick=()=>true);await p.fill('[name=pass]',pass);await submit();
  await p.evaluate(()=>window.backupResult('canceled'));
  assert.equal(await p.evaluate(()=>sheet.open),false);
  // The Backup screen itself closes on a Drive result, so it cannot show an old status.
  await click('backup');await p.evaluate(()=>window.driveResult('saved'));
  assert.equal(await p.evaluate(()=>sheet.open),false);
  // Reconnect an account that already has backups and keep this phone's newer records.
  await p.evaluate(()=>{testDrive.slow=false;testDrive.state.busy=false;testDrive.next='found'});
  await click('backup');await click('gOut');await submit();
  await p.locator('dialog[open]').waitFor({state:'hidden'});
  await click('backup');await click('gConnect');await title('Backup found');
  const before=await p.evaluate(()=>testDrive.calls.length),mine=await records();
  await click('gKeep');await title('Keep this phone’s records?');
  assert.match(await p.innerText('dialog'),/older copies stay in Drive/);
  assert.match(await p.innerText('dialog'),new RegExp(mine.items.length+' planner items'));
  for(const [one,two] of [['short','short'],[pass,'mismatched password']]){
   await p.fill('[name=pw]',one);await p.fill('[name=again]',two);await submit();
   assert.match(await p.innerText('#error'),/12 characters/);
  }
  await click('close');
  assert.equal(await p.evaluate(()=>testDrive.calls.length),before);
  for(const changed of [true,false]){
   await p.evaluate(changed=>testDrive.changed=changed,changed);
   await click('backup');await click('gFind');await click('gKeep');
   await p.fill('[name=pw]',pass);await p.fill('[name=again]',pass);await submit();
   if(changed){
    await p.locator('.drive-error').waitFor();
    assert.equal(await p.evaluate(()=>testDrive.state.daily),false);
    await click('close');
   }else await p.locator('dialog[open]').waitFor({state:'hidden'});
  }
  const kept2=await p.evaluate(()=>testDrive.calls.at(-1));
  assert.equal(kept2.action,'keep');assert.deepEqual(JSON.parse(kept2.raw),mine);assert(!kept2.raw.includes(pass));
  assert.deepEqual(await records(),mine);
  assert.deepEqual(await p.evaluate(()=>[testDrive.state.daily,testDrive.state.versions.length]),[true,3]);
  // Daily backup is on again, so the choice is no longer offered.
  await click('backup');await click('gFind');await title('Backup found');
  assert.equal(await p.locator('[data-act=gKeep]').count(),0);
  await click('close');
  assert.deepEqual(errors,[]);
  console.log('Google error recovery, invalid archives, version choice, cancel, failed writes, restore, account change, upload consent, resume after edits and keeping this phone’s records passed with a synthetic bridge.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
