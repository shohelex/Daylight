'use strict';
const drive=window.DaylightDrive;
let google={},restoreFromDrive=false,driveLatest=false,driveVersion=0,continuingDrive=false;
const driveErrors={
 services:'Google Play services are unavailable. Use an encrypted file or try on a phone with Google Play services.',
 setup:'Google reported an app configuration error. The developer needs to verify the package and signing certificate.',
 incomplete:'Google sign-in did not finish. Your records are unchanged.',
 signIn:'Google could not finish signing in. Check your connection and try again.',
 authorize:'Google needs your permission again. Sign in to reconnect.',
 access:'Drive access was denied. Check permissions, storage and app registration.',
 cancel:'Google sign-in did not finish. Your records are unchanged.',
 account:'Another account is linked. Disconnect it before switching.',
 network:'Could not reach Google. Check the connection and retry. Your local records are safe.',
 changed:'The Drive backup changed. Check for backups again before uploading.',
 storage:'Could not open account settings. Unlock your device and try again.',
 invalid:'Check the backup password and file. No records changed.',
 verify:'Drive could not verify the uploaded file. Check for backups before retrying.'
};
function googleStatus(){
 try{google=drive?JSON.parse(drive.status()):{}}catch{google={error:'storage'}}
}
googleStatus();
let welcoming=false;
function welcomeScreen(){
 nav.hidden=true;
 main.innerHTML=`<section class="onboard">
 <header class="hero dusk">${heroArt()}<div class="kicker">Welcome to</div><h1>Daylight</h1><p>Prayer, reading and plans in one place.</p></header>
 <div class="onboard-body stack">
 <h2>Make it yours</h2>
 <p>Sign in with your Google account for private Drive backups, or start offline and save an encrypted file.</p>
 <div class="onboard-note"><span>${icon('cloud')}</span><div><b>New phone?</b><p>We’ll check for a backup first. You can review it before restoring.</p></div></div>
 ${btn('gConnect','Sign in with Google','signin full')}
 ${btn('import','Restore from a file','soft full')}
 ${btn('offline','Continue without Google','text full')}
 <small>Daylight uses your name and email to identify your account. It can access only its own backup folder in Drive. Daily backup is optional and uses a separate password.</small>
 <footer class="welcome-links">
  <a href="https://shohelex.github.io/daylight/" rel="noopener noreferrer">Daylight website</a>
  <a href="https://shohelex.github.io/privacy.html" rel="noopener noreferrer">Privacy policy</a>
  <a href="https://shohelex.github.io/terms.html" rel="noopener noreferrer">Terms of use</a>
 </footer>
 ${btn('developer','Developed by Md Shohel Khan','text full credit-link')}
 </div></section>`;
}
function startOffline(){
 modal('Your name',field('Preferred name (optional)','first','','text','maxlength="32" autocomplete="given-name"')+'<p class="small">You can change your name and set up Google Drive from Today later.</p>','Start Daylight',f=>{
  commit(()=>{db.profile={name:f.first.trim()}},()=>{welcoming=false;main.scrollTop=0})
 })
}
function googlePanel(){
 if(!drive)return '<p class="small">Google sign-in and automatic discovery are available in the Android app. This preview uses encrypted files.</p>';
 const error=driveErrors[google.error];
 return `<div class="drive panel stack"><b>Google Drive</b>
 ${google.email?`<span class="account-email">${esc(google.email)}</span>
 <small>Daily backup · ${google.daily?'On':'Off'}${google.last?' · Last saved '+esc(new Date(google.last).toLocaleString()):''}</small>
 ${google.daily?btn('gNow','Back up now','primary full')+btn('gStop','Pause automatic backup','text'):google.canResume?btn('gResume','Resume with this phone’s records','primary full'):''}
 ${btn('gFind','Check for backups','soft full')}
 ${google.error?btn('gConnect','Reconnect Google','soft full'):''}
 ${btn('gOut','Disconnect this account','text')}`:
 `<p class="small">Find your encrypted backups from another phone. Google will ask for your profile and Daylight’s private Drive folder.</p>${btn('gConnect','Sign in with Google','signin full')}`}
 ${error?`<small role="alert">${esc(error)}</small>`:''}</div>`;
}
function firstSignIn(){
 return !db.profile&&drive&&!google.email&&!db.profile?.name&&!db.items.length&&!Object.keys(db.logs).length&&!db.balance?
 `<div class="welcome between"><span><b>Moving to this phone?</b><small>Find a Drive backup</small></span>${btn('gConnect','Sign in with Google','signin')}</div>`:'';
}
function driveWait(){
 modal('Google Drive','<p role="status">Checking your private backup folder…</p><small>Keep Daylight open. Your data stays here until you choose to restore.</small>');
}
function googleAction(a){
 if(a==='offline'){startOffline();return true}
 if(!drive||!['gConnect','gFind','gOut','gStop','gNow','gRestore','gResume','gKeep'].includes(a))return false;
 googleStatus();if(google.busy){notify('A Google request is already in progress.');return true}
 if(a==='gRestore'){drivePrompt(true,driveVersion);return true}
 continuingDrive=false;
 if(a==='gResume'){
  if(!google.canResume||google.daily)return true;
  modal('Resume daily backup?',`<b class="account-email">${esc(google.email)}</b>
   <p>Save this phone’s current records as a new backup and turn daily updates back on. Previous copies stay in Drive. If another device has saved a newer copy, Daylight will stop.</p>
   ${field('Backup password','pw','','password','required maxlength="256" autocomplete="off"')}
   ${btn('close','Cancel','soft')}`,'Back up and resume',f=>{
    continuingDrive=true;driveWait();drive.run('continue',f.pw,JSON.stringify(db),0)
   });
  return true
 }
 if(a==='gKeep'){
  if(google.daily||!google.versions?.length)return true;
  modal('Keep this phone’s records?',`<b class="account-email">${esc(google.email)}</b>
   <p>Save the records on this phone as a new Drive backup and turn on daily updates. Nothing is restored, and older copies stay in Drive.</p>
   <div class="panel stack"><small>On this phone now</small><b>${db.projects.length} projects · ${db.items.length} planner items</b>
   <b>${Object.keys(db.logs).length} prayer days</b><b>${db.qaza.length} Qaza entries</b></div>
   ${field('Create a backup password','pw','','password','required maxlength="256" autocomplete="off"')}
   ${field('Confirm password','again','','password','required maxlength="256" autocomplete="off"')}
   <small>Use at least 12 characters and keep it safe off this phone. Older copies still need their own password. Daylight lists the five newest copies, so restore an older one first if you need it. If another phone backs up to this account, its daily backup will stop.</small>
   ${btn('close','Cancel','soft')}`,'Back up and enable daily updates',f=>{
    if(f.pw.length<12||f.pw!==f.again)return notify('Use at least 12 characters and match both passwords.');
    driveWait();drive.run('keep',f.pw,JSON.stringify(db),0)
   });
  return true
 }
 if(a==='gOut'){
  modal('Disconnect Google?',`<p>Daily Drive backups will stop. The records on this phone and existing backups in Drive stay in place. A different Google account will have its own backups.</p>`,'Disconnect',()=>drive.run('logout','','',0));return true;
 }
 driveWait();
 if(a==='gConnect')drive.connect();
 else drive.run(({gFind:'find',gStop:'pause',gNow:'backup'})[a],'',a==='gNow'?JSON.stringify(db):'',0);
 return true;
}
function drivePrompt(found,selected=0){
 continuingDrive=false;
 const pw=(label,name)=>field(label,name,'','password','required maxlength="256" autocomplete="off"');
 const list=google.versions||[];
 if(found&&!list.length)return window.driveResult('storage');
 const details=i=>new Date(list[i].time).toLocaleString()+' · '+Math.ceil(list[i].size/1024)+' KB';
 if(!list[selected])selected=0;
 modal(found?'Backup found':'Set up Drive backup',`<div class="qsummary"><small>Google Drive</small><b class="account-email">${esc(google.email)}</b>
 ${found?`<span id="snapshotDetails" aria-live="polite">${esc(details(selected))}</span>`:'<span>No automatic Daylight backups found</span>'}</div>
 <p>${found?'Restore your planner, prayer history and reading position? You can review everything before replacing data.':'Save an encrypted copy now. Daylight checks daily while online and saves a new copy when your records change.'}</p>
 ${found&&list.length>1?`<label>Choose a snapshot<select name="version">${options(list.map((x,i)=>[String(i),new Date(x.time).toLocaleString()+(i?'':' · Latest')]),String(selected))}</select></label>`:''}
 ${pw(found?'Backup password':'Create a backup password','pw')}
 ${found?'':pw('Confirm password','again')}
 <small>${found?'Use the separate password from the old phone. Previous file exports are under Restore from a file.':'Use at least 12 characters. Keep it safe off this phone. Your Google account cannot reset this password. Saved versions use Drive storage.'}</small>
 ${found&&!google.daily?btn('gKeep','Keep this phone’s records','soft'):''}
 ${btn('close','Not now',found&&!google.daily?'text':'soft')}`,found?'Review backup':'Back up and enable daily updates',f=>{
  if(!found&&(f.pw.length<12||f.pw!==f.again))return notify('Use at least 12 characters and match both passwords.');
  driveVersion=Number(f.version||0);driveLatest=driveVersion===0;
  driveWait();drive.run(found?'open':'enable',f.pw,found?'':JSON.stringify(db),driveVersion)
 });
 sheet.querySelector('[name=version]')?.addEventListener('change',e=>{$('#snapshotDetails').textContent=details(+e.target.value)});
}
// A result can arrive after its waiting sheet was dismissed. Leave any other open form alone.
// The Backup screen has nothing to type, so it can be replaced and never shows an old status.
const otherSheet=()=>sheet.open&&!['Google Drive','Disconnect Google?','Backup & restore'].includes($('#sheetTitle')?.textContent);
window.driveResult=state=>{
 googleStatus();
 if(['found','empty','review'].includes(state)&&(!google.email||google.error==='storage'||(state==='found'&&!google.versions?.length))){
  drive.clear();state='storage';
 }
 if(page==='today')render(true);
 // Do not open a backup prompt over a form that is being filled in.
 if(['found','empty','review'].includes(state)&&otherSheet()){
  drive.clear();return notify('Google Drive has replied. Close this form, then open Backup and choose Check for backups.')
 }
 if(state==='found'||state==='empty'){
  if(welcoming){
   commit(()=>{db.setupComplete=true},()=>{welcoming=false;main.scrollTop=0});
   if(welcoming)return;
  }
  return drivePrompt(state==='found')
 }
 if(state==='review'){
  try{showRestore(drive.candidate(),true);return}catch{drive.clear();state='invalid'}
 }
 if(driveErrors[state]){
  if(otherSheet())return notify(driveErrors[state]);
  const signIn=['cancel','incomplete','signIn','authorize','setup','network','access','services'].includes(state);
  const help=['cancel','incomplete','signIn','access','authorize'].includes(state)?'Choose your Google account and allow access to Daylight’s private Drive folder. To restore, choose the same account you used for backup.':'';
  modal('Google Drive',`<div class="drive-error"><p role="alert">${esc(driveErrors[state])}</p>${help?'<small>'+esc(help)+'</small>':''}</div>
  ${state==='invalid'&&(continuingDrive||google.versions?.length)?btn(continuingDrive?'gResume':'gRestore','Try password again','primary'):''}
  ${state==='changed'?btn('gFind','Check for backups','primary'):''}
  ${signIn?btn('gConnect','Try Google again','primary'):''}
  ${welcoming?btn('offline','Continue without Google','soft')+btn('import','Restore from a file','soft'):btn('export','Save an encrypted file','soft')}
  ${btn('backup','Backup options','text')}
  <small>For a separate backup file, choose Google Drive or device storage in Android’s file picker. Keep the backup password somewhere safe.</small>`);return;
 }
 if(sheet.open&&!otherSheet())sheet.close();
 notify(({out:'Google disconnected. Local records kept.',saved:'Drive backup verified. Daily backup is on.',resumed:'Restored. Daily Drive backup is on.',once:'Saved to Drive. Turn automatic backups on again later.',paused:'Automatic Drive backup paused.'})[state]||'Check Backup for details.')
};
