'use strict';
const drive=window.DaylightDrive;
let google={},restoreFromDrive=false,driveLatest=false,driveVersion=0,continuingDrive=false;
const driveErrors={
 services:tr('Google Play services are unavailable. Use an encrypted file or try on a phone with Google Play services.'),
 setup:tr('Google reported an app configuration error. The developer needs to verify the package and signing certificate.'),
 incomplete:tr('Google sign-in did not finish. Your records are unchanged.'),
 signIn:tr('Google could not finish signing in. Check your connection and try again.'),
 authorize:tr('Google needs your permission again. Sign in to reconnect.'),
 access:tr('Drive access was denied. Check permissions, storage and app registration.'),
 cancel:tr('Google sign-in did not finish. Your records are unchanged.'),
 account:tr('Another account is linked. Disconnect it before switching.'),
 network:tr('Could not reach Google. Check the connection and retry. Your local records are safe.'),
 changed:tr('The Drive backup changed. Check for backups again before uploading.'),
 storage:tr('Could not open account settings. Unlock your device and try again.'),
 invalid:tr('Check the backup password and file. No records changed.'),
 verify:tr('Drive could not verify the uploaded file. Check for backups before retrying.')
};
function googleStatus(){
 try{google=drive?JSON.parse(drive.status()):{}}catch{google={error:'storage'}}
}
googleStatus();
let welcoming=false;
function welcomeScreen(){
 nav.hidden=true;
 main.innerHTML=`<section class="onboard">
 <header class="hero dusk">${heroArt()}<div class="kicker">${tr('Welcome to')}</div><h1>${'Daylight'}</h1><p>${tr('Prayer, reading and plans in one place.')}</p></header>
 <div class="onboard-body stack">
 <h2>${tr('Make it yours')}</h2>
 <p>${tr('Sign in with your Google account for private Drive backups, or start offline and save an encrypted file.')}</p>
 <div class="onboard-note"><span>${icon('cloud')}</span><div><b>${tr('New phone?')}</b><p>${tr('We’ll check for a backup first. You can review it before restoring.')}</p></div></div>
 ${btn('gConnect',tr('Sign in with Google'),'signin full')}
 ${btn('import',tr('Restore from a file'),'soft full')}
 ${btn('offline',tr('Continue without Google'),'text full')}
 <small>${tr('Daylight uses your name and email to identify your account. It can access only its own backup folder in Drive. Daily backup is optional and uses a separate password.')}</small>
 <footer class="welcome-links">
  <a href="https://shohelex.github.io/daylight/" rel="noopener noreferrer">${tr('Daylight website')}</a>
  <a href="https://shohelex.github.io/privacy.html" rel="noopener noreferrer">${tr('Privacy policy')}</a>
  <a href="https://shohelex.github.io/terms.html" rel="noopener noreferrer">${tr('Terms of use')}</a>
 </footer>
 ${btn('developer',tr('Developed by Md Shohel Khan'),'text full credit-link')}
 </div></section>`;
}
function startOffline(){
 modal(tr('Your name'),`${field(tr('Preferred name (optional)'),'first','','text','maxlength="32" autocomplete="given-name"')}<p class="small">${tr('You can change your name and set up Google Drive from Today later.')}</p>`,tr('Start Daylight'),f=>{
  commit(()=>{db.profile={name:f.first.trim()}},()=>{welcoming=false;main.scrollTop=0})
 })
}
function googlePanel(){
 if(!drive)return `<p class="small">${tr('Google sign-in and automatic discovery are available in the Android app. This preview uses encrypted files.')}</p>`;
 const error=driveErrors[google.error];
 return `<div class="drive panel stack"><b>${'Google Drive'}</b>
 ${google.email?`<span class="account-email">${esc(google.email)}</span>
 <small>${tr('Daily backup')} · ${google.daily?tr('On'):tr('Off')}${google.last?` · ${tr('Last saved {0}',esc(inOrder(new Date(google.last).toLocaleString(phoneLocale))))}`:''}</small>
 ${google.daily?btn('gNow',tr('Back up now'),'primary full')+btn('gStop',tr('Pause automatic backup'),'text'):google.canResume?btn('gResume',tr('Resume with this phone’s records'),'primary full'):''}
 ${btn('gFind',tr('Check for backups'),'soft full')}
 ${google.error?btn('gConnect',tr('Reconnect Google'),'soft full'):''}
 ${btn('gOut',tr('Disconnect this account'),'text')}`:
 `<p class="small">${tr('Find your encrypted backups from another phone. Google will ask for your profile and Daylight’s private Drive folder.')}</p>${btn('gConnect',tr('Sign in with Google'),'signin full')}`}
 ${error?`<small role="alert">${esc(error)}</small>`:''}</div>`;
}
function firstSignIn(){
 return !db.profile&&drive&&!google.email&&!db.profile?.name&&!db.items.length&&!Object.keys(db.logs).length&&!db.balance?
 `<div class="welcome between"><span><b>${tr('Moving to this phone?')}</b><small>${tr('Find a Drive backup')}</small></span>${btn('gConnect',tr('Sign in with Google'),'signin')}</div>`:'';
}
function driveWait(){
 modal('Google Drive',`<p role="status">${tr('Checking your private backup folder…')}</p><small>${tr('Keep Daylight open. Your data stays here until you choose to restore.')}</small>`);
}
function googleAction(a){
 if(a==='offline'){startOffline();return true}
 if(!drive||!['gConnect','gFind','gOut','gStop','gNow','gRestore','gResume','gKeep'].includes(a))return false;
 googleStatus();if(google.busy){notify(tr('A Google request is already in progress.'));return true}
 if(a==='gRestore'){drivePrompt(true,driveVersion);return true}
 continuingDrive=false;
 if(a==='gResume'){
  if(!google.canResume||google.daily)return true;
  modal(tr('Resume daily backup?'),`<b class="account-email">${esc(google.email)}</b>
   <p>${tr('Save this phone’s current records as a new backup and turn daily updates back on. Previous copies stay in Drive. If another device has saved a newer copy, Daylight will stop.')}</p>
   ${field(tr('Backup password'),'pw','','password','required maxlength="256" autocomplete="off"')}
   ${btn('close',tr('Cancel'),'soft')}`,tr('Back up and resume'),f=>{
    continuingDrive=true;driveWait();drive.run('continue',f.pw,JSON.stringify(db),0)
   });
  return true
 }
 if(a==='gKeep'){
  if(google.daily||!google.versions?.length)return true;
  modal(tr('Keep this phone’s records?'),`<b class="account-email">${esc(google.email)}</b>
   <p>${tr('Save the records on this phone as a new Drive backup and turn on daily updates. Nothing is restored, and older copies stay in Drive.')}</p>
   <div class="panel stack"><small>${tr('On this phone now')}</small><b>${tr('{0} projects',db.projects.length)} · ${tr('{0} planner items',db.items.length)}</b>
   <b>${tr('{0} prayer days',Object.keys(db.logs).length)}</b><b>${tr('{0} Qaza entries',db.qaza.length)}</b></div>
   ${field(tr('Create a backup password'),'pw','','password','required maxlength="256" autocomplete="off"')}
   ${field(tr('Confirm password'),'again','','password','required maxlength="256" autocomplete="off"')}
   <small>${tr('Use at least 12 characters and keep it safe off this phone. Older copies still need their own password. Daylight lists the five newest copies, so restore an older one first if you need it. If another phone backs up to this account, its daily backup will stop.')}</small>
   ${btn('close',tr('Cancel'),'soft')}`,tr('Back up and enable daily updates'),f=>{
    if(f.pw.length<12||f.pw!==f.again)return notify(tr('Use at least 12 characters and match both passwords.'));
    driveWait();drive.run('keep',f.pw,JSON.stringify(db),0)
   });
  return true
 }
 if(a==='gOut'){
  modal(tr('Disconnect Google?'),`<p>${tr('Daily Drive backups will stop. The records on this phone and existing backups in Drive stay in place. A different Google account will have its own backups.')}</p>`,tr('Disconnect'),()=>drive.run('logout','','',0));return true;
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
 const details=i=>`${inOrder(new Date(list[i].time).toLocaleString(phoneLocale))} · ${tr('{0} KB',Math.ceil(list[i].size/1024))}`;
 if(!list[selected])selected=0;
 modal(found?tr('Backup found'):tr('Set up Drive backup'),`<div class="qsummary"><small>${'Google Drive'}</small><b class="account-email">${esc(google.email)}</b>
 ${found?`<span id="snapshotDetails" aria-live="polite">${esc(details(selected))}</span>`:`<span>${tr('No automatic Daylight backups found')}</span>`}</div>
 <p>${found?tr('Restore your planner, prayer history and reading position? You can review everything before replacing data.'):tr('Save an encrypted copy now. Daylight checks daily while online and saves a new copy when your records change.')}</p>
 ${found&&list.length>1?`<label>${tr('Choose a snapshot')}<select name="version">${options(list.map((x,i)=>[String(i),inOrder(new Date(x.time).toLocaleString(phoneLocale))+(i?'':` · ${tr('Latest')}`)]),String(selected))}</select></label>`:''}
 ${pw(found?tr('Backup password'):tr('Create a backup password'),'pw')}
 ${found?'':pw(tr('Confirm password'),'again')}
 <small>${found?tr('Use the separate password from the old phone. Previous file exports are under Restore from a file.'):tr('Use at least 12 characters. Keep it safe off this phone. Your Google account cannot reset this password. Saved versions use Drive storage.')}</small>
 ${found&&!google.daily?btn('gKeep',tr('Keep this phone’s records'),'soft'):''}
 ${btn('close',tr('Not now'),found&&!google.daily?'text':'soft')}`,found?tr('Review backup'):tr('Back up and enable daily updates'),f=>{
  if(!found&&(f.pw.length<12||f.pw!==f.again))return notify(tr('Use at least 12 characters and match both passwords.'));
  driveVersion=Number(f.version||0);driveLatest=driveVersion===0;
  driveWait();drive.run(found?'open':'enable',f.pw,found?'':JSON.stringify(db),driveVersion)
 });
 sheet.querySelector('[name=version]')?.addEventListener('change',e=>{$('#snapshotDetails').textContent=details(+e.target.value)});
}
// A result can arrive after its waiting sheet was dismissed. Leave any other open form alone.
// The Backup screen has nothing to type, so it can be replaced and never shows an old status.
const otherSheet=()=>sheet.open&&!['Google Drive',tr('Disconnect Google?'),tr('Backup & restore')].includes($('#sheetTitle')?.textContent);
window.driveResult=state=>{
 googleStatus();
 if(['found','empty','review'].includes(state)&&(!google.email||google.error==='storage'||(state==='found'&&!google.versions?.length))){
  drive.clear();state='storage';
 }
 if(page==='today')render(true);
 // Do not open a backup prompt over a form that is being filled in.
 if(['found','empty','review'].includes(state)&&otherSheet()){
  drive.clear();return notify(tr('Google Drive has replied. Close this form, then open Backup and choose Check for backups.'))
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
  const help=['cancel','incomplete','signIn','access','authorize'].includes(state)?tr('Choose your Google account and allow access to Daylight’s private Drive folder. To restore, choose the same account you used for backup.'):'';
  modal('Google Drive',`<div class="drive-error"><p role="alert">${esc(driveErrors[state])}</p>${help?'<small>'+esc(help)+'</small>':''}</div>
  ${state==='invalid'&&(continuingDrive||google.versions?.length)?btn(continuingDrive?'gResume':'gRestore',tr('Try password again'),'primary'):''}
  ${state==='changed'?btn('gFind',tr('Check for backups'),'primary'):''}
  ${signIn?btn('gConnect',tr('Try Google again'),'primary'):''}
  ${welcoming?btn('offline',tr('Continue without Google'),'soft')+btn('import',tr('Restore from a file'),'soft'):btn('export',tr('Save an encrypted file'),'soft')}
  ${btn('backup',tr('Backup options'),'text')}
  <small>${tr('For a separate backup file, choose Google Drive or device storage in Android’s file picker. Keep the backup password somewhere safe.')}</small>`);return;
 }
 if(sheet.open&&!otherSheet())sheet.close();
 notify(({out:tr('Google disconnected. Local records kept.'),saved:tr('Drive backup verified. Daily backup is on.'),resumed:tr('Restored. Daily Drive backup is on.'),once:tr('Saved to Drive. Turn automatic backups on again later.'),paused:tr('Automatic Drive backup paused.')})[state]||tr('Check Backup for details.'))
};
