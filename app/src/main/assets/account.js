'use strict';
const drive=window.DaylightDrive;
let google={},restoreFromDrive=false,driveLatest=false;
const driveErrors={
 services:'Google Play services are unavailable. Use an encrypted file or try on a phone with Google Play services.',
 setup:'Google reported an app configuration error. The developer needs to verify the package and signing certificate.',
 incomplete:'Google sign-in did not finish. Your records are unchanged.',
 signIn:'Google could not sign in with this account. Try the Google account approved for this test build.',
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
 <header class="hero dusk">${art}<div class="kicker">Welcome to</div><h1>Daylight</h1><p>Prayer, reading and plans in one place.</p></header>
 <div class="onboard-body stack">
 <h2>Make it yours</h2>
 <p>Use your approved test account for private Google Drive backups, or start on this phone and save an encrypted file.</p>
 <div class="onboard-note"><span>${icon('cloud')}</span><div><b>New phone?</b><p>We’ll check for a backup first. You can review it before restoring.</p></div></div>
 ${btn('gConnect','Sign in with Google','signin full')}
 ${btn('import','Restore from a file','soft full')}
 ${btn('offline','Continue without Google','text full')}
 <small>You choose when to enable daily backup. Your backup password is separate from Google. Daylight never reads your inbox.</small>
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
 ${google.daily?btn('gNow','Back up now','primary full')+btn('gStop','Pause automatic backup','text'):''}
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
 if(!drive||!['gConnect','gFind','gOut','gStop','gNow','gRestore'].includes(a))return false;
 googleStatus();if(google.busy){notify('A Google request is already in progress.');return true}
 if(a==='gRestore'){drivePrompt(true);return true}
 if(a==='gOut'){
  modal('Disconnect Google?',`<p>Daily Drive backups will stop. The records on this phone and existing backups in Drive stay in place. A different Google account will have its own backups.</p>`,'Disconnect',()=>drive.run('logout','','',0));return true;
 }
 driveWait();
 if(a==='gConnect')drive.connect();
 else drive.run(({gFind:'find',gStop:'pause',gNow:'backup'})[a],'',a==='gNow'?JSON.stringify(db):'',0);
 return true;
}
function drivePrompt(found){
 const pw=(label,name)=>field(label,name,'','password','required maxlength="256" autocomplete="off"');
 const list=google.versions||[];
 modal(found?'Backup found':'Set up Drive backup',`<div class="qsummary"><small>Google Drive</small><b class="account-email">${esc(google.email)}</b>
 ${found?`<span>${esc(new Date(list[0].time).toLocaleString())} · ${Math.ceil(list[0].size/1024)} KB</span>`:'<span>No automatic Daylight backups found</span>'}</div>
 <p>${found?'Restore your planner, prayer history and reading position? You can review everything before replacing data.':'Save an encrypted copy now. Daylight checks daily while online and saves a new copy when your records change.'}</p>
 ${found&&list.length>1?`<label>Choose a snapshot<select name="version">${options(list.map((x,i)=>[String(i),new Date(x.time).toLocaleString()+(i?'':' · Latest')]),'0')}</select></label>`:''}
 ${pw(found?'Backup password':'Create a backup password','pw')}
 ${found?'':pw('Confirm password','again')}
 <small>${found?'Use the separate password from the old phone. Previous file exports are under Restore from a file.':'Use at least 12 characters. Keep it safe off this phone. Your Google account cannot reset this password. Saved versions use Drive storage.'}</small>
 ${btn('close','Not now','soft')}`,found?'Review backup':'Back up and enable daily updates',f=>{
  if(!found&&(f.pw.length<12||f.pw!==f.again))return notify('Use at least 12 characters and match both passwords.');
  driveLatest=Number(f.version||0)===0;
  driveWait();drive.run(found?'open':'enable',f.pw,found?'':JSON.stringify(db),Number(f.version||0))
 });
}
window.driveResult=state=>{
 googleStatus();
 if(page==='today')render(true);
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
  const signIn=['cancel','incomplete','signIn','authorize','setup','network','access','services'].includes(state);
  const help=['cancel','incomplete','signIn','access','authorize'].includes(state)?'This preview is private. Choose a Google account on the test list and allow access to Daylight’s app folder.':'';
  modal('Google Drive',`<div class="drive-error"><p role="alert">${esc(driveErrors[state])}</p>${help?'<small>'+esc(help)+'</small>':''}</div>
  ${state==='invalid'&&google.versions?.length?btn('gRestore','Try password again','primary'):''}
  ${signIn?btn('gConnect','Try Google again','primary'):''}
  ${welcoming?btn('offline','Continue without Google','soft')+btn('import','Restore from a file','soft'):btn('export','Save an encrypted file','soft')}
  ${btn('backup','Backup options','text')}
  <small>For a separate backup file, choose Google Drive or device storage in Android’s file picker. Keep the backup password somewhere safe.</small>`);return;
 }
 if(sheet.open)sheet.close();
 notify(({out:'Google disconnected. Local records kept.',saved:'Drive backup verified. Daily backup is on.',resumed:'Restored. Daily Drive backup is on.',once:'Saved to Drive. Turn automatic backups on again later.',paused:'Automatic Drive backup paused.'})[state]||'Check Backup for details.')
};
